import { PALETTE_IDS } from '../src/config/palettes';
import { visibleQuestions, type AnswerValue, type Answers, type Question } from '../src/config/questions';

/** Small deterministic PRNG so fuzz tests are reproducible. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const pick = <T>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;

export function randomAnswer(q: Question, r: () => number): AnswerValue | undefined {
  switch (q.type) {
    case 'single':
      return pick(r, q.options);
    case 'multi': {
      const n = q.min + Math.floor(r() * (q.max - q.min + 1));
      return [...q.options].sort(() => r() - 0.5).slice(0, n);
    }
    case 'number':
      return q.integer ? q.min + Math.floor(r() * (q.max - q.min + 1)) : Math.round((q.min + r() * (q.max - q.min)) * 10) / 10;
    case 'counters':
      return {
        counts: Object.fromEntries(q.counters.map((c, i) => [c, i === 0 ? 1 + Math.floor(r() * 3) : Math.floor(r() * 3)])),
        toggles: Object.fromEntries(q.toggles.map((t) => [t, r() < 0.3])),
      };
    case 'location':
      return r() < 0.8 ? { kind: 'tehran', district: 1 + Math.floor(r() * 22) } : { kind: 'province', province: 'فارس', city: 'شیراز' };
    case 'pair':
      return pick(r, ['right', 'left', 'both'] as const);
    case 'palette':
      return pick(r, PALETTE_IDS);
    case 'points': {
      const out: Record<string, number> = Object.fromEntries(q.items.map((i) => [i, 0]));
      for (let k = 0; k < q.total; k++) out[pick(r, q.items)]! += 1;
      return out;
    }
    case 'text':
      return q.optional && r() < 0.5 ? undefined : 'متن نمونه';
  }
}

/** Walks the questionnaire in order, answering every visible question at random. */
export function randomCompleteAnswers(seed: number, base: Answers = {}): Answers {
  const r = rng(seed);
  const a: Answers = { ...base };
  const visited = new Set(Object.keys(base));
  for (let guard = 0; guard < 100; guard++) {
    const next = visibleQuestions(a).find((q) => !visited.has(q.id));
    if (!next) break;
    visited.add(next.id);
    const v = randomAnswer(next, r);
    if (v !== undefined) a[next.id] = v;
  }
  return a;
}
