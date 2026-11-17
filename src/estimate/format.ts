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
