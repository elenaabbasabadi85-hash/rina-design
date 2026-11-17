import { beforeEach, describe, expect, it } from 'vitest';
import { analysisFor } from '../src/analysis/contract';
import { SAMPLE_RATE_TABLE } from '../src/config/rates';
import { isComplete, visibleQuestions, type Answers } from '../src/config/questions';
import { estimateForAnswers } from '../src/estimate/forAnswers';
import { analyzeLocally } from '../src/experience/analysis';
import { BRANCH_NOTE, returnFromEdit, startEdit, watchEdits } from '../src/experience/editSession';
import { openQuestion } from '../src/experience/stageCards';
import { useUi } from '../src/experience/uiStore';
import { answerRows } from '../src/flow/answerText';
import { createFlowStore, pruneAnswers, resumeTarget, type FlowState } from '../src/flow/store';
import en from '../src/i18n/en.json';
import fa from '../src/i18n/fa.json';
import scenarios from './scenarios.json';
import type { StoreApi } from 'zustand/vanilla';

const S = scenarios as { name: string; answers: Answers }[];
const interior = S[0]!.answers; // S01 interior design, 120 m², district 2
const facade = S[7]!.answers; // S08 facade renovation

/** Answers the current question from `answers` and moves on (skips when there is no answer). */
function step(store: StoreApi<FlowState>, answers: Answers) {
  const s = store.getState();
  const q = visibleQuestions(s.answers)[s.step]!;
  const v = answers[q.id];
  if (v === undefined) expect(s.skip(), q.id).toBe(true);
  else {
    expect(s.answer(q.id, v), q.id).toBe(true);
    expect(store.getState().next(), q.id).toBe(true);
  }
}
function at(n: number, answers = interior) {
  const store = createFlowStore({ persist: false });
  store.getState().start();
  for (let i = 0; i < n; i++) step(store, answers);
  return store;
}
function finish(store: StoreApi<FlowState>, answers: Answers) {
  for (let guard = 0; guard < 60 && store.getState().stage === 'questions'; guard++) step(store, answers);
  expect(store.getState().stage).toBe('brief');
  return store;
}
const indexOf = (s: FlowState, id: string) => visibleQuestions(s.answers).findIndex((q) => q.id === id);

const tr = (dict: unknown) => (key: string, o: Record<string, unknown> = {}) => {
  const v = key.split('.').reduce<unknown>((d, k) => (d as Record<string, unknown> | undefined)?.[k], dict);
  return typeof v === 'string' ? v.replace(/{{(\w+)}}/g, (_, k: string) => String(o[k])) : key;
};

beforeEach(() => useUi.setState({ editReturn: null, summaryOpen: false, notice: null }));

describe('going back keeps the answers', () => {
  it('Back returns to the previous question with its answer still there', () => {
    const store = at(3);
    const prev = visibleQuestions(store.getState().answers)[2]!;
    store.getState().back();
    expect(store.getState().step).toBe(2);
    expect(store.getState().answers[prev.id]).toEqual(interior[prev.id]);
  });

  it('after going back, moving on keeps every later answer; «continue where I left off» skips ahead', () => {
    const store = at(8);
    const before = store.getState().answers;
    store.getState().jumpBack(1);
    expect(store.getState().answers).toEqual(before);
    expect(resumeTarget(store.getState())).toBe(8);
    expect(store.getState().resume()).toBe(true);
    expect(store.getState().step).toBe(8);
  });

  it('cannot skip ahead past a question with no answer', () => {
    const store = at(3);
    expect(store.getState().jumpForward(5)).toBe(false);
    store.getState().jumpBack(0);
    expect(store.getState().jumpForward(3)).toBe(true);
  });

  it('after the brief, «continue» goes straight back to the brief', () => {
    const store = finish(at(0), interior);
    expect(openQuestion(store, 2)).toBe(true);
    expect(resumeTarget(store.getState())).toBe('brief');
    expect(store.getState().resume()).toBe(true);
    expect(store.getState().stage).toBe('brief');
  });
});

describe('changing the work type', () => {
  it('interior → facade keeps the answers that still apply and clears only the others', () => {
    const store = finish(at(0), interior);
    watchEdits(store);
    const old = store.getState().answers;
    expect(openQuestion(store, 0)).toBe(true);
    expect(store.getState().answer('A1', 'facade_design')).toBe(true);
    const now = store.getState().answers;
    const visible = new Set(visibleQuestions(now).map((q) => q.id));
    // nothing that no longer applies is left
    expect(Object.keys(now).every((k) => visible.has(k))).toBe(true);
    // interior-only answers are gone
    for (const id of ['A3', 'A4', 'B1', 'B2', 'C1', 'C8', 'D1']) expect(now[id], id).toBeUndefined();
    // what applies to both stays as it was
    for (const id of ['A2', 'A5', 'A6', 'A6AGE', 'A8', 'A9']) expect(now[id], id).toEqual(old[id]);
    expect(isComplete(now)).toBe(false);
    expect(useUi.getState().notice).toBe(BRANCH_NOTE);
  });

  it('a first answer (not a change) shows no note', () => {
    const store = createFlowStore({ persist: false });
    watchEdits(store);
    store.getState().start();
    store.getState().answer('A1', 'facade_design');
    expect(useUi.getState().notice).toBeNull();
  });

  it('pruneAnswers leaves a path that still applies untouched', () => {
    expect(pruneAnswers(interior)).toBe(interior);
  });
});

