import type { AxisVector } from '../config/axes';
import { BRIEF_MAX_LINES, BRIEF_RULES, type BriefFlag } from '../config/briefRules';
import type { PaletteId } from '../config/palettes';
import { PERSONAS, rankPersonas, type PersonaId, type PersonaMatch } from '../config/personas';
import { branchOf, visibleAnswers, type Answers, type Branch } from '../config/questions';
import { scoreAnswers, type TextAdjustment, type TraceEntry } from './score';

export interface BriefLine {
  ruleId: string;
  /** i18n keys */
  needKey: string;
  suggestionKey: string;
}

export interface DesignBrief {
  branch: Branch | undefined;
  persona: PersonaId;
  /** All six, best first — the card shows the top two with their percent */
  matches: PersonaMatch[];
  vector: AxisVector;
  trace: TraceEntry[];
  /** Space programme, 3–5 lines (fewer only if the questionnaire is incomplete) */
  lines: BriefLine[];
  /** Everything the office must know, from all matching rules (not only the shown lines) */
  flags: BriefFlag[];
  palette: { chosen: PaletteId | undefined; suggested: PaletteId };
  /** i18n key of the persona's materials list */
  materialsKey: string;
  /** Free-text chips (quotes) — removable by the client in the UI */
  insights: TextAdjustment[];
}

/** Applicable rules, best first, one per group, capped at BRIEF_MAX_LINES. Deterministic. */
export function selectBriefRules(answers: Answers) {
  const a = visibleAnswers(answers);
  const matching = BRIEF_RULES.map((r, order) => ({ r, order }))
    .filter(({ r }) => r.when(a))
    .sort((x, y) => y.r.priority - x.r.priority || x.order - y.order)
    .map(({ r }) => r);

  const seenGroups = new Set<string>();
  const unique = matching.filter((r) => {
    if (!r.group) return true;
    if (seenGroups.has(r.group)) return false;
    seenGroups.add(r.group);
    return true;
  });

  const flags = [...new Set(unique.flatMap((r) => (r.flag ? [r.flag] : [])))];
  return { lines: unique.slice(0, BRIEF_MAX_LINES), flags };
}

export function buildBrief(answers: Answers, textAdjustments: readonly TextAdjustment[] = []): DesignBrief {
  const a = visibleAnswers(answers);
  const { vector, trace } = scoreAnswers(a, textAdjustments);
  const matches = rankPersonas(vector);
  const persona = matches[0]!.id;
  const { lines, flags } = selectBriefRules(a);
  const chosen = (a.C8 ?? a.CF6) as PaletteId | undefined;

  return {
    branch: branchOf(a),
    persona,
    matches,
    vector,
    trace,
    lines: lines.map((r) => ({
      ruleId: r.id,
      needKey: `brief.rules.${r.id}.need`,
      suggestionKey: `brief.rules.${r.id}.suggestion`,
    })),
    flags,
    palette: { chosen, suggested: PERSONAS[persona].palette },
    materialsKey: `personas.${persona}.materials`,
    insights: [...textAdjustments],
  };
}
