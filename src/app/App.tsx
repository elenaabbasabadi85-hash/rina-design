import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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

function HostPage() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(() => typeof location !== 'undefined' && location.hash === HASH);

  useEffect(() => {
    const onHash = () => setOpen(location.hash === HASH);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const enter = () => {
    if (location.hash !== HASH) history.pushState(null, '', HASH);
    setOpen(true);
  };
  const exit = () => {
    if (location.hash === HASH) history.pushState(null, '', location.pathname + location.search);
    setOpen(false);
  };

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-plaque text-white">
      <HeroLines />

      <header className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-10 sm:py-6">
        <div className="flex items-baseline gap-3">
          <span className="font-en text-lg font-bold tracking-[0.35em]">RINA DESIGN</span>
          <span className="hidden text-sm text-white/60 sm:inline">{t('brand.tagline')}</span>
        </div>
        <LangToggle />
      </header>

      <main className="relative z-10 flex flex-1 flex-col justify-center px-4 pb-32 sm:px-10">
        <p className="mb-4 text-sm tracking-widest text-accent">{t('brand.name')}</p>
        <h1 className="max-w-3xl text-4xl leading-tight font-bold sm:text-6xl">{t('host.heroTitle')}</h1>
        <p className="mt-6 max-w-xl text-base leading-8 text-white/75 sm:text-lg">{t('host.heroText')}</p>
      </main>

      <button
        type="button"
        onClick={enter}
        className="cta-breathe fixed bottom-6 z-20 min-h-12 rounded-full bg-accent px-6 py-3 font-bold text-plaque shadow-[0_0_32px_-4px_var(--rd-accent)] ltr:right-6 rtl:left-6"
      >
        {t('host.cta')}
      </button>

      {open && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-page" aria-busy="true" />}>
          <Experience onExit={exit} />
        </Suspense>
      )}
    </div>
  );
}
