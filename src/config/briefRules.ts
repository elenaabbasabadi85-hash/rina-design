import type { Answers, CountersValue } from './questions';
import { branchOf } from './questions';

/**
 * Fixed "need → suggestion" templates for the design brief's space programme
 * (RINA-PLAN-v3 §4). No free generation: text comes from i18n
 * `brief.rules.<id>.need` and `brief.rules.<id>.suggestion`.
 *
 * The brief shows the 3–5 highest-priority rules that apply. Rules in the same
 * `group` are alternatives: only the first matching one is used.
 * `flag` marks something the office must know (shown as a label in the brief and email).
 */

export type BriefFlag =
  | 'inspect_utilities'
  | 'check_regulations'
  | 'phased_execution'
  | 'child_safety'
  | 'accessibility';

export interface BriefRule {
  id: string;
  priority: number;
  group?: string;
  flag?: BriefFlag;
  when: (a: Answers) => boolean;
}

export const BRIEF_MIN_LINES = 3;
export const BRIEF_MAX_LINES = 5;

// ------------------------------------------------------------------ helpers

const is = (id: string, value: string) => (a: Answers) => a[id] === value;
const has = (id: string, value: string) => (a: Answers) => {
  const v = a[id];
  return Array.isArray(v) && v.includes(value);
};
const count = (a: Answers, key: string) => {
  const v = a.B1 as CountersValue | undefined;
  return v?.counts?.[key] ?? 0;
};
const toggle = (a: Answers, key: string) => {
  const v = a.B1 as CountersValue | undefined;
  return v?.toggles?.[key] === true;
};
const and =
  (...fs: ((a: Answers) => boolean)[]) =>
  (a: Answers) =>
    fs.every((f) => f(a));

// ------------------------------------------------------------------ rules

