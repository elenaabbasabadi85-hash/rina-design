import type { PaletteId } from './palettes';
import { PALETTE_IDS } from './palettes';

/**
 * Questionnaire v3 (RINA-PLAN-v3 §3). Structure only: labels live in i18n under
 * `questions.<id>.title` / `.options.<option>` / `.hint`, scoring weights live in
 * scoring.ts, brief templates in briefRules.ts.
 *
 * Branches:
 *   interior    – interior design / renovation of homes
 *   commercial  – interior design / renovation where the property is commercial or office
 *   facade      – facade design / renovation, and full-building design
 */

// ------------------------------------------------------------------ answer types

export type PairChoice = 'right' | 'left' | 'both';

export interface CountersValue {
  counts: Record<string, number>;
  toggles: Record<string, boolean>;
}

export type LocationValue = { kind: 'tehran'; district: number } | { kind: 'province'; province: string; city: string };

/** Points split: item id → points (sums to `total`) */
export type PointsValue = Record<string, number>;

export type AnswerValue = string | string[] | number | CountersValue | LocationValue | PointsValue;

export type Answers = Partial<Record<string, AnswerValue>>;

// ------------------------------------------------------------------ question types

export type SectionId = 'A' | 'B' | 'C' | 'D';

interface BaseQuestion {
  id: string;
  section: SectionId;
  /** Shown only when this returns true (default: always) */
  when?: (a: Answers) => boolean;
  /** Can be skipped */
  optional?: boolean;
  /** Alternative title key suffix, e.g. `titleNewBuild` → `questions.<id>.titleNewBuild` */
  titleVariant?: (a: Answers) => string | undefined;
}

export interface SingleQuestion extends BaseQuestion {
  type: 'single';
  options: readonly string[];
}
export interface MultiQuestion extends BaseQuestion {
  type: 'multi';
  options: readonly string[];
  min: number;
  max: number;
}
export interface NumberQuestion extends BaseQuestion {
  type: 'number';
  min: number;
  max: number;
  integer: boolean;
  unit: 'm2' | 'floor' | 'm' | 'person';
}
export interface CountersQuestion extends BaseQuestion {
  type: 'counters';
  counters: readonly string[];
  toggles: readonly string[];
  maxEach: number;
}
export interface LocationQuestion extends BaseQuestion {
  type: 'location';
}
export interface PairQuestion extends BaseQuestion {
  type: 'pair';
}
export interface PaletteQuestion extends BaseQuestion {
  type: 'palette';
  options: readonly PaletteId[];
}
export interface PointsQuestion extends BaseQuestion {
  type: 'points';
  items: readonly string[];
  total: number;
}
export interface TextQuestion extends BaseQuestion {
  type: 'text';
  maxLength: number;
}

export type Question =
  | SingleQuestion
  | MultiQuestion
  | NumberQuestion
  | CountersQuestion
  | LocationQuestion
  | PairQuestion
  | PaletteQuestion
  | PointsQuestion
  | TextQuestion;

// ------------------------------------------------------------------ context helpers

export const WORK_TYPES = [
  'interior_design',
  'interior_renovation',
  'facade_design',
  'facade_renovation',
  'full_building',
] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export type Branch = 'interior' | 'commercial' | 'facade';

export function workTypeOf(a: Answers): WorkType | undefined {
  const v = a.A1;
  return typeof v === 'string' && (WORK_TYPES as readonly string[]).includes(v) ? (v as WorkType) : undefined;
}

export function branchOf(a: Answers): Branch | undefined {
  const w = workTypeOf(a);
  if (!w) return undefined;
  // Full-building design follows the facade branch (architecture questions: codes, orientation, ground floor).
  if (w === 'facade_design' || w === 'facade_renovation' || w === 'full_building') return 'facade';
  return a.A2 === 'commercial' || a.A2 === 'office' ? 'commercial' : 'interior';
}

export const isRenovation = (a: Answers) => a.A1 === 'interior_renovation' || a.A1 === 'facade_renovation';
export const isNewBuild = (a: Answers) => a.A6 === 'new_raw';
const isBranch = (...b: Branch[]) => (a: Answers) => {
  const x = branchOf(a);
  return x !== undefined && b.includes(x);
};
const hasValue = (id: string, value: string) => (a: Answers) => {
  const v = a[id];
  return Array.isArray(v) ? v.includes(value) : v === value;
};

// ------------------------------------------------------------------ questions

const interiorish = isBranch('interior', 'commercial');
const facade = isBranch('facade');
const interior = isBranch('interior');
const commercial = isBranch('commercial');

