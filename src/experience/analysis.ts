import { create } from 'zustand';
import { sanitizeText, validateAnalysis, type AnalysisResult, type AnalysisSource } from '../analysis/contract';
import { analyzeKeywords } from '../analysis/keywords';
import { analysisOf, currentQuestion, type FlowState } from '../flow/store';
import { flowStore } from './flow';

/**
 * Runs the free-text analysis once the client has left question D2 (RINA-PLAN-v3 phase 4).
 *
 * The keyword analysis in the browser is always the base: instant, no network, same chips. On top of
 * it the page asks api/analyze-text (OpenRouter free model) — at most ONCE per browser session and only
 * for a note of 20+ characters, because the free models allow ~50 requests a day. Anything short of a
 * valid answer (no key, 429, timeout, bad JSON) falls back to the keywords silently. Build with
 * VITE_ANALYZE_API=0 to switch the AI route off entirely.
 */

export const ANALYZE_URL = '/api/analyze-text';
/** Ask api/analyze-text at all? On, unless the build sets VITE_ANALYZE_API=0 (and never under tests). */
export const USE_ANALYZE_API = import.meta.env.VITE_ANALYZE_API !== '0' && import.meta.env.MODE !== 'test';
/** Shortest note worth one of the few free AI requests */
export const MIN_AI_CHARS = 20;
const TIMEOUT_MS = 10_000;
const ASKED_KEY = 'rina.ai.asked';

/** One AI request per browser session: the flag is set before asking, so a failure is not retried either. */
export function claimAiRequest(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = safeSession()): boolean {
  try {
    if (!storage || storage.getItem(ASKED_KEY)) return false;
    storage.setItem(ASKED_KEY, String(Date.now()));
    return true;
  } catch {
    return false; // storage blocked: do not risk asking on every change
  }
}
function safeSession(): Storage | undefined {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

/** True while a Claude analysis is on its way (the brief shows "reading your note…"); never with keywords only */
export const useAnalysisStatus = create<{ pending: boolean }>(() => ({ pending: false }));

export interface Analyzed {
  source: AnalysisSource;
  result: AnalysisResult;
}

type Fetch = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'json'>>;

/** The keyword analysis (main path) */
export const analyzeLocally = (input: unknown): Analyzed => ({ source: 'keywords', result: analyzeKeywords(sanitizeText(input)) });

/** Claude's answer if there is a valid one, otherwise keywords. Never throws. (Only used with VITE_ANALYZE_API=1.) */
export async function analyzeText(input: unknown, fetcher: Fetch | undefined = globalThis.fetch?.bind(globalThis), timeoutMs = TIMEOUT_MS): Promise<Analyzed> {
  const text = sanitizeText(input);
  const fallback = () => analyzeLocally(text);
  if (!text || !fetcher) return fallback();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const res = await fetcher(ANALYZE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: abort.signal,
    });
    if (!res.ok) return fallback();
    const body = (await res.json()) as { ok?: unknown; source?: unknown; result?: unknown } | null;
    if (!body || body.ok !== true || body.source !== 'claude') return fallback();
    // never trust the wire: the same gate as on the server
    const { result, valid } = validateAnalysis(body.result, text);
    return valid ? { source: 'claude', result } : fallback();
  } catch {
    return fallback(); // network error, timeout, or a page of HTML instead of JSON
  } finally {
    clearTimeout(timer);
  }
}

let running = '';
/** A text whose analysis could not be stored — not asked again until the text changes */
let failed = '';

/** The D2 text that should have an analysis now, or '' (still typing it, or no text). */
function wanted(s: FlowState): string {
  if (s.stage === 'welcome') return '';
  if (currentQuestion(s)?.id === 'D2') return ''; // the client may still change it
  return sanitizeText(s.answers.D2);
}

/** Stores an analysis if it is still for the client's current text */
function store(text: string, { source, result }: Analyzed): void {
  if (sanitizeText(flowStore.getState().answers.D2) === text && !flowStore.getState().setAnalysis({ text, source, result, removed: [] })) failed = text;
}

function sync(s: FlowState): void {
  const text = wanted(s);
  if (text !== failed) failed = '';
  if (!text || text === running || text === failed || analysisOf(s)) return;

  if (!USE_ANALYZE_API || Array.from(text).length < MIN_AI_CHARS || !claimAiRequest()) {
    running = text; // setAnalysis re-enters sync through the subscription
    store(text, analyzeLocally(text));
    running = '';
    return;
  }

  running = text;
  useAnalysisStatus.setState({ pending: true });
  void analyzeText(text).then((analyzed) => {
    store(text, analyzed);
    if (running === text) {
      running = '';
      useAnalysisStatus.setState({ pending: false });
    }
    sync(flowStore.getState());
  });
}

flowStore.subscribe(sync);
sync(flowStore.getState()); // a reloaded tab: answers come back from sessionStorage
