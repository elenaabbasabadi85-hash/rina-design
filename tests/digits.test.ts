import { describe, expect, it } from 'vitest';
import { normalizeDigits, parseLocalizedNumber } from '../src/lib/digits';

describe('Persian / Arabic digits in number inputs (A4: "اعداد فارسی پذیرفته")', () => {
  it.each([
    ['۱۲۰', 120],
    ['١٢٠', 120],
    ['120', 120],
    ['۱٬۲۰۰', 1200],
    ['1,200', 1200],
    ['۸۵٫۵', 85.5],
    [' ۹۰ ', 90],
  ])('%s → %d', (input, n) => expect(parseLocalizedNumber(input)).toBe(n));

  it.each(['', 'abc', '۱۲a', '-5', '1.2.3', '۱۲ متر'])('rejects %j', (input) => expect(parseLocalizedNumber(input)).toBeNull());

  it('normalizes mixed scripts', () => expect(normalizeDigits('۰۹١2')).toBe('0912'));
});
