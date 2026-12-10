import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import { context } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const viteServer = await createServer({
  configFile: path.join(root, 'vite.config.ts'),
});
await viteServer.listen();
const devUrl = viteServer.resolvedUrls?.local[0] ?? 'http://localhost:5173';
console.log(`[dev] Renderer server running at ${devUrl}`);

const commonEsbuild = {
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  sourcemap: true,
  external: ['electron'],
  alias: {
    '@shared': path.join(root, 'src/shared'),
  },
};

const mainCtx = await context({
  ...commonEsbuild,
  entryPoints: [path.join(root, 'src/main/index.ts')],
  outfile: path.join(root, 'dist/main/index.js'),
});

const preloadCtx = await context({
  ...commonEsbuild,
  entryPoints: [path.join(root, 'src/preload/index.ts')],
  outfile: path.join(root, 'dist/preload/index.js'),
});

await Promise.all([mainCtx.rebuild(), preloadCtx.rebuild()]);
await Promise.all([mainCtx.watch(), preloadCtx.watch()]);

const electronBin = path.join(
  root,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'electron.cmd' : 'electron'
);

const electronProc = spawn(electronBin, ['.'], {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    SPOOL_DEV_URL: devUrl,
  },
});

const shutdown = async () => {
  await Promise.all([mainCtx.dispose(), preloadCtx.dispose(), viteServer.close()]);
  process.exit(0);
};

electronProc.on('close', () => {
  void shutdown();
});
process.on('SIGINT', () => {
  electronProc.kill();
  void shutdown();
});
