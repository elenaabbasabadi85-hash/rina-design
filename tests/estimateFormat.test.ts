import { describe, expect, it } from 'vitest';
import { amount, includesNote, span, timeLine, timeParts, totalRange } from '../src/estimate/format';
import { formatNumber } from '../src/i18n/format';
import en from '../src/i18n/en.json';
import fa from '../src/i18n/fa.json';

/** A tiny i18next stand-in: {{name}} interpolation over the real strings */
const tr = (dict: unknown) => (key: string, o: Record<string, unknown> = {}) => {
  const s = key.split('.').reduce<unknown>((d, k) => (d as Record<string, unknown>)[k], dict) as string;
  return s.replace(/{{(\w+)}}/g, (_, k: string) => String(o[k]));
};
const M = 1_000_000;
const cases: [number, number, string, string][] = [
  [120 * M, 216 * M, '۱۲۰ تا ۲۱۶ میلیون تومان', '120–216 million toman'],
  [18_000 * M, 24_000 * M, '۱۸ تا ۲۴ میلیارد تومان', '18–24 billion toman'],
  [23_634 * M, 31_590 * M, '۲۳٫۶ تا ۳۱٫۶ میلیارد تومان', '23.6–31.6 billion toman'],
  [800 * M, 1_120 * M, '۸۰۰ میلیون تا ۱٫۱ میلیارد تومان', '800 million – 1.1 billion toman'],
  [1_000 * M, 1_400 * M, '۱ تا ۱٫۴ میلیارد تومان', '1–1.4 billion toman'],
  [999 * M, 999 * M, '۹۹۹ میلیون تومان', '999 million toman'],
  [5_000 * M, 5_000 * M, '۵ میلیارد تومان', '5 billion toman'],
];

describe('total price: billions from 1,000 million, millions below', () => {
  it.each(cases)('%d – %d', (min, max, faText, enText) => {
    expect(totalRange({ cost: { min, max } }, tr(fa), (v) => formatNumber(v, 'fa'))).toBe(faText);
    expect(totalRange({ cost: { min, max } }, tr(en), (v) => formatNumber(v, 'en'))).toBe(enText);
  });
  it('one decimal at most', () => {
    expect(amount(23_456 * M, String)).toEqual({ v: '23.5', unit: 'billion' });
    expect(amount(999.4 * M, String)).toEqual({ v: '999', unit: 'million' });
  });
  it('says what the total includes, in both languages', () => {
    expect(includesNote({ includes: 'design_construction' }, tr(fa))).toBe('شامل طراحی و اجرا');
    expect(includesNote({ includes: 'design_construction' }, tr(en))).toBe('Includes design and construction');
    expect(includesNote({ includes: 'execution' }, tr(fa))).toBe('شامل اجرا');
  });
});

describe('time: weeks under a year, months from a year; full building shows design + construction', () => {
  const fa_ = (v: number) => formatNumber(v, 'fa');
  const en_ = (v: number) => formatNumber(v, 'en');
  it('short spans stay in weeks, long ones read in months', () => {
    expect(span({ min: 8, max: 14 }, tr(fa), fa_)).toBe('۸ تا ۱۴ هفته');
    expect(span({ min: 24, max: 36 }, tr(fa), fa_)).toBe('۲۴ تا ۳۶ هفته');
    expect(span({ min: 52, max: 78 }, tr(fa), fa_)).toBe('۱۲ تا ۱۸ ماه');
    expect(span({ min: 52, max: 78 }, tr(en), en_)).toBe('12–18 months');
  });
  it('full building: total and both parts', () => {
    const est = { weeks: { min: 90, max: 124 }, phases: { design: { min: 12, max: 20 }, construction: { min: 78, max: 104 } } };
    expect(timeParts(est, tr(fa), fa_)).toEqual({ total: '۲۱ تا ۲۹ ماه', parts: 'طراحی ۱۲ تا ۲۰ هفته + اجرا ۱۸ تا ۲۴ ماه' });
    expect(timeLine(est, tr(fa), fa_)).toBe('۲۱ تا ۲۹ ماه (طراحی ۱۲ تا ۲۰ هفته + اجرا ۱۸ تا ۲۴ ماه)');
    expect(timeLine(est, tr(en), en_)).toBe('21–29 months (design 12–20 weeks + construction 18–24 months)');
  });
  it('other work, and requests saved before phases existed: the total only', () => {
    expect(timeLine({ weeks: { min: 6, max: 10 }, phases: null }, tr(fa), fa_)).toBe('۶ تا ۱۰ هفته');
    expect(timeLine({ weeks: { min: 12, max: 20 } }, tr(fa), fa_)).toBe('۱۲ تا ۲۰ هفته');
    expect(timeParts({ weeks: null, phases: null }, tr(fa), fa_)).toBeNull();
  });
});
