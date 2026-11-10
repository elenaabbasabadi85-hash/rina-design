import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { checkDemoPassword, DEMO_PASSWORD } from '../src/admin/demoAuth';
import { csvCell, csvFileName, leadsToCsv, spacedMobile } from '../src/admin/csv';
import { isAdminPath } from '../src/app/routes';
import type { Answers } from '../src/config/questions';
import { applyOverrides, createRateStore, diffFromSample, RATES_KEY } from '../src/config/rateStore';
import { SAMPLE_RATE_TABLE } from '../src/config/rates';
import { estimate, estimateInputFromAnswers, type RateTable } from '../src/estimate/engine';
import fa from '../src/i18n/fa.json';
import type { StoredLead } from '../src/lead/leadStore';
import { summarizeLead, type Translate } from '../src/lead/leadSummary';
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

const i18n = i18next.createInstance();
await i18n.init({ lng: 'fa', resources: { fa: { translation: fa } }, interpolation: { escapeValue: false } });
const t = i18n.getFixedT('fa') as unknown as Translate;

const withRate = (table: RateTable, workType: string, tier: string, min: number, max: number): RateTable => ({
  ...table,
  rates: table.rates.map((r) => (r.workType === workType && r.tier === tier ? { ...r, min, max } : r)),
});

describe('demo admin login (presentation only)', () => {
  it('accepts the demo password with Persian digits, spaces or capitals; nothing else', () => {
    expect(checkDemoPassword(DEMO_PASSWORD)).toBe(true);
    expect(checkDemoPassword(' RINA۱۴۰۵ ')).toBe(true);
    for (const bad of ['', 'rina', 'rina1404', 'admin', `${DEMO_PASSWORD}x`]) expect(checkDemoPassword(bad), bad).toBe(false);
  });

  it('/admin is its own route', () => {
    expect(isAdminPath('/admin')).toBe(true);
    expect(isAdminPath('/admin/')).toBe(true);
    for (const p of ['/', '/administrator', '/x/admin', '/admin/leads']) expect(isAdminPath(p), p).toBe(false);
  });

  it('the login screen says it is not real security', () => {
    expect(fa.admin.login.warningTitle).toContain('امنیت واقعی ندارد');
    expect(fa.admin.login.warning).toContain('همین مرورگر');
  });
});

describe('rates edited in this browser (rina.rates)', () => {
  it('no edits → the sample table itself', () => {
    const store = createRateStore(new MemoryStorage());
    expect(store.table()).toBe(SAMPLE_RATE_TABLE);
    expect(store.overrides()).toBeNull();
  });

  it('saves only what differs from the sample, and estimates use it at once', () => {
    const storage = new MemoryStorage();
    const store = createRateStore(storage);
    let calls = 0;
    store.subscribe(() => calls++);
    const edited = { ...withRate(SAMPLE_RATE_TABLE, 'interior_design', 'standard', 7_000_000, 9_000_000), zones: { ...SAMPLE_RATE_TABLE.zones, province: 0.9 } };
    expect(store.save(edited)).toBe(true);
    expect(calls).toBe(1);
    const stored = JSON.parse(storage.getItem(RATES_KEY)!);
    expect(stored.rates).toEqual([{ workType: 'interior_design', tier: 'standard', min: 7_000_000, max: 9_000_000 }]);
    expect(stored.zones).toEqual({ province: 0.9 });

    const input = { workType: 'interior_design', quantity: 100, zone: 'tehran_9_15', tier: 'standard' } as const;
    const before = estimate(input, SAMPLE_RATE_TABLE);
    const after = estimate(input, store.table());
    expect(before.status === 'ok' && before.cost).toEqual({ min: 600_000_000, max: 850_000_000 });
    expect(after.status === 'ok' && after.cost).toEqual({ min: 700_000_000, max: 900_000_000 });
    expect(after.status === 'ok' && after.isSample).toBe(true); // still sample rates this period

    // same object while nothing changed (React useSyncExternalStore needs that)
    expect(store.table()).toBe(store.table());
  });

  it('saving the sample values again or reset() removes the key', () => {
    const storage = new MemoryStorage();
    const store = createRateStore(storage);
    store.save(withRate(SAMPLE_RATE_TABLE, 'facade_design', 'luxury', 700_000_000, 1_000_000_000));
    store.save(SAMPLE_RATE_TABLE);
    expect(storage.getItem(RATES_KEY)).toBeNull();
    store.save(withRate(SAMPLE_RATE_TABLE, 'facade_design', 'luxury', 700_000_000, 1_000_000_000));
    store.reset();
    expect(storage.getItem(RATES_KEY)).toBeNull();
    expect(store.table()).toBe(SAMPLE_RATE_TABLE);
  });

  it('corrupt or out-of-range stored values are ignored, never shown to a client', () => {
    for (const raw of [
      '{oops',
      '"x"',
      JSON.stringify({ rates: [{ workType: 'interior_design', tier: 'standard', min: 9e6, max: 1e6 }], zones: { province: 40, tehran_1_3: 'a' } }),
      JSON.stringify({ rates: [{ workType: 'interior_design', tier: 'standard', min: -5, max: 1e6 }, null, 3], zones: null }),
    ]) {
      const storage = new MemoryStorage();
      storage.setItem(RATES_KEY, raw);
      expect(createRateStore(storage).table(), raw).toEqual(SAMPLE_RATE_TABLE);
    }
  });

  it('blocked storage: edits apply for this visit only and save() says so', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    const none = createRateStore(null);
    expect(none.save(withRate(SAMPLE_RATE_TABLE, 'interior_design', 'economy', 4e6, 6e6))).toBe(false);
    expect(none.table().rates[0]).toMatchObject({ min: 4e6, max: 6e6 });
    expect(createRateStore(blocked).save(SAMPLE_RATE_TABLE)).toBe(false);
    expect(createRateStore(blocked).table()).toBe(SAMPLE_RATE_TABLE);
  });

  it('applyOverrides ∘ diffFromSample round-trips', () => {
    const edited = withRate(SAMPLE_RATE_TABLE, 'full_building', 'economy', 20e6, 30e6);
    expect(applyOverrides(diffFromSample(edited))).toEqual(edited);
    expect(diffFromSample(SAMPLE_RATE_TABLE)).toBeNull();
  });
});

