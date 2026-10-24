import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HeroLines } from './HeroLines';
import { LangToggle } from './LangToggle';

export function App() {
  const { t } = useTranslation();
  const [notice, setNotice] = useState(false);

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
        onClick={() => setNotice(true)}
        className="cta-breathe fixed bottom-6 z-20 min-h-12 rounded-full bg-accent px-6 py-3 font-bold text-plaque shadow-[0_0_32px_-4px_var(--rd-accent)] ltr:right-6 rtl:left-6"
      >
        {t('host.cta')}
      </button>

      <div aria-live="polite" className="sr-only">
        {notice ? t('host.comingSoon') : ''}
      </div>
      {notice && (
        <div className="fixed bottom-24 z-20 rounded-2xl border border-white/15 bg-black/50 px-5 py-3 text-sm backdrop-blur ltr:right-6 rtl:left-6">
          {t('host.comingSoon')}
        </div>
      )}
    </div>
  );
}
