import type {
  AppSettings,
  DownloadQuality,
  MediaMetadata,
  PlatformInfo,
} from '../../shared/types';

export interface MediaDownloadProgress {
  phase: 'downloading' | 'processing';
  percent: number;
  speedText: string;
  etaText: string;
  downloadedBytes: number | null;
  totalBytes: number | null;
}

export interface MediaDownloadResult {
  outputPath: string;
}

export interface MediaDownloadHandle {
  promise: Promise<MediaDownloadResult>;
  cancel: (options?: { sync?: boolean }) => void;
}

export interface ProviderAuthContext {
  instagramCookieFile: string | null;
  cookieSourceMode: AppSettings['cookieSourceMode'];
  customCookieFilePath: string;
}

/**
 * Extensible provider contract so v2 can register additional extractors
 * (e.g. gallery-dl for static Instagram/Pinterest photo carousels).
 */
export interface MediaProvider {
  readonly id: string;
  supports(url: string, platform: PlatformInfo): boolean;
  inspect(url: string, auth: ProviderAuthContext): Promise<MediaMetadata>;
  download(params: {
    url: string;
    platform: PlatformInfo;
    quality: DownloadQuality;
    outputDir: string;
    auth: ProviderAuthContext;
    onProgress: (progress: MediaDownloadProgress) => void;
    onTitle?: (title: string) => void;
  }): MediaDownloadHandle;
}
