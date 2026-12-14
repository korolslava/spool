import fs from 'node:fs';
import path from 'node:path';
import type {
  AppLanguageSetting,
  AppSettings,
  CookieSourceMode,
  DownloadItem,
  QualityPresetId,
  WindowBounds,
} from '../shared/types';

const MAX_HISTORY_ITEMS = 100;
const VALID_QUALITIES = new Set<QualityPresetId>(['2k', '1080p', '720p', 'mp3']);
const VALID_COOKIE_MODES = new Set<CookieSourceMode>(['none', 'firefox', 'file']);
const VALID_LANGUAGES = new Set<AppLanguageSetting>(['auto', 'en', 'uk']);

function clampConcurrency(value: unknown, fallback = 2): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(1, Math.min(4, num));
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);
}

function safeReadJson<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

interface PersistedConfigFile {
  settings?: Partial<AppSettings>;
  windowBounds?: WindowBounds;
}

export class AppStore {
  private readonly configPath: string;
  private readonly historyPath: string;
  private readonly defaultDownloadDir: string;
  private settings: AppSettings;
  private windowBounds: WindowBounds | null = null;
  private history: DownloadItem[];

  constructor(userDataDir: string, defaultDownloadDir: string) {
    this.configPath = path.join(userDataDir, 'config.json');
    this.historyPath = path.join(userDataDir, 'history.json');
    this.defaultDownloadDir = defaultDownloadDir;

    const loaded = safeReadJson<PersistedConfigFile>(this.configPath);
    this.settings = this.normalizeSettings(loaded?.settings);
    this.windowBounds = this.normalizeBounds(loaded?.windowBounds);

    const loadedHistory = safeReadJson<DownloadItem[]>(this.historyPath);
    this.history = Array.isArray(loadedHistory)
      ? loadedHistory.slice(0, MAX_HISTORY_ITEMS).map((item) => {
          // Any interrupted in-progress item from a previous crash becomes cancelled
          if (
            item.status === 'queued' ||
            item.status === 'downloading' ||
            item.status === 'processing'
          ) {
            return { ...item, status: 'cancelled', speedText: '', etaText: '' };
          }
          return item;
        })
      : [];
  }

  private normalizeSettings(raw?: Partial<AppSettings>): AppSettings {
    const downloadDir =
      typeof raw?.downloadDir === 'string' && raw.downloadDir.trim()
        ? raw.downloadDir.trim()
        : this.defaultDownloadDir;

    const defaultQuality: QualityPresetId =
      raw?.defaultQuality && VALID_QUALITIES.has(raw.defaultQuality)
        ? raw.defaultQuality
        : '2k';

    const cookieSourceMode: CookieSourceMode =
      raw?.cookieSourceMode && VALID_COOKIE_MODES.has(raw.cookieSourceMode)
        ? raw.cookieSourceMode
        : 'none';

    const language: AppLanguageSetting =
      raw?.language && VALID_LANGUAGES.has(raw.language) ? raw.language : 'auto';

    return {
      downloadDir,
      groupByPlatform: Boolean(raw?.groupByPlatform),
      defaultQuality,
      autoDownload: Boolean(raw?.autoDownload),
      clipboardWatchOnFocus: Boolean(raw?.clipboardWatchOnFocus),
      maxConcurrentDownloads: clampConcurrency(raw?.maxConcurrentDownloads, 2),
      cookieSourceMode,
      customCookieFilePath:
        typeof raw?.customCookieFilePath === 'string' ? raw.customCookieFilePath : '',
      language,
    };
  }

  private normalizeBounds(raw?: WindowBounds): WindowBounds | null {
    if (!raw || typeof raw.width !== 'number' || typeof raw.height !== 'number') {
      return null;
    }
    return {
      x: typeof raw.x === 'number' ? Math.round(raw.x) : undefined,
      y: typeof raw.y === 'number' ? Math.round(raw.y) : undefined,
      width: Math.max(680, Math.round(raw.width)),
      height: Math.max(520, Math.round(raw.height)),
    };
  }

  private persistConfig(): void {
    const payload: PersistedConfigFile = {
      settings: this.settings,
      ...(this.windowBounds ? { windowBounds: this.windowBounds } : {}),
    };
    atomicWriteJson(this.configPath, payload);
  }

  getSettings(): AppSettings {
    return { ...this.settings };
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    this.settings = this.normalizeSettings({ ...this.settings, ...patch });
    this.persistConfig();
    return this.getSettings();
  }

  getWindowBounds(): WindowBounds | null {
    return this.windowBounds ? { ...this.windowBounds } : null;
  }

  saveWindowBounds(bounds: WindowBounds): void {
    this.windowBounds = this.normalizeBounds(bounds);
    this.persistConfig();
  }

  getHistory(): DownloadItem[] {
    return this.history.map((item) => ({ ...item }));
  }

  saveHistory(items: DownloadItem[]): void {
    this.history = items.slice(0, MAX_HISTORY_ITEMS).map((item) => ({ ...item }));
    atomicWriteJson(this.historyPath, this.history);
  }
}
