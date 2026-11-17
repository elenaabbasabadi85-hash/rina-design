import type { EstimateResult, WorkTypeOrKey } from './engine';
import { MIN_PER_FLOOR } from './engine';

type Ok = Extract<EstimateResult, { status: 'ok' }>;
type Translate = (key: string, options?: Record<string, unknown>) => unknown;
type Num = (v: number) => string;

const MILLION = 1_000_000;
const BILLION = 1_000_000_000;

/**
 * One amount as { value, unit }: 1,000 million and above in billions (one decimal at most),
 * below that in millions. `n` formats the digits (Persian digits in fa).
 */
export function amount(toman: number, n: Num): { v: string; unit: 'million' | 'billion' } {
  if (toman >= BILLION) return { v: n(Math.round((toman / BILLION) * 10) / 10), unit: 'billion' };
  return { v: n(Math.round(toman / MILLION)), unit: 'million' };
}

/**
 * The total as the client reads it: «۱۸ تا ۲۴ میلیارد تومان» / "18–24 billion toman",
 * «۸۰۰ میلیون تا ۱٫۲ میلیارد تومان» when the range crosses a billion, or a single value when the
 * minimum collapsed the range.
 */
export function totalRange(est: Pick<Ok, 'cost'>, t: Translate, n: Num): string {
  const lo = amount(est.cost.min, n);
  const hi = amount(est.cost.max, n);
  const unit = (u: 'million' | 'billion') => String(t(`estimate.money.${u}`));
  if (lo.v === hi.v && lo.unit === hi.unit) return String(t('estimate.money.single', { v: hi.v, unit: unit(hi.unit) }));
  if (lo.unit === hi.unit) return String(t('estimate.money.range', { min: lo.v, max: hi.v, unit: unit(hi.unit) }));
  return String(t('estimate.money.rangeMixed', { min: lo.v, minUnit: unit(lo.unit), max: hi.v, maxUnit: unit(hi.unit) }));
}

/** What the total covers: «شامل طراحی و اجرا» */
export function includesNote(est: Pick<Ok, 'includes'>, t: Translate): string {
  return String(t(`estimate.includes.${est.includes}`));
}

/** The "includes the minimum total" note, or null when the rates alone were above it */
export function minimumNote(est: Ok, t: Translate, n: Num, workType?: WorkTypeOrKey): string | null {
  if (!est.minimumApplied) return null;
  const perFloor = workType !== undefined && workType !== 'construction' && MIN_PER_FLOOR.has(workType);
  const a = amount(perFloor ? est.minimum / est.quantity : est.minimum, n);
  return String(t(perFloor ? 'estimate.minimumFloor' : 'estimate.minimum', { amount: `${a.v} ${String(t(`estimate.money.${a.unit}`))}` }));
}

type Span = { min: number; max: number };
/** Weeks per month, for showing long spans in months */
const WEEKS_PER_MONTH = 52 / 12;
/** A span of a year or more reads in months («۱۲ تا ۱۸ ماه»); shorter ones stay in weeks */
export const MONTHS_FROM_WEEKS = 52;

/** One span of time: «۸ تا ۱۴ هفته» or, from a year on, «۱۲ تا ۱۸ ماه» */
export function span(w: Span, t: Translate, n: Num): string {
  if (w.max < MONTHS_FROM_WEEKS) return String(t('estimate.weeks', { min: n(w.min), max: n(w.max) }));
  const m = (v: number) => n(Math.round(v / WEEKS_PER_MONTH));
  return String(t('estimate.months', { min: m(w.min), max: m(w.max) }));
}

/**
 * The time as the client reads it, or null when the office has no band.
 * Full building: the total, and its parts «طراحی ۸ تا ۱۴ هفته + اجرا ۱۲ تا ۱۸ ماه» (Elena, Aban 1405).
 * Requests saved before then have no `phases`: only the total.
 */
export function timeParts(est: Pick<Ok, 'weeks'> & { phases?: Ok['phases'] }, t: Translate, n: Num): { total: string; parts: string | null } | null {
  if (!est.weeks) return null;
  const parts = est.phases
    ? String(t('estimate.timeParts', { design: span(est.phases.design, t, n), build: span(est.phases.construction, t, n) }))
    : null;
  return { total: span(est.weeks, t, n), parts };
}

/** One line for the email, the admin panel and the CSV: «۱۴ تا ۲۱ ماه (طراحی … + اجرا …)» */
export function timeLine(est: Pick<Ok, 'weeks'> & { phases?: Ok['phases'] }, t: Translate, n: Num): string | null {
  const tp = timeParts(est, t, n);
  if (!tp) return null;
  return tp.parts ? `${tp.total} (${tp.parts})` : tp.total;
}
