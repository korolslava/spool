import { Minus, Square, Copy, X, SlidersHorizontal } from 'lucide-react';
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

  const settingsTooltip = !engineStatus
    ? 'Налаштування · Перевірка рушія…'
    : engineStatus.installing
      ? 'Налаштування · Встановлення рушія…'
      : engineStatus.updating
        ? 'Налаштування · Оновлення yt-dlp…'
        : engineStatus.ready
          ? `Налаштування · Рушій готовий (yt-dlp ${engineStatus.ytDlpVersion ?? ''})`.trim()
          : 'Налаштування · Потрібно підготувати рушій';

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
          title="Одразу завантажувати після вставки посилання без прев'ю"
        >
          <span className="switch-track compact" data-on={autoDownload ? 'true' : 'false'}>
            <span className="switch-thumb" />
          </span>
          <span>Автоскачування</span>
        </button>
      </div>

      <div className="titlebar-right titlebar-no-drag">
        <button
          type="button"
          className="settings-glass-btn"
          onClick={onOpenSettings}
          aria-label="Налаштування"
          title={settingsTooltip}
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          <span>Налаштування</span>
          <span className={`status-dot ${dotClass}`} aria-hidden="true" />
        </button>

        <div className="window-controls">
          <button
            type="button"
            className="win-btn"
            onClick={() => void window.spool.window.minimize()}
            aria-label="Згорнути"
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            className="win-btn"
            onClick={() => void window.spool.window.toggleMaximize()}
            aria-label={maximized ? 'Відновити вікно' : 'Розгорнути'}
          >
            {maximized ? <Copy size={11} /> : <Square size={11} />}
          </button>
          <button
            type="button"
            className="win-btn close"
            onClick={() => void window.spool.window.close()}
            aria-label="Закрити"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}
