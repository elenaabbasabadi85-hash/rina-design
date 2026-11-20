/**
 * Office notification through a Bale bot (no email). Source: https://docs.bale.ai/
 *   POST https://tapi.bale.ai/bot<token>/sendMessage   JSON { chat_id, text }   text: 1–4096 chars
 * Bale formats every message as Markdown (the docs list no parse_mode), so the text is stripped of
 * Markdown control characters before sending. The token and chat id exist only in this file's
 * arguments: they are never logged, never put in an error and never returned.
 */

export const BALE_API = 'https://tapi.bale.ai';
export const NOTIFY_TIMEOUT_MS = 6_000;
export const MAX_NOTIFY_TEXT = 1500;

export type NotifyFail = 'not_configured' | 'demo' | 'bad_request' | 'rate_limited' | 'send_failed';
export type NotifyResponse = { ok: true } | { ok: false; reason: NotifyFail };

/** 'live' sends; anything else (including unset) is demo = nothing leaves the server */
export const notifyMode = (env: string | undefined): 'live' | 'demo' => (env?.trim().toLowerCase() === 'live' ? 'live' : 'demo');

/** Message text from the client: a string, cleaned of Markdown controls, capped */
export function cleanNotifyText(body: unknown): string | null {
  const raw = body && typeof body === 'object' ? (body as { text?: unknown }).text : undefined;
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/[*_`~[\]\\]/g, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, MAX_NOTIFY_TEXT);
  return text ? text : null;
}

export async function sendBale(token: string, chatId: string, text: string, fetcher: typeof fetch = fetch): Promise<NotifyResponse> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), NOTIFY_TIMEOUT_MS);
  try {
    const res = await fetcher(`${BALE_API}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: ctl.signal,
    });
    const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    return res.ok && json?.ok === true ? { ok: true } : { ok: false, reason: 'send_failed' };
  } catch {
    return { ok: false, reason: 'send_failed' }; // network, timeout, abort — details could contain the URL (= token)
  } finally {
    clearTimeout(timer);
  }
}

export interface NotifyEnv {
  BALE_BOT_TOKEN?: string;
  BALE_CHAT_ID?: string;
  NOTIFY_MODE?: string;
}

/** Whole decision in one pure-ish function (the handler only adds HTTP and the rate limit) */
export async function notify(body: unknown, env: NotifyEnv, fetcher: typeof fetch = fetch): Promise<NotifyResponse> {
  const token = env.BALE_BOT_TOKEN?.trim();
  const chat = env.BALE_CHAT_ID?.trim();
  if (!token || !chat) return { ok: false, reason: 'not_configured' };
  const text = cleanNotifyText(body);
  if (!text) return { ok: false, reason: 'bad_request' };
  if (notifyMode(env.NOTIFY_MODE) !== 'live') return { ok: false, reason: 'demo' };
  return sendBale(token, chat, text, fetcher);
}