describe('«ویرایش پاسخ‌ها»: edit from the summary, then back to it', () => {
  it('lists every question the client saw, in both languages', () => {
    const store = finish(at(0), interior);
    const a = store.getState().answers;
    for (const [dict, lang] of [[fa, 'fa'], [en, 'en']] as const) {
      const rows = answerRows(a, tr(dict), lang);
      expect(rows.map((r) => r.id)).toEqual(visibleQuestions(a).map((q) => q.id));
      for (const r of rows) {
        expect(r.title, r.id).not.toMatch(/^questions\./);
        if (a[r.id] !== undefined) expect(r.answer, r.id).toBeTruthy();
      }
    }
    expect(answerRows(a, tr(fa), 'fa').find((r) => r.id === 'A4')!.answer).toBe('۱۲۰ متر مربع');
  });

  it('editing the area jumps to it, returns to the estimate with the summary open, and the estimate updates', () => {
    const store = finish(at(0), interior);
    watchEdits(store);
    expect(store.getState().goTo('estimate')).toBe(true);
    const before = estimateForAnswers(store.getState().answers, undefined, SAMPLE_RATE_TABLE).result;

    expect(startEdit(store, indexOf(store.getState(), 'A4'))).toBe(true);
    expect(store.getState()).toMatchObject({ stage: 'questions', step: indexOf(store.getState(), 'A4') });
    expect(useUi.getState().editReturn).toBe('estimate');
    expect(store.getState().answers.A4).toBe(120); // the old answer is still there

    expect(store.getState().answer('A4', 200)).toBe(true);
    expect(store.getState().next()).toBe(true);
    expect(store.getState().stage).toBe('estimate');
    expect(useUi.getState()).toMatchObject({ editReturn: null, summaryOpen: true });

    const after = estimateForAnswers(store.getState().answers, undefined, SAMPLE_RATE_TABLE).result;
    if (before.status !== 'ok' || after.status !== 'ok') throw new Error('estimate unavailable');
    expect(after.quantity).toBe(200);
    expect(after.cost.max).toBeGreaterThan(before.cost.max);
  });

  it('a change that adds questions goes to them first, then back to the summary', () => {
    const store = finish(at(0), interior);
    watchEdits(store);
    expect(startEdit(store, 0)).toBe(true);
    expect(useUi.getState().editReturn).toBe('brief');
    store.getState().answer('A1', 'facade_renovation');
    store.getState().next();
    // the first facade question that still needs an answer, not the next already-answered one
    const s = store.getState();
    const q = visibleQuestions(s.answers)[s.step]!;
    expect(s.stage).toBe('questions');
    expect(s.answers[q.id]).toBeUndefined();
    expect(useUi.getState().editReturn).toBe('brief');
    // answering the new questions ends at the brief with the summary open
    for (let guard = 0; guard < 40 && store.getState().stage === 'questions'; guard++) step(store, { ...facade, ...store.getState().answers });
    expect(store.getState().stage).toBe('brief');
    expect(useUi.getState().summaryOpen).toBe(true);
    expect(store.getState().answers.A1).toBe('facade_renovation');
  });

  it('nothing to return to while something is still unanswered', () => {
    const store = finish(at(0), interior);
    startEdit(store, 0);
    store.getState().answer('A1', 'facade_design');
    expect(returnFromEdit(store)).toBe(false);
  });

  it('the free text can be edited too: the old chips are dropped and the new text gets its own', () => {
    const store = finish(at(0), { ...interior, D2: 'نور زیاد می‌خواهم' });
    const d2 = indexOf(store.getState(), 'D2');
    const first = analyzeLocally('نور زیاد می‌خواهم');
    store.getState().setAnalysis({ text: 'نور زیاد می‌خواهم', ...first, removed: [] });
    expect(startEdit(store, d2)).toBe(true);
    store.getState().answer('D2', 'چوب و گیاه دوست دارم');
    expect(analysisFor(store.getState().answers.D2, store.getState().analysis)).toBeUndefined();
    const second = analyzeLocally(store.getState().answers.D2);
    expect(second.result.adjustments.map((a) => a.quote)).not.toEqual(first.result.adjustments.map((a) => a.quote));
  });
});
