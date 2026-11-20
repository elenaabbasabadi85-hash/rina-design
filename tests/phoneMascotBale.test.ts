import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { cleanEarlyContact, createEarlyContactStore } from '../src/lead/earlyContact';
import { notify, notifyMode, cleanNotifyText, sendBale, MAX_NOTIFY_TEXT } from '../server-lib/notifyBale';
import { notifyOffice, resetNotifyForTests } from '../src/lead/notifyOffice';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const env = { BALE_BOT_TOKEN: 'SECRET-TOKEN', BALE_CHAT_ID: '123', NOTIFY_MODE: 'live' };
const okFetch = () => vi.fn(async () => new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 }));

describe('optional name/phone box', () => {
  it('empty stays empty, no error', () => {
    expect(cleanEarlyContact({ name: '  ', phone: '' })).toBeUndefined();
    expect(cleanEarlyContact(undefined)).toBeUndefined();
  });
  it('keeps what was typed, normalizes digits, survives a reload', () => {
    const s = mem();
    createEarlyContactStore(s).set({ name: ' سارا ', phone: '۰۹۱۲۱۲۳۴۵۶۷' });
    expect(createEarlyContactStore(s).get()).toEqual({ name: 'سارا', phone: '09121234567' });
  });
  it('has texts in both languages', () => {
    for (const l of ['fa', 'en']) {
      const j = JSON.parse(readFileSync(`src/i18n/${l}.json`, 'utf8'));
      expect(Object.keys(j.experience.early).sort()).toEqual(['hint', 'name', 'phone', 'title']);
      expect(j.email.fields.earlyName && j.email.fields.earlyPhone).toBeTruthy();
    }
  });
});

describe('Bale notification (server)', () => {
  it('is demo unless NOTIFY_MODE=live', async () => {
    expect(notifyMode(undefined)).toBe('demo');
    expect(notifyMode('LIVE')).toBe('live');
    const f = okFetch();
    expect(await notify({ text: 'x' }, { ...env, NOTIFY_MODE: undefined }, f)).toEqual({ ok: false, reason: 'demo' });
    expect(f).not.toHaveBeenCalled();
  });
  it('is silent when token or chat is missing', async () => {
    const f = okFetch();
    expect(await notify({ text: 'x' }, { NOTIFY_MODE: 'live', BALE_CHAT_ID: '1' }, f)).toEqual({ ok: false, reason: 'not_configured' });
    expect(await notify({ text: 'x' }, { NOTIFY_MODE: 'live', BALE_BOT_TOKEN: 't' }, f)).toEqual({ ok: false, reason: 'not_configured' });
    expect(f).not.toHaveBeenCalled();
  });
  it('posts to the documented URL with chat_id and text', async () => {
    const f = okFetch();
    expect(await notify({ text: 'سلام *x*' }, env, f)).toEqual({ ok: true });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://tapi.bale.ai/botSECRET-TOKEN/sendMessage');
    expect(JSON.parse(String(init.body))).toEqual({ chat_id: '123', text: 'سلام x' });
  });
  it('never leaks the token on failure, caps text, rejects bad bodies', async () => {
    const boom = vi.fn(async () => {
      throw new Error('fetch failed https://tapi.bale.ai/botSECRET-TOKEN/sendMessage');
    });
    const r = await sendBale('SECRET-TOKEN', '1', 'x', boom as unknown as typeof fetch);
    expect(JSON.stringify(r)).not.toContain('SECRET');
    expect(cleanNotifyText({ text: 'a'.repeat(5000) })!.length).toBe(MAX_NOTIFY_TEXT);
    expect(cleanNotifyText({})).toBeNull();
    expect(await notify({}, env, okFetch())).toEqual({ ok: false, reason: 'bad_request' });
  });
});

describe('Bale notification (browser)', () => {
  it('sends once per session and never throws', async () => {
    resetNotifyForTests();
    const s = mem();
    const f = okFetch();
    expect(await notifyOffice('a', f as unknown as typeof fetch, s)).toBe(true);
    expect(await notifyOffice('b', f as unknown as typeof fetch, s)).toBe(false);
    expect(f).toHaveBeenCalledTimes(1);
    resetNotifyForTests();
    const bad = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(notifyOffice('c', bad as unknown as typeof fetch, mem())).resolves.toBe(true);
  });
});

describe('mascot motion css', () => {
  const css = readFileSync('src/index.css', 'utf8');
  it('floats, shakes the bubble, tilts only with a fine pointer, and all of it stops with reduced motion', () => {
    expect(css).toContain('mascot-float');
    expect(css).toContain('mascot-sway');
    expect(css).toContain('mascot-shadow');
    expect(css).toContain('mascot-bubble-shake');
    expect(css).toMatch(/@media \(hover: hover\) and \(pointer: fine\)[^{]*\{\s*\.mascot-figure/);
    const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce) {'));
    expect(reduced).toContain('.mascot-body');
    expect(reduced).toContain('.mascot-figure');
  });
});
