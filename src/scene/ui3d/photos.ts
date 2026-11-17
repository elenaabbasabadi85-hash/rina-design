import { create } from 'zustand';
import { PHOTO_SOURCES, photoUrl } from '../../config/photos';
import type { G } from './canvas2d';

/**
 * Real photos for the image pairs and the portfolio (src/config/photos.ts), in every build.
 * Each one is fetched the first time a panel draws it; until then (or if it fails) the procedural
 * picture is drawn, and the panel repaints when the photo arrives.
 */

/** Bumped whenever a photo finishes loading, so the canvas panels that show it repaint */
export const usePhotoVersion = create<{ v: number }>(() => ({ v: 0 }));

const images = new Map<string, HTMLImageElement>();

function image(key: string): HTMLImageElement | null {
  if (!(key in PHOTO_SOURCES) || typeof Image === 'undefined') return null;
  let img = images.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onload = () => usePhotoVersion.setState((s) => ({ v: s.v + 1 }));
    img.src = photoUrl(key);
    images.set(key, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Starts loading the photos of these keys ahead of time */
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
