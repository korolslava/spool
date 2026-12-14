# Contributing to Spool

Thanks for your interest in improving **Spool**!

## Local Setup

```bash
git clone https://github.com/korolslava/spool.git
cd spool
npm install
node scripts/ensure-electron.mjs
npm run dev
```

## Before Opening a Pull Request

1. Keep TypeScript strict with zero errors: `npm run typecheck`
2. Ensure all unit tests pass (and add tests for new logic): `npm test`
3. Confirm both desktop and website builds succeed: `npm run build` and `npm run build:site`
4. Keep commits small and descriptive using Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`).

## Security Notes

- Never shell-interpolate URLs or filenames when spawning `yt-dlp` / `ffmpeg` — always pass argument arrays with `shell: false` and `--` before URLs.
- Keep Electron `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- Never commit personal cookies, credentials, or private files.
