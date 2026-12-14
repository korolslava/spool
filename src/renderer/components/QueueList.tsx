import {
  CheckCircle2,
  Film,
  FolderOpen,
  Play,
  RotateCcw,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { DownloadItem, PlatformId } from '@shared/types';
import { formatQualityBadge } from '@shared/formats';
import { formatBytes } from '../utils/format';
import { PlatformIcon } from './PlatformIcon';

interface QueueListProps {
  items: DownloadItem[];
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
  onClearCompleted: () => void;
  onOpenFile: (filePath: string) => void;
  onShowInFolder: (filePath: string) => void;
  onOpenSettings: () => void;
}

const SUPPORTED_PLATFORMS: ReadonlyArray<{ id: PlatformId; label: string }> = [
  { id: 'tiktok', label: 'TikTok' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'pinterest', label: 'Pinterest' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'x', label: 'X' },
  { id: 'reddit', label: 'Reddit' },
];

export function QueueList({
  items,
  onCancel,
  onRetry,
  onRemove,
  onClearCompleted,
  onOpenFile,
  onShowInFolder,
  onOpenSettings,
}: QueueListProps) {
  const hasClearable = items.some(
    (item) =>
      item.status === 'completed' || item.status === 'failed' || item.status === 'cancelled'
  );

  if (items.length === 0) {
    return (
      <section className="empty-state" aria-label="Порожній список завантажень">
        <p className="empty-heading">Вставте посилання або натисніть Ctrl+V будь-де у вікні</p>
        <p className="empty-sub">
          Spool автоматично визначить платформу, прибере водяний знак TikTok і збереже відео в
          найкращій якості до 2K у папку Downloads.
        </p>
        <div className="platform-row">
          {SUPPORTED_PLATFORMS.map((p) => (
            <span key={p.id} className="platform-chip">
              <PlatformIcon platform={p.id} size={13} />
              <span>{p.label}</span>
            </span>
          ))}
          <span className="platform-chip">+ 1000 сайтів</span>
        </div>
      </section>
    );
  }

  return (
    <section className="queue-section" aria-label="Черга завантажень">
      <div className="queue-header">
        <h3 className="queue-heading tabular">Завантаження ({items.length})</h3>
        {hasClearable && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClearCompleted}
          >
            <Trash2 size={13} />
            <span>Очистити завершені</span>
          </button>
        )}
      </div>

      <div className="queue-list scroller">
        {items.map((item) => {
          const qualityLabel = formatQualityBadge(item.quality);
          const isActive =
            item.status === 'queued' ||
            item.status === 'downloading' ||
            item.status === 'processing';
          const sizeLabel = formatBytes(item.fileSizeBytes ?? item.totalBytes);

          return (
            <article key={item.id} className="queue-row" data-status={item.status}>
              <div className="queue-thumb">
                {item.thumbnailDataUrl ? (
                  <img src={item.thumbnailDataUrl} alt="" />
                ) : (
                  <Film size={18} aria-hidden="true" />
                )}
              </div>

              <div className="queue-info">
                <div className="queue-title-line">
                  <span className="queue-title" title={item.title}>
                    {item.title}
                  </span>
                  <span className="queue-tag">{item.platform.label}</span>
                  <span className="queue-tag tabular">{qualityLabel}</span>
                </div>

                {isActive && (
                  <>
                    <progress
                      className="spool-progress"
                      max={100}
                      value={
                        item.status === 'downloading' && item.progress > 0
                          ? item.progress
                          : undefined
                      }
                      aria-label={`Прогрес завантаження ${item.title}`}
                    />
                    <div className="queue-subline tabular">
                      {item.status === 'queued' && <span>У черзі…</span>}
                      {item.status === 'downloading' && (
                        <>
                          <span>{item.progress.toFixed(0)}%</span>
                          {item.speedText && <span>{item.speedText}</span>}
                          {item.etaText && <span>Залишилось {item.etaText}</span>}
                        </>
                      )}
                      {item.status === 'processing' && (
                        <span>
                          {item.quality === 'mp3'
                            ? 'Конвертація в MP3…'
                            : 'Збирання MP4 через ffmpeg…'}
                        </span>
                      )}
                    </div>
                  </>
                )}

                {item.status === 'completed' && (
                  <div className="queue-subline ok tabular">
                    <CheckCircle2 size={13} />
                    <span>Готово</span>
                    {sizeLabel && (
                      <span style={{ color: 'var(--text-secondary)' }}>{sizeLabel}</span>
                    )}
                  </div>
                )}

                {item.status === 'cancelled' && (
                  <div className="queue-subline">
                    <span>Скасовано</span>
                  </div>
                )}

                {item.status === 'failed' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div className="queue-subline err">
                      <span>{item.errorMessage || 'Помилка завантаження'}</span>
                    </div>
                    {item.errorDetail && (
                      <details className="inspect-error-detail">
                        <summary>Технічні деталі</summary>
                        <pre>{item.errorDetail}</pre>
                      </details>
                    )}
                  </div>
                )}
              </div>

              <div className="queue-actions">
                {isActive && (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-ghost"
                    onClick={() => onCancel(item.id)}
                  >
                    <X size={14} />
                    <span>Скасувати</span>
                  </button>
                )}

                {item.status === 'completed' && item.outputPath && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => onOpenFile(item.outputPath!)}
                      title="Відкрити файл"
                    >
                      <Play size={13} />
                      <span>Відкрити</span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onShowInFolder(item.outputPath!)}
                      aria-label="Показати в папці"
                      title="Показати в папці"
                    >
                      <FolderOpen size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onRemove(item.id)}
                      aria-label="Прибрати зі списку"
                      title="Прибрати зі списку"
                    >
                      <X size={15} />
                    </button>
                  </>
                )}

                {(item.status === 'failed' || item.status === 'cancelled') && (
                  <>
                    {item.errorAction === 'open-settings' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={onOpenSettings}
                      >
                        <Settings size={13} />
                        <span>Налаштування</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => onRetry(item.id)}
                    >
                      <RotateCcw size={13} />
                      <span>Повторити</span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onRemove(item.id)}
                      aria-label="Прибрати"
                      title="Прибрати"
                    >
                      <X size={15} />
                    </button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
