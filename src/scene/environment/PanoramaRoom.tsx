import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Pre-rendered interior (Blender Cycles, equirectangular) used as the room.
 * The client sits at the centre and only rotates, so a 360° render gives
 * "real render" quality at almost no GPU cost — important on integrated GPUs.
 *
 * Station directions (camera yaw = -angle): welcome 0°, questionnaire 90°,
 * brief & portfolio 180°, estimate 270°. Panels sit ~4.3 m from the centre.
 */
export function PanoramaRoom({ src = '/scene/rina-interior-pano.jpg', onLoad }: { src?: string; onLoad?: () => void }) {
  const { scene, gl } = useThree();

  useEffect(() => {
    let disposed = false;
    const loader = new THREE.TextureLoader();
    loader.load(
      src,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
        scene.background = tex;
        // the render's centre column faces the brand sign; turn it to -Z (welcome)
        scene.backgroundRotation.set(0, Math.PI / 2, 0);
        onLoad?.();
      },
      undefined,
      () => onLoad?.(), // never block the experience on a failed image: panels still work on the dark background
    );
    return () => {
      disposed = true;
      const bg = scene.background;
      if (bg instanceof THREE.Texture) bg.dispose();
      scene.background = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, scene, gl]);

  return null;
}
