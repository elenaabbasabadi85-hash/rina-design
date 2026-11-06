import { PANEL_RADIUS, type Placement } from '../ui3d/place';

/**
 * Brief station (180°) and the portfolio beside it (140°, to the viewer's left of the brief).
 * Each faces the client squarely, so small text stays legible on the Surface's screen.
 */
export const BRIEF_ANGLE = 180;
export const BRIEF_CARD = { w: 3.3, h: 2.75, pxPerM: 280 };

export const PORTFOLIO_ANGLE = 140;
export const FRAME = { w: 1.3, h: 0.95 };

/** 2×2 frames; index 0 is top on the reading-start side (right in RTL). */
export const PORTFOLIO_FRAMES: { at: Placement }[] = [
  [0.68, 2.0],
  [-0.68, 2.0],
  [0.68, 0.98],
  [-0.68, 0.98],
].map(([dx, y]) => ({ at: { angle: PORTFOLIO_ANGLE, radius: PANEL_RADIUS, y: y!, offset: dx! } }));
