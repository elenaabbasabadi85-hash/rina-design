import { Canvas } from '@react-three/fiber';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CameraRig } from '../scene/CameraRig';
import { DebugBridge } from './DebugBridge';
import { PanoramaRoom } from '../scene/environment/PanoramaRoom';
import { BriefStation } from '../scene/stations/BriefStation';
import { EstimateStation } from '../scene/stations/EstimateStation';
import { QuestionStation } from '../scene/stations/QuestionStation';
import { WelcomeStation } from '../scene/stations/WelcomeStation';
import { setCanvasLanguage } from '../scene/ui3d/canvas2d';
import { music } from './audio';
import { currentQuestion } from '../flow/store';
import { flowStore, STAGE_VIEW } from './flow';
import { Overlays } from './Overlays';
import { useUi } from './uiStore';

/**
 * The full-screen 3D experience (RINA-PLAN-v3 phase 2).
 * Target device: Surface Pro 2017 (Intel HD 620) → pixel ratio ≤ 1.25, no post-processing,
 * no transmission materials; panels are CanvasTexture planes.
 */
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

export default function Experience({ onExit }: { onExit: () => void }) {
  const { i18n } = useTranslation();

  // language → canvas text direction/font + repaint
  useEffect(() => {
    const apply = (lng: string) => {
      const lang = lng === 'en' ? 'en' : 'fa';
      setCanvasLanguage(lang);
      useUi.getState().set({ lang });
    };
    apply(i18n.language);
    i18n.on('languageChanged', apply);
    return () => i18n.off('languageChanged', apply);
  }, [i18n]);

  // canvas text needs the web fonts loaded before the first paint
  useEffect(() => {
    const fonts = ['400 40px Vazirmatn', '700 40px Vazirmatn'];
    Promise.all(fonts.map((f) => document.fonts.load(f)))
      .catch(() => undefined)
      .finally(() => useUi.getState().set({ fontsReady: true }));
  }, []);

  // resume where the client was (session storage) and lock page scroll
  useEffect(() => {
    useUi.getState().goView(STAGE_VIEW[flowStore.getState().stage]);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const ui = useUi.getState();
      if (ui.zoom) ui.setZoom(null);
    };
    window.addEventListener('keydown', onKey);
    if (DEBUG) {
      const w = window as unknown as { __rina?: Record<string, unknown> };
      w.__rina = Object.assign(w.__rina ?? {}, {
        flow: flowStore,
        ui: useUi,
        current: () => {
          const q = currentQuestion(flowStore.getState());
          return q ? { id: q.id, type: q.type, optional: !!q.optional } : null;
        },
      });
    }
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
      music.stop();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-page text-white" style={{ touchAction: 'none' }}>
      <Canvas
        flat
        dpr={[1, 1.25]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 66, near: 0.05, far: 100, position: [0, 1.2, 0] }}
        className="!fixed inset-0"
      >
        <PanoramaRoom onLoad={() => useUi.getState().set({ panoReady: true })} />
        <CameraRig />
        <WelcomeStation />
        <QuestionStation />
        <BriefStation />
        <EstimateStation />
        {DEBUG && <DebugBridge />}
      </Canvas>
      <Overlays onExit={onExit} />
    </div>
  );
}
