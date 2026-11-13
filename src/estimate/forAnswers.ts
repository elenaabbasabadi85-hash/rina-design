import { buildBrief } from '../brief/buildBrief';
import type { QualityTier } from '../config/personas';
import type { Answers, PointsValue } from '../config/questions';
import { estimate, estimateInputFromAnswers, suggestQualityTier, type EstimateResult, type RateTable } from './engine';

export interface EstimateForAnswers {
  suggested: QualityTier;
  tier: QualityTier;
  result: EstimateResult;
}

/**
 * The estimate a client sees: from the questionnaire answers, the tier they picked (if any) and the
 * office's rate table — and from nothing else. The free-text analysis is deliberately not a
 * parameter (RINA-PLAN-v3 §4: free text never affects price, time or quality tier): the suggested
 * tier uses the persona of the answers alone, even when the text chips move the brief's persona.
 */
export function estimateForAnswers(answers: Answers, chosenTier: QualityTier | undefined, rates: RateTable): EstimateForAnswers {
  const base = buildBrief(answers);
  const priorities = (answers.D1 ?? answers.D1F) as PointsValue | undefined;
  const suggested = suggestQualityTier(base.persona, priorities, base.branch);
  const tier = chosenTier ?? suggested;
  const input = estimateInputFromAnswers(answers, tier);
  const result: EstimateResult = input ? estimate(input, rates) : { status: 'unavailable', reason: 'invalid_quantity' };
  return { suggested, tier, result };
}
