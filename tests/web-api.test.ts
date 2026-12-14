import { describe, expect, it } from 'vitest';
import {
  buildContentDisposition,
  buildWebDownloadArgs,
  buildWebInspectArgs,
  createRateLimiter,
  extractSafeWebUrl,
  isValidQualityParam,
  parseInspectJson,
  resolveCorsOrigin,
} from '../web-api/core.mjs';

describe('web-api/core SSRF-safe URL validation', () => {
  it('accepts public https media URLs and strips share captions', () => {
    expect(
      extractSafeWebUrl('Дивись це відео https://vm.tiktok.com/ZM6abc123/ дуже круто')
    ).toBe('https://vm.tiktok.com/ZM6abc123/');
    expect(extractSafeWebUrl('https://pin.it/4nordicRoom')).toBe('https://pin.it/4nordicRoom');
  });

  it('rejects non-http schemes, localhost, metadata, and private IP ranges', () => {
    const blocked = [
      'file:///etc/passwd',
      'javascript:alert(1)',
      'http://localhost:8080/admin',
      'http://127.0.0.1/secret',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.1/internal',
      'http://192.168.1.50/',
      'http://172.16.0.4/',
      'http://[::1]/',
      'https://user:pass@example.com/video',
      'not a url',
    ];
    for (const bad of blocked) {
      expect(extractSafeWebUrl(bad), `should reject ${bad}`).toBeNull();
    }
  });
});

describe('web-api/core quality validation and yt-dlp args', () => {
  it('validates allowed presets and numeric resolution strings', () => {
    expect(isValidQualityParam('2k')).toBe(true);
    expect(isValidQualityParam('1080p')).toBe(true);
    expect(isValidQualityParam('480p')).toBe(true);
    expect(isValidQualityParam('mp3')).toBe(true);
    expect(isValidQualityParam('2160p')).toBe(true);

    expect(isValidQualityParam('99999p')).toBe(false);
    expect(isValidQualityParam('--exec')).toBe(false);
    expect(isValidQualityParam('')).toBe(false);
  });

  it('builds hardened inspect arguments with -- terminator and no-exec', () => {
    const args = buildWebInspectArgs('https://youtu.be/abc123');
    expect(args).toContain('--dump-single-json');
    expect(args).toContain('--no-playlist');
    expect(args).toContain('--no-exec');
    const sepIdx = args.indexOf('--');
    expect(sepIdx).toBeGreaterThan(0);
    expect(args[sepIdx + 1]).toBe('https://youtu.be/abc123');
  });

  it('builds hardened video download args targeting exact resolution cap', () => {
    const args = buildWebDownloadArgs('https://pin.it/abc', '480p', '/tmp/spool/%(id)s.%(ext)s');
    expect(args).toContain('--no-playlist');
    expect(args).toContain('--no-exec');
    expect(args).toContain('--max-filesize');
    expect(args).toContain('--merge-output-format');
    expect(args).toContain('mp4');
    const sIdx = args.indexOf('-S');
    expect(sIdx).toBeGreaterThan(-1);
    expect(args[sIdx + 1]).toContain('res:480');
    expect(args.at(-2)).toBe('--');
    expect(args.at(-1)).toBe('https://pin.it/abc');
  });

  it('builds hardened mp3 audio extraction args', () => {
    const args = buildWebDownloadArgs('https://youtu.be/abc', 'mp3', '/tmp/spool/%(id)s.%(ext)s');
    expect(args).toContain('-x');
    expect(args).toContain('--audio-format');
    expect(args).toContain('mp3');
    expect(args).toContain('--no-exec');
    expect(args.at(-2)).toBe('--');
  });
});

describe('web-api/core inspect parser', () => {
  it('detects vertical video resolution via shortest side and deduplicates highest-first', () => {
    const parsed = parseInspectJson(
      JSON.stringify({
        title: 'Vertical TikTok Clip',
        uploader: '@creator',
        duration: 32,
        thumbnail: 'https://cdn.example.com/t.jpg',
        formats: [
          { vcodec: 'h264', width: 1080, height: 1920 },
          { vcodec: 'h264', width: 576, height: 1024 },
          { vcodec: 'h264', width: 576, height: 1024 },
          { vcodec: 'none', acodec: 'aac' },
        ],
      })
    );

    expect(parsed.title).toBe('Vertical TikTok Clip');
    expect(parsed.author).toBe('@creator');
    expect(parsed.durationSec).toBe(32);
    expect(parsed.availableHeights).toEqual([1080, 576]);
    expect(parsed.maxHeight).toBe(1080);
  });
});

describe('web-api/core filename sanitization, CORS, and rate limiter', () => {
  it('builds safe Content-Disposition headers without CRLF or path traversal', () => {
    const header = buildContentDisposition('../../Привіт "Відео"\r\nX-Inject: 1', 'mp4');
    expect(header).not.toMatch(/[\r\n]/);
    expect(header).not.toContain('..');
    expect(header).toContain('attachment; filename="');
    expect(header).toContain("filename*=UTF-8''");
    expect(header).toContain('.mp4');
  });

  it('enforces sliding-window rate limits per IP', () => {
    let now = 1_000_000;
    const limiter = createRateLimiter({ maxRequests: 2, windowMs: 60_000, now: () => now });

    expect(limiter.check('1.2.3.4').allowed).toBe(true);
    expect(limiter.check('1.2.3.4').allowed).toBe(true);
    const third = limiter.check('1.2.3.4');
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSec).toBeGreaterThan(0);

    // Different IP unaffected
    expect(limiter.check('5.6.7.8').allowed).toBe(true);

    // Window expires
    now += 61_000;
    expect(limiter.check('1.2.3.4').allowed).toBe(true);
  });

  it('matches configured CORS origins safely', () => {
    expect(resolveCorsOrigin('https://korolslava.github.io', 'https://korolslava.github.io')).toBe(
      'https://korolslava.github.io'
    );
    expect(
      resolveCorsOrigin(
        'https://spool.app',
        'https://korolslava.github.io,https://spool.app'
      )
    ).toBe('https://spool.app');
    expect(resolveCorsOrigin('https://evil.example', 'https://korolslava.github.io')).toBeNull();
    expect(resolveCorsOrigin('https://anything.example', '*')).toBe('*');
  });
});
