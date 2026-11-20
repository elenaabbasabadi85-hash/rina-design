/**
 * Usage: npm run mascot
 * Turns the original mascot PNGs in assets-src/mascot/ (transparent, 880x1168) into the web copies
 * public/mascot/<pose>.webp, at most 512 px tall, alpha kept, WebP. The originals are kept in the
 * repo but are not deployed; only the webp copies are.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

export const POSES = ['hello', 'thinking', 'pointing', 'happy', 'bye'] as const;
const SRC = 'assets-src/mascot';
const OUT = 'public/mascot';
const MAX_HEIGHT = 512;
mkdirSync(OUT, { recursive: true });

let total = 0;
for (const pose of POSES) {
  const src = join(SRC, `${pose}.png`);
  if (!existsSync(src)) throw new Error(`missing ${src}`);
  const buf = await sharp(readFileSync(src))
    .resize({ height: MAX_HEIGHT, withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toBuffer();
  writeFileSync(join(OUT, `${pose}.webp`), buf);
  total += statSync(join(OUT, `${pose}.webp`)).size;
  console.log(`${pose}.webp  ${(buf.length / 1024).toFixed(0)} KB`);
}
console.log(`total ${(total / 1024).toFixed(0)} KB`);
