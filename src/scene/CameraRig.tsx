import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { walk } from '../experience/atrium';
import { clampZoom, ROOM, useUi, VIEW_YAW } from '../experience/uiStore';
import { galleryFrames } from './atrium/gallery';
import { atriumViewAngle, atriumViewPitch, walkFovFactor } from './atrium/stops';
import { PORTFOLIO_FRAMES } from './stations/portfolioLayout';
import { placement } from './ui3d/place';

/** Eye position of the seated client (RINA-PLAN-v3 §2). Only rotation, never translation. */
export const EYE = new THREE.Vector3(0, 1.2, 0);
const BASE_FOV = 66;
const DEG = Math.PI / 180;

/** Vertical FOV that keeps ≥ 52° horizontally on portrait phones (the widest panel, 3.3 m at 4.3 m, needs ~42°). */
export function fovFor(aspect: number): number {
  const minHorizontal = 52 * DEG;
  const needed = 2 * Math.atan(Math.tan(minHorizontal / 2) / aspect) / DEG;
  return Math.min(100, Math.max(BASE_FOV, needed));
}

/** Shortest-path target angle (radians) from the current angle. */
export function nearestAngle(current: number, target: number): number {
  let t = target;
  while (t - current > Math.PI) t -= 2 * Math.PI;
  while (t - current < -Math.PI) t += 2 * Math.PI;
  return t;
}

export function CameraRig() {
  const { camera, gl, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const s = useRef({ yaw: 0, yawT: 0, pitch: 0.02, pitchT: 0.02, dragY: 0, dragP: 0, mx: 0, my: 0, fov: BASE_FOV });
  const down = useRef<{ x: number; y: number; dy: number; dp: number } | null>(null);
  const pinch = useRef<{ ids: Map<number, { x: number; y: number }>; d0: number; z0: number }>({ ids: new Map(), d0: 0, z0: 1 });

  useEffect(() => {
    cam.position.copy(EYE);
    cam.rotation.order = 'YXZ';
  }, [cam]);

  // pointer: drag to look around, mouse parallax, pinch to zoom (zoom only at the portfolio)
  useEffect(() => {
    const el = gl.domElement;
    const onDown = (e: PointerEvent) => {
      pinch.current.ids.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch.current.ids.size === 2) {
        const [a, b] = [...pinch.current.ids.values()];
        pinch.current.d0 = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        pinch.current.z0 = useUi.getState().zoom?.level ?? 1;
        down.current = null;
        return;
      }
      down.current = { x: e.clientX, y: e.clientY, dy: s.current.dragY, dp: s.current.dragP };
    };
    const onMove = (e: PointerEvent) => {
      const st = s.current;
      st.mx = e.clientX / window.innerWidth - 0.5;
      st.my = e.clientY / window.innerHeight - 0.5;
      if (pinch.current.ids.has(e.pointerId)) pinch.current.ids.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const ui = useUi.getState();
      if (pinch.current.ids.size === 2 && ui.zoom) {
        const [a, b] = [...pinch.current.ids.values()];
        const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (pinch.current.d0 > 0) ui.setZoom({ ...ui.zoom, level: clampZoom(pinch.current.z0 * (d / pinch.current.d0)) });
        return;
      }
      const d0 = down.current;
      if (!d0) return;
      const dx = e.clientX - d0.x;
      const dy = e.clientY - d0.y;
      const k = ui.zoom ? 0.0015 / ui.zoom.level : 0.004;
      st.dragY = d0.dy + dx * k;
      st.dragP = Math.max(-0.5, Math.min(0.9, d0.dp + dy * k));
      if (Math.hypot(dx, dy) > 6) el.style.cursor = 'grabbing';
    };
    const onUp = (e: PointerEvent) => {
      pinch.current.ids.delete(e.pointerId);
      down.current = null;
      el.style.cursor = '';
    };
    const onLeave = () => {
      s.current.mx = 0;
      s.current.my = 0;
    };
    const onWheel = (e: WheelEvent) => {
      const ui = useUi.getState();
      if (!ui.zoom) return; // scroll does nothing outside the zoomed portfolio
      e.preventDefault();
      ui.setZoom({ ...ui.zoom, level: clampZoom(ui.zoom.level * (e.deltaY < 0 ? 1.12 : 1 / 1.12)) });
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const st = s.current;
    const ui = useUi.getState();
    const speed = ui.reducedMotion ? 12 : 2.6;

    let yawTarget: number;
    let pitchTarget: number;
    let fovTarget = fovFor(size.width / size.height);
    if (ui.zoom) {
      // aim at the zoomed portfolio frame
      const f = PORTFOLIO_FRAMES[ui.zoom.index]!;
      const side = ui.lang === 'fa' ? 1 : -1;
      // atrium: the frames hang on the ramp wall at s5 (world positions)
      const pos = ROOM === 'atrium' ? galleryFrames(ui.lang === 'fa')[ui.zoom.index]!.position.clone() : placement({ ...f.at, offset: (f.at.offset ?? 0) * side }).position;
      const p = pos.sub(EYE);
      yawTarget = Math.atan2(-p.x, -p.z);
      pitchTarget = Math.atan2(p.y, Math.hypot(p.x, p.z));
      fovTarget = fovTarget / ui.zoom.level / 1.6;
    } else {
      yawTarget = -(ROOM === 'atrium' ? atriumViewAngle(ui.view, walk.heading) : VIEW_YAW[ui.view]) * DEG;
      pitchTarget = ui.lookUp ? 1.0 : 0.02 + (ROOM === 'atrium' ? atriumViewPitch(ui.view, walk.heading) : 0);
    }
    st.yawT = nearestAngle(st.yaw, yawTarget);
    st.pitchT = pitchTarget;

    const k = Math.min(1, dt * speed);
    st.yaw += (st.yawT - st.yaw) * k;
    st.pitch += (st.pitchT - st.pitch) * k;
    if (walk.k !== null) st.fov = fovTarget * walkFovFactor(walk.k); // atrium walk: narrow, then settle back
    else st.fov += (fovTarget - st.fov) * k;
    if (!down.current) {
      const decay = Math.min(1, dt * 0.8);
      st.dragY *= 1 - decay;
      st.dragP *= 1 - decay;
    }
    const parallax = ui.reducedMotion ? 0 : ui.zoom ? 0.04 : 1;
    cam.rotation.set(st.pitch + st.dragP - st.my * 0.08 * parallax, st.yaw + st.dragY - st.mx * 0.16 * parallax, 0);
    if (Math.abs(cam.fov - st.fov) > 0.01) {
      cam.fov = st.fov;
      cam.updateProjectionMatrix();
    }
  });

  return null;
}
