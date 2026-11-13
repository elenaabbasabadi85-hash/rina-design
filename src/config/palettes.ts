/** The four professional palettes (PRD FR-3; question C8), revised by Elena on 22 Aban 1405 (livelier). Labels live in i18n under `palettes.<id>`. */

export const PALETTE_IDS = ['warm_neutral', 'contemporary_mono', 'natural_earth', 'deep_jewel'] as const;

export type PaletteId = (typeof PALETTE_IDS)[number];

export const PALETTES: Record<PaletteId, readonly [string, string, string, string]> = {
  warm_neutral: ['#F7F0E6', '#E0C9A6', '#B5793F', '#3B2E26'],
  contemporary_mono: ['#FAFAF8', '#C3C6C9', '#4A5056', '#121417'],
  natural_earth: ['#EDE3D1', '#7E9465', '#D2693C', '#4A3827'],
  deep_jewel: ['#0E5248', '#1E3A6E', '#9B2335', '#D4A437'],
};
