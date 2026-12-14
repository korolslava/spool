export type PlatformId =
  | 'tiktok'
  | 'instagram'
  | 'pinterest'
  | 'youtube'
  | 'x'
  | 'reddit'
  | 'web';

export type QualityPresetId = '2k' | '1080p' | '720p' | 'mp3';
export type ResolutionQualityId = `${number}p`;
export type DownloadQuality = QualityPresetId | ResolutionQualityId;

export type CookieSourceMode = 'none' | 'firefox' | 'file';
export type AppLanguageSetting = 'auto' | 'en' | 'uk';
export type ResolvedLanguage = 'en' | 'uk';

export type DownloadStatus =
  | 'queued'
  | 'downloading'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface PlatformInfo {
  id: PlatformId;
  label: string;
  folderName: string;
  hostname: string;
  isKnownPlatform: boolean;
}

export interface QualityPreset {
  id: QualityPresetId;
  label: string;
  shortLabel: string;
  description: string;
  isAudioOnly: boolean;
  maxHeight?: number;
}

export interface MediaMetadata {
  url: string;
  webpageUrl: string;
  id: string;
  title: string;
  uploader: string;
  durationSec: number | null;
  thumbnailDataUrl: string | null;
  platform: PlatformInfo;
  maxHeight: number | null;
  availableHeights: number[];
}

export interface DownloadItem {
  id: string;
  url: string;
  title: string;
  uploader: string;
  platform: PlatformInfo;
  quality: DownloadQuality;
  thumbnailDataUrl: string | null;
  durationSec: number | null;
  status: DownloadStatus;
  progress: number; // 0..100
  speedText: string;
  etaText: string;
  downloadedBytes: number | null;
  totalBytes: number | null;
  outputPath: string | null;
  fileSizeBytes: number | null;
  errorMessage: string | null;
  errorDetail: string | null;
  errorAction: 'open-settings' | null;
  createdAt: number;
  completedAt: number | null;
}

export interface AppSettings {
  downloadDir: string;
  groupByPlatform: boolean;
  defaultQuality: QualityPresetId;
  autoDownload: boolean;
  clipboardWatchOnFocus: boolean;
  maxConcurrentDownloads: number; // 1..4
  cookieSourceMode: CookieSourceMode;
  customCookieFilePath: string;
  language: AppLanguageSetting;
}

export interface InstagramAuthStatus {
  connected: boolean;
  updatedAt: number | null;
  cookieFilePath: string | null;
}

export interface EngineStatus {
  ready: boolean;
  installing: boolean;
  updating: boolean;
  ytDlpVersion: string | null;
  ffmpegInstalled: boolean;
  denoInstalled: boolean;
  binDir: string;
  error: string | null;
}

export interface EngineProgressEvent {
  stage: 'yt-dlp' | 'ffmpeg' | 'deno' | 'verifying' | 'done';
  message: string;
  percent: number | null;
}

export interface EngineUpdateResult {
  updated: boolean;
  previousVersion: string | null;
  currentVersion: string | null;
  message: string;
}

export interface WindowBounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
}

export interface StartDownloadInput {
  url: string;
  quality?: DownloadQuality;
  metadata?: Partial<MediaMetadata>;
}

export type AppUpdatePhase =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'up-to-date'
  | 'error';

export interface AppUpdateState {
  phase: AppUpdatePhase;
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string | null;
  releaseNotes: string | null;
  downloadPercent: number | null;
  downloadedFilePath: string | null;
  installMode: 'portable' | 'installer';
  error: string | null;
  checkedAt: number | null;
}

export interface AppUpdateInstallResult {
  ok: boolean;
  message?: string;
}
