import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type DependencyList } from 'react';
import * as THREE from 'three';
import { useUi } from '../../experience/uiStore';
import { StationActive } from '../atrium/StationGroup';
import { glass, type G } from './canvas2d';
import { frostFragmentShader, frostUniforms, frostVertexShader } from './frost';
import { placement, type Placement } from './place';

/** Texture pixels per metre (logical: what the draw code works in). 260 keeps a 3 m panel at 780 px. */
export const PX_PER_M = 260;

/** Longest side of any panel texture, after the pixel-ratio boost */
export const MAX_TEXTURE_SIDE = 2048;

/**
 * Feedback 1 (Azar 1405): text and buttons looked soft on sharp screens. The canvas behind each panel
 * is now drawn at the screen's pixel ratio — capped at 2× (so a weak laptop is not slowed down) and at
 * MAX_TEXTURE_SIDE — while the draw code keeps working in the same logical pixels as before.
 */
export function textureScale(logicalW: number, logicalH: number, dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1): number {
  const want = Math.min(2, Math.max(1, dpr));
  return Math.max(1, Math.min(want, MAX_TEXTURE_SIDE / Math.max(logicalW, logicalH, 1)));
}

export interface Region {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  enabled?: boolean;
}

export interface PaintState {
  hot: boolean;
  sel: boolean;
  /** id of the hovered click region, if any */
  hotRegion: string | null;
}

export interface GlassPanelProps {
  /** Size in metres */
  w: number;
  h: number;
  /** Where the panel stands around the client … */
  at?: Placement;
  /** … or an explicit pose (e.g. a frame hung on the atrium wall). One of the two is required. */
  pose?: { position: THREE.Vector3; quaternion: THREE.Quaternion };
  /** Draws the panel content on top of the glass background. Pixel units (W × H). */
  draw: (g: G, W: number, H: number, s: PaintState) => void;
  /** Repaint when any of these change */
  deps: DependencyList;
  onClick?: () => void;
  /** Clickable sub-areas in pixel units (for −/+ buttons, grids…) */
  regions?: Region[];
  onRegionClick?: (id: string) => void;
  /** Told when the pointer enters / leaves this panel (e.g. to show details of the hovered card) */
  onHover?: (hot: boolean) => void;
  selected?: boolean;
  /** Draw no glass background (content only) */
  bare?: boolean;
  /** Higher texture resolution (e.g. portfolio frames, used when zooming) */
  pxPerM?: number;
  /** Accessible label exposed via data attribute for tests / screen-reader layer */
  label?: string;
}

const CLICK_SLOP_PX = 6;
const meshRaycast = THREE.Mesh.prototype.raycast;
const noRaycast = () => undefined;

export function GlassPanel({
  w,
  h,
  at,
  pose,
  draw,
  deps,
  onClick,
  regions,
  onRegionClick,
  onHover,
  selected = false,
  bare = false,
  pxPerM = PX_PER_M,
  label,
}: GlassPanelProps) {
  const fontsReady = useUi((s) => s.fontsReady);
  const lang = useUi((s) => s.lang);
  const reducedMotion = useUi((s) => s.reducedMotion);
  const [hot, setHot] = useState(false);
  const [hotRegion, setHotRegion] = useState<string | null>(null);
  const group = useRef<THREE.Group>(null);
  const phase = useMemo(() => Math.random() * 6, []);
  const interactive = !!onClick || !!onRegionClick;
  // hidden atrium stations stay mounted (no texture rebuild on arrival) but must not catch clicks
  const active = useContext(StationActive);

  const { canvas, ctx, texture, W, H, scale } = useMemo(() => {
    // logical size (draw code, click regions) and the sharper backing store behind it
    const W = Math.round(w * pxPerM);
    const H = Math.round(h * pxPerM);
    const scale = textureScale(W, H);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8; // three clamps this to what the GPU supports
    return { canvas, ctx, texture, W, H, scale };
  }, [w, h, pxPerM]);

  useEffect(() => () => texture.dispose(), [texture]);

  // liquid glass: the blurred room shows through the glass parts of the canvas (frost.ts)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { map: { value: texture }, ...frostUniforms },
        vertexShader: frostVertexShader,
        fragmentShader: frostFragmentShader,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [texture],
  );
  useEffect(() => () => material.dispose(), [material]);

  useLayoutEffect(() => {
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    const s: PaintState = { hot: hot && !!onClick, sel: selected, hotRegion };
    if (bare) ctx.clearRect(0, 0, W, H);
    else glass(ctx, W, H, s.hot, selected);
    draw(ctx, W, H, s);
    texture.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas, ctx, texture, W, H, scale, hot, hotRegion, selected, bare, fontsReady, lang, ...deps]);

  const base = useMemo(
    () => (pose ? { position: pose.position.clone(), quaternion: pose.quaternion.clone() } : placement(at!)),
    [pose, at?.angle, at?.radius, at?.y, at?.offset ?? 0], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // gentle float + "come forward" when hovered / selected (towards the camera at the centre)
  const forward = useRef(0);
  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const target = selected ? 0.08 : hot && onClick ? 0.04 : 0;
    forward.current += (target - forward.current) * Math.min(1, dt * 10);
    const k = 1 - forward.current / Math.max(0.01, Math.hypot(base.position.x, base.position.z));
    const bob = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 1.1 + phase) * 0.015;
    g.position.set(base.position.x * k, base.position.y + bob, base.position.z * k);
  });

  const regionAt = (e: ThreeEvent<PointerEvent | MouseEvent>): Region | undefined => {
    if (!regions || !e.uv) return undefined;
    const x = e.uv.x * W;
    const y = (1 - e.uv.y) * H;
    return regions.find((r) => r.enabled !== false && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  };

  const setCursor = (on: boolean) => {
    document.body.style.cursor = on ? 'pointer' : '';
  };

  return (
    <group ref={group} position={base.position} quaternion={base.quaternion}>
      <mesh
        userData={{ label }}
        raycast={active ? meshRaycast : noRaycast}
        onPointerOver={
          interactive
            ? (e) => {
                e.stopPropagation();
                setHot(true);
                onHover?.(true);
                if (onClick) setCursor(true);
              }
            : undefined
        }
        onPointerOut={
          interactive
            ? () => {
                setHot(false);
                setHotRegion(null);
                onHover?.(false);
                setCursor(false);
              }
            : undefined
        }
        onPointerMove={
          regions
            ? (e) => {
                const r = regionAt(e);
                const id = r?.id ?? null;
                if (id !== hotRegion) setHotRegion(id);
                setCursor(!!r || !!onClick);
              }
            : undefined
        }
        onClick={
          interactive
            ? (e) => {
                e.stopPropagation();
                if (e.delta > CLICK_SLOP_PX) return; // it was a drag-to-look
                const r = regionAt(e);
                if (r && onRegionClick) onRegionClick(r.id);
                else if (onClick) onClick();
              }
            : undefined
        }
      >
        <planeGeometry args={[w, h]} />
        <primitive object={material} attach="material" />
      </mesh>
    </group>
  );
}
