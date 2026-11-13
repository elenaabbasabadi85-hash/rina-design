import type { Axis } from '../config/axes.js';
import { LIMITS, sanitizeText, validateAnalysis, type AnalysisResult } from './contract.js';

/**
 * Keyword analysis of the free text D2 (PRD FR-11) — THE analysis of this site (Elena's decision:
 * no ANTHROPIC_API_KEY). Deterministic, runs in the browser, no network. Same contract as the
 * optional Claude analysis: every quote is an exact piece of the client's text.
 *
 * What it understands:
 *   • Persian and English taste words for the 7 axes, with synonyms, colloquial forms and common
 *     spelling variants: Arabic «ي/ك», «آ» typed as «ا», with or without the half-space
 *     («کاغذ دیواری» = «کاغذدیواری» = «کاغذ‌دیواری»), and suffixes («چوبی»، «گیاه‌ها»، «روشن‌تر»).
 *   • Word boundaries: «گردو» is not «گرد»، «بازسازی» is not «باز»، «پدربزرگ» is not «بزرگ».
 *   • Negation per clause («نباشه»، «نمی‌خوام»، «دوست ندارم»، «بدون»، «don't») turns a word around
 *     at half strength; «کافی نیست» (not enough) is a wish for MORE, not a rejection.
 *   • «کمی / یه کم / a bit» makes a signal mild (±1).
 *   • Several words on one axis add up (capped at ±2); words that cancel out give no chip.
 *   • Notes for the office: «بماند / عوض نشه» → keep, a negated clause → avoid, «حتماً / می‌خوام /
 *     دوست دارم» → must.
 */

// ------------------------------------------------------------------ spelling variants

const SEP = '[\\u200c\\s]?'; // half-space, space, or nothing
const VARIANT: Record<string, string> = {
  'ی': '[یيى]',
  'ک': '[کك]',
  'آ': '[آا]',
  ' ': SEP,
  '‌': SEP,
};
/** A word (or a tiny regex) written in standard Persian → a pattern that accepts its common variants. */
const v = (word: string) => [...word].map((c) => VARIANT[c] ?? c).join('');

/** Length of a keyword without its lookarounds, so longer phrases are tried first («نور طبیعی» before «نور») */
const wordLength = (p: string) => p.replace(/\(\?<?[!=][^)]*\)/g, '').length;

const LETTER = '\\p{L}\\p{M}\\u200c';
/** Persian suffixes a keyword may carry: plural, comparative, ezafe/indefinite, possessive */
const SUFFIX = `(?:\\u200c?(?:هایی|های|ها|ترین|تر|ان|ایی|ای|یی|ی|ٔ|ش|م|مان|تان|شان)|\\s(?:هایی|های|ها))?`;
/** Whole words only: no letter right before, and nothing but a known suffix after */
const words = (list: readonly string[]) => new RegExp(`(?<![${LETTER}])(?:${[...list].sort((a, b) => wordLength(b) - wordLength(a)).map(v).join('|')})${SUFFIX}(?![${LETTER}])`, 'giu');
/** Word start only (for verbs and their endings: «نباش» finds «نباشد»، «نباشه»، «نباشند») */
const starts = (list: readonly string[]) => new RegExp(`(?<![${LETTER}])(?:${list.map(v).join('|')})`, 'iu');

// ------------------------------------------------------------------ vocabulary

interface Rule {
  axis: Axis;
  /** −2 = towards the axis's first pole, +2 = towards its second (see config/axes.ts) */
  delta: -2 | 2;
  re: RegExp;
}
const rule = (axis: Axis, delta: -2 | 2, list: readonly string[]): Rule => ({ axis, delta, re: words(list) });

