import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createRateLimiter, isForeignOrigin } from '../server-lib/analyzeText.js';
import { notify, type NotifyResponse } from '../server-lib/notifyBale.js';

/**
 * POST /api/notify-lead  { text }  →  { ok: true } | { ok: false, reason }
 *
 * Tells the office on Bale that a request arrived. Needs BALE_BOT_TOKEN and BALE_CHAT_ID in Vercel;
 * NOTIFY_MODE=live turns sending on (default demo = nothing is sent). Every outcome is a 200 with
 * a plain reason so the page can ignore it; the token, chat id and text are never logged or returned.
 * NOTE: Vercel's servers are outside Iran — whether they can reach tapi.bale.ai is not yet known.
 */

export const config = { maxDuration: 10 };

/** 3 a minute per visitor, 20 a minute for everyone on this server instance */
const allow = createRateLimiter({ limit: 3, total: 20, windowMs: 60_000 });

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  const send = (status: number, body: NotifyResponse) => void res.status(status).json(body);
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(405, { ok: false, reason: 'bad_request' });
  }
  if (isForeignOrigin(req.headers.origin, req.headers.host)) return send(403, { ok: false, reason: 'bad_request' });
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() || 'unknown';
  if (!allow(ip)) return send(200, { ok: false, reason: 'rate_limited' });
  try {
    send(200, await notify(req.body, process.env));
  } catch {
    send(200, { ok: false, reason: 'send_failed' });
  }
}
