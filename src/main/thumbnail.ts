const MAX_THUMBNAIL_BYTES = 4 * 1024 * 1024;
const THUMBNAIL_TIMEOUT_MS = 6000;

/**
 * Fetches a video thumbnail from the main process and returns a base64 data URL.
 * Prevents broken previews caused by Instagram/TikTok hotlink/Referer restrictions.
 */
export async function fetchThumbnailAsDataUrl(url: string | null): Promise<string | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), THUMBNAIL_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });

    if (!res.ok) return null;

    const rawMime = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    if (!rawMime.startsWith('image/')) return null;

    const contentLength = Number.parseInt(res.headers.get('content-length') || '', 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_THUMBNAIL_BYTES) {
      return null;
    }

    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > MAX_THUMBNAIL_BYTES) {
      return null;
    }

    const base64 = Buffer.from(arrayBuf).toString('base64');
    return `data:${rawMime};base64,${base64}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
