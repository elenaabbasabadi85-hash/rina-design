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
  keepSet,
  panoUrl,
  stationRotation,
  STOPS,
  walkFovFactor,
  walkMix,
} from '../src/scene/atrium/stops';
import { placement } from '../src/scene/ui3d/place';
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

  it('a station built at its classic angle lands, rotated, exactly at its stop', () => {
    const stations = ['welcome', 'questions', 'brief', 'estimate'] as const;
    for (const st of stations) {
      for (let stop = 0; stop < STOPS.length; stop++) {
        const built = placement({ angle: CLASSIC_ANGLE[st], radius: 4.3, y: 1.5, offset: 0.7 });
        const want = placement({ angle: STOPS[stop]!.angle, radius: 4.3, y: 1.5, offset: 0.7 });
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

  it('the portfolio keeps its 40° offset from the brief at s5', () => {
    expect(atriumViewAngle('brief', 4)).toBeCloseTo(STOPS[4]!.angle);
    expect(atriumViewAngle('portfolio', 4)).toBeCloseTo(STOPS[4]!.angle - 40);
    expect(atriumViewAngle('estimate', 5)).toBeCloseTo(STOPS[5]!.angle);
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
