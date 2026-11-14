/**
 * LOCAL-ONLY class build: real inspiration photos instead of the procedural pictures.
 *
 * The photos in references/inspiration/ are from the internet, not the office's (RINA-PLAN-v3 §2).
 * They are gitignored, never copied to public/, and must never reach the public Vercel site.
 *
 *   npm run class        → builds into dist-class/ (never dist/) and serves it on http://localhost:4174
 *
 * Without class mode (every normal build, every Vercel build) this plugin does nothing at all:
 * no photo is read, emitted or referenced, and the page draws its procedural pictures.
 * Class mode also refuses to run on Vercel (process.env.VERCEL) as a second lock.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export const PHOTO_DIR = 'references/inspiration';
export const PHOTO_URL_BASE = '/class-photos/';
export const CLASS_OUT_DIR = 'dist-class';
/** Longest side of the copies served to the page: sharp enough for a 3D panel, light for the Surface */
const MAX_SIDE = 1280;

/**
 * Which photo goes where. Keys: `<question>.<side>` for the image pairs (section C, `right` = first
 * pole of the axis) and `portfolio.<item id>` for the sample portfolio frames. Anything not listed
 * keeps its procedural picture. Only file names live in git — never the photos.
 */
export const CLASS_PHOTO_MAP: Readonly<Record<string, string>> = {
  // C1 modern ↔ classic
  'C1.right': '1703431103-kRMi.jpg', // dark modern kitchen, straight lines, no ornament
  'C1.left': 'download (4).jfif', // arched windows, stone fireplace, mouldings
  // C2 warm ↔ cool
  'C2.right': 'Warm Luxury Living Room with Dark Marble Fireplace & Cozy Earthy Tones.jfif', // wood, earth tones, firelight
  'C2.left': 'download (6).jfif', // white, pale grey, white light
  // C3 minimal ↔ layered
  'C3.right': 'download (7).jfif', // white sideboard, almost empty surfaces
  'C3.left': 'Colorful Tropical Living Room Ideas to Brighten Your Home.jfif', // art, patterned cushions, objects
  // C4 open & bright ↔ cosy & enclosed
  'C4.right': '1705509613-3JfN.jfif', // double height, glass wall, long view
  'C4.left': 'download (5).jfif', // round nook, low light, enclosed corner
  // C5 natural ↔ industrial
  'C5.right': 'df56c11ad0737d261c26560a0951e600.jpg', // tree, plants, marble, daylight
  'C5.left': 'Moody Industrial Loft Living Room Ideas With Exposed Brick, Concrete and Warm Lighting.jfif', // brick, concrete, metal
  // C6 curved ↔ geometric
  'C6.right': '971323aaf3668dd9c8be9b8ad18d8b11.jpg', // sculpted spiral stair, flowing forms
  'C6.left': '1703431079-3SDZ.jpg', // rectangular cabinetry, straight joints
  // C7 even bright light ↔ dramatic light
  'C7.right': '1705509612-UpIN.jfif', // even daylight everywhere
  'C7.left': '20 Cozy Book Nook Designs For Your Perfect Reading___.jfif', // one lamp, deep shadow (small original: 236 px)
  // CF1 facade modern ↔ classic (only two facade photos: the other facade pairs stay procedural)
  'CF1.right': 'download (3).jfif', // curved white balconies, glass
  'CF1.left': 'Elegant French-Style Villa with Private Pool in Barcelona.jfif', // arches, cornices, wrought iron
  // sample portfolio (labelled «نمونه‌کار نمایشی»): all 12 items, each its own photo, so no grid shows one twice
  'portfolio.niloufar': '1705509612-UpIN.jfif', // warm contemporary, wood stair, daylight
  'portfolio.aseman': 'download (7).jfif', // contemporary minimal
  'portfolio.kouhsar': '1705509613-3JfN.jfif', // open, trees, pale wood
  'portfolio.madar': 'Moody Industrial Loft Living Room Ideas With Exposed Brick, Concrete and Warm Lighting.jfif',
  'portfolio.kakh': 'download (4).jfif', // neoclassical hall
  'portfolio.golestan': 'Colorful Tropical Living Room Ideas to Brighten Your Home.jfif', // plants, natural colours
  'portfolio.sayeh': 'Warm Luxury Living Room with Dark Marble Fireplace & Cozy Earthy Tones.jfif',
  'portfolio.ketab': 'download (5).jfif', // reading nook
  'portfolio.arghavan': 'download (3).jfif', // modern facade
  'portfolio.baharestan': 'Elegant French-Style Villa with Private Pool in Barcelona.jfif', // classic facade
  'portfolio.mouj': 'df56c11ad0737d261c26560a0951e600.jpg', // «موج»: curved atrium with a tree
  'portfolio.kooche': 'download (6).jfif', // calm, light, japandi-like
};

/** URL of each key's copy, for the page (only defined in class mode) */
export const photoUrls = (keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, `${PHOTO_URL_BASE}${encodeURIComponent(k)}.jpg`]));

/** Class mode is on with `--mode class` or VITE_LOCAL_PHOTOS=1 (e.g. in .env.local). */
export function isClassMode(mode: string, env: Record<string, string | undefined>): boolean {
  return mode === 'class' || env.VITE_LOCAL_PHOTOS === '1';
}

/** The second lock: class mode must never run in a Vercel build. */
export function assertNotOnVercel(env: Record<string, string | undefined>): void {
  if (env.VERCEL) throw new Error('Class mode (internet photos) must never be built on Vercel. Unset VITE_LOCAL_PHOTOS / do not use --mode class there.');
}

async function resized(file: string): Promise<Buffer> {
  const { default: sharp } = await import('sharp'); // dev dependency, loaded only in class mode
  return sharp(readFileSync(file)).rotate().resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

export function classPhotos(enabled: boolean, root = process.cwd()): Plugin {
  // keys whose photo is actually on this laptop
  const available = () => Object.keys(CLASS_PHOTO_MAP).filter((k) => existsSync(join(root, PHOTO_DIR, CLASS_PHOTO_MAP[k]!)));
  return {
    name: 'rina-class-photos',
    config() {
      if (!enabled) return;
      assertNotOnVercel(process.env);
      const keys = available();
      const missing = Object.keys(CLASS_PHOTO_MAP).length - keys.length;
      console.log(`\n  [class photos] LOCAL CLASS BUILD — ${keys.length} internet photos from ${PHOTO_DIR}/${missing ? ` (${missing} missing)` : ''}. Never deploy this build.\n`);
      return {
        build: { outDir: CLASS_OUT_DIR, emptyOutDir: true },
        define: { 'import.meta.env.VITE_CLASS_PHOTOS': JSON.stringify(JSON.stringify(photoUrls(keys))) },
      };
    },
    configureServer(server) {
      if (!enabled) return;
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        if (!url.startsWith(PHOTO_URL_BASE)) return next();
        const key = decodeURIComponent(url.slice(PHOTO_URL_BASE.length).replace(/\.jpg$/, ''));
        const name = CLASS_PHOTO_MAP[key];
        const file = name && join(root, PHOTO_DIR, name);
        if (!file || !existsSync(file)) return next();
        res.setHeader('Content-Type', 'image/jpeg');
        res.end(await resized(file));
      });
    },
    async generateBundle() {
      if (!enabled) return;
      for (const key of available()) {
        this.emitFile({ type: 'asset', fileName: `${PHOTO_URL_BASE.slice(1)}${key}.jpg`, source: await resized(join(root, PHOTO_DIR, CLASS_PHOTO_MAP[key]!)) });
      }
    },
  };
}
