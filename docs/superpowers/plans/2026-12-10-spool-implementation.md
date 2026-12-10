# Spool Implementation Plan

> **For agentic workers:** Implementing directly in session with strict TDD (`test-driven-development`), frequent commits, and full verification (`verification-before-completion`).

**Goal:** Build `Spool` — a fast, modern, zero-manual-setup Windows desktop video/audio downloader (Electron + React + TypeScript) powered by auto-managed `yt-dlp`, `ffmpeg`, and `deno`, packaged as a Windows `.exe` and pushed to `korolslava/spool`.

**Architecture:** Strict separation across `src/shared` (platform detection, URL extraction, format presets, IPC contracts), `src/main` (Electron window/tray lifecycle, atomic JSON store, `MediaProvider` engine with `yt-dlp` runner, SHA-256 verified binary bootstrapper/updater, download queue with concurrency/cancel/retry, isolated Instagram login session + scoped cookie export, main-process thumbnail fetcher), `src/preload` (sandboxed `contextBridge`), and `src/renderer` (studio-instrument dark React UI using `@fontsource-variable/manrope` and modern HTML/CSS primitives).

**Tech Stack:** Electron 35+, React 19, TypeScript 5 (strict), Vite 6, esbuild (main/preload bundling), Vitest, `adm-zip`, `lucide-react`, `@fontsource-variable/manrope`, `electron-builder`, `png-to-ico` / Node Canvas-free PNG/ICO generator.

**Spec:** `docs/superpowers/specs/2026-12-10-spool-design.md`

## Global Constraints
- Windows x64 primary target; zero manual installation of `yt-dlp`, `ffmpeg`, or `deno` required.
- Default quality: `2k` (up to 1440p, fast remux to `.mp4` without slow CPU re-encoding).
- Default save directory: Windows `Downloads` (`app.getPath('downloads')`), configurable in Settings.
- Electron hardening: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; all subprocess calls via `spawn`/`execFile` with `shell: false`, URL validated as `http:`/`https:`, `--no-exec`, and `--` before URL.
- Scoped cookies: Instagram session cookies passed ONLY for `instagram.com`/`instagr.am` URLs; never sent to YouTube or unrelated domains.
- Smart close: closing `×` hides to system tray when downloads are active/queued, quits cleanly when idle; single-instance lock brings existing window to front.
- Clipboard focus capture: OFF by default; when ON, matches ONLY the 6 known platforms and only populates/inspects without auto-downloading on Alt-Tab.
- UI language: Ukrainian throughout, Manrope bundled locally, custom minimalist `Spool` SVG logo + `.ico` / `.png`.

## Review Focus
1. Shared text with extra copy around URL (e.g., TikTok/Instagram share text containing Ukrainian text + trailing punctuation + short link) → extracts clean URL without trailing punctuation.
2. URL starting with `-` or non-HTTP scheme (`file://`, `javascript:`, `--exec`) → rejected before `yt-dlp` ever spawns.
3. Scoped cookies leak check → Instagram cookies MUST NOT be passed when downloading YouTube/TikTok/Pinterest URLs.
4. Cancel active download on Windows → terminates process tree, removes `.part` artifacts, advances queue to next pending item without crashing.
5. `yt-dlp` error translation → Instagram auth wall, private/deleted video, unavailable/unsupported URL, and locked browser cookies map to actionable Ukrainian messages (with Settings CTA for auth errors).

---

### Task 1: Project Scaffolding, Tooling & Git Init
- Initialize git repo (`main` branch), `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `electron-builder.yml`, main/preload esbuild script (`scripts/build-electron.mjs`).
- Install dependencies cleanly and verify `npm run typecheck` and `npm test` run.

### Task 2: Brand Assets — Minimalist `Spool` Logo & Windows `.ico`/`.png`
- Create `assets/logo.svg` (crisp geometric reel + downward capture notch in `#F2F5F9` + `#4C8DFF` on `#111419` squircle).
- Generate crisp multi-resolution `assets/icon.png` (512×512) and `assets/icon.ico` (16/24/32/48/64/128/256px) programmatically (via Python Pillow or headless/pure-node PNG/ICO generator, visually verified via `read_file`).

### Task 3: Shared Core — Types, URL Extraction, Platform Detection & Format Presets (TDD)
- Files: `src/shared/types.ts`, `src/shared/platform.ts`, `src/shared/formats.ts`
- Tests: `tests/platform.test.ts`, `tests/formats.test.ts`
- Covers share-text URL extraction, trailing punctuation trimming, security validation (`http:`/`https:` only, rejects `file://` / flag injection), known platform detection (6 platforms + generic web), clipboard focus whitelist check, and quality preset definitions.

