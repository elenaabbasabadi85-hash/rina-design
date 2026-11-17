import type { DurationBand, RateKey, RateRow, RateTable } from '../estimate/engine';

/**
 * SAMPLE rates (Elena, 22 Aban 1405) — the office's worksheet (rina-design-rates-worksheet.md) is
 * still empty. Every row is is_sample=true, so the UI shows «نسخه نمایشی: نرخ‌ها نمونه‌اند».
 * No database in this period (RINA-PLAN-v3 §2): this file is the rate table; the demo admin panel
 * edits it per browser (rateStore.ts).
 *
 * Design work (interior_design, facade_design, full_building) is the office's DESIGN FEE;
 * renovation (interior_renovation, facade_renovation) is the EXECUTION cost. A full building also
 * adds `construction` (building cost per m² of total built area) to its design fee.
 *
 * Aban 1405 update (Elena, Tehran market, autumn 1405): construction 50–60 / 60–80 / 80–100 per m²;
 * interior renovation 8–10 / 10–14 / 14–20 per m²; facade renovation doubled. Design fees unchanged.
 */

const M = 1_000_000; // toman
const tiers = (
  workType: RateKey,
  unit: RateRow['unit'],
  [eco, std, lux]: [[number, number], [number, number], [number, number]],
): RateRow[] => [
  { workType, unit, tier: 'economy', min: eco[0] * M, max: eco[1] * M, isSample: true },
  { workType, unit, tier: 'standard', min: std[0] * M, max: std[1] * M, isSample: true },
  { workType, unit, tier: 'luxury', min: lux[0] * M, max: lux[1] * M, isSample: true },
];

const bands = (workType: DurationBand['workType'], rows: [number, number | null, number, number][]): DurationBand[] =>
  rows.map(([from, to, minWeeks, maxWeeks]) => ({ workType, from, to, minWeeks, maxWeeks, isSample: true }));

export const SAMPLE_RATE_TABLE: RateTable = {
  // million toman: per m² (interior, full building) or per floor (facade)
  rates: [
    ...tiers('interior_design', 'm2', [[0.5, 0.8], [1, 1.8], [2.5, 4.5]]),
    ...tiers('interior_renovation', 'm2', [[8, 10], [10, 14], [14, 20]]),
    ...tiers('facade_design', 'floor', [[25, 40], [50, 80], [100, 180]]),
    ...tiers('facade_renovation', 'floor', [[600, 900], [1000, 1600], [1800, 3000]]),
    ...tiers('full_building', 'm2', [[0.3, 0.5], [0.6, 1], [1.5, 3]]), // design fee
    ...tiers('construction', 'm2', [[50, 60], [60, 80], [80, 100]]), // full building: the building itself
  ],
  zones: {
    tehran_1_3: 1.3,
    tehran_4_8: 1.15,
    tehran_9_15: 1.0,
    tehran_16_22: 1.0,
    province: 0.85,
  },
  // All week numbers are SAMPLES (is_sample=true). Design work = design time; renovation = execution
  // time, so it is longer than designing the same space. full_building bands are design time;
  // `construction` bands are the building time that follows it (Elena, Aban 1405: show both together),
  // by total built area: 12–18 / 18–24 / 24–36 months. Permit time (پروانه) is not included.
  durations: [
    ...bands('interior_design', [[0, 80, 3, 5], [80, 150, 6, 10], [150, 300, 10, 16], [300, null, 16, 24]]),
    ...bands('interior_renovation', [[0, 80, 8, 12], [80, 150, 12, 18], [150, 300, 16, 26], [300, null, 24, 36]]),
    ...bands('facade_design', [[1, 3, 4, 7], [3, 6, 7, 11], [6, null, 10, 16]]),
    ...bands('facade_renovation', [[1, 3, 8, 12], [3, 6, 12, 18], [6, null, 16, 26]]),
    ...bands('full_building', [[0, 300, 8, 14], [300, 800, 12, 20], [800, null, 16, 28]]),
    ...bands('construction', [[0, 300, 52, 78], [300, 800, 78, 104], [800, null, 104, 156]]),
  ],
};
