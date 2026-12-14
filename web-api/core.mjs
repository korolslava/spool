import net from 'node:net';

const URL_MATCH_RE = /https?:\/\/[^\s"'<>]+/i;
const TRAILING_PUNCT_RE = /[),.;!?\]}»"'`]+$/;
const PRESET_IDS = new Set(['2k', '1080p', '720p', 'mp3']);
const RESOLUTION_RE = /^(\d{3,4})p$/;
const MIN_VIDEO_RES = 144;
const MAX_VIDEO_RES = 4320;

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(ip) {
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (lower === '::' || lower === '::1') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
    return true; // link-local
  }
  if (lower.startsWith('::ffff:')) {
    const v4 = lower.slice(7);
    if (net.isIPv4(v4)) return isPrivateIpv4(v4);
  }
  return false;
}

function isBlockedHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host.startsWith('-')) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (net.isIPv4(host)) return isPrivateIpv4(host);
  if (net.isIPv6(host)) return isPrivateIpv6(host);
  if (!host.includes('.')) return true; // reject bare single-label intranet hostnames
  return false;
}

/**
 * Extracts and validates the first safe public http(s) URL, blocking SSRF targets.
 */
export function extractSafeWebUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  const match = trimmed.match(URL_MATCH_RE);
  if (!match) return null;

  let candidate = match[0].replace(TRAILING_PUNCT_RE, '');
  while (candidate.endsWith(')')) {
    const opens = (candidate.match(/\(/g) ?? []).length;
    const closes = (candidate.match(/\)/g) ?? []).length;
    if (closes > opens) {
      candidate = candidate.slice(0, -1);
    } else {
      break;
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (/[\u0000-\u001f\u007f]/.test(candidate)) return null;
    if (isBlockedHostname(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidQualityParam(value) {
  if (typeof value !== 'string') return false;
  if (PRESET_IDS.has(value)) return true;
  const match = value.match(RESOLUTION_RE);
  if (!match) return false;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) && num >= MIN_VIDEO_RES && num <= MAX_VIDEO_RES;
}

export function resolveQualityHeight(quality) {
  if (quality === 'mp3') return null;
  if (quality === '2k') return 1440;
  const match = typeof quality === 'string' ? quality.match(RESOLUTION_RE) : null;
  if (!match) return 1440;
  const num = Number.parseInt(match[1], 10);
  if (!Number.isFinite(num) || num < MIN_VIDEO_RES || num > MAX_VIDEO_RES) return 1440;
  return num;
}

export function buildWebInspectArgs(url) {
  return [
    '--dump-single-json',
    '--no-playlist',
    '--no-warnings',
    '--no-exec',
    '--skip-download',
    '--socket-timeout',
    '15',
    '--',
    url,
  ];
}

export function buildWebDownloadArgs(url, quality, outputTemplate, maxFilesize = '300M') {
  const base = [
    '--no-playlist',
    '--no-warnings',
    '--no-exec',
    '--no-mtime',
    '--socket-timeout',
    '20',
    '--max-filesize',
    maxFilesize,
    '-o',
    outputTemplate,
  ];

  if (quality === 'mp3') {
    return [
      ...base,
      '-f',
      'bestaudio/best',
      '-x',
      '--audio-format',
      'mp3',
      '--audio-quality',
      '0',
      '--',
      url,
    ];
  }

  const targetHeight = resolveQualityHeight(quality) ?? 1440;
  const sortExpr =
    targetHeight <= 1080
      ? `res:${targetHeight},ext:mp4:m4a,vcodec:h264,acodec:m4a`
      : `res:${targetHeight},ext:mp4:m4a,acodec:m4a`;

  return [
    ...base,
    '-f',
    'bv*+ba/b',
    '-S',
    sortExpr,
    '--merge-output-format',
    'mp4',
    '--',
    url,
  ];
}

export function parseInspectJson(rawJson) {
  const data = JSON.parse(rawJson);
  const heights = new Set();

  if (Array.isArray(data.formats)) {
    for (const f of data.formats) {
      if (!f || f.vcodec === 'none') continue;
      const w = typeof f.width === 'number' && Number.isFinite(f.width) && f.width > 0 ? f.width : null;
      const h = typeof f.height === 'number' && Number.isFinite(f.height) && f.height > 0 ? f.height : null;
      let res = null;
      if (w && h) {
        res = Math.min(w, h);
      } else if (h) {
        res = h;
      }
      if (res && res >= MIN_VIDEO_RES && res <= MAX_VIDEO_RES) {
        heights.add(Math.round(res));
      }
    }
  }

  const availableHeights = Array.from(heights).sort((a, b) => b - a);
  const maxHeight = availableHeights.length > 0 ? availableHeights[0] : null;
  const thumbnailUrl =
    typeof data.thumbnail === 'string' && /^https?:\/\//i.test(data.thumbnail)
      ? data.thumbnail
      : null;

  return {
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Spool Video',
    author:
      typeof data.uploader === 'string' && data.uploader.trim()
        ? data.uploader.trim()
        : typeof data.channel === 'string' && data.channel.trim()
          ? data.channel.trim()
          : null,
    durationSec:
      typeof data.duration === 'number' && Number.isFinite(data.duration) && data.duration > 0
        ? Math.round(data.duration)
        : null,
    thumbnailUrl,
    availableHeights,
    maxHeight,
  };
}

export function buildContentDisposition(title, ext) {
  const safeExt = String(ext || 'mp4')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') || 'mp4';

  const cleaned = String(title || 'spool-video')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 96);

  const utf8Name = `${cleaned || 'spool-video'}.${safeExt}`;
  const asciiBase = (cleaned || 'spool-video')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/["\\]/g, '')
    .trim() || 'spool-video';
  const asciiName = `${asciiBase}.${safeExt}`;

  const encoded = encodeURIComponent(utf8Name).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${asciiName}"; filename*=UTF-8''${encoded}`;
}

export function createRateLimiter({ maxRequests = 12, windowMs = 60_000, now = () => Date.now() } = {}) {
  const buckets = new Map();

  function prune(current) {
    if (buckets.size < 256) return;
    for (const [key, stamps] of buckets.entries()) {
      const fresh = stamps.filter((ts) => current - ts < windowMs);
      if (fresh.length === 0) buckets.delete(key);
      else buckets.set(key, fresh);
    }
  }

  return {
    check(ip) {
      const key = String(ip || 'unknown');
      const current = now();
      prune(current);
      const stamps = (buckets.get(key) ?? []).filter((ts) => current - ts < windowMs);
      if (stamps.length >= maxRequests) {
        const oldest = stamps[0];
        const retryAfterSec = Math.max(1, Math.ceil((windowMs - (current - oldest)) / 1000));
        buckets.set(key, stamps);
        return { allowed: false, retryAfterSec };
      }
      stamps.push(current);
      buckets.set(key, stamps);
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}

export function resolveCorsOrigin(requestOrigin, allowedConfig) {
  if (!allowedConfig) return null;
  const trimmed = String(allowedConfig).trim();
  if (trimmed === '*') return '*';
  if (!requestOrigin) return null;
  const allowed = trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.includes(requestOrigin) ? requestOrigin : null;
}
