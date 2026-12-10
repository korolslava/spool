import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const electronDir = path.join(root, 'node_modules', 'electron');
const pathTxt = path.join(electronDir, 'path.txt');
const exePath = path.join(electronDir, 'dist', 'electron.exe');

if (process.platform === 'win32' && (!fs.existsSync(pathTxt) || !fs.existsSync(exePath))) {
  const { downloadArtifact } = require('@electron/get');
  const AdmZip = require('adm-zip');
  const pkg = JSON.parse(fs.readFileSync(path.join(electronDir, 'package.json'), 'utf8'));
  console.log(`[ensure-electron] Downloading Electron v${pkg.version}...`);
  const zipPath = await downloadArtifact({
    version: pkg.version,
    artifactName: 'electron',
    platform: 'win32',
    arch: 'x64',
  });
  console.log('[ensure-electron] Extracting Electron runtime...');
  const zip = new AdmZip(zipPath);
  zip.extractAllTo(path.join(electronDir, 'dist'), true);
  fs.writeFileSync(pathTxt, 'electron.exe', 'utf8');
  console.log('[ensure-electron] Ready:', exePath);
} else {
  console.log('[ensure-electron] Electron binary already present.');
}
