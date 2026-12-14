import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { AppUpdateInstallResult, AppUpdateState } from '../shared/types';
import { parseSha256Sums, verifyFileSha256 } from './engine/binaries';

const RELEASES_LATEST_API = 'https://api.github.com/repos/korolslava/spool/releases/latest';
const USER_AGENT = 'Spool-Desktop-Updater/1.2 (+https://github.com/korolslava/spool)';

export interface UpdaterReleaseAsset {
  name: string;
  browser_download_url: string;
}

export interface UpdaterRelease {
  tag_name: string;
  html_url: string;
  body?: string;
  assets: UpdaterReleaseAsset[];
}

export interface AppUpdaterOptions {
  userDataDir: string;
  currentVersion: string;
  installMode: 'portable' | 'installer';
  onStateChange: (state: AppUpdateState) => void;
  fetchLatestRelease?: () => Promise<UpdaterRelease>;
  fetchText?: (url: string) => Promise<string>;
  downloadFile?: (
    url: string,
    destPath: string,
    onProgress: (percent: number | null) => void
  ) => Promise<void>;
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string;
}

function parseSemver(raw: string): ParsedSemver {
  const cleaned = raw.trim().replace(/^v/i, '');
  const [core, prerelease = ''] = cleaned.split('-', 2);
  const [maj = '0', min = '0', pat = '0'] = core.split('.');
  return {
    major: Number.parseInt(maj, 10) || 0,
    minor: Number.parseInt(min, 10) || 0,
    patch: Number.parseInt(pat, 10) || 0,
    prerelease,
  };
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  if (pa.prerelease === pb.prerelease) return 0;
  if (!pa.prerelease) return 1;
  if (!pb.prerelease) return -1;
  return pa.prerelease.localeCompare(pb.prerelease);
}

export function detectInstallMode(
  env: Record<string, string | undefined>
): 'portable' | 'installer' {
  return env.PORTABLE_EXECUTABLE_FILE && env.PORTABLE_EXECUTABLE_FILE.trim().length > 0
    ? 'portable'
    : 'installer';
}

export function selectReleaseAsset(
  release: UpdaterRelease,
  installMode: 'portable' | 'installer'
): { asset: UpdaterReleaseAsset; checksumAsset: UpdaterReleaseAsset | null } | null {
  const pattern =
    installMode === 'portable'
      ? /portable.*\.exe$/i
      : /setup.*\.exe$/i;

  const asset = release.assets.find((a) => pattern.test(a.name));
  if (!asset) return null;

  const checksumAsset =
    release.assets.find((a) => /^SHA256SUMS(\.txt)?$/i.test(a.name)) ?? null;

  return { asset, checksumAsset };
}

function isInsideDir(candidatePath: string, dirPath: string): boolean {
  const resolvedDir = path.resolve(dirPath);
  const resolvedCandidate = path.resolve(candidatePath);
  const rel =
    process.platform === 'win32'
      ? path.relative(resolvedDir.toLowerCase(), resolvedCandidate.toLowerCase())
      : path.relative(resolvedDir, resolvedCandidate);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

async function defaultFetchLatestRelease(): Promise<UpdaterRelease> {
  const res = await fetch(RELEASES_LATEST_API, {
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/vnd.github+json',
    },
  });
  if (!res.ok) {
    throw new Error(`Не вдалося перевірити оновлення (HTTP ${res.status}).`);
  }
  return (await res.json()) as UpdaterRelease;
}

async function defaultFetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`Не вдалося завантажити SHA256SUMS.txt (HTTP ${res.status}).`);
  }
  return await res.text();
}

