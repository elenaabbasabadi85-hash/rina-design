import { describe, expect, it } from 'vitest';
import { SAMPLE_RATE_TABLE } from '../src/config/sampleRates';
import {
  estimate,
  estimateInputFromAnswers,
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
  const cases: [string, EstimateInput, [number, number], [number, number] | null][] = [
    ['interior design, std, 100 m², district 10', { workType: 'interior_design', quantity: 100, zone: 'tehran_9_15', tier: 'standard' }, [600e6, 850e6], [6, 10]],
    ['interior design, economy, 60 m², district 2', { workType: 'interior_design', quantity: 60, zone: 'tehran_1_3', tier: 'economy' }, [273e6, 390e6], [3, 5]],
    ['interior design, luxury, 300 m² (band edge → 300+)', { workType: 'interior_design', quantity: 300, zone: 'tehran_9_15', tier: 'luxury' }, [3300e6, 4800e6], [16, 24]],
    ['interior renovation, std, 79 m² (just under 80)', { workType: 'interior_renovation', quantity: 79, zone: 'tehran_16_22', tier: 'standard' }, [1185e6, 1738e6], [3, 5]],
    ['interior renovation, luxury, 150 m² province', { workType: 'interior_renovation', quantity: 150, zone: 'province', tier: 'luxury' }, [3570e6, 5355e6], [10, 16]],
    ['facade design, std, 1 floor, district 5', { workType: 'facade_design', quantity: 1, zone: 'tehran_4_8', tier: 'standard' }, [368e6, 552e6], [4, 7]],
    ['facade design, luxury, 6 floors (band 6+)', { workType: 'facade_design', quantity: 6, zone: 'tehran_9_15', tier: 'luxury' }, [3900e6, 5700e6], [10, 16]],
    ['facade renovation, economy, 3 floors province', { workType: 'facade_renovation', quantity: 3, zone: 'province', tier: 'economy' }, [408e6, 663e6], [7, 11]],
    ['full building, std, 300 m² land, district 1', { workType: 'full_building', quantity: 300, zone: 'tehran_1_3', tier: 'standard' }, [11700e6, 14820e6], [40, 70]],
    ['full building, economy, 1000 m², district 15 (band 800+)', { workType: 'full_building', quantity: 1000, zone: 'tehran_9_15', tier: 'economy' }, [22000e6, 28000e6], [60, 100]],
    ['full building, luxury, 240 m², province (band < 300)', { workType: 'full_building', quantity: 240, zone: 'province', tier: 'luxury' }, [9180e6, 12240e6], [30, 50]],
    ['decimal area 85.5 m² rounds to whole million', { workType: 'interior_design', quantity: 85.5, zone: 'tehran_9_15', tier: 'standard' }, [513e6, 727e6], [6, 10]],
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
  it('full building has three distinct duration bands that grow with land area', () => {
    const fb = T.durations.filter((b) => b.workType === 'full_building');
    expect(fb.map((b) => [b.minWeeks, b.maxWeeks])).toEqual([
      [30, 50],
      [40, 70],
      [60, 100],
    ]);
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
