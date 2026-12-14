import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import type { DownloadQuality, MediaMetadata, PlatformInfo } from '../../shared/types';
import { detectPlatform } from '../../shared/platform';
import { fetchThumbnailAsDataUrl } from '../thumbnail';
import type {
  MediaDownloadHandle,
  MediaDownloadProgress,
  MediaDownloadResult,
  MediaProvider,
  ProviderAuthContext,
} from './provider';
import type { EngineBinPaths } from './ytdlp-args';
import { buildDownloadArgs, buildInspectArgs } from './ytdlp-args';
import {
  isProcessingLine,
  parseFinalFileLine,
  parseMetadataJson,
  parseProgressLine,
  parseTitleLine,
  translateYtDlpError,
} from './ytdlp-parser';

const INSPECT_TIMEOUT_MS = 30000;

function isPathInsideDir(candidatePath: string, parentDir: string): boolean {
  const resolvedParent = path.resolve(parentDir);
  const resolvedCandidate = path.resolve(candidatePath);
  const rel =
    process.platform === 'win32'
      ? path.relative(resolvedParent.toLowerCase(), resolvedCandidate.toLowerCase())
      : path.relative(resolvedParent, resolvedCandidate);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function killProcessTree(pid: number | undefined, sync = false): void {
  if (!pid) return;
  if (process.platform === 'win32') {
    if (sync) {
      try {
        execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
          timeout: 3000,
        });
      } catch {
        // Process already exited
      }
      return;
    }
    const killer = spawn('taskkill', ['/PID', String(pid), '/T', '/F'], {
      shell: false,
      windowsHide: true,
      stdio: 'ignore',
    });
    killer.unref();
  } else {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // Process already exited
    }
  }
}

function cleanupPartFiles(destinationFiles: Set<string>, outputDir: string): void {
  for (const dest of destinationFiles) {
    const candidates = [`${dest}.part`, `${dest}.ytdl`, `${dest}.temp`];
    for (const file of candidates) {
      if (!isPathInsideDir(file, outputDir)) continue;
      try {
        if (fs.existsSync(file)) {
          fs.rmSync(file, { force: true });
        }
      } catch {
        // Best-effort cleanup
      }
    }
  }
}

export class YtDlpProvider implements MediaProvider {
  readonly id = 'yt-dlp';
  private readonly getBinPaths: () => EngineBinPaths;

  constructor(getBinPaths: () => EngineBinPaths) {
    this.getBinPaths = getBinPaths;
  }

  supports(_url: string, _platform: PlatformInfo): boolean {
    return true;
  }

