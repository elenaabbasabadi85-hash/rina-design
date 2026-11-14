import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assertNotOnVercel, CLASS_OUT_DIR, CLASS_PHOTO_MAP, classPhotos, isClassMode, PHOTO_DIR, photoUrls } from '../scripts/classPhotos';
import { SAMPLE_PORTFOLIO } from '../src/config/portfolio';
import { QUESTIONS } from '../src/config/questions';
import { CLASS_PHOTOS, drawPhoto, HAS_CLASS_PHOTOS } from '../src/scene/ui3d/photos';

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

describe('class photos are LOCAL ONLY (RINA-PLAN-v3 §2)', () => {
  it('class mode only with --mode class or VITE_LOCAL_PHOTOS=1', () => {
    expect(isClassMode('production', {})).toBe(false);
    expect(isClassMode('development', { VITE_LOCAL_PHOTOS: '0' })).toBe(false);
    expect(isClassMode('class', {})).toBe(true);
    expect(isClassMode('production', { VITE_LOCAL_PHOTOS: '1' })).toBe(true);
  });

  it('refuses to run on Vercel', () => {
    expect(() => assertNotOnVercel({ VERCEL: '1' })).toThrow(/never be built on Vercel/);
    expect(() => assertNotOnVercel({})).not.toThrow();
  });

  it('a normal build gets nothing from the plugin: no outDir change, no define, no files', async () => {
    const plugin = classPhotos(false);
    expect((plugin.config as () => unknown)()).toBeUndefined();
    let emitted = 0;
    await (plugin.generateBundle as (this: unknown) => Promise<void>).call({ emitFile: () => emitted++ });
    expect(emitted).toBe(0);
  });

  it('class mode writes into dist-class/, never dist/', () => {
    const cfg = (classPhotos(true).config as () => { build: { outDir: string } })();
    expect(cfg.build.outDir).toBe(CLASS_OUT_DIR);
    expect(CLASS_OUT_DIR).not.toBe('dist');
  });

  it('the page without class mode has no photos and always draws the procedural picture', () => {
    expect(CLASS_PHOTOS).toEqual({});
    expect(HAS_CLASS_PHOTOS).toBe(false);
    expect(drawPhoto('C1.right', {} as never, 0, 0, 10, 10)).toBe(false);
  });

  it('every mapped key is a real image-pair side or portfolio item', () => {
    const pairs = new Set(QUESTIONS.filter((q) => q.type === 'pair').flatMap((q) => [`${q.id}.right`, `${q.id}.left`]));
    const portfolio = new Set(SAMPLE_PORTFOLIO.map((p) => `portfolio.${p.id}`));
    for (const key of Object.keys(CLASS_PHOTO_MAP)) expect(pairs.has(key) || portfolio.has(key), key).toBe(true);
    for (const q of ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']) for (const side of ['right', 'left']) expect(CLASS_PHOTO_MAP[`${q}.${side}`], `${q}.${side}`).toBeTruthy();
    const portfolioFiles = Object.entries(CLASS_PHOTO_MAP).filter(([k]) => k.startsWith('portfolio.')).map(([, f]) => f);
    expect(portfolioFiles).toHaveLength(SAMPLE_PORTFOLIO.length);
    expect(new Set(portfolioFiles).size).toBe(portfolioFiles.length); // no grid shows the same photo twice
    expect(Object.values(photoUrls(Object.keys(CLASS_PHOTO_MAP))).every((u) => u.startsWith('/class-photos/'))).toBe(true);
  });

  it('no inspiration photo is in public/ or in git, and the folders stay ignored', () => {
    const names = new Set(Object.values(CLASS_PHOTO_MAP));
    for (const f of files('public')) expect(names.has(f.split(/[\\/]/).pop()!), f).toBe(false);
    const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n');
    expect(tracked.filter((f) => f.startsWith(`${PHOTO_DIR}/`) || f.startsWith(`${CLASS_OUT_DIR}/`) || names.has(f.split('/').pop()!))).toEqual([]);
    const gitignore = readFileSync('.gitignore', 'utf8');
    expect(gitignore).toContain(`${PHOTO_DIR}/`);
    expect(gitignore).toContain(`${CLASS_OUT_DIR}/`);
    const vercelignore = readFileSync('.vercelignore', 'utf8');
    expect(vercelignore).toContain('references/');
    expect(vercelignore).toContain(`${CLASS_OUT_DIR}/`);
  });
});