### Task 4: `yt-dlp` Argument Builder, Progress/Output Parser & Error Translator (TDD)
- Files: `src/main/engine/provider.ts`, `src/main/engine/ytdlp-args.ts`, `src/main/engine/ytdlp-parser.ts`
- Tests: `tests/ytdlp-args.test.ts`, `tests/ytdlp-parser.test.ts`
- Covers inspect & download args for `2k`, `1080p`, `720p`, `mp3`, `--js-runtimes deno:...`, `--ffmpeg-location`, `--no-playlist`, `--no-exec`, `--`, scoped cookie injection (Instagram-only vs user cookie modes), platform subfolder output template, structured progress line parsing (`SPOOL_PROG|...`), merging/converting phase detection, `SPOOL_FILE|...` path extraction, and Ukrainian error mapping.

### Task 5: Persistent Store & Download Queue Manager (TDD)
- Files: `src/main/store.ts`, `src/main/engine/queue.ts`
- Tests: `tests/store.test.ts`, `tests/queue.test.ts`
- Covers atomic JSON config/history read-write, schema defaults & corrupt-file recovery, max-100 history trimming, concurrency limit enforcement (1–4), queue cancellation + next-item promotion, retry failed item, deduplication of active URLs, and clean shutdown.

### Task 6: Auto-Managed Engine Binaries (`yt-dlp`, `ffmpeg`, `deno`), Thumbnail Fetcher & Instagram Auth
- Files: `src/main/engine/binaries.ts`, `src/main/engine/ytdlp-provider.ts`, `src/main/thumbnail.ts`, `src/main/auth.ts`
- Tests: `tests/binaries.test.ts`, `tests/auth.test.ts`
- Covers binary presence/version detection, GitHub Releases download with redirect handling, SHA-256 verification (`SHA2-256SUMS` / `.sha256sum`), selective zip extraction (`ffmpeg.exe`, `ffprobe.exe`, `deno.exe`), atomic swap on update, safe thumbnail fetch (`data:` URL with 4 MB cap & 6 s timeout), Netscape cookie serialization & isolated Electron Instagram login window (`persist:instagram-auth`).

### Task 7: Electron Main Process, Smart Tray, Preload Bridge & Typed IPC
- Files: `src/main/index.ts`, `src/main/ipc.ts`, `src/preload/index.ts`, `src/shared/ipc.ts`
- Wires `BrowserWindow` (frameless, `860×640`, remembers bounds, hardened webPreferences), single-instance lock, smart `×` close-to-tray when active + Windows notifications, focus clipboard detection (known platforms only, never auto-downloads), and full typed IPC handlers.

### Task 8: Modern Studio-Instrument UI (`Spool` Renderer)
- Files: `src/renderer/styles/tokens.css`, `src/renderer/styles/global.css`, `src/renderer/components/*`, `src/renderer/App.tsx`
- Implements TitleBar (logo, Auto-Download switch, engine status pill, Settings trigger, native window controls), CaptureDock (smart URL input, live platform badge, Paste button, global `Ctrl+V`), PreviewCard (thumbnail, duration, title, uploader, real max resolution badge, inline quality pills, Download CTA), QueueList (active progress bar with tabular-nums speed/ETA, Cancel, Retry, Open, Reveal in Folder, Remove, Clear Completed), SettingsDrawer (native `<dialog closedby="any">` slide-over with `@starting-style`, folder picker, platform subfolders, default quality, auto-download, focus clipboard, Instagram Connect/Disconnect + Firefox/`cookies.txt`, concurrency, engine versions & 1-click update), EngineSetupBanner (first-run bootstrap with live progress).

### Task 9: Full Verification, Live Test, Windows `.exe` Build & GitHub Repository
- Run `npm test`, `npm run typecheck`, `npm run build`.
- Test real binary bootstrap (`yt-dlp` + `ffmpeg` + `deno`) and real metadata inspect / download check.
- Launch built Electron app / inspect rendered UI screenshot to verify visual polish and zero console errors.
- Package Windows portable `.exe` via `npm run dist:win` and verify output binary.
- Write clean `README.md`, commit everything cleanly, create `korolslava/spool` on GitHub (`private`) and push!
