import { describe, it, expect } from 'vitest';
import {
  QUALITY_PRESETS,
  getQualityPreset,
  describeEffectiveQuality,
} from '../src/shared/formats';

describe('QUALITY_PRESETS', () => {
  it('includes 2k as the default first preset alongside 1080p, 720p, and mp3', () => {
    expect(QUALITY_PRESETS.map((p) => p.id)).toEqual(['2k', '1080p', '720p', 'mp3']);
    expect(getQualityPreset('2k').maxHeight).toBe(1440);
    expect(getQualityPreset('mp3').isAudioOnly).toBe(true);
  });
});

describe('describeEffectiveQuality', () => {
  it('shows actual capped resolution when source video is lower than selected 2k preset', () => {
    expect(describeEffectiveQuality('2k', 1080)).toBe('1080p MP4 (макс. джерела)');
    expect(describeEffectiveQuality('2k', 720)).toBe('720p MP4 (макс. джерела)');
  });

  it('shows 2K MP4 when source supports 1440p or higher', () => {
    expect(describeEffectiveQuality('2k', 1440)).toBe('2K (1440p) MP4');
    expect(describeEffectiveQuality('2k', 2160)).toBe('2K (1440p) MP4');
  });

  it('shows MP3 audio description regardless of video height', () => {
    expect(describeEffectiveQuality('mp3', 1080)).toBe('MP3 · 320 kbps');
  });
});
