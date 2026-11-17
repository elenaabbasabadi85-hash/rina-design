import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { QualityTier } from '../config/personas';
import type { WorkType } from '../config/questions';
import { RATE_LIMITS, rateStore, useRateTable, validZone, ZONE_LIMITS } from '../config/rateStore';
import { SAMPLE_RATE_TABLE } from '../config/rates';
import { estimate, MIN_PER_FLOOR, MIN_TOTAL, type RateKey, type RateTable, type ZoneGroup } from '../estimate/engine';
import { amount, totalRange } from '../estimate/format';
import { formatNumber } from '../i18n/format';
import { parseLocalizedNumber } from '../lib/digits';
import { btnGhost, btnPrimary, card, input } from './ui';

/**
 * Rate and zone editor (RINA-PLAN-v3 phase 5): this browser only. Rates are edited in
 * million Toman per unit (3.5 = 3,500,000 per m²); estimates in the 3D space use them at once.
 */

const WORKS: WorkType[] = ['interior_design', 'interior_renovation', 'facade_design', 'facade_renovation', 'full_building'];
/** Editor cards: every work type, plus the construction cost a full building adds to its design fee */
const ROWS: RateKey[] = [...WORKS, 'construction'];
const rowTitle = (k: RateKey, t: (key: string) => string) => (k === 'construction' ? t('admin.rates.construction') : t(`questions.A1.options.${k}`));
const TIERS: QualityTier[] = ['economy', 'standard', 'luxury'];
const ZONES = Object.keys(SAMPLE_RATE_TABLE.zones) as ZoneGroup[];
/** The example table under the editor: a typical case per work type, standard tier, Tehran 9–15 */
const EXAMPLE_QTY: Record<WorkType, number> = { interior_design: 120, interior_renovation: 120, facade_design: 4, facade_renovation: 4, full_building: 400 };

const key = (w: RateKey, tier: QualityTier) => `${w}/${tier}`;
const fa = (v: number) => formatNumber(v, 'fa');
const millions = (toman: number) => fa(toman / 1e6);

type Draft = { rates: Record<string, { min: string; max: string }>; zones: Record<ZoneGroup, string> };

function toDraft(table: RateTable): Draft {
  const rates: Draft['rates'] = {};
  for (const r of table.rates) rates[key(r.workType, r.tier)] = { min: millions(r.min), max: millions(r.max) };
  const zones = {} as Draft['zones'];
  for (const z of ZONES) zones[z] = fa(table.zones[z]);
  return { rates, zones };
}

type Errors = Record<string, string>;

/** Draft → table (+ errors keyed by field id). */
function fromDraft(d: Draft): { table: RateTable; errors: Errors } {
  const errors: Errors = {};
  const rates = SAMPLE_RATE_TABLE.rates.map((row) => {
    const k = key(row.workType, row.tier);
    const min = parseLocalizedNumber(d.rates[k]!.min);
    const max = parseLocalizedNumber(d.rates[k]!.max);
    if (min === null) errors[`${k}/min`] = 'number';
    if (max === null) errors[`${k}/max`] = 'number';
    const minT = Math.round((min ?? 0) * 1e6);
    const maxT = Math.round((max ?? 0) * 1e6);
    if (min !== null && (minT < RATE_LIMITS.min || minT > RATE_LIMITS.max)) errors[`${k}/min`] = 'range';
    if (max !== null && (maxT < RATE_LIMITS.min || maxT > RATE_LIMITS.max)) errors[`${k}/max`] = 'range';
    if (min !== null && max !== null && !errors[`${k}/min`] && !errors[`${k}/max`] && minT > maxT) errors[`${k}/max`] = 'order';
    return { ...row, min: minT, max: maxT };
  });
  const zones = { ...SAMPLE_RATE_TABLE.zones };
  for (const z of ZONES) {
    const v = parseLocalizedNumber(d.zones[z]);
    if (v === null || !validZone(v)) errors[`zone/${z}`] = 'zone';
    else zones[z] = v;
  }
  return { table: { rates, zones, durations: SAMPLE_RATE_TABLE.durations }, errors };
}

