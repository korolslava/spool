import { describe, it, expect } from 'vitest';
import {
  QUALITY_PRESETS,
  getQualityPreset,
  isValidDownloadQuality,
  buildQualityOptionsForMedia,
  pickDefaultQualityForMedia,
  formatQualityBadge,
  describeEffectiveQuality,
} from '../src/shared/formats';

describe('QUALITY_PRESETS & validation', () => {
  it('includes 2k as the default first preset alongside 1080p, 720p, and mp3', () => {
    expect(QUALITY_PRESETS.map((p) => p.id)).toEqual(['2k', '1080p', '720p', 'mp3']);
    expect(getQualityPreset('2k').maxHeight).toBe(1440);
    expect(getQualityPreset('mp3').isAudioOnly).toBe(true);
  });

  it('validates preset IDs and safe numeric resolutions (144p..4320p) while rejecting garbage', () => {
    expect(isValidDownloadQuality('2k')).toBe(true);
    expect(isValidDownloadQuality('mp3')).toBe(true);
    expect(isValidDownloadQuality('480p')).toBe(true);
    expect(isValidDownloadQuality('360p')).toBe(true);
    expect(isValidDownloadQuality('1440p')).toBe(true);
    expect(isValidDownloadQuality('2160p')).toBe(true);
    expect(isValidDownloadQuality('576p')).toBe(true);

    expect(isValidDownloadQuality('50p')).toBe(false);
    expect(isValidDownloadQuality('99999p')).toBe(false);
    expect(isValidDownloadQuality('480p;rm -rf')).toBe(false);
    expect(isValidDownloadQuality('invalid-preset')).toBe(false);
    expect(isValidDownloadQuality('')).toBe(false);
  });
});

describe('buildQualityOptionsForMedia', () => {
  it('only offers resolutions actually available for a 480p video (highest first) plus MP3', () => {
    const options = buildQualityOptionsForMedia([480, 360, 240]);
    expect(options.map((o) => o.id)).toEqual(['480p', '360p', '240p', 'mp3']);
    expect(options.map((o) => o.shortLabel)).toEqual(['480p', '360p', '240p', 'MP3']);
    // Never offers non-existent 2K or 1080p
    expect(options.some((o) => o.id === '2k' || o.id === '1080p' || o.id === '720p')).toBe(false);
  });

  it('labels 2160p as 4K and 1440p as 2K, capping video buttons to top 5 descending + MP3', () => {
    const options = buildQualityOptionsForMedia([2160, 1440, 1080, 720, 480, 360, 240, 144]);
    expect(options.map((o) => o.id)).toEqual(['2160p', '1440p', '1080p', '720p', '480p', 'mp3']);
    expect(options.map((o) => o.shortLabel)).toEqual(['4K', '2K', '1080p', '720p', '480p', 'MP3']);
  });

  it('keeps low resolutions like 240p/144p when they are the only ones available', () => {
    const options = buildQualityOptionsForMedia([240, 144]);
    expect(options.map((o) => o.id)).toEqual(['240p', '144p', 'mp3']);
  });

  it('falls back gracefully to default preset + MP3 when source exposes no heights', () => {
    const options = buildQualityOptionsForMedia([]);
    expect(options.map((o) => o.id)).toEqual(['2k', 'mp3']);
    expect(options[0].shortLabel).toBe('Найкраща');
  });
});

describe('pickDefaultQualityForMedia', () => {
  it('picks the highest physically available resolution (480p) when preferred preset (2k) exceeds source', () => {
    expect(pickDefaultQualityForMedia([480, 360, 240], '2k')).toBe('480p');
    expect(pickDefaultQualityForMedia([1080, 720, 480], '2k')).toBe('1080p');
  });

  it('respects preferred resolution cap when higher resolutions exist (e.g. 2k cap on 4K video)', () => {
    expect(pickDefaultQualityForMedia([2160, 1440, 1080, 720], '2k')).toBe('1440p');
    expect(pickDefaultQualityForMedia([2160, 1440, 1080, 720], '1080p')).toBe('1080p');
  });

  it('picks mp3 when user default is mp3', () => {
    expect(pickDefaultQualityForMedia([1080, 720], 'mp3')).toBe('mp3');
  });

  it('falls back to preferred preset when availableHeights is empty', () => {
    expect(pickDefaultQualityForMedia([], '2k')).toBe('2k');
  });
});

describe('formatQualityBadge & describeEffectiveQuality', () => {
  it('formats dynamic resolutions and presets cleanly', () => {
    expect(formatQualityBadge('480p')).toBe('480p');
    expect(formatQualityBadge('1440p')).toBe('2K');
    expect(formatQualityBadge('2160p')).toBe('4K');
    expect(formatQualityBadge('2k')).toBe('2K MP4');
    expect(formatQualityBadge('mp3')).toBe('MP3');
  });

  it('describes dynamic resolutions accurately without misleading upscaling copy', () => {
    expect(describeEffectiveQuality('480p', 480)).toBe('480p MP4');
    expect(describeEffectiveQuality('1440p', 1440)).toBe('2K (1440p) MP4');
    expect(describeEffectiveQuality('2160p', 2160)).toBe('4K (2160p) MP4');
    expect(describeEffectiveQuality('2k', 1080)).toBe('1080p MP4 (макс. джерела)');
    expect(describeEffectiveQuality('2k', 1080, 'en')).toBe('1080p MP4 (source max)');
    expect(describeEffectiveQuality('mp3', 1080)).toBe('MP3 · 320 kbps');
    expect(buildQualityOptionsForMedia([], 'en')[0].shortLabel).toBe('Best');
  });
});
