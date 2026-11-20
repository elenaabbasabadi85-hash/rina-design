import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { CHORD_SECONDS, CHORDS, FADE_OUT_S, FILE_VOLUME, MUSIC_SRC, MUSIC_VOLUME, XFADE_S } from '../src/experience/audio';
import { backTarget, type BackState } from '../src/experience/backGesture';
import { MAX_TEXTURE_SIDE, textureScale } from '../src/scene/ui3d/GlassPanel';

/** Feedback 1 (Azar 1405): calmer music, Back inside the space, sharper 3D buttons */

const semis = (f: number) => Math.round(12 * Math.log2(f / 440)) + 69; // MIDI note number

describe('ambient music', () => {
  it('only plays major triads', () => {
    for (const chord of CHORDS) {
      const pcs = new Set(chord.map((f) => semis(f) % 12));
      const root = [...pcs].find((r) => [...pcs].every((p) => [0, 4, 7].includes((p - r + 12) % 12)));
      expect(root, `chord ${chord.join(' ')}`).toBeDefined();
      expect(pcs.has((root! + 4) % 12), 'has its major third').toBe(true);
    }
  });

  it('stays low and soft: nothing above E4, about half the earlier volume', () => {
    expect(Math.max(...CHORDS.flat())).toBeLessThan(340);
    expect(MUSIC_VOLUME).toBeCloseTo(0.125, 3);
  });

  it('moves slowly and fades out over about 1.5 s', () => {
    expect(CHORD_SECONDS).toBeGreaterThanOrEqual(10);
    expect(FADE_OUT_S).toBeCloseTo(1.5, 1);
  });

  it('keeps the MUSIC_SRC switch for a real file', () => {
    expect(MUSIC_SRC === null || typeof MUSIC_SRC === 'string').toBe(true);
  });

  it('plays public/audio/ambient.mp3, softly, with a crossfaded loop', () => {
    expect(MUSIC_SRC).toBe('/audio/ambient.mp3');
    const file = 'public' + MUSIC_SRC;
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(2_000_000);
    expect(FILE_VOLUME).toBeGreaterThan(0);
    expect(FILE_VOLUME).toBeLessThanOrEqual(MUSIC_VOLUME);
    expect(XFADE_S).toBeGreaterThanOrEqual(2);
    expect(XFADE_S).toBeLessThanOrEqual(8);
  });
});

describe('Back inside the space', () => {
  const none: BackState = { zoom: null, formOpen: false, summaryOpen: false, viewProject: null, projectsOpen: false, lookUp: false, view: 'brief', folderOpen: false };

  it('leaves the space only when nothing is open', () => {
    expect(backTarget(none)).toBeNull();
    expect(backTarget({ ...none, view: 'estimate' })).toBeNull();
  });

  it('closes the portfolio back to the brief', () => {
    expect(backTarget({ ...none, view: 'portfolio' })).toBe('portfolio');
  });

  it('closes the topmost thing first', () => {
    expect(backTarget({ ...none, view: 'portfolio', zoom: { index: 0, level: 1 } })).toBe('zoom');
    expect(backTarget({ ...none, formOpen: true, folderOpen: true })).toBe('form');
    expect(backTarget({ ...none, viewProject: 'p1', projectsOpen: true })).toBe('projectView');
    expect(backTarget({ ...none, projectsOpen: true })).toBe('projects');
    expect(backTarget({ ...none, summaryOpen: true })).toBe('summary');
    expect(backTarget({ ...none, folderOpen: true, lookUp: true })).toBe('folder');
    expect(backTarget({ ...none, lookUp: true })).toBe('lookUp');
  });
});

describe('panel texture resolution', () => {
  it('follows the pixel ratio, capped at 2×', () => {
    expect(textureScale(234, 99, 1)).toBe(1);
    expect(textureScale(234, 99, 1.5)).toBe(1.5);
    expect(textureScale(234, 99, 2)).toBe(2);
    expect(textureScale(234, 99, 3)).toBe(2);
  });

  it('never goes below 1× and keeps big textures under the size cap', () => {
    expect(textureScale(234, 99, 0.8)).toBe(1);
    expect(textureScale(1440, 900, 2) * 1440).toBeLessThanOrEqual(MAX_TEXTURE_SIDE);
    expect(textureScale(3000, 900, 2)).toBe(1);
  });
});
