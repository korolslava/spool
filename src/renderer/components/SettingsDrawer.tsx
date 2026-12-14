import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCw,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppLanguageSetting,
  AppSettings,
  AppUpdateState,
  CookieSourceMode,
  EngineStatus,
  InstagramAuthStatus,
  ResolvedLanguage,
} from '@shared/types';
import { QUALITY_PRESETS } from '@shared/formats';
import { APP_COPY } from '../i18n';

interface SettingsDrawerProps {
  lang: ResolvedLanguage;
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onPickDownloadDir: () => Promise<void>;
  onPickCookieFile: () => Promise<void>;
  igAuth: InstagramAuthStatus;
  onConnectInstagram: () => Promise<void>;
  onDisconnectInstagram: () => Promise<void>;
  engineStatus: EngineStatus | null;
  onUpdateEngine: () => Promise<{ ok: boolean; message: string }>;
  updateState: AppUpdateState | null;
  onCheckAppUpdate: () => Promise<void>;
  onInstallAppUpdate: () => Promise<void>;
}

function SettingSwitch({
  checked,
  label,
  hint,
  onToggle,
}: {
  checked: boolean;
  label: string;
  hint: string;
  onToggle: () => void;
}) {
  return (
    <div className="setting-row">
      <div className="setting-copy">
        <span className="setting-label">{label}</span>
        <span className="setting-hint">{hint}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className="switch-btn"
        onClick={onToggle}
      >
        <span className="switch-track" data-on={checked ? 'true' : 'false'}>
          <span className="switch-thumb" />
        </span>
      </button>
    </div>
  );
}

