import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { EntryIntent } from '../experience/Experience';
import { HeroLines } from './HeroLines';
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
  const { t } = useTranslation();
  const [open, setOpen] = useState(() => typeof location !== 'undefined' && location.hash === HASH);
  const [intent, setIntent] = useState<EntryIntent | undefined>();
  const copyRef = useRef<HTMLDivElement>(null);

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
    <div className="relative flex min-h-[100svh] flex-col overflow-hidden bg-[#14110f] text-white">
      {/* Clean render (Elena's own image); the gold lines are drawn live on top, never baked in. */}
      <picture>
        <source media="(max-width: 767px)" type="image/webp" srcSet="/assets/hero/hero-mobile.webp" />
        <source media="(max-width: 767px)" srcSet="/assets/hero/hero-mobile.jpg" />
        <source type="image/webp" srcSet="/assets/hero/hero-1200.webp 1200w, /assets/hero/hero-1672.webp 1672w" sizes="100vw" />
        <img
          src="/assets/hero/hero-1672.jpg"
          srcSet="/assets/hero/hero-1200.jpg 1200w, /assets/hero/hero-1672.jpg 1672w"
          sizes="100vw"
          alt=""
          fetchPriority="high"
          decoding="async"
          className="hero-photo absolute inset-0 h-full w-full object-cover object-[50%_40%]"
        />
      </picture>
      {/* Mood + contrast: charcoal from the text side, a touch of midnight navy at the top, darker floor for the nav */}
      <div aria-hidden="true" className="hero-shade pointer-events-none absolute inset-0" />

      <HeroLines paused={open} avoid={copyRef} />

      <header className="relative z-10 flex items-center justify-between gap-4 px-5 pt-5 sm:px-12 sm:pt-9">
        <div className="flex items-center gap-4 sm:gap-6">
          <span className="font-en text-[15px] font-medium tracking-[0.42em] sm:text-xl">RINA DESIGN</span>
          <span aria-hidden="true" className="hidden h-7 w-px bg-white/35 sm:block" />
          <span className="hidden text-sm text-white/80 sm:inline">{t('brand.tagline')}</span>
        </div>
        <LangToggle />
      </header>

      <main className="relative z-10 flex flex-1 flex-col justify-start px-5 pt-[9vh] pb-56 sm:justify-center sm:px-12 sm:pt-0 sm:pb-44">
        <div ref={copyRef} className="max-w-[54rem]">
          <p className="text-[15px] text-accent-soft sm:text-lg">{t('brand.name')}</p>
          <span aria-hidden="true" className="mt-2 mb-6 block h-px w-44 bg-gradient-to-r from-accent/90 to-transparent rtl:bg-gradient-to-l sm:mb-8" />
          <h1 className="hero-title text-[2.6rem] leading-[1.12] font-light sm:text-[4.4rem]">
            <Trans i18nKey="host.heroTitleRich" components={{ accent: <span className="text-accent-soft" /> }} />
          </h1>
          <p className="mt-6 max-w-[34rem] text-[15px] leading-7 text-white/85 sm:leading-8 sm:mt-8 sm:text-lg">{t('host.heroText')}</p>
        </div>
      </main>

      {/* primary CTA: enters the 3D space at the welcome stop */}
      <button
        type="button"
        onClick={() => enter()}
        className="group glass fixed inset-x-5 bottom-[5.75rem] z-20 flex min-h-14 items-center justify-between gap-4 rounded-full py-2 ps-2 pe-6 text-[15px] text-white sm:inset-x-auto sm:bottom-32 sm:min-w-80 ltr:sm:right-12 rtl:sm:left-12"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 transition-colors group-hover:border-accent-soft group-hover:text-accent-soft">
          <Arrow />
        </span>
        <span className="flex-1 text-start">{t('host.cta')}</span>
        <Arrow className="transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
      </button>

      {/* service navigation + «Let's Talk» */}
      <nav
        aria-label={t('host.navLabel')}
        className="fixed inset-x-3 bottom-4 z-20 flex items-center gap-2 sm:inset-x-auto sm:bottom-9 sm:left-1/2 sm:w-[min(80rem,calc(100%-6rem))] sm:-translate-x-1/2"
      >
        <ul className="glass no-scrollbar nav-fade flex min-h-14 flex-1 items-center overflow-x-auto rounded-full px-2 sm:justify-around sm:px-6">
          {NAV.map(({ key, intent: it }, i) => (
            <li key={key} className="flex shrink-0 items-center">
              {i > 0 && <span aria-hidden="true" className="mx-1 h-4 w-px bg-white/25 sm:mx-4" />}
              <button
                type="button"
                onClick={() => enter(it)}
                className="min-h-11 rounded-full px-3 text-[14px] whitespace-nowrap text-white/90 transition-colors hover:text-accent-soft focus-visible:text-accent-soft sm:px-4 sm:text-[15px]"
              >
                {t(`host.nav.${key}`)}
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => enter({ kind: 'consult' })}
          className="talk-btn hidden min-h-14 shrink-0 items-center gap-4 rounded-full px-8 text-[15px] font-medium text-[#2a1d10] sm:flex"
        >
          {t('host.talk')}
          <Arrow />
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
