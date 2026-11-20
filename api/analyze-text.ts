import type { VercelRequest, VercelResponse } from '@vercel/node';
import { analyzeWithModel, COOLDOWN_MS, createCooldown, createRateLimiter, isForeignOrigin, MIN_TEXT, openRouter, pickModel, readText, UpstreamError, type AnalyzeResponse } from '../server-lib/analyzeText.js';
import { sanitizeText } from '../src/analysis/contract.js';

/**
 * POST /api/analyze-text  { text }  →  { ok: true, source: 'claude', result } | { ok: false, reason }
 *
 * Optional AI reading of the free-text note through OpenRouter (free models only). Works only if
 * OPENROUTER_API_KEY is set in Vercel; OPENROUTER_MODEL may name another ":free" model. In every
 * other case — no key, too short, cooldown, 429, timeout, bad JSON — it answers 200 { ok: false }
 * and the page silently uses its own keyword analysis. The client's text and the key are never logged.
 * ('claude' in `source` is the old name for "model answer"; it is kept so stored leads stay valid.)
 */

export const config = { maxDuration: 15 };

/** 6 analyses a minute per visitor, 60 a minute for everyone on this server instance */
const allow = createRateLimiter({ limit: 6, total: 60, windowMs: 60_000 });
/** one failure pauses the AI for an hour on this server instance */
export const cooldown = createCooldown(COOLDOWN_MS);

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const send = (status: number, body: AnalyzeResponse | { ok: false; reason: string }) => void res.status(status).json(body);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(405, { ok: false, reason: 'method' });
  }
  if (isForeignOrigin(req.headers.origin, req.headers.host)) return send(403, { ok: false, reason: 'origin' });
  const text = readText(req.body);
  if (text === null) return send(400, { ok: false, reason: 'bad_request' });

  // From here on every outcome is 200: "use your own analysis" is a normal answer, not an error.
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return send(200, { ok: false, reason: 'not_configured' });
  if (Array.from(sanitizeText(text)).length < MIN_TEXT) return send(200, { ok: false, reason: 'empty' });
  if (cooldown.active()) return send(200, { ok: false, reason: 'rate_limited' });
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() || 'unknown';
  if (!allow(ip)) return send(200, { ok: false, reason: 'rate_limited' });

  try {
    send(200, await analyzeWithModel(text, openRouter(key, pickModel(process.env.OPENROUTER_MODEL))));
  } catch (error) {
    cooldown.trip();
    // kind and status only — never the client's text, never the key
    const limited = error instanceof UpstreamError && error.status === 429;
    console.error(`analyze-text: ${error instanceof UpstreamError ? error.message : 'unexpected error'}`);
    send(200, { ok: false, reason: limited ? 'rate_limited' : 'api_error' });
  }
}
