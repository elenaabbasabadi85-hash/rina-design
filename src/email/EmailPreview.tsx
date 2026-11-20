import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { ManagerEmail } from './managerEmail';

/**
 * "Manager email preview" (RINA-PLAN-v3 §2, phase 3): shown right after a request is saved.
 * The email is the same HTML the real version will send; here it is only displayed,
 * inside a sandboxed iframe (no scripts, no forms, no navigation, styles isolated).
 * Reused by the demo admin panel in phase 5.
 *
 * Feedback 1 (Azar 1405): on phones the email could not be scrolled — the 3D space sets
 * `touch-action: none`, and Chrome applies that to iframes inside it too, so a swipe did
 * nothing and only «ادامه» (back to the done screen) responded. Now the preview is portalled
 * to <body> (outside the 3D space), the iframe is as tall as the whole email, and the page
 * itself scrolls natively on every device; «ادامه» stays pinned at the top.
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
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => button.current?.focus(), []);

  // size the frame to the email (same-origin sandbox without scripts, so the parent can measure it)
  const fit = () => {
    const doc = frame.current?.contentDocument;
    if (!doc?.documentElement) return;
    const h = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0);
    if (h > 0) setHeight(h);
    // web fonts can change the height once they arrive
    void doc.fonts?.ready.then(() => {
      const h2 = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0);
      if (h2 > 0) setHeight(h2);
    });
  };
  useEffect(() => {
    const onResize = () => fit();
    window.addEventListener('resize', onResize);
    // the srcdoc can finish loading before onLoad is attached: also watch the email's body itself
    let ro: ResizeObserver | null = null;
    const attach = () => {
      const body = frame.current?.contentDocument?.body;
      // (not the frame's initial empty document: wait for the email's own content)
      if (!body || !body.childElementCount || ro || typeof ResizeObserver === 'undefined') return !!ro;
      ro = new ResizeObserver(() => fit());
      ro.observe(body);
      fit();
      return true;
    };
    const id = window.setInterval(() => attach() && window.clearInterval(id), 100);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [email.html]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-preview-title"
      data-testid="email-preview"
      className="fixed inset-0 z-[200] overflow-y-auto overscroll-contain bg-[rgba(16,12,9,0.94)] text-white"
      style={{ touchAction: 'pan-y' }}
      onKeyDown={(e) => e.key === 'Escape' && onContinue()}
    >
      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-3 p-3 sm:p-6">
        <div className="sticky top-0 z-10 -mx-3 flex flex-wrap items-center justify-between gap-3 bg-[rgba(16,12,9,0.96)] px-3 py-2 sm:-mx-6 sm:px-6">
          <div>
            <p className="mb-1 inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-plaque">{t('email.preview.demoLabel')}</p>
            <h2 id="email-preview-title" className="text-lg font-bold">
              {t('email.preview.title')}
            </h2>
          </div>
          <button ref={button} type="button" data-testid="email-preview-continue" onClick={onContinue} className="min-h-11 rounded-full bg-accent px-6 text-sm font-bold text-plaque hover:bg-accent-soft">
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
        <iframe
          ref={frame}
          title={t('email.preview.frameTitle')}
          // no allow-scripts: nothing in the email can run; same origin only so its height can be read
          sandbox="allow-same-origin"
          srcDoc={email.html}
          onLoad={fit}
          scrolling="no"
          className="w-full shrink-0 rounded-xl border-0 bg-[#F3EEE6]"
          style={{ height: height ?? '75vh' }}
        />
      </div>
    </div>,
    document.body,
  );
}
