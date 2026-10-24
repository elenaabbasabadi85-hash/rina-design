/**
 * Central color tokens. Every color in the UI (CSS variables) and the 3D scene
 * (Three.js materials, lights, post-processing) comes from here.
 */

export type ThemeId = 'kilimanjaro' | 'canyon';

export interface ThemeTokens {
  id: ThemeId;
  /** Main surfaces */
  floor: string;
  wall: string;
  ceiling: string;
  /** Columns (bifurcated pillars) */
  column: string;
  /** Primary light lines and UI accent */
  accent: string;
  /** Secondary light lines (ivory in Kilimanjaro, magenta in Canyon) */
  accentSecondary: string;
  /** Soft ivory used for thin light lines */
  ivory: string;
  /** Glass tint and cool light */
  glass: string;
  /** Dark plaque / panel backing behind text */
  plaque: string;
  /** Text */
  textStrong: string;
  textMuted: string;
  /** HTML page background */
  pageBg: string;
  /** Scene lighting and post-processing */
  hemisphereIntensity: number;
  bloomIntensity: number;
  bloomThreshold: number;
  exposure: number;
}

export const themes: Record<ThemeId, ThemeTokens> = {
  kilimanjaro: {
    id: 'kilimanjaro',
    floor: '#3D3D3D', // Volcanic Slag
    wall: '#EBECEE', // Alpine Ice
    ceiling: '#EBECEE',
    column: '#EBECEE',
    accent: '#C4E326', // Lichen Green
    accentSecondary: '#F3EEDC',
    ivory: '#F3EEDC',
    glass: '#EBECEE',
    plaque: '#3D3D3D',
    textStrong: '#3D3D3D',
    textMuted: '#8A8C8F', // Summit Stone
    pageBg: '#EBECEE',
    hemisphereIntensity: 0.5,
    bloomIntensity: 0.4,
    bloomThreshold: 0.9,
    exposure: 1,
  },
  canyon: {
    id: 'canyon',
    floor: '#070C30',
    wall: '#16246A',
    ceiling: '#16246A',
    column: '#6B2C91', // purple columns
    accent: '#FF5A2C', // Orangeade
    accentSecondary: '#E6007E', // magenta
    ivory: '#F3EEDC',
    glass: '#7BA4DB', // sky blue
    plaque: '#070C30',
    textStrong: '#F5F6FA',
    textMuted: '#7BA4DB',
    pageBg: '#070C30',
    hemisphereIntensity: 0.35,
    bloomIntensity: 0.65,
    bloomThreshold: 0.9,
    exposure: 1,
  },
};

export const DEFAULT_THEME: ThemeId = 'kilimanjaro';

/** Writes the theme's HTML-facing tokens as CSS variables on :root. */
export function applyThemeToDocument(id: ThemeId, root: HTMLElement = document.documentElement): void {
  const t = themes[id];
  const vars: Record<string, string> = {
    '--rd-floor': t.floor,
    '--rd-wall': t.wall,
    '--rd-column': t.column,
    '--rd-accent': t.accent,
    '--rd-accent-2': t.accentSecondary,
    '--rd-ivory': t.ivory,
    '--rd-glass': t.glass,
    '--rd-plaque': t.plaque,
    '--rd-text': t.textStrong,
    '--rd-text-muted': t.textMuted,
    '--rd-page': t.pageBg,
  };
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  root.dataset.theme = id;
}
