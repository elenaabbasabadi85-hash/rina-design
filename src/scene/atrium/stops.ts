import type { SectionId } from '../../config/questions';
import type { View } from '../../experience/uiStore';
import { GALLERY_STOP, galleryView } from './gallery';

/**
 * Guggenheim-style atrium (RINA-PLAN-v3 §7): six stops on the spiral ramp, one
 * 4096×2048 Cycles panorama each. `b` is the Blender camera position (x, y, z; Z up).
 * Every render has Blender +Y in its centre column; three.js: x = bx, z = −by.
 */
export interface Stop {
  id: 's1' | 's2' | 's3' | 's4' | 's5' | 's6';
  b: readonly [number, number, number];
  /** Direction from the stop towards the atrium centre, in `placement` degrees (camera yaw = −angle). */
  angle: number;
  /**
   * Turn (degrees, + = viewer's right) from the centre to where the panels sit, so they stand against the
   * white wall / open air instead of the tree trunk; the tree stays at the edge of the frame. Picked per stop
   * from the panoramas (RINA-PLAN-v3 §7 polish).
   */
  offset: number;
  /** Extra camera pitch (degrees, up) so the walnut handrail takes less of the bottom of the screen */
  pitch: number;
}

const RAW: Omit<Stop, 'angle'>[] = [
  { id: 's1', b: [0.0, -4.4, 1.6], offset: 0, pitch: 0 }, // welcome, beside the tree
  { id: 's2', b: [2.287, -7.038, 3.965], offset: 25, pitch: 4 }, // section A — open floor and wall on the right
  { id: 's3', b: [-4.35, 5.987, 6.33], offset: -25, pitch: 4 }, // section B — plain wall on the left
  { id: 's4', b: [5.987, -4.35, 8.695], offset: 25, pitch: 4 }, // sections C + D — wall on the right
  { id: 's5', b: [-5.987, 4.35, 10.845], offset: -65, pitch: 4 }, // brief (densest text) clear of the foliage, on the white wall; portfolio on the ramp wall
  { id: 's6', b: [4.35, -5.987, 12.78], offset: 25, pitch: 4 }, // estimate + form (top balcony)
];

/** yaw = atan2(−bx, −by): face the atrium centre. */
export const stopAngle = (b: readonly number[]) => (Math.atan2(-b[0]!, -b[1]!) * 180) / Math.PI + 0; // + 0: no −0 for s1

export const STOPS: readonly Stop[] = RAW.map((s) => ({ ...s, angle: stopAngle(s.b) }));
/** Where a stop's panels stand (degrees): towards the centre, turned by the stop's offset. */
export const panelAngle = (stop: number) => STOPS[stop]!.angle + STOPS[stop]!.offset;
export const STOP_COUNT = STOPS.length;
export const panoUrl = (i: number) => `/scene/atrium/pano-${STOPS[i]!.id}.jpg`;

/** The panorama's centre column is Blender +Y; in the shader that is a −π/2 turn. */
export const PANO_ROTATION = -Math.PI / 2;

/** Walk between stops (§7): FOV 66 → 50 → 66 with a crossfade in the middle. */
export const WALK_SECONDS = 1.6;
export const WALK_FOV_MIN = 50;
export const WALK_FOV_BASE = 66;

export const SECTION_STOP: Record<SectionId, number> = { A: 1, B: 2, C: 3, D: 3 };

/** Stop for the station the camera faces. `questionStop` is the stop of the current section (1–3). */
export function stopForView(view: View, questionStop: number): number {
  switch (view) {
    case 'welcome':
      return 0;
    case 'questions':
      return questionStop;
    case 'brief':
    case 'portfolio':
      return 4;
    case 'estimate':
      return 5;
  }
}

/** Angle (degrees) each station uses in the classic round room; the atrium rotates it onto its stop. */
export const CLASSIC_ANGLE: Record<View, number> = { welcome: 0, questions: 90, portfolio: 140, brief: 180, estimate: 270 };

/** Station a view's panels belong to (the portfolio lives in the brief station). */
export const STATION_OF: Record<View, 'welcome' | 'questions' | 'brief' | 'estimate'> = {
  welcome: 'welcome',
  questions: 'questions',
  brief: 'brief',
  portfolio: 'brief',
  estimate: 'estimate',
};

/**
 * Group rotation (radians, about Y) that moves a station built at its classic angle onto `stop`.
 * `placement` puts angle a at (sin a, −cos a); rotation.y = θ maps angle a → a − θ.
 */
export function stationRotation(station: 'welcome' | 'questions' | 'brief' | 'estimate', stop: number): number {
  return ((CLASSIC_ANGLE[station] - panelAngle(stop)) * Math.PI) / 180;
}

/** Angle (degrees) the camera faces for a view at a stop. The portfolio hangs on the ramp wall at s5 (gallery.ts). */
export function atriumViewAngle(view: View, stop: number): number {
  if (view === 'portfolio' && stop === GALLERY_STOP) return galleryView().angle;
  return CLASSIC_ANGLE[view] - CLASSIC_ANGLE[STATION_OF[view]] + panelAngle(stop);
}

/** Camera pitch (radians) for a view at a stop, before look-up / drag. */
export function atriumViewPitch(view: View, stop: number): number {
  if (view === 'portfolio' && stop === GALLERY_STOP) return galleryView().pitch;
  return ((STOPS[stop]!.pitch) * Math.PI) / 180;
}

/** Panoramas kept in memory at a stop: previous, current and next (§7, ~45 MB GPU each on the Surface). */
export function keepSet(stop: number): number[] {
  return [stop - 1, stop, stop + 1].filter((i) => i >= 0 && i < STOP_COUNT);
}

/** FOV at walk progress k ∈ [0, 1] (narrow towards the middle = "stepping forward"), as a factor of the base FOV. */
export function walkFovFactor(k: number): number {
  const fov = k < 0.5 ? WALK_FOV_BASE - (WALK_FOV_BASE - WALK_FOV_MIN) * Math.sin(k * Math.PI) : WALK_FOV_MIN + (WALK_FOV_BASE - WALK_FOV_MIN) * (1 - Math.cos((k - 0.5) * Math.PI));
  return fov / WALK_FOV_BASE;
}

/** Crossfade amount at walk progress k: smoothstep over the middle 40 %. */
export function walkMix(k: number): number {
  const m = Math.min(1, Math.max(0, (k - 0.3) / 0.4));
  return m * m * (3 - 2 * m);
}
