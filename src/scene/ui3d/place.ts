import * as THREE from 'three';

/**
 * Where a panel sits around the client (camera at the centre, eye height 1.2 m).
 * angle: station direction in degrees (0° welcome, 90°, 180°, 270°)
 * radius: distance from the centre (m) · y: height of the panel centre (m)
 * offset: sideways shift along the wall (m). Positive = to the viewer's right.
 */
export interface Placement {
  angle: number;
  radius: number;
  y: number;
  offset?: number;
}

export const PANEL_RADIUS = 4.3;
const CENTER = new THREE.Vector3();
const dummy = new THREE.Object3D();

export function placement({ angle, radius, y, offset = 0 }: Placement) {
  const a = (angle * Math.PI) / 180;
  dummy.position.set(Math.sin(a) * radius + Math.cos(a) * offset, y, -Math.cos(a) * radius + Math.sin(a) * offset);
  CENTER.set(0, y, 0);
  dummy.lookAt(CENTER);
  return { position: dummy.position.clone(), quaternion: dummy.quaternion.clone() };
}

/**
 * Horizontal layout for a row of n cards, first card on the reading-start side
 * (right in RTL). Returns the offsets (m) for `placement`.
 */
export function rowOffsets(n: number, cardW: number, gap: number, rtl: boolean): number[] {
  const total = n * cardW + (n - 1) * gap;
  return Array.from({ length: n }, (_, k) => {
    const fromStart = total / 2 - cardW / 2 - k * (cardW + gap);
    // positive offset = viewer's right; RTL starts on the right → positive offsets first
    return rtl ? fromStart : -fromStart;
  });
}

/**
 * Layout for a set of choice cards. Landscape: one row. Portrait phones with more
 * than three options: two rows, so no card falls outside the screen.
 */
export function cardGrid(n: number, portrait: boolean, rtl: boolean, centerY: number) {
  if (!portrait || n <= 3) {
    const w = n <= 2 ? 1.4 : n === 3 ? 1.12 : n === 4 ? 0.96 : n === 5 ? 0.88 : 0.76;
    return { w, h: 0.84, cells: rowOffsets(n, w, 0.07, rtl).map((offset) => ({ offset, y: centerY })) };
  }
  const cols = Math.ceil(n / 2);
  const w = cols <= 2 ? 1.2 : 0.95;
  const h = 0.7;
  const top = rowOffsets(cols, w, 0.07, rtl);
  const bottomCount = n - cols;
  const bottom = rowOffsets(bottomCount, w, 0.07, rtl);
  return {
    w,
    h,
    // vertical gap = horizontal gap (0.07 m): one rhythm for the whole grid
    cells: [...top.map((offset) => ({ offset, y: centerY + (h + 0.07) / 2 })), ...bottom.map((offset) => ({ offset, y: centerY - (h + 0.07) / 2 }))],
  };
}
