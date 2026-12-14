import { RefreshCw } from 'lucide-react';
import type { EngineProgressEvent, EngineStatus, ResolvedLanguage } from '@shared/types';
import { APP_COPY } from '../i18n';

interface EngineSetupBannerProps {
  lang: ResolvedLanguage;
  status: EngineStatus;
  progress: EngineProgressEvent | null;
  onRetry: () => void;
}

export function EngineSetupBanner({ lang, status, progress, onRetry }: EngineSetupBannerProps) {
  if (status.ready && !status.installing && !status.updating) {
    return null;
  }

  const t = APP_COPY[lang].engineBanner;
  const hasError = Boolean(status.error && !status.installing && !status.updating);
  const title = hasError
    ? t.errorTitle
    : status.updating
      ? t.updatingTitle
      : t.setupTitle;

  const sub = hasError ? status.error : progress?.message || t.defaultSub;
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
            <span>{t.retry}</span>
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
