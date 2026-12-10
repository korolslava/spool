import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AdmZip from 'adm-zip';
import type {
  EngineProgressEvent,
  EngineStatus,
  EngineUpdateResult,
} from '../../shared/types';
import type { EngineBinPaths } from './ytdlp-args';

const execFileAsync = promisify(execFile);

const USER_AGENT = 'Spool-Desktop/1.0 (+https://github.com/korolslava/spool)';
const YTDLP_RELEASE_API = 'https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest';
const FFMPEG_RELEASE_API = 'https://api.github.com/repos/yt-dlp/FFmpeg-Builds/releases/latest';
const DENO_RELEASE_API = 'https://api.github.com/repos/denoland/deno/releases/latest';

interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubRelease {
  tag_name: string;
  assets: GitHubReleaseAsset[];
}

export function parseSha256Sums(content: string, filename: string): string | null {
  const target = filename.trim().toLowerCase();
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
    if (match) {
      const candidateName = path.basename(match[2].trim()).toLowerCase();
      if (candidateName === target) {
        return match[1].toLowerCase();
      }
    }
  }

  // Support PowerShell Get-FileHash output format (used by Deno Windows .sha256sum)
  for (const line of lines) {
    const psMatch = line.match(/^Hash\s*:\s*([a-fA-F0-9]{64})$/i);
    if (psMatch) {
      return psMatch[1].toLowerCase();
    }
  }

  // Fallback for single-hash checksum files
  if (lines.length === 1 && /^[a-fA-F0-9]{64}$/.test(lines[0])) {
    return lines[0].toLowerCase();
  }

  return null;
}

export async function verifyFileSha256(filePath: string, expectedHex: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => {
      const actual = hash.digest('hex').toLowerCase();
      resolve(actual === expectedHex.trim().toLowerCase());
    });
  });
}

/**
 * Extracts only the exact whitelisted filenames flat into destDir.
 * Protects against zip-slip path traversal and ignores documentation/extras.
 */
export function extractWhitelistedBinaries(
  zipPath: string,
  targetNames: readonly string[],
  destDir: string
): string[] {
  fs.mkdirSync(destDir, { recursive: true });
  const allowed = new Set(targetNames.map((n) => n.toLowerCase()));
  const zip = new AdmZip(zipPath);
  const extracted: string[] = [];

  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    const baseName = path.basename(entry.entryName);
    if (!allowed.has(baseName.toLowerCase())) continue;

    const targetPath = path.join(destDir, baseName);
    const tempPath = `${targetPath}.tmp`;
    fs.writeFileSync(tempPath, entry.getData());
    replaceFileSync(tempPath, targetPath);
    extracted.push(baseName);
  }

  return extracted;
}

