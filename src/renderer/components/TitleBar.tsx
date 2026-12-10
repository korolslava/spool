import { Minus, Square, Copy, X, Settings } from 'lucide-react';
import type { EngineStatus } from '@shared/types';
import { SpoolLogo } from './PlatformIcon';

interface TitleBarProps {
  autoDownload: boolean;
  onToggleAutoDownload: () => void;
  engineStatus: EngineStatus | null;
  maximized: boolean;
  onOpenSettings: () => void;
}

export function TitleBar({
  autoDownload,
  onToggleAutoDownload,
  engineStatus,
  maximized,
  onOpenSettings,
}: TitleBarProps) {
  const dotClass = !engineStatus
    ? 'warn'
    : engineStatus.ready
      ? 'ok'
      : engineStatus.error
        ? 'err'
        : 'warn';

  const engineLabel = !engineStatus
    ? 'Рушій…'
    : engineStatus.installing
      ? 'Встановлення…'
      : engineStatus.updating
        ? 'Оновлення…'
        : engineStatus.ready
          ? 'Рушій готовий'
          : 'Потрібен рушій';

  return (
    <header className="titlebar">
      <div className="titlebar-left">
        <div className="brand-lockup">
          <SpoolLogo size={22} />
          <span>Spool</span>
        </div>

        <span className="titlebar-divider" aria-hidden="true" />

        <button
          type="button"
          role="switch"
          aria-checked={autoDownload}
          className="toggle-pill titlebar-no-drag"
          onClick={onToggleAutoDownload}
          title="Одразу завантажувати після вставки посилання без прев'ю"
        >
          <span className="switch-track" data-on={autoDownload ? 'true' : 'false'}>
            <span className="switch-thumb" />
          </span>
          <span>Автоскачування</span>
        </button>
      </div>

      <div className="titlebar-right titlebar-no-drag">
        <button
          type="button"
          className="engine-chip"
          onClick={onOpenSettings}
          title={
            engineStatus?.ytDlpVersion
              ? `yt-dlp ${engineStatus.ytDlpVersion} · Натисніть для керування рушієм`
              : 'Керування рушієм завантаження'
          }
        >
          <span className={`status-dot ${dotClass}`} aria-hidden="true" />
          <span>{engineLabel}</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onOpenSettings}
          aria-label="Налаштування"
          title="Налаштування"
        >
          <Settings size={16} />
        </button>

        <div className="window-controls">
          <button
            type="button"
            className="win-btn"
            onClick={() => void window.spool.window.minimize()}
            aria-label="Згорнути"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="win-btn"
            onClick={() => void window.spool.window.toggleMaximize()}
            aria-label={maximized ? 'Відновити вікно' : 'Розгорнути'}
          >
            {maximized ? <Copy size={12} /> : <Square size={12} />}
          </button>
          <button
            type="button"
            className="win-btn close"
            onClick={() => void window.spool.window.close()}
            aria-label="Закрити"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}
