import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';
import {
  parseSha256Sums,
  verifyFileSha256,
  extractWhitelistedBinaries,
} from '../src/main/engine/binaries';

describe('parseSha256Sums', () => {
  it('extracts matching hash for yt-dlp.exe from GitHub SHA2-256SUMS text', () => {
    const sums = [
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa  yt-dlp',
      '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef  yt-dlp.exe',
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb *yt-dlp_x86.exe',
    ].join('\n');

    expect(parseSha256Sums(sums, 'yt-dlp.exe')).toBe(
      '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef'
    );
    expect(parseSha256Sums(sums, 'yt-dlp_x86.exe')).toBe(
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
    );
    expect(parseSha256Sums(sums, 'missing.exe')).toBeNull();
  });

  it('supports single bare 64-hex checksum files and PowerShell Get-FileHash format (deno .sha256sum)', () => {
    const hash = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';
    expect(parseSha256Sums(`  ${hash}  \n`, 'deno-x86_64-pc-windows-msvc.zip')).toBe(hash);

    const psHashOutput = [
      '',
      'Algorithm : SHA256',
      `Hash      : ${hash.toUpperCase()}`,
      'Path      : D:\\a\\deno\\deno\\target\\release\\deno-x86_64-pc-windows-msvc.zip',
      '',
    ].join('\r\n');
    expect(parseSha256Sums(psHashOutput, 'deno-x86_64-pc-windows-msvc.zip')).toBe(hash);
  });
});

describe('verifyFileSha256 & extractWhitelistedBinaries', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spool-bin-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('verifies matching and mismatched file SHA-256 digests accurately', async () => {
    const file = path.join(tmpDir, 'sample.bin');
    const content = Buffer.from('spool-binary-content');
    fs.writeFileSync(file, content);
    const expected = crypto.createHash('sha256').update(content).digest('hex');

    expect(await verifyFileSha256(file, expected)).toBe(true);
    expect(await verifyFileSha256(file, '0'.repeat(64))).toBe(false);
  });

  it('extracts only whitelisted exe names flat into destDir and ignores nested junk/traversal', () => {
    const zipPath = path.join(tmpDir, 'archive.zip');
    const destDir = path.join(tmpDir, 'bin');
    const zip = new AdmZip();
    zip.addFile('ffmpeg-master-win64/bin/ffmpeg.exe', Buffer.from('FFMPEG_BIN'));
    zip.addFile('ffmpeg-master-win64/bin/ffprobe.exe', Buffer.from('FFPROBE_BIN'));
    zip.addFile('ffmpeg-master-win64/doc/readme.txt', Buffer.from('IGNORE'));
    zip.addFile('../../evil.exe', Buffer.from('EVIL'));
    zip.writeZip(zipPath);

    const extracted = extractWhitelistedBinaries(zipPath, ['ffmpeg.exe', 'ffprobe.exe'], destDir);
    expect(extracted.sort()).toEqual(['ffmpeg.exe', 'ffprobe.exe']);
    expect(fs.readFileSync(path.join(destDir, 'ffmpeg.exe'), 'utf8')).toBe('FFMPEG_BIN');
    expect(fs.readFileSync(path.join(destDir, 'ffprobe.exe'), 'utf8')).toBe('FFPROBE_BIN');
    expect(fs.existsSync(path.join(destDir, 'readme.txt'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, 'evil.exe'))).toBe(false);
  });
});
