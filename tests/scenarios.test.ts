import { describe, expect, it } from 'vitest';
import { buildBrief } from '../src/brief/buildBrief';
import type { TextAdjustment } from '../src/brief/score';
import type { Axis } from '../src/config/axes';
import { BRIEF_MAX_LINES, BRIEF_MIN_LINES } from '../src/config/briefRules';
import type { PersonaId, QualityTier } from '../src/config/personas';
import { isComplete, type Answers, type PointsValue } from '../src/config/questions';
import { SAMPLE_RATE_TABLE } from '../src/config/sampleRates';
import { estimate, estimateInputFromAnswers, suggestQualityTier } from '../src/estimate/engine';
import scenarios from './scenarios.json';

interface Scenario {
  name: string;
  answers: Answers;
  textAdjustments?: TextAdjustment[];
  expect: {
    persona: PersonaId;
    percentMax?: number;
    tier: QualityTier;
    estimate: { min: number; max: number; weeks: [number, number] };
    lines: string[];
    flags: string[];
    vector?: Partial<Record<Axis, number>>;
  };
}

function run(s: Scenario) {
  const brief = buildBrief(s.answers, s.textAdjustments ?? []);
  const priorities = (s.answers.D1 ?? s.answers.D1F) as PointsValue | undefined;
  const tier = suggestQualityTier(brief.persona, priorities, brief.branch);
  const input = estimateInputFromAnswers(s.answers, tier);
  const est = input ? estimate(input, SAMPLE_RATE_TABLE) : undefined;
  return { brief, tier, est };
}

const all = scenarios as unknown as Scenario[];

describe('12 fixed scenarios (tests/scenarios.json)', () => {
  it('there are exactly 12 and together they reach all six personas and all three branches', () => {
    expect(all).toHaveLength(12);
    const results = all.map(run);
    expect(new Set(results.map((r) => r.brief.persona)).size).toBe(6);
    expect(new Set(results.map((r) => r.brief.branch))).toEqual(new Set(['interior', 'commercial', 'facade']));
  });

  for (const s of all) {
    describe(s.name, () => {
      const { brief, tier, est } = run(s);

      it('answers form a complete questionnaire', () => expect(isComplete(s.answers)).toBe(true));
      it('persona', () => {
        expect(brief.persona).toBe(s.expect.persona);
        if (s.expect.percentMax !== undefined) expect(brief.matches[0]!.percent).toBeLessThanOrEqual(s.expect.percentMax);
      });
      it('suggested quality tier', () => expect(tier).toBe(s.expect.tier));
      it('estimate (sample rates)', () => {
        expect(est?.status).toBe('ok');
        if (est?.status !== 'ok') return;
        expect(est.cost).toEqual({ min: s.expect.estimate.min, max: s.expect.estimate.max });
        expect(est.weeks).toEqual({ min: s.expect.estimate.weeks[0], max: s.expect.estimate.weeks[1] });
        expect(est.isSample).toBe(true);
      });
      it('brief lines (3–5, in priority order)', () => {
        expect(brief.lines.map((l) => l.ruleId)).toEqual(s.expect.lines);
        expect(brief.lines.length).toBeGreaterThanOrEqual(BRIEF_MIN_LINES);
        expect(brief.lines.length).toBeLessThanOrEqual(BRIEF_MAX_LINES);
      });
      it('office flags', () => expect(brief.flags).toEqual(s.expect.flags));
      if (s.expect.vector)
        it('vector', () => {
          for (const [axis, v] of Object.entries(s.expect.vector!)) expect(brief.vector[axis as Axis]).toBe(v);
        });
    });
  }
});

describe('determinism', () => {
  it('same input → identical brief, tier and estimate, every time', () => {
    for (const s of all) {
      const a = JSON.stringify(run(s));
      const b = JSON.stringify(run(structuredClone(s)));
      expect(b).toBe(a);
    }
  });

  it('free text never changes price, time or quality tier', () => {
    const s = all.find((x) => x.textAdjustments?.length)!;
    const withText = run(s);
    const without = run({ ...s, textAdjustments: [] });
    expect(withText.tier).toBe(without.tier);
    expect(withText.est).toEqual(without.est);
  });
});
