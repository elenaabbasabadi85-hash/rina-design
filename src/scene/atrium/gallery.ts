import * as THREE from 'three';

/**
 * Portfolio on the ramp wall at s5 (Guggenheim idea): four frames hung on the real wall of the
 * Blender scene, so they register with the s5 panorama (the camera only rotates, and the panorama
 * was rendered from exactly this point). Geometry from scripts/blender/build_atrium.py.
 */
const R_WALL = 9.6;
const PITCH = 4.3;
const TURNS = 2.75;
const zAt = (t: number) => (PITCH * t) / (2 * Math.PI);
const polar = (r: number, t: number, z: number): [number, number, number] => [-Math.sin(t) * r, Math.cos(t) * r, z];

export const GALLERY_STOP = 4;
/** Blender camera of s5 (same as STOPS[4].b; checked by tests) */
export const GALLERY_CAMERA: readonly [number, number, number] = [-5.987, 4.35, 10.845];
const EYE_Y = 1.2;

/** Painted gallery frame no. 9 — the one facing s5. Our top-left frame (as seen) covers it exactly. */
export const PAINTED_T = 0.35 + (9 * (TURNS * 2 * Math.PI - 0.7)) / 11;
export const PAINTED_Z = zAt(PAINTED_T) + 1.75;
/** 1.6 m along the wall between the two columns; second row 1.05 m lower */
const STEP = 1.6 / (R_WALL - 0.04);
const ROW_GAP = 1.05;
/** Our frame (with walnut border) is a little larger than the painted one (1.25 × 0.9 m) */
export const WALL_FRAME = { w: 1.3, h: 0.95 };

export interface Pose {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
}

/** Blender point → three.js world (camera at the eye, x = bx, z = −by). */
export function blenderToThree(p: readonly number[], cam: readonly number[] = GALLERY_CAMERA) {
  return new THREE.Vector3(p[0]! - cam[0]!, p[2]! - cam[2]! + EYE_Y, -(p[1]! - cam[1]!));
}

const Z = new THREE.Vector3(0, 0, 1);

/** A plane hanging on the wall at ramp angle t and height z, facing the atrium axis. */
function wallPose(t: number, z: number, inset = 0.1): Pose {
  const position = blenderToThree(polar(R_WALL - inset, t, z));
  const inward = new THREE.Vector3(Math.sin(t), 0, Math.cos(t)); // Blender (sin t, −cos t, 0) in three.js
  return { position, quaternion: new THREE.Quaternion().setFromUnitVectors(Z, inward) };
}

/**
 * The four frames in portfolio order: index 0 is top on the reading-start side (right in RTL).
 * The column nearer the camera (smaller t) is on the viewer's right.
 */
export function galleryFrames(rtl: boolean): Pose[] {
  const right = PAINTED_T - STEP;
  const left = PAINTED_T;
  const cols = rtl ? [right, left] : [left, right];
  const top = (t: number) => zAt(t) - zAt(PAINTED_T) + PAINTED_Z;
  return [0, 1, 2, 3].map((i) => {
    const t = cols[i % 2]!;
    return wallPose(t, top(t) - (i >= 2 ? ROW_GAP : 0));
  });
}

const angleOf = (v: THREE.Vector3) => (Math.atan2(v.x, -v.z) * 180) / Math.PI;

/** Camera direction for the portfolio: towards the middle of the four frames. */
export function galleryView(): { angle: number; pitch: number } {
  const c = new THREE.Vector3();
  for (const f of galleryFrames(true)) c.add(f.position);
  c.multiplyScalar(1 / 4);
  return { angle: angleOf(c), pitch: Math.atan2(c.y - EYE_Y, Math.hypot(c.x, c.z)) };
}

/** Angles (degrees) just outside the frames, for the "more" / "back to brief" buttons. */
export function galleryButtonAngles(): { right: number; left: number } {
  const f = galleryFrames(true);
  const edge = (p: THREE.Vector3) => (Math.atan(WALL_FRAME.w / 2 / Math.hypot(p.x, p.z)) * 180) / Math.PI;
  return { right: angleOf(f[0]!.position) + edge(f[0]!.position) + 9, left: angleOf(f[1]!.position) - edge(f[1]!.position) - 9 };
}

const UP = new THREE.Vector3(0, 1, 0);
/** World pose → local pose inside a station group rotated by `rotationY`. */
export function toLocal(p: Pose, rotationY: number): Pose {
  const inv = new THREE.Quaternion().setFromAxisAngle(UP, -rotationY);
  return { position: p.position.clone().applyAxisAngle(UP, -rotationY), quaternion: inv.multiply(p.quaternion) };
}
