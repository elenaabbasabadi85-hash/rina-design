import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import type { Answers } from '../src/config/questions';
import { SAMPLE_RATE_TABLE } from '../src/config/rates';
import { buildManagerEmail, escapeHtml, type Translate } from '../src/email/managerEmail';
import { estimate, estimateInputFromAnswers, type EstimateResult } from '../src/estimate/engine';
import fa from '../src/i18n/fa.json';
import { createLocalLeadStore, LEADS_KEY, MAX_LEADS, type NewLead, type StoredLead } from '../src/lead/leadStore';
import scenarios from './scenarios.json';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

const contact: StoredLead['contact'] = { name: 'الینا آزمایشی', mobile: '09121234567', email: undefined, bestTime: 'any', notes: '', consent: true };
const newLead = (name = contact.name): NewLead => ({ lang: 'fa', contact: { ...contact, name }, answers: {}, tier: undefined, estimate: null });

describe('LeadStore — localStorage, no database (RINA-PLAN-v3 §2)', () => {
  it('saves under rina.leads, newest first, and reads back', async () => {
    const storage = new MemoryStorage();
    const store = createLocalLeadStore(storage, () => new Date('2026-11-10T10:00:00Z'));
    const a = await store.save(newLead('اول'));
    const b = await store.save(newLead('دوم'));
    expect(a.persisted && b.persisted).toBe(true);
    expect(b.lead).toMatchObject({ demo: true, createdAt: '2026-11-10T10:00:00.000Z' });
    expect(a.lead.id).not.toBe(b.lead.id);
    expect(JSON.parse(storage.getItem(LEADS_KEY)!)).toHaveLength(2);
    expect((await store.list()).map((l) => l.contact.name)).toEqual(['دوم', 'اول']);
    expect((await store.get(a.lead.id))?.contact.name).toBe('اول');
  });

  it('clear() removes the demo data', async () => {
    const storage = new MemoryStorage();
    const store = createLocalLeadStore(storage);
    await store.save(newLead());
    await store.clear();
    expect(storage.getItem(LEADS_KEY)).toBeNull();
    expect(await store.list()).toEqual([]);
  });

  it('keeps at most MAX_LEADS requests', async () => {
    const store = createLocalLeadStore(new MemoryStorage());
    for (let i = 0; i < MAX_LEADS + 5; i++) await store.save(newLead(`n${i}`));
    const list = await store.list();
    expect(list).toHaveLength(MAX_LEADS);
    expect(list[0]!.contact.name).toBe(`n${MAX_LEADS + 4}`);
  });

  it('corrupt or foreign data never breaks it', async () => {
    for (const raw of ['{not json', '"text"', '{"a":1}', '[1, null, {"id":3}]']) {
      const storage = new MemoryStorage();
      storage.setItem(LEADS_KEY, raw);
      const store = createLocalLeadStore(storage);
      expect(await store.list()).toEqual([]);
      const r = await store.save(newLead());
      expect(r.persisted).toBe(true);
      expect(await store.list()).toHaveLength(1);
    }
  });

  it('blocked or full storage: the request is kept in memory and persisted = false', async () => {
    const throwing = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    for (const storage of [throwing, null]) {
      const store = createLocalLeadStore(storage);
      const r = await store.save(newLead());
      expect(r.persisted).toBe(false);
      expect((await store.list()).map((l) => l.id)).toEqual([r.lead.id]);
      await expect(store.clear()).resolves.toBeUndefined();
    }
  });
});

// ------------------------------------------------------------------ manager email

const i18n = i18next.createInstance();
await i18n.init({ lng: 'fa', resources: { fa: { translation: fa } }, interpolation: { escapeValue: false } });
const t = i18n.getFixedT('fa') as unknown as Translate;

function storedFor(answers: Answers, over: Partial<StoredLead['contact']> = {}): StoredLead {
  const input = estimateInputFromAnswers(answers, 'standard');
  const est: EstimateResult | null = input ? estimate(input, SAMPLE_RATE_TABLE) : null;
  return {
    id: 'lead-test-1',
    createdAt: '2026-11-10T10:00:00.000Z',
    lang: 'fa',
    contact: { ...contact, email: 'client@example.com', notes: 'لطفاً عصر تماس بگیرید', ...over },
    answers,
    tier: 'standard',
    estimate: est,
    demo: true,
  };
}

/** i18next returns the key itself when a translation is missing */
const MISSING_KEY = /\b(?:email|questions|brief|estimate|experience|personas|units|palettes)\.[A-Za-z0-9_.]+/;

describe('manager email (RTL HTML: brief + estimate + contact)', () => {
  const sc = (scenarios as { answers: Answers }[])[0]!;
  const { subject, html } = buildManagerEmail(storedFor(sc.answers), t);

  it('is a right-to-left Persian document', () => {
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<html lang="fa" dir="rtl">');
    expect(subject).toContain('الینا آزمایشی');
  });

  it('contains contact, project, full brief and estimate', () => {
    expect(html).toContain('href="tel:09121234567"');
    expect(html).toContain('۰۹۱۲۱۲۳۴۵۶۷');
    expect(html).toContain('client@example.com');
    expect(html).toContain('لطفاً عصر تماس بگیرید');
    expect(html).toContain(fa.email.project);
    expect(html).toContain(fa.brief.program);
    expect(html).toContain(fa.brief.materialsPalette);
    expect(html).toContain(fa.brief.footnote);
    expect(html).toContain(fa.estimate.title);
    expect(html).toContain(fa.estimate.sample); // rates are samples
    expect(html).toContain(fa.estimate.disclaimer);
    expect(html).toMatch(/[۰-۹٬]+ تا [۰-۹٬]+ میلیون تومان/);
  });

  it('has no scripts, no external resources and no missing translations — for every scenario', () => {
    for (const s of scenarios as { name: string; answers: Answers }[]) {
      const e = buildManagerEmail(storedFor(s.answers), t);
      expect(e.html, s.name).not.toMatch(/<script|<link|<img|src=|url\(/i);
      expect(e.html.match(MISSING_KEY)?.[0], s.name).toBeUndefined();
      expect(e.subject.match(MISSING_KEY)?.[0], s.name).toBeUndefined();
    }
  });

  it('escapes everything the client typed', () => {
    const evil = '<script>alert(1)</script>"><img src=x onerror=alert(2)>';
    const answers = { ...sc.answers, D2: evil };
    const { html: h } = buildManagerEmail(storedFor(answers, { name: `علی ${evil}`, notes: evil }), t);
    expect(h).not.toContain('<script>alert');
    expect(h).not.toContain('<img src=x');
    expect(h).toContain(escapeHtml(evil));
  });

  it('works without an estimate or a complete questionnaire', () => {
    const lead = { ...storedFor({ A1: 'interior_design' }), estimate: null };
    const e = buildManagerEmail(lead, t);
    expect(e.html).toContain(fa.email.noBrief);
    expect(e.html).toContain(fa.estimate.unavailable);
  });
});

describe('no database or email service in this period', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
    });

  it('nothing in src/ or api/ imports Supabase or Resend', () => {
    for (const f of [...files('src'), ...files('api')]) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/from ['"](@supabase\/|resend)/);
    }
  });
});
