import { create } from 'zustand';
import { PALETTE_MATERIALS, type MaterialKind, type MaterialSwatch, type PaletteId } from '../../config/palettes';
import { roundRect, type G } from './canvas2d';

/**
 * Realistic material swatches for the palette selector and the brief.
 *
 * The surface detail comes from real photographed materials (CC0, ambientCG; see ASSETS.md and
 * scripts/material-textures.ts), stored as neutral-grey detail tiles. The colour comes from the
 * palette: base tone + detail tile (overlay blend) + soft light from the top + a sheen whose
 * strength follows how glossy the material is. Until a tile has loaded the swatch is drawn
 * without detail (never broken), and panels repaint when it arrives.
 */

/** Bumped whenever a detail tile finishes loading, so the canvas panels that show it repaint */
export const useMaterialVersion = create<{ v: number }>(() => ({ v: 0 }));

/** Which detail tile each material uses, how strongly, at what scale, and how glossy it is */
const LOOK: Record<MaterialKind, { tile: string; detail: number; scale: number; gloss: number }> = {
  plaster: { tile: 'plaster', detail: 0.85, scale: 0.9, gloss: 0.04 },
  microcement: { tile: 'microcement', detail: 0.9, scale: 0.8, gloss: 0.1 },
  travertine: { tile: 'travertine', detail: 1, scale: 0.7, gloss: 0.12 },
  limestone: { tile: 'limestone', detail: 0.85, scale: 0.65, gloss: 0.06 },
  marble: { tile: 'marble', detail: 1, scale: 0.75, gloss: 0.3 },
  wood: { tile: 'wood', detail: 1, scale: 0.6, gloss: 0.14 },
  metal: { tile: 'metal', detail: 0.9, scale: 0.7, gloss: 0.45 },
  terracotta: { tile: 'terracotta', detail: 0.9, scale: 0.8, gloss: 0.22 },
  glazed_tile: { tile: 'glazed_tile', detail: 0.9, scale: 0.8, gloss: 0.4 },
  lacquer: { tile: 'microcement', detail: 0.18, scale: 1.2, gloss: 0.5 },
};

const tiles = new Map<string, HTMLImageElement>();

function tile(name: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = tiles.get(name);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onload = () => useMaterialVersion.setState((s) => ({ v: s.v + 1 }));
    img.src = `/assets/materials/${name}.webp`;
    tiles.set(name, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Start loading every tile (called when the palette question or the brief mounts) */
export function preloadMaterials(): void {
  for (const k of Object.values(LOOK)) tile(k.tile);
}

/** One material swatch filling a rounded box: real surface detail in the palette's colour. */
export function drawMaterial(g: G, s: MaterialSwatch, x: number, y: number, w: number, h: number, radius = 12) {
  const look = LOOK[s.kind];
  g.save();
  roundRect(g, x, y, w, h, radius);
  g.clip();

  // 1. the base tone
  g.fillStyle = s.hex;
  g.fillRect(x, y, w, h);

  // 2. real surface detail, colour-neutral (overlay on a mid-grey tile keeps the hue)
  const img = tile(look.tile);
  if (img) {
    const size = Math.max(w, h) / look.scale; // tile drawn larger than the box = finer, calmer detail
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = look.detail;
    g.drawImage(img, x + (w - size) / 2, y + (h - size) / 2, size, size);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  // 3. soft daylight from the top-start corner, falling off across the surface
  const light = g.createLinearGradient(x, y, x + w, y + h);
  light.addColorStop(0, 'rgba(255,248,236,0.16)');
  light.addColorStop(0.55, 'rgba(255,248,236,0)');
  light.addColorStop(1, 'rgba(20,12,6,0.16)');
  g.fillStyle = light;
  g.fillRect(x, y, w, h);

  // 4. sheen: a soft diagonal highlight, only as strong as the material is glossy
  if (look.gloss > 0.05) {
    const sheen = g.createLinearGradient(x, y + h * 0.1, x + w * 0.7, y + h * 0.9);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.42, `rgba(255,255,255,${(look.gloss * 0.55).toFixed(3)})`);
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = sheen;
    g.fillRect(x, y, w, h);
  }
  g.restore();

  // 5. a fine edge, like a cut sample
  roundRect(g, x + 0.5, y + 0.5, w - 1, h - 1, radius);
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.stroke();
}

/** A palette's four materials as a 2 × 2 sample board. */
export function drawBoard(g: G, palette: PaletteId, x: number, y: number, w: number, h: number, gap = 8, radius = 12) {
  const cw = (w - gap) / 2;
  const ch = (h - gap) / 2;
  PALETTE_MATERIALS[palette].forEach((s, i) => {
    drawMaterial(g, s, x + (i % 2) * (cw + gap), y + Math.floor(i / 2) * (ch + gap), cw, ch, radius);
  });
}

/** A palette's four materials as a row of small square chips centred on cx (brief card). */
export function drawChipRow(g: G, palette: PaletteId, cx: number, cy: number, size: number, gap: number) {
  const n = PALETTE_MATERIALS[palette].length;
  const x0 = cx - (n * size + (n - 1) * gap) / 2;
  PALETTE_MATERIALS[palette].forEach((s, i) => drawMaterial(g, s, x0 + i * (size + gap), cy - size / 2, size, size, size * 0.22));
}
