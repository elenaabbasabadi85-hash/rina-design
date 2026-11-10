import { describe, expect, it } from 'vitest';
import { visibleQuestions, type Answers } from '../src/config/questions';
import { createFlowStore, currentQuestion, progress, STATION_YAW, type FlowEvent } from '../src/flow/store';
import scenarios from './scenarios.json';

const setup = () => {
  const events: FlowEvent[] = [];
  const store = createFlowStore({ persist: false, onEvent: (e) => events.push(e) });
  return { store, events, s: () => store.getState() };
};

/** Answers every visible question in order from a full answer set, pressing next/skip like a client. */
function walk(store: ReturnType<typeof setup>['store'], answers: Answers) {
  for (let guard = 0; guard < 60 && store.getState().stage === 'questions'; guard++) {
    const q = currentQuestion(store.getState())!;
    const v = answers[q.id];
    if (v === undefined) expect(store.getState().skip()).toBe(true);
    else {
      expect(store.getState().answer(q.id, v)).toBe(true);
      expect(store.getState().next()).toBe(true);
    }
  }
}

describe('flow store (state machine)', () => {
  it('starts at the welcome station', () => {
    const { s } = setup();
    expect(s().stage).toBe('welcome');
    expect(STATION_YAW[s().stage]).toBe(0);
  });

  it('start → first question A1 at 90°', () => {
    const { s } = setup();
    s().start();
    expect(s().stage).toBe('questions');
    expect(currentQuestion(s())?.id).toBe('A1');
    expect(STATION_YAW[s().stage]).toBe(90);
    expect(progress(s())).toMatchObject({ section: 'A', step: 1 });
  });

  it('the step total is realistic before the branch is known, and exact once it is', () => {
    const { s } = setup();
    s().start();
    expect(progress(s())!.total).toBeGreaterThanOrEqual(20);
    s().answer('A1', 'facade_design');
    s().next();
    s().answer('A2', 'apartment');
    expect(progress(s())!.total).toBe(visibleQuestions({ ...s().answers, A6: 'built' }).length);
  });

  it('next is blocked until the current question has a valid answer', () => {
    const { s } = setup();
    s().start();
    expect(s().next()).toBe(false);
    expect(s().answer('A1', 'nonsense')).toBe(false);
    expect(s().answer('A1', 'interior_design')).toBe(true);
    expect(s().next()).toBe(true);
    expect(currentQuestion(s())?.id).toBe('A2');
  });

  it('cannot answer a question that is not visible', () => {
    const { s } = setup();
    s().start();
    s().answer('A1', 'interior_design');
    expect(s().answer('B1F', 'identity')).toBe(false);
  });

  it('back walks one step; back at step 0 returns to welcome', () => {
    const { s } = setup();
    s().start();
    s().answer('A1', 'interior_design');
    s().next();
    s().back();
    expect(currentQuestion(s())?.id).toBe('A1');
    expect(s().answers.A1).toBe('interior_design'); // answers kept
    s().back();
    expect(s().stage).toBe('welcome');
  });

  it('skip only works on optional questions', () => {
    const { s } = setup();
    s().start();
    expect(s().skip()).toBe(false); // A1 is required
  });

  it('a full scenario walks to the brief (180°), then estimate and form (270°), then done', () => {
    const { store, s } = setup();
    s().start();
    walk(store, (scenarios[0] as { answers: Answers }).answers);
    expect(s().stage).toBe('brief');
    expect(STATION_YAW.brief).toBe(180);
    expect(s().goTo('form')).toBe(false); // cannot jump ahead
    expect(s().goTo('estimate')).toBe(true);
    expect(STATION_YAW[s().stage]).toBe(270);
    s().setTier('luxury');
    expect(s().tier).toBe('luxury');
    expect(s().goTo('form')).toBe(true);
    expect(s().goTo('done')).toBe(true);
    expect(s().goTo('brief')).toBe(false); // finished visits stay finished
  });

  it('every scenario can be walked through the UI flow', () => {
    for (const sc of scenarios as { answers: Answers }[]) {
      const { store, s } = setup();
      s().start();
      walk(store, sc.answers);
      expect(s().stage).toBe('brief');
    }
  });

  it('from the brief, back returns to the last question', () => {
    const { store, s } = setup();
    s().start();
    const a = (scenarios[0] as { answers: Answers }).answers;
    walk(store, a);
    s().back();
    expect(s().stage).toBe('questions');
    expect(s().step).toBe(visibleQuestions(s().answers).length - 1);
  });

  it('cannot reach the brief with an incomplete questionnaire', () => {
    const { s } = setup();
    s().start();
    expect(s().goTo('brief')).toBe(false);
  });

  it('events are anonymous: no answer values, only names, stage, question id and step', () => {
    const { store, events, s } = setup();
    s().start();
    walk(store, (scenarios[5] as { answers: Answers }).answers); // includes free text B5N
    expect(events.length).toBeGreaterThan(20);
    for (const e of events) {
      expect(Object.keys(e).every((k) => ['name', 'stage', 'questionId', 'step'].includes(k))).toBe(true);
    }
    expect(JSON.stringify(events)).not.toContain('کتابخانه');
  });

  it('a throwing event sink never breaks the flow', () => {
    const store = createFlowStore({
      persist: false,
      onEvent: () => {
        throw new Error('network down');
      },
    });
    store.getState().start();
    expect(store.getState().stage).toBe('questions');
  });

  it('reset returns to a clean welcome state', () => {
    const { s } = setup();
    s().start();
    s().answer('A1', 'facade_design');
    s().reset();
    expect(s()).toMatchObject({ stage: 'welcome', answers: {}, step: 0, tier: undefined });
  });

  it('persisting store works without sessionStorage (node) via the in-memory fallback', () => {
    const a = createFlowStore();
    a.getState().start();
    a.getState().answer('A1', 'interior_design');
    const b = createFlowStore();
    expect(b.getState().answers.A1).toBe('interior_design');
  });
});
