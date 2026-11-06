/**
 * The 7 taste axes (RINA-PLAN-v3 §4). Every axis runs from −10 to +10.
 *
 * Sign convention: an axis named `a_b` is −10 at pole `a` and +10 at pole `b`.
 *   modern_classic:     −10 modern        … +10 classic
 *   warm_cool:          −10 warm          … +10 cool
 *   minimal_layered:    −10 minimal       … +10 layered
 *   open_refuge:        −10 open & bright … +10 cosy & enclosed
 *   natural_industrial: −10 natural       … +10 industrial
 *   curved_geometric:   −10 curved        … +10 geometric
 *   bright_dramatic:    −10 even daylight … +10 dramatic, local light
 *
 * In the questionnaire's image pairs (section C) the right-hand image is pole `a`
 * (negative) and the left-hand image is pole `b` (positive).
 */

export const AXES = [
  'modern_classic',
  'warm_cool',
  'minimal_layered',
  'open_refuge',
  'natural_industrial',
  'curved_geometric',
  'bright_dramatic',
] as const;

export type Axis = (typeof AXES)[number];

export type AxisVector = Record<Axis, number>;

export const AXIS_MIN = -10;
export const AXIS_MAX = 10;

export function zeroVector(): AxisVector {
  return Object.fromEntries(AXES.map((a) => [a, 0])) as AxisVector;
}
