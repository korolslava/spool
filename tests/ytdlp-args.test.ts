import { describe, it, expect } from 'vitest';
import {
  buildInspectArgs,
  buildDownloadArgs,
  resolveOutputDirectory,
} from '../src/main/engine/ytdlp-args';
import { detectPlatform } from '../src/shared/platform';
import type { ProviderAuthContext } from '../src/main/engine/provider';

const binPaths = {
  ytDlpPath: 'C:\\Users\\SLAVA\\AppData\\Roaming\\Spool\\bin\\yt-dlp.exe',
  binDir: 'C:\\Users\\SLAVA\\AppData\\Roaming\\Spool\\bin',
  denoPath: 'C:\\Users\\SLAVA\\AppData\\Roaming\\Spool\\bin\\deno.exe',
};

const emptyAuth: ProviderAuthContext = {
  instagramCookieFile: null,
  cookieSourceMode: 'none',
  customCookieFilePath: '',
};

describe('buildInspectArgs', () => {
  it('includes security flags, deno runtime, no-playlist, and -- URL separator', () => {
    const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const args = buildInspectArgs({
      url,
      platform: detectPlatform(url),
      binPaths,
      auth: emptyAuth,
    });

    expect(args).toContain('--dump-single-json');
    expect(args).toContain('--skip-download');
    expect(args).toContain('--no-playlist');
    expect(args).toContain('--no-exec');
    expect(args).toContain('--js-runtimes');
    expect(args).toContain(`deno:${binPaths.denoPath}`);
    expect(args.slice(-2)).toEqual(['--', url]);
  });

  it('scopes built-in Instagram cookies strictly to Instagram URLs and NEVER leaks them to YouTube/TikTok', () => {
    const authWithIg: ProviderAuthContext = {
      instagramCookieFile: 'C:\\Users\\SLAVA\\AppData\\Roaming\\Spool\\auth\\instagram.cookies.txt',
      cookieSourceMode: 'none',
      customCookieFilePath: '',
    };

    const igUrl = 'https://www.instagram.com/reel/C8xyz/';
    const igArgs = buildInspectArgs({
      url: igUrl,
      platform: detectPlatform(igUrl),
      binPaths,
      auth: authWithIg,
    });
    expect(igArgs).toContain('--cookies');
    expect(igArgs).toContain(authWithIg.instagramCookieFile);

    const ytUrl = 'https://www.youtube.com/watch?v=abc';
    const ytArgs = buildInspectArgs({
      url: ytUrl,
      platform: detectPlatform(ytUrl),
      binPaths,
      auth: authWithIg,
    });
    expect(ytArgs).not.toContain('--cookies');
    expect(ytArgs).not.toContain(authWithIg.instagramCookieFile);

    const ttUrl = 'https://www.tiktok.com/@user/video/123';
    const ttArgs = buildInspectArgs({
      url: ttUrl,
      platform: detectPlatform(ttUrl),
      binPaths,
      auth: authWithIg,
    });
    expect(ttArgs).not.toContain('--cookies');
  });

  it('rejects unsafe non-http URLs before building args', () => {
    expect(() =>
      buildInspectArgs({
        url: '--exec=calc.exe',
        platform: detectPlatform('https://example.com'),
        binPaths,
        auth: emptyAuth,
      })
    ).toThrow();
  });
});

