import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const releaseDir = path.join(root, 'release');

const targets = [
  `Spool-${pkg.version}-portable-win-x64.exe`,
  `Spool-${pkg.version}-setup-win-x64.exe`,
];

const lines = [];
for (const name of targets) {
  const fullPath = path.join(releaseDir, name);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`[generate-checksums] Missing expected build artifact: ${fullPath}`);
  }
  const hash = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
  lines.push(`${hash}  ${name}`);
}

const outPath = path.join(releaseDir, 'SHA256SUMS.txt');
fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`[generate-checksums] Wrote ${outPath}:\n${lines.join('\n')}`);
