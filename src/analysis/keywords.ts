import type { Axis } from '../config/axes.js';
import { LIMITS, sanitizeText, validateAnalysis, type AnalysisResult } from './contract.js';

/**
 * Deterministic keyword analysis of the free text (PRD FR-11 item 5) — runs in the browser and
 * is what the client gets whenever `api/analyze-text` is not available (no ANTHROPIC_API_KEY,
 * network error, timeout, invalid answer). Same contract as the Claude analysis.
 * Grown from the five keyword rules of public/demo, mapped onto the 7 taste axes.
 *
 * A clause with a negation ("… نباشد", "بدون …", "don't want …") turns its keywords around,
 * at half strength: not wanting "cold" is a weaker signal than asking for "warm".
 */

interface Rule {
  re: RegExp;
  axis: Axis;
  /** −2 = towards the axis's first pole, +2 = towards its second (see config/axes.ts) */
  delta: -2 | 2;
}

const rule = (axis: Axis, delta: -2 | 2, words: string): Rule => ({ re: new RegExp(words, 'giu'), axis, delta });

export const KEYWORD_RULES: readonly Rule[] = [
  rule('natural_industrial', -2, 'گیاه|طبیعت|طبیعی|سبز|باغ|گلدان|plants?|nature|natural|greenery'),
  rule('natural_industrial', 2, 'صنعتی|بتن|فلز|آجر|industrial|concrete|metal|brick'),
  rule('warm_cool', -2, 'چوب|گرم|صمیمی|wood|warm'),
  rule('warm_cool', 2, 'سرد|خنک|آبی|خاکستری|cool|cold|blue|gr[ae]y'),
  rule('open_refuge', -2, 'نور(?!پرداز)|روشن|پنجره|آفتاب|دلباز|daylight|bright|windows?|sunny|airy'),
  rule('open_refuge', 2, 'دنج|محفوظ|cosy|cozy|snug'),
  rule('minimal_layered', -2, 'مینیمال|ساده|خلوت|minimal|simple|uncluttered'),
  rule('minimal_layered', 2, 'شلوغ|پر\\s?جزئیات|دکوری|تزئین|ornate|decorative|busy'),
  rule('modern_classic', -2, 'مدرن|امروزی|modern|contemporary'),
  rule('modern_classic', 2, 'کلاسیک|لوکس|مجلل|سلطنتی|classic|luxur\\w*|traditional'),
  rule('curved_geometric', -2, 'منحنی|گرد(?!و)|قوس|curv\\w*|round\\w*|arch\\w*'),
  rule('curved_geometric', 2, 'هندسی|خطوط? صاف|زاویه|geometric|straight|angular'),
  rule('bright_dramatic', 2, 'دراماتیک|تیره|تاریک|سینمایی|dramatic|dark|moody'),
];

const HALF_SPACE = '[\\u200c ]?';
const NEGATION = new RegExp(
  `نباش|نمی${HALF_SPACE}خوا|ندار|نداشته|نشود|نشه|بدون|حذف|متنفر|خوشم نمی|\\bno\\b|\\bnot\\b|n't|\\bwithout\\b|\\bnever\\b|\\bhate\\b|\\bremove\\b`,
  'iu',
);
const KEEP = new RegExp(`بماند|بمونه|نگه${HALF_SPACE}دار|حفظ|\\bkeep\\b|\\bstays?\\b`, 'iu');
const MUST = new RegExp(`حتما|باید|لازم|می${HALF_SPACE}خوا|\\bmust\\b|\\bneed\\b|\\bwant\\b`, 'iu');
/** Clause boundaries: punctuation, and "but" */
const BOUNDARY = /[،,.؛;!؟?]|\s(?:ولی|اما|but)\s/giu;

interface Clause {
  start: number;
  end: number;
  text: string;
  negative: boolean;
}

function clauses(text: string): Clause[] {
  const out: Clause[] = [];
  let from = 0;
  const push = (to: number) => {
    const piece = text.slice(from, to);
    if (piece.trim()) out.push({ start: from, end: to, text: piece.trim(), negative: NEGATION.test(piece) });
  };
  for (const m of text.matchAll(BOUNDARY)) {
    push(m.index);
    from = m.index + m[0].length;
  }
  push(text.length);
  return out;
}

/** A clause as a note: whole if it fits, otherwise cut at a word boundary (still a substring). */
function noteOf(c: Clause): string {
  if (c.text.length <= LIMITS.quoteMax) return c.text;
  const cut = c.text.slice(0, LIMITS.quoteMax);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), LIMITS.quoteMin)).trim();
}

export function analyzeKeywords(input: unknown): AnalysisResult {
  const text = sanitizeText(input);
  const cs = clauses(text);
  const clauseAt = (i: number) => cs.find((c) => i >= c.start && i < c.end);

  // every keyword hit, in reading order; the first hit on an axis wins
  const hits: { at: number; axis: Axis; delta: number; quote: string }[] = [];
  for (const r of KEYWORD_RULES) {
    for (const m of text.matchAll(r.re)) {
      const negative = clauseAt(m.index)?.negative ?? false;
      hits.push({ at: m.index, axis: r.axis, delta: negative ? -r.delta / 2 : r.delta, quote: m[0] });
    }
  }
  hits.sort((a, b) => a.at - b.at);
  const usedAxes = new Set<Axis>();
  const adjustments = hits
    .filter((h) => (usedAxes.has(h.axis) ? false : (usedAxes.add(h.axis), true)))
    .slice(0, LIMITS.adjustments)
    .map(({ axis, delta, quote }) => ({ axis, delta, quote }));

  const keep: string[] = [];
  const avoid: string[] = [];
  const must: string[] = [];
  for (const c of cs) {
    const bucket = KEEP.test(c.text) ? keep : c.negative ? avoid : MUST.test(c.text) ? must : null;
    bucket?.push(noteOf(c));
  }

  // the same gate as for Claude's answer: only exact quotes, within the limits
  return validateAnalysis({ adjustments, keep, avoid, must }, text).result;
}