function leadFor(answers: Answers, name = 'الینا آزمایشی'): StoredLead {
  const input = estimateInputFromAnswers(answers, 'standard');
  return {
    id: 'lead-1',
    createdAt: '2026-11-10T10:00:00.000Z',
    lang: 'fa',
    contact: { name, mobile: '09121234567', email: undefined, bestTime: 'evening', notes: 'سلام, "عصر"', consent: true },
    answers,
    tier: 'standard',
    estimate: input ? estimate(input, SAMPLE_RATE_TABLE) : null,
    demo: true,
  };
}

describe('CSV export', () => {
  const sc = scenarios as { name: string; answers: Answers }[];

  it('Excel-ready: BOM, CRLF, one header + one row per request, every cell quoted', () => {
    const csv = leadsToCsv([leadFor(sc[0]!.answers), leadFor(sc[1]!.answers, 'دوم')], t);
    expect(csv.startsWith('﻿"')).toBe(true);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('"شناسه"');
    expect(lines[1]).toContain('"الینا آزمایشی"');
    expect(lines[1]).toContain('"0912 123 4567"');
    expect(lines[1]).toContain('"سلام, ""عصر"""');
    expect(lines.every((l) => l.split('","').length === lines[0]!.split('","').length)).toBe(true);
  });

  it('every scenario exports without missing translations', () => {
    const csv = leadsToCsv(
      sc.map((s) => leadFor(s.answers)),
      t,
    );
    expect(csv.match(/\b(?:email|questions|brief|estimate|experience|personas|units|palettes|admin)\.[A-Za-z0-9_.]+/)?.[0]).toBeUndefined();
  });

  it('client text can never run as a spreadsheet formula', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    for (const v of ['+1', '-1', '@SUM(A1)']) expect(csvCell(v).startsWith(`"'`)).toBe(true);
    expect(csvCell('علی')).toBe('"علی"');
    expect(csvCell(undefined)).toBe('""');
    const csv = leadsToCsv([leadFor({ ...sc[0]!.answers, D2: '=cmd|calc' }, '=evil')], t);
    expect(csv).not.toMatch(/(^|,)"=/m);
  });

  it('helpers', () => {
    expect(spacedMobile('09121234567')).toBe('0912 123 4567');
    expect(spacedMobile('123')).toBe('123');
    expect(csvFileName(new Date('2026-11-10T22:00:00Z'))).toBe('rina-leads-2026-11-10.csv');
  });
});

describe('one summary for email, admin and CSV', () => {
  it('has the full brief and the estimate for a complete questionnaire', () => {
    const sum = summarizeLead(leadFor((scenarios as { answers: Answers }[])[0]!.answers), t);
    expect(sum.contact.mobileFa).toBe('۰۹۱۲۱۲۳۴۵۶۷');
    expect(sum.brief?.lines.length).toBeGreaterThan(0);
    expect(sum.brief?.materials.length).toBeGreaterThan(0);
    expect(sum.estimate?.range).toMatch(/[۰-۹٬]+ تا [۰-۹٬]+ میلیون تومان/);
    expect(sum.project.every(([, v]) => v !== '')).toBe(true);
  });
});
