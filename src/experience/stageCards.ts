import type { StoreApi } from 'zustand/vanilla';
import { visibleQuestions } from '../config/questions';
import { TYPICAL, type FlowState } from '../flow/store';
import { SECTION_STOP } from '../scene/atrium/stops';

/**
 * What the stage folder shows (atrium station bar, src/experience/StageFolder.tsx).
 *
 * Every stage of the bottom menu has sub-steps. For the three questionnaire stages they are the real
 * questions of that stage (titles from i18n `questions.<id>.title`, never invented); for the other
 * stages they are the real things the visitor can do there (existing button labels).
 * The folder's three cards are the sub-steps "around the visitor": previous, current and next —
 * or the first three of a stage the visitor is not in.
 *
 * This file only reads the flow. Opening a card uses the store's own actions (back, jumpBack, goTo),
 * so the questionnaire logic stays exactly as it is.
 */

export type StepState = 'done' | 'current' | 'locked' | 'open';

export type StepAction =
  | { kind: 'question'; index: number }
  | { kind: 'start' }
  | { kind: 'portfolio' }
  | { kind: 'brief' }
  | { kind: 'estimate' }
  | { kind: 'form' };

export const ICON_IDS = [
  'compass',
  'home',
  'plan',
  'ruler',
  'layers',
  'pin',
  'building',
  'hourglass',
  'key',
  'calendar',
  'people',
  'clock',
  'door',
  'spark',
  'tag',
  'wrench',
  'sofa',
  'target',
  'doc',
  'sun',
  'store',
  'frames',
  'texture',
  'shapes',
  'swatch',
  'sliders',
  'pen',
  'coins',
  'send',
] as const;
export type IconId = (typeof ICON_IDS)[number];

export interface StageStep {
  key: string;
  icon: IconId;
  /** i18n key of the title (an existing key: a question title or a button label) */
  titleKey: string;
  state: StepState;
  /** null = cannot be opened (not reached yet, or the request is already sent) */
  action: StepAction | null;
  /** 1-based position inside the stage */
  n: number;
}

/** One icon per question, by what it asks about */
export const QUESTION_ICON: Readonly<Record<string, IconId>> = {
  A1: 'compass',
  A2: 'home',
  A3: 'plan',
  A4: 'ruler',
  A4L: 'ruler',
  A4F: 'layers',
  A4W: 'ruler',
  A5: 'pin',
  A6: 'building',
  A6AGE: 'hourglass',
  A7: 'key',
  A8: 'calendar',
  A9: 'people',
  B1: 'people',
  B2: 'clock',
  B3: 'door',
  B1C: 'people',
  B1CN: 'people',
  B2C: 'spark',
  B3C: 'tag',
  B4: 'wrench',
  B5: 'sofa',
  B5N: 'sofa',
  B1F: 'target',
  B2F: 'doc',
  B3F: 'sun',
  B4F: 'store',
  C1: 'frames',
  C2: 'frames',
  C3: 'frames',
  C4: 'frames',
  C5: 'texture',
  C6: 'shapes',
  C7: 'sun',
  C8: 'swatch',
  CF1: 'frames',
  CF2: 'frames',
  CF3: 'texture',
  CF4: 'shapes',
  CF5: 'frames',
  CF6: 'swatch',
  D1: 'sliders',
  D1F: 'sliders',
  D2: 'pen',
};

type Flow = Pick<FlowState, 'stage' | 'answers' | 'step'>;

/**
 * The sub-steps of a stage (stop 0–5 of the atrium bar).
 * `formReady`: the estimate could be calculated, so the consultation form can be opened.
 */
