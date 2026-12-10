import type { QualityPreset, QualityPresetId } from './types';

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

export function getQualityPreset(id: QualityPresetId): QualityPreset {
  return QUALITY_PRESETS.find((preset) => preset.id === id) ?? QUALITY_PRESETS[0];
}

export function describeEffectiveQuality(
  presetId: QualityPresetId,
  sourceMaxHeight: number | null
): string {
  const preset = getQualityPreset(presetId);
  if (preset.isAudioOnly) {
    return 'MP3 · 320 kbps';
  }
  const target = preset.maxHeight ?? 1440;
  if (sourceMaxHeight && sourceMaxHeight > 0 && sourceMaxHeight < target) {
    return `${sourceMaxHeight}p MP4 (макс. джерела)`;
  }
  if (presetId === '2k') {
    return '2K (1440p) MP4';
  }
  return `${target}p MP4`;
}
