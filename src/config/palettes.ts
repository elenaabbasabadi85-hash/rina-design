/**
 * Coordinated material palettes (question C8 / CF6; redesign brief Phase 6, 24 Aban 1405).
 *
 * Each palette is a small "material board": four real materials in named colours that belong
 * together, instead of flat colour bars. Together they cover the colours Elena asked for: warm
 * ivory, sand beige, olive green, terracotta, deep burgundy, cobalt blue, warm taupe, charcoal,
 * champagne bronze and natural stone tones (plus natural oak and walnut).
 *
 * The first four ids are the earlier palettes (kept so stored requests, persona suggestions and
 * tests stay valid); `sand_stone` and `cobalt_marble` are new. Labels live in i18n under
 * `palettes.<id>`, `materials.<kind>` and `colours.<colour>`. A palette never changes any score.
 */

export const PALETTE_IDS = ['warm_neutral', 'sand_stone', 'natural_earth', 'cobalt_marble', 'deep_jewel', 'contemporary_mono'] as const;

export type PaletteId = (typeof PALETTE_IDS)[number];

export type MaterialKind =
  | 'plaster'
  | 'microcement'
  | 'travertine'
  | 'limestone'
  | 'marble'
  | 'wood'
  | 'metal'
  | 'terracotta'
  | 'glazed_tile'
  | 'lacquer';

export type ColourKey =
  | 'warm_ivory'
  | 'sand_beige'
  | 'olive_green'
  | 'terracotta'
  | 'deep_burgundy'
  | 'cobalt_blue'
  | 'warm_taupe'
  | 'charcoal'
  | 'champagne_bronze'
  | 'light_travertine'
  | 'beige_limestone'
  | 'stone_grey'
  | 'white_marble'
  | 'natural_oak'
  | 'walnut'
  | 'smoked_oak';

export interface MaterialSwatch {
  kind: MaterialKind;
  colour: ColourKey;
  /** base tone of the finished surface */
  hex: string;
}

type Board = readonly [MaterialSwatch, MaterialSwatch, MaterialSwatch, MaterialSwatch];

const m = (kind: MaterialKind, colour: ColourKey, hex: string): MaterialSwatch => ({ kind, colour, hex });

/** walls/ground · main surface · wood or textile tone · metal or accent */
export const PALETTE_MATERIALS: Record<PaletteId, Board> = {
  warm_neutral: [
    m('plaster', 'warm_ivory', '#EDE3D2'),
    m('travertine', 'light_travertine', '#DCCBB0'),
    m('wood', 'natural_oak', '#B98C5D'),
    m('metal', 'champagne_bronze', '#B8955F'),
  ],
  sand_stone: [
    m('plaster', 'sand_beige', '#D6C0A0'),
    m('limestone', 'beige_limestone', '#CDBA9C'),
    m('microcement', 'warm_taupe', '#9A8876'),
    m('wood', 'walnut', '#6A4932'),
  ],
  natural_earth: [
    m('plaster', 'olive_green', '#7B8360'),
    m('terracotta', 'terracotta', '#B5613C'),
    m('wood', 'natural_oak', '#B98C5D'),
    m('limestone', 'beige_limestone', '#CDBA9C'),
  ],
  cobalt_marble: [
    m('glazed_tile', 'cobalt_blue', '#2A4B8C'),
    m('marble', 'white_marble', '#E8E5E0'),
    m('plaster', 'warm_ivory', '#EDE3D2'),
    m('metal', 'champagne_bronze', '#B8955F'),
  ],
  deep_jewel: [
    m('lacquer', 'deep_burgundy', '#6A2131'),
    m('wood', 'walnut', '#6A4932'),
    m('travertine', 'light_travertine', '#DCCBB0'),
    m('metal', 'champagne_bronze', '#B8955F'),
  ],
  contemporary_mono: [
    m('microcement', 'charcoal', '#3B3936'),
    m('limestone', 'stone_grey', '#B3A897'),
    m('wood', 'smoked_oak', '#5B4A3B'),
    m('metal', 'champagne_bronze', '#B8955F'),
  ],
};

/** The four base tones of each palette (brief swatches, manager email, admin panel). */
export const PALETTES = Object.fromEntries(
  PALETTE_IDS.map((id) => [id, PALETTE_MATERIALS[id].map((s) => s.hex)]),
) as unknown as Record<PaletteId, readonly [string, string, string, string]>;
