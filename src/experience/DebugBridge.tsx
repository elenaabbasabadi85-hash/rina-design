import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';

/**
 * Only mounted with `?debug`: lets scripts/walkthrough.ts click real 3D panels.
 * screenOf(label, u, v) → pixel coordinates of a point on the labelled panel
 * (u: 0 = left edge … 1 = right edge, v: 0 = top … 1 = bottom), or null if not visible.
 */
export function DebugBridge() {
  const { scene, camera, size } = useThree();
  useEffect(() => {
    const w = window as unknown as { __rina?: Record<string, unknown> };
    w.__rina = w.__rina ?? {};
    w.__rina.screenOf = (label: string, u = 0.5, v = 0.5) => {
      let found: THREE.Mesh | null = null;
      scene.traverse((o) => {
        if (!found && (o as THREE.Mesh).isMesh && o.userData.label === label) found = o as THREE.Mesh;
      });
      if (!found) return null;
      const mesh = found as THREE.Mesh;
      for (let o: THREE.Object3D | null = mesh; o; o = o.parent) if (!o.visible) return null; // atrium: station at another stop
      const geo = mesh.geometry as THREE.PlaneGeometry;
      const { width, height } = geo.parameters;
      const p = new THREE.Vector3((u - 0.5) * width, (0.5 - v) * height, 0);
      mesh.localToWorld(p);
      p.project(camera);
      if (p.z > 1) return null;
      return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
    };
    w.__rina.labels = () => {
      const out: string[] = [];
      scene.traverse((o) => {
        if (o.userData.label) out.push(o.userData.label as string);
      });
      return out;
    };
  }, [scene, camera, size]);
  return null;
}