export function stageSteps(stop: number, flow: Flow, formReady = false): StageStep[] {
  const answering = flow.stage === 'welcome' || flow.stage === 'questions';
  const number = (steps: Omit<StageStep, 'n'>[]): StageStep[] => steps.map((s, i) => ({ ...s, n: i + 1 }));

  if (stop === 0)
    return number([
      {
        key: 'start',
        icon: 'spark',
        titleKey: flow.stage === 'welcome' ? 'experience.welcome.start' : 'experience.welcome.resume',
        state: 'open',
        action: { kind: 'start' },
      },
      { key: 'portfolio', icon: 'frames', titleKey: 'experience.welcome.portfolio', state: 'open', action: { kind: 'portfolio' } },
    ]);
  if (stop === 4)
    return number([
      { key: 'brief', icon: 'doc', titleKey: 'brief.title', state: answering ? 'locked' : 'open', action: answering ? null : { kind: 'brief' } },
      { key: 'portfolio', icon: 'frames', titleKey: 'experience.welcome.portfolio', state: 'open', action: { kind: 'portfolio' } },
    ]);
  if (stop === 5) {
    const sent = flow.stage === 'done';
    const canForm = !answering && !sent && formReady;
    return number([
      { key: 'estimate', icon: 'coins', titleKey: 'estimate.title', state: answering ? 'locked' : 'open', action: answering ? null : { kind: 'estimate' } },
      { key: 'form', icon: 'send', titleKey: 'experience.form.title', state: sent ? 'done' : canForm ? 'open' : 'locked', action: canForm ? { kind: 'form' } : null },
    ]);
  }

  // questionnaire stages: the real questions of this stage, in order
  const real = visibleQuestions(flow.answers);
  // before the branching answers exist, list a typical job — the same assumption the step counter makes
  const listed = answering ? visibleQuestions({ ...TYPICAL, ...flow.answers }) : real;
  // only the brief and the estimate lead back into the questionnaire (store.back); not the form, not a sent request
  const reopen = flow.stage === 'questions' || flow.stage === 'brief' || flow.stage === 'estimate';
  return number(
    listed
      .filter((q) => SECTION_STOP[q.section] === stop)
      .map((q) => {
        const index = real.findIndex((r) => r.id === q.id);
        let state: StepState = 'done';
        if (flow.stage === 'welcome') state = 'locked';
        else if (flow.stage === 'questions') state = index < 0 || index > flow.step ? 'locked' : index === flow.step ? 'current' : 'done';
        return {
          key: q.id,
          icon: QUESTION_ICON[q.id] ?? 'doc',
          titleKey: `questions.${q.id}.${q.titleVariant?.(flow.answers) ?? 'title'}`,
          state,
          action: state !== 'locked' && reopen && index >= 0 ? { kind: 'question', index } : null,
        };
      }),
  );
}

/** Index of the first of the (up to) three sub-steps around the visitor. */
export function windowStart(steps: readonly StageStep[]): number {
  if (steps.length <= 3) return 0;
  const cur = steps.findIndex((s) => s.state === 'current');
  return cur < 0 ? 0 : Math.min(Math.max(cur - 1, 0), steps.length - 3);
}

/** The folder's cards: previous, current and next — or the first three when the visitor is not in this stage. */
export function cardWindow(steps: readonly StageStep[]): StageStep[] {
  const start = windowStart(steps);
  return steps.slice(start, start + 3);
}

/**
 * Takes the visitor straight to an answered (or the current) question, with the store's own actions:
 * from the brief or the estimate it steps back into the questionnaire, then jumps back to the question.
 * Never forwards: a question that is not reached yet stays closed.
 */
export function openQuestion(store: StoreApi<FlowState>, index: number): boolean {
  let s = store.getState();
  if (s.stage !== 'questions' && s.stage !== 'brief' && s.stage !== 'estimate') return false;
  if (!Number.isInteger(index) || index < 0 || index >= visibleQuestions(s.answers).length) return false;
  if (s.stage === 'questions' && index > s.step) return false;
  for (let guard = 0; guard < 3 && s.stage !== 'questions'; guard++) {
    s.back();
    s = store.getState();
  }
  if (s.stage !== 'questions') return false;
  return index === s.step || s.jumpBack(index);
}
