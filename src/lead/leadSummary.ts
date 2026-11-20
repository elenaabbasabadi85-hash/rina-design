import { activeAdjustments, analysisFor, toInsights, type AnalysisSource, type Insight } from '../analysis/contract';
import { buildBrief } from '../brief/buildBrief';
import { PALETTES } from '../config/palettes';
import { isComplete, workTypeOf, type Answers, type CountersValue, type LocationValue, type WorkType } from '../config/questions';
import type { EstimateResult } from '../estimate/engine';
import { INCLUDES } from '../estimate/engine';
import { includesNote, minimumNote, timeLine, totalRange } from '../estimate/format';
import { formatNumber } from '../i18n/format';
import type { StoredLead } from './leadStore';

/**
 * Everything the office needs to know about one request, as plain Persian strings
 * (contact, project, full brief, estimate). One source for the manager email (phase 3),
 * the admin request page and the CSV export (phase 5), so the three never disagree.
 * Values are NOT escaped: each renderer escapes for its own output.
 */

/** i18next's t (fixed to Persian by the caller) */
export type Translate = (key: string, options?: Record<string, unknown>) => unknown;

export interface BriefSummary {
  personaId: string;
  persona: string;
  subtitle: string;
  percent: number;
  /** e.g. "brief.match" with the percent filled in */
  match: string;
  /** "also close to …", only when the runner-up scored */
  alsoClose?: string;
  lines: { need: string; suggestion: string }[];
  flags: string[];
  materials: string[];
  palette: { colors: readonly string[]; name: string; suggested: boolean };
}

export interface InsightSummary {
  id: string;
  kind: Insight['kind'];
  /** «چوب» ← گرم‌تر  /  بماند: «کتابخانه» */
  text: string;
  /** The client removed this chip: it had no effect on the brief */
  removed: boolean;
}

/** One chip as text — the same wording for the client, the email, the admin panel and the CSV. */
export function insightText(i: Insight, t: Translate): string {
  const s = (k: string, o?: Record<string, unknown>) => String(t(k, o));
  return i.kind === 'adjust'
    ? s('insights.adjust', { quote: i.quote, label: s(`insights.axis.${i.axis}.${(i.delta ?? 0) < 0 ? 'neg' : 'pos'}`) })
    : s('insights.note', { quote: i.quote, label: s(`insights.kinds.${i.kind}`) });
}

export interface EstimateSummary {
  /** The total: "۴۵۰ تا ۶۰۰ میلیون تومان", "۱۸ تا ۲۴ میلیارد تومان" */
  range: string;
  /** What the total covers: «شامل طراحی و اجرا» */
  includes: string;
  /** "includes the minimum total…" when the minimum raised the range, else null */
  minimum: string | null;
  tier: string;
  quantity: string;
  coefficient: string;
  time: string;
  isSample: boolean;
}

export interface LeadSummary {
  subject: string;
  work: string;
  /** Persian calendar, Tehran time */
  when: string;
  contact: { name: string; mobile: string; mobileFa: string; email?: string; bestTime: string; notes?: string; early?: { name?: string; phone?: string; phoneFa?: string } };
  /** [label, value]; empty values already dropped */
  project: [string, string][];
  /** null if the questionnaire was not completed */
  brief: BriefSummary | null;
  freeText?: string;
  /** Free-text analysis trace; null if there was no text or no analysis */
  insights: { source: AnalysisSource; items: InsightSummary[] } | null;
  /** null = no estimate (rate missing, quantity invalid…) */
  estimate: EstimateSummary | null;
}

const n = (v: number) => formatNumber(v, 'fa');
export const faDigits = (v: string) => v.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);

export const formatWhen = (iso: string) =>
  new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(iso));

function projectRows(a: Answers, s: (k: string, o?: Record<string, unknown>) => string): [string, string][] {
  const opt = (id: string) => (a[id] === undefined ? '' : s(`questions.${id}.options.${String(a[id])}`));
  const rows: [string, string][] = [
    [s('email.fields.work'), opt('A1')],
    [s('email.fields.property'), opt('A2')],
    [s('email.fields.spaces'), Array.isArray(a.A3) ? (a.A3 as string[]).map((v) => s(`questions.A3.options.${v}`)).join('، ') : ''],
  ];
  if (typeof a.A4 === 'number') rows.push([s('email.fields.area'), `${n(a.A4)} ${s('units.m2')}`]);
  if (typeof a.A4L === 'number') rows.push([s('email.fields.landArea'), `${n(a.A4L)} ${s('units.m2')}`]);
  if (typeof a.A4F === 'number') rows.push([s('email.fields.floors'), `${n(a.A4F)} ${s('units.floor')}`]);
  if (typeof a.A4W === 'number') rows.push([s('email.fields.width'), `${n(a.A4W)} ${s('units.m')}`]);
  const loc = a.A5 as LocationValue | undefined;
  if (loc) rows.push([s('email.fields.location'), loc.kind === 'tehran' ? s('experience.form.tehranDistrict', { d: n(loc.district) }) : `${loc.province}، ${loc.city}`]);
  rows.push([s('email.fields.condition'), [opt('A6'), opt('A6AGE')].filter(Boolean).join(' — ')]);
  rows.push([s('email.fields.occupied'), opt('A7')]);
  rows.push([s('email.fields.start'), opt('A8')]);
  rows.push([s('email.fields.decision'), opt('A9')]);
  const household = a.B1 as CountersValue | undefined;
  if (household?.counts) {
    const parts = Object.entries(household.counts)
      .filter(([, c]) => c > 0)
      .map(([k, c]) => `${s(`questions.B1.counters.${k}`)}: ${n(c)}`);
    const toggles = Object.entries(household.toggles ?? {})
      .filter(([, on]) => on)
      .map(([k]) => s(`questions.B1.toggles.${k}`));
    rows.push([s('email.fields.household'), [...parts, ...toggles].join('، ')]);
  }
  return rows.filter(([, v]) => v);
}