/** Exported for tests and for the class presentation ("what does the page understand?") */
export const VOCABULARY: Readonly<Record<Axis, { neg: readonly string[]; pos: readonly string[] }>> = {
  modern_classic: {
    neg: ['مدرن', 'امروزی', 'معاصر', 'به روز', 'مدرنیته', 'modern', 'contemporary', 'sleek'],
    pos: ['کلاسیک', 'نئوکلاسیک', 'نئو کلاسیک', 'سنتی', 'لوکس', 'مجلل', 'سلطنتی', 'اشرافی', 'فاخر', 'گچ بری', 'گچبری', 'قاب بندی', 'منبت', 'کنده کاری', 'اصیل', 'باروک', 'رومی', 'classic', 'classical', 'neoclassical', 'traditional', 'luxur\\w*', 'mouldings?', 'moldings?', 'vintage', 'baroque'],
  },
  warm_cool: {
    neg: ['گرم', 'چوب', 'چوبی', 'صمیمی', 'کرم', 'بژ', 'قهوه ای', 'عسلی', 'نارنجی', 'خردلی', 'زرد', 'گردو', 'بلوط', 'راش', 'warm', 'wood', 'wooden', 'timber', 'beige', 'cream', 'brown', 'walnut', 'oak'],
    pos: ['سرد', 'خنک', 'آبی', 'طوسی', 'خاکستری', 'نقره ای', 'یخی', 'مهتابی', 'سفید', 'سرمه ای', 'cool', 'cold', 'blue', 'gr[ae]y', 'silver', 'white'],
  },
  minimal_layered: {
    neg: ['مینیمال', 'مینیمالیست', 'مینیمالیستی', 'ساده', 'سادگی', 'خلوت', 'مرتب', 'خالی', 'کم وسیله', 'کم وسایل', 'بی شیله پیله', 'minimal', 'minimalist', 'simple', 'uncluttered', 'tidy', 'clutter.?free'],
    pos: ['شلوغ', 'شلوغی', 'پرجزئیات', 'پر جزئیات', 'پرجزییات', 'پر جزییات', 'دکوری', 'دکوراتیو', 'تزئین', 'تزئینی', 'تزیین', 'تزیینی', 'رنگارنگ', 'پرنقش', 'پر نقش', 'طرح دار', 'نقش دار', 'کاغذ دیواری', 'کلکسیون', 'اشیا', 'اشیاء', 'عتیقه', 'تابلو', 'گالری', 'پرکار', 'layered', 'decorated', 'decorative', 'ornate', 'busy', 'eclectic', 'patterns?', 'patterned', 'colou?rful', 'wallpaper', 'collections?', 'antiques?'],
  },
  open_refuge: {
    // «نور» but not «نورپردازی» (lighting design → dramatic)
    neg: ['نور(?!پرداز)', 'نور طبیعی', 'نور روز', 'نورگیر', 'پرنور', 'پر نور', 'روشن', 'روشنایی', 'پنجره', 'آفتاب', 'آفتابی', 'آفتابگیر', 'دلباز', 'باز(?!ی)', 'ویو', 'منظره', 'چشم انداز', 'جادار', 'وسیع', 'فضای باز', 'daylight', 'bright', 'windows?', 'sunny', 'sunlight', 'airy', 'open', 'spacious', 'views?'],
    pos: ['دنج', 'محفوظ', 'کنج', 'حریم', 'خصوصی', 'محصور', 'پناه', 'cosy', 'cozy', 'snug', 'nook', 'private', 'privacy', 'intimate', 'enclosed'],
  },
  natural_industrial: {
    neg: ['گیاه', 'گیاهی', 'گل', 'گلدان', 'طبیعت', 'طبیعی', 'سبز', 'سبزه', 'باغ', 'باغچه', 'درخت', 'سنگ', 'سنگی', 'کاهگل', 'حصیر', 'حصیری', 'بامبو', 'کنف', 'کتان', 'سفال', 'سفالی', 'خاکی', 'ارگانیک', 'plants?', 'greenery', 'nature', 'natural', 'garden', 'trees?', 'stone', 'rattan', 'linen', 'jute', 'bamboo', 'terracotta', 'organic'],
    pos: ['صنعتی', 'بتن', 'بتنی', 'اکسپوز', 'سیمان', 'سیمانی', 'میکروسمنت', 'فلز', 'فلزی', 'آهن', 'آهنی', 'استیل', 'فولاد', 'آجر', 'آجری', 'لافت', 'industrial', 'concrete', 'cement', 'metal', 'metallic', 'steel', 'iron', 'bricks?', 'loft', 'exposed'],
  },
  curved_geometric: {
    // «گرد» but not «گرد و خاک» (dust); «گردو» (walnut) is excluded by the word boundary
    neg: ['منحنی', 'گرد(?![\\u200c\\s]?و[\\u200c\\s]?خاک)', 'گردی', 'قوس', 'قوسی', 'طاق', 'طاقی', 'دایره', 'دایره ای', 'بیضی', 'موج', 'موجی', 'سیال', 'انحنا', 'خطوط نرم', 'خط نرم', 'curv\\w*', 'round\\w*', 'arch\\w*', 'flowing', 'wavy'],
    pos: ['هندسی', 'زاویه', 'زاویه دار', 'خطوط صاف', 'خط صاف', 'مربع', 'مستطیل', 'مستطیلی', 'لبه تیز', 'خطوط تیز', 'geometric', 'angular', 'straight', 'square', 'sharp', 'linear', 'rectilinear'],
  },
  bright_dramatic: {
    neg: ['نور یکنواخت', 'نور یکدست', 'روشنایی یکدست', 'روشنایی یکنواخت', 'even light', 'evenly lit'],
    // «تیره» but not «تیرهای» (beams); «سایه» but not «سایه بان» (awning)
    pos: ['دراماتیک', 'تیره(?!ا)', 'تاریک', 'سینمایی', 'نورپردازی', 'نور پردازی', 'نور موضعی', 'نور مخفی', 'کم نور', 'سایه(?![\\u200c\\s]?بان)', 'مرموز', 'رازآلود', 'مشکی', 'سیاه', 'dramatic', 'dark', 'moody', 'black', 'shadows?', 'accent lighting', 'cinematic'],
  },
};

