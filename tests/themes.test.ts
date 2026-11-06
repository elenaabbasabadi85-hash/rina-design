import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, themes } from '../src/theme/themes';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('warm theme (RINA-PLAN-v3 §2)', () => {
  it('uses brass accent, warm panel and dark warm page background', () => {
    const t = themes[DEFAULT_THEME];
    expect(t.accent).toBe('#C8A46A');
    expect(t.panel).toBe('rgba(38,30,24,0.62)');
    expect(t.pageBg.toLowerCase()).toBe('#2a221c');
  });

  it('has no trace of the removed lime green anywhere in src/ or index.html', () => {
    const files = [...walk('src'), 'index.html', ...walk('public/demo').filter((f) => f.endsWith('.html'))];
    const offenders = files.filter((f) => /c4e326/i.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
