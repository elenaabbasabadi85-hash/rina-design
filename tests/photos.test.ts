import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAMPLE_PORTFOLIO } from '../src/config/portfolio';
import { PHOTO_KEYS, PHOTO_SOURCES, PHOTO_URL_BASE, photoUrl } from '../src/config/photos';
import { QUESTIONS } from '../src/config/questions';
import en from '../src/i18n/en.json';
import fa from '../src/i18n/fa.json';

describe('real photos in the public site (Elena, Aban 1405)', () => {
  it('every mapped key is a real image-pair side or portfolio item; every interior pair and portfolio item has one', () => {
    const pairs = new Set(QUESTIONS.filter((q) => q.type === 'pair').flatMap((q) => [`${q.id}.right`, `${q.id}.left`]));
    const portfolio = new Set(SAMPLE_PORTFOLIO.map((p) => `portfolio.${p.id}`));
    for (const key of PHOTO_KEYS) expect(pairs.has(key) || portfolio.has(key), key).toBe(true);
    for (const q of ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']) for (const side of ['right', 'left']) expect(PHOTO_SOURCES[`${q}.${side}`], `${q}.${side}`).toBeTruthy();
    for (const p of portfolio) expect(PHOTO_SOURCES[p], p).toBeTruthy();
    const portfolioFiles = PHOTO_KEYS.filter((k) => k.startsWith('portfolio.')).map((k) => PHOTO_SOURCES[k]);
    expect(new Set(portfolioFiles).size).toBe(portfolioFiles.length); // no grid shows the same photo twice
  });

  it('every photo has a committed, web-sized WebP copy in public/ (npm run photos)', () => {
    for (const key of PHOTO_KEYS) {
      const url = photoUrl(key);
      expect(url.startsWith(PHOTO_URL_BASE)).toBe(true);
      const file = `public${url}`;
      expect(existsSync(file), file).toBe(true);
      const head = readFileSync(file).subarray(0, 12);
      expect(head.subarray(0, 4).toString('ascii')).toBe('RIFF');
      expect(head.subarray(8, 12).toString('ascii')).toBe('WEBP');
      expect(statSync(file).size, file).toBeLessThan(200 * 1024);
    }
  });

  it('the sample labels stay in both languages', () => {
    expect(fa.flow.sampleImage).toBe('تصویر نمونه');
    expect(en.flow.sampleImage).toBeTruthy();
    expect(fa.experience.portfolio.sampleNote).toBeTruthy();
    expect(en.experience.portfolio.sampleNote).toBeTruthy();
  });
});
