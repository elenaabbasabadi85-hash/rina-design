import type { PersonaId, QualityTier } from '../config/personas';
import { PERSONAS } from '../config/personas';
import type { Answers, Branch, LocationValue, PointsValue, WorkType } from '../config/questions';
import { branchOf, workTypeOf } from '../config/questions';
import { QUALITY_PRIORITY_THRESHOLD } from '../config/scoring';

/**
 * Estimate = quantity × [min rate, max rate] × zone coefficient (RINA-PLAN-v3 §4).
 * quantity = useful area (m²), land area (m², full building) or number of floors (facade).
 * The client is never asked for a budget. Rates come only from the office's table:
 * if a rate is missing the result is "unavailable" — this engine never guesses a number.
 */

export type ZoneGroup = 'tehran_1_3' | 'tehran_4_8' | 'tehran_9_15' | 'tehran_16_22' | 'province';
export type Unit = 'm2' | 'floor';

export interface RateRow {
  workType: WorkType;
  tier: QualityTier;
  unit: Unit;
  /** Toman per unit */
  min: number;
  max: number;
  isSample: boolean;
}

export interface DurationBand {
  workType: WorkType;
  /** Inclusive lower bound of quantity */
  from: number;
  /** Exclusive upper bound; null = no upper bound */
  to: number | null;
  minWeeks: number;
  maxWeeks: number;
  isSample: boolean;
}

export interface RateTable {
  rates: readonly RateRow[];
  zones: Readonly<Record<ZoneGroup, number>>;
  durations: readonly DurationBand[];
}

export interface EstimateInput {
  workType: WorkType;
  quantity: number;
  zone: ZoneGroup;
  tier: QualityTier;
}

export type EstimateResult =
  | {
      status: 'ok';
      tier: QualityTier;
      unit: Unit;
      quantity: number;
      coefficient: number;
      /** Toman, rounded to the nearest 1,000,000 */
      cost: { min: number; max: number };
      /** null when the office has no duration band for this case */
      weeks: { min: number; max: number } | null;
      /** True if the rate or the duration band used is a sample → show the "demo rates" label */
      isSample: boolean;
      /** True if the studio minimum ({@link MIN_FEE} × floors) raised either end of the range */
      minimumApplied: boolean;
    }
  | { status: 'unavailable'; reason: 'no_rate' | 'invalid_quantity' | 'no_zone' };

export const ROUND_TO = 1_000_000;
const roundTo = (v: number) => Math.round(v / ROUND_TO) * ROUND_TO;

/**
 * Studio minimum (Elena, 23 Aban 1405): no estimate is ever below 50 million toman, for every work
 * type; for jobs counted in floors (facade) the minimum is 50M × floors. Applied in the engine, after
 * the zone coefficient and to both ends of the range, so it also holds after rate edits in /admin.
 */
export const MIN_FEE = 50_000_000;

export function minimumFor(unit: Unit, quantity: number): number {
  return MIN_FEE * (unit === 'floor' ? quantity : 1);
}

export function zoneOf(location: LocationValue | undefined): ZoneGroup | undefined {
  if (!location) return undefined;
  if (location.kind === 'province') return 'province';
  const d = location.district;
  if (d >= 1 && d <= 3) return 'tehran_1_3';
  if (d >= 4 && d <= 8) return 'tehran_4_8';
  if (d >= 9 && d <= 15) return 'tehran_9_15';
  if (d >= 16 && d <= 22) return 'tehran_16_22';
  return undefined;
}

export function estimate(input: EstimateInput, table: RateTable): EstimateResult {
  const { workType, quantity, zone, tier } = input;
  if (!Number.isFinite(quantity) || quantity <= 0) return { status: 'unavailable', reason: 'invalid_quantity' };
  const rate = table.rates.find((r) => r.workType === workType && r.tier === tier);
  if (!rate || !(rate.min > 0) || !(rate.max >= rate.min)) return { status: 'unavailable', reason: 'no_rate' };
  const coefficient = table.zones[zone];
  if (!(coefficient > 0)) return { status: 'unavailable', reason: 'no_zone' };

  const band = table.durations.find(
    (b) => b.workType === workType && quantity >= b.from && (b.to === null || quantity < b.to),
  );

  const floor = minimumFor(rate.unit, quantity);
  const rawMin = roundTo(quantity * rate.min * coefficient);
  const rawMax = roundTo(quantity * rate.max * coefficient);

  return {
    status: 'ok',
    tier,
    unit: rate.unit,
    quantity,
    coefficient,
    cost: { min: Math.max(rawMin, floor), max: Math.max(rawMax, floor) },
    weeks: band ? { min: band.minWeeks, max: band.maxWeeks } : null,
    isSample: rate.isSample || (band?.isSample ?? false),
    minimumApplied: rawMin < floor,
  };
}

/** Builds the engine input from questionnaire answers; undefined if something needed is missing. */
export function estimateInputFromAnswers(a: Answers, tier: QualityTier): EstimateInput | undefined {
  const workType = workTypeOf(a);
  if (!workType) return undefined;
  const raw = workType === 'full_building' ? a.A4L : branchOf(a) === 'facade' ? a.A4F : a.A4;
  const zone = zoneOf(a.A5 as LocationValue | undefined);
  if (typeof raw !== 'number' || !zone) return undefined;
  return { workType, quantity: raw, zone, tier };
}

/**
 * Suggested quality tier (the client can switch). Precedence:
 *   facade "execution cost" is the top priority and high → economy
 *   "aesthetics" high and ≥ "durability"                  → luxury
 *   "durability" high                                     → standard
 *   otherwise the persona's hint (neoclassical → luxury, others → standard)
 */
export function suggestQualityTier(persona: PersonaId, priorities: PointsValue | undefined, branch: Branch | undefined): QualityTier {
  const p = (k: string) => priorities?.[k] ?? 0;
  const T = QUALITY_PRIORITY_THRESHOLD;
  if (branch === 'facade') {
    const cost = p('cost');
    if (cost >= T && cost > Math.max(p('durability'), p('aesthetics'), p('maintenance'))) return 'economy';
  }
  if (p('aesthetics') >= T && p('aesthetics') >= p('durability')) return 'luxury';
  if (p('durability') >= T) return 'standard';
  return PERSONAS[persona].qualityHint;
}

/** USD for the English UI (rate = toman per dollar, set by the office). */
export function tomanToUsd(toman: number, tomanPerUsd: number): number | undefined {
  return tomanPerUsd > 0 ? Math.round(toman / tomanPerUsd) : undefined;
}
