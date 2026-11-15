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
      className={`glass inline-flex gap-1 rounded-full p-1 ${className}`}
    >
      {options.map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => setLang(lang)}
          aria-pressed={current === lang}
          className={`cap-item min-h-10 min-w-11 rounded-full px-3 font-en text-[13px] font-medium tracking-wider ${current === lang ? 'is-on' : ''}`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
