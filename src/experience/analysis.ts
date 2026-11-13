import { create } from 'zustand';
import { sanitizeText, validateAnalysis, type AnalysisResult, type AnalysisSource } from '../analysis/contract';
import { analyzeKeywords } from '../analysis/keywords';
import { analysisOf, currentQuestion, type FlowState } from '../flow/store';
import { flowStore } from './flow';

/**
 * Runs the free-text analysis once the client has left question D2 (RINA-PLAN-v3 phase 4).
 * Asks `api/analyze-text` (Claude) first. If that is not available for ANY reason — no
 * ANTHROPIC_API_KEY in Vercel, offline, timeout, a broken answer — the keyword analysis in
 * the browser is used instead, silently: the client sees chips either way and never an error.
 */

export const ANALYZE_URL = '/api/analyze-text';
const TIMEOUT_MS = 15_000;

/** True while an analysis is on its way (the brief shows "reading your note…") */
export const useAnalysisStatus = create<{ pending: boolean }>(() => ({ pending: false }));

export interface Analyzed {
  source: AnalysisSource;
  result: AnalysisResult;
}

type Fetch = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'json'>>;

/** Claude's answer if there is a valid one, otherwise keywords. Never throws. */
export async function analyzeText(input: unknown, fetcher: Fetch | undefined = globalThis.fetch?.bind(globalThis), timeoutMs = TIMEOUT_MS): Promise<Analyzed> {
  const text = sanitizeText(input);
  const fallback = (): Analyzed => ({ source: 'keywords', result: analyzeKeywords(text) });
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

function sync(s: FlowState): void {
  const text = wanted(s);
  if (text !== failed) failed = '';
  if (!text || text === running || text === failed || analysisOf(s)) return;
  running = text;
  useAnalysisStatus.setState({ pending: true });
  void analyzeText(text).then(({ source, result }) => {
    // only if this is still the client's text (they may have gone back and changed it)
    if (sanitizeText(flowStore.getState().answers.D2) === text && !flowStore.getState().setAnalysis({ text, source, result, removed: [] })) failed = text;
    if (running === text) {
      running = '';
      useAnalysisStatus.setState({ pending: false });
    }
    sync(flowStore.getState());
  });
}

flowStore.subscribe(sync);
sync(flowStore.getState()); // a reloaded tab: answers come back from sessionStorage
