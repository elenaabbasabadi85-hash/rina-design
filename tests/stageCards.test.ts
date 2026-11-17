import { describe, expect, it } from 'vitest';
import { QUESTIONS, visibleQuestions, type Answers } from '../src/config/questions';
import { cardWindow, ICON_IDS, openQuestion, QUESTION_ICON, stageSteps, windowStart } from '../src/experience/stageCards';
import { createFlowStore } from '../src/flow/store';
import { SECTION_STOP } from '../src/scene/atrium/stops';
import en from '../src/i18n/en.json';
import fa from '../src/i18n/fa.json';
import scenarios from './scenarios.json';

const answers = (scenarios as { answers: Answers }[])[0]!.answers;

/** A store that has answered the first `n` questions of scenario 1 and stands on question n */
function at(n: number) {
  const store = createFlowStore({ persist: false });
  store.getState().start();
  for (let i = 0; i < n; i++) {
    const s = store.getState();
    const q = visibleQuestions(s.answers)[s.step]!;
    const v = answers[q.id];
    if (v === undefined) expect(s.skip()).toBe(true);
    else {
      expect(s.answer(q.id, v)).toBe(true);
      expect(store.getState().next()).toBe(true);
    }
  }
  return store;
}

/** Scenario 1 answered to the end: the visitor stands at the brief */
function finished() {
  const store = at(0);
  for (let guard = 0; guard < 60 && store.getState().stage === 'questions'; guard++) {
    const s = store.getState();
    const q = visibleQuestions(s.answers)[s.step]!;
    const v = answers[q.id];
    if (v === undefined) s.skip();
    else {
      s.answer(q.id, v);
      store.getState().next();
    }
  }
  expect(store.getState().stage).toBe('brief');
  return store;
}

const lookup = (dict: unknown, key: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], dict);

describe('stage folder: what the cards are', () => {
  it('every question has an icon, and every card title is an existing text in both languages', () => {
    for (const q of QUESTIONS) {
      expect(ICON_IDS, q.id).toContain(QUESTION_ICON[q.id]);
      expect(lookup(fa, `questions.${q.id}.title`), q.id).toBeTruthy();
      expect(lookup(en, `questions.${q.id}.title`), q.id).toBeTruthy();
    }
    const flow = finished().getState();
    for (const stop of [0, 1, 2, 3, 4, 5]) {
      const steps = stageSteps(stop, flow, true);
      expect(steps.length, `stop ${stop}`).toBeGreaterThan(0);
      for (const s of steps) {
        expect(typeof lookup(fa, s.titleKey), s.titleKey).toBe('string');
        expect(typeof lookup(en, s.titleKey), s.titleKey).toBe('string');
      }
    }
  });

  it('a questionnaire stage lists its own questions, in order', () => {
    const done = finished().getState();
    for (const stop of [1, 2, 3]) {
      const expected = visibleQuestions(done.answers).filter((q) => SECTION_STOP[q.section] === stop);
      expect(stageSteps(stop, done).map((s) => s.key)).toEqual(expected.map((q) => q.id));
    }
    // while answering, questions that depend on answers still to come are listed for a typical job, locked
    const early = at(2).getState();
    const real = visibleQuestions(early.answers).map((q) => q.id);
    const listed = stageSteps(1, early);
    expect(listed.map((s) => s.key).filter((k) => real.includes(k))).toEqual(real.filter((k) => k.startsWith('A')));
    expect(listed.filter((s) => !real.includes(s.key)).every((s) => s.state === 'locked')).toBe(true);
  });

  it('before the questionnaire starts every question is locked; later stages show their first three', () => {
    const flow = createFlowStore({ persist: false }).getState();
    for (const stop of [1, 2, 3]) {
      const steps = stageSteps(stop, flow);
      expect(steps.length).toBeGreaterThanOrEqual(3); // listed for a typical job, like the step counter
      expect(steps.every((s) => s.state === 'locked' && s.action === null)).toBe(true);
      expect(cardWindow(steps).map((s) => s.n)).toEqual([1, 2, 3]);
    }
  });

  it('the cards are the previous, current and next question', () => {
    const steps = stageSteps(1, at(3).getState());
    const cards = cardWindow(steps);
    expect(cards.map((c) => c.state)).toEqual(['done', 'current', 'locked']);
    expect(cards[1]!.n).toBe(4);
    expect(cards[0]!.action).toEqual({ kind: 'question', index: 2 });
    expect(cards[1]!.action).toEqual({ kind: 'question', index: 3 });
    expect(cards[2]!.action).toBeNull(); // not reached yet: a lock, cannot be opened
  });

  it('at the first and the last question of a stage the window stays inside the stage', () => {
    const first = stageSteps(1, at(0).getState());
    expect(cardWindow(first).map((c) => c.state)).toEqual(['current', 'locked', 'locked']);
    const n = first.length;
    const last = stageSteps(1, at(n - 1).getState());
    expect(windowStart(last)).toBe(last.length - 3);
    expect(cardWindow(last).map((c) => c.state)).toEqual(['done', 'done', 'current']);
  });

  it('an earlier stage is all answered; a later one all locked', () => {
    const store = at(0);
    const n = stageSteps(1, store.getState()).length;
    const flow = at(n + 1).getState(); // inside stage 2 (section B)
    expect(stageSteps(1, flow).every((s) => s.state === 'done' && s.action?.kind === 'question')).toBe(true);
    expect(stageSteps(2, flow).some((s) => s.state === 'current')).toBe(true);
    expect(stageSteps(3, flow).every((s) => s.state === 'locked')).toBe(true);
  });

  it('the brief and the estimate open only when the questionnaire is complete; the form only with an estimate', () => {
    const answering = at(2).getState();
    expect(stageSteps(4, answering).map((s) => s.state)).toEqual(['locked', 'open']);
    expect(stageSteps(5, answering, true).map((s) => s.state)).toEqual(['locked', 'locked']);
    const done = finished().getState();
    expect(stageSteps(4, done).map((s) => s.state)).toEqual(['open', 'open']);
    expect(stageSteps(5, done, true).map((s) => s.state)).toEqual(['open', 'open']);
    expect(stageSteps(5, done, false).map((s) => s.state)).toEqual(['open', 'locked']);
  });
});

