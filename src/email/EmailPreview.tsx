import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { ManagerEmail } from './managerEmail';

/**
 * "Manager email preview" (RINA-PLAN-v3 §2, phase 3): shown right after a request is saved.
 * The email is the same HTML the real version will send; here it is only displayed,
 * inside a fully sandboxed iframe (no scripts, no navigation, styles isolated).
 * Reused by the demo admin panel in phase 5.
 */
export function EmailPreview({
  email,
  persisted,
  onContinue,
  continueLabel,
}: {
  email: ManagerEmail;
  persisted: boolean;
  onContinue: () => void;
  /** default «ادامه»; the admin panel says «بستن» */
  continueLabel?: string;
}) {
  const { t } = useTranslation();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-preview-title"
      className="fixed inset-0 z-30 flex flex-col bg-[rgba(16,12,9,0.92)] p-3 text-white sm:p-6"
      onKeyDown={(e) => e.key === 'Escape' && onContinue()}
    >
      <div className="mx-auto flex w-full max-w-[680px] flex-1 flex-col gap-3 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="mb-1 inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-plaque">{t('email.preview.demoLabel')}</p>
            <h2 id="email-preview-title" className="text-lg font-bold">
              {t('email.preview.title')}
            </h2>
          </div>
          <button ref={button} type="button" onClick={onContinue} className="min-h-11 rounded-full bg-accent px-6 text-sm font-bold text-plaque hover:bg-accent-soft">
            {continueLabel ?? t('email.preview.continue')}
          </button>
        </div>
        <p className="text-sm leading-7 text-white/80">{t('email.preview.intro')}</p>
        {!persisted && <p className="text-xs text-[#ffd7a8]">{t('email.preview.notPersisted')}</p>}
        <dl className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[13px] leading-7">
          <div>
            <dt className="inline text-white/60">{t('email.preview.to')}: </dt>
            <dd className="inline">{t('email.preview.toValue')}</dd>
          </div>
          <div>
            <dt className="inline text-white/60">{t('email.preview.subject')}: </dt>
            <dd className="inline font-bold">{email.subject}</dd>
          </div>
        </dl>
        <iframe title={t('email.preview.frameTitle')} sandbox="" srcDoc={email.html} className="min-h-0 w-full flex-1 rounded-xl border-0 bg-[#F3EEE6]" />
      </div>
    </div>
  );
}
