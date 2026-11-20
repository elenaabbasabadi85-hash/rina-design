import * as THREE from 'three';

/**
 * "Background blur" for the liquid-glass panels, without post-processing (target: Intel HD 620).
 *
 * The room is a known panorama, so the blur is prepared once per stop: the panorama is shrunk to a
 * tiny, soft copy (384 × 192) and every glass panel samples that copy in the direction it is seen
 * from the eye. One extra texture read per panel pixel, no render targets, no second pass.
 * Until a copy exists (or in the classic room) `uFrost` is 0 and panels are plain translucent glass.
 */

const BASE_W = 48;
const BASE_H = 24;
const WRAP = 8; // columns repeated on each side, so the blur has no seam where the panorama wraps
const STEPS = 3; // ×2 each: 48 → 384

const texture = typeof document === 'undefined' ? null : new THREE.CanvasTexture(document.createElement('canvas'));
if (texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
}

/** Shared by every glass panel material (the same objects, so one update reaches them all). */
export const frostUniforms = {
  tBlur: { value: texture },
  uFrost: { value: 0 },
  uRot: { value: 0 },
};

function scaled(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w, h);
  return c;
}

/**
 * Prepares the soft copy of an equirectangular panorama. `rotation` is the panorama's turn about Y,
 * as in the room's own shader. Pass null to switch the blur off.
 */
export function setFrostSource(image: CanvasImageSource | null | undefined, rotation = 0): void {
  if (!texture) return;
  if (!image) {
    frostUniforms.uFrost.value = 0;
    return;
  }
  try {
    // shrink in steps (each one averages), down to a few dozen pixels
    const small = scaled(scaled(scaled(image, 512, 256), 160, 80), BASE_W, BASE_H);
    // repeat the edge columns, then grow back in ×2 steps: every step softens a little more
    let wide = document.createElement('canvas');
    wide.width = BASE_W + 2 * WRAP;
    wide.height = BASE_H;
    const g = wide.getContext('2d')!;
    for (const dx of [-BASE_W, 0, BASE_W]) g.drawImage(small, WRAP + dx, 0);
    for (let i = 0; i < STEPS; i++) wide = scaled(wide, wide.width * 2, wide.height * 2);
    const k = 2 ** STEPS;
    const out = texture.image as HTMLCanvasElement;
    out.width = BASE_W * k;
    out.height = BASE_H * k;
    out.getContext('2d')!.drawImage(wide, -WRAP * k, 0);
    texture.needsUpdate = true;
    frostUniforms.uRot.value = rotation;
    frostUniforms.uFrost.value = 1;
  } catch {
    frostUniforms.uFrost.value = 0; // e.g. a tainted image: plain glass, never a broken panel
  }
}

export const frostVertexShader = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/**
 * `map` is the panel's canvas (straight alpha). Where the canvas holds glass (alpha above the soft
 * shadow's), the blurred room replaces whatever is behind the panel; the canvas goes on top as usual.
 */
export const frostFragmentShader = /* glsl */ `
uniform sampler2D map;
uniform sampler2D tBlur;
uniform float uFrost;
uniform float uRot;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  // a slight negative mip bias keeps small text crisp when the panel is seen smaller than its texture
  vec4 ui = texture2D(map, vUv, -0.5);
  float frost = uFrost * smoothstep(0.34, 0.56, ui.a);
  vec3 rgb = ui.rgb;
  float alpha = ui.a;
  if (frost > 0.0) {
    vec3 d = normalize(vWorld - cameraPosition);
    float c = cos(uRot), s = sin(uRot);
    d = vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z);
    vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
    vec3 blur = texture2D(tBlur, uv).rgb;
    alpha = 1.0 - (1.0 - frost) * (1.0 - ui.a);
    rgb = (frost * (1.0 - ui.a) * blur + ui.a * ui.rgb) / max(alpha, 0.0001);
  }
  gl_FragColor = vec4(rgb, alpha);
  #include <colorspace_fragment>
}`;
