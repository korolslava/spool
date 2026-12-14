import { describe, it, expect } from 'vitest';
import {
  parseProgressLine,
  parseFinalFileLine,
  parseTitleLine,
  isProcessingLine,
  parseMetadataJson,
  translateYtDlpError,
} from '../src/main/engine/ytdlp-parser';

describe('parseProgressLine', () => {
  it('parses structured SPOOL_PROG output cleanly', () => {
    const line = 'SPOOL_PROG| 42.5%| 8.42MiB/s|00:05|12582912|29606848|NA';
    const parsed = parseProgressLine(line);
    expect(parsed).toEqual({
      percent: 42.5,
      speedText: '8.42MiB/s',
      etaText: '00:05',
      downloadedBytes: 12582912,
      totalBytes: 29606848,
    });
  });

  it('uses total_bytes_estimate when total_bytes is NA', () => {
    const line = 'SPOOL_PROG| 10.0%| 2.1MiB/s|00:12|1000000|NA|10000000';
    const parsed = parseProgressLine(line);
    expect(parsed?.totalBytes).toBe(10000000);
  });

  it('returns null for unrelated stdout lines', () => {
    expect(parseProgressLine('[youtube] Extracting URL: https://...')).toBeNull();
  });
});

describe('parseFinalFileLine & isProcessingLine', () => {
  it('extracts final file path from SPOOL_FILE line and title from SPOOL_TITLE line', () => {
    expect(parseFinalFileLine('SPOOL_FILE|C:\\Users\\SLAVA\\Downloads\\Video [123].mp4')).toBe(
      'C:\\Users\\SLAVA\\Downloads\\Video [123].mp4'
    );
    expect(parseFinalFileLine('regular line')).toBeNull();
    expect(parseTitleLine('SPOOL_TITLE|Крутий TikTok без водяного знаку')).toBe(
      'Крутий TikTok без водяного знаку'
    );
    expect(parseTitleLine('regular line')).toBeNull();
  });

  it('detects ffmpeg merge / remux / audio extraction lines', () => {
    expect(isProcessingLine('[Merger] Merging formats into "video.mp4"')).toBe(true);
    expect(isProcessingLine('[VideoRemuxer] Remuxing video from webm to mp4')).toBe(true);
    expect(isProcessingLine('[ExtractAudio] Destination: song.mp3')).toBe(true);
    expect(isProcessingLine('[download] Destination: video.mp4')).toBe(false);
  });
});

describe('parseMetadataJson', () => {
  it('extracts title, uploader, duration, thumbnail, and deduplicated available heights', () => {
    const raw = JSON.stringify({
      id: 'abc123',
      title: 'Тестове відео',
      uploader: 'CreatorUA',
      duration: 64.2,
      thumbnail: 'https://cdn.example.com/thumb.jpg',
      webpage_url: 'https://www.youtube.com/watch?v=abc123',
      formats: [
        { height: 720, vcodec: 'avc1.64001f' },
        { height: 1080, vcodec: 'avc1.640028' },
        { height: 1440, vcodec: 'vp09.00.51' },
        { height: null, vcodec: 'none', acodec: 'mp4a' },
      ],
    });

    const parsed = parseMetadataJson(raw, 'https://youtu.be/abc123');
    expect(parsed.id).toBe('abc123');
    expect(parsed.title).toBe('Тестове відео');
    expect(parsed.uploader).toBe('CreatorUA');
    expect(parsed.durationSec).toBe(64);
    expect(parsed.maxHeight).toBe(1440);
    expect(parsed.availableHeights).toEqual([1440, 1080, 720]);
    expect(parsed.platform.id).toBe('youtube');
  });

  it('uses shortest side for vertical TikTok/Reels videos and filters out mhtml storyboards and near-duplicates', () => {
    const raw = JSON.stringify({
      id: 'tt-vertical',
      title: 'Вертикальний TikTok',
      uploader: '@creator',
      duration: 18,
      webpage_url: 'https://www.tiktok.com/@creator/video/123',
      formats: [
        { width: 1080, height: 1920, vcodec: 'h264', ext: 'mp4' },
        { width: 1076, height: 1912, vcodec: 'hevc', ext: 'mp4' },
        { width: 576, height: 1024, vcodec: 'h264', ext: 'mp4' },
        { width: 160, height: 90, vcodec: '', ext: 'mhtml', protocol: 'mhtml' },
      ],
    });

    const parsed = parseMetadataJson(raw, 'https://vm.tiktok.com/ZM6abc/');
    expect(parsed.maxHeight).toBe(1080);
    expect(parsed.availableHeights).toEqual([1080, 576]);
  });
});

describe('translateYtDlpError', () => {
  it('maps Instagram auth wall to Ukrainian guidance with open-settings action', () => {
    const err = translateYtDlpError(
      'ERROR: [Instagram] C8xyz: Requested content is not available, rate-limit reached or login required. Use --cookies-from-browser',
      'instagram'
    );
    expect(err.message).toContain('Instagram');
    expect(err.message).toContain('авторизац');
    expect(err.action).toBe('open-settings');
  });

  it('maps private/deleted videos cleanly', () => {
    const err = translateYtDlpError('ERROR: Private video. Sign in if you have been granted access', 'youtube');
    expect(err.message).toContain('приватн');
  });

  it('maps unsupported URLs cleanly', () => {
    const err = translateYtDlpError('ERROR: Unsupported URL: https://example.com/page', 'web');
    expect(err.message).toContain('Не вдалося знайти відео');
  });

  it('maps locked cookie DB errors cleanly', () => {
    const err = translateYtDlpError(
      'ERROR: Could not copy Chrome cookie database. PermissionError',
      'instagram'
    );
    expect(err.message).toContain('куки');
    expect(err.action).toBe('open-settings');
  });
});
