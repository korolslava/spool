import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC_CHANNELS, type SpoolApi } from '../shared/ipc';
import type {
  AppSettings,
  AppUpdateState,
  DownloadItem,
  EngineProgressEvent,
  EngineStatus,
  StartDownloadInput,
} from '../shared/types';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const spoolApi: SpoolApi = {
  window: {
    minimize: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
    toggleMaximize: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE),
    close: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
    isMaximized: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_IS_MAXIMIZED),
    onStateChange: (cb) => subscribe<{ maximized: boolean }>(IPC_CHANNELS.WINDOW_STATE_EVENT, cb),
  },
  engine: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.ENGINE_STATUS),
    ensureInstalled: () => ipcRenderer.invoke(IPC_CHANNELS.ENGINE_ENSURE),
    updateYtDlp: () => ipcRenderer.invoke(IPC_CHANNELS.ENGINE_UPDATE),
    onStatusChange: (cb) => subscribe<EngineStatus>(IPC_CHANNELS.ENGINE_STATUS_EVENT, cb),
    onProgress: (cb) => subscribe<EngineProgressEvent>(IPC_CHANNELS.ENGINE_PROGRESS_EVENT, cb),
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
    update: (patch: Partial<AppSettings>) =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, patch),
    pickDownloadDir: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_PICK_DIR),
    pickCookieFile: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_PICK_COOKIE_FILE),
  },
  auth: {
    getInstagramStatus: () => ipcRenderer.invoke(IPC_CHANNELS.AUTH_IG_STATUS),
    connectInstagram: () => ipcRenderer.invoke(IPC_CHANNELS.AUTH_IG_CONNECT),
    disconnectInstagram: () => ipcRenderer.invoke(IPC_CHANNELS.AUTH_IG_DISCONNECT),
  },
  media: {
    inspect: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_INSPECT, url),
    download: (input: StartDownloadInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.MEDIA_DOWNLOAD, input),
    cancel: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_CANCEL, id),
    retry: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_RETRY, id),
    remove: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_REMOVE, id),
    clearCompleted: () => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_CLEAR_COMPLETED),
    list: () => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_LIST),
    onQueueUpdate: (cb) => subscribe<DownloadItem[]>(IPC_CHANNELS.QUEUE_UPDATE_EVENT, cb),
  },
  shell: {
    openFile: (filePath: string) => ipcRenderer.invoke(IPC_CHANNELS.SHELL_OPEN_FILE, filePath),
    showInFolder: (filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.SHELL_SHOW_IN_FOLDER, filePath),
    openDownloadDir: () => ipcRenderer.invoke(IPC_CHANNELS.SHELL_OPEN_DOWNLOAD_DIR),
  },
  clipboard: {
    readText: () => ipcRenderer.invoke(IPC_CHANNELS.CLIPBOARD_READ),
    onFocusUrlDetected: (cb) => subscribe<string>(IPC_CHANNELS.CLIPBOARD_URL_EVENT, cb),
  },
  update: {
    getState: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_STATUS),
    checkNow: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_CHECK),
    restartToUpdate: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_INSTALL),
    onStateChange: (cb) => subscribe<AppUpdateState>(IPC_CHANNELS.UPDATE_STATE_EVENT, cb),
  },
};

contextBridge.exposeInMainWorld('spool', spoolApi);