describe('stage folder: opening a card uses the questionnaire as it is', () => {
  it('an answered question opens with jumpBack; answers are kept', () => {
    const store = at(5);
    const before = store.getState().answers;
    expect(openQuestion(store, 1)).toBe(true);
    expect(store.getState()).toMatchObject({ stage: 'questions', step: 1 });
    expect(store.getState().answers).toEqual(before);
  });

  it('the current question stays where it is', () => {
    const store = at(4);
    expect(openQuestion(store, 4)).toBe(true);
    expect(store.getState().step).toBe(4);
  });

  it('a question that is not reached yet never opens', () => {
    const store = at(2);
    expect(openQuestion(store, 3)).toBe(false);
    expect(openQuestion(store, 99)).toBe(false);
    expect(openQuestion(store, -1)).toBe(false);
    expect(store.getState()).toMatchObject({ stage: 'questions', step: 2 });
  });

  it('nothing opens before the start', () => {
    const store = createFlowStore({ persist: false });
    expect(openQuestion(store, 0)).toBe(false);
    expect(store.getState().stage).toBe('welcome');
  });

  it('from the brief and from the estimate it steps back into the questionnaire', () => {
    const fromBrief = finished();
    expect(openQuestion(fromBrief, 2)).toBe(true);
    expect(fromBrief.getState()).toMatchObject({ stage: 'questions', step: 2 });

    const fromEstimate = finished();
    expect(fromEstimate.getState().goTo('estimate')).toBe(true);
    const total = visibleQuestions(fromEstimate.getState().answers).length;
    expect(openQuestion(fromEstimate, total - 1)).toBe(true);
    expect(fromEstimate.getState()).toMatchObject({ stage: 'questions', step: total - 1 });
  });

  it('a sent request and the open form are left alone', () => {
    const store = finished();
    store.getState().goTo('estimate');
    store.getState().goTo('form');
    expect(openQuestion(store, 0)).toBe(false);
    expect(stageSteps(1, store.getState()).every((s) => s.state === 'done' && s.action === null)).toBe(true);
    store.getState().goTo('done');
    expect(openQuestion(store, 0)).toBe(false);
    expect(store.getState().stage).toBe('done');
    expect(stageSteps(5, store.getState(), true).map((s) => s.state)).toEqual(['open', 'done']);
  });
});
