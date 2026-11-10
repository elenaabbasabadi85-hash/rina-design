import type { DurationBand, RateRow, RateTable } from '../estimate/engine';

/**
 * SAMPLE rates — the office's worksheet (rina-design-rates-worksheet.md) is still empty.
 * Same numbers as public/demo. Every row is is_sample=true, so the UI shows
 * «نسخه نمایشی: نرخ‌ها نمونه‌اند». No database in this period (RINA-PLAN-v3 §2): this file is the
 * rate table; real rates replace it once the worksheet is filled in (phase 5 adds in-browser editing).
 */

const tiers = (
  workType: RateRow['workType'],
  unit: RateRow['unit'],
  [eco, std, lux]: [[number, number], [number, number], [number, number]],
): RateRow[] => [
  { workType, unit, tier: 'economy', min: eco[0], max: eco[1], isSample: true },
  { workType, unit, tier: 'standard', min: std[0], max: std[1], isSample: true },
  { workType, unit, tier: 'luxury', min: lux[0], max: lux[1], isSample: true },
];

const bands = (workType: DurationBand['workType'], rows: [number, number | null, number, number][]): DurationBand[] =>
  rows.map(([from, to, minWeeks, maxWeeks]) => ({ workType, from, to, minWeeks, maxWeeks, isSample: true }));

export const SAMPLE_RATE_TABLE: RateTable = {
  rates: [
    ...tiers('interior_design', 'm2', [[3_500_000, 5_000_000], [6_000_000, 8_500_000], [11_000_000, 16_000_000]]),
    ...tiers('interior_renovation', 'm2', [[9_000_000, 13_000_000], [15_000_000, 22_000_000], [28_000_000, 42_000_000]]),
    ...tiers('facade_design', 'floor', [[160_000_000, 260_000_000], [320_000_000, 480_000_000], [650_000_000, 950_000_000]]),
    ...tiers('facade_renovation', 'floor', [[160_000_000, 260_000_000], [320_000_000, 480_000_000], [650_000_000, 950_000_000]]),
    ...tiers('full_building', 'm2', [[22_000_000, 28_000_000], [30_000_000, 38_000_000], [45_000_000, 60_000_000]]),
  ],
  zones: {
    tehran_1_3: 1.3,
    tehran_4_8: 1.15,
    tehran_9_15: 1.0,
    tehran_16_22: 1.0,
    province: 0.85,
  },
  // Bands follow the worksheet; all week numbers are SAMPLES (is_sample=true).
  // Interior/facade weeks come from the demo; full-building bands were split from the demo's single 40–70.
  durations: [
    ...bands('interior_design', [[0, 80, 3, 5], [80, 150, 6, 10], [150, 300, 10, 16], [300, null, 16, 24]]),
    ...bands('interior_renovation', [[0, 80, 3, 5], [80, 150, 6, 10], [150, 300, 10, 16], [300, null, 16, 24]]),
    ...bands('facade_design', [[1, 3, 4, 7], [3, 6, 7, 11], [6, null, 10, 16]]),
    ...bands('facade_renovation', [[1, 3, 4, 7], [3, 6, 7, 11], [6, null, 10, 16]]),
    ...bands('full_building', [[0, 300, 30, 50], [300, 800, 40, 70], [800, null, 60, 100]]),
  ],
};
