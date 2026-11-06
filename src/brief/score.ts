import { AXES, AXIS_MAX, AXIS_MIN, zeroVector, type Axis, type AxisVector } from '../config/axes';
import { visibleAnswers, type Answers } from '../config/questions';
import { PAIR_EFFECTS, SECTION_B_CAP, SECTION_B_NUDGES, TEXT_CAP } from '../config/scoring';

/** A suggested axis shift from the free-text analysis (api/analyze-text, phase 4). */
export interface TextAdjustment {
  axis: Axis;
  delta: number;
  /** Exact substring of the client's text that justifies it */
  quote: string;
}

export interface TraceEntry {
  source: string;
  axis: Axis;
  delta: number;
}

export interface ScoreResult {
  vector: AxisVector;
  /** Every contribution before capping, for the admin "analysis trace" */
  trace: TraceEntry[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Client taste vector on the 7 axes. Pure and deterministic.
 * C pairs: ±3 on their axis · section B: total ≤ ±1 per axis · free text: total ≤ ±2 per axis.
 */
export function scoreAnswers(answers: Answers, textAdjustments: readonly TextAdjustment[] = []): ScoreResult {
  const a = visibleAnswers(answers);
  const trace: TraceEntry[] = [];
  const pairs = zeroVector();
  const b = zeroVector();
  const text = zeroVector();

  for (const [qid, eff] of Object.entries(PAIR_EFFECTS)) {
    const v = a[qid];
    const delta = v === 'right' ? eff.right : v === 'left' ? eff.left : 0;
    if (delta !== 0) {
      pairs[eff.axis] += delta;
      trace.push({ source: qid, axis: eff.axis, delta });
    }
  }

  for (const [qid, byOption] of Object.entries(SECTION_B_NUDGES)) {
    const v = a[qid];
    const chosen = Array.isArray(v) ? v : typeof v === 'string' ? [v] : [];
    for (const opt of chosen) {
      const eff = byOption[opt];
      if (!eff) continue;
      for (const axis of AXES) {
        const delta = eff[axis];
        if (delta) {
          b[axis] += delta;
          trace.push({ source: `${qid}:${opt}`, axis, delta });
        }
      }
    }
  }

  for (const adj of textAdjustments) {
    if (!AXES.includes(adj.axis) || !Number.isFinite(adj.delta)) continue;
    text[adj.axis] += adj.delta;
    trace.push({ source: 'text', axis: adj.axis, delta: adj.delta });
  }

  const vector = zeroVector();
  for (const axis of AXES) {
    vector[axis] = clamp(
      pairs[axis] + clamp(b[axis], -SECTION_B_CAP, SECTION_B_CAP) + clamp(text[axis], -TEXT_CAP, TEXT_CAP),
      AXIS_MIN,
      AXIS_MAX,
    );
  }
  return { vector, trace };
}
