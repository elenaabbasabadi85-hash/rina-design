/**
 * Central color tokens. Every color in the UI (CSS variables) and the 3D scene
 * (panels drawn as CanvasTexture, overlays) comes from here.
 *
 * RINA-PLAN-v3 §2: the room is a pre-rendered warm panorama, so there is a
 * single "warm" theme. The old lime-green accent is gone; the accent is brass.
 * No bloom / post-processing (target device: Surface Pro 2017, Intel HD 620).
 */

export type ThemeId = 'warm';

export interface ThemeTokens {
  id: ThemeId;
  /** UI accent: borders of selected cards, buttons, focus ring */
  accent: string;
  /** Lighter brass for hover / highlights */
  accentSoft: string;
  /** Soft ivory used for body text on dark panels */
  ivory: string;
  /** Glass panel fill (drawn into CanvasTexture and used by HTML overlays) */
  panel: string;
  /** Glass panel border */
  panelBorder: string;
  /** Solid dark backing (buttons' text on brass, plaques) */
  plaque: string;
  /** Text */
  textStrong: string;
  textMuted: string;
  /** HTML page background */
  pageBg: string;
}

export const themes: Record<ThemeId, ThemeTokens> = {
  warm: {
    id: 'warm',
    accent: '#C8A46A', // champagne brass
    accentSoft: '#E2C99A',
    ivory: '#F3EEDC',
    panel: 'rgba(38,30,24,0.62)',
    panelBorder: 'rgba(200,164,106,0.55)',
    plaque: '#2A221C',
    textStrong: '#F3EEDC',
    textMuted: '#BFB2A0',
    pageBg: '#2A221C',
  },
};

export const DEFAULT_THEME: ThemeId = 'warm';

/** Writes the theme's HTML-facing tokens as CSS variables on :root. */
export function applyThemeToDocument(id: ThemeId, root: HTMLElement = document.documentElement): void {
  const t = themes[id];
  const vars: Record<string, string> = {
    '--rd-accent': t.accent,
    '--rd-accent-soft': t.accentSoft,
    '--rd-ivory': t.ivory,
    '--rd-panel': t.panel,
    '--rd-panel-border': t.panelBorder,
    '--rd-plaque': t.plaque,
    '--rd-text': t.textStrong,
    '--rd-text-muted': t.textMuted,
    '--rd-page': t.pageBg,
  };
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  root.dataset.theme = id;
}
