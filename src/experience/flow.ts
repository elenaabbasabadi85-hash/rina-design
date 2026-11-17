import { useStore } from 'zustand';
import { createFlowStore, type FlowEvent, type FlowState, type Stage } from '../flow/store';
import { cancelEdit, watchEdits } from './editSession';
import { projectsStore, type FlowSnapshot } from './projects';
import { useUi, type View } from './uiStore';

/**
 * The one flow store of the running experience.
 * Anonymous events are only collected here; phase 3 posts them to api/events.
 */
const pending: FlowEvent[] = [];
export const takeFlowEvents = () => pending.splice(0, pending.length);

export const flowStore = createFlowStore({
  onEvent: (e) => {
    pending.push(e);
    if (pending.length > 200) pending.shift();
  },
});

export function useFlow<T>(selector: (s: FlowState) => T): T {
  return useStore(flowStore, selector);
}

export const STAGE_VIEW: Record<Stage, View> = {
  welcome: 'welcome',
  questions: 'questions',
  brief: 'brief',
  estimate: 'estimate',
  form: 'estimate',
  done: 'estimate',
};

// The camera follows the flow: whenever the stage changes, turn to its station.
flowStore.subscribe((s, prev) => {
  if (s.stage !== prev.stage) useUi.getState().goView(STAGE_VIEW[s.stage]);
});

// Changing answers: the return to the summary after an edit, and the «questions changed» note
watchEdits(flowStore);

// ------------------------------------------------------------------ projects of this visit

export const snapshotOf = (s: FlowState): FlowSnapshot => ({ stage: s.stage, answers: s.answers, step: s.step, tier: s.tier, analysis: s.analysis, furthest: s.furthest });

// the current project always mirrors the questionnaire
projectsStore.sync(snapshotOf(flowStore.getState()));
flowStore.subscribe((s) => projectsStore.sync(snapshotOf(s)));

function load(snapshot: FlowSnapshot) {
  cancelEdit();
  useUi.getState().set({ formOpen: false, summaryOpen: false, projectsOpen: false, viewProject: null, locationKind: null, draft: '', notice: null });
  flowStore.setState(snapshot);
}

/** «ثبت پروژه‌ی جدید»: keeps this project (a draft unless it was sent) and starts a fresh questionnaire */
export function startAnotherProject(): void {
  load(projectsStore.startNew(snapshotOf(flowStore.getState())));
  flowStore.getState().start();
  useUi.getState().goView('questions');
}

/** Continues a draft of this visit where it was left */
export function openProject(id: string): boolean {
  const snapshot = projectsStore.open(id, snapshotOf(flowStore.getState()));
  if (!snapshot) return false;
  load(snapshot);
  useUi.getState().goView(STAGE_VIEW[snapshot.stage]);
  return true;
}
