import type {
  AppSettings,
  AppUpdateInstallResult,
  AppUpdateState,
  DownloadItem,
  EngineProgressEvent,
  EngineStatus,
  EngineUpdateResult,
  InstagramAuthStatus,
  MediaMetadata,
  StartDownloadInput,
} from './types';

export const IPC_CHANNELS = {
  WINDOW_MINIMIZE: 'spool:window:minimize',
  WINDOW_TOGGLE_MAXIMIZE: 'spool:window:toggle-maximize',
  WINDOW_CLOSE: 'spool:window:close',
  WINDOW_IS_MAXIMIZED: 'spool:window:is-maximized',
  WINDOW_STATE_EVENT: 'spool:event:window-state',

  ENGINE_STATUS: 'spool:engine:status',
  ENGINE_ENSURE: 'spool:engine:ensure',
  ENGINE_UPDATE: 'spool:engine:update',
  ENGINE_STATUS_EVENT: 'spool:event:engine-status',
  ENGINE_PROGRESS_EVENT: 'spool:event:engine-progress',

  SETTINGS_GET: 'spool:settings:get',
  SETTINGS_UPDATE: 'spool:settings:update',
  SETTINGS_PICK_DIR: 'spool:settings:pick-dir',
  SETTINGS_PICK_COOKIE_FILE: 'spool:settings:pick-cookie-file',

  AUTH_IG_STATUS: 'spool:auth:ig-status',
  AUTH_IG_CONNECT: 'spool:auth:ig-connect',
  AUTH_IG_DISCONNECT: 'spool:auth:ig-disconnect',

  MEDIA_INSPECT: 'spool:media:inspect',
  MEDIA_DOWNLOAD: 'spool:media:download',
  MEDIA_CANCEL: 'spool:media:cancel',
  MEDIA_RETRY: 'spool:media:retry',
  MEDIA_REMOVE: 'spool:media:remove',
  MEDIA_CLEAR_COMPLETED: 'spool:media:clear-completed',
  MEDIA_LIST: 'spool:media:list',
  QUEUE_UPDATE_EVENT: 'spool:event:queue-update',

  SHELL_OPEN_FILE: 'spool:shell:open-file',
  SHELL_SHOW_IN_FOLDER: 'spool:shell:show-in-folder',
  SHELL_OPEN_DOWNLOAD_DIR: 'spool:shell:open-download-dir',

  CLIPBOARD_READ: 'spool:clipboard:read',
  CLIPBOARD_URL_EVENT: 'spool:event:clipboard-url',

  UPDATE_STATUS: 'spool:update:status',
  UPDATE_CHECK: 'spool:update:check',
  UPDATE_INSTALL: 'spool:update:install',
  UPDATE_STATE_EVENT: 'spool:event:update-state',
} as const;

export interface InspectResponse {
  ok: true;
  metadata: MediaMetadata;
}

export interface InspectErrorResponse {
  ok: false;
  message: string;
  detail: string | null;
  action: 'open-settings' | null;
}

export type InspectResult = InspectResponse | InspectErrorResponse;

export interface SpoolApi {
  window: {
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<boolean>;
    close: () => Promise<void>;
    isMaximized: () => Promise<boolean>;
    onStateChange: (cb: (state: { maximized: boolean }) => void) => () => void;
  };
  engine: {
    getStatus: () => Promise<EngineStatus>;
    ensureInstalled: () => Promise<EngineStatus>;
    updateYtDlp: () => Promise<EngineUpdateResult>;
    onStatusChange: (cb: (status: EngineStatus) => void) => () => void;
    onProgress: (cb: (event: EngineProgressEvent) => void) => () => void;
  };
  settings: {
    get: () => Promise<AppSettings>;
    update: (patch: Partial<AppSettings>) => Promise<AppSettings>;
    pickDownloadDir: () => Promise<string | null>;
    pickCookieFile: () => Promise<string | null>;
  };
  auth: {
    getInstagramStatus: () => Promise<InstagramAuthStatus>;
    connectInstagram: () => Promise<InstagramAuthStatus>;
    disconnectInstagram: () => Promise<InstagramAuthStatus>;
  };
  media: {
    inspect: (url: string) => Promise<InspectResult>;
    download: (input: StartDownloadInput) => Promise<DownloadItem>;
    cancel: (id: string) => Promise<void>;
    retry: (id: string) => Promise<void>;
    remove: (id: string) => Promise<void>;
    clearCompleted: () => Promise<void>;
    list: () => Promise<DownloadItem[]>;
    onQueueUpdate: (cb: (items: DownloadItem[]) => void) => () => void;
  };
  shell: {
    openFile: (filePath: string) => Promise<boolean>;
    showInFolder: (filePath: string) => Promise<boolean>;
    openDownloadDir: () => Promise<void>;
  };
  clipboard: {
    readText: () => Promise<string>;
    onFocusUrlDetected: (cb: (url: string) => void) => () => void;
  };
  update: {
    getState: () => Promise<AppUpdateState>;
    checkNow: () => Promise<AppUpdateState>;
    restartToUpdate: () => Promise<AppUpdateInstallResult>;
    onStateChange: (cb: (state: AppUpdateState) => void) => () => void;
  };
}
