import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron';
import { IPC_CHANNELS, type InspectResult } from '../shared/ipc';
import type {
  AppSettings,
  EngineProgressEvent,
  EngineStatus,
  StartDownloadInput,
} from '../shared/types';
import { extractSafeUrl } from '../shared/platform';
import type { AppStore } from './store';
import type { InstagramAuthManager } from './auth';
import type { EngineBinaryManager } from './engine/binaries';
import type { MediaProvider, ProviderAuthContext } from './engine/provider';
import type { DownloadQueue } from './engine/queue';
import type { AppUpdater } from './updater';

export interface IpcDependencies {
  getWindow: () => BrowserWindow | null;
  store: AppStore;
  auth: InstagramAuthManager;
  binaries: EngineBinaryManager;
  provider: MediaProvider;
  queue: DownloadQueue;
  updater: AppUpdater;
  forceQuitForUpdate: () => void;
  getAuthContext: () => ProviderAuthContext;
  broadcastEngineStatus: (status: EngineStatus) => void;
  broadcastEngineProgress: (event: EngineProgressEvent) => void;
}

export function registerIpcHandlers(deps: IpcDependencies): void {
  // Window controls
  ipcMain.handle(IPC_CHANNELS.WINDOW_MINIMIZE, () => {
    deps.getWindow()?.minimize();
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE, () => {
    const win = deps.getWindow();
    if (!win) return false;
    if (win.isMaximized()) {
      win.unmaximize();
      return false;
    }
    win.maximize();
    return true;
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE, () => {
    deps.getWindow()?.close();
  });

  ipcMain.handle(IPC_CHANNELS.WINDOW_IS_MAXIMIZED, () => {
    return deps.getWindow()?.isMaximized() ?? false;
  });

  // Engine binary management
  ipcMain.handle(IPC_CHANNELS.ENGINE_STATUS, async () => {
    return deps.binaries.getStatus();
  });

  ipcMain.handle(IPC_CHANNELS.ENGINE_ENSURE, async () => {
    return deps.binaries.ensureInstalled(
      (ev) => deps.broadcastEngineProgress(ev),
      (status) => deps.broadcastEngineStatus(status)
    );
  });

  ipcMain.handle(IPC_CHANNELS.ENGINE_UPDATE, async () => {
    return deps.binaries.updateYtDlp(
      () => deps.queue.hasActiveDownloads(),
      (ev) => deps.broadcastEngineProgress(ev),
      (status) => deps.broadcastEngineStatus(status)
    );
  });

  // Settings (strip filesystem paths so only native dialog pickers can change them)
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () => {
    return deps.store.getSettings();
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_UPDATE, (_ev, patch: Partial<AppSettings>) => {
    const sanitizedPatch: Partial<AppSettings> = { ...(patch ?? {}) };
    delete sanitizedPatch.downloadDir;
    delete sanitizedPatch.customCookieFilePath;
    const updated = deps.store.updateSettings(sanitizedPatch);
    deps.queue.pump();
    return updated;
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_PICK_DIR, async () => {
    const win = deps.getWindow();
    const opts: Electron.OpenDialogOptions = {
      title: 'Оберіть папку для збереження відео',
      defaultPath: deps.store.getSettings().downloadDir,
      properties: ['openDirectory', 'createDirectory'],
    };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (res.canceled || res.filePaths.length === 0) return null;
    const picked = res.filePaths[0];
    deps.store.updateSettings({ downloadDir: picked });
    return picked;
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_PICK_COOKIE_FILE, async () => {
    const win = deps.getWindow();
    const opts: Electron.OpenDialogOptions = {
      title: 'Оберіть файл cookies.txt',
      filters: [
        { name: 'Cookies (.txt)', extensions: ['txt'] },
        { name: 'Усі файли', extensions: ['*'] },
      ],
      properties: ['openFile'],
    };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (res.canceled || res.filePaths.length === 0) return null;
    const picked = res.filePaths[0];
    deps.store.updateSettings({
      cookieSourceMode: 'file',
      customCookieFilePath: picked,
    });
    return picked;
  });

  // Instagram embedded auth
  ipcMain.handle(IPC_CHANNELS.AUTH_IG_STATUS, () => {
    return deps.auth.getStatus();
  });

  ipcMain.handle(IPC_CHANNELS.AUTH_IG_CONNECT, async () => {
    return deps.auth.connect(deps.getWindow());
  });

  ipcMain.handle(IPC_CHANNELS.AUTH_IG_DISCONNECT, async () => {
    return deps.auth.disconnect();
  });

  // Media inspect & queue
  ipcMain.handle(IPC_CHANNELS.MEDIA_INSPECT, async (_ev, rawUrl: string): Promise<InspectResult> => {
    const safeUrl = extractSafeUrl(rawUrl);
    if (!safeUrl) {
      return {
        ok: false,
        message: 'Вставте коректне посилання (http:// або https://).',
        detail: null,
        action: null,
      };
    }

    try {
      const metadata = await deps.provider.inspect(safeUrl, deps.getAuthContext());
      return { ok: true, metadata };
    } catch (err) {
      if (err && typeof err === 'object' && 'message' in err) {
        const rec = err as Record<string, unknown>;
        return {
          ok: false,
          message: String(rec.message),
          detail: typeof rec.detail === 'string' ? rec.detail : null,
          action: rec.action === 'open-settings' ? 'open-settings' : null,
        };
      }
      return {
        ok: false,
        message: 'Не вдалося отримати інформацію про відео.',
        detail: String(err),
        action: null,
      };
    }
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_DOWNLOAD, (_ev, input: StartDownloadInput) => {
    return deps.queue.enqueue(input);
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_CANCEL, (_ev, id: string) => {
    if (typeof id === 'string') deps.queue.cancel(id);
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_RETRY, (_ev, id: string) => {
    if (typeof id === 'string') deps.queue.retry(id);
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_REMOVE, (_ev, id: string) => {
    if (typeof id === 'string') deps.queue.remove(id);
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_CLEAR_COMPLETED, () => {
    deps.queue.clearCompleted();
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_LIST, () => {
    return deps.queue.getItems();
  });

  // Safe file & folder shell actions: strictly limited to exact known downloaded files in history/queue
  const normalizeForCompare = (p: string): string => {
    const resolved = path.resolve(p);
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  };

  const isKnownDownloadedPath = (filePath: string): boolean => {
    if (!filePath || typeof filePath !== 'string') return false;
    const target = normalizeForCompare(filePath);
    const items = deps.queue.getItems();
    return items.some(
      (item) => item.outputPath && normalizeForCompare(item.outputPath) === target
    );
  };

  ipcMain.handle(IPC_CHANNELS.SHELL_OPEN_FILE, async (_ev, filePath: string) => {
    if (!isKnownDownloadedPath(filePath) || !fs.existsSync(filePath)) {
      return false;
    }
    const errMsg = await shell.openPath(filePath);
    return errMsg === '';
  });

  ipcMain.handle(IPC_CHANNELS.SHELL_SHOW_IN_FOLDER, (_ev, filePath: string) => {
    if (!isKnownDownloadedPath(filePath) || !fs.existsSync(filePath)) {
      return false;
    }
    shell.showItemInFolder(filePath);
    return true;
  });

  ipcMain.handle(IPC_CHANNELS.SHELL_OPEN_DOWNLOAD_DIR, async () => {
    const dir = deps.store.getSettings().downloadDir;
    fs.mkdirSync(dir, { recursive: true });
    await shell.openPath(dir);
  });

  ipcMain.handle(IPC_CHANNELS.CLIPBOARD_READ, () => {
    return clipboard.readText();
  });

  // App auto-update (GitHub Releases + SHA-256)
  ipcMain.handle(IPC_CHANNELS.UPDATE_STATUS, () => {
    return deps.updater.getState();
  });

  ipcMain.handle(IPC_CHANNELS.UPDATE_CHECK, async () => {
    return deps.updater.checkForUpdates({ silent: false });
  });

  ipcMain.handle(IPC_CHANNELS.UPDATE_INSTALL, () => {
    return deps.updater.installAndRestart({
      isPackaged: app.isPackaged,
      portableExePath: process.env.PORTABLE_EXECUTABLE_FILE,
      currentPid: process.pid,
      hasActiveDownloads: deps.queue.hasActiveDownloads(),
      openExternalUrl: (url) => {
        if (url.startsWith('https://github.com/korolslava/spool/')) {
          void shell.openExternal(url);
        }
      },
      quitApp: deps.forceQuitForUpdate,
    });
  });
}