export function SettingsDrawer({
  lang,
  open,
  onClose,
  settings,
  onUpdateSettings,
  onPickDownloadDir,
  onPickCookieFile,
  igAuth,
  onConnectInstagram,
  onDisconnectInstagram,
  engineStatus,
  onUpdateEngine,
  updateState,
  onCheckAppUpdate,
  onInstallAppUpdate,
}: SettingsDrawerProps) {
  const t = APP_COPY[lang].settings;
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [updatingEngine, setUpdatingEngine] = useState(false);
  const [connectingIg, setConnectingIg] = useState(false);
  const [engineFeedback, setEngineFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback for browsers without native <dialog closedby="any"> support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleNativeClose = () => {
      onClose();
    };
    dialog.addEventListener('close', handleNativeClose);

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const handleBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) {
          dialog.close();
        }
      };
      dialog.addEventListener('click', handleBackdropClick);
      return () => {
        dialog.removeEventListener('close', handleNativeClose);
        dialog.removeEventListener('click', handleBackdropClick);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleNativeClose);
    };
  }, [onClose]);

  const handleEngineUpdateClick = async () => {
    setUpdatingEngine(true);
    setEngineFeedback(null);
    try {
      const result = await onUpdateEngine();
      setEngineFeedback(result);
    } finally {
      setUpdatingEngine(false);
    }
  };

  const handleIgConnectClick = async () => {
    setConnectingIg(true);
    try {
      await onConnectInstagram();
    } finally {
      setConnectingIg(false);
    }
  };

  const languageOptions: ReadonlyArray<{ id: AppLanguageSetting; label: string }> = [
    { id: 'auto', label: t.languageAuto },
    { id: 'en', label: t.languageEn },
    { id: 'uk', label: t.languageUk },
  ];

  return (
    <dialog
      ref={dialogRef}
      className="settings-dialog"
      aria-labelledby="settings-drawer-title"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="drawer-header">
        <h2 id="settings-drawer-title" className="drawer-title">
          {t.title}
        </h2>
        <button
          type="button"
          className="icon-btn"
          onClick={() => dialogRef.current?.close()}
          aria-label={t.close}
        >
          <X size={16} />
        </button>
      </div>

      <div className="drawer-content scroller">
        {/* Language */}
        <section className="setting-group">
          <h3 className="setting-group-title">{t.languageGroup}</h3>
          <span className="setting-hint">{t.languageHint}</span>
          <div className="segmented-row-3" role="group" aria-label={t.languageGroup}>
            {languageOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="seg-btn centered"
                aria-pressed={settings.language === opt.id}
                onClick={() => void onUpdateSettings({ language: opt.id })}
              >
                <span className="seg-btn-title">{opt.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Storage */}
        <section className="setting-group">
          <h3 className="setting-group-title">{t.storageGroup}</h3>
          <div className="path-box">
            <span className="path-box-text" title={settings.downloadDir}>
              {settings.downloadDir}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => void onPickDownloadDir()}
            >
              <FolderOpen size={13} />
              <span>{t.changeFolder}</span>
            </button>
          </div>
          <SettingSwitch
            checked={settings.groupByPlatform}
            label={t.groupByPlatform}
            hint={t.groupByPlatformHint}
            onToggle={() =>
              void onUpdateSettings({ groupByPlatform: !settings.groupByPlatform })
            }
          />
        </section>

        {/* Quality */}
        <section className="setting-group">
          <h3 className="setting-group-title">{t.qualityGroup}</h3>
          <span className="setting-hint">{t.qualityHint}</span>
          <div className="segmented-grid" role="group" aria-label={t.qualityGroup}>
            {QUALITY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="seg-btn"
                aria-pressed={settings.defaultQuality === preset.id}
                onClick={() => void onUpdateSettings({ defaultQuality: preset.id })}
              >
                <span className="seg-btn-title">{preset.shortLabel}</span>
                <span className="seg-btn-sub">{t.presetSub[preset.id]}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Workflow & Concurrency */}
        <section className="setting-group">
          <h3 className="setting-group-title">{t.workflowGroup}</h3>
          <SettingSwitch
            checked={settings.autoDownload}
            label={t.autoDownload}
            hint={t.autoDownloadHint}
            onToggle={() => void onUpdateSettings({ autoDownload: !settings.autoDownload })}
          />
          <div className="setting-divider" />
          <SettingSwitch
            checked={settings.clipboardWatchOnFocus}
            label={t.clipboardWatch}
            hint={t.clipboardWatchHint}
            onToggle={() =>
              void onUpdateSettings({
                clipboardWatchOnFocus: !settings.clipboardWatchOnFocus,
              })
            }
          />
          <div className="setting-divider" />
          <div className="setting-copy" style={{ gap: 6 }}>
            <span className="setting-label">{t.concurrency}</span>
            <div className="segmented-row-4" role="group" aria-label={t.concurrency}>
              {[1, 2, 3, 4].map((count) => (
                <button
                  key={count}
                  type="button"
                  className="seg-btn centered tabular"
                  aria-pressed={settings.maxConcurrentDownloads === count}
                  onClick={() => void onUpdateSettings({ maxConcurrentDownloads: count })}
                >
                  <span className="seg-btn-title">{count}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Instagram & Cookies */}
        <section className="setting-group">
          <h3 className="setting-group-title">{t.authGroup}</h3>
          <div className="setting-row">
            <div className="setting-copy">
              <span className="setting-label">{t.igTitle}</span>
              <span className="setting-hint">
                {igAuth.connected ? t.igConnectedHint : t.igDisconnectedHint}
              </span>
            </div>
            {igAuth.connected ? (
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => void onDisconnectInstagram()}
              >
                <LogOut size={13} />
                <span>{t.igDisconnect}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={connectingIg}
                onClick={() => void handleIgConnectClick()}
              >
                <LogIn size={13} />
                <span>{connectingIg ? t.igWaiting : t.igConnect}</span>
              </button>
            )}
          </div>

          {igAuth.connected && (
            <div className="inline-note ok" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={14} />
              <span>{t.igActiveNote}</span>
            </div>
          )}

          <div className="setting-copy" style={{ gap: 6, marginTop: 4 }}>
            <label htmlFor="cookie-mode-select" className="setting-label">
              {t.extraCookiesLabel}
            </label>
            <select
              id="cookie-mode-select"
              className="select-input"
              value={settings.cookieSourceMode}
              onChange={(e) =>
                void onUpdateSettings({
                  cookieSourceMode: e.target.value as CookieSourceMode,
                })
              }
            >
              <option value="none">{t.cookieNone}</option>
              <option value="firefox">{t.cookieFirefox}</option>
              <option value="file">{t.cookieFile}</option>
            </select>

            {settings.cookieSourceMode === 'file' && (
              <div className="path-box">
                <span className="path-box-text" title={settings.customCookieFilePath}>
                  {settings.customCookieFilePath || t.noFileSelected}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => void onPickCookieFile()}
                >
                  <Upload size={13} />
                  <span>{t.chooseFile}</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Engine */}
        <section className="setting-group">
          <h3 className="setting-group-title">{t.engineGroup}</h3>
          <div className="engine-meta-grid tabular">
            <div className="engine-meta-cell">
              <span className="engine-meta-name">yt-dlp</span>
              <span className="engine-meta-val">{engineStatus?.ytDlpVersion ?? '—'}</span>
            </div>
            <div className="engine-meta-cell">
              <span className="engine-meta-name">ffmpeg</span>
              <span className="engine-meta-val">
                {engineStatus?.ffmpegInstalled ? t.ready : t.missing}
              </span>
            </div>
            <div className="engine-meta-cell">
              <span className="engine-meta-name">Deno JS</span>
              <span className="engine-meta-val">
                {engineStatus?.denoInstalled ? t.ready : t.missing}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={updatingEngine || !engineStatus?.ready}
            onClick={() => void handleEngineUpdateClick()}
          >
            <RefreshCw size={14} className={updatingEngine ? 'spin' : undefined} />
            <span>{updatingEngine ? t.checkingEngineUpdate : t.checkEngineUpdate}</span>
          </button>

          {engineFeedback && (
            <div className={`inline-note ${engineFeedback.ok ? 'ok' : 'err'}`}>
              {engineFeedback.message}
            </div>
          )}
        </section>

        {/* App Auto-Update */}
        <section className="setting-group">
          <div className="setting-row">
            <h3 className="setting-group-title">{t.appUpdateGroup}</h3>
            <span className="queue-tag tabular">
              v{updateState?.currentVersion ?? '1.3.0'}
            </span>
          </div>
          <span className="setting-hint">{t.appUpdateHint}</span>

          {updateState?.phase === 'ready' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void onInstallAppUpdate()}
            >
              <RotateCw size={14} />
              <span>{t.restartToUpdate(updateState.latestVersion ?? '')}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={
                updateState?.phase === 'checking' || updateState?.phase === 'downloading'
              }
              onClick={() => void onCheckAppUpdate()}
            >
              <RefreshCw
                size={14}
                className={
                  updateState?.phase === 'checking' || updateState?.phase === 'downloading'
                    ? 'spin'
                    : undefined
                }
              />
              <span>
                {updateState?.phase === 'checking'
                  ? t.checkingAppUpdate
                  : updateState?.phase === 'downloading'
                    ? t.downloadingAppUpdate(
                        updateState.latestVersion ?? '',
                        updateState.downloadPercent ?? 0
                      )
                    : t.checkAppUpdate}
              </span>
            </button>
          )}

          {updateState?.phase === 'up-to-date' && (
            <div className="inline-note ok">{t.upToDate(updateState.currentVersion)}</div>
          )}

          {updateState?.phase === 'error' && updateState.error && (
            <div className="inline-note err">{updateState.error}</div>
          )}
        </section>
      </div>
    </dialog>
  );
}
