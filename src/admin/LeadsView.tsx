import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRateTable } from '../config/rateStore';
import { EmailPreview } from '../email/EmailPreview';
import { buildManagerEmail } from '../email/managerEmail';
import { estimate, estimateInputFromAnswers, type EstimateResult } from '../estimate/engine';
import i18n from '../i18n';
import type { StoredLead } from '../lead/leadStore';
import { workTypeOf } from '../config/questions';
import { groupByContact } from './group';
import { summarizeEstimate, summarizeLead, type LeadSummary } from '../lead/leadSummary';
import { btnGhost, btnPrimary, card, sectionTitle } from './ui';

const tFa = () => i18n.getFixedT('fa');

/** List (newest first) + the selected request with its full brief. */
export function LeadsView({ leads, selected, onSelect }: { leads: StoredLead[]; selected: string | null; onSelect: (id: string | null) => void }) {
  const { t } = useTranslation();
  const summaries = useMemo(() => leads.map((l) => ({ lead: l, sum: summarizeLead(l, tFa()) })), [leads]);
  const current = summaries.find((s) => s.lead.id === selected) ?? null;

  if (!leads.length) {
    return (
      <div className="flex flex-1 items-center justify-center pb-16">
        <div className={`${card} w-full max-w-[560px] p-8 text-center`}>
          <p className="mb-2 text-lg font-bold">{t('admin.leads.empty')}</p>
          <p className="mb-5 text-sm leading-7 text-ink-muted">{t('admin.leads.emptyHint')}</p>
          <a href="/#space" className={btnPrimary}>
            {t('admin.leads.openSite')}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(300px,380px)_1fr] lg:items-start">
      <section aria-label={t('admin.nav.leads')} className={current ? 'hidden lg:block' : ''}>
        <p className="mb-2 text-xs text-ink-muted">
          {t('admin.leads.count', { n: new Intl.NumberFormat('fa-IR').format(leads.length) })} · {t('admin.leads.newest')}
        </p>
        <ul className="flex flex-col gap-2">
          {groupByContact(leads).map((g) => (
            <li key={g.key} className={g.leads.length > 1 ? 'rounded-2xl border border-white/15 p-2' : ''} data-testid={g.leads.length > 1 ? 'lead-group' : undefined}>
              {g.leads.length > 1 && (
                <p className="mb-2 px-2 text-xs text-ink-muted">
                  <strong className="text-ivory">{g.leads[0]!.contact.name}</strong> · {t('admin.leads.group', { n: new Intl.NumberFormat('fa-IR').format(g.leads.length) })}
                </p>
              )}
              <ul className="flex flex-col gap-2">
                {summaries.filter(({ lead }) => g.leads.includes(lead)).map(({ lead, sum }) => {
                  const on = lead.id === selected;
                  return (
                    <li key={lead.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(lead.id)}
                        aria-current={on ? 'true' : undefined}
                        className={`${card} w-full p-4 text-start transition-colors hover:border-accent/70 ${on ? 'border-accent! bg-[rgba(70,55,40,0.8)]!' : ''}`}
                      >
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-bold">{sum.contact.name}</span>
                          <span className="shrink-0 text-xs text-ink-muted">{sum.when}</span>
                        </span>
                        <span className="mt-1 block text-[13px] text-ivory/80">
                          {sum.work || '—'}
                          {sum.brief ? ` · ${sum.brief.persona}` : ` · ${t('admin.leads.noBrief')}`}
                        </span>
                        <span className="mt-1 block text-[13px] font-bold text-accent">{sum.estimate?.range ?? t('admin.leads.noEstimate')}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      {current ? (
        <LeadDetail key={current.lead.id} lead={current.lead} sum={current.sum} onBack={() => onSelect(null)} />
      ) : (
        <div className={`${card} hidden items-center justify-center p-10 text-center text-ink-muted lg:flex lg:self-stretch`}>{t('admin.leads.select')}</div>
      )}
    </div>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[minmax(96px,34%)_1fr] gap-x-3 gap-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-muted">{k}</dt>
          <dd className="leading-6">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The estimate re-run on this browser's current rates (shows that the number only comes from the office's table). */
function useEstimateNow(lead: StoredLead): EstimateResult | null {
  const table = useRateTable();
  return useMemo(() => {
    const tier = lead.estimate?.status === 'ok' ? lead.estimate.tier : lead.tier;
    if (!tier) return null;
    const input = estimateInputFromAnswers(lead.answers, tier);
    return input ? estimate(input, table) : null;
  }, [lead, table]);
}

function LeadDetail({ lead, sum, onBack }: { lead: StoredLead; sum: LeadSummary; onBack: () => void }) {
  const { t } = useTranslation();
  const [emailOpen, setEmailOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const email = useMemo(() => buildManagerEmail(lead, tFa()), [lead]);

  const now = useEstimateNow(lead);
  const saw = lead.estimate?.status === 'ok' ? lead.estimate : null;
  const nowOk = now?.status === 'ok' ? now : null;
  const changed = !!saw && !!nowOk && (saw.cost.min !== nowOk.cost.min || saw.cost.max !== nowOk.cost.max);
  const nowSum = summarizeEstimate(now, tFa(), workTypeOf(lead.answers));

  const c = sum.contact;
  const b = sum.brief;
  const est = sum.estimate;

  return (
    <article className="flex flex-col gap-4" aria-labelledby="lead-heading">
      <div className={`${card} p-5`}>
        <button type="button" onClick={onBack} className="mb-3 text-sm text-ink-muted hover:text-accent lg:hidden">
          → {t('admin.leads.back')}
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="lead-heading" ref={heading} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
              {c.name}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              {t('admin.leads.savedAt')}: {sum.when} · {t('admin.leads.id')}:{' '}
              <span dir="ltr" className="font-en">
                {lead.id.slice(0, 8)}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEmailOpen(true)} className={btnPrimary}>
              ✉ {t('admin.leads.openEmail')}
            </button>
            <a href={`tel:${c.mobile}`} className={btnGhost}>
              {t('email.call')} <span dir="ltr">{c.mobileFa}</span>
            </a>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={`${card} p-5`}>
          <h3 className={sectionTitle}>{t('email.contact')}</h3>
          <Rows
            rows={
              [
                [t('email.fields.mobile'), c.mobileFa],
                [t('email.fields.email'), c.email ?? ''],
                [t('experience.form.bestTime'), c.bestTime],
                [t('email.fields.notes'), c.notes ?? ''],
                [t('email.fields.earlyName'), c.early?.name ?? ''],
                [t('email.fields.earlyPhone'), c.early?.phoneFa ?? ''],
              ].filter(([, v]) => v) as [string, string][]
            }
          />
        </section>
        <section className={`${card} p-5`}>
          <h3 className={sectionTitle}>{t('email.project')}</h3>
          <Rows rows={sum.project} />
        </section>
      </div>

      <section className={`${card} p-5`}>
        <h3 className={sectionTitle}>{t('brief.title')}</h3>
        {b ? (
          <>
            <p className="text-xs text-ink-muted">{t('brief.direction')}</p>
            <p className="text-2xl font-bold">{b.persona}</p>
            <p className="text-sm text-ink-muted">{b.subtitle}</p>
            <p className="mt-1 font-bold text-accent">
              {b.match}
              {b.alsoClose && <span className="ms-2 text-[13px] font-normal text-ink-muted">· {b.alsoClose}</span>}
            </p>
            <h4 className="mt-5 mb-2 text-sm font-bold">{t('brief.program')}</h4>
            <ul className="divide-y divide-white/10 rounded-xl border border-white/10">
              {b.lines.map((l) => (
                <li key={l.need} className="px-4 py-2.5">
                  <p className="text-sm font-bold">{l.need}</p>
                  <p className="mt-0.5 text-[13px] text-ink-muted">← {l.suggestion}</p>
                </li>
              ))}
            </ul>
            {b.flags.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <strong>{t('email.flags')}:</strong>
                {b.flags.map((f) => (
                  <span key={f} className="rounded-full border border-accent/70 px-3 py-0.5 text-[13px] text-accent">
                    {f}
                  </span>
                ))}
              </div>
            )}
            <h4 className="mt-5 mb-2 text-sm font-bold">{t('brief.materialsPalette')}</h4>
            <p className="text-sm">{b.materials.join(' • ')}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {b.palette.colors.map((col) => (
                <span key={col} className="size-6 rounded-full border border-white/25" style={{ background: col }} />
              ))}
              <span className="ms-2 text-[13px] text-ink-muted">
                {b.palette.name}
                {b.palette.suggested && ` (${t('brief.paletteSuggested')})`}
              </span>
            </div>
          </>
        ) : (
          <p className="text-sm text-ink-muted">{t('email.noBrief')}</p>
        )}
        {sum.freeText && (
          <blockquote className="mt-5 border-s-[3px] border-accent bg-white/5 px-4 py-3 text-sm leading-7">
            <p className="mb-1 text-xs text-ink-muted">{t('email.clientText')}</p>
            {sum.freeText}
          </blockquote>
        )}
        {sum.insights && sum.insights.items.length > 0 && (
          <div className="mt-4" data-testid="lead-insights">
            <p className="mb-2 text-sm font-bold">
              {t('insights.office')} <span className="text-xs font-normal text-ink-muted">· {t(`insights.source.${sum.insights.source}`)}</span>
            </p>
            <ul className="flex flex-wrap gap-2">
              {sum.insights.items.map((i) => (
                <li
                  key={i.id}
                  title={i.removed ? t('insights.removedByClient') : undefined}
                  className={`rounded-full border px-3 py-1 text-[13px] ${i.removed ? 'border-white/15 text-ink-muted line-through' : 'border-accent/60 text-ivory'}`}
                >
                  {i.text}
                  {i.removed && <span className="sr-only"> ({t('insights.removedByClient')})</span>}
                </li>
              ))}
            </ul>
            {sum.insights.items.some((i) => i.removed) && <p className="mt-2 text-xs text-ink-muted">{t('admin.leads.struck')}</p>}
          </div>
        )}
      </section>

      <section className={`${card} p-5`}>
        <h3 className={sectionTitle}>{t('estimate.title')}</h3>
        {est ? (
          <>
            <p className="text-xs text-ink-muted">{t('admin.leads.estimateSaw')}</p>
            <p className="mb-1 text-2xl font-bold text-accent">{est.range}</p>
            {est.includes && <p className="mb-1 text-[13px]">{est.includes}</p>}
            {est.minimum && <p className="mb-1 text-[13px] text-ink-muted">{est.minimum}</p>}
            <div className="mb-3" />
            <Rows
              rows={[
                [t('email.fields.tier'), est.tier],
                [t('email.fields.quantity'), est.quantity],
                [t('email.fields.zone'), est.coefficient],
                [t('email.fields.time'), est.time],
              ]}
            />
            {est.isSample && <p className="mt-3 text-[13px] font-bold text-[#f1cd8e]">{t('estimate.sample')}</p>}
          </>
        ) : (
          <p className="text-sm">{t('estimate.unavailable')}</p>
        )}
        {saw && (
          <p data-testid="estimate-now" className={`mt-4 rounded-xl px-4 py-3 text-sm ${changed ? 'border border-accent/60 bg-accent/10' : 'bg-white/5 text-ink-muted'}`}>
            {changed && nowSum ? (
              <>
                {t('admin.leads.estimateNow')}: <strong className="text-accent">{nowSum.range}</strong>
              </>
            ) : nowOk ? (
              t('admin.leads.estimateSame')
            ) : (
              t('admin.leads.estimateNowUnavailable')
            )}
          </p>
        )}
      </section>

      {emailOpen && <EmailPreview email={email} persisted onContinue={() => setEmailOpen(false)} continueLabel={t('experience.form.close')} />}
    </article>
  );
}