export const QUESTIONS: readonly Question[] = [
  // ---- A: project specs
  {
    id: 'A1',
    section: 'A',
    type: 'single',
    options: WORK_TYPES,
  },
  {
    id: 'A2',
    section: 'A',
    type: 'single',
    options: ['empty_land', 'apartment', 'villa', 'whole_building', 'commercial', 'office'],
  },
  {
    id: 'A3',
    section: 'A',
    type: 'multi',
    when: interiorish,
    options: ['whole_unit', 'living', 'kitchen', 'bedroom', 'bathroom', 'entrance'],
    min: 1,
    max: 6,
  },
  { id: 'A4', section: 'A', type: 'number', when: interiorish, min: 10, max: 5000, integer: false, unit: 'm2' },
  {
    id: 'A4L',
    section: 'A',
    type: 'number',
    when: (a) => a.A1 === 'full_building',
    min: 10,
    max: 5000,
    integer: false,
    unit: 'm2',
  },
  {
    id: 'A4F',
    section: 'A',
    type: 'number',
    when: (a) => a.A1 === 'facade_design' || a.A1 === 'facade_renovation',
    min: 1,
    max: 40,
    integer: true,
    unit: 'floor',
  },
  { id: 'A4W', section: 'A', type: 'number', when: facade, optional: true, min: 1, max: 200, integer: false, unit: 'm' },
  { id: 'A5', section: 'A', type: 'location' },
  {
    id: 'A6',
    section: 'A',
    type: 'single',
    when: (a) => a.A2 !== undefined && a.A2 !== 'empty_land',
    options: ['new_raw', 'built', 'old'],
  },
  {
    id: 'A6AGE',
    section: 'A',
    type: 'single',
    when: (a) => a.A2 !== 'empty_land' && (a.A6 === 'built' || a.A6 === 'old'),
    options: ['lt10', '10to25', 'gt25'],
  },
  { id: 'A7', section: 'A', type: 'single', when: isRenovation, options: ['yes', 'no', 'unknown'] },
  { id: 'A8', section: 'A', type: 'single', options: ['urgent', '1to3', '3to6', 'exploring'] },
  { id: 'A9', section: 'A', type: 'single', options: ['self', 'family', 'partner'] },

  // ---- B: life & programme — residential interior
  {
    id: 'B1',
    section: 'B',
    type: 'counters',
    when: interior,
    counters: ['adults', 'teens', 'children', 'seniors'],
    toggles: ['pet', 'accessibility'],
    maxEach: 12,
  },
  {
    id: 'B2',
    section: 'B',
    type: 'multi',
    when: interior,
    options: ['cooking', 'hosting', 'wfh', 'exercise', 'reading_calm', 'kids_play'],
    min: 1,
    max: 3,
  },
  {
    id: 'B3',
    section: 'B',
    type: 'single',
    // only meaningful when kitchen or living is in scope
    when: (a) =>
      interior(a) && ['whole_unit', 'kitchen', 'living'].some((s) => Array.isArray(a.A3) && a.A3.includes(s)),
    options: ['open', 'semi_open', 'closed'],
  },
  // ---- B: commercial / office
  {
    id: 'B1C',
    section: 'B',
    type: 'single',
    when: commercial,
    options: ['general_public', 'premium_clients', 'staff', 'visitors'],
  },
  { id: 'B1CN', section: 'B', type: 'number', when: commercial, min: 1, max: 2000, integer: true, unit: 'person' },
  { id: 'B2C', section: 'B', type: 'single', when: commercial, options: ['trust', 'intimacy', 'luxury', 'energy'] },
  { id: 'B3C', section: 'B', type: 'single', when: commercial, options: ['has_brand', 'no_brand', 'in_progress'] },
  // ---- B4 shared by interior + commercial
  {
    id: 'B4',
    section: 'B',
    type: 'single',
    when: interiorish,
    options: ['storage', 'daylight', 'circulation', 'privacy_noise', 'identity'],
    titleVariant: (a) => (isNewBuild(a) ? 'titleNewBuild' : undefined),
  },
  { id: 'B5', section: 'B', type: 'single', when: interior, options: ['none', 'few', 'most'] },
  { id: 'B5N', section: 'B', type: 'text', when: (a) => interior(a) && hasValue('B5', 'few')(a), optional: true, maxLength: 200 },
  // ---- B: facade
  {
    id: 'B1F',
    section: 'B',
    type: 'single',
    when: facade,
    options: ['identity', 'light_connection', 'reduce_wear', 'added_value'],
  },
  { id: 'B2F', section: 'B', type: 'single', when: facade, options: ['known', 'check', 'none'] },
  { id: 'B3F', section: 'B', type: 'single', when: facade, options: ['north', 'south', 'east', 'west', 'unknown'] },
  { id: 'B4F', section: 'B', type: 'single', when: facade, options: ['residential', 'commercial', 'parking'] },

  // ---- C: taste (image pairs: right image / left image / both)
  { id: 'C1', section: 'C', type: 'pair', when: interiorish },
  { id: 'C2', section: 'C', type: 'pair', when: interiorish },
  { id: 'C3', section: 'C', type: 'pair', when: interiorish },
  { id: 'C4', section: 'C', type: 'pair', when: interiorish },
  { id: 'C5', section: 'C', type: 'pair', when: interiorish },
  { id: 'C6', section: 'C', type: 'pair', when: interiorish },
  { id: 'C7', section: 'C', type: 'pair', when: interiorish },
  { id: 'C8', section: 'C', type: 'palette', when: interiorish, options: PALETTE_IDS },
  { id: 'CF1', section: 'C', type: 'pair', when: facade },
  { id: 'CF2', section: 'C', type: 'pair', when: facade },
  { id: 'CF3', section: 'C', type: 'pair', when: facade },
  { id: 'CF4', section: 'C', type: 'pair', when: facade },
  { id: 'CF5', section: 'C', type: 'pair', when: facade },
  { id: 'CF6', section: 'C', type: 'palette', when: facade, options: PALETTE_IDS },

  // ---- D: priorities
  {
    id: 'D1',
    section: 'D',
    type: 'points',
    when: interiorish,
    items: ['efficiency', 'aesthetics', 'wellbeing', 'durability'],
    total: 10,
  },
  {
    id: 'D1F',
    section: 'D',
    type: 'points',
    when: facade,
    items: ['durability', 'aesthetics', 'maintenance', 'cost'],
    total: 10,
  },
  { id: 'D2', section: 'D', type: 'text', optional: true, maxLength: 500 },
];

