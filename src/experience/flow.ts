import { useStore } from 'zustand';
import { createFlowStore, type FlowEvent, type FlowState, type Stage } from '../flow/store';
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
