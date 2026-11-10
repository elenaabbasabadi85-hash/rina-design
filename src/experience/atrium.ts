import { create, useStore } from 'zustand';
import { currentQuestion, type FlowState } from '../flow/store';
import { SECTION_STOP, stopForView } from '../scene/atrium/stops';
import { flowStore } from './flow';
import { useUi } from './uiStore';

/**
 * Atrium state (RINA-PLAN-v3 §7).
 * target: the stop the client should stand at (derived from view + current section).
 * shown: the stop whose panorama is fully on screen; its panels are visible when not walking.
 */
interface AtriumState {
  shown: number;
  walking: boolean;
  set: (p: Partial<Omit<AtriumState, 'set'>>) => void;
}

export const useAtrium = create<AtriumState>((set) => ({ shown: 0, walking: false, set: (p) => set(p) }));

/**
 * Per-frame values for the camera (not React state on purpose).
 * k: walk progress 0…1, null when standing. heading: the stop the camera faces — it only
 * switches to a new stop when the walk itself starts (after its panorama has loaded).
 */
export const walk: { k: number | null; heading: number } = { k: null, heading: 0 };

/** Stop of the questionnaire station: the current section while answering, else the stop picked in the bar. */
export function questionStopOf(flow: Pick<FlowState, 'stage' | 'answers' | 'step'>, navStop: number | null): number {
  if (flow.stage === 'questions') {
    const q = currentQuestion(flow);
    if (q) return SECTION_STOP[q.section];
  }
  return navStop ?? 1;
}

export function targetStopOf(view: Parameters<typeof stopForView>[0], flow: Pick<FlowState, 'stage' | 'answers' | 'step'>, navStop: number | null) {
  return stopForView(view, questionStopOf(flow, navStop));
}

export function useQuestionStop(): number {
  const navStop = useUi((s) => s.navStop);
  return useStore(flowStore, (f) => questionStopOf(f, navStop));
}

export function useTargetStop(): number {
  const view = useUi((s) => s.view);
  const navStop = useUi((s) => s.navStop);
  return useStore(flowStore, (f) => targetStopOf(view, f, navStop));
}
