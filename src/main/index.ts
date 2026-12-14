import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  app,
  BrowserWindow,
  clipboard,
  Menu,
  nativeImage,
  Notification,
  Tray,
} from 'electron';
import { IPC_CHANNELS } from '../shared/ipc';
import { extractSafeUrl, isKnownPlatformUrl } from '../shared/platform';
import type { AppUpdateState, EngineProgressEvent, EngineStatus } from '../shared/types';
import { InstagramAuthManager } from './auth';
import { EngineBinaryManager } from './engine/binaries';
import type { ProviderAuthContext } from './engine/provider';
import { DownloadQueue } from './engine/queue';
import { YtDlpProvider } from './engine/ytdlp-provider';
import { registerIpcHandlers } from './ipc';
import { AppStore } from './store';
import { AppUpdater, detectInstallMode } from './updater';

app.setName('Spool');

// Enforce single instance on Windows
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let hasShownBackgroundHint = false;
let lastClipboardUrl: string | null = null;

function resolveAssetPath(filename: string): string {
  const candidates = [
    path.join(app.getAppPath(), 'assets', filename),
    path.join(__dirname, '..', '..', 'assets', filename),
    path.join(process.resourcesPath || '', 'assets', filename),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

function showWindowsNotification(title: string, body: string): void {
  if (!Notification.isSupported()) return;
  try {
    const iconPath = resolveAssetPath('icon.png');
    const notification = new Notification({
      title,
      body,
      icon: fs.existsSync(iconPath) ? iconPath : undefined,
      silent: false,
    });
    notification.on('click', () => {
      restoreMainWindow();
    });
    notification.show();
  } catch {
    // Notifications are best-effort
  }
}

function restoreMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function destroyTray(): void {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}

function ensureTray(onQuit: () => void): void {
  if (tray) return;
  const iconPath = resolveAssetPath(process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  const icon = nativeImage.createFromPath(iconPath);
  tray = new Tray(icon);
  tray.setToolTip('Spool — завантаження відео');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: 'Відкрити Spool',
        click: () => restoreMainWindow(),
      },
      { type: 'separator' },
      {
        label: 'Вийти (зупинити завантаження)',
        click: () => onQuit(),
      },
    ])
  );
  tray.on('click', () => restoreMainWindow());
  tray.on('double-click', () => restoreMainWindow());
}

