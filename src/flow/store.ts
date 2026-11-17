import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { analysisFor, sanitizeText, toInsights, type TextAnalysis } from '../analysis/contract';
import type { QualityTier } from '../config/personas';
import {
  isComplete,
  isValidAnswer,
  QUESTION_BY_ID,
  visibleQuestions,
  type AnswerValue,
  type Answers,
  type Question,
  type SectionId,
} from '../config/questions';

/**
 * The visit as a small state machine (RINA-PLAN-v3 §2, §3):
 *
 *   welcome ──start──▶ questions ──(last step)──▶ brief ──▶ estimate ──▶ form ──▶ done
 *      ▲                  │ back at step 0
 *      └──────────────────┘
 *
 * Stations (camera yaw): welcome 0°, questions 90°, brief + portfolio 180°, estimate + form 270°.
 * Progress is kept in sessionStorage until the tab closes (wrapped in try/catch).
 */

export type Stage = 'welcome' | 'questions' | 'brief' | 'estimate' | 'form' | 'done';

export const STATION_YAW: Record<Stage, number> = {
  welcome: 0,
  questions: 90,
  brief: 180,
  estimate: 270,
  form: 270,
  done: 270,
};

/** Anonymous analytics event for `flow_events` — never contains answers or personal data. */
export interface FlowEvent {
  name: 'stage_enter' | 'step_view' | 'step_answer' | 'step_skip' | 'step_back';
  stage: Stage;
  questionId?: string;
  step?: number;
}

export interface FlowState {
  stage: Stage;
  answers: Answers;
  /** Index into visibleQuestions(answers) */
  step: number;
  /** Quality tier picked by the client at the estimate station (undefined = use suggestion) */
  tier: QualityTier | undefined;
  /**
   * Analysis of the free text D2 (phase 4): chips the client can remove. It belongs to one exact
   * text — read it through analysisOf(), which ignores an analysis of an older text.
   */
  analysis: TextAnalysis | undefined;
  /**
   * The furthest step the client has reached (an index into visibleQuestions; the number of
   * questions once they reached the brief). Lets them go back, change something, and continue
   * from where they were.
   */
  furthest: number;

  start(): void;
  /** Stores a valid answer for a visible question. Returns false (and stores nothing) if invalid. */
  answer(questionId: string, value: AnswerValue): boolean;
  /** Next step; leaving the last step moves to the brief. Returns false if the current step blocks. */
  next(): boolean;
  /** Skips an optional question */
  skip(): boolean;
  back(): void;
  /** Return to an earlier question (station bar → an earlier section). Only backwards, only while answering. */
  jumpBack(step: number): boolean;
  /** Forward to a later question — only past questions that already have a valid answer (or are optional). */
  jumpForward(step: number): boolean;
  /** «ادامه از جایی که بودم»: to the furthest step reached (or the first one that still needs an answer, or the brief). */
  resume(): boolean;
  goTo(stage: Exclude<Stage, 'welcome' | 'questions'>): boolean;
  setTier(tier: QualityTier): void;
  /** Stores the analysis of the current D2 text. Returns false (and stores nothing) if it is for another text. */
  setAnalysis(analysis: TextAnalysis): boolean;
  /** The client removes one chip («برداشت من»); scores are recomputed from what is left. */
  removeInsight(id: string): boolean;
  /** Brings back every removed chip */
  restoreInsights(): void;
  reset(): void;
}

export interface Progress {
  section: SectionId;
  /** 1-based */
  step: number;
  total: number;
}

// ------------------------------------------------------------------ selectors

/** Index of the first visible, required question without a valid answer; -1 if there is none. */
export function firstOpenStep(answers: Answers): number {
  return visibleQuestions(answers).findIndex((q) => !q.optional && (answers[q.id] === undefined || !isValidAnswer(q, answers[q.id])));
}

/** True if every visible question before `step` has a valid answer (or is optional and skipped). */
export function answeredBefore(answers: Answers, step: number): boolean {
  return visibleQuestions(answers)
    .slice(0, step)
    .every((q) => (answers[q.id] === undefined ? !!q.optional : isValidAnswer(q, answers[q.id])));
}

/**
 * Where «continue where I left off» goes: a step index, 'brief' (everything answered and the client
 * had reached the brief), or null when there is nothing ahead to skip to.
 */
export function resumeTarget(s: Pick<FlowState, 'stage' | 'answers' | 'step' | 'furthest'>): number | 'brief' | null {
  if (s.stage !== 'questions') return null;
  const total = visibleQuestions(s.answers).length;
  const open = firstOpenStep(s.answers);
  // a changed answer can add a question that still needs an answer: that comes first
  if (open >= 0) return open > s.step ? open : null;
  if (s.furthest >= total) return 'brief';
  const target = Math.min(s.furthest, total - 1);
  return target > s.step ? target : null;
}

