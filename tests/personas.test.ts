import { describe, expect, it } from 'vitest';
import { AXES, AXIS_MAX, AXIS_MIN, zeroVector, type AxisVector } from '../src/config/axes';
import { cosineSimilarity, FALLBACK_PERSONA, PERSONA_IDS, PERSONAS, rankPersonas } from '../src/config/personas';

/** Every combination of section-C answers: each axis −3 / 0 / +3 (3^7 = 2187). */
function allPairAnswers(): AxisVector[] {
  const out: AxisVector[] = [];
  for (let n = 0; n < 3 ** AXES.length; n++) {
    const v = zeroVector();
    let k = n;
    for (const axis of AXES) {
      v[axis] = [-3, 0, 3][k % 3]!;
      k = Math.floor(k / 3);
    }
    out.push(v);
  }
  return out;
}

describe('persona reference vectors', () => {
  it('stay inside −10..+10 on every axis', () => {
    for (const id of PERSONA_IDS)
      for (const axis of AXES) {
        expect(PERSONAS[id].vector[axis]).toBeGreaterThanOrEqual(AXIS_MIN);
        expect(PERSONAS[id].vector[axis]).toBeLessThanOrEqual(AXIS_MAX);
      }
  });

  it('are clearly distinct from each other (pairwise cosine < 0.75)', () => {
    for (const a of PERSONA_IDS)
      for (const b of PERSONA_IDS)
        if (a < b) expect(cosineSimilarity(PERSONAS[a].vector, PERSONAS[b].vector)).toBeLessThan(0.75);
  });

  it('each persona ranks itself first at 100%', () => {
    for (const id of PERSONA_IDS) {
      const [top] = rankPersonas(PERSONAS[id].vector);
      expect(top).toMatchObject({ id, percent: 100 });
    }
  });

  it('every persona is reachable from image-pair answers alone', () => {
    const winners = new Set(allPairAnswers().map((v) => rankPersonas(v)[0]!.id));
    expect([...winners].sort()).toEqual([...PERSONA_IDS].sort());
  });
});

describe('rankPersonas', () => {
  it('is deterministic (same input → same output)', () => {
    for (const v of allPairAnswers().slice(0, 300)) expect(rankPersonas({ ...v })).toEqual(rankPersonas(v));
  });

  it('returns the fallback persona for a directionless answer set', () => {
    expect(rankPersonas(zeroVector())[0]!.id).toBe(FALLBACK_PERSONA);
  });

  it('returns all six, best first, percents within 0..100', () => {
    const ranked = rankPersonas({ ...zeroVector(), warm_cool: -3, natural_industrial: -3 });
    expect(ranked).toHaveLength(6);
    for (let i = 1; i < ranked.length; i++) expect(ranked[i - 1]!.similarity).toBeGreaterThanOrEqual(ranked[i]!.similarity);
    for (const m of ranked) expect(m.percent).toBeGreaterThanOrEqual(0), expect(m.percent).toBeLessThanOrEqual(100);
  });
});
