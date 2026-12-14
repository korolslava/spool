import type {
  DownloadQuality,
  QualityPreset,
  QualityPresetId,
  ResolutionQualityId,
  ResolvedLanguage,
} from './types';

export const QUALITY_PRESETS: readonly QualityPreset[] = [
  {
    id: '2k',
    label: 'До 2K (1440p) MP4',
    shortLabel: '2K MP4',
    description: 'Найкраща якість до 1440p зі швидким пакуванням у MP4',
    isAudioOnly: false,
    maxHeight: 1440,
  },
  {
    id: '1080p',
    label: '1080p MP4 (H.264)',
    shortLabel: '1080p',
    description: 'Максимальна сумісність з усіма плеєрами та месенджерами',
    isAudioOnly: false,
    maxHeight: 1080,
  },
  {
    id: '720p',
    label: '720p MP4 (H.264)',
    shortLabel: '720p',
    description: 'Компактний розмір файлу для швидкого збереження',
    isAudioOnly: false,
    maxHeight: 720,
  },
  {
    id: 'mp3',
    label: 'Тільки аудіо (MP3)',
    shortLabel: 'MP3',
    description: 'Найкраща звукова доріжка у MP3 320 kbps з обкладинкою',
    isAudioOnly: true,
  },
] as const;

export interface MediaQualityOption {
  id: DownloadQuality;
  shortLabel: string;
  description: string;
  isAudioOnly: boolean;
  height?: number;
}

const PRESET_IDS = new Set<string>(['2k', '1080p', '720p', 'mp3']);
const RESOLUTION_RE = /^(\d{3,4})p$/;
const MIN_VIDEO_RES = 144;
const MAX_VIDEO_RES = 4320;
const MAX_VIDEO_OPTIONS_IN_PREVIEW = 5;

export function getQualityPreset(id: QualityPresetId): QualityPreset {
  return QUALITY_PRESETS.find((preset) => preset.id === id) ?? QUALITY_PRESETS[0];
}

export function isValidDownloadQuality(value: unknown): value is DownloadQuality {
  if (typeof value !== 'string') return false;
  if (PRESET_IDS.has(value)) return true;
  const match = value.match(RESOLUTION_RE);
  if (!match) return false;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) && num >= MIN_VIDEO_RES && num <= MAX_VIDEO_RES;
}

export function resolveTargetHeight(quality: DownloadQuality): number | null {
  if (quality === 'mp3') return null;
  if (quality === '2k') return 1440;
  const match = quality.match(RESOLUTION_RE);
  if (match) {
    const num = Number.parseInt(match[1], 10);
    if (Number.isFinite(num) && num >= MIN_VIDEO_RES && num <= MAX_VIDEO_RES) {
      return num;
    }
  }
  return 1440;
}

function labelForHeight(height: number): string {
  if (height >= 4320) return '8K';
  if (height >= 2160) return '4K';
  if (height >= 1440) return '2K';
  return `${height}p`;
}

function descriptionForHeight(height: number): string {
  if (height >= 2160) return `4K (${height}p) MP4`;
  if (height >= 1440) return `2K (${height}p) MP4`;
  return `${height}p MP4`;
}

/**
 * Builds the list of selectable quality pills strictly from what the source video actually offers,
 * ordered highest-first, followed by MP3 audio extraction.
 */
export function buildQualityOptionsForMedia(
  availableHeights: readonly number[],
  lang: ResolvedLanguage = 'uk'
): MediaQualityOption[] {
  const mp3Preset = getQualityPreset('mp3');
  const mp3Option: MediaQualityOption = {
    id: 'mp3',
    shortLabel: mp3Preset.shortLabel,
    description:
      lang === 'en'
        ? 'Best audio track in MP3 320 kbps with cover art'
        : mp3Preset.description,
    isAudioOnly: true,
  };

  const validSorted = Array.from(
    new Set(
      availableHeights
        .map((h) => Math.round(h))
        .filter((h) => Number.isFinite(h) && h >= MIN_VIDEO_RES && h <= MAX_VIDEO_RES)
    )
  ).sort((a, b) => b - a);

  if (validSorted.length === 0) {
    return [
      {
        id: '2k',
        shortLabel: lang === 'en' ? 'Best' : 'Найкраща',
        description:
          lang === 'en'
            ? 'Highest available video quality in MP4'
            : 'Максимальна доступна якість відео у MP4',
        isAudioOnly: false,
        height: 1440,
      },
      mp3Option,
    ];
  }

  const videoOptions: MediaQualityOption[] = validSorted
    .slice(0, MAX_VIDEO_OPTIONS_IN_PREVIEW)
    .map((height) => ({
      id: `${height}p` as ResolutionQualityId,
      shortLabel: labelForHeight(height),
      description:
        lang === 'en'
          ? `Download in ${descriptionForHeight(height)}`
          : `Завантажити у ${descriptionForHeight(height)}`,
      isAudioOnly: false,
      height,
    }));

  return [...videoOptions, mp3Option];
}

/**
 * Selects the default quality for an inspected video:
 * - MP3 if user prefers audio-only
 * - Otherwise the highest physically available resolution within the user's preferred cap
 *   (so a 480p video automatically selects 480p; a 4K video with 2k preference selects 2K).
 */
export function pickDefaultQualityForMedia(
  availableHeights: readonly number[],
  preferred: QualityPresetId
): DownloadQuality {
  if (preferred === 'mp3') {
    return 'mp3';
  }

  const options = buildQualityOptionsForMedia(availableHeights).filter((o) => !o.isAudioOnly);
  if (options.length === 0 || availableHeights.length === 0) {
    return preferred;
  }

  const preferredCap = resolveTargetHeight(preferred) ?? 1440;
  const bestWithinCap = options.find((opt) => (opt.height ?? 0) <= preferredCap);
  return (bestWithinCap ?? options[0]).id;
}

export function formatQualityBadge(quality: DownloadQuality): string {
  if (quality === 'mp3') return 'MP3';
  if (quality === '2k') return '2K MP4';
  const height = resolveTargetHeight(quality);
  if (height !== null) {
    return labelForHeight(height);
  }
  return quality;
}

export function describeEffectiveQuality(
  quality: DownloadQuality,
  sourceMaxHeight: number | null,
  lang: ResolvedLanguage = 'uk'
): string {
  if (quality === 'mp3') {
    return 'MP3 · 320 kbps';
  }

  const maxSuffix = lang === 'en' ? 'source max' : 'макс. джерела';

  // Preset '2k' may still be used when source heights are unknown or in auto-download mode
  if (quality === '2k') {
    if (sourceMaxHeight && sourceMaxHeight > 0 && sourceMaxHeight < 1440) {
      return `${sourceMaxHeight}p MP4 (${maxSuffix})`;
    }
    return '2K (1440p) MP4';
  }

  const target = resolveTargetHeight(quality);
  if (target !== null) {
    if (sourceMaxHeight && sourceMaxHeight > 0 && sourceMaxHeight < target) {
      return `${sourceMaxHeight}p MP4 (${maxSuffix})`;
    }
    return descriptionForHeight(target);
  }

  return 'MP4';
}
