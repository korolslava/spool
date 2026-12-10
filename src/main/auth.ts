import fs from 'node:fs';
import path from 'node:path';
import { BrowserWindow, session } from 'electron';
import type { InstagramAuthStatus } from '../shared/types';
import { hasValidInstagramSession, serializeNetscapeCookies } from './auth-cookies';

const IG_PARTITION = 'persist:instagram-auth';
const IG_LOGIN_URL = 'https://www.instagram.com/accounts/login/';

export class InstagramAuthManager {
  private readonly authDir: string;
  private readonly cookieFilePath: string;
  private loginWindow: BrowserWindow | null = null;

  constructor(userDataDir: string) {
    this.authDir = path.join(userDataDir, 'auth');
    this.cookieFilePath = path.join(this.authDir, 'instagram.cookies.txt');
  }

  getStatus(): InstagramAuthStatus {
    try {
      if (fs.existsSync(this.cookieFilePath)) {
        const stat = fs.statSync(this.cookieFilePath);
        const content = fs.readFileSync(this.cookieFilePath, 'utf8');
        if (content.includes('\tsessionid\t')) {
          return {
            connected: true,
            updatedAt: stat.mtimeMs,
            cookieFilePath: this.cookieFilePath,
          };
        }
      }
    } catch {
      // Fall through to disconnected status
    }
    return {
      connected: false,
      updatedAt: null,
      cookieFilePath: null,
    };
  }

  getCookieFileIfConnected(): string | null {
    const status = this.getStatus();
    return status.connected ? status.cookieFilePath : null;
  }

  async connect(parentWindow: BrowserWindow | null): Promise<InstagramAuthStatus> {
    if (this.loginWindow && !this.loginWindow.isDestroyed()) {
      this.loginWindow.focus();
      return this.getStatus();
    }

    const igSession = session.fromPartition(IG_PARTITION);

    return new Promise<InstagramAuthStatus>((resolve) => {
      let settled = false;

      const win = new BrowserWindow({
        width: 480,
        height: 680,
        parent: parentWindow ?? undefined,
        modal: false,
        title: 'Підключення Instagram — Spool',
        autoHideMenuBar: true,
        backgroundColor: '#111419',
        webPreferences: {
          partition: IG_PARTITION,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });
      this.loginWindow = win;

      // Restrict popups and non-HTTPS navigations in embedded auth window
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      win.webContents.on('will-navigate', (event, targetUrl) => {
        try {
          const parsed = new URL(targetUrl);
          if (parsed.protocol !== 'https:') {
            event.preventDefault();
          }
        } catch {
          event.preventDefault();
        }
      });

      const finish = (status: InstagramAuthStatus) => {
        if (settled) return;
        settled = true;
        this.loginWindow = null;
        resolve(status);
      };

      const checkAndExport = async () => {
        if (settled) return;
        try {
          const cookies = await igSession.cookies.get({});
          if (!hasValidInstagramSession(cookies)) return;

          fs.mkdirSync(this.authDir, { recursive: true });
          const serialized = serializeNetscapeCookies(cookies);
          const tempFile = `${this.cookieFilePath}.tmp`;
          fs.writeFileSync(tempFile, serialized, 'utf8');
          try {
            fs.renameSync(tempFile, this.cookieFilePath);
          } catch {
            fs.rmSync(this.cookieFilePath, { force: true });
            fs.renameSync(tempFile, this.cookieFilePath);
          }

          const status = this.getStatus();
          if (!win.isDestroyed()) {
            win.close();
          }
          finish(status);
        } catch {
          // Ignore transient read errors while navigating
        }
      };

      const pollTimer = setInterval(() => {
        void checkAndExport();
      }, 1200);

      win.webContents.on('did-navigate', () => {
        void checkAndExport();
      });
      win.webContents.on('did-navigate-in-page', () => {
        void checkAndExport();
      });

      win.on('closed', () => {
        clearInterval(pollTimer);
        finish(this.getStatus());
      });

      void win.loadURL(IG_LOGIN_URL);
    });
  }

  async disconnect(): Promise<InstagramAuthStatus> {
    try {
      const igSession = session.fromPartition(IG_PARTITION);
      await igSession.clearStorageData();
    } catch {
      // Ignore if session isn't initialized
    }
    try {
      fs.rmSync(this.cookieFilePath, { force: true });
    } catch {
      // Ignore missing file
    }
    return this.getStatus();
  }
}