async function defaultDownloadFile(
  url: string,
  destPath: string,
  onProgress: (percent: number | null) => void
): Promise<void> {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(300000),
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok || !res.body) {
    throw new Error(`Не вдалося завантажити файл оновлення (HTTP ${res.status}).`);
  }

  const totalBytes = Number.parseInt(res.headers.get('content-length') || '', 10);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const writer = fs.createWriteStream(destPath);
  const reader = res.body.getReader();

  let received = 0;
  let lastPercent = -1;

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
        if (pct !== lastPercent) {
          lastPercent = pct;
          onProgress(pct);
        }
      } else if (lastPercent === -1) {
        lastPercent = 0;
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

const PORTABLE_SWAP_PS1 = `param(
  [Parameter(Mandatory=$true)][int]$ParentPid,
  [Parameter(Mandatory=$true)][string]$CurrentExe,
  [Parameter(Mandatory=$true)][string]$NewExe
)

for ($i = 0; $i -lt 60; $i++) {
  if (-not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 350
}
Start-Sleep -Milliseconds 450

for ($attempt = 0; $attempt -lt 12; $attempt++) {
  try {
    Copy-Item -LiteralPath $NewExe -Destination $CurrentExe -Force -ErrorAction Stop
    break
  } catch {
    Start-Sleep -Milliseconds 500
  }
}

Start-Process -FilePath $CurrentExe
Remove-Item -LiteralPath $NewExe -Force -ErrorAction SilentlyContinue
`;

export class AppUpdater {
  private readonly updatesDir: string;
  private readonly fetchLatestRelease: () => Promise<UpdaterRelease>;
  private readonly fetchText: (url: string) => Promise<string>;
  private readonly downloadFile: (
    url: string,
    destPath: string,
    onProgress: (percent: number | null) => void
  ) => Promise<void>;
  private readonly onStateChange: (state: AppUpdateState) => void;

  private state: AppUpdateState;
  private checkInFlight: Promise<AppUpdateState> | null = null;

  constructor(options: AppUpdaterOptions) {
    this.updatesDir = path.join(options.userDataDir, 'updates');
    this.fetchLatestRelease = options.fetchLatestRelease ?? defaultFetchLatestRelease;
    this.fetchText = options.fetchText ?? defaultFetchText;
    this.downloadFile = options.downloadFile ?? defaultDownloadFile;
    this.onStateChange = options.onStateChange;

    this.state = {
      phase: 'idle',
      currentVersion: options.currentVersion.replace(/^v/i, ''),
      latestVersion: null,
      releaseUrl: null,
      releaseNotes: null,
      downloadPercent: null,
      downloadedFilePath: null,
      installMode: options.installMode,
      error: null,
      checkedAt: null,
    };
  }

  getState(): AppUpdateState {
    return { ...this.state };
  }

  private setState(patch: Partial<AppUpdateState>): AppUpdateState {
    this.state = { ...this.state, ...patch };
    const snapshot = this.getState();
    this.onStateChange(snapshot);
    return snapshot;
  }

  async checkForUpdates(options?: { silent?: boolean }): Promise<AppUpdateState> {
    if (this.checkInFlight) {
      return this.checkInFlight;
    }

    const silent = Boolean(options?.silent);
    const run = this.performCheck(silent).finally(() => {
      this.checkInFlight = null;
    });
    this.checkInFlight = run;
    return run;
  }

  private async performCheck(silent: boolean): Promise<AppUpdateState> {
    if (this.state.phase === 'ready' && this.state.downloadedFilePath && fs.existsSync(this.state.downloadedFilePath)) {
      return this.getState();
    }

    this.setState({ phase: 'checking', error: null });

    try {
      const release = await this.fetchLatestRelease();
      const latestVersion = release.tag_name.trim().replace(/^v/i, '');
      const now = Date.now();

      if (compareSemver(this.state.currentVersion, latestVersion) >= 0) {
        return this.setState({
          phase: 'up-to-date',
          latestVersion,
          releaseUrl: release.html_url,
          releaseNotes: release.body ?? null,
          downloadPercent: null,
          error: null,
          checkedAt: now,
        });
      }

      const picked = selectReleaseAsset(release, this.state.installMode);
      if (!picked) {
        return this.setState({
          phase: silent ? 'idle' : 'error',
          latestVersion,
          releaseUrl: release.html_url,
          error: silent
            ? null
            : `У релізі v${latestVersion} не знайдено файл для Windows (${this.state.installMode}).`,
          checkedAt: now,
        });
      }

      if (!picked.checksumAsset) {
        return this.setState({
          phase: silent ? 'idle' : 'error',
          latestVersion,
          releaseUrl: release.html_url,
          error: silent
            ? null
            : 'У релізі відсутній файл SHA-256 (SHA256SUMS.txt) для безпечної перевірки.',
          checkedAt: now,
        });
      }

      const sumsText = await this.fetchText(picked.checksumAsset.browser_download_url);
      const expectedSha = parseSha256Sums(sumsText, picked.asset.name);
      if (!expectedSha) {
        return this.setState({
          phase: silent ? 'idle' : 'error',
          latestVersion,
          releaseUrl: release.html_url,
          error: silent
            ? null
            : 'Не знайдено контрольну суму SHA-256 для файлу оновлення.',
          checkedAt: now,
        });
      }

      fs.mkdirSync(this.updatesDir, { recursive: true });
      const safeFileName = path.basename(picked.asset.name);
      const finalPath = path.join(this.updatesDir, safeFileName);

      // Reuse already verified downloaded update if present
      if (fs.existsSync(finalPath) && (await verifyFileSha256(finalPath, expectedSha))) {
        return this.setState({
          phase: 'ready',
          latestVersion,
          releaseUrl: release.html_url,
          releaseNotes: release.body ?? null,
          downloadPercent: 100,
          downloadedFilePath: finalPath,
          error: null,
          checkedAt: now,
        });
      }

      // Clean stale older update binaries before downloading the new one
      this.cleanupStaleUpdates(safeFileName);

      const tempPath = `${finalPath}.${Date.now()}.tmp`;
      this.setState({
        phase: 'downloading',
        latestVersion,
        releaseUrl: release.html_url,
        releaseNotes: release.body ?? null,
        downloadPercent: 0,
        error: null,
        checkedAt: now,
      });

      await this.downloadFile(picked.asset.browser_download_url, tempPath, (percent) => {
        this.setState({ phase: 'downloading', downloadPercent: percent });
      });

      const valid = await verifyFileSha256(tempPath, expectedSha);
      if (!valid) {
        fs.rmSync(tempPath, { force: true });
        return this.setState({
          phase: 'error',
          downloadPercent: null,
          downloadedFilePath: null,
          error: 'Контрольна сума SHA-256 завантаженого оновлення не збіглася.',
          checkedAt: Date.now(),
        });
      }

      try {
        fs.renameSync(tempPath, finalPath);
      } catch {
        fs.rmSync(finalPath, { force: true });
        fs.renameSync(tempPath, finalPath);
      }

      return this.setState({
        phase: 'ready',
        latestVersion,
        releaseUrl: release.html_url,
        releaseNotes: release.body ?? null,
        downloadPercent: 100,
        downloadedFilePath: finalPath,
        error: null,
        checkedAt: Date.now(),
      });
    } catch (err) {
      if (silent) {
        return this.setState({
          phase: 'idle',
          downloadPercent: null,
          error: null,
          checkedAt: Date.now(),
        });
      }
      return this.setState({
        phase: 'error',
        downloadPercent: null,
        error:
          err instanceof Error
            ? err.message
            : 'Не вдалося перевірити оновлення Spool.',
        checkedAt: Date.now(),
      });
    }
  }

  private cleanupStaleUpdates(keepName: string): void {
    try {
      if (!fs.existsSync(this.updatesDir)) return;
      for (const entry of fs.readdirSync(this.updatesDir)) {
        if (entry === keepName) continue;
        fs.rmSync(path.join(this.updatesDir, entry), { force: true });
      }
    } catch {
      // Best-effort cleanup
    }
  }

  installAndRestart(params: {
    isPackaged: boolean;
    portableExePath?: string;
    currentPid: number;
    hasActiveDownloads: boolean;
    openExternalUrl: (url: string) => void;
    quitApp: () => void;
  }): AppUpdateInstallResult {
    if (params.hasActiveDownloads) {
      return {
        ok: false,
        message: 'Дочекайтесь завершення активних завантажень перед оновленням програми.',
      };
    }

    if (this.state.phase !== 'ready' || !this.state.downloadedFilePath) {
      return {
        ok: false,
        message: 'Оновлення ще не завантажено.',
      };
    }

    if (!params.isPackaged) {
      if (
        this.state.releaseUrl &&
        this.state.releaseUrl.startsWith('https://github.com/korolslava/spool/')
      ) {
        params.openExternalUrl(this.state.releaseUrl);
      }
      return {
        ok: true,
        message: 'Режим розробки: відкрито сторінку релізу на GitHub.',
      };
    }

    const updateFile = this.state.downloadedFilePath;
    if (!isInsideDir(updateFile, this.updatesDir) || !fs.existsSync(updateFile)) {
      return {
        ok: false,
        message: 'Файл оновлення не знайдено. Перевірте оновлення ще раз.',
      };
    }

    if (this.state.installMode === 'portable' && params.portableExePath) {
      const scriptPath = path.join(this.updatesDir, 'apply-update.ps1');
      fs.writeFileSync(scriptPath, PORTABLE_SWAP_PS1, 'utf8');
      const child = spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-WindowStyle',
          'Hidden',
          '-File',
          scriptPath,
          '-ParentPid',
          String(params.currentPid),
          '-CurrentExe',
          params.portableExePath,
          '-NewExe',
          updateFile,
        ],
        {
          detached: true,
          shell: false,
          windowsHide: true,
          stdio: 'ignore',
        }
      );
      child.unref();
      params.quitApp();
      return { ok: true };
    }

    // NSIS installer silent upgrade + automatic relaunch (--force-run)
    const installer = spawn(updateFile, ['/S', '--force-run'], {
      detached: true,
      shell: false,
      windowsHide: true,
      stdio: 'ignore',
    });
    installer.unref();
    params.quitApp();
    return { ok: true };
  }
}
