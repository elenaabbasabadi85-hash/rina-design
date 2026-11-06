import type { Axis, AxisVector } from './axes';

/**
 * All scoring weights (RINA-PLAN-v3 §4). Edit here; tests guard the caps.
 * Sign convention of axes: see axes.ts (negative = first pole of the axis name).
 * These weights are design heuristics, not scientifically validated.
 */

// ------------------------------------------------------------------ section C: image pairs

/** Each pair moves only its own axis; "both" = 0. Right image is the first option (RTL). */
export const PAIR_EFFECTS: Record<string, { axis: Axis; right: number; left: number }> = {
  // interior / commercial
  C1: { axis: 'modern_classic', right: -3, left: 3 }, // simple lines | mouldings, cornices
  C2: { axis: 'warm_cool', right: -3, left: 3 }, // wood, cream, yellow light | white, grey, white light
  C3: { axis: 'minimal_layered', right: -3, left: 3 }, // empty surfaces | books, objects, pattern
  C4: { axis: 'open_refuge', right: -3, left: 3 }, // big window, open view | small nook, lower ceiling
  C5: { axis: 'natural_industrial', right: -3, left: 3 }, // wood, stone, plants | concrete, metal, brick
  C6: { axis: 'curved_geometric', right: -3, left: 3 }, // fluid form | angular
  C7: { axis: 'bright_dramatic', right: -3, left: 3 }, // even daylight | local light and shadow
  // facade
  CF1: { axis: 'modern_classic', right: -3, left: 3 },
  CF2: { axis: 'minimal_layered', right: -3, left: 3 }, // unified | detailed
  CF3: { axis: 'warm_cool', right: -3, left: 3 }, // travertine, brick | composite, glass
  CF4: { axis: 'curved_geometric', right: -3, left: 3 },
  CF5: { axis: 'bright_dramatic', right: 3, left: -3 }, // striking (dramatic) | in harmony with the street (calm)
};

export const PAIR_CAP = 3;

// ------------------------------------------------------------------ section B: small nudges

/** The total section-B effect on any one axis is clamped to ±SECTION_B_CAP. */
export const SECTION_B_CAP = 1;

/** question → option → effect. Multi-select answers add up (then the cap applies). */
export const SECTION_B_NUDGES: Record<string, Record<string, Partial<AxisVector>>> = {
  B2: {
    reading_calm: { open_refuge: 1 },
    hosting: { open_refuge: -1 },
  },
  B3: {
    open: { open_refuge: -1 },
    closed: { open_refuge: 1 },
  },
  B4: {
    storage: { minimal_layered: -1 },
    daylight: { open_refuge: -1, bright_dramatic: -1 },
    privacy_noise: { open_refuge: 1 },
  },
  B5: {
    most: { minimal_layered: 1 },
  },
  B2C: {
    trust: { modern_classic: 1 },
    intimacy: { warm_cool: -1, open_refuge: 1 },
    luxury: { modern_classic: 1, bright_dramatic: 1 },
    energy: { open_refuge: -1 },
  },
  B1F: {
    light_connection: { open_refuge: -1, bright_dramatic: -1 },
  },
};

// ------------------------------------------------------------------ free text (api/analyze-text)

/** The total free-text effect on any one axis is clamped to ±TEXT_CAP. Never touches price, time or quality. */
export const TEXT_CAP = 2;

// ------------------------------------------------------------------ quality tier suggestion (estimate)

/** Points (out of 10) at which a priority counts as "high". */
export const QUALITY_PRIORITY_THRESHOLD = 4;
