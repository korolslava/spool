import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import type {
  AppSettings,
  AppUpdateState,
  DownloadItem,
  DownloadQuality,
  EngineProgressEvent,
  EngineStatus,
  InstagramAuthStatus,
  MediaMetadata,
} from '@shared/types';
import { pickDefaultQualityForMedia } from '@shared/formats';
import { extractSafeUrl } from '@shared/platform';
import { APP_COPY, resolveAppLanguage } from './i18n';
import { TitleBar } from './components/TitleBar';
import { EngineSetupBanner } from './components/EngineSetupBanner';
import { CaptureDock } from './components/CaptureDock';
import { PreviewCard, type InspectErrorState } from './components/PreviewCard';
import { QueueList } from './components/QueueList';
import { SettingsDrawer } from './components/SettingsDrawer';

const FALLBACK_SETTINGS: AppSettings = {
  downloadDir: '',
  groupByPlatform: false,
  defaultQuality: '2k',
  autoDownload: false,
  clipboardWatchOnFocus: false,
  maxConcurrentDownloads: 2,
  cookieSourceMode: 'none',
  customCookieFilePath: '',
  language: 'auto',
};

export function App() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inspectSeqRef = useRef(0);

  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [engineProgress, setEngineProgress] = useState<EngineProgressEvent | null>(null);
  const [updateState, setUpdateState] = useState<AppUpdateState | null>(null);
  const [igAuth, setIgAuth] = useState<InstagramAuthStatus>({
    connected: false,
    updatedAt: null,
    cookieFilePath: null,
  });
  const [maximized, setMaximized] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [urlInput, setUrlInput] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [previewMeta, setPreviewMeta] = useState<MediaMetadata | null>(null);
  const [inspectError, setInspectError] = useState<InspectErrorState | null>(null);
  const [selectedQuality, setSelectedQuality] = useState<DownloadQuality>('2k');
  const [queueItems, setQueueItems] = useState<DownloadItem[]>([]);

  const lang = resolveAppLanguage(settings.language);
  const t = APP_COPY[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Hydrate initial state and subscribe to main-process broadcasts
  useEffect(() => {
    let active = true;

    async function hydrate() {
      const [loadedSettings, status, authStatus, items, isMax, appUpdate] = await Promise.all([
        window.spool.settings.get(),
        window.spool.engine.getStatus(),
        window.spool.auth.getInstagramStatus(),
        window.spool.media.list(),
        window.spool.window.isMaximized(),
        window.spool.update.getState(),
      ]);
      if (!active) return;
      setSettings(loadedSettings);
      setSelectedQuality(loadedSettings.defaultQuality);
      setEngineStatus(status);
      setIgAuth(authStatus);
      setQueueItems(items);
      setMaximized(isMax);
      setUpdateState(appUpdate);
    }

    void hydrate();

    const unsubQueue = window.spool.media.onQueueUpdate((items) => setQueueItems(items));
    const unsubEngine = window.spool.engine.onStatusChange((status) => setEngineStatus(status));
    const unsubProgress = window.spool.engine.onProgress((ev) => setEngineProgress(ev));
    const unsubWin = window.spool.window.onStateChange(({ maximized: max }) => setMaximized(max));
    const unsubUpdate = window.spool.update.onStateChange((state) => setUpdateState(state));

    return () => {
      active = false;
      unsubQueue();
      unsubEngine();
      unsubProgress();
      unsubWin();
      unsubUpdate();
    };
  }, []);

  const inspectUrl = useCallback(
    async (safeUrl: string) => {
      const seq = ++inspectSeqRef.current;
      setInspecting(true);
      setInspectError(null);
      setPreviewMeta(null);

      try {
        const result = await window.spool.media.inspect(safeUrl);
        if (seq !== inspectSeqRef.current) return;
        if (result.ok) {
          setPreviewMeta(result.metadata);
          setSelectedQuality(
            pickDefaultQualityForMedia(
              result.metadata.availableHeights,
              settings.defaultQuality
            )
          );
        } else {
          setInspectError({
            message: result.message,
            detail: result.detail,
            action: result.action,
          });
        }
      } catch (err) {
        if (seq !== inspectSeqRef.current) return;
        setInspectError({
          message: t.errors.inspectFailed,
          detail: err instanceof Error ? err.message : String(err),
          action: null,
        });
      } finally {
        if (seq === inspectSeqRef.current) {
          setInspecting(false);
        }
      }
    },
    [settings.defaultQuality, t.errors.inspectFailed]
  );

  const handleSubmitUrl = useCallback(
    async (rawText: string, explicitUserAction: boolean) => {
      if (!engineStatus?.ready) return;
      const safeUrl = extractSafeUrl(rawText);
      if (!safeUrl) {
        setInspectError({
          message: t.errors.invalidUrl,
          detail: null,
          action: null,
        });
        return;
      }

      setUrlInput(safeUrl);
      setInspectError(null);

      // Auto-download only fires on explicit user paste/submit, never silent Alt-Tab focus
      if (explicitUserAction && settings.autoDownload) {
        inspectSeqRef.current++;
        setInspecting(false);
        setPreviewMeta(null);
        try {
          await window.spool.media.download({
            url: safeUrl,
            quality: settings.defaultQuality,
          });
          setUrlInput('');
        } catch (err) {
          setInspectError({
            message: err instanceof Error ? err.message : t.errors.enqueueFailed,
            detail: null,
            action: null,
          });
        }
        return;
      }

      await inspectUrl(safeUrl);
    },
    [
      engineStatus?.ready,
      inspectUrl,
      settings.autoDownload,
      settings.defaultQuality,
      t.errors.enqueueFailed,
      t.errors.invalidUrl,
    ]
  );

  // Listen to safe focus clipboard detection (known platforms only, always preview-only)
  useEffect(() => {
    return window.spool.clipboard.onFocusUrlDetected((detectedUrl) => {
      if (!engineStatus?.ready) return;
      void handleSubmitUrl(detectedUrl, false);
    });
  }, [engineStatus?.ready, handleSubmitUrl]);

  // Global Ctrl+V anywhere in window (outside settings drawer / text inputs)
  useEffect(() => {
    const onWindowPaste = (event: ClipboardEvent) => {
      if (settingsOpen || !engineStatus?.ready) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      const pasted = event.clipboardData?.getData('text') ?? '';
      const safe = extractSafeUrl(pasted);
      if (safe) {
        event.preventDefault();
        void handleSubmitUrl(safe, true);
      }
    };

    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [engineStatus?.ready, handleSubmitUrl, settingsOpen]);

  const handlePasteButton = async () => {
    const text = await window.spool.clipboard.readText();
    const safe = extractSafeUrl(text);
    if (!safe) {
      setInspectError({
        message: t.errors.clipboardEmpty,
        detail: null,
        action: null,
      });
      inputRef.current?.focus();
      return;
    }
    await handleSubmitUrl(safe, true);
  };

  const handleClearDock = () => {
    inspectSeqRef.current++;
    setUrlInput('');
    setInspecting(false);
    setPreviewMeta(null);
    setInspectError(null);
    inputRef.current?.focus();
  };

  const handleDownloadPreview = async () => {
    if (!previewMeta) return;
    try {
      await window.spool.media.download({
        url: previewMeta.url,
        quality: selectedQuality,
        metadata: previewMeta,
      });
      setPreviewMeta(null);
      setUrlInput('');
      inputRef.current?.focus();
    } catch (err) {
      setInspectError({
        message: err instanceof Error ? err.message : t.errors.startFailed,
        detail: null,
        action: null,
      });
    }
  };

  const handleOpenFile = async (filePath: string) => {
    const ok = await window.spool.shell.openFile(filePath);
    if (!ok) {
      setInspectError({
        message: t.errors.fileMissing,
        detail: filePath,
        action: null,
      });
    }
  };

  const handleShowInFolder = async (filePath: string) => {
    const ok = await window.spool.shell.showInFolder(filePath);
    if (!ok) {
      setInspectError({
        message: t.errors.fileMissing,
        detail: filePath,
        action: null,
      });
    }
  };

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const updated = await window.spool.settings.update(patch);
    setSettings(updated);
    if (patch.defaultQuality) {
      setSelectedQuality(
        previewMeta
          ? pickDefaultQualityForMedia(previewMeta.availableHeights, patch.defaultQuality)
          : patch.defaultQuality
      );
    }
  };

  const handlePickDownloadDir = async () => {
    const picked = await window.spool.settings.pickDownloadDir();
    if (picked) {
      setSettings((prev) => ({ ...prev, downloadDir: picked }));
    }
  };

  const handlePickCookieFile = async () => {
    const picked = await window.spool.settings.pickCookieFile();
    if (picked) {
      setSettings((prev) => ({
        ...prev,
        cookieSourceMode: 'file',
        customCookieFilePath: picked,
      }));
    }
  };

  const handleConnectInstagram = async () => {
    const status = await window.spool.auth.connectInstagram();
    setIgAuth(status);
  };

  const handleDisconnectInstagram = async () => {
    const status = await window.spool.auth.disconnectInstagram();
    setIgAuth(status);
  };

  const handleUpdateEngine = async (): Promise<{ ok: boolean; message: string }> => {
    try {
      const res = await window.spool.engine.updateYtDlp();
      return { ok: true, message: res.message };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : t.errors.updateYtDlpFailed,
      };
    }
  };

  const handleRetryEngineInstall = async () => {
    setEngineProgress(null);
    const status = await window.spool.engine.ensureInstalled();
    setEngineStatus(status);
  };

  const handleCheckAppUpdate = async () => {
    const next = await window.spool.update.checkNow();
    setUpdateState(next);
  };

  const handleInstallAppUpdate = async () => {
    const res = await window.spool.update.restartToUpdate();
    if (!res.ok && res.message) {
      setInspectError({
        message: res.message,
        detail: null,
        action: null,
      });
    }
  };

  const activeCount = queueItems.filter(
    (i) => i.status === 'queued' || i.status === 'downloading' || i.status === 'processing'
  ).length;
  const completedCount = queueItems.filter((i) => i.status === 'completed').length;

  return (
    <div className="app-shell">
      <div className="ambient-canvas" aria-hidden="true">
        <span className="ambient-orb orb-1" />
        <span className="ambient-orb orb-2" />
        <span className="ambient-orb orb-3" />
      </div>

      <TitleBar
        lang={lang}
        autoDownload={settings.autoDownload}
        onToggleAutoDownload={() =>
          void handleUpdateSettings({ autoDownload: !settings.autoDownload })
        }
        engineStatus={engineStatus}
        updateState={updateState}
        onInstallUpdate={() => void handleInstallAppUpdate()}
        maximized={maximized}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="workspace">
        {engineStatus && (
          <EngineSetupBanner
            lang={lang}
            status={engineStatus}
            progress={engineProgress}
            onRetry={() => void handleRetryEngineInstall()}
          />
        )}

        <CaptureDock
          lang={lang}
          inputRef={inputRef}
          value={urlInput}
          onChange={setUrlInput}
          onSubmitUrl={(raw, explicit) => void handleSubmitUrl(raw, explicit)}
          onPasteButton={() => void handlePasteButton()}
          onClear={handleClearDock}
          autoDownload={settings.autoDownload}
          inspecting={inspecting}
          hasActivePreview={Boolean(previewMeta && previewMeta.url === urlInput.trim())}
          disabled={!engineStatus?.ready}
        />

        <PreviewCard
          lang={lang}
          inspecting={inspecting}
          metadata={previewMeta}
          error={inspectError}
          selectedQuality={selectedQuality}
          onSelectQuality={setSelectedQuality}
          onDownload={() => void handleDownloadPreview()}
          onDismiss={() => {
            setInspectError(null);
            setPreviewMeta(null);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <QueueList
          lang={lang}
          items={queueItems}
          onCancel={(id) => void window.spool.media.cancel(id)}
          onRetry={(id) => void window.spool.media.retry(id)}
          onRemove={(id) => void window.spool.media.remove(id)}
          onClearCompleted={() => void window.spool.media.clearCompleted()}
          onOpenFile={(filePath) => void handleOpenFile(filePath)}
          onShowInFolder={(filePath) => void handleShowInFolder(filePath)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </main>

      <footer className="app-footer">
        <button
          type="button"
          className="footer-dir-btn"
          onClick={() => void window.spool.shell.openDownloadDir()}
          title={t.footer.openFolderTip(settings.downloadDir)}
        >
          <FolderOpen size={13} />
          <span className="footer-dir-path">{settings.downloadDir || 'Downloads'}</span>
        </button>

        <span className="tabular">
          {activeCount > 0
            ? t.footer.active(activeCount)
            : completedCount > 0
              ? t.footer.saved(completedCount)
              : t.footer.ready}
        </span>
      </footer>

      <SettingsDrawer
        lang={lang}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onPickDownloadDir={handlePickDownloadDir}
        onPickCookieFile={handlePickCookieFile}
        igAuth={igAuth}
        onConnectInstagram={handleConnectInstagram}
        onDisconnectInstagram={handleDisconnectInstagram}
        engineStatus={engineStatus}
        onUpdateEngine={handleUpdateEngine}
        updateState={updateState}
        onCheckAppUpdate={handleCheckAppUpdate}
        onInstallAppUpdate={handleInstallAppUpdate}
      />
    </div>
  );
}
