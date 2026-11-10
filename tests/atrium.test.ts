import { existsSync } from 'node:fs';
import sharp from 'sharp';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { visibleQuestions, type Answers } from '../src/config/questions';
import { questionStopOf, targetStopOf } from '../src/experience/atrium';
import { roomFromSearch } from '../src/experience/uiStore';
import { createFlowStore } from '../src/flow/store';
import {
  atriumViewAngle,
  CLASSIC_ANGLE,
  atriumViewPitch,
  keepSet,
  panelAngle,
  panoUrl,
  stationRotation,
  STOPS,
  walkFovFactor,
  walkMix,
} from '../src/scene/atrium/stops';
import { placement } from '../src/scene/ui3d/place';
import { GALLERY_CAMERA, galleryFrames, galleryView, PAINTED_T, PAINTED_Z, toLocal } from '../src/scene/atrium/gallery';
import { sectionProgress } from '../src/flow/store';
import scenarios from './scenarios.json';

describe('atrium stops (RINA-PLAN-v3 §7)', () => {
  it('six stops face the atrium centre: yaw = atan2(−bx, −by)', () => {
    expect(STOPS.map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
    expect(STOPS.map((s) => Math.round(s.angle))).toEqual([0, -18, 144, -54, 126, -36]);
  });

  it('every stop has a 4096×2048 panorama in public/', async () => {
    for (let i = 0; i < STOPS.length; i++) {
      const file = `public${panoUrl(i)}`;
      expect(existsSync(file), file).toBe(true);
      const m = await sharp(file).metadata();
      expect([m.width, m.height], file).toEqual([4096, 2048]);
    }
  });

  it('a station built at its classic angle lands, rotated, exactly at its stop panel angle', () => {
    const stations = ['welcome', 'questions', 'brief', 'estimate'] as const;
    for (const st of stations) {
      for (let stop = 0; stop < STOPS.length; stop++) {
        const built = placement({ angle: CLASSIC_ANGLE[st], radius: 4.3, y: 1.5, offset: 0.7 });
        const want = placement({ angle: panelAngle(stop), radius: 4.3, y: 1.5, offset: 0.7 });
        const g = new THREE.Object3D();
        g.rotation.y = stationRotation(st, stop);
        g.updateMatrixWorld();
        const p = built.position.clone().applyMatrix4(g.matrixWorld);
        expect(p.distanceTo(want.position)).toBeLessThan(1e-9);
        const q = g.quaternion.clone().multiply(built.quaternion);
        expect(q.angleTo(want.quaternion)).toBeLessThan(1e-6);
      }
    }
  });

  it('panels sit ~4.3 m in front of the camera at the stop yaw', () => {
    const p = placement({ angle: STOPS[3]!.angle, radius: 4.3, y: 1.2 }).position;
    const cam = new THREE.PerspectiveCamera();
    cam.rotation.set(0, (-STOPS[3]!.angle * Math.PI) / 180, 0);
    const fwd = new THREE.Vector3(0, 0, -1).applyEuler(cam.rotation);
    expect(fwd.multiplyScalar(4.3).distanceTo(p.setY(0))).toBeLessThan(1e-9);
  });

  it('s2–s6 panels turn off the tree (20–25°; the s5 brief 40–45° onto the white wall); s1 still faces it', () => {
    expect(STOPS[0]!.offset).toBe(0);
    for (const s of STOPS.slice(1)) {
      const [lo, hi] = s.id === 's5' ? [40, 45] : [20, 25];
      expect(Math.abs(s.offset)).toSatisfy((d: number) => d >= lo && d <= hi);
    }
    expect(atriumViewAngle('brief', 4)).toBeCloseTo(panelAngle(4));
    expect(atriumViewAngle('estimate', 5)).toBeCloseTo(panelAngle(5));
    expect(atriumViewAngle('questions', 2)).toBeCloseTo(panelAngle(2));
  });

  it('s2–s6 look 3–5° higher (less handrail); s1 unchanged', () => {
    expect(atriumViewPitch('welcome', 0)).toBe(0);
    for (let i = 1; i < 6; i++) {
      const deg = (atriumViewPitch(i === 4 ? 'brief' : 'questions', i) * 180) / Math.PI;
      expect(deg).toBeGreaterThanOrEqual(3);
      expect(deg).toBeLessThanOrEqual(5);
    }
  });

  it('keeps only previous, current and next panoramas', () => {
    expect(keepSet(0)).toEqual([0, 1]);
    expect(keepSet(3)).toEqual([2, 3, 4]);
    expect(keepSet(5)).toEqual([4, 5]);
  });

  it('walk: FOV 66 → 50 → 66, crossfade in the middle', () => {
    expect(walkFovFactor(0) * 66).toBeCloseTo(66);
    expect(walkFovFactor(0.5) * 66).toBeCloseTo(50);
    expect(walkFovFactor(1) * 66).toBeCloseTo(66);
    for (let k = 0; k <= 1; k += 0.05) expect(walkFovFactor(k) * 66).toBeGreaterThanOrEqual(50 - 1e-9);
    expect(walkMix(0.3)).toBe(0);
    expect(walkMix(0.5)).toBeCloseTo(0.5);
    expect(walkMix(0.7)).toBe(1);
  });

  it('atrium is the default room; the round room stays behind ?room=classic', () => {
    expect(roomFromSearch('')).toBe('atrium');
    expect(roomFromSearch('?debug')).toBe('atrium');
    expect(roomFromSearch('?room=classic')).toBe('classic');
    expect(roomFromSearch('?debug&room=classic')).toBe('classic');
  });
});

describe('s5 portfolio on the ramp wall', () => {
  it('uses the s5 camera', () => expect([...GALLERY_CAMERA]).toEqual([...STOPS[4]!.b]));

  it('one frame sits exactly over the painted gallery frame of the panorama', () => {
    const r = 9.6 - 0.1;
    const want = new THREE.Vector3(-Math.sin(PAINTED_T) * r - GALLERY_CAMERA[0], PAINTED_Z - GALLERY_CAMERA[2] + 1.2, -(Math.cos(PAINTED_T) * r - GALLERY_CAMERA[1]));
    expect(galleryFrames(true).some((f) => f.position.distanceTo(want) < 1e-9)).toBe(true);
    expect(galleryFrames(false).some((f) => f.position.distanceTo(want) < 1e-9)).toBe(true);
  });

  it('frames face the camera side and fit in one view (2×2, reading-start column first)', () => {
    const eye = new THREE.Vector3(0, 1.2, 0);
    const v = galleryView();
    const fwd = new THREE.Vector3(Math.sin((v.angle * Math.PI) / 180), 0, -Math.cos((v.angle * Math.PI) / 180));
    for (const f of galleryFrames(true)) {
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(f.quaternion);
      const toEye = eye.clone().sub(f.position).normalize();
      expect(n.dot(toEye)).toBeGreaterThan(0.3); // visible from the front
      const d = f.position.clone().sub(eye);
      const off = (Math.acos(new THREE.Vector3(d.x, 0, d.z).normalize().dot(fwd)) * 180) / Math.PI;
      expect(off).toBeLessThan(25); // inside a 66° view
    }
    const [a, b] = galleryFrames(true);
    const ang = (p: THREE.Vector3) => Math.atan2(p.x, -p.z);
    expect(ang(a!.position)).toBeGreaterThan(ang(b!.position)); // RTL: index 0 on the viewer's right
    expect(galleryFrames(true)[2]!.position.y).toBeLessThan(a!.position.y); // second row lower
  });

  it('toLocal undoes the station rotation', () => {
    const f = galleryFrames(true)[0]!;
    const local = toLocal(f, 0.9);
    const g = new THREE.Object3D();
    g.rotation.y = 0.9;
    g.updateMatrixWorld();
    expect(local.position.clone().applyMatrix4(g.matrixWorld).distanceTo(f.position)).toBeLessThan(1e-9);
    expect(g.quaternion.clone().multiply(local.quaternion).angleTo(f.quaternion)).toBeLessThan(1e-6);
  });
});

describe('section progress ("بخش N از ۴ • سؤال X از Y")', () => {
  it('counts per section, restarting at 1 in each section', () => {
    for (const sc of scenarios as { answers: Answers }[]) {
      const qs = visibleQuestions(sc.answers);
      const seen = new Map<string, number>();
      qs.forEach((q, step) => {
        const p = sectionProgress({ answers: sc.answers, step })!;
        const k = (seen.get(q.section) ?? 0) + 1;
        seen.set(q.section, k);
        expect(p).toMatchObject({ section: q.section, sectionIndex: 'ABCD'.indexOf(q.section) + 1, sections: 4, step: k });
        expect(p.total).toBe(qs.filter((x) => x.section === q.section).length);
      });
    }
  });

  it('first screen already shows a typical section A length', () => {
    const p = sectionProgress({ answers: {}, step: 0 })!;
    expect(p).toMatchObject({ sectionIndex: 1, step: 1 });
    expect(p.total).toBeGreaterThan(3);
  });
});

describe('atrium routing: sections → stops', () => {
  it('section A → s2, B → s3, C and D → s4 for every scenario', () => {
    for (const sc of scenarios as { answers: Answers }[]) {
      const qs = visibleQuestions(sc.answers);
      qs.forEach((q, step) => {
        const stop = questionStopOf({ stage: 'questions', answers: sc.answers, step }, null);
        expect(stop).toBe({ A: 1, B: 2, C: 3, D: 3 }[q.section]);
      });
    }
  });

  it('views map to their stops; outside the questionnaire the bar choice wins', () => {
    const flow = { stage: 'brief' as const, answers: {}, step: 0 };
    expect(targetStopOf('welcome', flow, null)).toBe(0);
    expect(targetStopOf('questions', flow, null)).toBe(1);
    expect(targetStopOf('questions', flow, 3)).toBe(3);
    expect(targetStopOf('brief', flow, null)).toBe(4);
    expect(targetStopOf('portfolio', flow, null)).toBe(4);
    expect(targetStopOf('estimate', flow, null)).toBe(5);
  });
});

describe('flow: jumpBack (station bar → earlier section)', () => {
  it('only goes backwards, only while answering', () => {
    const store = createFlowStore({ persist: false });
    const s = () => store.getState();
    expect(s().jumpBack(0)).toBe(false); // welcome
    s().start();
    s().answer('A1', 'interior_design');
    s().next();
    s().answer('A2', 'apartment');
    s().next();
    expect(s().step).toBe(2);
    expect(s().jumpBack(2)).toBe(false); // not backwards
    expect(s().jumpBack(5)).toBe(false);
    expect(s().jumpBack(-1)).toBe(false);
    expect(s().jumpBack(0)).toBe(true);
    expect(s().step).toBe(0);
    expect(s().answers.A2).toBe('apartment'); // answers kept
  });
});
