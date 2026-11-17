import { describe, expect, it } from 'vitest';
import { SAMPLE_RATE_TABLE } from '../src/config/rates';
import {
  estimate,
  estimateInputFromAnswers,
  MIN_FEE,
  minimumFor,
  suggestQualityTier,
  tomanToUsd,
  zoneOf,
  type EstimateInput,
  type RateTable,
} from '../src/estimate/engine';

const T = SAMPLE_RATE_TABLE;
const ok = (input: EstimateInput, table: RateTable = T) => {
  const r = estimate(input, table);
  if (r.status !== 'ok') throw new Error(`expected ok, got ${r.reason}`);
  return r;
};

describe('estimate: quantity × [min, max] × zone', () => {
  // expected values worked out by hand from src/config/rates.ts (million toman × quantity × zone, rounded to the million)
  const cases: [string, EstimateInput, [number, number], [number, number] | null][] = [
    ['interior design, std, 100 m², district 10', { workType: 'interior_design', quantity: 100, zone: 'tehran_9_15', tier: 'standard' }, [100e6, 180e6], [6, 10]],
    ['interior design, economy, 60 m², district 2', { workType: 'interior_design', quantity: 60, zone: 'tehran_1_3', tier: 'economy' }, [50e6, 62e6], [3, 5]], // 39 → studio minimum 50; 62.4 → 62
    ['interior design, luxury, 300 m² (band edge → 300+)', { workType: 'interior_design', quantity: 300, zone: 'tehran_9_15', tier: 'luxury' }, [750e6, 1350e6], [16, 24]],
    ['interior renovation, std, 79 m² (just under 80)', { workType: 'interior_renovation', quantity: 79, zone: 'tehran_16_22', tier: 'standard' }, [790e6, 1106e6], [8, 12]], // 79 × 10–14
    ['interior renovation, luxury, 150 m² province', { workType: 'interior_renovation', quantity: 150, zone: 'province', tier: 'luxury' }, [1785e6, 2550e6], [16, 26]], // 150 × 14–20 × 0.85
    ['facade design, std, 1 floor, district 2', { workType: 'facade_design', quantity: 1, zone: 'tehran_1_3', tier: 'standard' }, [65e6, 104e6], [4, 7]],
    ['facade design, luxury, 6 floors (band 6+)', { workType: 'facade_design', quantity: 6, zone: 'tehran_9_15', tier: 'luxury' }, [600e6, 1080e6], [10, 16]],
    ['facade renovation, std, 3 floors province', { workType: 'facade_renovation', quantity: 3, zone: 'province', tier: 'standard' }, [2550e6, 4080e6], [12, 18]], // 3 × 1000–1600 × 0.85
    // full building = construction (50–60 / 60–80 / 80–100 per m²) + design fee, both × zone
    ['full building, std, 300 m², district 1', { workType: 'full_building', quantity: 300, zone: 'tehran_1_3', tier: 'standard' }, [23634e6, 31590e6], [90, 124]], // design 12–20 + construction 78–104 weeks; 23,400 + 234 · 31,200 + 390
    ['full building, economy, 1000 m², district 15 (band 800+)', { workType: 'full_building', quantity: 1000, zone: 'tehran_9_15', tier: 'economy' }, [50300e6, 60500e6], [120, 184]], // design 16–28 + construction 104–156
    ['full building, luxury, 240 m², province (band < 300)', { workType: 'full_building', quantity: 240, zone: 'province', tier: 'luxury' }, [16626e6, 21012e6], [60, 92]], // design 8–14 + construction 52–78; 16,320 + 306 · 20,400 + 612
    ['decimal area 85.3 m² rounds to whole million', { workType: 'interior_design', quantity: 85.3, zone: 'tehran_9_15', tier: 'standard' }, [85e6, 154e6], [6, 10]], // 85.3 → 85, 153.54 → 154
  ];

  for (const [name, input, [min, max], weeks] of cases) {
    it(name, () => {
      const r = ok(input);
      expect(r.cost).toEqual({ min, max });
      expect(r.weeks).toEqual(weeks ? { min: weeks[0], max: weeks[1] } : null);
      expect(r.cost.min % 1_000_000).toBe(0);
      expect(r.isSample).toBe(true);
    });
  }

  it('unit is floors for facades and m² otherwise', () => {
    expect(ok({ workType: 'facade_renovation', quantity: 2, zone: 'province', tier: 'standard' }).unit).toBe('floor');
    expect(ok({ workType: 'full_building', quantity: 200, zone: 'province', tier: 'standard' }).unit).toBe('m2');
  });

  it('min ≤ max and higher tiers never cost less', () => {
    const base = { workType: 'interior_design', quantity: 120, zone: 'tehran_4_8' } as const;
    const [e, s, l] = (['economy', 'standard', 'luxury'] as const).map((tier) => ok({ ...base, tier }).cost);
    for (const c of [e!, s!, l!]) expect(c.min).toBeLessThanOrEqual(c.max);
    expect(e!.max).toBeLessThanOrEqual(s!.max);
    expect(s!.max).toBeLessThanOrEqual(l!.max);
  });
});

