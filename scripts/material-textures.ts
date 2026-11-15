/**
 * Usage: npm run materials -- <folder with the unzipped ambientCG 1K-JPG downloads>
 *
 * Builds the small detail textures behind the material swatches (src/scene/ui3d/materials.ts) into
 * public/assets/materials/. Every source is CC0 from ambientCG (https://ambientcg.com), listed in ASSETS.md.
 *
 * Each colour map becomes a neutral grey "detail" tile (mean exactly mid-grey), so the page can lay it
 * over any colour with an overlay blend: the grain, veining or brushing stays real, while the colour
 * comes from the palette. 320 px, WebP — a few KB each, loaded only inside the 3D space.
 */
import sharp from 'sharp';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = process.argv[2];
if (!SRC) throw new Error('pass the folder that holds the unzipped ambientCG downloads');
const OUT = 'public/assets/materials';
mkdirSync(OUT, { recursive: true });

/** output name → ambientCG asset id. `contrast` > 1 strengthens a faint texture (plaster, microcement). */
const SOURCES: Record<string, { id: string; contrast?: number; rotate?: number }> = {
  plaster: { id: 'Plaster001', contrast: 2.2 },
  microcement: { id: 'Concrete034', contrast: 2 },
  travertine: { id: 'Travertine009', contrast: 1.6 },
  limestone: { id: 'Travertine004', contrast: 0.9 },
  marble: { id: 'Marble012', contrast: 1.2 },
  wood: { id: 'Wood049', contrast: 1.1 },
  metal: { id: 'Metal009', contrast: 1.2 },
  terracotta: { id: 'GlazedTerracotta001', contrast: 1.1 },
  glazed_tile: { id: 'GlazedTerracotta002', contrast: 1.1 },
};

for (const [name, { id, contrast = 1, rotate = 0 }] of Object.entries(SOURCES)) {
  const file = join(SRC, id, `${id}_1K-JPG_Color.jpg`);
  const grey = sharp(file).rotate(rotate).greyscale().resize(320, 320);
  const { channels } = await grey.clone().stats();
  const mean = channels[0]!.mean;
  // centre on mid-grey (no colour shift under an overlay blend), scale the detail by `contrast`
  await grey
    .linear(contrast, 128 - mean * contrast)
    .webp({ quality: 78 })
    .toFile(`${OUT}/${name}.webp`);
  console.log(`${name}.webp  ← ${id}  ${(statSync(`${OUT}/${name}.webp`).size / 1024).toFixed(1)} KB`);
}
