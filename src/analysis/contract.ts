// NOTE: this file is shared by the browser (Vite) and the Vercel function (Node ESM, see tsconfig.json),
// so its relative imports carry the `.js` extension and it must not import anything browser-only.
import { AXES, type Axis } from '../config/axes.js';

/**
 * Free-text analysis contract (RINA-PLAN-v3 §3 D2 and §4, PRD FR-11) — the same for
 * `api/analyze-text` (Claude) and the keyword analysis in the browser.
 *
 * What an analysis may contain, and nothing else:
 *   • up to 4 axis adjustments: one of the 7 taste axes, an integer −2…+2 (not 0), and a quote
 *   • up to 3 "keep", 3 "avoid" and 3 "must have" notes for the office, each a quote
 * Every quote is an exact substring of the client's own text. There is no free text written by the
 * model and no field for price, time or quality tier — so a prompt injection has nothing to write into.
 * `validateAnalysis` enforces this on the server and again in the browser.
 */

export const LIMITS = {
  /** Same as question D2's maxLength */
  text: 500,
  adjustments: 4,
  notes: 3,
  quoteMin: 2,
  quoteMax: 80,
} as const;

export const DELTAS = [-2, -1, 1, 2] as const;
export const NOTE_KINDS = ['keep', 'avoid', 'must'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export interface AxisAdjustment {
  axis: Axis;
  delta: number;
  /** Exact substring of the client's text */
  quote: string;
}

export interface AnalysisResult {
  adjustments: AxisAdjustment[];
  keep: string[];
  avoid: string[];
  must: string[];
}

export type AnalysisSource = 'claude' | 'keywords';

/** What the flow keeps for one D2 text (and what is stored with a request). */
export interface TextAnalysis {
  /** The sanitized text this analysis belongs to; an analysis for any other text is ignored */
  text: string;
  source: AnalysisSource;
  result: AnalysisResult;
  /** Ids of the chips the client removed */
  removed: string[];
}

export const emptyResult = (): AnalysisResult => ({ adjustments: [], keep: [], avoid: [], must: [] });

/** JSON schema sent to Claude as the structured-output format (and mirrored by validateAnalysis). */
export const ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['adjustments', 'keep', 'avoid', 'must'],
  properties: {
    adjustments: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['axis', 'delta', 'quote'],
        properties: {
          axis: { type: 'string', enum: [...AXES] },
          delta: { type: 'integer', enum: [...DELTAS] },
          quote: { type: 'string' },
        },
      },
    },
    keep: { type: 'array', items: { type: 'string' } },
    avoid: { type: 'array', items: { type: 'string' } },
    must: { type: 'array', items: { type: 'string' } },
  },
} as const;

// ------------------------------------------------------------------ text

/**
 * The text that is analysed, on both sides: control characters and line breaks become spaces,
 * invisible direction overrides are removed, runs of spaces collapse, and it is cut to LIMITS.text
 * characters. Persian half-spaces (ZWNJ) are kept. Anything that is not a string is ''.
 */
