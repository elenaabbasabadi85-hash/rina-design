/**
 * Real photos for the image pairs (section C) and the sample portfolio, in the public site
 * (Elena, Aban 1405 — they used to be shown only in the local class build).
 *
 * Keys: `<question>.<side>` for the image pairs (`right` = first pole of the axis) and
 * `portfolio.<item id>` for the portfolio frames. Anything not listed keeps its procedural picture.
 * Values: the original in references/inspiration/; `npm run photos` (scripts/photos.ts) turns each
 * into a web-sized WebP at public/assets/photos/<key>.webp, which is what the site loads.
 * The labels «تصویر نمونه» and «نمونه‌کار نمایشی» stay on every picture.
 */

export const PHOTO_DIR = 'references/inspiration';
export const PHOTO_URL_BASE = '/assets/photos/';

export const PHOTO_SOURCES: Readonly<Record<string, string>> = {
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

/** Keys that have a photo */
export const PHOTO_KEYS: readonly string[] = Object.keys(PHOTO_SOURCES);

/** URL of a key's web copy (under public/) */
export const photoUrl = (key: string) => `${PHOTO_URL_BASE}${key}.webp`;
