import { useMemo, type ClipboardEvent, type FormEvent, type RefObject } from 'react';
import { ClipboardPaste, Link2, Loader2, X, Download } from 'lucide-react';
import type { ResolvedLanguage } from '@shared/types';
import { detectPlatform, extractSafeUrl } from '@shared/platform';
import { APP_COPY } from '../i18n';
import { PlatformIcon } from './PlatformIcon';

interface CaptureDockProps {
  lang: ResolvedLanguage;
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (val: string) => void;
  onSubmitUrl: (rawText: string, explicitUserAction: boolean) => void;
  onPasteButton: () => void;
  onClear: () => void;
  autoDownload: boolean;
  inspecting: boolean;
  hasActivePreview: boolean;
  disabled: boolean;
}

export function CaptureDock({
  lang,
  inputRef,
  value,
  onChange,
  onSubmitUrl,
  onPasteButton,
  onClear,
  autoDownload,
  inspecting,
  hasActivePreview,
  disabled,
}: CaptureDockProps) {
  const t = APP_COPY[lang].dock;

  const detected = useMemo(() => {
    const safe = extractSafeUrl(value);
    return safe ? detectPlatform(safe) : null;
  }, [value]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim() || disabled) return;
    onSubmitUrl(value, true);
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text');
    const safe = extractSafeUrl(pasted);
    if (safe) {
      event.preventDefault();
      onChange(safe);
      if (!disabled) {
        onSubmitUrl(safe, true);
      }
    }
  };

  const hasText = value.trim().length > 0;

  return (
    <form className="capture-dock" onSubmit={handleSubmit}>
      <div className="capture-platform-slot">
        {detected ? (
          <span className="capture-platform-badge">
            <PlatformIcon platform={detected.id} size={14} />
            <span>{detected.label}</span>
          </span>
        ) : (
          <Link2 size={17} aria-hidden="true" />
        )}
      </div>

      <input
        ref={inputRef}
        type="text"
        className="capture-input"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onPaste={handlePaste}
        placeholder={t.placeholder}
        aria-label={t.ariaLabel}
        autoComplete="off"
        spellCheck={false}
      />

      {hasText && !inspecting && (
        <button
          type="button"
          className="capture-clear-btn"
          onClick={onClear}
          aria-label={t.clear}
        >
          <X size={15} />
        </button>
      )}

      {!hasText ? (
        <button
          type="button"
          className="btn btn-secondary"
          disabled={disabled}
          onClick={onPasteButton}
        >
          <ClipboardPaste size={15} />
          <span>{t.paste}</span>
        </button>
      ) : (
        <button
          type="submit"
          className={`btn ${hasActivePreview && !autoDownload ? 'btn-secondary' : 'btn-primary'}`}
          disabled={disabled || inspecting || !detected}
        >
          {inspecting ? (
            <>
              <Loader2 size={15} className="spin" />
              <span>{t.searching}</span>
            </>
          ) : autoDownload ? (
            <>
              <Download size={15} />
              <span>{t.download}</span>
            </>
          ) : (
            <span>{t.inspect}</span>
          )}
        </button>
      )}
    </form>
  );
}
