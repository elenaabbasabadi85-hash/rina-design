/**
 * Usage: npm run hero
 * Builds the homepage hero background from Elena's clean render (references/home/hero-clean.png,
 * her own image, cleared for the public site) into public/assets/hero/:
 *   hero-1672.{webp,jpg}   desktop, full source width (1672 × 941)
 *   hero-1200.{webp,jpg}   smaller laptops / tablets
 *   hero-mobile.{webp,jpg} portrait crop centred on the guide figure, for phones
 *   guide-mask{,-mobile}.png  the guide's silhouette (from references/home/hero-mask.png, made locally by
 *                             scripts/hero-mask.py) so the ribbon can pass behind her, never over her
 * The ribbon is NOT in the image: it is drawn live in code (src/app/HeroRibbon.tsx).
 */
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { mkdirSync, statSync } from 'node:fs';

const SRC = 'references/home/hero-clean.png';
const OUT = 'public/assets/hero';
mkdirSync(OUT, { recursive: true });

const meta = await sharp(SRC).metadata();
const W = meta.width!, H = meta.height!;

/** Portrait crop for phones: the guide stands at ~53% of the width */
const MOBILE_W = Math.round(H * 0.68);
const mobileLeft = Math.max(0, Math.min(W - MOBILE_W, Math.round(W * 0.53 - MOBILE_W / 2)));

const jobs: { name: string; img: () => sharp.Sharp }[] = [
  { name: 'hero-1672', img: () => sharp(SRC) },
  { name: 'hero-1200', img: () => sharp(SRC).resize({ width: 1200 }) },
  { name: 'hero-mobile', img: () => sharp(SRC).extract({ left: mobileLeft, top: 0, width: MOBILE_W, height: H }) },
];

for (const { name, img } of jobs) {
  await img().webp({ quality: 78, effort: 6 }).toFile(`${OUT}/${name}.webp`);
  await img().jpeg({ quality: 80, mozjpeg: true, progressive: true }).toFile(`${OUT}/${name}.jpg`);
  for (const ext of ['webp', 'jpg']) console.log(`${name}.${ext}  ${(statSync(`${OUT}/${name}.${ext}`).size / 1024).toFixed(0)} KB`);
}

// The guide's silhouette, at half resolution (the ribbon is soft; the edge is feathered anyway)
const MASK = 'references/home/hero-mask.png';
if (existsSync(MASK)) {
  const half = { width: Math.round(W / 2) };
  await sharp(MASK).resize(half).png({ compressionLevel: 9, palette: false }).toFile(`${OUT}/guide-mask.png`);
  await sharp(MASK)
    .extract({ left: mobileLeft, top: 0, width: MOBILE_W, height: H })
    .resize({ width: Math.round(MOBILE_W / 2) })
    .png({ compressionLevel: 9 })
    .toFile(`${OUT}/guide-mask-mobile.png`);
  for (const f of ['guide-mask.png', 'guide-mask-mobile.png']) console.log(`${f}  ${(statSync(`${OUT}/${f}`).size / 1024).toFixed(0)} KB`);
}

