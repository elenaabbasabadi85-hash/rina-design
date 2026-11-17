import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useAtrium, useTargetStop, walk } from '../../experience/atrium';
import { useUi } from '../../experience/uiStore';
import { EYE } from '../CameraRig';
import { keepSet, PANO_ROTATION, panoUrl, WALK_SECONDS, walkMix } from '../atrium/stops';
import { setFrostSource } from '../ui3d/frost';

/**
 * The Guggenheim atrium (RINA-PLAN-v3 §7): one equirectangular Cycles render per stop,
 * drawn on a sphere with a ShaderMaterial (not scene.background) so two stops can crossfade.
 * Only the current, previous and next panorama stay in memory (~45 MB GPU each on the Surface).
 */
const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D tA;
uniform sampler2D tB;
uniform float mixv;
uniform float rot;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float c = cos(rot), s = sin(rot);
  d = vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z);
  vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  // seam-free mip level: at the wrap-around column take the x-derivative of the shifted coordinate
  vec2 gx = dFdx(uv), gy = dFdy(uv);
  float u2 = fract(uv.x + 0.5);
  float gx2 = dFdx(u2), gy2 = dFdy(u2);
  if (abs(gx2) < abs(gx.x)) gx.x = gx2;
  if (abs(gy2) < abs(gy.x)) gy.x = gy2;
  vec4 a = textureGrad(tA, uv, gx, gy);
  vec4 b = mixv > 0.0 ? textureGrad(tB, uv, gx, gy) : a;
  gl_FragColor = mix(a, b, mixv);
  #include <colorspace_fragment>
}`;

interface Entry {
  promise: Promise<THREE.Texture | null>;
  tex: THREE.Texture | null;
  dead: boolean;
}

export function AtriumRoom({ onLoad }: { onLoad?: () => void }) {
  const gl = useThree((s) => s.gl);
  const target = useTargetStop();
  const cache = useRef(new Map<number, Entry>());
  const trans = useRef<{ t: number; to: number } | null>(null);
  const token = useRef(0);
  const firstLoad = useRef(true);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: { tA: { value: null }, tB: { value: null }, mixv: { value: 0 }, rot: { value: PANO_ROTATION } },
        vertexShader,
        fragmentShader,
      }),
    [],
  );
  const geometry = useMemo(() => new THREE.SphereGeometry(40, 64, 32), []);

  const load = (i: number): Promise<THREE.Texture | null> => {
    const hit = cache.current.get(i);
    if (hit) return hit.promise;
    const entry: Entry = { promise: Promise.resolve(null), tex: null, dead: false };
    entry.promise = new Promise((resolve) => {
      new THREE.TextureLoader().load(
        panoUrl(i),
        (tex) => {
          if (entry.dead) {
            tex.dispose();
            return resolve(null);
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
          entry.tex = tex;
          resolve(tex);
        },
        undefined,
        () => resolve(null), // a missing image never blocks the flow: panels still work
      );
    });
    cache.current.set(i, entry);
    return entry.promise;
  };

  /** Drop everything outside previous/current/next, except what the shader still samples. */
  const trim = (stop: number) => {
    const keep = keepSet(stop);
    const u = material.uniforms;
    for (const [i, e] of cache.current) {
      if (keep.includes(i) || (e.tex && (e.tex === u.tA!.value || e.tex === u.tB!.value))) continue;
      e.dead = true;
      e.tex?.dispose();
      cache.current.delete(i);
    }
  };

  const arrive = (stop: number) => {
    const u = material.uniforms;
    u.tA!.value = u.tB!.value;
    u.mixv!.value = 0;
    trans.current = null;
    walk.k = null;
    walk.heading = stop;
    // the glass panels of this stop blur this panorama behind them
    setFrostSource((u.tA!.value as THREE.Texture | null)?.image as CanvasImageSource | undefined, PANO_ROTATION);
    useAtrium.getState().set({ shown: stop, walking: false });
    trim(stop);
  };

  useEffect(() => {
    const my = ++token.current;
    const u = material.uniforms;
    const { shown } = useAtrium.getState();
    // a walk still running: land it first, then start the new one
    if (trans.current) arrive(trans.current.to);
    const moving = !firstLoad.current && target !== shown;
    if (moving) useAtrium.getState().set({ walking: true });

    load(target).then((tex) => {
      if (my !== token.current) return;
      const instant = firstLoad.current || !moving || useUi.getState().reducedMotion || !tex || !u.tA!.value;
      if (tex) u.tB!.value = tex;
      if (instant) {
        if (tex) u.tA!.value = tex;
        arrive(target);
        if (firstLoad.current) {
          firstLoad.current = false;
          onLoad?.();
        }
      } else {
        trans.current = { t: 0, to: target };
        walk.heading = target; // turn while walking, not while the panorama is still loading
      }
      for (const n of keepSet(target)) void load(n); // preload the neighbours
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  useEffect(
    () => () => {
      for (const e of cache.current.values()) {
        e.dead = true;
        e.tex?.dispose();
      }
      cache.current.clear();
      material.dispose();
      geometry.dispose();
      walk.k = null;
      setFrostSource(null);
    },
    [material, geometry],
  );

  useFrame((_, rawDt) => {
    const tr = trans.current;
    if (!tr) return;
    tr.t += Math.min(0.05, rawDt) / WALK_SECONDS;
    const k = Math.min(1, tr.t);
    material.uniforms.mixv!.value = walkMix(k);
    walk.k = k;
    if (k >= 1) arrive(tr.to);
  });

  return <mesh geometry={geometry} material={material} position={EYE} renderOrder={-1} frustumCulled={false} />;
}
