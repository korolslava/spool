import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  HardDrive,
  Link2,
  Loader2,
  Play,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { detectPlatform, extractSafeUrl } from '@shared/platform';
import {
  buildQualityOptionsForMedia,
  describeEffectiveQuality,
  pickDefaultQualityForMedia,
} from '@shared/formats';
import type { DownloadQuality, PlatformId } from '@shared/types';
import { COPY, type Lang } from './i18n';
import { FALLBACK_RELEASE, fetchLatestSpoolRelease, type LatestReleaseInfo } from './github';
import { PlatformIcon } from './components/Icons';

const API_STORAGE_KEY = 'spool_web_api_url';

const MARQUEE_PLATFORMS: Array<{ id: PlatformId; label: string }> = [
  { id: 'tiktok', label: 'TikTok' },
  { id: 'instagram', label: 'Instagram Reels' },
  { id: 'pinterest', label: 'Pinterest' },
  { id: 'youtube', label: 'YouTube 2K / 4K' },
  { id: 'x', label: 'X (Twitter)' },
  { id: 'reddit', label: 'Reddit' },
  { id: 'web', label: 'Vimeo' },
  { id: 'web', label: 'Twitch Clips' },
  { id: 'web', label: 'SoundCloud' },
  { id: 'web', label: '1,000+ yt-dlp sites' },
];

interface WebInspectResult {
  url: string;
  platform: PlatformId;
  platformLabel: string;
  title: string;
  author: string | null;
  durationSec: number | null;
  thumbnailUrl: string | null;
  availableHeights: number[];
  maxHeight: number | null;
}

type DockResult =
  | { kind: 'idle' }
  | { kind: 'invalid' }
  | { kind: 'loading'; platformLabel: string; platform: PlatformId }
  | { kind: 'desktop_prompt'; url: string; platform: PlatformId; platformLabel: string }
  | { kind: 'web_media'; media: WebInspectResult; selectedQuality: DownloadQuality }
  | { kind: 'web_error'; url: string; platform: PlatformId; platformLabel: string; message?: string };

