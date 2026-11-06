import { describe, expect, it } from 'vitest';
import { buildBrief, selectBriefRules } from '../src/brief/buildBrief';
import { scoreAnswers } from '../src/brief/score';
import { AXES } from '../src/config/axes';
import { BRIEF_MAX_LINES, BRIEF_MIN_LINES, BRIEF_RULES } from '../src/config/briefRules';
import type { Answers } from '../src/config/questions';
import { SECTION_B_CAP, TEXT_CAP } from '../src/config/scoring';
import { randomCompleteAnswers } from './helpers';

const interiorBase: Answers = { A1: 'interior_design', A2: 'apartment', A3: ['whole_unit'] };

describe('scoring', () => {
  it('each pair moves only its own axis by ±3; "both" = 0', () => {
    expect(scoreAnswers({ ...interiorBase, C1: 'right' }).vector.modern_classic).toBe(-3);
    expect(scoreAnswers({ ...interiorBase, C1: 'left' }).vector.modern_classic).toBe(3);
    const both = scoreAnswers({ ...interiorBase, C1: 'both', C2: 'both' }).vector;
    for (const axis of AXES) expect(both[axis]).toBe(0);
  });

  it('facade CF5 "striking" pushes towards dramatic', () => {
    expect(scoreAnswers({ A1: 'facade_design', A2: 'apartment', CF5: 'right' }).vector.bright_dramatic).toBe(3);
  });

  it(`section B total is capped at ±${SECTION_B_CAP} per axis`, () => {
    // hosting (−1) is cancelled by closed (+1); daylight (−1) + open (−1) would be −2 → capped
    const v = scoreAnswers({ ...interiorBase, B2: ['hosting'], B3: 'open', B4: 'daylight' }).vector;
    expect(v.open_refuge).toBe(-SECTION_B_CAP);
  });

  it(`free text total is capped at ±${TEXT_CAP} per axis`, () => {
    const v = scoreAnswers(interiorBase, [
      { axis: 'warm_cool', delta: -2, quote: 'a' },
      { axis: 'warm_cool', delta: -2, quote: 'b' },
      { axis: 'warm_cool', delta: -5, quote: 'c' },
    ]).vector;
    expect(v.warm_cool).toBe(-TEXT_CAP);
  });

  it('ignores answers to questions that are not visible on this branch', () => {
    expect(scoreAnswers({ A1: 'facade_design', A2: 'apartment', C1: 'right' }).vector.modern_classic).toBe(0);
  });

  it('stays within −10..+10 for any answers', () => {
    for (let seed = 0; seed < 300; seed++) {
      const v = scoreAnswers(randomCompleteAnswers(seed), [{ axis: 'open_refuge', delta: 50, quote: 'x' }]).vector;
      for (const axis of AXES) {
        expect(v[axis]).toBeGreaterThanOrEqual(-10);
        expect(v[axis]).toBeLessThanOrEqual(10);
      }
    }
  });

  it('trace records every contribution', () => {
    const { trace } = scoreAnswers({ ...interiorBase, C2: 'right', B4: 'daylight' });
    expect(trace).toContainEqual({ source: 'C2', axis: 'warm_cool', delta: -3 });
    expect(trace).toContainEqual({ source: 'B4:daylight', axis: 'open_refuge', delta: -1 });
  });
});

describe('brief rules', () => {
  it('rule ids are unique', () => expect(new Set(BRIEF_RULES.map((r) => r.id)).size).toBe(BRIEF_RULES.length));

  it(`every complete questionnaire yields ${BRIEF_MIN_LINES}–${BRIEF_MAX_LINES} lines`, () => {
    for (let seed = 0; seed < 500; seed++) {
      const n = buildBrief(randomCompleteAnswers(seed)).lines.length;
      expect(n).toBeGreaterThanOrEqual(BRIEF_MIN_LINES);
      expect(n).toBeLessThanOrEqual(BRIEF_MAX_LINES);
    }
  });

  it('the main need comes first', () => {
    const a = randomCompleteAnswers(7, { ...interiorBase, B4: 'storage' });
    expect(buildBrief(a).lines[0]!.ruleId).toBe('need_storage');
  });

  it('only one rule per group (cooking + semi-open beats plain cooking)', () => {
    const { lines } = selectBriefRules({ ...interiorBase, B2: ['cooking'], B3: 'semi_open' });
    const ids = lines.map((l) => l.id);
    expect(ids).toContain('cooking_semi_open');
    expect(ids).not.toContain('cooking');
    expect(ids).not.toContain('layout_semi_open');
  });

  it('flags come from all matching rules, even when the line itself is cut', () => {
    const a: Answers = {
      ...interiorBase,
      A1: 'interior_renovation',
      A6: 'old',
      A6AGE: 'gt25',
      A7: 'yes',
      B1: { counts: { adults: 2, children: 1, seniors: 1 }, toggles: { accessibility: true, pet: true } },
      B2: ['cooking', 'wfh', 'hosting'],
      B3: 'semi_open',
      B4: 'storage',
    };
    const brief = buildBrief(a);
    expect(brief.lines).toHaveLength(BRIEF_MAX_LINES);
    expect(brief.flags).toEqual(['inspect_utilities', 'accessibility', 'child_safety', 'phased_execution']);
  });

  it('old building (> 25 years) is flagged for a utilities inspection', () => {
    expect(selectBriefRules({ ...interiorBase, A6: 'old', A6AGE: 'gt25' }).flags).toContain('inspect_utilities');
    expect(selectBriefRules({ ...interiorBase, A6: 'old', A6AGE: '10to25' }).flags).not.toContain('inspect_utilities');
  });

  it('facade "rules need checking" is flagged', () => {
    expect(selectBriefRules({ A1: 'facade_design', A2: 'apartment', B2F: 'check' }).flags).toContain('check_regulations');
  });
});

describe('palette', () => {
  it('keeps the client choice and the persona suggestion side by side', () => {
    const a = randomCompleteAnswers(11, { ...interiorBase, C8: 'deep_jewel', C1: 'right', C2: 'right', C5: 'right' });
    const brief = buildBrief(a);
    expect(brief.palette.chosen).toBe('deep_jewel');
    expect(brief.palette.suggested).toBeDefined();
  });
});
