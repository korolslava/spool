export interface ParsedInspectResult {
  title: string;
  author: string | null;
  durationSec: number | null;
  thumbnailUrl: string | null;
  availableHeights: number[];
  maxHeight: number | null;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

export function extractSafeWebUrl(raw: string): string | null;
export function isValidQualityParam(value: unknown): boolean;
export function resolveQualityHeight(quality: string): number | null;
export function buildWebInspectArgs(url: string): string[];
export function buildWebDownloadArgs(
  url: string,
  quality: string,
  outputTemplate: string,
  maxFilesize?: string
): string[];
export function parseInspectJson(rawJson: string): ParsedInspectResult;
export function buildContentDisposition(title: string, ext: string): string;
export function createRateLimiter(opts?: {
  maxRequests?: number;
  windowMs?: number;
  now?: () => number;
}): { check(ip: string): RateLimitResult };
export function resolveCorsOrigin(
  requestOrigin: string | undefined,
  allowedConfig: string | undefined
): string | null;
