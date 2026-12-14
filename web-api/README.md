# Spool Web API (Optional Companion Backend)

Zero-dependency Node.js + `yt-dlp` + `ffmpeg` backend that powers live browser inspection and downloads on the Spool website (`https://korolslava.github.io/spool/`).

## Free Deploy on Render (1-Click Blueprint)

1. Push this repo to GitHub and open [Render Dashboard → New → Blueprint](https://dashboard.render.com/blueprints).
2. Select `korolslava/spool` — Render automatically detects `render.yaml` (`plan: free`).
3. Copy your Render URL (e.g., `https://spool-web-api.onrender.com`) and either:
   - Click **"Підключити власний Web API"** on the Spool website and paste it, or
   - Set GitHub Repository Variable `VITE_WEB_API_URL` so GitHub Actions bakes it directly into the website build.

## Local Run

```bash
cd web-api
ALLOWED_ORIGINS=http://localhost:5174 node server.mjs
```

## Security & Limits

- **SSRF protection**: rejects `localhost`, private IPv4/IPv6 ranges, cloud metadata IPs (`169.254.169.254`), and embedded credentials.
- **Hardened `yt-dlp`**: runs with `shell: false`, `--no-exec`, `--no-playlist`, `--`, and a `300M` cap.
- **Rate limiting**: sliding window per IP (`15/min` inspect, `6/min` download) + concurrency cap (`2`).
- **Auto-cleanup**: every temp download folder is deleted immediately after streaming finishes.