export const BRIEF_RULES: readonly BriefRule[] = [
  // ---- safety / office flags (all branches)
  { id: 'old_building', priority: 98, flag: 'inspect_utilities', when: is('A6AGE', 'gt25') },
  {
    id: 'occupied',
    priority: 70,
    flag: 'phased_execution',
    when: (a) => (a.A1 === 'interior_renovation' || a.A1 === 'facade_renovation') && a.A7 === 'yes',
  },

  // ---- main need (interior + commercial)
  { id: 'need_storage', priority: 100, group: 'need', when: is('B4', 'storage') },
  { id: 'need_daylight', priority: 100, group: 'need', when: is('B4', 'daylight') },
  { id: 'need_circulation', priority: 100, group: 'need', when: is('B4', 'circulation') },
  { id: 'need_privacy_noise', priority: 100, group: 'need', when: is('B4', 'privacy_noise') },
  { id: 'need_identity', priority: 100, group: 'need', when: is('B4', 'identity') },

  // ---- household (residential interior)
  { id: 'accessibility', priority: 95, flag: 'accessibility', when: (a) => toggle(a, 'accessibility') },
  { id: 'children', priority: 80, flag: 'child_safety', when: (a) => count(a, 'children') > 0 },
  { id: 'seniors', priority: 78, when: (a) => count(a, 'seniors') > 0 },
  { id: 'pet', priority: 50, when: (a) => toggle(a, 'pet') },

  // ---- kitchen (cooking × layout combos first, then layout alone)
  { id: 'cooking_semi_open', priority: 90, group: 'kitchen', when: and(has('B2', 'cooking'), is('B3', 'semi_open')) },
  { id: 'cooking_open', priority: 88, group: 'kitchen', when: and(has('B2', 'cooking'), is('B3', 'open')) },
  { id: 'cooking_closed', priority: 88, group: 'kitchen', when: and(has('B2', 'cooking'), is('B3', 'closed')) },
  { id: 'cooking', priority: 60, group: 'kitchen', when: has('B2', 'cooking') },
  { id: 'layout_open', priority: 55, group: 'kitchen', when: is('B3', 'open') },
  { id: 'layout_semi_open', priority: 55, group: 'kitchen', when: is('B3', 'semi_open') },
  { id: 'layout_closed', priority: 55, group: 'kitchen', when: is('B3', 'closed') },

  // ---- routines
  { id: 'wfh', priority: 75, when: has('B2', 'wfh') },
  { id: 'hosting', priority: 65, when: has('B2', 'hosting') },
  { id: 'kids_play', priority: 58, when: has('B2', 'kids_play') },
  { id: 'reading_calm', priority: 45, when: has('B2', 'reading_calm') },
  { id: 'exercise', priority: 40, when: has('B2', 'exercise') },

  // ---- furniture
  { id: 'keep_most', priority: 44, when: is('B5', 'most') },
  { id: 'keep_few', priority: 35, when: is('B5', 'few') },

  // ---- commercial / office
  { id: 'exp_trust', priority: 92, group: 'experience', when: is('B2C', 'trust') },
  { id: 'exp_intimacy', priority: 92, group: 'experience', when: is('B2C', 'intimacy') },
  { id: 'exp_luxury', priority: 92, group: 'experience', when: is('B2C', 'luxury') },
  { id: 'exp_energy', priority: 92, group: 'experience', when: is('B2C', 'energy') },
  { id: 'brand_has', priority: 72, group: 'brand', when: is('B3C', 'has_brand') },
  { id: 'brand_in_progress', priority: 62, group: 'brand', when: is('B3C', 'in_progress') },
  { id: 'brand_none', priority: 62, group: 'brand', when: is('B3C', 'no_brand') },
  { id: 'high_capacity', priority: 68, when: (a) => typeof a.B1CN === 'number' && a.B1CN >= 50 },
  { id: 'visitors_waiting', priority: 54, when: is('B1C', 'visitors') },

  // ---- facade
  { id: 'goal_identity', priority: 100, group: 'goal', when: is('B1F', 'identity') },
  { id: 'goal_light', priority: 100, group: 'goal', when: is('B1F', 'light_connection') },
  { id: 'goal_wear', priority: 100, group: 'goal', when: is('B1F', 'reduce_wear') },
  { id: 'goal_value', priority: 100, group: 'goal', when: is('B1F', 'added_value') },
  { id: 'regulations_check', priority: 96, group: 'rules', flag: 'check_regulations', when: is('B2F', 'check') },
  { id: 'regulations_known', priority: 60, group: 'rules', when: is('B2F', 'known') },
  { id: 'orient_south_west', priority: 80, group: 'orient', when: (a) => a.B3F === 'south' || a.B3F === 'west' },
  { id: 'orient_north', priority: 70, group: 'orient', when: is('B3F', 'north') },
  { id: 'orient_east', priority: 60, group: 'orient', when: is('B3F', 'east') },
  { id: 'orient_unknown', priority: 50, group: 'orient', when: is('B3F', 'unknown') },
  { id: 'ground_commercial', priority: 75, group: 'ground', when: is('B4F', 'commercial') },
  { id: 'ground_parking', priority: 58, group: 'ground', when: is('B4F', 'parking') },
  { id: 'ground_residential', priority: 52, group: 'ground', when: is('B4F', 'residential') },

  // ---- fallbacks by space in scope (guarantee at least 3 lines for small interior jobs)
  { id: 'space_bedroom', priority: 12, when: (a) => branchOf(a) !== 'facade' && has('A3', 'bedroom')(a) },
  { id: 'space_bathroom', priority: 11, when: (a) => branchOf(a) !== 'facade' && has('A3', 'bathroom')(a) },
  { id: 'space_entrance', priority: 10, when: (a) => branchOf(a) !== 'facade' && has('A3', 'entrance')(a) },
  { id: 'space_kitchen', priority: 9, when: (a) => branchOf(a) !== 'facade' && has('A3', 'kitchen')(a) },
  { id: 'space_living', priority: 8, when: (a) => branchOf(a) !== 'facade' && has('A3', 'living')(a) },
  { id: 'space_whole', priority: 7, when: (a) => branchOf(a) !== 'facade' && has('A3', 'whole_unit')(a) },
];