/**
 * `workType` fills in what requests saved before the Aban 1405 pricing did not store
 * (what the total includes, the minimum that applied).
 */
export function summarizeEstimate(est: EstimateResult | null, t: Translate, workType?: WorkType): EstimateSummary | null {
  if (est?.status !== 'ok') return null;
  const s = (k: string, o?: Record<string, unknown>) => String(t(k, o));
  const includes = est.includes ?? (workType ? INCLUDES[workType] : undefined);
  return {
    range: totalRange(est, t, n),
    includes: includes ? includesNote({ includes }, t) : '',
    minimum: est.minimum === undefined ? null : minimumNote(est, t, n, workType),
    tier: s(`estimate.tiers.${est.tier}`),
    quantity: `${n(est.quantity)} ${s(`units.${est.unit}`)}`,
    coefficient: `× ${n(est.coefficient)}`,
    time: timeLine(est, t, n) ?? s('experience.estimateCard.noTime'),
    isSample: est.isSample,
  };
}

export function summarizeLead(lead: StoredLead, t: Translate): LeadSummary {
  const s = (k: string, o?: Record<string, unknown>) => String(t(k, o));
  const a = lead.answers;
  const c = lead.contact;
  const work = a.A1 ? s(`questions.A1.options.${String(a.A1)}`) : '';

  // re-validated on every read: only exact quotes of this lead's own D2 text survive
  const analysis = analysisFor(a.D2, lead.analysis);
  const removed = new Set(analysis?.removed);

  let brief: BriefSummary | null = null;
  if (isComplete(a)) {
    const b = buildBrief(a, activeAdjustments(analysis));
    const [top, second] = b.matches;
    const materials = t(b.materialsKey, { returnObjects: true });
    const chosen = b.palette.chosen;
    const paletteId = chosen ?? b.palette.suggested;
    brief = {
      personaId: top!.id,
      persona: s(`personas.${top!.id}.name`),
      subtitle: s(`personas.${top!.id}.subtitle`),
      percent: top!.percent,
      match: s('brief.match', { percent: n(top!.percent) }),
      alsoClose:
        second && second.percent > 0
          ? s('experience.briefCard.alsoClose', { name: s(`personas.${second.id}.name`), percent: `${n(second.percent)}٪` })
          : undefined,
      lines: b.lines.map((l) => ({ need: s(l.needKey), suggestion: s(l.suggestionKey) })),
      flags: b.flags.map((f) => s(`brief.flags.${f}`)),
      materials: Array.isArray(materials) ? materials.map(String) : [],
      palette: { colors: PALETTES[paletteId], name: s(`palettes.${paletteId}`), suggested: !chosen },
    };
  }

  return {
    subject: s('email.subject', { name: c.name, work }),
    work,
    when: formatWhen(lead.createdAt),
    contact: {
      name: c.name,
      mobile: c.mobile,
      mobileFa: faDigits(c.mobile),
      email: c.email || undefined,
      bestTime: s(`experience.form.times.${c.bestTime}`),
      notes: c.notes?.trim() || undefined,
      early: lead.early && (lead.early.name || lead.early.phone) ? { ...lead.early, phoneFa: lead.early.phone ? faDigits(lead.early.phone) : undefined } : undefined,
    },
    project: projectRows(a, s),
    brief,
    freeText: typeof a.D2 === 'string' && a.D2.trim() ? a.D2.trim() : undefined,
    insights: analysis
      ? { source: analysis.source, items: toInsights(analysis.result).map((i) => ({ id: i.id, kind: i.kind, text: insightText(i, t), removed: removed.has(i.id) })) }
      : null,
    estimate: summarizeEstimate(lead.estimate, t, workTypeOf(lead.answers)),
  };
}
