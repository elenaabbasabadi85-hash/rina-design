/** The four professional palettes (PRD FR-3; question C8). Labels live in i18n under `palettes.<id>`. */

export const PALETTE_IDS = ['warm_neutral', 'contemporary_mono', 'natural_earth', 'deep_jewel'] as const;

export type PaletteId = (typeof PALETTE_IDS)[number];

export const PALETTES: Record<PaletteId, readonly [string, string, string, string]> = {
  warm_neutral: ['#F3EEE6', '#D9CBB8', '#A68A6D', '#4A3F35'],
  contemporary_mono: ['#F5F5F3', '#BEBEBC', '#6E6E6C', '#1E1E1E'],
  natural_earth: ['#E7DFD0', '#A3AE8A', '#C26B4A', '#5B4636'],
  deep_jewel: ['#0F4C3A', '#1B2A49', '#8C2F39', '#C9A34A'],
};