describe('estimate never guesses', () => {
  it('missing rate → unavailable', () => {
    const table: RateTable = { ...T, rates: T.rates.filter((r) => !(r.workType === 'interior_design' && r.tier === 'luxury')) };
    expect(estimate({ workType: 'interior_design', quantity: 100, zone: 'tehran_1_3', tier: 'luxury' }, table)).toEqual({
      status: 'unavailable',
      reason: 'no_rate',
    });
  });
  it('zero / negative / NaN quantity → unavailable', () => {
    for (const quantity of [0, -5, Number.NaN])
      expect(estimate({ workType: 'interior_design', quantity, zone: 'tehran_1_3', tier: 'standard' }, T).status).toBe('unavailable');
  });
  it('missing duration band → cost still shown, weeks null', () => {
    const r = ok({ workType: 'interior_design', quantity: 100, zone: 'tehran_1_3', tier: 'standard' }, { ...T, durations: [] });
    expect(r.weeks).toBeNull();
  });
  it('every sample duration band is flagged as a sample', () => {
    expect(T.durations.length).toBeGreaterThan(0);
    for (const b of T.durations) expect(b.isSample).toBe(true);
  });
  it('full building has three distinct DESIGN duration bands that grow with land area', () => {
    const fb = T.durations.filter((b) => b.workType === 'full_building');
    expect(fb.map((b) => [b.minWeeks, b.maxWeeks])).toEqual([
      [8, 14],
      [12, 20],
      [16, 28],
    ]);
  });
  it('full building time = design, then construction (both shown, Elena Aban 1405)', () => {
    const r = ok({ workType: 'full_building', quantity: 300, zone: 'tehran_1_3', tier: 'standard' });
    expect(r.phases).toEqual({ design: { min: 12, max: 20 }, construction: { min: 78, max: 104 } });
    expect(r.weeks).toEqual({ min: 12 + 78, max: 20 + 104 });
    const cb = T.durations.filter((b) => b.workType === 'construction');
    expect(cb.map((b) => [b.from, b.to, b.minWeeks, b.maxWeeks])).toEqual([
      [0, 300, 52, 78],
      [300, 800, 78, 104],
      [800, null, 104, 156],
    ]);
    // construction always takes longer than designing the same building
    for (const b of cb) {
      const d = T.durations.find((x) => x.workType === 'full_building' && x.from === b.from)!;
      expect(b.minWeeks).toBeGreaterThan(d.maxWeeks);
    }
  });
  it('full building without a construction band → design time only, no phases', () => {
    const r = ok(
      { workType: 'full_building', quantity: 300, zone: 'tehran_1_3', tier: 'standard' },
      { ...T, durations: T.durations.filter((b) => b.workType !== 'construction') },
    );
    expect(r.weeks).toEqual({ min: 12, max: 20 });
    expect(r.phases).toBeNull();
  });
  it('other work types have no phases', () => {
    for (const workType of ['interior_design', 'interior_renovation', 'facade_design', 'facade_renovation'] as const)
      expect(ok({ workType, quantity: 3, zone: 'province', tier: 'standard' }).phases).toBeNull();
  });
  it('a real construction band alone still keeps the sample label if design is sample', () => {
    const table: RateTable = {
      ...T,
      rates: T.rates.map((r) => ({ ...r, isSample: false })),
      durations: T.durations.map((b) => ({ ...b, isSample: b.workType !== 'construction' })),
    };
    expect(ok({ workType: 'full_building', quantity: 300, zone: 'tehran_1_3', tier: 'standard' }, table).isSample).toBe(true);
    const onlyBuildSample: RateTable = {
      ...table,
      durations: T.durations.map((b) => ({ ...b, isSample: b.workType === 'construction' })),
    };
    expect(ok({ workType: 'full_building', quantity: 300, zone: 'tehran_1_3', tier: 'standard' }, onlyBuildSample).isSample).toBe(true);
  });
  it('renovation (execution) never takes less time than designing the same space', () => {
    for (const [design, reno] of [['interior_design', 'interior_renovation'], ['facade_design', 'facade_renovation']] as const) {
      for (const q of [1, 2, 5, 40, 79, 100, 200, 400]) {
        const d = T.durations.find((b) => b.workType === design && q >= b.from && (b.to === null || q < b.to));
        const r = T.durations.find((b) => b.workType === reno && q >= b.from && (b.to === null || q < b.to));
        if (d && r) expect(r.minWeeks, `${reno} ${q}`).toBeGreaterThanOrEqual(d.minWeeks);
      }
    }
  });
  it('sample rates as Elena gave them (million toman), design fee well below execution', () => {
    const m = (w: string, tier: string) => { const r = T.rates.find((x) => x.workType === w && x.tier === tier)!; return [r.min / 1e6, r.max / 1e6]; };
    expect(m('interior_design', 'standard')).toEqual([1, 1.8]);
    // Aban 1405: renovation and construction from the Tehran market, facade renovation doubled
    expect(m('interior_renovation', 'economy')).toEqual([8, 10]);
    expect(m('interior_renovation', 'standard')).toEqual([10, 14]);
    expect(m('interior_renovation', 'luxury')).toEqual([14, 20]);
    expect(m('facade_renovation', 'standard')).toEqual([1000, 1600]);
    expect(m('facade_renovation', 'luxury')).toEqual([1800, 3000]);
    expect(m('construction', 'economy')).toEqual([50, 60]);
    expect(m('construction', 'standard')).toEqual([60, 80]);
    expect(m('construction', 'luxury')).toEqual([80, 100]);
    expect(m('full_building', 'economy')).toEqual([0.3, 0.5]);
    for (const tier of ['economy', 'standard', 'luxury']) {
      expect(m('interior_design', tier)[1]! * 3).toBeLessThan(m('interior_renovation', tier)[0]!);
      expect(m('full_building', tier)[1]! * 10).toBeLessThan(m('construction', tier)[0]!);
      expect(m('facade_design', tier)[1]!).toBeLessThan(m('facade_renovation', tier)[0]!);
    }
    expect(T.rates.every((r) => r.isSample)).toBe(true);
  });
  it('real rate + sample duration → still labelled as sample', () => {
    const table: RateTable = { ...T, rates: T.rates.map((r) => ({ ...r, isSample: false })) };
    expect(ok({ workType: 'interior_design', quantity: 100, zone: 'tehran_1_3', tier: 'standard' }, table).isSample).toBe(true);
  });
  it('real rate + real duration → not a sample', () => {
    const table: RateTable = {
      ...T,
      rates: T.rates.map((r) => ({ ...r, isSample: false })),
      durations: T.durations.map((b) => ({ ...b, isSample: false })),
    };
    expect(ok({ workType: 'interior_design', quantity: 100, zone: 'tehran_1_3', tier: 'standard' }, table).isSample).toBe(false);
  });
});