function replaceFileSync(srcPath: string, destPath: string): void {
  try {
    fs.renameSync(srcPath, destPath);
  } catch {
    fs.rmSync(destPath, { force: true });
    fs.renameSync(srcPath, destPath);
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/vnd.github+json',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} при зверненні до GitHub Releases`);
  }
  return (await res.json()) as T;
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} при завантаженні контрольної суми`);
  }
  return await res.text();
}

async function downloadFileWithProgress(
  url: string,
  destPath: string,
  onProgress: (percent: number | null) => void
): Promise<void> {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(180000),
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok || !res.body) {
    throw new Error(`Не вдалося завантажити файл (HTTP ${res.status})`);
  }

  const totalBytes = Number.parseInt(res.headers.get('content-length') || '', 10);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const writer = fs.createWriteStream(destPath);

  let received = 0;
  let lastReported = -1;
  const reader = res.body.getReader();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      if (!writer.write(Buffer.from(value))) {
        await new Promise<void>((resolve) => writer.once('drain', resolve));
      }

      received += value.byteLength;
      if (Number.isFinite(totalBytes) && totalBytes > 0) {
        const pct = Math.min(100, Math.round((received / totalBytes) * 100));
        if (pct !== lastReported) {
          lastReported = pct;
          onProgress(pct);
        }
      } else if (lastReported === -1) {
        lastReported = 0;
        onProgress(null);
      }
    }
    await new Promise<void>((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
      writer.end();
    });
  } catch (err) {
    writer.destroy();
    fs.rmSync(destPath, { force: true });
    throw err;
  }
}

export class EngineBinaryManager {
  readonly binDir: string;
  private installing = false;
  private updating = false;
  private cachedYtDlpVersion: string | null = null;
  private lastError: string | null = null;

  constructor(userDataDir: string) {
    this.binDir = path.join(userDataDir, 'bin');
  }

  getBinPaths(): EngineBinPaths {
    const denoPath = path.join(this.binDir, 'deno.exe');
    return {
      ytDlpPath: path.join(this.binDir, 'yt-dlp.exe'),
      binDir: this.binDir,
      denoPath: fs.existsSync(denoPath) ? denoPath : null,
    };
  }

  private hasYtDlp(): boolean {
    return fs.existsSync(path.join(this.binDir, 'yt-dlp.exe'));
  }

  private hasFfmpeg(): boolean {
    return (
      fs.existsSync(path.join(this.binDir, 'ffmpeg.exe')) &&
      fs.existsSync(path.join(this.binDir, 'ffprobe.exe'))
    );
  }

  private hasDeno(): boolean {
    return fs.existsSync(path.join(this.binDir, 'deno.exe'));
  }

  async readYtDlpVersion(): Promise<string | null> {
    if (!this.hasYtDlp()) {
      this.cachedYtDlpVersion = null;
      return null;
    }
    try {
      const { stdout } = await execFileAsync(path.join(this.binDir, 'yt-dlp.exe'), ['--version'], {
        timeout: 8000,
        windowsHide: true,
      });
      this.cachedYtDlpVersion = stdout.trim() || null;
      return this.cachedYtDlpVersion;
    } catch {
      return this.cachedYtDlpVersion;
    }
  }

  async getStatus(): Promise<EngineStatus> {
    const ytDlpPresent = this.hasYtDlp();
    const ffmpegInstalled = this.hasFfmpeg();
    const denoInstalled = this.hasDeno();
    if (ytDlpPresent && !this.cachedYtDlpVersion) {
      await this.readYtDlpVersion();
    }
    return {
      ready: ytDlpPresent && ffmpegInstalled && denoInstalled,
      installing: this.installing,
      updating: this.updating,
      ytDlpVersion: ytDlpPresent ? this.cachedYtDlpVersion : null,
      ffmpegInstalled,
      denoInstalled,
      binDir: this.binDir,
      error: this.lastError,
    };
  }

  async ensureInstalled(
    onProgress: (ev: EngineProgressEvent) => void,
    onStatusChange?: (status: EngineStatus) => void
  ): Promise<EngineStatus> {
    if (this.installing) {
      return this.getStatus();
    }

    this.installing = true;
    this.lastError = null;
    onStatusChange?.(await this.getStatus());
    fs.mkdirSync(this.binDir, { recursive: true });

    try {
      if (!this.hasYtDlp()) {
        await this.downloadYtDlp(onProgress);
      }
      if (!this.hasFfmpeg()) {
        await this.downloadFfmpeg(onProgress);
      }
      if (!this.hasDeno()) {
        await this.downloadDeno(onProgress);
      }

      onProgress({ stage: 'verifying', message: 'Перевірка версії рушія…', percent: null });
      await this.readYtDlpVersion();
      onProgress({ stage: 'done', message: 'Рушій готовий до роботи', percent: 100 });
    } catch (err) {
      this.lastError =
        err instanceof Error
          ? err.message
          : 'Не вдалося завантажити компоненти рушія. Перевірте інтернет.';
    } finally {
      this.installing = false;
    }

    const finalStatus = await this.getStatus();
    onStatusChange?.(finalStatus);
    return finalStatus;
  }

  async updateYtDlp(
    hasActiveDownloads: () => boolean,
    onProgress: (ev: EngineProgressEvent) => void,
    onStatusChange?: (status: EngineStatus) => void
  ): Promise<EngineUpdateResult> {
    if (hasActiveDownloads()) {
      throw new Error('Дочекайтесь завершення активних завантажень перед оновленням рушія.');
    }
    if (this.installing || this.updating) {
      throw new Error('Оновлення вже виконується.');
    }

    this.updating = true;
    this.lastError = null;
    onStatusChange?.(await this.getStatus());

    try {
      const previousVersion = await this.readYtDlpVersion();
      onProgress({ stage: 'verifying', message: 'Перевірка оновлень yt-dlp…', percent: null });
      const release = await fetchJson<GitHubRelease>(YTDLP_RELEASE_API);
      const latestTag = release.tag_name.trim();

      if (previousVersion && previousVersion === latestTag) {
        return {
          updated: false,
          previousVersion,
          currentVersion: previousVersion,
          message: `Встановлена найсвіжіша версія yt-dlp (${previousVersion}).`,
        };
      }

      await this.downloadYtDlpFromRelease(release, onProgress);
      const currentVersion = await this.readYtDlpVersion();
      onProgress({ stage: 'done', message: 'yt-dlp успішно оновлено', percent: 100 });

      return {
        updated: true,
        previousVersion,
        currentVersion,
        message: `Рушій yt-dlp оновлено до версії ${currentVersion ?? latestTag}.`,
      };
    } finally {
      this.updating = false;
      onStatusChange?.(await this.getStatus());
    }
  }

  private async downloadYtDlp(onProgress: (ev: EngineProgressEvent) => void): Promise<void> {
    onProgress({ stage: 'yt-dlp', message: 'Пошук останньої версії yt-dlp…', percent: 0 });
    const release = await fetchJson<GitHubRelease>(YTDLP_RELEASE_API);
    await this.downloadYtDlpFromRelease(release, onProgress);
  }

  private async downloadYtDlpFromRelease(
    release: GitHubRelease,
    onProgress: (ev: EngineProgressEvent) => void
  ): Promise<void> {
    const exeAsset = release.assets.find((a) => a.name === 'yt-dlp.exe');
    if (!exeAsset) {
      throw new Error('У релізі yt-dlp не знайдено yt-dlp.exe');
    }

    const tempExe = path.join(this.binDir, `yt-dlp.${Date.now()}.tmp.exe`);
    await downloadFileWithProgress(exeAsset.browser_download_url, tempExe, (percent) => {
      onProgress({
        stage: 'yt-dlp',
        message: `Завантаження yt-dlp (${release.tag_name})…`,
        percent,
      });
    });

    const sumsAsset = release.assets.find((a) => a.name === 'SHA2-256SUMS');
    if (!sumsAsset) {
      fs.rmSync(tempExe, { force: true });
      throw new Error('У релізі yt-dlp відсутній файл SHA2-256SUMS для перевірки цілісності.');
    }
    onProgress({ stage: 'verifying', message: 'Перевірка SHA-256 yt-dlp…', percent: null });
    const sumsText = await fetchText(sumsAsset.browser_download_url);
    const expected = parseSha256Sums(sumsText, 'yt-dlp.exe');
    if (!expected || !(await verifyFileSha256(tempExe, expected))) {
      fs.rmSync(tempExe, { force: true });
      throw new Error('Контрольна сума SHA-256 для yt-dlp.exe не збіглася.');
    }

    replaceFileSync(tempExe, path.join(this.binDir, 'yt-dlp.exe'));
  }

  private async downloadFfmpeg(onProgress: (ev: EngineProgressEvent) => void): Promise<void> {
    onProgress({ stage: 'ffmpeg', message: 'Пошук збірки ffmpeg для Windows…', percent: 0 });
    const release = await fetchJson<GitHubRelease>(FFMPEG_RELEASE_API);
    const zipAsset =
      release.assets.find((a) => a.name === 'ffmpeg-master-latest-win64-gpl.zip') ??
      release.assets.find((a) => /win64-gpl\.zip$/i.test(a.name) && !/shared/i.test(a.name));

    if (!zipAsset) {
      throw new Error('Не знайдено архів ffmpeg для Windows x64.');
    }

    const tempZip = path.join(this.binDir, `ffmpeg.${Date.now()}.tmp.zip`);
    try {
      await downloadFileWithProgress(zipAsset.browser_download_url, tempZip, (percent) => {
        onProgress({ stage: 'ffmpeg', message: 'Завантаження ffmpeg…', percent });
      });

      const sumsAsset = release.assets.find((a) => a.name === 'checksums.sha256');
      if (sumsAsset) {
        onProgress({ stage: 'verifying', message: 'Перевірка SHA-256 ffmpeg…', percent: null });
        const sumsText = await fetchText(sumsAsset.browser_download_url);
        const expected = parseSha256Sums(sumsText, zipAsset.name);
        if (expected && !(await verifyFileSha256(tempZip, expected))) {
          throw new Error('Контрольна сума SHA-256 для ffmpeg не збіглася.');
        }
      }

      onProgress({ stage: 'ffmpeg', message: 'Розпакування ffmpeg та ffprobe…', percent: null });
      const extracted = extractWhitelistedBinaries(
        tempZip,
        ['ffmpeg.exe', 'ffprobe.exe'],
        this.binDir
      );
      if (!extracted.includes('ffmpeg.exe') || !extracted.includes('ffprobe.exe')) {
        throw new Error('В архіві ffmpeg не знайдено ffmpeg.exe або ffprobe.exe.');
      }
    } finally {
      fs.rmSync(tempZip, { force: true });
    }
  }

  private async downloadDeno(onProgress: (ev: EngineProgressEvent) => void): Promise<void> {
    onProgress({ stage: 'deno', message: 'Пошук JS-рантайму Deno для YouTube…', percent: 0 });
    const release = await fetchJson<GitHubRelease>(DENO_RELEASE_API);
    const zipAsset = release.assets.find((a) => a.name === 'deno-x86_64-pc-windows-msvc.zip');
    if (!zipAsset) {
      throw new Error('Не знайдено архів Deno для Windows x64.');
    }

    const tempZip = path.join(this.binDir, `deno.${Date.now()}.tmp.zip`);
    try {
      await downloadFileWithProgress(zipAsset.browser_download_url, tempZip, (percent) => {
        onProgress({ stage: 'deno', message: 'Завантаження JS-рантайму Deno…', percent });
      });

      const shaAsset = release.assets.find(
        (a) => a.name === `${zipAsset.name}.sha256sum` || a.name === 'SHASUMS256.txt'
      );
      if (!shaAsset) {
        throw new Error('У релізі Deno відсутній файл SHA-256 для перевірки цілісності.');
      }
      onProgress({ stage: 'verifying', message: 'Перевірка SHA-256 Deno…', percent: null });
      const shaText = await fetchText(shaAsset.browser_download_url);
      const expected = parseSha256Sums(shaText, zipAsset.name);
      if (!expected || !(await verifyFileSha256(tempZip, expected))) {
        throw new Error('Контрольна сума SHA-256 для Deno не збіглася.');
      }

      onProgress({ stage: 'deno', message: 'Розпакування Deno…', percent: null });
      const extracted = extractWhitelistedBinaries(tempZip, ['deno.exe'], this.binDir);
      if (!extracted.includes('deno.exe')) {
        throw new Error('В архіві Deno не знайдено deno.exe.');
      }
    } finally {
      fs.rmSync(tempZip, { force: true });
    }
  }
}
