import type { Lang } from './index';

/** Formats a number with locale digits (Persian digits in fa) and thousands separators. */
export function formatNumber(value: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === 'fa' ? 'fa-IR' : 'en-US').format(value);
}
