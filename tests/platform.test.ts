import { describe, it, expect } from 'vitest';
import {
  extractSafeUrl,
  detectPlatform,
  isKnownPlatformUrl,
} from '../src/shared/platform';

describe('extractSafeUrl', () => {
  it('extracts a clean TikTok URL from share text with Ukrainian copy and punctuation', () => {
    const raw = 'Дивись це круте відео! https://vm.tiktok.com/ZM6abc123/ — реально топ.';
    expect(extractSafeUrl(raw)).toBe('https://vm.tiktok.com/ZM6abc123/');
  });

  it('trims trailing punctuation wrapped around URLs', () => {
    expect(extractSafeUrl('(https://www.instagram.com/reel/C8xyz123/?igsh=abc),')).toBe(
      'https://www.instagram.com/reel/C8xyz123/?igsh=abc'
    );
  });

  it('accepts direct http and https links with whitespace', () => {
    expect(extractSafeUrl('   https://youtu.be/dQw4w9WgXcQ   ')).toBe(
      'https://youtu.be/dQw4w9WgXcQ'
    );
    expect(extractSafeUrl('http://pin.it/3AbCdEf')).toBe('http://pin.it/3AbCdEf');
  });

  it('rejects dangerous schemes and CLI flag injection attempts', () => {
    expect(extractSafeUrl('file:///C:/Windows/System32/calc.exe')).toBeNull();
    expect(extractSafeUrl('javascript:alert(1)')).toBeNull();
    expect(extractSafeUrl('--exec "calc.exe"')).toBeNull();
    expect(extractSafeUrl('not a link at all')).toBeNull();
    expect(extractSafeUrl('')).toBeNull();
  });

  it('rejects URLs containing whitespace or control characters', () => {
    expect(extractSafeUrl('https://tiktok.com/\n--exec=calc')).toBe('https://tiktok.com/');
    expect(extractSafeUrl('https://')).toBeNull();
  });
});

describe('detectPlatform', () => {
  it('detects TikTok across main and short domains', () => {
    expect(detectPlatform('https://www.tiktok.com/@user/video/123').id).toBe('tiktok');
    expect(detectPlatform('https://vm.tiktok.com/ZM6abc/').id).toBe('tiktok');
    expect(detectPlatform('https://vt.tiktok.com/ZS9xyz/').id).toBe('tiktok');
    expect(detectPlatform('https://m.tiktok.com/v/123.html').folderName).toBe('TikTok');
  });

  it('detects Instagram reels and posts', () => {
    const info = detectPlatform('https://www.instagram.com/reel/ABC123/');
    expect(info.id).toBe('instagram');
    expect(info.label).toBe('Instagram');
    expect(info.isKnownPlatform).toBe(true);
    expect(detectPlatform('https://instagr.am/p/ABC/').id).toBe('instagram');
  });

  it('detects Pinterest including localized TLDs and pin.it', () => {
    expect(detectPlatform('https://pin.it/4abcXYZ').id).toBe('pinterest');
    expect(detectPlatform('https://www.pinterest.com/pin/123456/').id).toBe('pinterest');
    expect(detectPlatform('https://pl.pinterest.com/pin/123456/').id).toBe('pinterest');
    expect(detectPlatform('https://pinterest.co.uk/pin/123456/').id).toBe('pinterest');
  });

  it('detects YouTube, X/Twitter, and Reddit', () => {
    expect(detectPlatform('https://youtu.be/abc123').id).toBe('youtube');
    expect(detectPlatform('https://www.youtube.com/shorts/abc123').id).toBe('youtube');
    expect(detectPlatform('https://x.com/user/status/123').id).toBe('x');
    expect(detectPlatform('https://twitter.com/user/status/123').id).toBe('x');
    expect(detectPlatform('https://www.reddit.com/r/videos/comments/abc/title/').id).toBe('reddit');
    expect(detectPlatform('https://redd.it/abc123').id).toBe('reddit');
  });

  it('falls back to generic web platform for other valid video sites', () => {
    const info = detectPlatform('https://vimeo.com/123456789');
    expect(info.id).toBe('web');
    expect(info.label).toBe('vimeo.com');
    expect(info.folderName).toBe('Web');
    expect(info.isKnownPlatform).toBe(false);
  });

  it('does not spoof known platforms via substring tricks in query or subdomain', () => {
    expect(detectPlatform('https://evil-tiktok.com/video').id).toBe('web');
    expect(detectPlatform('https://example.com/?next=https://instagram.com/reel/1').id).toBe('web');
  });
});

describe('isKnownPlatformUrl', () => {
  it('returns true only for the 6 whitelisted video platforms for clipboard focus watch', () => {
    expect(isKnownPlatformUrl('https://www.tiktok.com/@a/video/1')).toBe(true);
    expect(isKnownPlatformUrl('https://www.instagram.com/reel/123/')).toBe(true);
    expect(isKnownPlatformUrl('https://pin.it/abc')).toBe(true);
    expect(isKnownPlatformUrl('https://youtu.be/abc')).toBe(true);
    expect(isKnownPlatformUrl('https://x.com/u/status/1')).toBe(true);
    expect(isKnownPlatformUrl('https://www.reddit.com/r/a/comments/1/x')).toBe(true);
  });

  it('returns false for unrelated websites like GitHub, Google Docs, or banking', () => {
    expect(isKnownPlatformUrl('https://github.com/korolslava/spool')).toBe(false);
    expect(isKnownPlatformUrl('https://docs.google.com/document/d/123')).toBe(false);
    expect(isKnownPlatformUrl('https://vimeo.com/123')).toBe(false);
  });
});
