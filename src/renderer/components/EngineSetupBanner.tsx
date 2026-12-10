import { RefreshCw } from 'lucide-react';
import type { EngineProgressEvent, EngineStatus } from '@shared/types';

interface EngineSetupBannerProps {
  status: EngineStatus;
  progress: EngineProgressEvent | null;
  onRetry: () => void;
}

export function EngineSetupBanner({ status, progress, onRetry }: EngineSetupBannerProps) {
  if (status.ready && !status.installing && !status.updating) {
    return null;
  }

  const hasError = Boolean(status.error && !status.installing && !status.updating);
  const title = hasError
    ? 'Не вдалося підготувати рушій завантаження'
    : status.updating
      ? 'Оновлення рушія yt-dlp'
      : 'Первинне налаштування рушія (одноразово)';

  const sub = hasError
    ? status.error
    : progress?.message || 'Завантаження yt-dlp, ffmpeg та Deno…';

  const hasPercent = typeof progress?.percent === 'number';

  return (
    <section
      className={`setup-banner${hasError ? ' error' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="setup-banner-row">
        <div>
          <div className="setup-banner-title">{title}</div>
          <div className="setup-banner-sub">{sub}</div>
        </div>
        {hasError ? (
          <button type="button" className="btn btn-sm btn-primary" onClick={onRetry}>
            <RefreshCw size={13} />
            <span>Спробувати ще раз</span>
          </button>
        ) : hasPercent ? (
          <span className="setup-banner-sub tabular">{progress.percent}%</span>
        ) : null}
      </div>

      {!hasError && (
        <progress
          className="spool-progress"
          max={100}
          value={hasPercent ? progress.percent ?? undefined : undefined}
          aria-label={title}
        />
      )}
    </section>
  );
}
