import type { PersonaId, QualityTier } from '../config/personas';
import { PERSONAS } from '../config/personas';
import type { Answers, Branch, LocationValue, PointsValue, WorkType } from '../config/questions';
import { branchOf, workTypeOf } from '../config/questions';
import { QUALITY_PRIORITY_THRESHOLD } from '../config/scoring';

/**
 * Estimate = quantity × [min rate, max rate] × zone coefficient (RINA-PLAN-v3 §4) — the TOTAL project price.
 * quantity = useful area (m²), total built area (m², full building) or number of floors (facade).
 * Full building = construction (per m² of built area) + the design fee, both × the zone coefficient.
 * The client is never asked for a budget. Rates come only from the office's table:
 * if a rate is missing the result is "unavailable" — this engine never guesses a number.
 */

export type ZoneGroup = 'tehran_1_3' | 'tehran_4_8' | 'tehran_9_15' | 'tehran_16_22' | 'province';
export type Unit = 'm2' | 'floor';

/**
 * A row of the rate table: one per work type, plus `construction` — the building cost per m² that a
 * full-building job adds to its design fee (Elena, Aban 1405).
 */
export type RateKey = WorkType | 'construction';
export type WorkTypeOrKey = RateKey;

/** What a total covers, for the line under it («شامل طراحی و اجرا») */
export type Includes = 'design' | 'execution' | 'design_construction';
export const INCLUDES: Readonly<Record<WorkType, Includes>> = {
  interior_design: 'design',
  facade_design: 'design',
  interior_renovation: 'execution',
  facade_renovation: 'execution',
  full_building: 'design_construction',
};

export interface RateRow {
  workType: RateKey;
  tier: QualityTier;
  unit: Unit;
  /** Toman per unit */
  min: number;
  max: number;
  isSample: boolean;
}

export interface DurationBand {
  /** `construction` = building time of a full-building job, on top of its design time */
  workType: RateKey;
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
      /** Total project price, toman, rounded to the nearest 1,000,000 */
      cost: { min: number; max: number };
      /** Full building only: the two parts of the total (before the minimum) */
      parts: { design: { min: number; max: number }; construction: { min: number; max: number } } | null;
      includes: Includes;
      /**
       * null when the office has no duration band for this case.
       * Full building: design + construction one after the other (when both bands exist).
       */
      weeks: { min: number; max: number } | null;
      /** Full building only: the two parts of the time (null if the construction band is missing) */
      phases: { design: { min: number; max: number }; construction: { min: number; max: number } } | null;
      /** True if the rate or the duration band used is a sample → show the "demo rates" label */
      isSample: boolean;
      /** True if the minimum total of this work type ({@link minimumFor}) raised either end of the range */
      minimumApplied: boolean;
      /** The minimum total that applies to this job (toman) */
      minimum: number;
    }
  | { status: 'unavailable'; reason: 'no_rate' | 'invalid_quantity' | 'no_zone' };

export const ROUND_TO = 1_000_000;
const roundTo = (v: number) => Math.round(v / ROUND_TO) * ROUND_TO;

/**
 * Minimum totals (Elena, Aban 1405). Design-only work: 50 million toman (× floors when counted in
 * floors, i.e. facade design). Renovation (execution), interior or facade: 400 million. Full building
 * (design + construction): 5 billion. Applied in the engine, after the zone coefficient and to both
 * ends of the range, so they also hold after rate edits in /admin.
 */
export const MIN_FEE = 50_000_000;
export const MIN_TOTAL: Readonly<Record<WorkType, number>> = {
  interior_design: MIN_FEE,
  facade_design: MIN_FEE,
  interior_renovation: 400_000_000,
  facade_renovation: 400_000_000,
  full_building: 5_000_000_000,
};
/** Work types whose minimum is per floor */
export const MIN_PER_FLOOR: ReadonlySet<WorkType> = new Set<WorkType>(['facade_design']);

export function minimumFor(workType: WorkType, quantity: number): number {
  return MIN_TOTAL[workType] * (MIN_PER_FLOOR.has(workType) ? quantity : 1);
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

  const bandFor = (key: RateKey) =>
    table.durations.find((b) => b.workType === key && quantity >= b.from && (b.to === null || quantity < b.to));
  const band = bandFor(workType);
  // full building: the building is built after it is designed, so the two times add up
  const buildBand = workType === 'full_building' ? bandFor('construction') : undefined;
  const span = (b: DurationBand) => ({ min: b.minWeeks, max: b.maxWeeks });
  const phases = band && buildBand ? { design: span(band), construction: span(buildBand) } : null;
  const weeks = phases
    ? { min: phases.design.min + phases.construction.min, max: phases.design.max + phases.construction.max }
    : band
      ? span(band)
      : null;

  const part = (row: RateRow) => ({ min: roundTo(quantity * row.min * coefficient), max: roundTo(quantity * row.max * coefficient) });
  const design = part(rate);
  let parts: Extract<EstimateResult, { status: 'ok' }>['parts'] = null;
  let raw = design;
  let sample = rate.isSample;
  if (workType === 'full_building') {
    // the building itself: per m² of total built area, on top of the design fee
    const build = table.rates.find((r) => r.workType === 'construction' && r.tier === tier);
    if (!build || !(build.min > 0) || !(build.max >= build.min) || build.unit !== rate.unit) return { status: 'unavailable', reason: 'no_rate' };
    const construction = part(build);
    parts = { design, construction };
    raw = { min: design.min + construction.min, max: design.max + construction.max };
    sample ||= build.isSample;
  }

  const floor = minimumFor(workType, quantity);
  return {
    status: 'ok',
    tier,
    unit: rate.unit,
    quantity,
    coefficient,
    cost: { min: Math.max(raw.min, floor), max: Math.max(raw.max, floor) },
    parts,
    includes: INCLUDES[workType],
    weeks,
    phases,
    isSample: sample || (band?.isSample ?? false) || (buildBand?.isSample ?? false),
    minimumApplied: raw.min < floor,
    minimum: floor,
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
