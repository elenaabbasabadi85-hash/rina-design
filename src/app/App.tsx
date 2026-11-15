import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { EntryIntent } from '../experience/Experience';
import { HeroRibbon } from './HeroRibbon';
import { LangToggle } from './LangToggle';
import { isAdminPath } from './routes';

// The 3D experience is a separate chunk so the host page stays light.
const Experience = lazy(() => import('../experience/Experience'));
// Demo admin panel (phase 5): its own chunk, never loaded by visitors of the site.
const AdminApp = lazy(() => import('../admin/AdminApp'));

/** `#space` in the URL opens the experience directly (shareable link, tests). */
const HASH = '#space';

export function App() {
  if (typeof location !== 'undefined' && isAdminPath(location.pathname)) {
    return (
      <Suspense fallback={<div className="min-h-full bg-page" aria-busy="true" />}>
        <AdminApp />
      </Suspense>
    );
  }
  return <HostPage />;
}

/**
 * Homepage nav: every item does something real in the existing experience — the service items start
 * the consultation with that work type preselected on the first question (the visitor sees it and can
 * change it), Portfolio opens the sample portfolio, «Let's Talk» starts the consultation.
 * «Renovation» covers interior and facade renovation, so it preselects nothing.
 */
const NAV: { key: string; intent: EntryIntent }[] = [
  { key: 'architecture', intent: { kind: 'consult', workType: 'full_building' } },
  { key: 'interior', intent: { kind: 'consult', workType: 'interior_design' } },
  { key: 'renovation', intent: { kind: 'consult' } },
  { key: 'facade', intent: { kind: 'consult', workType: 'facade_design' } },
  { key: 'portfolio', intent: { kind: 'portfolio' } },
];

function Arrow({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={`h-4 w-4 rtl:-scale-x-100 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 10h13M11.5 5l5 5-5 5" />
    </svg>
  );
}

function HostPage() {
  const { t, i18n } = useTranslation();
  const rtl = i18n.language !== 'en';
  const [open, setOpen] = useState(() => typeof location !== 'undefined' && location.hash === HASH);
  const [intent, setIntent] = useState<EntryIntent | undefined>();
  const photoRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const onHash = () => setOpen(location.hash === HASH);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const enter = (next?: EntryIntent) => {
    setIntent(next);
    if (location.hash !== HASH) history.pushState(null, '', HASH);
    setOpen(true);
  };
  const exit = () => {
    if (location.hash === HASH) history.pushState(null, '', location.pathname + location.search);
    setIntent(undefined);
    setOpen(false);
  };

  return (
    <div className="hero relative min-h-[100svh] overflow-hidden bg-[#14110f] text-white">
      {/* Clean render (Elena's own image); the ribbon is drawn live on top, never baked in. */}
      <picture>
        <source media="(max-width: 767px)" type="image/webp" srcSet="/assets/hero/hero-mobile.webp" />
        <source media="(max-width: 767px)" srcSet="/assets/hero/hero-mobile.jpg" />
        <source type="image/webp" srcSet="/assets/hero/hero-1200.webp 1200w, /assets/hero/hero-1672.webp 1672w" sizes="100vw" />
        <img
          ref={photoRef}
          src="/assets/hero/hero-1672.jpg"
          srcSet="/assets/hero/hero-1200.jpg 1200w, /assets/hero/hero-1672.jpg 1672w"
          sizes="100vw"
          alt=""
          fetchPriority="high"
          decoding="async"
          className="hero-photo"
        />
      </picture>
      {/* Mood + contrast: charcoal from the text side, a touch of midnight navy at the top, darker floor for the bar */}
      <div aria-hidden="true" className="hero-shade pointer-events-none absolute inset-0" />

      <HeroRibbon paused={open} rtl={rtl} photo={photoRef} />

      <header className="hero-header rise relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-6">
          <span className="font-en text-[14px] font-medium tracking-[0.42em] sm:text-[17px]">RINA DESIGN</span>
          <span aria-hidden="true" className="hidden h-6 w-px bg-white/30 sm:block" />
          <span className="hidden text-[13px] text-white/75 sm:inline">{t('brand.tagline')}</span>
        </div>
        <LangToggle />
      </header>

      {/* Headline block: small, calm, high on the page, beside/above the guide, never over her */}
      <main className="hero-copy relative z-10">
        <p className="hero-eyebrow rise" style={{ '--d': '120ms' } as CSSProperties}>
          {t('brand.name')}
        </p>
        <h1 className="hero-title rise" style={{ '--d': '220ms' } as CSSProperties}>
          <Trans i18nKey="host.heroTitleRich" components={{ accent: <span className="text-accent-soft" /> }} />
        </h1>
        <p className="hero-text rise" style={{ '--d': '340ms' } as CSSProperties}>
          {t('host.heroText')}
        </p>
      </main>

      {/* primary CTA: enters the 3D space at the welcome stop */}
      <button
        type="button"
        onClick={() => enter()}
        className="hero-cta glass group rise z-20 flex items-center gap-4 rounded-full ps-1.5 pe-6 text-[15px] text-white"
        style={{ '--d': '520ms' } as CSSProperties}
      >
        <span className="arrow-dot arrow-dot-light">
          <Arrow />
        </span>
        <span className="flex-1 text-start">{t('host.cta')}</span>
      </button>

      {/* service navigation: a glass capsule of pills, and «Let's Talk» on its own */}
      <nav aria-label={t('host.navLabel')} className="hero-nav rise z-20" style={{ '--d': '640ms' } as CSSProperties}>
        <ul className="glass no-scrollbar nav-fade flex items-center gap-1.5 overflow-x-auto rounded-full p-1.5">
          {NAV.map(({ key, intent: it }) => (
            <li key={key} className="shrink-0">
              <button type="button" onClick={() => enter(it)} className="cap-item h-11 rounded-full px-5 text-[14px] whitespace-nowrap">
                {t(`host.nav.${key}`)}
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => enter({ kind: 'consult' })}
          className="btn-cream group hidden h-14 shrink-0 items-center gap-3 rounded-full ps-6 pe-1.5 text-[15px] font-medium sm:flex"
        >
          {t('host.talk')}
          <span className="arrow-dot arrow-dot-ink">
            <Arrow />
          </span>
        </button>
      </nav>

      {open && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-page" aria-busy="true" />}>
          <Experience onExit={exit} intent={intent} />
        </Suspense>
      )}
    </div>
  );
}
