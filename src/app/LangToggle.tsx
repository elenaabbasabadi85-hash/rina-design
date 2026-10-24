import { useTranslation } from 'react-i18next';
import { setLang, type Lang } from '../i18n';

export function LangToggle({ className = '' }: { className?: string }) {
  const { i18n, t } = useTranslation();
  const current = (i18n.language === 'en' ? 'en' : 'fa') as Lang;
  const options: Lang[] = ['fa', 'en'];

  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className={`inline-flex rounded-full border border-white/25 bg-black/30 p-1 backdrop-blur ${className}`}
    >
      {options.map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => setLang(lang)}
          aria-pressed={current === lang}
          className={`min-h-11 min-w-11 rounded-full px-3 text-sm font-medium tracking-wide transition-colors ${
            current === lang ? 'bg-accent text-plaque' : 'text-white/80 hover:text-white'
          }`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
