import path from 'node:path';
import type { PlatformInfo, QualityPresetId } from '../../shared/types';
import { extractSafeUrl } from '../../shared/platform';
import type { ProviderAuthContext } from './provider';

export interface EngineBinPaths {
  ytDlpPath: string;
  binDir: string;
  denoPath: string | null;
}

export const PROGRESS_PREFIX = 'SPOOL_PROG|';
export const FINAL_FILE_PREFIX = 'SPOOL_FILE|';

const PROGRESS_TEMPLATE =
  `download:${PROGRESS_PREFIX}%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s`;

function assertSafeHttpUrl(url: string): string {
  const safe = extractSafeUrl(url);
  if (!safe || safe !== url.trim()) {
    throw new Error('Некоректне посилання: дозволено лише http:// або https://');
  }
  return safe;
}

function appendAuthArgs(
  args: string[],
  platform: PlatformInfo,
  auth: ProviderAuthContext
): void {
  // Strictly scope built-in Instagram session cookies to Instagram only
  if (platform.id === 'instagram' && auth.instagramCookieFile) {
    args.push('--cookies', auth.instagramCookieFile);
    return;
  }

  if (auth.cookieSourceMode === 'firefox') {
    args.push('--cookies-from-browser', 'firefox');
  } else if (auth.cookieSourceMode === 'file' && auth.customCookieFilePath.trim()) {
    args.push('--cookies', auth.customCookieFilePath.trim());
  }
}

function appendCommonRuntimeArgs(args: string[], binPaths: EngineBinPaths): void {
  args.push('--no-playlist', '--no-exec', '--no-warnings', '--encoding', 'utf-8');
  if (binPaths.denoPath) {
    args.push('--js-runtimes', `deno:${binPaths.denoPath}`);
  }
}

export function resolveOutputDirectory(
  baseDir: string,
  groupByPlatform: boolean,
  platform: PlatformInfo
): string {
  if (!groupByPlatform) {
    return baseDir;
  }
  const safeFolder = platform.folderName.replace(/[<>:"/\\|?*]/g, '').trim() || 'Web';
  return path.join(baseDir, safeFolder);
}

export function buildInspectArgs(params: {
  url: string;
  platform: PlatformInfo;
  binPaths: EngineBinPaths;
  auth: ProviderAuthContext;
}): string[] {
  const safeUrl = assertSafeHttpUrl(params.url);
  const args: string[] = ['--dump-single-json', '--skip-download'];
  appendCommonRuntimeArgs(args, params.binPaths);
  appendAuthArgs(args, params.platform, params.auth);
  args.push('--', safeUrl);
  return args;
}

export function buildDownloadArgs(params: {
  url: string;
  platform: PlatformInfo;
  quality: QualityPresetId;
  outputDir: string;
  binPaths: EngineBinPaths;
  auth: ProviderAuthContext;
}): string[] {
  const safeUrl = assertSafeHttpUrl(params.url);
  const outputTemplate = path.join(params.outputDir, '%(title).120B [%(id)s].%(ext)s');

  const args: string[] = [];
  appendCommonRuntimeArgs(args, params.binPaths);
  args.push(
    '--ffmpeg-location',
    params.binPaths.binDir,
    '--windows-filenames',
    '--concurrent-fragments',
    '4',
    '--newline',
    '--progress-template',
    PROGRESS_TEMPLATE,
    '--print',
    `after_move:${FINAL_FILE_PREFIX}%(filepath)s`,
    '-o',
    outputTemplate
  );

  switch (params.quality) {
    case '2k':
      args.push(
        '-f',
        'bv*[height<=1440]+ba/b[height<=1440]/b',
        '-S',
        'res:1440,ext:mp4:m4a,vcodec:h264',
        '--merge-output-format',
        'mp4',
        '--remux-video',
        'mp4',
        '--embed-metadata'
      );
      break;
    case '1080p':
      args.push(
        '-f',
        'bv*[height<=1080][vcodec^=avc1]+ba[acodec^=mp4a]/bv*[height<=1080]+ba/b[height<=1080]/b',
        '-S',
        'res:1080,vcodec:h264,acodec:aac,ext:mp4:m4a',
        '--merge-output-format',
        'mp4',
        '--remux-video',
        'mp4',
        '--embed-metadata'
      );
      break;
    case '720p':
      args.push(
        '-f',
        'bv*[height<=720][vcodec^=avc1]+ba[acodec^=mp4a]/bv*[height<=720]+ba/b[height<=720]/b',
        '-S',
        'res:720,vcodec:h264,acodec:aac,ext:mp4:m4a',
        '--merge-output-format',
        'mp4',
        '--remux-video',
        'mp4',
        '--embed-metadata'
      );
      break;
    case 'mp3':
      args.push(
        '-f',
        'bestaudio/best',
        '-x',
        '--audio-format',
        'mp3',
        '--audio-quality',
        '0',
        '--embed-thumbnail',
        '--add-metadata'
      );
      break;
  }

  appendAuthArgs(args, params.platform, params.auth);
  args.push('--', safeUrl);
  return args;
}
