/**
 * Usage: npm run photos
 * Turns the mapped originals in references/inspiration/ (src/config/photos.ts) into web copies:
 * public/assets/photos/<key>.webp, at most 960 px on the long side (a 3D picture card is about
 * 400 px wide and a portfolio frame about 620 px), WebP quality 78, EXIF stripped, upright.
 * The originals are not needed by the site; only these copies are committed and deployed.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { PHOTO_DIR, PHOTO_SOURCES } from '../src/config/photos.js';

const OUT = 'public/assets/photos';
const MAX_SIDE = 960;
mkdirSync(OUT, { recursive: true });

let total = 0;
const missing: string[] = [];
for (const [key, name] of Object.entries(PHOTO_SOURCES)) {
  const src = join(PHOTO_DIR, name);
  if (!existsSync(src)) {
    missing.push(`${key} (${name})`);
    continue;
  }
  const out = join(OUT, `${key}.webp`);
  const buf = await sharp(readFileSync(src))
    .rotate()
    .resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78, effort: 6 })
    .toBuffer();
  writeFileSync(out, buf);
  const { width, height } = await sharp(buf).metadata();
  total += statSync(out).size;
  console.log(`  ${key.padEnd(22)} ${width}×${height}  ${(buf.length / 1024).toFixed(0)} KB`);
}
console.log(`\n${Object.keys(PHOTO_SOURCES).length - missing.length} photos, ${(total / 1024).toFixed(0)} KB in ${OUT}/`);
if (missing.length) {
  console.log(`missing originals:\n  ${missing.join('\n  ')}`);
  process.exitCode = 1;
}
