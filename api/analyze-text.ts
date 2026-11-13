import Anthropic from '@anthropic-ai/sdk';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ANALYSIS_JSON_SCHEMA } from '../src/analysis/contract.js';
import { analyzeWithModel, createRateLimiter, isForeignOrigin, readText, type AnalyzeResponse, type Complete } from '../server-lib/analyzeText.js';

/**
 * POST /api/analyze-text  { text }  →  { ok: true, source: 'claude', result } | { ok: false, reason }
 *
 * Optional (RINA-PLAN-v3 phase 4): works only if ANTHROPIC_API_KEY is set in Vercel. In every other
 * case — no key, rate limit, refusal, API error, invalid answer — it answers 200 { ok: false } and
 * the page silently uses its own keyword analysis. The client's text is never logged.
 */

export const config = { maxDuration: 20 };

const MODEL = 'claude-opus-5-5';

/** 6 analyses a minute per visitor, 60 a minute for everyone on this server instance */
const allow = createRateLimiter({ limit: 6, total: 60, windowMs: 60_000 });

function claude(client: Anthropic): Complete {
  return async (system, user) => {
    const response = await client.beta.messages.create(
      {
        model: MODEL,
        max_tokens: 4000,
        system,
        messages: [{ role: 'user', content: user }],
        // strict JSON: the answer must match the schema; low effort is plenty for a 500-character note
        output_config: { effort: 'low', format: { type: 'json_schema', schema: ANALYSIS_JSON_SCHEMA } },
        // if a safety classifier declines, let the API retry on its recommended fallback model
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      },
      { timeout: 12_000, maxRetries: 0 },
    );
    const text = response.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
    return { stopReason: response.stop_reason, text };
  };
}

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
  if (!process.env.ANTHROPIC_API_KEY) return send(200, { ok: false, reason: 'not_configured' });
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() || 'unknown';
  if (!allow(ip)) return send(200, { ok: false, reason: 'rate_limited' });

  try {
    send(200, await analyzeWithModel(text, claude(new Anthropic())));
  } catch (error) {
    // status and type only — never the client's text, never the key
    if (error instanceof Anthropic.RateLimitError) {
      console.error('analyze-text: Anthropic rate limit');
      return send(200, { ok: false, reason: 'rate_limited' });
    }
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      console.error(`analyze-text: ANTHROPIC_API_KEY was rejected (${error.status})`);
    } else if (error instanceof Anthropic.APIConnectionError) {
      console.error('analyze-text: could not reach the Anthropic API (network or timeout)');
    } else if (error instanceof Anthropic.APIError) {
      console.error(`analyze-text: Anthropic API error ${error.status} ${error.name}`);
    } else {
      console.error('analyze-text: unexpected error', error instanceof Error ? error.name : typeof error);
    }
    send(200, { ok: false, reason: 'api_error' });
  }
}