function normalizeApiBase(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function readInitialApiBase(): string {
  const envUrl = normalizeApiBase(import.meta.env.VITE_WEB_API_URL ?? '');
  try {
    const saved = normalizeApiBase(window.localStorage.getItem(API_STORAGE_KEY) ?? '');
    return saved || envUrl;
  } catch {
    return envUrl;
  }
}

function formatDuration(sec: number | null): string | null {
  if (sec === null || !Number.isFinite(sec) || sec <= 0) return null;
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function App() {
  const [lang, setLang] = useState<Lang>(() =>
    typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('uk')
      ? 'uk'
      : 'en'
  );
  const t = COPY[lang];

  const [release, setRelease] = useState<LatestReleaseInfo>(FALLBACK_RELEASE);
  const [urlInput, setUrlInput] = useState('');
  const [dockResult, setDockResult] = useState<DockResult>({ kind: 'idle' });

  // Optional live Web API connection (from env or localStorage)
  const [apiBase, setApiBase] = useState<string>(() => readInitialApiBase());
  const [apiConfigOpen, setApiConfigOpen] = useState(false);
  const [apiDraft, setApiDraft] = useState<string>(() => readInitialApiBase());

  // Interactive 3D Showcase state
  const [demoIndex, setDemoIndex] = useState(0);
  const [demoAutoCycle, setDemoAutoCycle] = useState(true);
  const [demoProgress, setDemoProgress] = useState(100);
  const [demoQuality, setDemoQuality] = useState<string>(COPY.uk.demo.samples[0].activeQuality);
  const showcaseRef = useRef<HTMLDivElement | null>(null);

  // Platform Explorer tab
  const [activePlatform, setActivePlatform] = useState<
    'tiktok' | 'instagram' | 'pinterest' | 'youtube' | 'x' | 'reddit'
  >('tiktok');

  // Sync HTML lang + title on language switch
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'uk'
        ? 'Spool — Скачати відео з TikTok без водяних знаків, Instagram, Pinterest і YouTube до 2K'
        : 'Spool — Download Watermark-Free TikTok, Instagram Reels, Pinterest & YouTube 2K';
  }, [lang]);

  // Fetch latest GitHub Release links dynamically
  useEffect(() => {
    let active = true;
    void fetchLatestSpoolRelease().then((info) => {
      if (active) setRelease(info);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-cycle interactive demo samples cleanly
  useEffect(() => {
    if (!demoAutoCycle) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setDemoIndex((prev) => (prev + 1) % COPY.uk.demo.samples.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [demoAutoCycle]);

  // Animate download progress bar smoothly whenever the demo sample changes
  const activeSample = t.demo.samples[demoIndex] ?? t.demo.samples[0];

  useEffect(() => {
    setDemoQuality(activeSample.activeQuality);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDemoProgress(100);
      return;
    }

    setDemoProgress(18);
    const t1 = window.setTimeout(() => setDemoProgress(64), 320);
    const t2 = window.setTimeout(() => setDemoProgress(100), 840);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [demoIndex, activeSample.activeQuality]);

  // Live platform detection from input
  const liveDetected = useMemo(() => {
    const safe = extractSafeUrl(urlInput);
    if (!safe) return null;
    return { url: safe, info: detectPlatform(safe) };
  }, [urlInput]);

  async function handleDockSubmit(e: React.FormEvent) {
    e.preventDefault();
    const safeUrl = extractSafeUrl(urlInput);
    if (!safeUrl) {
      setDockResult({ kind: 'invalid' });
      return;
    }
    const platform = detectPlatform(safeUrl);

    if (!apiBase) {
      setDockResult({
        kind: 'desktop_prompt',
        url: safeUrl,
        platform: platform.id,
        platformLabel: platform.label,
      });
      return;
    }

    setDockResult({
      kind: 'loading',
      platform: platform.id,
      platformLabel: platform.label,
    });

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 25_000);
      const res = await fetch(`${apiBase}/api/inspect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: safeUrl }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errPayload?.error || `HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        title?: string;
        author?: string | null;
        durationSec?: number | null;
        thumbnailUrl?: string | null;
        availableHeights?: number[];
        maxHeight?: number | null;
      };

      const heights = Array.isArray(data.availableHeights) ? data.availableHeights : [];
      const defaultQuality = pickDefaultQualityForMedia(heights, '2k');

      setDockResult({
        kind: 'web_media',
        selectedQuality: defaultQuality,
        media: {
          url: safeUrl,
          platform: platform.id,
          platformLabel: platform.label,
          title: data.title || safeUrl,
          author: data.author ?? null,
          durationSec: data.durationSec ?? null,
          thumbnailUrl: data.thumbnailUrl ?? null,
          availableHeights: heights,
          maxHeight: data.maxHeight ?? (heights.length > 0 ? Math.max(...heights) : null),
        },
      });
    } catch (err) {
      setDockResult({
        kind: 'web_error',
        url: safeUrl,
        platform: platform.id,
        platformLabel: platform.label,
        message: err instanceof Error ? err.message : undefined,
      });
    }
  }

  function handleSaveApiBase(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = normalizeApiBase(apiDraft);
    setApiBase(cleaned);
    setApiDraft(cleaned);
    try {
      if (cleaned) {
        window.localStorage.setItem(API_STORAGE_KEY, cleaned);
      } else {
        window.localStorage.removeItem(API_STORAGE_KEY);
      }
    } catch {
      // ignore storage restrictions
    }
    setApiConfigOpen(false);
  }

  function handleClearApiBase() {
    setApiBase('');
    setApiDraft('');
    try {
      window.localStorage.removeItem(API_STORAGE_KEY);
    } catch {
      // ignore
    }
    setApiConfigOpen(false);
  }

  // Smooth 3D liquid glass tilt on pointer move
  function handleShowcasePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = showcaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * 6.5;
    const rotateX = (0.5 - y) * 5.2;
    el.style.setProperty('--rx', `${rotateX.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${rotateY.toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  }

  function handleShowcasePointerLeave() {
    const el = showcaseRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '20%');
  }

  // Cursor spotlight for Bento cards
  function handleCardPointerMove(e: React.PointerEvent<HTMLElement>) {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--cx', `${(e.clientX - rect.left).toFixed(0)}px`);
    el.style.setProperty('--cy', `${(e.clientY - rect.top).toFixed(0)}px`);
  }

  const activePlatformItem =
    t.platforms.items.find((item) => item.id === activePlatform) ?? t.platforms.items[0];

  const webQualityOptions =
    dockResult.kind === 'web_media'
      ? buildQualityOptionsForMedia(dockResult.media.availableHeights)
      : [];

  return (
    <div className="page-shell">
      <div className="bg-orbs" aria-hidden="true">
        <div className="bg-orb a" />
        <div className="bg-orb b" />
        <div className="bg-orb c" />
      </div>

      {/* Floating Liquid Glass Navbar */}
      <header className="nav-wrap">
        <div className="container">
          <nav className="nav-bar" aria-label="Main navigation">
            <a href="#top" className="brand">
              <img src="./logo.svg" alt="" width={30} height={30} />
              <span>Spool</span>
            </a>

            <div className="nav-links">
              <a href="#features">{t.nav.features}</a>
              <a href="#platforms">{t.nav.platforms}</a>
              <a href="#download">{t.nav.download}</a>
              <a href="#faq">{t.nav.faq}</a>
            </div>

            <div className="nav-actions">
              <div className="lang-switch" role="group" aria-label="Language">
                <button
                  type="button"
                  className="lang-btn"
                  aria-pressed={lang === 'uk'}
                  onClick={() => setLang('uk')}
                >
                  UA
                </button>
                <button
                  type="button"
                  className="lang-btn"
                  aria-pressed={lang === 'en'}
                  onClick={() => setLang('en')}
                >
                  EN
                </button>
              </div>
              <a href="#download" className="btn btn-primary btn-sm">
                <Download size={14} aria-hidden="true" />
                <span>{t.nav.cta}</span>
              </a>
            </div>
          </nav>
        </div>
      </header>

      <main id="top">
        {/* Hero + Live Web Capture Dock + 3D App Showcase */}
        <section className="hero container">
          <div className="hero-pill hero-enter">
            <span className="live-dot" aria-hidden="true" />
            <span>
              {t.hero.eyebrow} · v{release.version}
            </span>
          </div>

          <h1 className="hero-title hero-enter d1">
            {t.hero.titleTop}{' '}
            <span className="hero-title-accent">{t.hero.titleAccent}</span>
          </h1>

          <p className="hero-sub hero-enter d2">{t.hero.subtitle}</p>

          {/* Interactive URL Dock */}
          <div className="web-dock-wrap hero-enter d3">
            <form className="web-dock" onSubmit={handleDockSubmit}>
              <Link2 size={18} color="rgba(224, 233, 250, 0.56)" aria-hidden="true" />
              <input
                type="url"
                inputMode="url"
                className="web-dock-input"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (dockResult.kind === 'invalid') {
                    setDockResult({ kind: 'idle' });
                  }
                }}
                placeholder={t.hero.placeholder}
                aria-label={t.hero.placeholder}
                spellCheck={false}
              />

              {liveDetected && (
                <span className="platform-pill-inline">
                  <PlatformIcon platform={liveDetected.info.id} size={13} />
                  <span>{liveDetected.info.label}</span>
                </span>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={dockResult.kind === 'loading'}
              >
                {dockResult.kind === 'loading' ? (
                  <Loader2 size={15} className="spin" aria-hidden="true" />
                ) : (
                  <Sparkles size={15} aria-hidden="true" />
                )}
                <span>{apiBase ? t.hero.submitWeb : t.hero.submitCheck}</span>
              </button>
            </form>

            {dockResult.kind === 'invalid' && (
              <div className="web-error-note" role="alert">
                {t.hero.invalidUrl}
              </div>
            )}

            {dockResult.kind === 'loading' && (
              <div className="web-result-card" aria-live="polite">
                <div className="web-result-row">
                  <div className="web-loading-line">
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                    <span>
                      {dockResult.platformLabel}: {t.hero.webInspecting}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {dockResult.kind === 'desktop_prompt' && (
              <div className="web-result-card panel-fade">
                <div className="web-result-row">
                  <div className="web-result-copy">
                    <p className="web-result-title">
                      <span className="inline-platform-badge">
                        <PlatformIcon platform={dockResult.platform} size={14} />
                      </span>
                      {t.hero.detectedBannerTitle(dockResult.platformLabel)}
                    </p>
                    <p className="web-result-body">{t.hero.detectedBannerBody}</p>
                  </div>
                  <a href={release.setupUrl} className="btn btn-primary">
                    <Download size={15} aria-hidden="true" />
                    <span>{t.hero.detectedDownloadBtn}</span>
                  </a>
                </div>
              </div>
            )}

            {dockResult.kind === 'web_media' && (
              <div className="web-result-card panel-fade">
                <div className="web-media-grid">
                  <div className="web-thumb">
                    {dockResult.media.thumbnailUrl ? (
                      <img src={dockResult.media.thumbnailUrl} alt="" loading="lazy" />
                    ) : (
                      <PlatformIcon platform={dockResult.media.platform} size={28} />
                    )}
                    {formatDuration(dockResult.media.durationSec) && (
                      <span className="mock-dur tabular">
                        {formatDuration(dockResult.media.durationSec)}
                      </span>
                    )}
                  </div>
                  <div className="web-media-meta">
                    <p className="web-result-title">{dockResult.media.title}</p>
                    <p className="web-result-body">
                      {dockResult.media.platformLabel}
                      {dockResult.media.author ? ` · ${dockResult.media.author}` : ''} ·{' '}
                      {describeEffectiveQuality(
                        dockResult.selectedQuality,
                        dockResult.media.maxHeight
                      )}
                    </p>
                    <div className="mock-qstrip" role="group" aria-label="Quality">
                      {webQualityOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`mock-qpill${dockResult.selectedQuality === opt.id ? ' active' : ''}`}
                          onClick={() =>
                            setDockResult({
                              ...dockResult,
                              selectedQuality: opt.id,
                            })
                          }
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                  <a
                    href={`${apiBase}/api/download?url=${encodeURIComponent(
                      dockResult.media.url
                    )}&quality=${encodeURIComponent(dockResult.selectedQuality)}`}
                    className="btn btn-primary"
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>{t.hero.webDownloadBtn}</span>
                  </a>
                </div>
              </div>
            )}

            {dockResult.kind === 'web_error' && (
              <div className="web-result-card panel-fade">
                <div className="web-result-row">
                  <div className="web-result-copy">
                    <p className="web-result-title">
                      {dockResult.platformLabel} — {t.hero.desktopRecommended}
                    </p>
                    <p className="web-result-body">
                      {t.hero.webApiErrorFallback}
                      {dockResult.message ? ` (${dockResult.message})` : ''}
                    </p>
                  </div>
                  <a href={release.setupUrl} className="btn btn-primary">
                    <Download size={15} aria-hidden="true" />
                    <span>{t.hero.detectedDownloadBtn}</span>
                  </a>
                </div>
              </div>
            )}

            {apiConfigOpen && (
              <form className="api-config-bar panel-fade" onSubmit={handleSaveApiBase}>
                <Server size={14} color="rgba(224, 233, 250, 0.56)" aria-hidden="true" />
                <input
                  type="url"
                  value={apiDraft}
                  onChange={(e) => setApiDraft(e.target.value)}
                  placeholder={t.hero.apiConfigPlaceholder}
                  aria-label={t.hero.apiConfigToggle}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  {t.hero.apiConfigSave}
                </button>
                {apiBase && (
                  <button
                    type="button"
                    className="btn btn-glass btn-sm"
                    onClick={handleClearApiBase}
                  >
                    {t.hero.apiConfigClear}
                  </button>
                )}
              </form>
            )}
          </div>

          <div className="hero-cta-row hero-enter d3">
            <a href={release.setupUrl} className="btn btn-primary btn-lg">
              <Download size={17} aria-hidden="true" />
              <span>
                {t.hero.downloadDesktop} (v{release.version})
              </span>
            </a>
            <a
              href="https://github.com/korolslava/spool"
              target="_blank"
              rel="noreferrer"
              className="btn btn-glass btn-lg"
            >
              <span>GitHub</span>
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>

          <div className="hero-meta-note hero-enter d4">
            <span>{t.hero.portableNote}</span>
            <span>·</span>
            <span>{apiBase ? t.hero.liveWebReady : t.hero.desktopRecommended}</span>
            <span>·</span>
            <button
              type="button"
              className="api-link-btn"
              onClick={() => setApiConfigOpen((v) => !v)}
            >
              {t.hero.apiConfigToggle}
            </button>
          </div>

          {/* Interactive 3D Liquid Glass App Showcase */}
          <div className="showcase-wrap hero-enter d4">
            <div
              ref={showcaseRef}
              className="showcase-window"
              onPointerMove={handleShowcasePointerMove}
              onPointerLeave={handleShowcasePointerLeave}
            >
              <div className="mock-titlebar">
                <div className="mock-left">
                  <img src="./logo.svg" alt="" width={20} height={20} className="mock-app-logo" />
                  <span className="mock-app-name">Spool</span>
                  <span className="mock-version-tag">v{release.version}</span>
                </div>
                <div className="mock-right">
                  <span className="mock-pill">
                    <Zap size={12} color="#5ac8fa" aria-hidden="true" />
                    <span>{t.demo.autoToggle}</span>
                  </span>
                  <span className="mock-pill">
                    <Settings size={12} aria-hidden="true" />
                    <span>{t.demo.settingsBtn}</span>
                  </span>
                </div>
              </div>

              <div className="mock-body">
                <div className="mock-urlbar">
                  <span className="platform-pill-inline">
                    <PlatformIcon platform={activeSample.id} size={13} />
                    <span>{activeSample.tabLabel}</span>
                  </span>
                  <span className="mock-url-text">{activeSample.url}</span>
                </div>

                <div className="mock-preview" key={activeSample.id}>
                  <div className={`mock-thumb mock-thumb-${activeSample.id}`}>
                    <div className="mock-thumb-play">
                      <Play size={16} fill="#ffffff" color="#ffffff" aria-hidden="true" />
                    </div>
                    <span className="mock-dur tabular">{activeSample.duration}</span>
                  </div>

                  <div className="mock-info">
                    <div className="mock-title">{activeSample.title}</div>
                    <div className="mock-meta">
                      {activeSample.author} · {activeSample.maxLabel}
                    </div>
                    <div className="mock-qstrip" role="group" aria-label="Demo quality pills">
                      {activeSample.qualities.map((q) => (
                        <button
                          key={q}
                          type="button"
                          className={`mock-qpill${demoQuality === q ? ' active' : ''}`}
                          onClick={() => {
                            setDemoAutoCycle(false);
                            setDemoQuality(q);
                          }}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setDemoAutoCycle(false);
                      setDemoProgress(22);
                      window.setTimeout(() => setDemoProgress(74), 220);
                      window.setTimeout(() => setDemoProgress(100), 620);
                    }}
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>{t.demo.downloadBtn}</span>
                  </button>
                </div>

                <div className="mock-progress-row">
                  <div className="mock-progress-label">
                    <span className="mock-queue-kicker">{t.demo.queueHeading}</span>
                    <span className="mock-queue-val">
                      {activeSample.tabLabel} · {demoQuality} · {activeSample.sizeLabel}
                    </span>
                  </div>
                  <div className="mock-bar-track" aria-hidden="true">
                    <div className="mock-bar-fill" style={{ width: `${demoProgress}%` }} />
                  </div>
                  <span className="mock-done-badge tabular">
                    {demoProgress >= 100 ? (
                      <>
                        <Check size={12} aria-hidden="true" />
                        <span>{t.demo.doneLabel}</span>
                      </>
                    ) : (
                      <span>{demoProgress}%</span>
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="demo-tabs" role="group" aria-label="Sample platforms">
              {t.demo.samples.map((sample, idx) => (
                <button
                  key={sample.id}
                  type="button"
                  className="demo-tab"
                  aria-pressed={demoIndex === idx}
                  onClick={() => {
                    setDemoAutoCycle(false);
                    setDemoIndex(idx);
                  }}
                >
                  <PlatformIcon platform={sample.id} size={13} />
                  <span>{sample.tabLabel}</span>
                </button>
              ))}
            </div>
            <p className="demo-caption">{t.demo.caption}</p>
          </div>
        </section>

        {/* Infinite Glass Platform Marquee */}
        <section className="marquee-section" aria-label={t.marqueeLabel}>
          <p className="marquee-label">{t.marqueeLabel}</p>
          <div className="marquee-viewport">
            <div className="marquee-track">
              {[...MARQUEE_PLATFORMS, ...MARQUEE_PLATFORMS].map((item, idx) => (
                <span className="marquee-chip" key={`${item.label}-${idx}`}>
                  <PlatformIcon platform={item.id} size={14} />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Bento Features Grid */}
        <section id="features" className="section container">
          <div className="section-head">
            <h2 className="section-title">{t.bento.heading}</h2>
            <p className="section-sub">{t.bento.subheading}</p>
          </div>

          <div className="bento-grid">
            {t.bento.cards.map((card) => (
              <article
                key={card.title}
                className={`bento-card reveal-card${card.wide ? ' wide' : ''}`}
                onPointerMove={handleCardPointerMove}
              >
                <span className="bento-badge">{card.badge}</span>
                <h3>{card.title}</h3>
                <p>{card.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive Platform Explorer (SEO-rich) */}
        <section id="platforms" className="section container">
          <div className="section-head">
            <h2 className="section-title">{t.platforms.heading}</h2>
            <p className="section-sub">{t.platforms.subheading}</p>
          </div>

          <div className="platform-explorer reveal-card">
            <div className="platform-nav" role="tablist" aria-label={t.platforms.heading}>
              {t.platforms.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={activePlatform === item.id}
                  className="platform-nav-btn"
                  onClick={() => setActivePlatform(item.id)}
                >
                  <span className="platform-nav-left">
                    <PlatformIcon platform={item.id} size={16} />
                    <span>{item.name}</span>
                  </span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              ))}
            </div>

            <div className="platform-detail-card panel-fade" role="tabpanel" key={activePlatformItem.id}>
              <div>
                <div className="platform-card-head">
                  <span className="platform-icon-orb">
                    <PlatformIcon platform={activePlatformItem.id} size={22} />
                  </span>
                  <div>
                    <h3>{activePlatformItem.name}</h3>
                    <p className="platform-tagline">{activePlatformItem.tagline}</p>
                  </div>
                </div>
                <p className="platform-detail-text">{activePlatformItem.detail}</p>
                <ul className="check-list">
                  {activePlatformItem.highlights.map((hl) => (
                    <li key={hl}>
                      <Check size={13} aria-hidden="true" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <a href="#download" className="btn btn-glass">
                  <Download size={15} aria-hidden="true" />
                  <span>{t.hero.downloadDesktop}</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Download Section */}
        <section id="download" className="section container">
          <div className="section-head">
            <span className="dl-version-pill">{t.downloadSection.latestBadge(release.version)}</span>
            <h2 className="section-title">{t.downloadSection.heading}</h2>
            <p className="section-sub">{t.downloadSection.subheading}</p>
          </div>

          <div className="download-grid">
            <article className="dl-card featured reveal-card">
              <div className="dl-card-head">
                <span className="dl-icon-orb">
                  <Download size={20} aria-hidden="true" />
                </span>
                <h3>{t.downloadSection.setupTitle}</h3>
              </div>
              <p>{t.downloadSection.setupDesc}</p>
              <div>
                <a href={release.setupUrl} className="btn btn-primary btn-lg">
                  <Download size={16} aria-hidden="true" />
                  <span>{t.downloadSection.setupCta}</span>
                </a>
              </div>
            </article>

            <article className="dl-card reveal-card">
              <div className="dl-card-head">
                <span className="dl-icon-orb">
                  <HardDrive size={20} aria-hidden="true" />
                </span>
                <h3>{t.downloadSection.portableTitle}</h3>
              </div>
              <p>{t.downloadSection.portableDesc}</p>
              <div>
                <a href={release.portableUrl} className="btn btn-glass btn-lg">
                  <Download size={16} aria-hidden="true" />
                  <span>{t.downloadSection.portableCta}</span>
                </a>
              </div>
            </article>
          </div>

          <div className="trust-row">
            {t.downloadSection.trustPoints.map((point) => (
              <span className="trust-item" key={point}>
                <ShieldCheck size={15} color="#30d158" aria-hidden="true" />
                <span>{point}</span>
              </span>
            ))}
            <a
              href={release.releaseUrl}
              target="_blank"
              rel="noreferrer"
              className="trust-item api-link-btn"
            >
              <span>{t.downloadSection.allReleases}</span>
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* Accessible Animated FAQ */}
        <section id="faq" className="section container">
          <div className="section-head">
            <h2 className="section-title">{t.faq.heading}</h2>
          </div>

          <div className="faq-list">
            {t.faq.items.map((item, idx) => (
              <details className="faq-item reveal-card" key={item.q} open={idx === 0}>
                <summary>
                  <ChevronDown size={17} className="faq-chevron" aria-hidden="true" />
                  <span>{item.q}</span>
                </summary>
                <p className="faq-answer">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="brand">
            <img src="./logo.svg" alt="" width={24} height={24} />
            <span>Spool</span>
            <span className="footer-sep">·</span>
            <span className="footer-tagline">{t.footer.tagline}</span>
          </div>

          <div className="footer-links">
            <a href="https://github.com/korolslava/spool" target="_blank" rel="noreferrer">
              {t.footer.github}
            </a>
            <a
              href="https://github.com/korolslava/spool/releases"
              target="_blank"
              rel="noreferrer"
            >
              {t.footer.releases}
            </a>
            <a
              href="https://github.com/korolslava/spool/blob/main/LICENSE"
              target="_blank"
              rel="noreferrer"
            >
              {t.footer.license}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
