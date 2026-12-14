<p align="center">
  <img src="./assets/logo.svg" alt="Spool Logo" width="96" height="96" />
</p>

<h1 align="center">Spool</h1>

<p align="center">
  <strong>Fast, ad-free Apple Liquid Glass video & audio downloader for Windows.</strong><br />
  TikTok without watermarks, Instagram Reels, Pinterest, YouTube up to 2K/4K MP4, X, Reddit & 1,000+ sites.
</p>

<p align="center">
  <a href="https://github.com/korolslava/spool/releases/latest">
    <img src="https://img.shields.io/github/v/release/korolslava/spool?style=flat-square&color=0a84ff&label=Release" alt="Latest Release" />
  </a>
  <a href="https://github.com/korolslava/spool/releases">
    <img src="https://img.shields.io/github/downloads/korolslava/spool/total?style=flat-square&color=30d158&label=Downloads" alt="Total Downloads" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/github/license/korolslava/spool?style=flat-square&color=5ac8fa&label=License" alt="MIT License" />
  </a>
  <a href="https://korolslava.github.io/spool/">
    <img src="https://img.shields.io/badge/Website-Live-0a84ff?style=flat-square" alt="Spool Website" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/korolslava/spool/releases/latest"><strong>Download for Windows (.exe)</strong></a> ·
  <a href="https://korolslava.github.io/spool/"><strong>Official Website</strong></a> ·
  <a href="./README.uk.md"><strong>Українська версія</strong></a>
</p>

<p align="center">
  <img src="./docs/screenshots/spool-app.png" alt="Spool Liquid Glass Desktop UI showing dynamic resolutions and download queue" width="840" />
</p>

---

## Why Spool?

Tired of shady ad-filled downloader websites, countdown timers, fake "Download" buttons, and cloud IP blocks? Spool runs **locally on your Windows PC**, powered by auto-managed `yt-dlp`, `ffmpeg`, and `deno` — zero CLI setup required.

| Feature | Spool Desktop | Ad-filled Web Sites | Raw `yt-dlp` CLI |
| --- | :---: | :---: | :---: |
| Watermark-free TikTok, Reels, Pinterest & 2K/4K MP4 | Yes | Often capped / broken | Yes |
| Zero ads, zero trackers, zero file-size caps | Yes | No | Yes |
| Honest available-only resolution picker | Yes | Fake 2K buttons | Manual flags |
| Built-in Windows Instagram login (bypasses Chrome cookie lock) | Yes | Login walls / blocks | Manual cookie export |
| One-click setup & auto-updates (SHA-256 verified) | Yes | N/A | Manual setup |

## Key Features

- **Multi-platform out of the box:** auto-detects **TikTok** (clean watermark-free stream), **Instagram** (Reels & posts), **Pinterest** (`pin.it` & regional domains), **YouTube** (up to 2K/4K MP4 + 320 kbps MP3), **X (Twitter)**, **Reddit** (auto-merged video + audio), and 1,000+ `yt-dlp` sites.
- **Only real available resolutions:** if a source clip tops out at `480p`, Spool shows `480p · 360p · 240p · MP3` — never fake 2K options. Correctly measures vertical videos (TikTok / Reels / Shorts) by shortest side.
- **Two effortless workflows:**
  - **Inspect & pick quality** — paste a link to see thumbnail, title, author, and real resolution pills.
  - **Auto-Download mode** — flip one switch in the header so every `Ctrl+V` goes straight into the parallel queue (up to 4 concurrent downloads).
- **Zero manual engine installation:** on first launch Spool automatically downloads and SHA-256 verifies `yt-dlp`, `ffmpeg`, `ffprobe`, and sandboxed `deno` into `%APPDATA%\Spool\bin\`, with one-click engine updates in Settings.
- **Restart-to-Update built in:** checks GitHub Releases automatically, downloads updates with SHA-256 verification, and surfaces a green **Update** pill right in the title bar.
- **Isolated Instagram sign-in on Windows:** solves Chrome App-Bound Cookie Encryption cleanly — sign in once inside Spool and cookies are strictly scoped to Instagram only.
- **Smart close & system tray:** closing while downloads are active minimizes quietly to the system tray and notifies you when finished.

<details>
<summary><strong>More screenshots (Settings & Website)</strong></summary>
<br />
<p align="center">
  <img src="./docs/screenshots/spool-settings.png" alt="Spool Liquid Glass Settings Drawer" width="760" />
</p>
<p align="center">
  <img src="./docs/screenshots/spool-website.png" alt="Spool Official Website" width="760" />
</p>
</details>

## Download (Windows 10 / 11)

Grab the latest build from [GitHub Releases](https://github.com/korolslava/spool/releases/latest):

- **`Spool-*-setup-win-x64.exe`** — Standard Windows installer with Start Menu shortcuts & seamless auto-updates *(Recommended)*.
- **`Spool-*-portable-win-x64.exe`** — Single standalone executable, zero installation required.
- **`SHA256SUMS.txt`** — Cryptographic checksums for every release artifact.

> **Note on Windows SmartScreen:** Because Spool is a free open-source project without a paid commercial EV code-signing certificate, Windows SmartScreen may ask before the first run. Click **More info → Run anyway**, verify `SHA256SUMS.txt`, or build directly from source below.

## Website & Optional Self-Hostable Web API

- **Live Website (GitHub Pages):** [https://korolslava.github.io/spool/](https://korolslava.github.io/spool/)
- **Companion Web API (`web-api/`):** Optional zero-dependency Node.js + `yt-dlp` + `ffmpeg` server with SSRF protection, rate limiting, and a one-click [Render Blueprint](./render.yaml). See [web-api/README.md](./web-api/README.md).

## Development & Building from Source

```bash
git clone https://github.com/korolslava/spool.git
cd spool
npm install
# If npm 11 skipped Electron's postinstall script:
node scripts/ensure-electron.mjs

# Run desktop app in development mode (HMR)
npm run dev

# Run website locally
npm run dev:site
```

Verify types, tests, and production builds:

```bash
npm run typecheck
npm test
npm run build
npm run build:site

# Package Windows portable + NSIS installer + SHA256SUMS.txt into release/
npm run dist:win
```

## Architecture

```text
src/
├── shared/          # Strict TS types, safe URL parser, platform detector, real-resolution logic, IPC contract
├── main/            # Electron main process, single-instance lock, smart tray, updater, isolated Instagram auth
│   └── engine/      # MediaProvider abstraction, SHA-256 binary bootstrap, hardened yt-dlp args/parser, queue
├── preload/         # Minimal contextBridge API (window.spool)
└── renderer/        # React 19 + Apple Liquid Glass UI + local Manrope variable font

site/                # Bilingual UA/EN Liquid Glass website (Vite + GitHub Pages)
web-api/             # Optional SSRF-hardened Node + yt-dlp companion API (Docker + Render Blueprint)
```

## Contributing & License

Contributions, bug reports, and feature ideas are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md).

Released under the [MIT License](./LICENSE).
