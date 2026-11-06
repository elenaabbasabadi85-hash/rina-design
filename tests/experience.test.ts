import { describe, expect, it } from 'vitest';
import { PERSONA_IDS } from '../src/config/personas';
import { SAMPLE_PORTFOLIO, selectPortfolio } from '../src/config/portfolio';
import { QUESTIONS } from '../src/config/questions';
import { clampZoom, readMuted, VIEW_YAW, ZOOM_MAX, ZOOM_MIN } from '../src/experience/uiStore';
import { normalizeMobile, validateLead } from '../src/lead/validate';
import { fovFor, nearestAngle } from '../src/scene/CameraRig';
import { PAIR_ART, ART } from '../src/scene/ui3d/art';
import { cardGrid, rowOffsets } from '../src/scene/ui3d/place';
import en from '../src/i18n/en.json';
import fa from '../src/i18n/fa.json';

describe('lead form validation (FR-7)', () => {
  it.each([
    ['09121234567', '09121234567'],
    ['۰۹۱۲۱۲۳۴۵۶۷', '09121234567'],
    ['+989121234567', '09121234567'],
    ['00989121234567', '09121234567'],
    ['9121234567', '09121234567'],
    ['0912-123-4567', '09121234567'],
    ['۰۹۱۲ ۱۲۳ ۴۵۶۷', '09121234567'],
  ])('mobile %s → %s', (input, out) => expect(normalizeMobile(input)).toBe(out));

  it.each(['', '0212345678', '0812345678', '091212345', '091212345678', 'abc'])('rejects mobile %j', (m) =>
    expect(normalizeMobile(m)).toBeNull(),
  );

  const base = { name: 'الینا', mobile: '۰۹۱۲۱۲۳۴۵۶۷', consent: true as const };
  it('accepts a minimal valid lead and normalises it', () => {
    const r = validateLead(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lead).toMatchObject({ name: 'الینا', mobile: '09121234567', bestTime: 'any', notes: '' });
  });
  it('requires consent', () => {
    const r = validateLead({ ...base, consent: false as unknown as true });
    expect(r.ok ? {} : r.errors).toEqual({ consent: true });
  });
  it('reports every bad field', () => {
    const r = validateLead({ name: 'a', mobile: '123', email: 'not-an-email', consent: true });
    expect(r.ok ? {} : r.errors).toEqual({ name: true, mobile: true, email: true });
  });
  it('empty optional email is fine; notes are capped at 500', () => {
    expect(validateLead({ ...base, email: '' }).ok).toBe(true);
    expect(validateLead({ ...base, notes: 'x'.repeat(501) }).ok).toBe(false);
  });
});

describe('sample portfolio selection (FR-5)', () => {
  it('returns 4 items, persona matches first', () => {
    for (const p of PERSONA_IDS) {
      const items = selectPortfolio(p, 'interior');
      expect(items).toHaveLength(4);
      expect(items[0]!.personas).toContain(p);
    }
  });
  it('facade clients see facade projects first among equal persona matches', () => {
    const items = selectPortfolio('contemporary_minimal', 'facade');
    expect(items[0]).toMatchObject({ kind: 'facade' });
  });
  it('"more examples" pages through different items', () => {
    const a = selectPortfolio('japandi', 'interior', 0).map((i) => i.id);
    const b = selectPortfolio('japandi', 'interior', 1).map((i) => i.id);
    expect(a).not.toEqual(b);
  });
  it('is deterministic', () => {
    expect(selectPortfolio('japandi', 'interior', 2)).toEqual(selectPortfolio('japandi', 'interior', 2));
  });
  it('every item has a picture and fa/en titles', () => {
    for (const it of SAMPLE_PORTFOLIO) {
      expect(ART[it.art]).toBeDefined();
      expect((fa.experience.portfolio.items as Record<string, string>)[it.id]).toBeTruthy();
      expect((en.experience.portfolio.items as Record<string, string>)[it.id]).toBeTruthy();
    }
  });
});

describe('image pairs have placeholder pictures', () => {
  it('every pair question has two existing pictures', () => {
    for (const q of QUESTIONS.filter((x) => x.type === 'pair')) {
      const pair = PAIR_ART[q.id];
      expect(pair, q.id).toBeDefined();
      for (const name of pair!) expect(ART[name], `${q.id}:${name}`).toBeDefined();
    }
  });
});

describe('layout & camera math', () => {
  it('RTL rows start on the right (positive offset = viewer’s right)', () => {
    const rtl = rowOffsets(3, 1, 0.1, true);
    expect(rtl[0]!).toBeGreaterThan(0);
    expect(rtl[2]!).toBeLessThan(0);
    expect(rowOffsets(3, 1, 0.1, false)).toEqual(rtl.map((x) => -x));
  });
  it('portrait phones wrap >3 options into two rows that fit a ~52° view', () => {
    const g = cardGrid(6, true, true, 1.42);
    expect(new Set(g.cells.map((c) => c.y)).size).toBe(2);
    const halfWidth = Math.max(...g.cells.map((c) => Math.abs(c.offset))) + g.w / 2;
    expect((2 * Math.atan(halfWidth / 4.3) * 180) / Math.PI).toBeLessThan(52);
    expect(cardGrid(6, false, true, 1.42).cells.every((c) => c.y === 1.42)).toBe(true);
    expect(cardGrid(3, true, true, 1.42).cells.every((c) => c.y === 1.42)).toBe(true);
  });
  it('rows are centred', () => {
    const o = rowOffsets(4, 0.9, 0.08, true);
    expect(o.reduce((s, x) => s + x, 0)).toBeCloseTo(0);
  });
  it('fov keeps ≥ 52° horizontally on portrait phones (widest panel needs ~42°) and 66° on landscape', () => {
    expect(fovFor(16 / 9)).toBe(66);
    const portrait = fovFor(9 / 19.5);
    const horizontal = 2 * Math.atan(Math.tan((portrait * Math.PI) / 360) * (9 / 19.5)) * (180 / Math.PI);
    expect(horizontal).toBeGreaterThanOrEqual(51.9);
    expect(portrait).toBeLessThanOrEqual(100);
  });
  it('camera turns the short way round', () => {
    const cur = (-350 * Math.PI) / 180;
    const t = nearestAngle(cur, 0);
    expect(Math.abs(t - cur)).toBeLessThanOrEqual(Math.PI);
  });
  it('stations sit where the plan says (0°, 90°, 180°, 270°) and the portfolio between them', () => {
    expect(VIEW_YAW).toMatchObject({ welcome: 0, questions: 90, brief: 180, estimate: 270 });
    expect(VIEW_YAW.portfolio).toBeGreaterThan(90);
    expect(VIEW_YAW.portfolio).toBeLessThan(180);
  });
});

describe('zoom & sound preferences', () => {
  it('zoom is clamped to 1×–3×', () => {
    expect(clampZoom(0.2)).toBe(ZOOM_MIN);
    expect(clampZoom(9)).toBe(ZOOM_MAX);
    expect(clampZoom(2)).toBe(2);
  });
  it('mute preference read never throws without localStorage (node)', () => {
    expect(readMuted()).toBe(false);
  });
});
