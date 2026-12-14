import {
  Minus,
  Square,
  Copy,
  X,
  SlidersHorizontal,
  RotateCw,
  Loader2,
} from 'lucide-react';
import type { AppUpdateState, EngineStatus, ResolvedLanguage } from '@shared/types';
import { APP_COPY } from '../i18n';
import { SpoolLogo } from './PlatformIcon';

interface TitleBarProps {
  lang: ResolvedLanguage;
  autoDownload: boolean;
  onToggleAutoDownload: () => void;
  engineStatus: EngineStatus | null;
  updateState: AppUpdateState | null;
  onInstallUpdate: () => void;
  maximized: boolean;
  onOpenSettings: () => void;
}

export function TitleBar({
  lang,
  autoDownload,
  onToggleAutoDownload,
  engineStatus,
  updateState,
  onInstallUpdate,
  maximized,
  onOpenSettings,
}: TitleBarProps) {
  const t = APP_COPY[lang].titleBar;

  const dotClass = !engineStatus
    ? 'warn'
    : engineStatus.ready
      ? 'ok'
      : engineStatus.error
        ? 'err'
        : 'warn';

  const settingsTooltip = !engineStatus
    ? t.settingsCheckingTip
    : engineStatus.installing
      ? t.settingsInstallingTip
      : engineStatus.updating
        ? t.settingsUpdatingTip
        : engineStatus.ready
          ? t.settingsReadyTip(engineStatus.ytDlpVersion ?? '')
          : t.settingsNeedSetupTip;

  return (
    <header className="titlebar">
      <div className="titlebar-left">
        <div className="brand-lockup">
          <SpoolLogo size={24} />
          <span>Spool</span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoDownload}
          className="toggle-pill titlebar-no-drag"
          onClick={onToggleAutoDownload}
          title={t.autoDownloadTip}
        >
          <span className="switch-track compact" data-on={autoDownload ? 'true' : 'false'}>
            <span className="switch-thumb" />
          </span>
          <span>{t.autoDownload}</span>
        </button>
      </div>

      <div className="titlebar-right titlebar-no-drag">
        {updateState?.phase === 'downloading' && (
          <div
            className="update-progress-pill tabular"
            role="status"
            aria-live="polite"
            title={t.downloadingUpdateTip(updateState.latestVersion ?? '')}
          >
            <Loader2 size={13} className="spin" aria-hidden="true" />
            <span>
              {t.updating}
              {typeof updateState.downloadPercent === 'number'
                ? ` ${updateState.downloadPercent}%`
                : '…'}
            </span>
          </div>
        )}

        {updateState?.phase === 'ready' && (
          <button
            type="button"
            className="update-ready-pill tabular"
            onClick={onInstallUpdate}
            title={t.updateBtnTip(updateState.latestVersion ?? '')}
          >
            <RotateCw size={13} aria-hidden="true" />
            <span>{t.updateBtn(updateState.latestVersion)}</span>
          </button>
        )}

        <button
          type="button"
          className="settings-glass-btn"
          onClick={onOpenSettings}
          aria-label={t.settings}
          title={settingsTooltip}
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          <span>{t.settings}</span>
          <span className={`status-dot ${dotClass}`} aria-hidden="true" />
        </button>

        <div className="window-controls">
          <button
            type="button"
            className="win-btn"
            onClick={() => void window.spool.window.minimize()}
            aria-label={t.minimize}
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            className="win-btn"
            onClick={() => void window.spool.window.toggleMaximize()}
            aria-label={maximized ? t.restore : t.maximize}
          >
            {maximized ? <Copy size={11} /> : <Square size={11} />}
          </button>
          <button
            type="button"
            className="win-btn close"
            onClick={() => void window.spool.window.close()}
            aria-label={t.close}
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}
