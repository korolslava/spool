import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  buildContentDisposition,
  buildWebDownloadArgs,
  buildWebInspectArgs,
  createRateLimiter,
  extractSafeWebUrl,
  isValidQualityParam,
  parseInspectJson,
  resolveCorsOrigin,
} from './core.mjs';

const PORT = Number.parseInt(process.env.PORT || '8787', 10);
const YTDLP_BIN = process.env.YTDLP_BIN || 'yt-dlp';
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS || 'https://korolslava.github.io';
const MAX_CONCURRENT = Number.parseInt(process.env.MAX_CONCURRENT_DOWNLOADS || '2', 10);
const MAX_FILESIZE = process.env.MAX_FILESIZE || '300M';

const inspectLimiter = createRateLimiter({ maxRequests: 15, windowMs: 60_000 });
const downloadLimiter = createRateLimiter({ maxRequests: 6, windowMs: 60_000 });
let activeDownloads = 0;

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function setSecurityHeaders(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const origin = resolveCorsOrigin(req.headers.origin, ALLOWED_ORIGINS);
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function runYtDlp(args, timeoutMs = 25_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(YTDLP_BIN, args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    let finished = false;

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        child.kill('SIGKILL');
        reject(new Error('yt-dlp timed out'));
      }
    }, timeoutMs);

    child.stdout.on('data', (d) => {
      stdout += d.toString('utf8');
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString('utf8');
    });
    child.on('error', (err) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        reject(err);
      }
    });
    child.on('close', (code) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        if (code === 0) resolve({ stdout, stderr });
        else reject(new Error(stderr.trim().split('\n').pop() || `yt-dlp exited with code ${code}`));
      }
    });
  });
}

async function handleInspect(req, res) {
  const limit = inspectLimiter.check(getClientIp(req));
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    sendJson(res, 429, { error: 'Too many requests, please try again shortly.' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err.message });
    return;
  }

  const safeUrl = extractSafeWebUrl(body?.url);
  if (!safeUrl) {
    sendJson(res, 400, { error: 'Invalid or unsupported URL.' });
    return;
  }

  try {
    const { stdout } = await runYtDlp(buildWebInspectArgs(safeUrl), 25_000);
    const meta = parseInspectJson(stdout);
    sendJson(res, 200, meta);
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : 'Unable to inspect media URL.',
    });
  }
}

async function handleDownload(req, res, parsedUrl) {
  const limit = downloadLimiter.check(getClientIp(req));
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    sendJson(res, 429, { error: 'Rate limit exceeded. Try again in a minute.' });
    return;
  }

  const rawUrl = parsedUrl.searchParams.get('url') || '';
  const quality = parsedUrl.searchParams.get('quality') || '2k';
  const safeUrl = extractSafeWebUrl(rawUrl);
  if (!safeUrl) {
    sendJson(res, 400, { error: 'Invalid or unsupported URL.' });
    return;
  }
  if (!isValidQualityParam(quality)) {
    sendJson(res, 400, { error: 'Invalid quality parameter.' });
    return;
  }
  if (activeDownloads >= MAX_CONCURRENT) {
    sendJson(res, 503, { error: 'Server is busy — please retry in a few seconds or use the Spool desktop app.' });
    return;
  }

  activeDownloads += 1;
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'spool-web-'));
  let cleaned = false;
  const cleanup = async () => {
    if (cleaned) return;
    cleaned = true;
    await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  };

  try {
    const outputTemplate = path.join(tempDir, '%(title).80s.%(ext)s');
    const args = buildWebDownloadArgs(safeUrl, quality, outputTemplate, MAX_FILESIZE);
    await runYtDlp(args, 180_000);

    const files = await fsp.readdir(tempDir);
    const mediaFile = files.find((f) => !f.endsWith('.part') && !f.endsWith('.ytdl'));
    if (!mediaFile) {
      throw new Error('Downloaded file was not produced (possible size limit or blocked stream).');
    }

    const filePath = path.join(tempDir, mediaFile);
    const stat = await fsp.stat(filePath);
    const ext = path.extname(mediaFile).replace(/^\./, '') || (quality === 'mp3' ? 'mp3' : 'mp4');
    const baseTitle = path.basename(mediaFile, path.extname(mediaFile));
    const mime = ext === 'mp3' ? 'audio/mpeg' : 'video/mp4';

    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': String(stat.size),
      'Content-Disposition': buildContentDisposition(baseTitle, ext),
      'Cache-Control': 'no-store',
    });

    const stream = fs.createReadStream(filePath);
    let released = false;
    const onDone = () => {
      if (released) return;
      released = true;
      activeDownloads = Math.max(0, activeDownloads - 1);
      void cleanup();
    };
    stream.on('error', () => {
      onDone();
      if (!res.writableEnded) res.end();
    });
    res.on('close', onDone);
    stream.pipe(res);
  } catch (err) {
    activeDownloads = Math.max(0, activeDownloads - 1);
    await cleanup();
    if (!res.headersSent) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Download failed on web server.',
      });
    }
  }
}

const server = http.createServer((req, res) => {
  setSecurityHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && parsedUrl.pathname === '/health') {
    sendJson(res, 200, { ok: true, service: 'spool-web-api', activeDownloads });
    return;
  }

  if (req.method === 'POST' && parsedUrl.pathname === '/api/inspect') {
    void handleInspect(req, res);
    return;
  }

  if (req.method === 'GET' && parsedUrl.pathname === '/api/download') {
    void handleDownload(req, res, parsedUrl);
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[spool-web-api] listening on :${PORT}`);
});
