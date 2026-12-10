import { AlertCircle, Download, Film, Loader2, Settings, X } from 'lucide-react';
import type { MediaMetadata, QualityPresetId } from '@shared/types';
import { describeEffectiveQuality, QUALITY_PRESETS } from '@shared/formats';
import { formatDuration } from '../utils/format';
import { PlatformIcon } from './PlatformIcon';

export interface InspectErrorState {
  message: string;
  detail: string | null;
  action: 'open-settings' | null;
}

interface PreviewCardProps {
  inspecting: boolean;
  metadata: MediaMetadata | null;
  error: InspectErrorState | null;
  selectedQuality: QualityPresetId;
  onSelectQuality: (quality: QualityPresetId) => void;
  onDownload: () => void;
  onDismiss: () => void;
  onOpenSettings: () => void;
}

export function PreviewCard({
  inspecting,
  metadata,
  error,
  selectedQuality,
  onSelectQuality,
  onDownload,
  onDismiss,
  onOpenSettings,
}: PreviewCardProps) {
  if (inspecting) {
    return (
      <div className="inspect-banner" role="status" aria-live="polite">
        <div className="preview-meta">
          <Loader2 size={16} className="spin" />
          <span>Отримуємо інформацію про відео та доступні якості…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="inspect-banner error" role="alert">
        <div className="inspect-banner-copy">
          <div className="preview-meta" style={{ color: '#fecaca', fontWeight: 500 }}>
            <AlertCircle size={15} />
            <span>{error.message}</span>
          </div>
          {error.detail && (
            <details className="inspect-error-detail">
              <summary>Технічні деталі</summary>
              <pre>{error.detail}</pre>
            </details>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {error.action === 'open-settings' && (
            <button type="button" className="btn btn-sm btn-secondary" onClick={onOpenSettings}>
              <Settings size={13} />
              <span>Налаштування</span>
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={onDismiss}
            aria-label="Закрити повідомлення"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  if (!metadata) return null;

  const duration = formatDuration(metadata.durationSec);
  const effectiveQuality = describeEffectiveQuality(selectedQuality, metadata.maxHeight);

  return (
    <section className="preview-card" aria-label="Попередній перегляд відео">
      <div className="preview-thumb-box">
        {metadata.thumbnailDataUrl ? (
          <img src={metadata.thumbnailDataUrl} alt="" />
        ) : (
          <Film size={24} aria-hidden="true" />
        )}
        {duration && <span className="duration-tag">{duration}</span>}
      </div>

      <div className="preview-body">
        <h2 className="preview-title" title={metadata.title}>
          {metadata.title}
        </h2>
        <div className="preview-meta">
          <span className="meta-chip">
            <PlatformIcon platform={metadata.platform.id} size={13} />
            <span>{metadata.platform.label}</span>
          </span>
          <span>{metadata.uploader}</span>
          {metadata.maxHeight ? (
            <span className="tabular">До {metadata.maxHeight}p</span>
          ) : null}
        </div>

        <div className="quality-strip" role="group" aria-label="Вибір якості">
          {QUALITY_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="quality-pill"
              aria-pressed={selectedQuality === preset.id}
              onClick={() => onSelectQuality(preset.id)}
              title={preset.description}
            >
              {preset.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="preview-actions">
        <button type="button" className="btn btn-primary" onClick={onDownload}>
          <Download size={15} />
          <span>Завантажити</span>
        </button>
        <span className="preview-effective-label tabular">{effectiveQuality}</span>
      </div>
    </section>
  );
}
