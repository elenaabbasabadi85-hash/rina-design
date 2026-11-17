import {
  visibleQuestions,
  type Answers,
  type CountersValue,
  type LocationValue,
  type PointsValue,
  type Question,
} from '../config/questions';
import { formatNumber } from '../i18n/format';

type Translate = (key: string, options?: Record<string, unknown>) => unknown;

export interface AnswerRow {
  /** Index into visibleQuestions(answers): where «ویرایش» takes the client */
  index: number;
  id: string;
  section: Question['section'];
  title: string;
  /** The answer as text; '' when the question was skipped */
  answer: string;
}

/** One answer as the client would say it (same words as the cards they picked). */
export function answerText(q: Question, v: unknown, t: Translate, lang: 'fa' | 'en'): string {
  if (v === undefined) return '';
  const s = (k: string, o?: Record<string, unknown>) => String(t(k, o));
  const n = (x: number) => formatNumber(x, lang);
  const sep = lang === 'fa' ? '، ' : ', ';
  switch (q.type) {
    case 'single':
    case 'pair':
      return s(`questions.${q.id}.options.${String(v)}`);
    case 'multi':
      return (v as string[]).map((o) => s(`questions.${q.id}.options.${o}`)).join(sep);
    case 'palette':
      return s(`palettes.${String(v)}`);
    case 'number':
      return `${n(v as number)} ${s(`units.${q.unit}`)}`;
    case 'text':
      return String(v);
    case 'location': {
      const l = v as LocationValue;
      return l.kind === 'tehran' ? s('experience.form.tehranDistrict', { d: n(l.district) }) : `${l.province}${sep}${l.city}`;
    }
    case 'counters': {
      const c = v as CountersValue;
      const people = q.counters.filter((k) => (c.counts[k] ?? 0) > 0).map((k) => `${s(`questions.${q.id}.counters.${k}`)}: ${n(c.counts[k]!)}`);
      const toggles = q.toggles.filter((k) => c.toggles[k]).map((k) => s(`questions.${q.id}.toggles.${k}`));
      return [...people, ...toggles].join(sep);
    }
    case 'points': {
      const p = v as PointsValue;
      return q.items.filter((k) => (p[k] ?? 0) > 0).map((k) => `${s(`questions.${q.id}.items.${k}`)}: ${n(p[k]!)}`).join(sep);
    }
  }
}

/** Every question the client sees now, with their answer: the «ویرایش پاسخ‌ها» list. */
export function answerRows(answers: Answers, t: Translate, lang: 'fa' | 'en'): AnswerRow[] {
  return visibleQuestions(answers).map((q, index) => ({
    index,
    id: q.id,
    section: q.section,
    title: String(t(`questions.${q.id}.${q.titleVariant?.(answers) ?? 'title'}`)),
    answer: answerText(q, answers[q.id], t, lang),
  }));
}