const sameTable = (a: RateTable, b: RateTable) =>
  a.rates.every((r, i) => r.min === b.rates[i]!.min && r.max === b.rates[i]!.max) && ZONES.every((z) => a.zones[z] === b.zones[z]);

/** `notice`: the latest status message (saved, reset, fix the errors…), shown in the save bar for a few seconds. */
export function RatesView({ notice, onToast }: { notice: string; onToast: (msg: string) => void }) {
  const { t } = useTranslation();
  const stored = useRateTable();
  const [draft, setDraft] = useState<Draft>(() => toDraft(stored));
  const { table, errors } = useMemo(() => fromDraft(draft), [draft]);
  const hasErrors = Object.keys(errors).length > 0;
  const dirty = hasErrors || !sameTable(table, stored);
  const editedVsSample = hasErrors ? 0 : table.rates.filter((r, i) => r.min !== SAMPLE_RATE_TABLE.rates[i]!.min || r.max !== SAMPLE_RATE_TABLE.rates[i]!.max).length + ZONES.filter((z) => table.zones[z] !== SAMPLE_RATE_TABLE.zones[z]).length;

  const save = () => {
    if (hasErrors) return onToast(t('admin.rates.fix'));
    const ok = rateStore.save(table);
    setDraft(toDraft(rateStore.table()));
    onToast(t(ok ? 'admin.rates.saved' : 'admin.rates.notSaved'));
  };
  const reset = () => {
    rateStore.reset();
    setDraft(toDraft(SAMPLE_RATE_TABLE));
    onToast(t('admin.rates.resetDone'));
  };

  const field = (id: string, value: string, onChange: (v: string) => void, label: string, sample: string) => {
    const err = errors[id];
    return (
      <div>
        <label htmlFor={`rate-${id}`} className="sr-only">
          {label}
        </label>
        <input
          id={`rate-${id}`}
          inputMode="decimal"
          dir="ltr"
          className={`${input} text-center font-bold tabular-nums ${value !== sample && !err ? 'border-accent/70' : ''}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!err}
          aria-describedby={err ? `rate-${id}-err` : undefined}
        />
        {err && (
          <p id={`rate-${id}-err`} className="mt-1 text-[11px] text-[#f3c3b3]">
            {t(`admin.rates.errors.${err}`)}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className={`${card} p-5`}>
        <h2 className="mb-2 text-lg font-bold">{t('admin.rates.title')}</h2>
        <p className="max-w-[820px] text-sm leading-7 text-ivory/80">{t('admin.rates.intro')}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ROWS.map((w) => {
          const unit = SAMPLE_RATE_TABLE.rates.find((r) => r.workType === w)!.unit;
          return (
            <section key={w} className={`${card} p-4`} aria-labelledby={`work-${w}`}>
              <h3 id={`work-${w}`} className="font-bold">
                {rowTitle(w, t)}
              </h3>
              <p className="mb-3 text-xs text-ink-muted">
                {t(`admin.rates.unit.${unit}`)}
                {w === 'full_building' && ` · ${t('admin.rates.designFee')}`}
                {w === 'construction' && ` · ${t('admin.rates.constructionHint')}`}
              </p>
              <div className="grid grid-cols-[72px_1fr_1fr] items-start gap-x-2 gap-y-2 text-sm">
                <span />
                <span className="text-center text-xs text-ink-muted">{t('admin.rates.min')}</span>
                <span className="text-center text-xs text-ink-muted">{t('admin.rates.max')}</span>
                {TIERS.map((tier) => {
                  const k = key(w, tier);
                  const s = SAMPLE_RATE_TABLE.rates.find((r) => r.workType === w && r.tier === tier)!;
                  const tierLabel = t(`estimate.tiers.${tier}`);
                  const work = rowTitle(w, t);
                  const set = (part: 'min' | 'max') => (v: string) => setDraft((d) => ({ ...d, rates: { ...d.rates, [k]: { ...d.rates[k]!, [part]: v } } }));
                  return (
                    <div key={tier} className="contents">
                      <span className="pt-3 text-[13px]">{tierLabel}</span>
                      {field(`${k}/min`, draft.rates[k]!.min, set('min'), `${work} — ${tierLabel} — ${t('admin.rates.min')}`, millions(s.min))}
                      {field(`${k}/max`, draft.rates[k]!.max, set('max'), `${work} — ${tierLabel} — ${t('admin.rates.max')}`, millions(s.max))}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        <section className={`${card} p-4`} aria-labelledby="zones-title">
          <h3 id="zones-title" className="font-bold">
            {t('admin.rates.zones')}
          </h3>
          <p className="mb-3 text-xs text-ink-muted">{t('admin.rates.zonesHint')}</p>
          <div className="grid grid-cols-[1fr_96px] items-start gap-x-2 gap-y-2 text-sm">
            {ZONES.map((z) => (
              <div key={z} className="contents">
                <span className="pt-3 text-[13px]">{t(`admin.zones.${z}`)}</span>
                {field(`zone/${z}`, draft.zones[z], (v) => setDraft((d) => ({ ...d, zones: { ...d.zones, [z]: v } })), `${t('admin.rates.coefficient')} — ${t(`admin.zones.${z}`)}`, fa(SAMPLE_RATE_TABLE.zones[z]))}
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-ink-muted">
            {fa(ZONE_LIMITS.min)} – {fa(ZONE_LIMITS.max)}
          </p>
        </section>
      </div>

      <section className={`${card} p-5`} aria-labelledby="example-title">
        <h3 id="example-title" className="mb-3 font-bold">
          {t('admin.rates.example')}
        </h3>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-white/10">
            {WORKS.map((w) => {
              const unit = SAMPLE_RATE_TABLE.rates.find((r) => r.workType === w)!.unit;
              const r = hasErrors ? null : estimate({ workType: w, quantity: EXAMPLE_QTY[w], zone: 'tehran_9_15', tier: 'standard' }, table);
              return (
                <tr key={w}>
                  <td className="py-2 pe-3">
                    {t('admin.rates.exampleCase', {
                      work: t(`questions.A1.options.${w}`),
                      qty: `${fa(EXAMPLE_QTY[w])} ${t(`units.${unit}`)}`,
                      tier: t('estimate.tiers.standard'),
                      zone: t('admin.zones.tehran_9_15'),
                    })}
                  </td>
                  <td className="py-2 text-end font-bold whitespace-nowrap text-accent" data-testid={`example-${w}`}>
                    {r?.status === 'ok' ? totalRange(r, t, fa) : '—'}
                    {r?.status === 'ok' && r.minimumApplied && <span className="ms-1 text-ink-muted">*</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 text-[13px] text-ink-muted">{t('admin.rates.minimumRule')}</p>
        <ul className="mt-1 list-inside list-disc text-[13px] text-ink-muted">
          {WORKS.map((w) => {
            const a = amount(MIN_TOTAL[w], fa);
            return (
              <li key={w}>
                {t(`questions.A1.options.${w}`)}: {a.v} {t(`estimate.money.${a.unit}`)} {t('estimate.money.toman')}
                {MIN_PER_FLOOR.has(w) && ` ${t('admin.rates.perFloor')}`}
              </li>
            );
          })}
        </ul>
      </section>

      {/* In the page flow, after the last card, so it never hides a row; it floats at the bottom of the
          window only while there are unsaved changes or a fresh message (the rows under it stay reachable by scrolling). */}
      <div className={`z-30 rounded-2xl border bg-[rgba(30,24,19,0.96)] ${dirty || notice ? 'sticky bottom-3 border-accent/60 shadow-[0_-6px_24px_rgba(0,0,0,0.45)]' : 'border-white/10'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <p className="text-sm text-ink-muted" role="status" data-testid="admin-notice">
            {notice ? <span className="font-bold text-accent-soft">{notice}</span> : dirty ? <span className="font-bold text-[#f1cd8e]">● {t('admin.rates.unsaved')}</span> : editedVsSample > 0 ? t('admin.rates.editedCount', { n: fa(editedVsSample) }) : t('estimate.sample')}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={reset} disabled={!rateStore.overrides() && !dirty} className={btnGhost}>
              {t('admin.rates.reset')}
            </button>
            <button type="button" onClick={save} disabled={!dirty} className={btnPrimary}>
              {t('admin.rates.save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