describe('buildDownloadArgs', () => {
  it('builds dynamic numeric resolution args (e.g. 480p) using -S res:480 for both landscape and vertical videos', () => {
    const url = 'https://www.youtube.com/watch?v=abc123';
    const args = buildDownloadArgs({
      url,
      platform: detectPlatform(url),
      quality: '480p',
      outputDir: 'C:\\Users\\SLAVA\\Downloads',
      binPaths,
      auth: emptyAuth,
    });

    expect(args).toContain('-f');
    expect(args[args.indexOf('-f') + 1]).toBe('bv*+ba/b');
    expect(args).toContain('-S');
    expect(args[args.indexOf('-S') + 1]).toContain('res:480');
    expect(args).toContain('--merge-output-format');
    expect(args[args.indexOf('--merge-output-format') + 1]).toBe('mp4');
    expect(args.slice(-2)).toEqual(['--', url]);
  });

  it('builds 2k MP4 args with fast remux, 1440p res cap, concurrent fragments, structured progress, and final path print', () => {
    const url = 'https://www.youtube.com/watch?v=abc123';
    const args = buildDownloadArgs({
      url,
      platform: detectPlatform(url),
      quality: '2k',
      outputDir: 'C:\\Users\\SLAVA\\Downloads',
      binPaths,
      auth: emptyAuth,
    });

    expect(args).toContain('-f');
    expect(args[args.indexOf('-f') + 1]).toBe('bv*+ba/b');
    expect(args).toContain('-S');
    expect(args[args.indexOf('-S') + 1]).toContain('res:1440');
    expect(args).toContain('--merge-output-format');
    expect(args[args.indexOf('--merge-output-format') + 1]).toBe('mp4');
    expect(args).toContain('--remux-video');
    expect(args[args.indexOf('--remux-video') + 1]).toBe('mp4');
    expect(args).toContain('--concurrent-fragments');
    expect(args).toContain('--windows-filenames');
    expect(args).toContain('--no-exec');
    expect(args).toContain('--no-playlist');
    expect(args).toContain('--print');
    expect(args).toContain('--no-quiet');
    expect(args).toContain('--no-simulate');
    expect(args).toContain('--progress');
    expect(args).toContain('-P');
    expect(args[args.indexOf('-P') + 1]).toBe('C:\\Users\\SLAVA\\Downloads');
    expect(args[args.indexOf('-o') + 1]).toBe('%(title).120B [%(id)s].%(ext)s');
    expect(args.some((a) => a.includes('after_move:SPOOL_FILE|'))).toBe(true);
    expect(args.some((a) => a.includes('before_dl:SPOOL_TITLE|'))).toBe(true);
    expect(args.some((a) => a.includes('download:SPOOL_PROG|'))).toBe(true);
    expect(args.slice(-2)).toEqual(['--', url]);
  });

  it('does not leak Instagram cookies when a spoofed platform object is passed for a YouTube URL', () => {
    const url = 'https://www.youtube.com/watch?v=abc123';
    const spoofedPlatform = detectPlatform('https://www.instagram.com/reel/spoof/');
    const args = buildDownloadArgs({
      url,
      platform: spoofedPlatform,
      quality: '2k',
      outputDir: 'C:\\Users\\SLAVA\\Downloads',
      binPaths,
      auth: {
        instagramCookieFile: 'C:\\Users\\SLAVA\\AppData\\Roaming\\Spool\\auth\\instagram.cookies.txt',
        cookieSourceMode: 'none',
        customCookieFilePath: '',
      },
    });
    expect(args).not.toContain('--cookies');
  });

  it('scopes Firefox/custom cookies to known platforms and does not send them to arbitrary unknown domains', () => {
    const unknownUrl = 'https://random-unknown-site.example/video.mp4';
    const args = buildDownloadArgs({
      url: unknownUrl,
      platform: detectPlatform(unknownUrl),
      quality: '2k',
      outputDir: 'C:\\Users\\SLAVA\\Downloads',
      binPaths,
      auth: {
        instagramCookieFile: null,
        cookieSourceMode: 'firefox',
        customCookieFilePath: '',
      },
    });
    expect(args).not.toContain('--cookies-from-browser');
  });

  it('builds 1080p preset prioritizing H.264/AAC for universal playback', () => {
    const url = 'https://www.tiktok.com/@creator/video/999';
    const args = buildDownloadArgs({
      url,
      platform: detectPlatform(url),
      quality: '1080p',
      outputDir: 'C:\\Users\\SLAVA\\Downloads',
      binPaths,
      auth: emptyAuth,
    });

    expect(args[args.indexOf('-S') + 1]).toContain('res:1080');
    expect(args[args.indexOf('-S') + 1]).toContain('vcodec:h264');
    expect(args[args.indexOf('-S') + 1]).toContain('acodec:aac');
    expect(args).toContain('--merge-output-format');
  });

  it('builds mp3 audio extraction args with embedded thumbnail and metadata', () => {
    const url = 'https://youtu.be/abc123';
    const args = buildDownloadArgs({
      url,
      platform: detectPlatform(url),
      quality: 'mp3',
      outputDir: 'C:\\Users\\SLAVA\\Downloads',
      binPaths,
      auth: emptyAuth,
    });

    expect(args).toContain('-x');
    expect(args).toContain('--audio-format');
    expect(args[args.indexOf('--audio-format') + 1]).toBe('mp3');
    expect(args).toContain('--audio-quality');
    expect(args[args.indexOf('--audio-quality') + 1]).toBe('0');
    expect(args).toContain('--embed-thumbnail');
    expect(args).toContain('--add-metadata');
  });

  it('uses firefox cookies only when configured and no built-in IG cookie overrides it', () => {
    const url = 'https://www.pinterest.com/pin/12345/';
    const args = buildDownloadArgs({
      url,
      platform: detectPlatform(url),
      quality: '2k',
      outputDir: 'C:\\Users\\SLAVA\\Downloads',
      binPaths,
      auth: {
        instagramCookieFile: null,
        cookieSourceMode: 'firefox',
        customCookieFilePath: '',
      },
    });
    expect(args).toContain('--cookies-from-browser');
    expect(args[args.indexOf('--cookies-from-browser') + 1]).toBe('firefox');
  });
});

describe('resolveOutputDirectory', () => {
  it('returns base download dir when platform grouping is off, and platform subfolder when on', () => {
    const platform = detectPlatform('https://vm.tiktok.com/ZM6abc/');
    expect(resolveOutputDirectory('C:\\Users\\SLAVA\\Downloads', false, platform)).toBe(
      'C:\\Users\\SLAVA\\Downloads'
    );
    expect(resolveOutputDirectory('C:\\Users\\SLAVA\\Downloads', true, platform)).toMatch(
      /Downloads[\\/]TikTok$/
    );
  });

  it('blocks directory traversal folderName values like ".."', () => {
    const evilPlatform = {
      ...detectPlatform('https://example.com'),
      folderName: '..',
    };
    expect(resolveOutputDirectory('C:\\Users\\SLAVA\\Downloads', true, evilPlatform)).toMatch(
      /Downloads[\\/]Web$/
    );
  });
});
