import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  compareSemver,
  selectReleaseAsset,
  detectInstallMode,
  AppUpdater,
  type UpdaterRelease,
} from '../src/main/updater';

describe('compareSemver', () => {
  it('compares major, minor, and patch versions accurately with optional v prefix', () => {
    expect(compareSemver('1.2.0', '1.2.1')).toBeLessThan(0);
    expect(compareSemver('v1.2.0', '1.10.0')).toBeLessThan(0);
    expect(compareSemver('1.2.0', 'v1.2.0')).toBe(0);
    expect(compareSemver('2.0.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareSemver('1.2.0-beta.1', '1.2.0')).toBeLessThan(0);
    expect(compareSemver('1.2.0', '1.2.0-beta.1')).toBeGreaterThan(0);
  });
});

describe('detectInstallMode & selectReleaseAsset', () => {
  const release: UpdaterRelease = {
    tag_name: 'v1.2.1',
    html_url: 'https://github.com/korolslava/spool/releases/tag/v1.2.1',
    body: 'Release notes',
    assets: [
      {
        name: 'Spool-1.2.1-portable-win-x64.exe',
        browser_download_url: 'https://example.test/Spool-1.2.1-portable-win-x64.exe',
      },
      {
        name: 'Spool-1.2.1-setup-win-x64.exe',
        browser_download_url: 'https://example.test/Spool-1.2.1-setup-win-x64.exe',
      },
      {
        name: 'SHA256SUMS.txt',
        browser_download_url: 'https://example.test/SHA256SUMS.txt',
      },
    ],
  };

  it('detects portable mode from PORTABLE_EXECUTABLE_FILE and installer mode otherwise', () => {
    expect(detectInstallMode({ PORTABLE_EXECUTABLE_FILE: 'D:\\Apps\\Spool.exe' })).toBe('portable');
    expect(detectInstallMode({})).toBe('installer');
  });

  it('selects matching asset and SHA256SUMS.txt for portable vs installer mode', () => {
    const portablePick = selectReleaseAsset(release, 'portable');
    expect(portablePick?.asset.name).toBe('Spool-1.2.1-portable-win-x64.exe');
    expect(portablePick?.checksumAsset?.name).toBe('SHA256SUMS.txt');

    const setupPick = selectReleaseAsset(release, 'installer');
    expect(setupPick?.asset.name).toBe('Spool-1.2.1-setup-win-x64.exe');
    expect(setupPick?.checksumAsset?.name).toBe('SHA256SUMS.txt');
  });
});

describe('AppUpdater flow', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spool-updater-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('reports up-to-date when latest release matches current version', async () => {
    const states: string[] = [];
    const updater = new AppUpdater({
      userDataDir: tmpDir,
      currentVersion: '1.2.0',
      installMode: 'installer',
      fetchLatestRelease: async () => ({
        tag_name: 'v1.2.0',
        html_url: 'https://github.com/korolslava/spool/releases/tag/v1.2.0',
        body: '',
        assets: [],
      }),
      fetchText: async () => '',
      downloadFile: async () => {},
      onStateChange: (s) => states.push(s.phase),
    });

    const finalState = await updater.checkForUpdates();
    expect(finalState.phase).toBe('up-to-date');
    expect(finalState.latestVersion).toBe('1.2.0');
    expect(states).toContain('checking');
    expect(states[states.length - 1]).toBe('up-to-date');
  });

  it('downloads newer release, verifies SHA-256, and transitions to ready state', async () => {
    const binaryPayload = Buffer.from('FAKE_SPOOL_1_2_1_EXE_PAYLOAD');
    const sha256 = crypto.createHash('sha256').update(binaryPayload).digest('hex');
    const phases: string[] = [];

    const updater = new AppUpdater({
      userDataDir: tmpDir,
      currentVersion: '1.2.0',
      installMode: 'portable',
      fetchLatestRelease: async () => ({
        tag_name: 'v1.2.1',
        html_url: 'https://github.com/korolslava/spool/releases/tag/v1.2.1',
        body: 'Bug fixes',
        assets: [
          {
            name: 'Spool-1.2.1-portable-win-x64.exe',
            browser_download_url: 'https://example.test/portable.exe',
          },
          {
            name: 'SHA256SUMS.txt',
            browser_download_url: 'https://example.test/SHA256SUMS.txt',
          },
        ],
      }),
      fetchText: async () => `${sha256}  Spool-1.2.1-portable-win-x64.exe\n`,
      downloadFile: async (_url, dest, onProgress) => {
        onProgress(50);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, binaryPayload);
        onProgress(100);
      },
      onStateChange: (s) => phases.push(s.phase),
    });

    const state = await updater.checkForUpdates();
    expect(state.phase).toBe('ready');
    expect(state.latestVersion).toBe('1.2.1');
    expect(state.downloadedFilePath).toBeTruthy();
    expect(fs.existsSync(state.downloadedFilePath!)).toBe(true);
    expect(phases).toContain('downloading');
    expect(phases[phases.length - 1]).toBe('ready');
  });

  it('fails closed and removes file when SHA-256 checksum mismatches', async () => {
    const downloadMock = vi.fn(async (_url: string, dest: string) => {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, Buffer.from('CORRUPTED_DATA'));
    });

    const updater = new AppUpdater({
      userDataDir: tmpDir,
      currentVersion: '1.2.0',
      installMode: 'installer',
      fetchLatestRelease: async () => ({
        tag_name: 'v1.2.1',
        html_url: 'https://github.com/korolslava/spool/releases/tag/v1.2.1',
        body: '',
        assets: [
          {
            name: 'Spool-1.2.1-setup-win-x64.exe',
            browser_download_url: 'https://example.test/setup.exe',
          },
          {
            name: 'SHA256SUMS.txt',
            browser_download_url: 'https://example.test/SHA256SUMS.txt',
          },
        ],
      }),
      fetchText: async () => `${'a'.repeat(64)}  Spool-1.2.1-setup-win-x64.exe\n`,
      downloadFile: downloadMock,
      onStateChange: () => {},
    });

    const state = await updater.checkForUpdates();
    expect(state.phase).toBe('error');
    expect(state.error).toContain('SHA-256');
    expect(state.downloadedFilePath).toBeNull();
    // Ensure corrupted file was deleted
    const updatesDir = path.join(tmpDir, 'updates');
    const remaining = fs.existsSync(updatesDir) ? fs.readdirSync(updatesDir) : [];
    expect(remaining).toHaveLength(0);
  });

  it('fails closed when SHA256SUMS.txt is missing from release', async () => {
    const updater = new AppUpdater({
      userDataDir: tmpDir,
      currentVersion: '1.2.0',
      installMode: 'installer',
      fetchLatestRelease: async () => ({
        tag_name: 'v1.2.1',
        html_url: 'https://github.com/korolslava/spool/releases/tag/v1.2.1',
        body: '',
        assets: [
          {
            name: 'Spool-1.2.1-setup-win-x64.exe',
            browser_download_url: 'https://example.test/setup.exe',
          },
        ],
      }),
      fetchText: async () => '',
      downloadFile: async (_url, dest) => {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, Buffer.from('EXE'));
      },
      onStateChange: () => {},
    });

    const state = await updater.checkForUpdates();
    expect(state.phase).toBe('error');
    expect(state.error).toContain('SHA-256');
  });
});