/**
 * Drops answers to questions that are no longer shown (a changed answer took them out of the client's
 * path, e.g. work type interior → facade). Answers that still apply are kept as they are.
 */
export function pruneAnswers(answers: Answers): Answers {
  const visible = new Set(visibleQuestions(answers).map((q) => q.id));
  if (Object.keys(answers).every((k) => visible.has(k))) return answers;
  return Object.fromEntries(Object.entries(answers).filter(([k]) => visible.has(k)));
}

/** Questions that appear / disappear between two sets of answers */
export function questionChanges(before: Answers, after: Answers): { added: string[]; removed: string[] } {
  const a = visibleQuestions(before).map((q) => q.id);
  const b = visibleQuestions(after).map((q) => q.id);
  return { added: b.filter((id) => !a.includes(id)), removed: a.filter((id) => !b.includes(id)) };
}

export function currentQuestion(s: Pick<FlowState, 'answers' | 'step' | 'stage'>): Question | undefined {
  return s.stage === 'questions' ? visibleQuestions(s.answers)[s.step] : undefined;
}

/**
 * Until the client has answered the branching questions, count steps as for a typical
 * home interior job — otherwise the first screen would say "step 1 of 6".
 */
export const TYPICAL: Answers = { A1: 'interior_design', A2: 'apartment', A3: ['whole_unit'], A6: 'built' };

export function progress(s: Pick<FlowState, 'answers' | 'step'>): Progress | undefined {
  const qs = visibleQuestions(s.answers);
  const q = qs[s.step];
  const expected = visibleQuestions({ ...TYPICAL, ...s.answers }).length;
  return q ? { section: q.section, step: s.step + 1, total: Math.max(qs.length, expected) } : undefined;
}

export const SECTION_ORDER: readonly SectionId[] = ['A', 'B', 'C', 'D'];

export interface SectionProgress {
  section: SectionId;
  /** 1-based position of the section among the four */
  sectionIndex: number;
  sections: number;
  /** 1-based question number inside the section */
  step: number;
  total: number;
}

/** "Section N of 4 • question X of Y" — counted per section (same typical-job estimate as progress()). */
export function sectionProgress(s: Pick<FlowState, 'answers' | 'step'>): SectionProgress | undefined {
  const qs = visibleQuestions(s.answers);
  const q = qs[s.step];
  if (!q) return undefined;
  const inSection = (list: Question[]) => list.filter((x) => x.section === q.section).length;
  const total = Math.max(inSection(qs), inSection(visibleQuestions({ ...TYPICAL, ...s.answers })));
  return {
    section: q.section,
    sectionIndex: SECTION_ORDER.indexOf(q.section) + 1,
    sections: SECTION_ORDER.length,
    step: inSection(qs.slice(0, s.step)) + 1,
    total,
  };
}

/** The analysis of the text the client actually has in D2 now, re-validated — or undefined. */
export function analysisOf(s: Pick<FlowState, 'answers' | 'analysis'>): TextAnalysis | undefined {
  return analysisFor(s.answers.D2, s.analysis);
}

// ------------------------------------------------------------------ storage

const memory = new Map<string, string>();
const safeSessionStorage: StateStorage = {
  getItem: (k) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return memory.get(k) ?? null;
    }
  },
  setItem: (k, v) => {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      memory.set(k, v);
    }
  },
  removeItem: (k) => {
    try {
      sessionStorage.removeItem(k);
    } catch {
      memory.delete(k);
    }
  },
};

// ------------------------------------------------------------------ store

const ORDER: Stage[] = ['welcome', 'questions', 'brief', 'estimate', 'form', 'done'];
const initial = {
  stage: 'welcome' as Stage,
  answers: {} as Answers,
  step: 0,
  tier: undefined as QualityTier | undefined,
  analysis: undefined as TextAnalysis | undefined,
  furthest: 0,
};

export interface FlowStoreOptions {
  /** Receives anonymous events (phase 3 posts them to api/events) */
  onEvent?: (e: FlowEvent) => void;
  /** Persist to sessionStorage (default true) */
  persist?: boolean;
}

