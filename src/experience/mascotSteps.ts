import type { SectionId } from '../config/questions';
import type { Stage } from '../flow/store';
import type { View } from './uiStore';

/** The guide's five poses = the files public/mascot/<pose>.webp */
export const MASCOT_POSES = ['hello', 'thinking', 'pointing', 'happy', 'bye'] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];

/** One line of the guide per step of the path; the text is i18n `experience.mascot.<id>.line` */
export const MASCOT_STEPS = ['welcome', 'project', 'life', 'taste', 'brief', 'estimate', 'done'] as const;
export type MascotStep = (typeof MASCOT_STEPS)[number];

export const MASCOT_POSE: Record<MascotStep, MascotPose> = {
  welcome: 'hello',
  project: 'pointing',
  life: 'thinking',
  taste: 'thinking',
  brief: 'pointing',
  estimate: 'happy',
  done: 'bye',
};

const SECTION_STEP: Record<SectionId, MascotStep> = { A: 'project', B: 'life', C: 'taste', D: 'taste' };

/** Which step the guide speaks for, from what the visitor is looking at */
export function mascotStep(view: View, stage: Stage, section: SectionId | undefined): MascotStep {
  switch (view) {
    case 'welcome':
      return 'welcome';
    case 'questions':
      return SECTION_STEP[section ?? 'A'];
    case 'brief':
    case 'portfolio':
      return 'brief';
    case 'estimate':
      return stage === 'done' ? 'done' : 'estimate';
  }
}
