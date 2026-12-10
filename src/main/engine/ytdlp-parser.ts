import type { MediaMetadata, PlatformId } from '../../shared/types';
import { detectPlatform } from '../../shared/platform';
import { FINAL_FILE_PREFIX, PROGRESS_PREFIX, TITLE_PREFIX } from './ytdlp-args';

export interface ParsedProgress {
  percent: number;
  speedText: string;
  etaText: string;
  downloadedBytes: number | null;
  totalBytes: number | null;
}

export interface TranslatedError {
  message: string;
  detail: string;
  action: 'open-settings' | null;
}

function parseOptionalInt(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'NA' || trimmed === 'None') return null;
  const num = Number.parseInt(trimmed, 10);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function cleanTextField(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === 'NA' ||
    trimmed === 'None' ||
    trimmed.toLowerCase().startsWith('unknown')
  ) {
    return '';
  }
  return trimmed;
}

export function parseProgressLine(line: string): ParsedProgress | null {
  const idx = line.indexOf(PROGRESS_PREFIX);
  if (idx === -1) return null;

  const payload = line.slice(idx + PROGRESS_PREFIX.length);
  const parts = payload.split('|');
  if (parts.length < 6) return null;

  const percentNum = Number.parseFloat(parts[0].replace('%', '').trim());
  const percent = Number.isFinite(percentNum)
    ? Math.max(0, Math.min(100, Math.round(percentNum * 10) / 10))
    : 0;

  const downloadedBytes = parseOptionalInt(parts[3]);
  const totalBytes = parseOptionalInt(parts[4]) ?? parseOptionalInt(parts[5]);

  return {
    percent,
    speedText: cleanTextField(parts[1]),
    etaText: cleanTextField(parts[2]),
    downloadedBytes,
    totalBytes,
  };
}

export function parseFinalFileLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(FINAL_FILE_PREFIX)) return null;
  const filePath = trimmed.slice(FINAL_FILE_PREFIX.length).trim();
  return filePath || null;
}

export function parseTitleLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(TITLE_PREFIX)) return null;
  const title = trimmed.slice(TITLE_PREFIX.length).trim();
  if (!title || title === 'NA' || title === 'None') return null;
  return title;
}

export function isProcessingLine(line: string): boolean {
  return /^\[(Merger|VideoRemuxer|ExtractAudio|Fixup|EmbedThumbnail|Metadata)\]/i.test(
    line.trim()
  );
}

export interface ParsedRawMetadata extends Omit<MediaMetadata, 'thumbnailDataUrl'> {
  thumbnailUrl: string | null;
}

export function parseMetadataJson(rawJson: string, originalUrl: string): ParsedRawMetadata {
  const data = JSON.parse(rawJson) as Record<string, unknown>;
  const webpageUrl =
    typeof data.webpage_url === 'string' && data.webpage_url
      ? data.webpage_url
      : originalUrl;
  const platform = detectPlatform(webpageUrl);

  const heightsSet = new Set<number>();
  if (Array.isArray(data.formats)) {
    for (const fmt of data.formats) {
      if (fmt && typeof fmt === 'object') {
        const record = fmt as Record<string, unknown>;
        const vcodec = typeof record.vcodec === 'string' ? record.vcodec : '';
        const height = typeof record.height === 'number' ? record.height : null;
        if (height && height > 0 && vcodec !== 'none') {
          heightsSet.add(height);
        }
      }
    }
  }
  if (heightsSet.size === 0 && typeof data.height === 'number' && data.height > 0) {
    heightsSet.add(data.height);
  }

  const availableHeights = Array.from(heightsSet).sort((a, b) => b - a);
  const durationRaw = typeof data.duration === 'number' && Number.isFinite(data.duration)
    ? Math.round(data.duration)
    : null;

  const uploader =
    (typeof data.uploader === 'string' && data.uploader.trim()) ||
    (typeof data.channel === 'string' && data.channel.trim()) ||
    (typeof data.creator === 'string' && data.creator.trim()) ||
    platform.label;

  const title =
    (typeof data.title === 'string' && data.title.trim()) ||
    `Відео з ${platform.label}`;

  const id =
    (typeof data.id === 'string' && data.id.trim()) ||
    String(Date.now());

  const thumbnailUrl =
    typeof data.thumbnail === 'string' && /^https?:\/\//i.test(data.thumbnail)
      ? data.thumbnail
      : null;

  return {
    url: originalUrl,
    webpageUrl,
    id,
    title,
    uploader,
    durationSec: durationRaw,
    thumbnailUrl,
    platform,
    maxHeight: availableHeights[0] ?? null,
    availableHeights,
  };
}

export function translateYtDlpError(
  rawStderr: string,
  platformId: PlatformId
): TranslatedError {
  const detail = rawStderr.trim();
  const lower = detail.toLowerCase();

  if (
    lower.includes('could not copy') &&
    lower.includes('cookie')
  ) {
    return {
      message:
        'Не вдалося прочитати куки браузера. Використайте вбудований вхід Instagram або Firefox у Налаштуваннях.',
      detail,
      action: 'open-settings',
    };
  }

  if (
    platformId === 'instagram' &&
    (lower.includes('login required') ||
      lower.includes('rate-limit') ||
      lower.includes('cookies') ||
      lower.includes('http error 401') ||
      lower.includes('http error 403') ||
      lower.includes('requested content is not available'))
  ) {
    return {
      message:
        'Instagram просить авторизацію. Підключіть Instagram у Налаштуваннях і повторіть спробу.',
      detail,
      action: 'open-settings',
    };
  }

  if (
    lower.includes('sign in to confirm') ||
    lower.includes('authentication') ||
    lower.includes('login required')
  ) {
    return {
      message:
        'Платформа вимагає вхід в акаунт. Перевірте параметри авторизації у Налаштуваннях.',
      detail,
      action: 'open-settings',
    };
  }

  if (
    lower.includes('private video') ||
    lower.includes('video unavailable') ||
    lower.includes('has been removed') ||
    lower.includes('deleted') ||
    lower.includes('status 404') ||
    lower.includes('http error 404')
  ) {
    return {
      message: 'Це відео приватне, видалене або недоступне.',
      detail,
      action: null,
    };
  }

  if (
    lower.includes('unsupported url') ||
    lower.includes('no video formats found') ||
    lower.includes('there is no video')
  ) {
    return {
      message:
        'Не вдалося знайти відео за цим посиланням (можливо, це пост лише з фото).',
      detail,
      action: null,
    };
  }

  if (
    lower.includes('timed out') ||
    lower.includes('unable to download webpage') ||
    lower.includes('getaddrinfo') ||
    lower.includes('connection reset') ||
    lower.includes('network is unreachable')
  ) {
    return {
      message: "Немає стабільного з'єднання з сервером. Спробуйте ще раз.",
      detail,
      action: null,
    };
  }

  return {
    message: 'Не вдалося завантажити відео. Спробуйте повторити або оновити рушій у Налаштуваннях.',
    detail,
    action: null,
  };
}
