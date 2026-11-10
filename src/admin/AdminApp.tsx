import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { rateStore, useRateTable } from '../config/rateStore';
import i18n, { applyLangToDocument } from '../i18n';
import { leadStore, LEADS_KEY, type StoredLead } from '../lead/leadStore';
import { csvFileName, leadsToCsv } from './csv';
import { checkDemoPassword, isDemoSession, setDemoSession } from './demoAuth';
import { LeadsView } from './LeadsView';
import { RatesView } from './RatesView';
import { btnDanger, btnDangerSolid, btnGhost, btnPrimary, card, input } from './ui';

/**
 * Demo admin panel at /admin (RINA-PLAN-v3 phase 5, issue #8). Presentation only:
 * reads this browser's LeadStore, edits this browser's rates. Always Persian (the office's language),
 * like the manager email. Class scenario: submit a request as a client → open /admin → see it.
 */
export default function AdminApp() {
  const [authed, setAuthed] = useState(isDemoSession);

  useEffect(() => {
    // Persian for this page only; the visitor's saved site language is left alone
    void i18n.changeLanguage('fa');
    applyLangToDocument('fa');
    document.title = 'پنل مدیر (نمایشی) — رینا دیزاین';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);

  return (
    <div className="min-h-dvh bg-page text-ivory" dir="rtl" lang="fa">
      {authed ? (
        <AdminShell
          onLogout={() => {
            setDemoSession(false);
            setAuthed(false);
          }}
        />
      ) : (
        <Login
          onOk={() => {
            setDemoSession(true);
            setAuthed(true);
          }}
        />
      )}
    </div>
  );
}

function Brand() {
  const { t } = useTranslation();
  return (
    <div className="flex items-baseline gap-3">
      <span className="font-en text-base font-bold tracking-[0.35em] text-ivory" dir="ltr">
        RINA DESIGN
      </span>
      <span className="text-sm text-ink-muted">{t('admin.title')}</span>
    </div>
  );
}

const DemoBadge = () => {
  const { t } = useTranslation();
  return <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-plaque">{t('admin.demoBadge')}</span>;
};

function Login({ onOk }: { onOk: () => void }) {
  const { t } = useTranslation();
  const [pw, setPw] = useState('');
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (checkDemoPassword(pw)) onOk();
    else {
      setWrong(true);
      field.current?.select();
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex flex-col items-start gap-3">
          <Brand />
          <DemoBadge />
        </div>
        <form onSubmit={submit} noValidate className={`${card} p-6`}>
          <h1 className="mb-4 text-xl font-bold">{t('admin.login.title')}</h1>
          <div role="note" className="mb-5 rounded-xl border border-[#e8b86a]/45 bg-[#e8b86a]/10 px-4 py-3">
            <p className="mb-1 text-sm font-bold text-[#f1cd8e]">⚠ {t('admin.login.warningTitle')}</p>
            <p className="text-[13px] leading-6 text-ivory/85">{t('admin.login.warning')}</p>
          </div>
          <label htmlFor="admin-pw" className="mb-1 block text-sm text-ink-muted">
            {t('admin.login.password')}
          </label>
          <input
            id="admin-pw"
            ref={field}
            type="password"
            autoComplete="off"
            dir="ltr"
            className={input}
            value={pw}
            onChange={(e) => {
              setPw(e.target.value);
              setWrong(false);
            }}
            aria-invalid={wrong}
            aria-describedby={wrong ? 'admin-pw-error' : undefined}
          />
          {wrong && (
            <p id="admin-pw-error" role="alert" className="mt-2 text-sm text-[#f3c3b3]">
              {t('admin.login.wrong')}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button type="submit" className={btnPrimary}>
              {t('admin.login.submit')}
            </button>
            <a href="/" className="text-sm text-ink-muted underline-offset-4 hover:text-accent hover:underline">
              {t('admin.login.back')}
            </a>
          </div>
        </form>
      </div>
    </main>
  );
}

type Tab = 'leads' | 'rates';

function AdminShell({ onLogout }: { onLogout: () => void }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('leads');
  const [leads, setLeads] = useState<StoredLead[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [toast, setToast] = useState('');
  useRateTable(); // the clear button also depends on whether rates were edited

  const reload = useCallback(() => void leadStore.list().then(setLeads), []);
  useEffect(() => {
    reload();
    // a request sent from the site in another tab shows up without reloading this page
    const onStorage = (e: StorageEvent) => (e.key === LEADS_KEY || e.key === null) && reload();
    const onVisible = () => document.visibilityState === 'visible' && reload();
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reload]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const exportCsv = () => {
    if (!leads?.length) return;
    const file = csvFileName();
    const blob = new Blob([leadsToCsv(leads, i18n.getFixedT('fa'))], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast(t('admin.exported', { file }));
  };

  const tabBtn = (id: Tab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => {
        setTab(id);
        setToast(''); // a message belongs to the tab it was caused on
      }}
      className={`min-h-11 rounded-full px-4 text-sm transition-colors ${tab === id ? 'bg-ivory/10 font-bold text-accent ring-1 ring-accent/60' : 'text-ivory/80 hover:text-ivory'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1280px] flex-col px-4 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <Brand />
          <DemoBadge />
        </div>
        <div className="flex items-center gap-2">
          <a href="/" className={btnGhost}>
            {t('admin.nav.site')}
          </a>
          <button type="button" onClick={onLogout} className={btnGhost}>
            {t('admin.nav.logout')}
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div role="tablist" aria-label={t('admin.title')} className="flex gap-1">
          {tabBtn('leads', `${t('admin.nav.leads')}${leads ? ` (${new Intl.NumberFormat('fa-IR').format(leads.length)})` : ''}`)}
          {tabBtn('rates', t('admin.nav.rates'))}
        </div>
        {/* Status messages are part of the page (never floating over the top bar or the content).
            On the rates tab the save bar shows them, next to the buttons that caused them. */}
        {tab === 'leads' && (
          <p role="status" data-testid="admin-notice" className="order-last min-h-6 basis-full text-center text-sm font-bold text-accent-soft lg:order-none lg:basis-auto lg:flex-1">
            {toast && `✓ ${toast}`}
          </p>
        )}
        {tab === 'leads' && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportCsv} disabled={!leads?.length} className={btnGhost}>
              ⤓ {t('admin.export')}
            </button>
            <button type="button" onClick={() => setConfirmClear(true)} disabled={!leads?.length && !rateStore.overrides()} className={btnDanger}>
              {t('admin.clear.button')}
            </button>
          </div>
        )}
      </div>

      <main className="flex flex-1 flex-col">
        {tab === 'leads' ? (
          leads && <LeadsView leads={leads} selected={selected} onSelect={setSelected} />
        ) : (
          <RatesView notice={toast} onToast={setToast} />
        )}
      </main>

      {confirmClear && (
        <ClearDialog
          count={leads?.length ?? 0}
          onCancel={() => setConfirmClear(false)}
          onConfirm={async (alsoRates) => {
            await leadStore.clear();
            if (alsoRates) rateStore.reset();
            setSelected(null);
            setConfirmClear(false);
            reload();
            setToast(t('admin.clear.done'));
          }}
        />
      )}
    </div>
  );
}

function ClearDialog({ count, onCancel, onConfirm }: { count: number; onCancel: () => void; onConfirm: (alsoRates: boolean) => void }) {
  const { t } = useTranslation();
  useRateTable(); // re-render if the rates change meanwhile
  const ratesEdited = !!rateStore.overrides();
  const [alsoRates, setAlsoRates] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []); // the safe choice has focus

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="clear-title" aria-describedby="clear-body" className={`${card} w-full max-w-[440px] bg-[rgba(44,35,28,0.97)] p-6`}>
        <h2 id="clear-title" className="mb-2 text-lg font-bold">
          {t('admin.clear.title')}
        </h2>
        <p id="clear-body" className="text-sm leading-7 text-ivory/85">
          {t('admin.clear.body', { n: new Intl.NumberFormat('fa-IR').format(count) })}
        </p>
        {ratesEdited && (
          <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="size-5 accent-[var(--rd-accent)]" checked={alsoRates} onChange={(e) => setAlsoRates(e.target.checked)} />
            {t('admin.clear.alsoRates')}
          </label>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => onConfirm(alsoRates)} className={btnDangerSolid}>
            {t('admin.clear.confirm')}
          </button>
          <button ref={cancel} type="button" onClick={onCancel} className={btnGhost}>
            {t('admin.clear.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
