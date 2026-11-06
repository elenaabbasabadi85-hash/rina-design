import { AXES, type AxisVector } from './axes';
import type { PaletteId } from './palettes';

/**
 * The six "space personas" (PRD FR-4) and their reference vectors on the 7 axes
 * (see axes.ts for the sign convention: negative = first pole of the axis name).
 *
 * The vectors were derived from the PRD descriptions (subtitle, dominant traits,
 * palette, materials). They are NOT scientifically validated (RINA-PLAN-v3 §3.5);
 * edit freely, the tests check the properties that matter (distinctness, determinism).
 *
 * Persona = highest cosine similarity between the client's vector and these.
 * Display labels (name, subtitle, materials, tags) live in i18n under `personas.<id>`.
 */

export const PERSONA_IDS = [
  'contemporary_minimal',
  'japandi',
  'neoclassical_luxury',
  'warm_contemporary',
  'modern_industrial',
  'organic_natural',
] as const;

export type PersonaId = (typeof PERSONA_IDS)[number];

export type QualityTier = 'economy' | 'standard' | 'luxury';

export interface Persona {
  id: PersonaId;
  /** Reference direction on the 7 axes, each −10..+10 */
  vector: AxisVector;
  palette: PaletteId;
  /** Starting point for the suggested quality tier (priorities can shift it) */
  qualityHint: QualityTier;
}

export const PERSONAS: Record<PersonaId, Persona> = {
  // سکوتی که نفس می‌کشد — modern, minimal, open · plaster, glass, light wood · contemporary mono
  contemporary_minimal: {
    id: 'contemporary_minimal',
    vector: {
      modern_classic: -8,
      warm_cool: 3,
      minimal_layered: -9,
      open_refuge: -7,
      natural_industrial: -1,
      curved_geometric: 4,
      bright_dramatic: -6,
    },
    palette: 'contemporary_mono',
    qualityHint: 'standard',
  },
  // آرامش شرقی، گرمای شمالی — minimal, nature, warm · oak, linen, handmade ceramic · warm neutral
  japandi: {
    id: 'japandi',
    vector: {
      modern_classic: -5,
      warm_cool: -5,
      minimal_layered: -7,
      open_refuge: 2,
      natural_industrial: -8,
      curved_geometric: -2,
      bright_dramatic: -3,
    },
    palette: 'warm_neutral',
    qualityHint: 'standard',
  },
  // اصالت با زبان امروز — luxury, classic · marble, brass, velvet · deep jewel
  neoclassical_luxury: {
    id: 'neoclassical_luxury',
    vector: {
      modern_classic: 9,
      warm_cool: -3,
      minimal_layered: 7,
      open_refuge: 3,
      natural_industrial: -1,
      curved_geometric: -3,
      bright_dramatic: 6,
    },
    palette: 'deep_jewel',
    qualityHint: 'luxury',
  },
  // مدرن، اما صمیمی — modern, warm · walnut, travertine, fabric · warm neutral
  warm_contemporary: {
    id: 'warm_contemporary',
    vector: {
      modern_classic: -5,
      warm_cool: -8,
      minimal_layered: 1,
      open_refuge: 3,
      natural_industrial: -4,
      curved_geometric: -3,
      bright_dramatic: 3,
    },
    palette: 'warm_neutral',
    qualityHint: 'standard',
  },
  // خام، صادق، جسور — industrial, modern · exposed concrete, black metal, brick · contemporary mono
  modern_industrial: {
    id: 'modern_industrial',
    vector: {
      modern_classic: -4,
      warm_cool: 4,
      minimal_layered: 2,
      open_refuge: -3,
      natural_industrial: 10,
      curved_geometric: 6,
      bright_dramatic: 5,
    },
    palette: 'contemporary_mono',
    qualityHint: 'standard',
  },
  // خانه‌ای که با طبیعت زندگی می‌کند — nature, open · stone, natural wood, plants · natural earth
  organic_natural: {
    id: 'organic_natural',
    vector: {
      modern_classic: -2,
      warm_cool: -5,
      minimal_layered: -2,
      open_refuge: -7,
      natural_industrial: -10,
      curved_geometric: -8,
      bright_dramatic: -5,
    },
    palette: 'natural_earth',
    qualityHint: 'standard',
  },
};

/** Used when the client's vector carries no direction (e.g. every pair answered "both"). */
export const FALLBACK_PERSONA: PersonaId = 'warm_contemporary';

export function cosineSimilarity(a: AxisVector, b: AxisVector): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const axis of AXES) {
    dot += a[axis] * b[axis];
    na += a[axis] * a[axis];
    nb += b[axis] * b[axis];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / Math.sqrt(na * nb);
}

export interface PersonaMatch {
  id: PersonaId;
  /** Cosine similarity −1..1 */
  similarity: number;
  /** Shown to the client: similarity mapped to 0..100 and rounded */
  percent: number;
}

/**
 * All six personas ranked best-first. Deterministic: ties are broken by the
 * fixed order of PERSONA_IDS. A zero vector returns the fallback persona first.
 */
export function rankPersonas(client: AxisVector): PersonaMatch[] {
  const isZero = AXES.every((a) => client[a] === 0);
  const matches = PERSONA_IDS.map((id, order) => {
    const similarity = isZero ? (id === FALLBACK_PERSONA ? 1 : 0) : cosineSimilarity(client, PERSONAS[id].vector);
    return { id, similarity, percent: Math.round(Math.max(0, similarity) * 100), order };
  });
  matches.sort((x, y) => y.similarity - x.similarity || x.order - y.order);
  return matches.map(({ id, similarity, percent }) => ({ id, similarity, percent }));
}
