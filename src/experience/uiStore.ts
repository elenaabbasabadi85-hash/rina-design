import { create } from 'zustand';

/**
 * UI-only state of the 3D experience (not part of the client's answers).
 * The flow itself (answers, stage, step) lives in src/flow/store.ts.
 */

/**
 * Which space the experience runs in. The atrium (RINA-PLAN-v3 §7) is the default;
 * the earlier round room stays available, unchanged, behind `?room=classic`.
 */
export type RoomId = 'atrium' | 'classic';
export function roomFromSearch(search: string): RoomId {
  return new URLSearchParams(search).get('room') === 'classic' ? 'classic' : 'atrium';
}
export const ROOM: RoomId = typeof location === 'undefined' ? 'atrium' : roomFromSearch(location.search);

export type View = 'welcome' | 'questions' | 'brief' | 'portfolio' | 'estimate';

export const VIEW_YAW: Record<View, number> = { welcome: 0, questions: 90, portfolio: 140, brief: 180, estimate: 270 };

export interface Zoom {
  /** Portfolio frame index 0–3 */
  index: number;
  /** 1× … 3× */
  level: number;
}

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;
export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

const MUTE_KEY = 'rina.muted';
export function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}
export function writeMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* private mode etc. — keep the in-memory value */
  }
}

interface UiState {
  fontsReady: boolean;
  panoReady: boolean;
  lang: 'fa' | 'en';
  reducedMotion: boolean;
  /** Which station the camera faces */
  view: View;
  lookUp: boolean;
  zoom: Zoom | null;
  formOpen: boolean;
  muted: boolean;
  /** Sub-step of the location question (A5): which kind the client picked */
  locationKind: 'tehran' | 'province' | null;
  /** Live value of the HTML text/number input, mirrored on the 3D panel */
  draft: string;
  /** Atrium only: section stop (1–3) picked in the station bar while not answering that section */
  navStop: number | null;
  set: (p: Partial<UiState>) => void;
  goView: (v: View, navStop?: number) => void;
  setZoom: (z: Zoom | null) => void;
}

export const useUi = create<UiState>((set) => ({
  fontsReady: false,
  panoReady: false,
  lang: 'fa',
  reducedMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  view: 'welcome',
  lookUp: false,
  zoom: null,
  formOpen: false,
  muted: readMuted(),
  locationKind: null,
  draft: '',
  navStop: null,
  set: (p) => set(p),
  goView: (view, navStop) => set({ view, lookUp: false, zoom: null, navStop: navStop ?? null }),
  setZoom: (zoom) => set({ zoom: zoom ? { ...zoom, level: clampZoom(zoom.level) } : null }),
}));