export const KEYWORD_RULES: readonly Rule[] = (Object.keys(VOCABULARY) as Axis[]).flatMap((axis) => [
  rule(axis, -2, VOCABULARY[axis].neg),
  rule(axis, 2, VOCABULARY[axis].pos),
]);

// ------------------------------------------------------------------ clause cues

const NEGATION = new RegExp(
  [
    starts([
      'نباش', 'نمی خوا', 'نمیخوا', 'نخوا', 'ندار', 'نداشت', 'نشود', 'نشه', 'نشن', 'نکن', 'نذار', 'نگذار', 'نیاد', 'نیاید', 'نپسند', 'نمی پسند', 'نمیپسند',
      'بدون', 'حذف', 'متنفر', 'بدم م', 'هیچ', 'ممنوع', 'پرهیز', 'کمتر',
    ]).source,
    `(?<![${LETTER}])(?:نه|اصلاً?)(?![${LETTER}])`,
    "\\b(?:no|not|don'?t|doesn'?t|without|never|hate|avoid|remove|less|nothing|nor)\\b|n't",
  ].join('|'),
  'iu',
);
/** «کافی نیست»: a lack — the client wants MORE of it, so it is not a rejection */
const DEFICIT = new RegExp(`${v('کافی نیست')}|${v('کافی نبود')}|${v('کمبود')}|${v('کم است')}|not enough|too little|lacks?|need more`, 'iu');
/** «اشکال نداره / بد نیست»: acceptance — a negated verb that means "that's fine", a mild yes */
const ACCEPT = new RegExp(
  `${starts(['اشکال ندار', 'اشکالی ندار', 'اشکالی نیست', 'ایراد ندار', 'ایرادی ندار', 'ایرادی نیست', 'مشکل ندار', 'مشکلی ندار', 'مشکلی نیست', 'عیب ندار', 'عیبی ندار', 'عیبی نیست', 'بد نیست', 'بدم نمی']).source}|\\b(?:don'?t mind|is fine|is ok|is okay|works for me)\\b`,
  'iu',
);
/** «کمی / یه کم / a bit»: a mild wish (±1) */
const MILD = new RegExp(`(?<![${LETTER}])(?:${['کمی', 'یه کم', 'یکم', 'یک کم', 'تا حدی', 'نسبتا', 'نسبتاً', 'ترجیحا', 'ترجیحاً'].map(v).join('|')})(?![${LETTER}])|\\b(?:a bit|a little|slightly|somewhat|rather)\\b`, 'iu');
const KEEP = new RegExp(
  `${starts(['بمان', 'بمون', 'نگه دار', 'نگهدار', 'حفظ', 'عوض نش', 'تغییر نک', 'دست نخور', 'دور نریز', 'دور ننداز']).source}|\\b(?:keep|stays?|preserve|retain)\\b`,
  'iu',
);
const MUST = new RegExp(
  `${starts(['حتما', 'حتمن', 'باید', 'لازم', 'ضروری', 'نیاز', 'می خوا', 'میخوا', 'دوست دار', 'دوس دار', 'علاقه', 'عاشق']).source}|\\b(?:must|need|want|would like|love|prefer)\\b`,
  'iu',
);
/** Clause boundaries: punctuation, slash, a dash between spaces, and "but / however" */
const BOUNDARY = new RegExp(`[،,.؛;!؟?\\n/]|\\s[-–—]\\s|\\s(?:${['ولی', 'اما', 'بلکه', 'منتها', 'ولیکن'].map(v).join('|')}|but|however|though|although)\\s`, 'giu');
/** A clause that starts with «و» / "and" (left over from a split) is quoted without it */
const LEADING_AND = /^(?:و|and)\s+/iu;

