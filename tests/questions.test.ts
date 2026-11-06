import { describe, expect, it } from 'vitest';
import { BRIEF_RULES } from '../src/config/briefRules';
import { PALETTE_IDS } from '../src/config/palettes';
import { PERSONA_IDS } from '../src/config/personas';
import {
  branchOf,
  isComplete,
  isValidAnswer,
  QUESTION_BY_ID,
  QUESTIONS,
  visibleAnswers,
  visibleQuestions,
  type Answers,
} from '../src/config/questions';
import { PAIR_EFFECTS, SECTION_B_NUDGES } from '../src/config/scoring';
import en from '../src/i18n/en.json';
import fa from '../src/i18n/fa.json';
import { randomCompleteAnswers } from './helpers';

const ids = (a: Answers) => visibleQuestions(a).map((q) => q.id);

describe('branches and visibility', () => {
  it('question ids are unique', () => expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length));

  it('branch from A1 + A2', () => {
    expect(branchOf({ A1: 'interior_design', A2: 'apartment' })).toBe('interior');
    expect(branchOf({ A1: 'interior_renovation', A2: 'office' })).toBe('commercial');
    expect(branchOf({ A1: 'interior_design', A2: 'commercial' })).toBe('commercial');
    expect(branchOf({ A1: 'facade_renovation', A2: 'commercial' })).toBe('facade');
    expect(branchOf({ A1: 'full_building', A2: 'empty_land' })).toBe('facade');
    expect(branchOf({})).toBeUndefined();
  });

  it('residential interior sees B1–B5 and C1–C8, no facade or commercial questions', () => {
    const v = ids(randomCompleteAnswers(1, { A1: 'interior_design', A2: 'apartment', A3: ['whole_unit'], B5: 'few' }));
    for (const id of ['A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'B5', 'B5N', 'C1', 'C7', 'C8', 'D1', 'D2']) expect(v).toContain(id);
    for (const id of ['A4F', 'A4L', 'A4W', 'A7', 'B1C', 'B1F', 'CF1', 'D1F']) expect(v).not.toContain(id);
  });

  it('commercial swaps B1–B3 for audience, capacity, experience, brand, and drops B5', () => {
    const v = ids(randomCompleteAnswers(2, { A1: 'interior_design', A2: 'office' }));
    for (const id of ['B1C', 'B1CN', 'B2C', 'B3C', 'B4', 'C1', 'C8', 'D1']) expect(v).toContain(id);
    for (const id of ['B1', 'B2', 'B3', 'B5', 'B5N']) expect(v).not.toContain(id);
  });

  it('facade uses floors, frontage, facade B and C questions', () => {
    const v = ids(randomCompleteAnswers(3, { A1: 'facade_renovation', A2: 'apartment' }));
    for (const id of ['A4F', 'A4W', 'A7', 'B1F', 'B2F', 'B3F', 'B4F', 'CF1', 'CF5', 'CF6', 'D1F']) expect(v).toContain(id);
    for (const id of ['A3', 'A4', 'B1', 'B4', 'C1', 'C8', 'D1']) expect(v).not.toContain(id);
  });

  it('full building asks land area, not floors', () => {
    const v = ids({ A1: 'full_building', A2: 'empty_land' });
    expect(v).toContain('A4L');
    expect(v).not.toContain('A4F');
  });

  it('empty land skips building condition; old/built asks age; new_raw does not', () => {
    expect(ids({ A1: 'full_building', A2: 'empty_land' })).not.toContain('A6');
    expect(ids({ A1: 'interior_design', A2: 'apartment', A6: 'old' })).toContain('A6AGE');
    expect(ids({ A1: 'interior_design', A2: 'apartment', A6: 'built' })).toContain('A6AGE');
    expect(ids({ A1: 'interior_design', A2: 'apartment', A6: 'new_raw' })).not.toContain('A6AGE');
  });

  it('A7 (living there during works) only for renovations', () => {
    expect(ids({ A1: 'interior_renovation', A2: 'apartment' })).toContain('A7');
    expect(ids({ A1: 'interior_design', A2: 'apartment' })).not.toContain('A7');
  });

  it('B3 (kitchen/living layout) only when kitchen, living or whole unit is in scope', () => {
    expect(ids({ A1: 'interior_design', A2: 'apartment', A3: ['bedroom'] })).not.toContain('B3');
    expect(ids({ A1: 'interior_design', A2: 'apartment', A3: ['bedroom', 'kitchen'] })).toContain('B3');
  });

  it('B4 uses the forward-looking wording for new builds', () => {
    const b4 = QUESTION_BY_ID.get('B4')!;
    expect(b4.titleVariant?.({ A6: 'new_raw' })).toBe('titleNewBuild');
    expect(b4.titleVariant?.({ A6: 'built' })).toBeUndefined();
  });

  it('switching branch drops stale answers from the other branch', () => {
    const a: Answers = { A1: 'facade_design', A2: 'apartment', B1F: 'identity', C1: 'right' };
    expect(Object.keys(visibleAnswers(a))).toEqual(['A1', 'A2', 'B1F']);
  });

  it('length stays roughly a five-minute questionnaire (≤ 30 steps) on every branch', () => {
    for (let seed = 0; seed < 200; seed++) {
      const n = visibleQuestions(randomCompleteAnswers(seed)).length;
      expect(n).toBeGreaterThanOrEqual(18);
      expect(n).toBeLessThanOrEqual(30);
    }
  });

  it('random walks always end complete', () => {
    for (let seed = 0; seed < 200; seed++) expect(isComplete(randomCompleteAnswers(seed))).toBe(true);
  });
});

describe('answer validation', () => {
  const q = (id: string) => QUESTION_BY_ID.get(id)!;
  it('single', () => {
    expect(isValidAnswer(q('A1'), 'facade_design')).toBe(true);
    expect(isValidAnswer(q('A1'), 'something')).toBe(false);
  });
  it('multi respects min/max and uniqueness', () => {
    expect(isValidAnswer(q('B2'), ['cooking', 'wfh', 'hosting'])).toBe(true);
    expect(isValidAnswer(q('B2'), ['cooking', 'wfh', 'hosting', 'exercise'])).toBe(false);
    expect(isValidAnswer(q('B2'), [])).toBe(false);
    expect(isValidAnswer(q('B2'), ['cooking', 'cooking'])).toBe(false);
  });
  it('number range and integer', () => {
    expect(isValidAnswer(q('A4'), 10)).toBe(true);
    expect(isValidAnswer(q('A4'), 5000)).toBe(true);
    expect(isValidAnswer(q('A4'), 9.9)).toBe(false);
    expect(isValidAnswer(q('A4'), 5001)).toBe(false);
    expect(isValidAnswer(q('A4F'), 2.5)).toBe(false);
    expect(isValidAnswer(q('A4F'), 41)).toBe(false);
    expect(isValidAnswer(q('A4'), Number.NaN)).toBe(false);
  });
  it('counters need at least one person and no unknown keys', () => {
    expect(isValidAnswer(q('B1'), { counts: { adults: 2 }, toggles: { pet: true } })).toBe(true);
    expect(isValidAnswer(q('B1'), { counts: {}, toggles: {} })).toBe(false);
    expect(isValidAnswer(q('B1'), { counts: { adults: 1, aliens: 2 }, toggles: {} })).toBe(false);
    expect(isValidAnswer(q('B1'), { counts: { adults: -1 }, toggles: {} })).toBe(false);
  });
  it('location', () => {
    expect(isValidAnswer(q('A5'), { kind: 'tehran', district: 22 })).toBe(true);
    expect(isValidAnswer(q('A5'), { kind: 'tehran', district: 23 })).toBe(false);
    expect(isValidAnswer(q('A5'), { kind: 'province', province: 'گیلان', city: 'رشت' })).toBe(true);
    expect(isValidAnswer(q('A5'), { kind: 'province', province: ' ', city: 'رشت' })).toBe(false);
  });
  it('pair and palette', () => {
    expect(isValidAnswer(q('C1'), 'both')).toBe(true);
    expect(isValidAnswer(q('C1'), 'middle')).toBe(false);
    expect(isValidAnswer(q('C8'), 'deep_jewel')).toBe(true);
    expect(isValidAnswer(q('C8'), '#ffffff')).toBe(false);
  });
  it('points must sum to exactly 10', () => {
    expect(isValidAnswer(q('D1'), { efficiency: 4, aesthetics: 3, wellbeing: 2, durability: 1 })).toBe(true);
    expect(isValidAnswer(q('D1'), { efficiency: 4, aesthetics: 3, wellbeing: 2, durability: 2 })).toBe(false);
    expect(isValidAnswer(q('D1'), { efficiency: 11, aesthetics: -1 })).toBe(false);
    expect(isValidAnswer(q('D1'), { efficiency: 10, cost: 0 })).toBe(false);
  });
  it('text max length', () => {
    expect(isValidAnswer(q('D2'), 'x'.repeat(500))).toBe(true);
    expect(isValidAnswer(q('D2'), 'x'.repeat(501))).toBe(false);
  });
});

describe('config consistency', () => {
  it('every pair question has a scoring effect and vice versa', () => {
    const pairs = QUESTIONS.filter((q) => q.type === 'pair').map((q) => q.id);
    expect(Object.keys(PAIR_EFFECTS).sort()).toEqual(pairs.sort());
  });
  it('section-B nudges reference real options', () => {
    for (const [qid, byOpt] of Object.entries(SECTION_B_NUDGES)) {
      const q = QUESTION_BY_ID.get(qid);
      expect(q && (q.type === 'single' || q.type === 'multi')).toBeTruthy();
      if (q && (q.type === 'single' || q.type === 'multi')) for (const opt of Object.keys(byOpt)) expect(q.options).toContain(opt);
    }
  });
});

describe('i18n completeness (fa and en)', () => {
  type Dict = Record<string, unknown>;
  const get = (d: Dict, path: string): unknown => path.split('.').reduce<unknown>((o, k) => (o as Dict | undefined)?.[k], d);
  const keys: string[] = [];
  for (const q of QUESTIONS) {
    keys.push(`questions.${q.id}.title`);
    if (q.type === 'single' || q.type === 'multi') for (const o of q.options) keys.push(`questions.${q.id}.options.${o}`);
    if (q.type === 'pair') for (const o of ['right', 'left', 'both']) keys.push(`questions.${q.id}.options.${o}`);
    if (q.type === 'counters') {
      for (const c of q.counters) keys.push(`questions.${q.id}.counters.${c}`);
      for (const t of q.toggles) keys.push(`questions.${q.id}.toggles.${t}`);
    }
    if (q.type === 'points') for (const i of q.items) keys.push(`questions.${q.id}.items.${i}`);
  }
  keys.push('questions.B4.titleNewBuild');
  for (const r of BRIEF_RULES) keys.push(`brief.rules.${r.id}.need`, `brief.rules.${r.id}.suggestion`);
  for (const r of BRIEF_RULES) if (r.flag) keys.push(`brief.flags.${r.flag}`);
  for (const p of PERSONA_IDS) keys.push(`personas.${p}.name`, `personas.${p}.subtitle`, `personas.${p}.materials`);
  for (const p of PALETTE_IDS) keys.push(`palettes.${p}`);

  for (const [lang, dict] of [
    ['fa', fa],
    ['en', en],
  ] as const) {
    it(`${lang}: all ${keys.length} keys exist`, () => {
      const missing = keys.filter((k) => get(dict as Dict, k) === undefined);
      expect(missing).toEqual([]);
    });
  }

  it('no UI text claims psychological or scientific analysis (except the disclaimer)', () => {
    const text = JSON.stringify({ ...fa, brief: { ...fa.brief, footnote: '' } });
    expect(text).not.toMatch(/روان‌شناختی|روانشناسی|علمی/);
  });
});
