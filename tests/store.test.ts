import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AppStore } from '../src/main/store';
import type { DownloadItem } from '../src/shared/types';
import { detectPlatform } from '../src/shared/platform';

function makeHistoryItem(idx: number): DownloadItem {
  return {
    id: `item-${idx}`,
    url: `https://youtu.be/vid${idx}`,
    title: `Video ${idx}`,
    uploader: 'Creator',
    platform: detectPlatform(`https://youtu.be/vid${idx}`),
    quality: '2k',
    thumbnailDataUrl: null,
    durationSec: 42,
    status: 'completed',
    progress: 100,
    speedText: '',
    etaText: '',
    downloadedBytes: 1024,
    totalBytes: 1024,
    outputPath: `C:\\Downloads\\vid${idx}.mp4`,
    fileSizeBytes: 1024,
    errorMessage: null,
    errorDetail: null,
    errorAction: null,
    createdAt: 1000 + idx,
    completedAt: 2000 + idx,
  };
}

describe('AppStore', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spool-store-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns sensible defaults on fresh directory and persists updates atomically', () => {
    const store = new AppStore(tmpDir, 'C:\\Users\\SLAVA\\Downloads');
    const defaults = store.getSettings();
    expect(defaults.downloadDir).toBe('C:\\Users\\SLAVA\\Downloads');
    expect(defaults.defaultQuality).toBe('2k');
    expect(defaults.groupByPlatform).toBe(false);
    expect(defaults.autoDownload).toBe(false);
    expect(defaults.clipboardWatchOnFocus).toBe(false);
    expect(defaults.maxConcurrentDownloads).toBe(2);
    expect(defaults.language).toBe('auto');

    const updated = store.updateSettings({
      autoDownload: true,
      maxConcurrentDownloads: 99, // should clamp to 4
      language: 'en',
    });
    expect(updated.autoDownload).toBe(true);
    expect(updated.maxConcurrentDownloads).toBe(4);
    expect(updated.language).toBe('en');

    // Re-open store from disk
    const reloaded = new AppStore(tmpDir, 'C:\\Users\\SLAVA\\Downloads');
    expect(reloaded.getSettings().autoDownload).toBe(true);
    expect(reloaded.getSettings().maxConcurrentDownloads).toBe(4);
    expect(reloaded.getSettings().language).toBe('en');
  });

  it('recovers cleanly from corrupt JSON config without throwing', () => {
    fs.writeFileSync(path.join(tmpDir, 'config.json'), '{not valid json', 'utf8');
    const store = new AppStore(tmpDir, 'C:\\Users\\SLAVA\\Downloads');
    expect(store.getSettings().defaultQuality).toBe('2k');
  });

  it('trims persisted history to at most 100 entries', () => {
    const store = new AppStore(tmpDir, 'C:\\Users\\SLAVA\\Downloads');
    const items = Array.from({ length: 120 }, (_, i) => makeHistoryItem(i));
    store.saveHistory(items);

    const reloaded = new AppStore(tmpDir, 'C:\\Users\\SLAVA\\Downloads');
    const loaded = reloaded.getHistory();
    expect(loaded).toHaveLength(100);
    expect(loaded[0].id).toBe('item-0');
  });
});