interface Clause {
  start: number;
  end: number;
  text: string;
  negative: boolean;
  mild: boolean;
  /** «اشکال نداره»: no note for the office — it is neither a wish nor a rejection */
  accepted: boolean;
}

function clauses(text: string): Clause[] {
  const out: Clause[] = [];
  let from = 0;
  const push = (to: number) => {
    const piece = text.slice(from, to);
    if (!piece.trim()) return;
    const accepted = ACCEPT.test(piece);
    out.push({
      start: from,
      end: to,
      text: piece.trim().replace(LEADING_AND, ''),
      negative: !accepted && NEGATION.test(piece) && !DEFICIT.test(piece),
      mild: accepted || MILD.test(piece),
      accepted,
    });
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

// ------------------------------------------------------------------ analysis

interface Hit {
  at: number;
  end: number;
  axis: Axis;
  delta: number;
  quote: string;
}

export function analyzeKeywords(input: unknown): AnalysisResult {
  const text = sanitizeText(input);
  const cs = clauses(text);
  const clauseAt = (i: number) => cs.find((c) => i >= c.start && i < c.end);

  // every keyword hit; where two overlap («نور» inside «نور یکدست») the longer one wins
  const found: Hit[] = [];
  for (const r of KEYWORD_RULES) {
    for (const m of text.matchAll(r.re)) {
      const c = clauseAt(m.index);
      const size = c?.mild ? 1 : 2;
      const sign = Math.sign(r.delta) * (c?.negative ? -1 : 1);
      // a rejected word is a weaker signal than an asked-for one
      found.push({ at: m.index, end: m.index + m[0].length, axis: r.axis, delta: sign * (c?.negative ? 1 : size), quote: m[0] });
    }
  }
  found.sort((a, b) => a.at - b.at || b.end - a.end);
  const hits: Hit[] = [];
  for (const h of found) if (!hits.some((k) => h.at < k.end && k.at < h.end)) hits.push(h);

  // one chip per axis: the signals add up (capped at ±2); the quote is the first word that points that way
  const byAxis = new Map<Axis, Hit[]>();
  for (const h of hits) byAxis.set(h.axis, [...(byAxis.get(h.axis) ?? []), h]);
  const adjustments = [...byAxis.entries()]
    .map(([axis, list]) => {
      const sum = list.reduce((s, h) => s + h.delta, 0);
      const delta = Math.max(-2, Math.min(2, sum));
      const lead = list.find((h) => Math.sign(h.delta) === Math.sign(delta));
      return { axis, delta, quote: lead?.quote ?? '', at: lead?.at ?? 0 };
    })
    .filter((a) => a.delta !== 0)
    // the strongest signals first when there are more than 4 axes, then in reading order
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.at - b.at)
    .slice(0, LIMITS.adjustments)
    .sort((a, b) => a.at - b.at)
    .map(({ axis, delta, quote }) => ({ axis, delta, quote }));

  const keep: string[] = [];
  const avoid: string[] = [];
  const must: string[] = [];
  for (const c of cs) {
    const bucket = KEEP.test(c.text) ? keep : c.accepted ? null : c.negative ? avoid : MUST.test(c.text) ? must : null;
    bucket?.push(noteOf(c));
  }

  // the same gate as for Claude's answer: only exact quotes, within the limits
  return validateAnalysis({ adjustments, keep, avoid, must }, text).result;
}