if (gotSingleInstanceLock) {
  app.whenReady().then(() => {
  const userDataDir = app.getPath('userData');
  const defaultDownloadsDir = app.getPath('downloads');

  const store = new AppStore(userDataDir, defaultDownloadsDir);
  const auth = new InstagramAuthManager(userDataDir);
  const binaries = new EngineBinaryManager(userDataDir);
  const provider = new YtDlpProvider(() => binaries.getBinPaths());

  const getAuthContext = (): ProviderAuthContext => {
    const settings = store.getSettings();
    return {
      instagramCookieFile: auth.getCookieFileIfConnected(),
      cookieSourceMode: settings.cookieSourceMode,
      customCookieFilePath: settings.customCookieFilePath,
    };
  };

  let persistTimer: NodeJS.Timeout | null = null;
  const scheduleHistoryPersist = (items: ReturnType<DownloadQueue['getItems']>) => {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      store.saveHistory(items);
    }, 350);
  };

  const queue = new DownloadQueue({
    provider,
    getSettings: () => store.getSettings(),
    getAuthContext,
    initialItems: store.getHistory(),
    onChange: (items) => {
      scheduleHistoryPersist(items);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IPC_CHANNELS.QUEUE_UPDATE_EVENT, items);
      }
    },
    onItemComplete: (item, remainingActive) => {
      const hiddenInTray = !mainWindow || !mainWindow.isVisible();
      if (hiddenInTray && remainingActive === 0) {
        showWindowsNotification(
          'Завантаження завершено',
          `${item.title} збережено у папку завантажень.`
        );
      }
    },
  });

  const broadcastEngineStatus = (status: EngineStatus) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.ENGINE_STATUS_EVENT, status);
    }
  };

  const broadcastEngineProgress = (event: EngineProgressEvent) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.ENGINE_PROGRESS_EVENT, event);
    }
  };

  const broadcastUpdateState = (state: AppUpdateState) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.UPDATE_STATE_EVENT, state);
    }
  };

  const updater = new AppUpdater({
    userDataDir,
    currentVersion: app.getVersion(),
    installMode: detectInstallMode(process.env),
    onStateChange: broadcastUpdateState,
  });

  const forceQuit = () => {
    isQuitting = true;
    queue.cancelAll({ sync: true });
    store.saveHistory(queue.getItems());
    destroyTray();
    app.quit();
  };

  registerIpcHandlers({
    getWindow: () => mainWindow,
    store,
    auth,
    binaries,
    provider,
    queue,
    updater,
    forceQuitForUpdate: forceQuit,
    getAuthContext,
    broadcastEngineStatus,
    broadcastEngineProgress,
  });

  const savedBounds = store.getWindowBounds();
  const iconPath = resolveAssetPath(process.platform === 'win32' ? 'icon.ico' : 'icon.png');

  mainWindow = new BrowserWindow({
    width: savedBounds?.width ?? 860,
    height: savedBounds?.height ?? 640,
    x: savedBounds?.x,
    y: savedBounds?.y,
    minWidth: 680,
    minHeight: 520,
    frame: false,
    show: false,
    title: 'Spool',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#090d16',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Prevent arbitrary in-window navigation / popups (strict allowlist of our own renderer entry)
  const rendererFileUrl = pathToFileURL(
    path.join(__dirname, '..', 'renderer', 'index.html')
  ).toString();
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const devUrl = process.env.SPOOL_DEV_URL;
    if (devUrl && targetUrl.startsWith(devUrl)) return;
    if (targetUrl === rendererFileUrl) return;
    event.preventDefault();
  });

  // Track maximize state & window bounds
  const emitWindowState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send(IPC_CHANNELS.WINDOW_STATE_EVENT, {
      maximized: mainWindow.isMaximized(),
    });
  };
  mainWindow.on('maximize', emitWindowState);
  mainWindow.on('unmaximize', emitWindowState);

  let boundsTimer: NodeJS.Timeout | null = null;
  const saveBoundsSoon = () => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized() || mainWindow.isMinimized()) {
      return;
    }
    if (boundsTimer) clearTimeout(boundsTimer);
    boundsTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      store.saveWindowBounds(mainWindow.getBounds());
    }, 400);
  };
  mainWindow.on('resize', saveBoundsSoon);
  mainWindow.on('move', saveBoundsSoon);

  // Smart close (Decision 3A): hide to tray when downloads are active, quit cleanly when idle
  mainWindow.on('close', (event) => {
    if (isQuitting) {
      store.saveHistory(queue.getItems());
      return;
    }
    if (queue.hasActiveDownloads()) {
      event.preventDefault();
      ensureTray(forceQuit);
      mainWindow?.hide();
      if (!hasShownBackgroundHint) {
        hasShownBackgroundHint = true;
        showWindowsNotification(
          'Spool працює у фоні',
          'Завантаження продовжується. Клікніть на іконку в треї, щоб повернути вікно.'
        );
      }
      return;
    }
    store.saveHistory(queue.getItems());
    destroyTray();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Safe focus clipboard watcher (whitelisted known video platforms only, never auto-downloads)
  app.on('browser-window-focus', (_ev, win) => {
    if (win !== mainWindow) return;
    if (!store.getSettings().clipboardWatchOnFocus) return;
    try {
      const raw = clipboard.readText();
      const safeUrl = extractSafeUrl(raw);
      if (!safeUrl || !isKnownPlatformUrl(safeUrl)) return;
      if (safeUrl === lastClipboardUrl) return;
      lastClipboardUrl = safeUrl;
      mainWindow?.webContents.send(IPC_CHANNELS.CLIPBOARD_URL_EVENT, safeUrl);
    } catch {
      // Ignore clipboard read failures
    }
  });

  app.on('second-instance', () => {
    restoreMainWindow();
  });

  let initialUpdateTimer: NodeJS.Timeout | null = null;
  let periodicUpdateTimer: NodeJS.Timeout | null = null;

  app.on('before-quit', () => {
    isQuitting = true;
    if (initialUpdateTimer) clearTimeout(initialUpdateTimer);
    if (periodicUpdateTimer) clearInterval(periodicUpdateTimer);
    queue.cancelAll({ sync: true });
    store.saveHistory(queue.getItems());
    destroyTray();
  });

  app.on('window-all-closed', () => {
    if (!queue.hasActiveDownloads()) {
      app.quit();
    }
  });

  const devUrl = process.env.SPOOL_DEV_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  }

  // Kick off automatic binary bootstrap & background app update checks once UI is ready
  mainWindow.webContents.once('did-finish-load', async () => {
    const status = await binaries.getStatus();
    broadcastEngineStatus(status);
    broadcastUpdateState(updater.getState());
    if (!status.ready) {
      await binaries.ensureInstalled(
        (ev) => broadcastEngineProgress(ev),
        (nextStatus) => broadcastEngineStatus(nextStatus)
      );
    }

    // Check GitHub Releases silently 4 seconds after startup and every 4 hours thereafter
    initialUpdateTimer = setTimeout(() => {
      void updater.checkForUpdates({ silent: true });
    }, 4000);
    periodicUpdateTimer = setInterval(() => {
      void updater.checkForUpdates({ silent: true });
    }, 4 * 60 * 60 * 1000);
  });
  });
}
