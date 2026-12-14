import { describe, it, expect, vi } from 'vitest';
import { DownloadQueue } from '../src/main/engine/queue';
import type {
  MediaDownloadHandle,
  MediaDownloadProgress,
  MediaDownloadResult,
  MediaProvider,
  ProviderAuthContext,
} from '../src/main/engine/provider';
import type { AppSettings, MediaMetadata, PlatformInfo, QualityPresetId } from '../src/shared/types';

function createDeferred<T>() {
  let resolve!: (val: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeSettings(overrides: Partial<AppSettings> = {}): AppSettings {
  return {
    downloadDir: 'C:\\Users\\SLAVA\\Downloads',
    groupByPlatform: false,
    defaultQuality: '2k',
    autoDownload: false,
    clipboardWatchOnFocus: false,
    maxConcurrentDownloads: 2,
    cookieSourceMode: 'none',
    customCookieFilePath: '',
    language: 'auto',
    ...overrides,
  };
}

describe('DownloadQueue', () => {
  it('enforces maxConcurrentDownloads and promotes queued items automatically', async () => {
    const activeHandles: Array<{
      url: string;
      deferred: ReturnType<typeof createDeferred<MediaDownloadResult>>;
      onProgress: (p: MediaDownloadProgress) => void;
      cancelled: boolean;
    }> = [];

    const provider: MediaProvider = {
      id: 'mock',
      supports: () => true,
      inspect: async () => ({} as MediaMetadata),
      download: ({ url, onProgress }): MediaDownloadHandle => {
        const deferred = createDeferred<MediaDownloadResult>();
        const entry = { url, deferred, onProgress, cancelled: false };
        activeHandles.push(entry);
        return {
          promise: deferred.promise,
          cancel: () => {
            entry.cancelled = true;
            deferred.reject(new Error('CANCELLED'));
          },
        };
      },
    };

    const settings = makeSettings({ maxConcurrentDownloads: 1 });
    const onChange = vi.fn();
    const queue = new DownloadQueue({
      provider,
      getSettings: () => settings,
      getAuthContext: (): ProviderAuthContext => ({
        instagramCookieFile: null,
        cookieSourceMode: 'none',
        customCookieFilePath: '',
      }),
      getFileSize: () => 2048,
      onChange,
    });

    const first = queue.enqueue({ url: 'https://youtu.be/vid1' });
    const second = queue.enqueue({ url: 'https://youtu.be/vid2' });

    expect(activeHandles).toHaveLength(1);
    expect(queue.getItems().find((i) => i.id === first.id)?.status).toBe('downloading');
    expect(queue.getItems().find((i) => i.id === second.id)?.status).toBe('queued');

    // Emit progress on first
    activeHandles[0].onProgress({
      phase: 'downloading',
      percent: 55,
      speedText: '5 MiB/s',
      etaText: '00:04',
      downloadedBytes: 500,
      totalBytes: 1000,
    });
    expect(queue.getItems().find((i) => i.id === first.id)?.progress).toBe(55);

    // Complete first -> second should start immediately
    activeHandles[0].deferred.resolve({ outputPath: 'C:\\Downloads\\vid1.mp4' });
    await new Promise((r) => setTimeout(r, 15));

    expect(queue.getItems().find((i) => i.id === first.id)?.status).toBe('completed');
    expect(queue.getItems().find((i) => i.id === first.id)?.fileSizeBytes).toBe(2048);
    expect(activeHandles).toHaveLength(2);
    expect(queue.getItems().find((i) => i.id === second.id)?.status).toBe('downloading');
  });

  it('cancels an active download, marks it cancelled, and advances the queue', async () => {
    const cancelSpy = vi.fn();
    let callCount = 0;

    const provider: MediaProvider = {
      id: 'mock',
      supports: () => true,
      inspect: async () => ({} as MediaMetadata),
      download: () => {
        callCount++;
        const deferred = createDeferred<MediaDownloadResult>();
        return {
          promise: deferred.promise,
          cancel: () => {
            cancelSpy();
            deferred.reject(new Error('CANCELLED'));
          },
        };
      },
    };

    const queue = new DownloadQueue({
      provider,
      getSettings: () => makeSettings({ maxConcurrentDownloads: 1 }),
      getAuthContext: () => ({
        instagramCookieFile: null,
        cookieSourceMode: 'none',
        customCookieFilePath: '',
      }),
      getFileSize: () => null,
      onChange: () => {},
    });

    const first = queue.enqueue({ url: 'https://youtu.be/one' });
    const second = queue.enqueue({ url: 'https://youtu.be/two' });

    expect(callCount).toBe(1);
    queue.cancel(first.id);
    await new Promise((r) => setTimeout(r, 15));

    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(queue.getItems().find((i) => i.id === first.id)?.status).toBe('cancelled');
    expect(callCount).toBe(2);
    expect(queue.getItems().find((i) => i.id === second.id)?.status).toBe('downloading');
  });

  it('retries a failed download and clears completed items cleanly', async () => {
    let attempt = 0;
    const provider: MediaProvider = {
      id: 'mock',
      supports: () => true,
      inspect: async () => ({} as MediaMetadata),
      download: () => {
        attempt++;
        if (attempt === 1) {
          return {
            promise: Promise.reject({
              message: 'Instagram просить авторизацію.',
              detail: 'HTTP Error 401',
              action: 'open-settings',
            }),
            cancel: () => {},
          };
        }
        return {
          promise: Promise.resolve({ outputPath: 'C:\\Downloads\\ok.mp4' }),
          cancel: () => {},
        };
      },
    };

    const queue = new DownloadQueue({
      provider,
      getSettings: () => makeSettings(),
      getAuthContext: () => ({
        instagramCookieFile: null,
        cookieSourceMode: 'none',
        customCookieFilePath: '',
      }),
      getFileSize: () => 512,
      onChange: () => {},
    });

    const item = queue.enqueue({ url: 'https://www.instagram.com/reel/abc/' });
    await new Promise((r) => setTimeout(r, 15));

    const failed = queue.getItems().find((i) => i.id === item.id);
    expect(failed?.status).toBe('failed');
    expect(failed?.errorAction).toBe('open-settings');

    queue.retry(item.id);
    await new Promise((r) => setTimeout(r, 15));

    expect(queue.getItems().find((i) => i.id === item.id)?.status).toBe('completed');
    queue.clearCompleted();
    expect(queue.getItems()).toHaveLength(0);
  });

  it('reports hasActiveDownloads accurately and cancels all on shutdown', () => {
    const cancelSpy = vi.fn();
    const provider: MediaProvider = {
      id: 'mock',
      supports: () => true,
      inspect: async () => ({} as MediaMetadata),
      download: () => {
        const deferred = createDeferred<MediaDownloadResult>();
        return {
          promise: deferred.promise,
          cancel: () => {
            cancelSpy();
            deferred.reject(new Error('CANCELLED'));
          },
        };
      },
    };

    const queue = new DownloadQueue({
      provider,
      getSettings: () => makeSettings({ maxConcurrentDownloads: 2 }),
      getAuthContext: () => ({
        instagramCookieFile: null,
        cookieSourceMode: 'none',
        customCookieFilePath: '',
      }),
      getFileSize: () => null,
      onChange: () => {},
    });

    expect(queue.hasActiveDownloads()).toBe(false);
    queue.enqueue({ url: 'https://youtu.be/a', quality: '2k' as QualityPresetId });
    expect(queue.hasActiveDownloads()).toBe(true);
    queue.cancelAll();
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(queue.hasActiveDownloads()).toBe(false);
  });

  it('deduplicates already active URL with same quality instead of spawning duplicates', () => {
    let calls = 0;
    const provider: MediaProvider = {
      id: 'mock',
      supports: () => true,
      inspect: async () => ({} as MediaMetadata),
      download: () => {
        calls++;
        const deferred = createDeferred<MediaDownloadResult>();
        return { promise: deferred.promise, cancel: () => deferred.reject(new Error('CANCELLED')) };
      },
    };

    const queue = new DownloadQueue({
      provider,
      getSettings: () => makeSettings(),
      getAuthContext: () => ({
        instagramCookieFile: null,
        cookieSourceMode: 'none',
        customCookieFilePath: '',
      }),
      getFileSize: () => null,
      onChange: () => {},
    });

    const a = queue.enqueue({ url: 'https://youtu.be/same', quality: '2k' });
    const b = queue.enqueue({ url: 'https://youtu.be/same', quality: '2k' });
    expect(a.id).toBe(b.id);
    expect(calls).toBe(1);

    // Different quality (e.g., MP3 of same URL) IS allowed!
    const c = queue.enqueue({ url: 'https://youtu.be/same', quality: 'mp3' });
    expect(c.id).not.toBe(a.id);
    expect(calls).toBe(2);
    queue.cancelAll();
  });

  it('ignores spoofed platform metadata, sanitizes invalid quality, and updates title during download', () => {
    let capturedPlatformId = '';
    let capturedQuality = '';
    let triggerTitle: ((title: string) => void) | undefined;

    const provider: MediaProvider = {
      id: 'mock',
      supports: () => true,
      inspect: async () => ({} as MediaMetadata),
      download: ({ platform, quality, onTitle }) => {
        capturedPlatformId = platform.id;
        capturedQuality = quality;
        triggerTitle = onTitle;
        const deferred = createDeferred<MediaDownloadResult>();
        return { promise: deferred.promise, cancel: () => deferred.reject(new Error('CANCELLED')) };
      },
    };

    const queue = new DownloadQueue({
      provider,
      getSettings: () => makeSettings({ defaultQuality: '2k' }),
      getAuthContext: () => ({
        instagramCookieFile: null,
        cookieSourceMode: 'none',
        customCookieFilePath: '',
      }),
      getFileSize: () => null,
      onChange: () => {},
    });

    const item = queue.enqueue({
      url: 'https://youtu.be/realvid',
      quality: 'invalid-preset' as QualityPresetId,
      metadata: {
        platform: {
          id: 'instagram',
          label: 'Instagram',
          folderName: '..',
          hostname: 'instagram.com',
          isKnownPlatform: true,
        },
      },
    });

    expect(capturedPlatformId).toBe('youtube');
    expect(capturedQuality).toBe('2k');
    triggerTitle?.('Справжня назва автозавантаженого відео');
    expect(queue.getItems().find((i) => i.id === item.id)?.title).toBe(
      'Справжня назва автозавантаженого відео'
    );

    // Accepts dynamic valid resolution like '480p'
    const dynamicItem = queue.enqueue({ url: 'https://youtu.be/vid480', quality: '480p' });
    expect(dynamicItem.quality).toBe('480p');
    expect(capturedQuality).toBe('480p');
    queue.cancelAll();
  });
});

export type _UnusedPlatformCheck = PlatformInfo;
