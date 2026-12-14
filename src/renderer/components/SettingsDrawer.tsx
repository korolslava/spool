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
  AppSettings,
  AppUpdateState,
  CookieSourceMode,
  EngineStatus,
  InstagramAuthStatus,
} from '@shared/types';
import { QUALITY_PRESETS } from '@shared/formats';

interface SettingsDrawerProps {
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

  return (
    <dialog
      ref={dialogRef}
      className="settings-dialog"
      aria-labelledby="settings-drawer-title"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="drawer-header">
        <h2 id="settings-drawer-title" className="drawer-title">
          Налаштування
        </h2>
        <button
          type="button"
          className="icon-btn"
          onClick={() => dialogRef.current?.close()}
          aria-label="Закрити налаштування"
        >
          <X size={16} />
        </button>
      </div>

      <div className="drawer-content scroller">
        {/* Storage */}
        <section className="setting-group">
          <h3 className="setting-group-title">Збереження файлів</h3>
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
              <span>Змінити</span>
            </button>
          </div>
          <SettingSwitch
            checked={settings.groupByPlatform}
            label="Сортувати по папках платформ"
            hint="Наприклад: Downloads\TikTok, Downloads\Instagram"
            onToggle={() =>
              void onUpdateSettings({ groupByPlatform: !settings.groupByPlatform })
            }
          />
        </section>

        {/* Quality */}
        <section className="setting-group">
          <h3 className="setting-group-title">Макс. якість за замовчуванням</h3>
          <span className="setting-hint">
            Для відео нижчої роздільності Spool автоматично обирає найкращу доступну
          </span>
          <div className="segmented-grid" role="group" aria-label="Макс. якість за замовчуванням">
            {QUALITY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="seg-btn"
                aria-pressed={settings.defaultQuality === preset.id}
                onClick={() => void onUpdateSettings({ defaultQuality: preset.id })}
              >
                <span className="seg-btn-title">{preset.shortLabel}</span>
                <span className="seg-btn-sub">
                  {preset.id === '2k'
                    ? 'До 1440p, швидкий MP4'
                    : preset.id === '1080p'
                      ? 'H.264, усюди відкриється'
                      : preset.id === '720p'
                        ? 'Менший розмір файлу'
                        : '320 kbps з обкладинкою'}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Workflow & Concurrency */}
        <section className="setting-group">
          <h3 className="setting-group-title">Автоматизація та черга</h3>
          <SettingSwitch
            checked={settings.autoDownload}
            label="Автоскачування після вставки"
            hint="Одразу додає відео в чергу при вставці (Ctrl+V або «Вставити»)"
            onToggle={() => void onUpdateSettings({ autoDownload: !settings.autoDownload })}
          />
          <div className="setting-divider" />
          <SettingSwitch
            checked={settings.clipboardWatchOnFocus}
            label="Підхоплювати посилання з буфера при фокусі"
            hint="Лише 6 відомих платформ, відкриває прев'ю без тихого старту"
            onToggle={() =>
              void onUpdateSettings({
                clipboardWatchOnFocus: !settings.clipboardWatchOnFocus,
              })
            }
          />
          <div className="setting-divider" />
          <div className="setting-copy" style={{ gap: 6 }}>
            <span className="setting-label">Одночасних завантажень</span>
            <div className="segmented-row-4" role="group" aria-label="Одночасних завантажень">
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
          <h3 className="setting-group-title">Авторизація (Instagram і приватні відео)</h3>
          <div className="setting-row">
            <div className="setting-copy">
              <span className="setting-label">Вбудований вхід Instagram</span>
              <span className="setting-hint">
                {igAuth.connected
                  ? 'Підключено · куки застосовуються лише для Instagram'
                  : 'Потрібно, лише якщо Instagram просить увійти в акаунт'}
              </span>
            </div>
            {igAuth.connected ? (
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => void onDisconnectInstagram()}
              >
                <LogOut size={13} />
                <span>Вийти</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={connectingIg}
                onClick={() => void handleIgConnectClick()}
              >
                <LogIn size={13} />
                <span>{connectingIg ? 'Очікування…' : 'Підключити'}</span>
              </button>
            )}
          </div>

          {igAuth.connected && (
            <div className="inline-note ok" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={14} />
              <span>Сесія Instagram активна й ізольована від інших платформ.</span>
            </div>
          )}

          <div className="setting-copy" style={{ gap: 6, marginTop: 4 }}>
            <label htmlFor="cookie-mode-select" className="setting-label">
              Додаткові куки для інших сайтів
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
              <option value="none">Не використовувати (рекомендовано)</option>
              <option value="firefox">Із браузера Firefox</option>
              <option value="file">Власний файл cookies.txt</option>
            </select>

            {settings.cookieSourceMode === 'file' && (
              <div className="path-box">
                <span className="path-box-text" title={settings.customCookieFilePath}>
                  {settings.customCookieFilePath || 'Файл не обрано'}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => void onPickCookieFile()}
                >
                  <Upload size={13} />
                  <span>Обрати</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Engine */}
        <section className="setting-group">
          <h3 className="setting-group-title">Рушій завантаження</h3>
          <div className="engine-meta-grid tabular">
            <div className="engine-meta-cell">
              <span className="engine-meta-name">yt-dlp</span>
              <span className="engine-meta-val">{engineStatus?.ytDlpVersion ?? '—'}</span>
            </div>
            <div className="engine-meta-cell">
              <span className="engine-meta-name">ffmpeg</span>
              <span className="engine-meta-val">
                {engineStatus?.ffmpegInstalled ? 'Готовий' : 'Немає'}
              </span>
            </div>
            <div className="engine-meta-cell">
              <span className="engine-meta-name">Deno JS</span>
              <span className="engine-meta-val">
                {engineStatus?.denoInstalled ? 'Готовий' : 'Немає'}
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
            <span>
              {updatingEngine ? 'Перевірка та оновлення…' : 'Перевірити оновлення yt-dlp'}
            </span>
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
            <h3 className="setting-group-title">Оновлення Spool</h3>
            <span className="queue-tag tabular">
              v{updateState?.currentVersion ?? '1.2.0'}
            </span>
          </div>
          <span className="setting-hint">
            Spool автоматично перевіряє нові релізи на GitHub і пропонує перезапуск угорі вікна.
          </span>

          {updateState?.phase === 'ready' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void onInstallAppUpdate()}
            >
              <RotateCw size={14} />
              <span>Оновити й перезапустити (v{updateState.latestVersion})</span>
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
                  ? 'Перевірка оновлень…'
                  : updateState?.phase === 'downloading'
                    ? `Завантаження v${updateState.latestVersion ?? ''} (${updateState.downloadPercent ?? 0}%)…`
                    : 'Перевірити оновлення програми'}
              </span>
            </button>
          )}

          {updateState?.phase === 'up-to-date' && (
            <div className="inline-note ok">
              Встановлено найсвіжішу версію Spool (v{updateState.currentVersion}).
            </div>
          )}

          {updateState?.phase === 'error' && updateState.error && (
            <div className="inline-note err">{updateState.error}</div>
          )}
        </section>
      </div>
    </dialog>
  );
}
