import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppSettings,
  DownloadItem,
  QualityPresetId,
  StartDownloadInput,
} from '../../shared/types';
import { detectPlatform, extractSafeUrl } from '../../shared/platform';
import type {
  MediaDownloadHandle,
  MediaProvider,
  ProviderAuthContext,
} from './provider';
import { resolveOutputDirectory } from './ytdlp-args';

const VALID_QUALITIES = new Set<QualityPresetId>(['2k', '1080p', '720p', 'mp3']);

export interface DownloadQueueOptions {
  provider: MediaProvider;
  getSettings: () => AppSettings;
  getAuthContext: () => ProviderAuthContext;
  getFileSize?: (filePath: string) => number | null;
  initialItems?: DownloadItem[];
  onChange: (items: DownloadItem[]) => void;
  onItemComplete?: (item: DownloadItem, remainingActive: number) => void;
}

function defaultGetFileSize(filePath: string): number | null {
  try {
    return fs.statSync(filePath).size;
  } catch {
    return null;
  }
}

export class DownloadQueue {
  private readonly provider: MediaProvider;
  private readonly getSettings: () => AppSettings;
  private readonly getAuthContext: () => ProviderAuthContext;
  private readonly getFileSize: (filePath: string) => number | null;
  private readonly onChange: (items: DownloadItem[]) => void;
  private readonly onItemComplete?: (item: DownloadItem, remainingActive: number) => void;

  private items: DownloadItem[] = [];
  private readonly activeHandles = new Map<string, MediaDownloadHandle>();
  private readonly cancelledIds = new Set<string>();

  constructor(options: DownloadQueueOptions) {
    this.provider = options.provider;
    this.getSettings = options.getSettings;
    this.getAuthContext = options.getAuthContext;
    this.getFileSize = options.getFileSize ?? defaultGetFileSize;
    this.onChange = options.onChange;
    this.onItemComplete = options.onItemComplete;

    if (options.initialItems) {
      this.items = options.initialItems.map((item) => ({ ...item }));
    }
  }

  getItems(): DownloadItem[] {
    return this.items.map((item) => ({ ...item }));
  }

  hasActiveDownloads(): boolean {
    return this.items.some(
      (item) =>
        item.status === 'queued' ||
        item.status === 'downloading' ||
        item.status === 'processing'
    );
  }

  getActiveCount(): number {
    return this.activeHandles.size;
  }

  enqueue(input: StartDownloadInput): DownloadItem {
    const safeUrl = extractSafeUrl(input.url);
    if (!safeUrl) {
      throw new Error('Вставте коректне посилання (http:// або https://)');
    }

    const settings = this.getSettings();
    const quality: QualityPresetId =
      input.quality && VALID_QUALITIES.has(input.quality)
        ? input.quality
        : settings.defaultQuality;

    // Deduplicate active download of same URL + quality
    const existing = this.items.find(
      (item) =>
        item.url === safeUrl &&
        item.quality === quality &&
        (item.status === 'queued' ||
          item.status === 'downloading' ||
          item.status === 'processing')
    );
    if (existing) {
      return { ...existing };
    }

    // Always derive platform authoritatively from validated URL (never trust IPC metadata.platform)
    const platform = detectPlatform(safeUrl);
    const defaultPlaceholderTitle = `Відео з ${platform.label}`;
    const item: DownloadItem = {
      id: crypto.randomUUID(),
      url: safeUrl,
      title: input.metadata?.title?.trim() || defaultPlaceholderTitle,
      uploader: input.metadata?.uploader?.trim() || platform.label,
      platform,
      quality,
      thumbnailDataUrl: input.metadata?.thumbnailDataUrl ?? null,
      durationSec: input.metadata?.durationSec ?? null,
      status: 'queued',
      progress: 0,
      speedText: '',
      etaText: '',
      downloadedBytes: null,
      totalBytes: null,
      outputPath: null,
      fileSizeBytes: null,
      errorMessage: null,
      errorDetail: null,
      errorAction: null,
      createdAt: Date.now(),
      completedAt: null,
    };

    this.items.unshift(item);
    this.pump();
    this.emit();
    return { ...item };
  }

  cancel(id: string): void {
    const item = this.items.find((i) => i.id === id);
    if (!item) return;

    this.cancelledIds.add(id);
    const handle = this.activeHandles.get(id);
    if (handle) {
      this.activeHandles.delete(id);
      handle.cancel();
    }

    if (
      item.status === 'queued' ||
      item.status === 'downloading' ||
      item.status === 'processing'
    ) {
      item.status = 'cancelled';
      item.speedText = '';
      item.etaText = '';
    }

    this.pump();
    this.emit();
  }

  retry(id: string): void {
    const item = this.items.find((i) => i.id === id);
    if (!item) return;
    if (item.status !== 'failed' && item.status !== 'cancelled') return;

    this.cancelledIds.delete(id);
    item.status = 'queued';
    item.progress = 0;
    item.speedText = '';
    item.etaText = '';
    item.downloadedBytes = null;
    item.totalBytes = null;
    item.errorMessage = null;
    item.errorDetail = null;
    item.errorAction = null;
    item.completedAt = null;

    this.pump();
    this.emit();
  }

