import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE_IDS, PALETTE_MATERIALS, PALETTES } from '../src/config/palettes';
import { PERSONAS } from '../src/config/personas';
import { QUESTIONS, isValidAnswer } from '../src/config/questions';
import en from '../src/i18n/en.json';
import fa from '../src/i18n/fa.json';

const HEX = /^#[0-9A-F]{6}$/i;

describe('material palettes (C8 / CF6)', () => {
  it('six coordinated palettes, each a board of four materials with a real colour', () => {
    expect(PALETTE_IDS).toHaveLength(6);
    for (const id of PALETTE_IDS) {
      expect(PALETTE_MATERIALS[id]).toHaveLength(4);
      for (const m of PALETTE_MATERIALS[id]) expect(m.hex).toMatch(HEX);
      expect(PALETTES[id]).toEqual(PALETTE_MATERIALS[id].map((m) => m.hex));
    }
  });

  it('covers every colour Elena listed', () => {
    const colours = new Set(PALETTE_IDS.flatMap((id) => PALETTE_MATERIALS[id].map((m) => m.colour)));
    for (const c of ['warm_ivory', 'sand_beige', 'olive_green', 'terracotta', 'deep_burgundy', 'cobalt_blue', 'warm_taupe', 'charcoal', 'champagne_bronze'])
      expect(colours.has(c as never), c).toBe(true);
    // and natural stone tones
    expect([...colours].some((c) => ['light_travertine', 'beige_limestone', 'stone_grey', 'white_marble'].includes(c))).toBe(true);
  });

  it('every palette, material and colour has a name in Persian and English', () => {
    for (const dict of [fa, en] as unknown as Record<string, Record<string, string>>[]) {
      for (const id of PALETTE_IDS) {
        expect(dict.palettes![id], id).toBeTruthy();
        for (const m of PALETTE_MATERIALS[id]) {
          expect(dict.materials![m.kind], m.kind).toBeTruthy();
          expect(dict.colours![m.colour], m.colour).toBeTruthy();
        }
      }
    }
  });

  it('every material has its detail texture in public/assets/materials', () => {
    const src = readFileSync('src/scene/ui3d/materials.ts', 'utf8');
    const tiles = [...src.matchAll(/tile: '([a-z_]+)'/g)].map((m) => m[1]);
    expect(tiles.length).toBeGreaterThanOrEqual(10);
    for (const t of tiles) expect(existsSync(`public/assets/materials/${t}.webp`), t!).toBe(true);
  });

  it('the earlier palette ids still exist (stored requests and persona suggestions stay valid)', () => {
    for (const id of ['warm_neutral', 'contemporary_mono', 'natural_earth', 'deep_jewel']) expect(PALETTE_IDS).toContain(id);
    for (const p of Object.values(PERSONAS)) expect(PALETTE_IDS).toContain(p.palette);
  });

  it('both palette questions accept every palette and nothing else', () => {
    for (const qid of ['C8', 'CF6']) {
      const q = QUESTIONS.find((x) => x.id === qid)!;
      for (const id of PALETTE_IDS) expect(isValidAnswer(q, id)).toBe(true);
      expect(isValidAnswer(q, 'purple')).toBe(false);
    }
  });
});
