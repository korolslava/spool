import type { PlatformId, PlatformInfo } from './types';

const URL_MATCH_RE = /https?:\/\/[^\s"'<>]+/i;
const TRAILING_PUNCT_RE = /[),.;!?\]}»"'`]+$/;

function hostMatches(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function isPinterestHost(hostname: string): boolean {
  return (
    hostMatches(hostname, 'pin.it') ||
    /(^|\.)pinterest\.[a-z]{2,3}(\.[a-z]{2})?$/.test(hostname)
  );
}

/**
 * Extracts and validates the first safe http(s) URL from pasted text or a raw URL.
 * Rejects non-HTTP schemes, control chars, and malformed URLs.
 */
export function extractSafeUrl(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match = trimmed.match(URL_MATCH_RE);
  if (!match) return null;

  let candidate = match[0].replace(TRAILING_PUNCT_RE, '');
  // Balance unmatched closing parens in case URL is wrapped in (...)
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
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || parsed.hostname.startsWith('-')) {
      return null;
    }
    // Reject credentials embedded in URL or control characters
    if (/[\u0000-\u001f\u007f]/.test(candidate)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function detectPlatform(urlStr: string): PlatformInfo {
  let hostname = '';
  try {
    hostname = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return {
      id: 'web',
      label: 'Відео',
      folderName: 'Web',
      hostname: '',
      isKnownPlatform: false,
    };
  }

  const known = matchKnownPlatform(hostname);
  if (known) {
    return { ...known, hostname, isKnownPlatform: true };
  }

  return {
    id: 'web',
    label: hostname || 'Відео',
    folderName: 'Web',
    hostname,
    isKnownPlatform: false,
  };
}

function matchKnownPlatform(
  hostname: string
): { id: PlatformId; label: string; folderName: string } | null {
  if (hostMatches(hostname, 'tiktok.com')) {
    return { id: 'tiktok', label: 'TikTok', folderName: 'TikTok' };
  }
  if (hostMatches(hostname, 'instagram.com') || hostMatches(hostname, 'instagr.am')) {
    return { id: 'instagram', label: 'Instagram', folderName: 'Instagram' };
  }
  if (isPinterestHost(hostname)) {
    return { id: 'pinterest', label: 'Pinterest', folderName: 'Pinterest' };
  }
  if (hostMatches(hostname, 'youtube.com') || hostMatches(hostname, 'youtu.be')) {
    return { id: 'youtube', label: 'YouTube', folderName: 'YouTube' };
  }
  if (
    hostMatches(hostname, 'x.com') ||
    hostMatches(hostname, 'twitter.com') ||
    hostMatches(hostname, 'fxtwitter.com') ||
    hostMatches(hostname, 'vxtwitter.com')
  ) {
    return { id: 'x', label: 'X', folderName: 'X' };
  }
  if (hostMatches(hostname, 'reddit.com') || hostMatches(hostname, 'redd.it')) {
    return { id: 'reddit', label: 'Reddit', folderName: 'Reddit' };
  }
  return null;
}

export function isKnownPlatformUrl(urlStr: string): boolean {
  const safe = extractSafeUrl(urlStr);
  if (!safe) return false;
  return detectPlatform(safe).isKnownPlatform;
}