  remove(id: string): void {
    if (this.activeHandles.has(id)) {
      this.cancel(id);
    }
    this.items = this.items.filter((i) => i.id !== id);
    this.emit();
  }

  clearCompleted(): void {
    this.items = this.items.filter(
      (i) =>
        i.status === 'queued' ||
        i.status === 'downloading' ||
        i.status === 'processing'
    );
    this.emit();
  }

  cancelAll(options?: { sync?: boolean }): void {
    for (const item of this.items) {
      if (
        item.status === 'queued' ||
        item.status === 'downloading' ||
        item.status === 'processing'
      ) {
        this.cancelledIds.add(item.id);
        item.status = 'cancelled';
        item.speedText = '';
        item.etaText = '';
      }
    }
    for (const [id, handle] of this.activeHandles.entries()) {
      this.activeHandles.delete(id);
      handle.cancel(options);
    }
    this.emit();
  }

  /**
   * Starts queued items up to maxConcurrentDownloads.
   * Called after enqueue, completion, cancellation, or settings update.
   */
  pump(): void {
    const maxConcurrent = Math.max(1, Math.min(4, this.getSettings().maxConcurrentDownloads));
    while (this.activeHandles.size < maxConcurrent) {
      // Oldest queued item first (items are stored newest-first for UI display)
      const next = [...this.items].reverse().find((item) => item.status === 'queued');
      if (!next) break;
      this.startItem(next);
    }
  }

  private startItem(item: DownloadItem): void {
    const settings = this.getSettings();
    const outputDir = resolveOutputDirectory(
      settings.downloadDir,
      settings.groupByPlatform,
      item.platform
    );

    try {
      fs.mkdirSync(outputDir, { recursive: true });
    } catch {
      // Directory creation errors will surface naturally or fall through to provider error
    }

    item.status = 'downloading';
    item.progress = 0;
    item.errorMessage = null;
    item.errorDetail = null;
    item.errorAction = null;

    let handle: MediaDownloadHandle;
    try {
      handle = this.provider.download({
        url: item.url,
        platform: item.platform,
        quality: item.quality,
        outputDir,
        auth: this.getAuthContext(),
        onTitle: (title) => {
          if (this.cancelledIds.has(item.id)) return;
          if (title.trim()) {
            item.title = title.trim();
            this.emit();
          }
        },
        onProgress: (prog) => {
          if (this.cancelledIds.has(item.id)) return;
          item.status = prog.phase === 'processing' ? 'processing' : 'downloading';
          item.progress = prog.percent;
          item.speedText = prog.speedText;
          item.etaText = prog.etaText;
          if (prog.downloadedBytes !== null) item.downloadedBytes = prog.downloadedBytes;
          if (prog.totalBytes !== null) item.totalBytes = prog.totalBytes;
          this.emit();
        },
      });
    } catch (syncErr) {
      const parsed = normalizeError(syncErr);
      item.status = 'failed';
      item.errorMessage = parsed.message;
      item.errorDetail = parsed.detail;
      item.errorAction = parsed.action;
      this.emit();
      return;
    }

    this.activeHandles.set(item.id, handle);

    handle.promise
      .then((result) => {
        this.activeHandles.delete(item.id);
        if (this.cancelledIds.has(item.id)) {
          this.cancelledIds.delete(item.id);
          return;
        }
        item.status = 'completed';
        item.progress = 100;
        item.speedText = '';
        item.etaText = '';
        item.outputPath = result.outputPath;
        if (item.title === `Відео з ${item.platform.label}` && result.outputPath) {
          const base = path.parse(result.outputPath).name.replace(/\s+\[[^\]]+\]$/, '').trim();
          if (base) item.title = base;
        }
        item.fileSizeBytes = this.getFileSize(result.outputPath);
        item.completedAt = Date.now();
        this.pump();
        this.emit();
        const remaining = this.items.filter(
          (i) =>
            i.status === 'queued' ||
            i.status === 'downloading' ||
            i.status === 'processing'
        ).length;
        this.onItemComplete?.({ ...item }, remaining);
      })
      .catch((err: unknown) => {
        this.activeHandles.delete(item.id);
        if (this.cancelledIds.has(item.id)) {
          this.cancelledIds.delete(item.id);
          item.status = 'cancelled';
          item.speedText = '';
          item.etaText = '';
          this.pump();
          this.emit();
          return;
        }
        const parsed = normalizeError(err);
        item.status = 'failed';
        item.speedText = '';
        item.etaText = '';
        item.errorMessage = parsed.message;
        item.errorDetail = parsed.detail;
        item.errorAction = parsed.action;
        this.pump();
        this.emit();
      });
  }

  private emit(): void {
    this.onChange(this.getItems());
  }
}

function normalizeError(err: unknown): {
  message: string;
  detail: string | null;
  action: 'open-settings' | null;
} {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (typeof rec.message === 'string') {
      return {
        message: rec.message,
        detail: typeof rec.detail === 'string' ? rec.detail : null,
        action: rec.action === 'open-settings' ? 'open-settings' : null,
      };
    }
  }
  return {
    message: 'Не вдалося завантажити відео.',
    detail: err instanceof Error ? err.message : String(err),
    action: null,
  };
}
