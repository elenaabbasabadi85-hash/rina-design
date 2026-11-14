import type { EstimateResult } from './engine';
import { MIN_FEE } from './engine';

type Ok = Extract<EstimateResult, { status: 'ok' }>;
type Translate = (key: string, options?: Record<string, unknown>) => unknown;
type Num = (v: number) => string;

/** "50 – 80 million toman", or a single value when the studio minimum collapsed the range */
export function millionRange(est: Ok, t: Translate, n: Num): string {
  const { min, max } = est.cost;
  return min === max
    ? String(t('experience.estimateCard.millionSingle', { v: n(min / 1e6) }))
    : String(t('experience.estimateCard.millionRange', { min: n(min / 1e6), max: n(max / 1e6) }));
}

/** The "includes the studio minimum" note, or null when the rates alone were above it */
export function minimumNote(est: Ok, t: Translate, n: Num): string | null {
  if (!est.minimumApplied) return null;
  return String(t(est.unit === 'floor' ? 'estimate.minimumFloor' : 'estimate.minimum', { amount: n(MIN_FEE / 1e6) }));
}