describe('zones', () => {
  it.each([
    [1, 'tehran_1_3'],
    [3, 'tehran_1_3'],
    [4, 'tehran_4_8'],
    [8, 'tehran_4_8'],
    [9, 'tehran_9_15'],
    [15, 'tehran_9_15'],
    [16, 'tehran_16_22'],
    [22, 'tehran_16_22'],
  ] as const)('district %i → %s', (district, zone) => expect(zoneOf({ kind: 'tehran', district })).toBe(zone));
  it('province → province', () => expect(zoneOf({ kind: 'province', province: 'فارس', city: 'شیراز' })).toBe('province'));
  it('district 23 → undefined', () => expect(zoneOf({ kind: 'tehran', district: 23 })).toBeUndefined());
});

describe('estimateInputFromAnswers picks the right quantity', () => {
  const loc = { kind: 'tehran', district: 10 } as const;
  it('interior → A4', () =>
    expect(estimateInputFromAnswers({ A1: 'interior_design', A2: 'apartment', A4: 90, A5: loc }, 'standard')?.quantity).toBe(90));
  it('facade → A4F floors', () =>
    expect(estimateInputFromAnswers({ A1: 'facade_design', A2: 'apartment', A4F: 4, A5: loc }, 'standard')?.quantity).toBe(4));
  it('full building → A4L land area', () =>
    expect(estimateInputFromAnswers({ A1: 'full_building', A2: 'empty_land', A4L: 500, A5: loc }, 'standard')?.quantity).toBe(500));
  it('missing location → undefined', () =>
    expect(estimateInputFromAnswers({ A1: 'interior_design', A2: 'apartment', A4: 90 }, 'standard')).toBeUndefined());
});

