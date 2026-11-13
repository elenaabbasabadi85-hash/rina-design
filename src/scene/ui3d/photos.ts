import { create } from 'zustand';
import type { G } from './canvas2d';

/**
 * Real inspiration photos for the LOCAL class build only (scripts/classPhotos.ts, `npm run class`).
 * In every normal and Vercel build VITE_CLASS_PHOTOS is not defined, CLASS_PHOTOS is empty, no
 * image is ever requested, and drawPhoto always returns false (the procedural picture is drawn).
 */

function parse(raw: unknown): Record<string, string> {
  if (typeof raw !== 'string') return {};
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].startsWith('/class-photos/')));
  } catch {
    return {};
  }
}

/** key (`C1.right`, `portfolio.niloufar`…) → URL of the local copy */
export const CLASS_PHOTOS: Readonly<Record<string, string>> = parse(import.meta.env.VITE_CLASS_PHOTOS);
export const HAS_CLASS_PHOTOS = Object.keys(CLASS_PHOTOS).length > 0;

/** Bumped whenever a photo finishes loading, so the canvas panels that show it repaint */
export const usePhotoVersion = create<{ v: number }>(() => ({ v: 0 }));

const images = new Map<string, HTMLImageElement>();

function image(key: string): HTMLImageElement | null {
  const url = CLASS_PHOTOS[key];
  if (!url || typeof Image === 'undefined') return null;
  let img = images.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onload = () => usePhotoVersion.setState((s) => ({ v: s.v + 1 }));
    img.src = url;
    images.set(key, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Starts loading the photos of these keys ahead of time (no-op outside the class build) */
export function preloadPhotos(keys: readonly string[]): void {
  for (const k of keys) image(k);
}

/** Draws the photo for `key` cropped to fill the box ("cover"). False if there is none (yet). */
export function drawPhoto(key: string | undefined, g: G, x: number, y: number, w: number, h: number): boolean {
  const img = key ? image(key) : null;
  if (!img) return false;
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  return true;
}

// class build: fetch every photo up front, so a pair card never flips from drawing to photo
if (HAS_CLASS_PHOTOS) preloadPhotos(Object.keys(CLASS_PHOTOS));