export const QUESTION_BY_ID: ReadonlyMap<string, Question> = new Map(QUESTIONS.map((q) => [q.id, q]));

/** Questions the client sees for the current answers, in order. */
export function visibleQuestions(a: Answers): Question[] {
  return QUESTIONS.filter((q) => !q.when || q.when(a));
}

/** Only the answers to questions that are visible now (stale answers from another branch are dropped). */
export function visibleAnswers(a: Answers): Answers {
  const out: Answers = {};
  for (const q of visibleQuestions(a)) if (a[q.id] !== undefined) out[q.id] = a[q.id];
  return out;
}

// ------------------------------------------------------------------ validation

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isValidAnswer(q: Question, v: unknown): boolean {
  switch (q.type) {
    case 'single':
      return typeof v === 'string' && q.options.includes(v);
    case 'multi':
      return (
        Array.isArray(v) &&
        v.length >= q.min &&
        v.length <= q.max &&
        new Set(v).size === v.length &&
        v.every((x) => typeof x === 'string' && q.options.includes(x))
      );
    case 'number':
      return (
        typeof v === 'number' && Number.isFinite(v) && v >= q.min && v <= q.max && (!q.integer || Number.isInteger(v))
      );
    case 'counters': {
      if (!isRecord(v) || !isRecord(v.counts) || !isRecord(v.toggles)) return false;
      const counts = v.counts as Record<string, unknown>;
      const toggles = v.toggles as Record<string, unknown>;
      const countsOk = q.counters.every((c) => {
        const n = counts[c] ?? 0;
        return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= q.maxEach;
      });
      const total = q.counters.reduce((s, c) => s + (typeof counts[c] === 'number' ? (counts[c] as number) : 0), 0);
      const togglesOk = q.toggles.every((t) => toggles[t] === undefined || typeof toggles[t] === 'boolean');
      const noExtras =
        Object.keys(counts).every((k) => q.counters.includes(k)) && Object.keys(toggles).every((k) => q.toggles.includes(k));
      return countsOk && togglesOk && noExtras && total >= 1;
    }
    case 'location': {
      if (!isRecord(v)) return false;
      if (v.kind === 'tehran') return typeof v.district === 'number' && Number.isInteger(v.district) && v.district >= 1 && v.district <= 22;
      if (v.kind === 'province')
        return (
          typeof v.province === 'string' &&
          typeof v.city === 'string' &&
          v.province.trim().length > 0 &&
          v.province.length <= 60 &&
          v.city.trim().length > 0 &&
          v.city.length <= 60
        );
      return false;
    }
    case 'pair':
      return v === 'right' || v === 'left' || v === 'both';
    case 'palette':
      return typeof v === 'string' && (q.options as readonly string[]).includes(v);
    case 'points': {
      if (!isRecord(v)) return false;
      const keysOk = Object.keys(v).every((k) => q.items.includes(k));
      const vals = q.items.map((i) => v[i] ?? 0);
      const numsOk = vals.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0);
      return keysOk && numsOk && (vals as number[]).reduce((s, n) => s + n, 0) === q.total;
    }
    case 'text':
      return typeof v === 'string' && v.length <= q.maxLength;
  }
}

/** True when every visible, non-optional question has a valid answer. */
export function isComplete(a: Answers): boolean {
  return visibleQuestions(a).every((q) => (a[q.id] === undefined ? !!q.optional : isValidAnswer(q, a[q.id])));
}