describe('suggestQualityTier', () => {
  it('neoclassical defaults to luxury, others to standard', () => {
    expect(suggestQualityTier('neoclassical_luxury', undefined, 'interior')).toBe('luxury');
    expect(suggestQualityTier('japandi', undefined, 'interior')).toBe('standard');
  });
  it('high aesthetics → luxury', () =>
    expect(suggestQualityTier('japandi', { efficiency: 2, aesthetics: 4, wellbeing: 2, durability: 2 }, 'interior')).toBe('luxury'));
  it('high durability beats the neoclassical hint → standard', () =>
    expect(suggestQualityTier('neoclassical_luxury', { efficiency: 2, aesthetics: 2, wellbeing: 1, durability: 5 }, 'interior')).toBe('standard'));
  it('aesthetics tied with durability → luxury', () =>
    expect(suggestQualityTier('japandi', { efficiency: 1, aesthetics: 4, wellbeing: 1, durability: 4 }, 'interior')).toBe('luxury'));
  it('facade with cost as the clear top priority → economy', () =>
    expect(suggestQualityTier('neoclassical_luxury', { durability: 2, aesthetics: 2, maintenance: 1, cost: 5 }, 'facade')).toBe('economy'));
  it('cost tied for top → not economy', () =>
    expect(suggestQualityTier('japandi', { durability: 4, aesthetics: 1, maintenance: 1, cost: 4 }, 'facade')).toBe('standard'));
});

describe('tomanToUsd', () => {
  it('converts and rounds', () => expect(tomanToUsd(1_000_000_000, 100_000)).toBe(10_000));
  it('no rate → undefined', () => expect(tomanToUsd(1_000_000, 0)).toBeUndefined());
});