  async inspect(url: string, auth: ProviderAuthContext): Promise<MediaMetadata> {
    const binPaths = this.getBinPaths();
    if (!fs.existsSync(binPaths.ytDlpPath)) {
      throw new Error('Рушій завантаження ще не встановлено. Дочекайтесь завершення підготовки.');
    }

    const platform = detectPlatform(url);
    const args = buildInspectArgs({ url, platform, binPaths, auth });

    const { stdout, stderr, exitCode } = await new Promise<{
      stdout: string;
      stderr: string;
      exitCode: number | null;
    }>((resolve, reject) => {
      const child = spawn(binPaths.ytDlpPath, args, {
        shell: false,
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      });

      let stdoutBuf = '';
      let stderrBuf = '';
      const timer = setTimeout(() => {
        killProcessTree(child.pid);
        reject(new Error('Час очікування інформації про відео вичерпано. Спробуйте ще раз.'));
      }, INSPECT_TIMEOUT_MS);

      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        stdoutBuf += chunk;
      });
      child.stderr.on('data', (chunk: string) => {
        stderrBuf += chunk;
      });

      child.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });

      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({ stdout: stdoutBuf, stderr: stderrBuf, exitCode: code });
      });
    });

    if (exitCode !== 0 || !stdout.trim()) {
      const translated = translateYtDlpError(stderr || 'Exit code ' + exitCode, platform.id);
      throw translated;
    }

    const parsed = parseMetadataJson(stdout, url);
    const thumbnailDataUrl = await fetchThumbnailAsDataUrl(parsed.thumbnailUrl);

    return {
      url: parsed.url,
      webpageUrl: parsed.webpageUrl,
      id: parsed.id,
      title: parsed.title,
      uploader: parsed.uploader,
      durationSec: parsed.durationSec,
      thumbnailDataUrl,
      platform: parsed.platform,
      maxHeight: parsed.maxHeight,
      availableHeights: parsed.availableHeights,
    };
  }

  download(params: {
    url: string;
    platform: PlatformInfo;
    quality: DownloadQuality;
    outputDir: string;
    auth: ProviderAuthContext;
    onProgress: (progress: MediaDownloadProgress) => void;
    onTitle?: (title: string) => void;
  }): MediaDownloadHandle {
    const binPaths = this.getBinPaths();
    const args = buildDownloadArgs({
      url: params.url,
      platform: params.platform,
      quality: params.quality,
      outputDir: params.outputDir,
      binPaths,
      auth: params.auth,
    });

    let cancelled = false;
    const seenDestinations = new Set<string>();
    let finalFilePath: string | null = null;
    let stderrBuf = '';

    const child = spawn(binPaths.ytDlpPath, args, {
      shell: false,
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });

    let lineBuffer = '';
    const processLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line) return;

      const finalPath = parseFinalFileLine(line);
      if (finalPath) {
        finalFilePath = finalPath;
        return;
      }

      const title = parseTitleLine(line);
      if (title) {
        params.onTitle?.(title);
        return;
      }

      const destMatch = line.match(/^\[download\] Destination:\s+(.+)$/);
      if (destMatch) {
        seenDestinations.add(destMatch[1].trim());
        return;
      }

      const alreadyMatch = line.match(/^\[download\]\s+(.+)\s+has already been downloaded$/);
      if (alreadyMatch) {
        finalFilePath = alreadyMatch[1].trim();
        return;
      }

      if (isProcessingLine(line)) {
        params.onProgress({
          phase: 'processing',
          percent: 99,
          speedText: '',
          etaText: '',
          downloadedBytes: null,
          totalBytes: null,
        });
        return;
      }

      const prog = parseProgressLine(line);
      if (prog) {
        params.onProgress({
          phase: 'downloading',
          percent: prog.percent,
          speedText: prog.speedText,
          etaText: prog.etaText,
          downloadedBytes: prog.downloadedBytes,
          totalBytes: prog.totalBytes,
        });
      }
    };

    const handleChunk = (chunk: string) => {
      lineBuffer += chunk;
      const lines = lineBuffer.split(/\r?\n/);
      lineBuffer = lines.pop() ?? '';
      for (const line of lines) {
        processLine(line);
      }
    };

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', handleChunk);
    child.stderr.on('data', (chunk: string) => {
      stderrBuf += chunk;
      // yt-dlp writes progress lines to stdout, but sometimes status messages appear on stderr
      for (const line of chunk.split(/\r?\n/)) {
        if (isProcessingLine(line)) {
          processLine(line);
        }
      }
    });

    const promise = new Promise<MediaDownloadResult>((resolve, reject) => {
      child.on('error', (err) => {
        if (cancelled) {
          reject(new Error('CANCELLED'));
          return;
        }
        reject({
          message: 'Не вдалося запустити рушій yt-dlp. Спробуйте оновити його в Налаштуваннях.',
          detail: err.message,
          action: 'open-settings',
        });
      });

      child.on('close', (code) => {
        if (lineBuffer.trim()) {
          processLine(lineBuffer);
          lineBuffer = '';
        }

        if (cancelled) {
          setTimeout(() => cleanupPartFiles(seenDestinations, params.outputDir), 400);
          reject(new Error('CANCELLED'));
          return;
        }

        if (code !== 0) {
          const translated = translateYtDlpError(
            stderrBuf || `yt-dlp завершився з кодом ${code}`,
            params.platform.id
          );
          reject(translated);
          return;
        }

        const resolvedPath =
          finalFilePath ?? Array.from(seenDestinations).pop() ?? params.outputDir;
        resolve({ outputPath: resolvedPath });
      });
    });

    return {
      promise,
      cancel: (options?: { sync?: boolean }) => {
        cancelled = true;
        killProcessTree(child.pid, Boolean(options?.sync));
        if (options?.sync) {
          cleanupPartFiles(seenDestinations, params.outputDir);
        }
      },
    };
  }
}