export function sanitizeText(input: unknown): string {
  if (typeof input !== 'string') return '';
  const cleaned = input
    .replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, ' ')
    .replace(/[\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
  return Array.from(cleaned).slice(0, LIMITS.text).join('').trim();
}

/** Folding used only to FIND a quote: Arabic/Persian letter variants are unified; spaces and half-spaces are ignored. */
function fold(ch: string): string {
  if (ch === '\u200C' || ch === '\u200D' || ch === '\u0640') return ''; // ZWNJ, ZWJ, tatweel
  if (ch === 'ي' || ch === 'ى') return 'ی';
  if (ch === 'ك') return 'ک';
  if (ch === 'ة') return 'ه';
  if (/\s/.test(ch)) return ''; // spacing is ignored: «می خواهم», «می‌خواهم» and «میخواهم» are the same word
  return ch.toLowerCase();
}

/**
 * Finds `quote` in `text` and returns the matching piece OF THE TEXT (never the quote itself),
 * or null. A model may copy a quote with a different half-space or «ي» for «ی»; the returned
 * string is still, character for character, a substring of what the client typed.
 */
export function locateQuote(text: string, quote: unknown): string | null {
  if (typeof quote !== 'string') return null;
  const q = quote.trim();
  if (q.length < LIMITS.quoteMin || q.length > LIMITS.quoteMax) return null;
  const exact = text.indexOf(q);
  if (exact >= 0) return q;

  // folded search, keeping for every folded character the index it came from
  let folded = '';
  const origin: number[] = [];
  for (let i = 0; i < text.length; i++) {
    for (const c of fold(text[i]!)) {
      folded += c;
      origin.push(i);
    }
  }
  let fq = '';
  for (const ch of q) fq += fold(ch);
  if (fq.length < LIMITS.quoteMin) return null;
  const at = folded.indexOf(fq);
  if (at < 0) return null;
  const found = text.slice(origin[at]!, origin[at + fq.length - 1]! + 1).trim();
  return found.length >= LIMITS.quoteMin && found.length <= LIMITS.quoteMax ? found : null;
}

// ------------------------------------------------------------------ validation

const isPlainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const ADJUSTMENT_KEYS = new Set(['axis', 'delta', 'quote']);

export interface Validated {
  result: AnalysisResult;
  /** false if the input was not an object of the expected shape at all */
  valid: boolean;
  /** Items (or unknown top-level fields) that were thrown away */
  dropped: number;
}

/**
 * Keeps only what the contract allows; everything else is dropped, never repaired:
 * unknown fields, unknown axes, deltas outside ±2, quotes that are not in the text,
 * items with extra fields, and anything beyond the count limits.
 */
export function validateAnalysis(raw: unknown, text: string): Validated {
  const result = emptyResult();
  if (!isPlainObject(raw)) return { result, valid: false, dropped: 0 };
  let dropped = 0;
  const known = new Set<string>(['adjustments', ...NOTE_KINDS]);
  for (const k of Object.keys(raw)) if (!known.has(k)) dropped++;

  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

  const seen = new Set<string>();
  for (const item of list(raw.adjustments)) {
    const ok =
      isPlainObject(item) &&
      Object.keys(item).every((k) => ADJUSTMENT_KEYS.has(k)) &&
      typeof item.axis === 'string' &&
      (AXES as readonly string[]).includes(item.axis) &&
      typeof item.delta === 'number' &&
      (DELTAS as readonly number[]).includes(item.delta);
    const quote = ok ? locateQuote(text, (item as Record<string, unknown>).quote) : null;
    const key = ok && quote ? `${String((item as Record<string, unknown>).axis)}:${quote}` : '';
    if (!ok || !quote || seen.has(key) || result.adjustments.length >= LIMITS.adjustments) {
      dropped++;
      continue;
    }
    seen.add(key);
    const it = item as { axis: Axis; delta: number };
    result.adjustments.push({ axis: it.axis, delta: it.delta, quote });
  }

  for (const kind of NOTE_KINDS) {
    for (const item of list(raw[kind])) {
      const quote = locateQuote(text, item);
      if (!quote || result[kind].includes(quote) || result[kind].length >= LIMITS.notes) {
        dropped++;
        continue;
      }
      result[kind].push(quote);
    }
  }
  return { result, valid: true, dropped };
}

// ------------------------------------------------------------------ chips

export interface Insight {
  id: string;
  kind: 'adjust' | NoteKind;
  quote: string;
  axis?: Axis;
  delta?: number;
}

/** One removable chip per item, in a stable order (adjustments, keep, avoid, must). */
export function toInsights(result: AnalysisResult): Insight[] {
  return [
    ...result.adjustments.map((a): Insight => ({ id: `adjust:${a.axis}:${a.quote}`, kind: 'adjust', quote: a.quote, axis: a.axis, delta: a.delta })),
    ...NOTE_KINDS.flatMap((kind) => result[kind].map((quote): Insight => ({ id: `${kind}:${quote}`, kind, quote }))),
  ];
}

/**
 * The analysis that belongs to this D2 answer, re-validated — or undefined (no text, an analysis of
 * an older text, or stored data that is not an analysis). Safe on anything read back from storage.
 */
export function analysisFor(d2: unknown, analysis: unknown): TextAnalysis | undefined {
  const text = sanitizeText(d2);
  if (!text || !isPlainObject(analysis) || analysis.text !== text) return undefined;
  const { result, valid } = validateAnalysis(analysis.result, text);
  if (!valid) return undefined;
  return {
    text,
    source: analysis.source === 'claude' ? 'claude' : 'keywords',
    result,
    removed: Array.isArray(analysis.removed) ? analysis.removed.filter((x): x is string => typeof x === 'string') : [],
  };
}

/** Axis adjustments the client has not removed — the only part of an analysis that reaches the scoring. */
export function activeAdjustments(analysis: TextAnalysis | undefined | null): AxisAdjustment[] {
  if (!analysis) return [];
  const removed = new Set(analysis.removed);
  return analysis.result.adjustments.filter((a) => !removed.has(`adjust:${a.axis}:${a.quote}`));
}