describe('minimum totals: design 50M (× floors for facade design), renovation 400M, full building 5B', () => {
  const WORKS = ['interior_design', 'interior_renovation', 'facade_design', 'facade_renovation', 'full_building'] as const;
  const ZONES = ['tehran_1_3', 'tehran_4_8', 'tehran_9_15', 'tehran_16_22', 'province'] as const;
  const TIERS = ['economy', 'standard', 'luxury'] as const;

  it('no estimate is ever below the minimum, at either end, for any work type, zone, tier or size', () => {
    for (const workType of WORKS)
      for (const zone of ZONES)
        for (const tier of TIERS)
          for (const quantity of [1, 2, 3, 7, 10, 25, 40, 60, 120, 500]) {
            const r = ok({ workType, quantity, zone, tier });
            const floor = minimumFor(workType, quantity);
            expect(r.minimum).toBe(floor);
            expect(r.cost.min).toBeGreaterThanOrEqual(floor);
            expect(r.cost.max).toBeGreaterThanOrEqual(r.cost.min);
          }
  });

  it('small interior design job: both ends raised to 50M and flagged', () => {
    const r = ok({ workType: 'interior_design', quantity: 20, zone: 'province', tier: 'economy' }); // 8.5–13.6M raw
    expect(r.cost).toEqual({ min: 50e6, max: 50e6 });
    expect(r.minimumApplied).toBe(true);
  });

  it('facade design, economy, 3 floors, province: 50M × 3 after the zone coefficient', () => {
    const r = ok({ workType: 'facade_design', quantity: 3, zone: 'province', tier: 'economy' }); // raw 64–102M
    expect(r.cost).toEqual({ min: 150e6, max: 150e6 });
    expect(r.minimumApplied).toBe(true);
  });

  it('only the low end is raised when the high end is already above the minimum', () => {
    const r = ok({ workType: 'facade_design', quantity: 1, zone: 'tehran_9_15', tier: 'economy' }); // raw 25–40M
    expect(r.cost).toEqual({ min: 50e6, max: 50e6 });
    const r2 = ok({ workType: 'interior_design', quantity: 60, zone: 'tehran_1_3', tier: 'economy' }); // raw 39–62M
    expect(r2.cost).toEqual({ min: 50e6, max: 62e6 });
  });

  it('jobs above the minimum are unchanged and not flagged', () => {
    const r = ok({ workType: 'interior_design', quantity: 100, zone: 'tehran_9_15', tier: 'standard' });
    expect(r.cost).toEqual({ min: 100e6, max: 180e6 });
    expect(r.minimumApplied).toBe(false);
  });

  it('the minimum of each work type', () => {
    expect(minimumFor('interior_design', 30)).toBe(MIN_FEE);
    expect(minimumFor('facade_design', 3)).toBe(3 * MIN_FEE);
    expect(minimumFor('interior_renovation', 30)).toBe(400e6);
    expect(minimumFor('facade_renovation', 3)).toBe(400e6); // a total, not per floor
    expect(minimumFor('full_building', 50)).toBe(5_000e6);
  });

  it('small renovation and small building: raised to their minimum, after the zone coefficient', () => {
    const reno = ok({ workType: 'interior_renovation', quantity: 30, zone: 'province', tier: 'economy' }); // 204–255M raw
    expect(reno.cost).toEqual({ min: 400e6, max: 400e6 });
    expect(reno.minimumApplied).toBe(true);
    const fb = ok({ workType: 'full_building', quantity: 60, zone: 'province', tier: 'standard' }); // ~3.09–4.13B raw
    expect(fb.cost).toEqual({ min: 5_000e6, max: 5_000e6 });
    const half = ok({ workType: 'full_building', quantity: 70, zone: 'tehran_9_15', tier: 'standard' }); // 4,242–5,670M raw
    expect(half.cost).toEqual({ min: 5_000e6, max: 5_670e6 });
  });

  it('full building: total = construction + design fee, and both parts are reported', () => {
    const r = ok({ workType: 'full_building', quantity: 300, zone: 'tehran_9_15', tier: 'standard' });
    expect(r.parts).toEqual({ design: { min: 180e6, max: 300e6 }, construction: { min: 18_000e6, max: 24_000e6 } });
    expect(r.cost).toEqual({ min: 18_180e6, max: 24_300e6 });
    expect(r.includes).toBe('design_construction');
    expect(ok({ workType: 'interior_design', quantity: 100, zone: 'tehran_9_15', tier: 'standard' }).includes).toBe('design');
    expect(ok({ workType: 'facade_renovation', quantity: 2, zone: 'tehran_9_15', tier: 'standard' }).includes).toBe('execution');
  });

  it('full building without a construction rate is unavailable (never just the design fee)', () => {
    const table: RateTable = { ...T, rates: T.rates.filter((r) => r.workType !== 'construction') };
    expect(estimate({ workType: 'full_building', quantity: 300, zone: 'tehran_9_15', tier: 'standard' }, table)).toEqual({ status: 'unavailable', reason: 'no_rate' });
  });

  it('still holds after the office lowers rates in /admin', () => {
    const cheap: RateTable = {
      ...T,
      rates: T.rates.map((row) => ({ ...row, min: 1_000, max: 2_000 })),
    };
    const r = ok({ workType: 'facade_renovation', quantity: 4, zone: 'province', tier: 'luxury' }, cheap);
    expect(r.cost).toEqual({ min: 400e6, max: 400e6 });
    const r2 = ok({ workType: 'full_building', quantity: 900, zone: 'tehran_16_22', tier: 'standard' }, cheap);
    expect(r2.cost).toEqual({ min: 5_000e6, max: 5_000e6 });
    const r3 = ok({ workType: 'facade_design', quantity: 4, zone: 'province', tier: 'luxury' }, cheap);
    expect(r3.cost).toEqual({ min: 200e6, max: 200e6 });
  });
});
