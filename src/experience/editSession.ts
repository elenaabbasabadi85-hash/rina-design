import type { StoreApi } from 'zustand/vanilla';
import { isComplete } from '../config/questions';
import { firstOpenStep, questionChanges, type FlowState } from '../flow/store';
import { openQuestion } from './stageCards';
import { useUi } from './uiStore';

/**
 * Changing answers after the fact (Elena, Aban 1405).
 *
 * - «ویرایش پاسخ‌ها» → «ویرایش» on one answer: startEdit() takes the client to that question
 *   (with the store's own back/jumpBack) and remembers where they came from. As soon as they move
 *   on from it and the questionnaire is complete again, they are brought back to the brief or the
 *   estimate with the summary open. If the change added questions, they go to the first one that
 *   still needs an answer first.
 * - Whenever a changed answer changes which questions apply, a short note says so (answers to
 *   questions that no longer apply are cleared by the store; the others stay).
 *
 * Only the store's actions are used, so the questionnaire rules stay in one place.
 */

export const BRANCH_NOTE = 'flow.branchChanged';

/** Opens one answered question for editing; returns false if it cannot be opened. */
export function startEdit(store: StoreApi<FlowState>, index: number): boolean {
  const from = store.getState().stage;
  const ret = from === 'estimate' ? 'estimate' : from === 'brief' ? 'brief' : useUi.getState().editReturn;
  useUi.getState().set({ locationKind: null, draft: '' });
  if (!openQuestion(store, index)) return false;
  useUi.getState().set({ editReturn: ret, summaryOpen: false });
  useUi.getState().goView('questions');
  return true;
}

/** Back to where the edit started (only once every required question has an answer). */
export function returnFromEdit(store: StoreApi<FlowState>): boolean {
  const ui = useUi.getState();
  const ret = ui.editReturn;
  const s = store.getState();
  if (!ret || !isComplete(s.answers)) return false;
  if (s.stage === 'questions' && !s.goTo('brief')) return false;
  if (ret === 'estimate') store.getState().goTo('estimate');
  ui.set({ editReturn: null, summaryOpen: true });
  ui.goView(ret);
  return true;
}

/** Wires the behaviour above to a flow store. Returns the unsubscribe function. */
export function watchEdits(store: StoreApi<FlowState>): () => void {
  let busy = false;
  return store.subscribe((s, prev) => {
    if (busy) return;
    busy = true;
    try {
      // a changed answer (not a first one) changed which questions apply → a short note
      if (s.answers !== prev.answers) {
        const { added, removed } = questionChanges(prev.answers, s.answers);
        const changed = Object.keys(s.answers).some((k) => prev.answers[k] !== undefined && JSON.stringify(prev.answers[k]) !== JSON.stringify(s.answers[k]));
        if ((added.length || removed.length) && changed) useUi.getState().set({ notice: BRANCH_NOTE });
      }
      const ret = useUi.getState().editReturn;
      if (!ret) return;
      // the visitor moved on from the question they edited
      const movedOn = (s.stage === 'questions' && prev.stage === 'questions' && s.step > prev.step) || (s.stage === 'brief' && prev.stage === 'questions');
      if (!movedOn) return;
      if (returnFromEdit(store)) return;
      // the change added questions: the first one that still needs an answer
      const open = firstOpenStep(s.answers);
      if (s.stage === 'questions' && open > s.step) store.getState().jumpForward(open);
    } finally {
      busy = false;
    }
  });
}

/** Clears the edit state when the visitor leaves the questionnaire some other way (e.g. a new project). */
export function cancelEdit(): void {
  useUi.getState().set({ editReturn: null });
}