export function createFlowStore({ onEvent, persist: usePersist = true }: FlowStoreOptions = {}): StoreApi<FlowState> {
  const emit = (e: FlowEvent) => {
    try {
      onEvent?.(e);
    } catch {
      /* analytics must never break the flow */
    }
  };

  const creator = (set: StoreApi<FlowState>['setState'], get: StoreApi<FlowState>['getState']): FlowState => {
    const enter = (stage: Stage, step = get().step) => {
      // reaching the brief = every question seen
      const furthest = stage === 'questions' ? Math.max(get().furthest, step) : ORDER.indexOf(stage) >= 2 ? visibleQuestions(get().answers).length : get().furthest;
      set({ stage, step, furthest });
      emit({ name: 'stage_enter', stage });
      if (stage === 'questions') {
        const q = visibleQuestions(get().answers)[step];
        emit({ name: 'step_view', stage, questionId: q?.id, step });
      }
    };
    const viewStep = (step: number) => {
      set({ step, furthest: Math.max(get().furthest, step) });
      const q = visibleQuestions(get().answers)[step];
      emit({ name: 'step_view', stage: 'questions', questionId: q?.id, step });
    };

    return {
      ...initial,

      start() {
        if (get().stage === 'welcome') enter('questions', 0);
      },

      answer(questionId, value) {
        const s = get();
        const q = QUESTION_BY_ID.get(questionId);
        if (s.stage !== 'questions' || !q) return false;
        if (!visibleQuestions(s.answers).some((v) => v.id === questionId)) return false;
        if (!isValidAnswer(q, value)) return false;
        // answers to questions this one takes out of the path are cleared; the rest stay
        set({ answers: pruneAnswers({ ...s.answers, [questionId]: value }) });
        emit({ name: 'step_answer', stage: 'questions', questionId, step: s.step });
        return true;
      },

      next() {
        const s = get();
        if (s.stage !== 'questions') return false;
        const qs = visibleQuestions(s.answers);
        const q = qs[s.step];
        if (!q) return false;
        const v = s.answers[q.id];
        if (v === undefined ? !q.optional : !isValidAnswer(q, v)) return false;
        if (s.step + 1 < qs.length) viewStep(s.step + 1);
        else if (isComplete(s.answers)) enter('brief');
        else return false;
        return true;
      },

      skip() {
        const s = get();
        const q = currentQuestion(s);
        if (!q?.optional) return false;
        const { [q.id]: _dropped, ...rest } = s.answers;
        set({ answers: rest });
        emit({ name: 'step_skip', stage: 'questions', questionId: q.id, step: s.step });
        return get().next();
      },

      back() {
        const s = get();
        if (s.stage === 'questions') {
          emit({ name: 'step_back', stage: 'questions', questionId: currentQuestion(s)?.id, step: s.step });
          if (s.step > 0) viewStep(s.step - 1);
          else enter('welcome', 0);
        } else if (s.stage === 'brief') {
          enter('questions', visibleQuestions(s.answers).length - 1);
        } else if (s.stage === 'estimate' || s.stage === 'form') {
          enter(ORDER[ORDER.indexOf(s.stage) - 1]!);
        }
      },

      jumpBack(step) {
        const s = get();
        if (s.stage !== 'questions' || !Number.isInteger(step) || step < 0 || step >= s.step) return false;
        emit({ name: 'step_back', stage: 'questions', questionId: currentQuestion(s)?.id, step: s.step });
        viewStep(step);
        return true;
      },

      jumpForward(step) {
        const s = get();
        if (s.stage !== 'questions' || !Number.isInteger(step) || step <= s.step) return false;
        if (step >= visibleQuestions(s.answers).length || !answeredBefore(s.answers, step)) return false;
        viewStep(step);
        return true;
      },

      resume() {
        const s = get();
        const target = resumeTarget(s);
        if (target === null) return false;
        if (target === 'brief') {
          if (!isComplete(s.answers)) return false;
          enter('brief');
          return true;
        }
        return get().jumpForward(target);
      },

      goTo(stage) {
        const s = get();
        // Only forward one stage at a time, or back to any stage already reached after the questions
        const from = ORDER.indexOf(s.stage);
        const to = ORDER.indexOf(stage);
        if (to < 2 || !isComplete(s.answers)) return false;
        if (s.stage === 'done') return false;
        if (to > from + 1) return false;
        enter(stage);
        return true;
      },

      setTier(tier) {
        set({ tier });
      },

      setAnalysis(analysis) {
        const text = sanitizeText(get().answers.D2);
        const checked = analysisFor(text, { ...analysis, removed: [] });
        if (!checked) return false;
        set({ analysis: checked });
        return true;
      },

      removeInsight(id) {
        const a = analysisOf(get());
        if (!a || a.removed.includes(id) || !toInsights(a.result).some((i) => i.id === id)) return false;
        set({ analysis: { ...a, removed: [...a.removed, id] } });
        return true;
      },

      restoreInsights() {
        const a = analysisOf(get());
        if (a?.removed.length) set({ analysis: { ...a, removed: [] } });
      },

      reset() {
        set({ ...initial });
        emit({ name: 'stage_enter', stage: 'welcome' });
      },
    };
  };

  if (!usePersist) return createStore<FlowState>()(creator);
  return createStore<FlowState>()(
    persist(creator, {
      name: 'rina.flow.v1',
      storage: createJSONStorage(() => safeSessionStorage),
      partialize: (s) => ({ stage: s.stage, answers: s.answers, step: s.step, tier: s.tier, analysis: s.analysis, furthest: s.furthest }) as unknown as FlowState,
    }),
  );
}
