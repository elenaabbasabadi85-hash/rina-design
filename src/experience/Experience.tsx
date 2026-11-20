import { Canvas } from '@react-three/fiber';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CameraRig } from '../scene/CameraRig';
import { DebugBridge } from './DebugBridge';
import { StationGroup } from '../scene/atrium/StationGroup';
import { AtriumRoom } from '../scene/environment/AtriumRoom';
import { PanoramaRoom } from '../scene/environment/PanoramaRoom';
import { BriefStation } from '../scene/stations/BriefStation';
import { EstimateStation } from '../scene/stations/EstimateStation';
import { QuestionStation } from '../scene/stations/QuestionStation';
import { WelcomeStation } from '../scene/stations/WelcomeStation';
import { setCanvasLanguage } from '../scene/ui3d/canvas2d';
import { music } from './audio';
import { backTarget } from './backGesture';
import { useFolder } from './StageFolder';
import { activeAdjustments } from '../analysis/contract';
import type { WorkType } from '../config/questions';
import { buildBrief } from '../brief/buildBrief';
import { analysisOf, currentQuestion } from '../flow/store';
import { flowStore, STAGE_VIEW } from './flow';
import { Overlays } from './Overlays';
import { useAtrium } from './atrium';
import { ROOM, useUi } from './uiStore';

/**
 * The full-screen 3D experience (RINA-PLAN-v3 phase 2, atrium §7; `?room=classic` = the earlier round room).
 * Target device: Surface Pro 2017 (Intel HD 620) → pixel ratio ≤ 1.25, no post-processing,
 * no transmission materials; panels are CanvasTexture planes.
 */
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

/**
 * Where the homepage asked to land: the portfolio, or the consultation (optionally with the work type
 * the visitor picked in the homepage nav, preselected on A1 — still visible and changeable there).
 */
export type EntryIntent = { kind: 'portfolio' } | { kind: 'consult'; workType?: WorkType };

export default function Experience({ onExit, intent }: { onExit: () => void; intent?: EntryIntent }) {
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
    const fonts = ['400 40px Vazirmatn', '500 40px Vazirmatn', '700 40px Vazirmatn', '500 40px Manrope'];
    Promise.all(fonts.map((f) => document.fonts.load(f)))
      .catch(() => undefined)
      .finally(() => useUi.getState().set({ fontsReady: true }));
  }, []);

  // resume where the client was (session storage) and lock page scroll
  useEffect(() => {
    useUi.getState().goView(STAGE_VIEW[flowStore.getState().stage]);
    if (intent?.kind === 'portfolio') useUi.getState().goView('portfolio');
    else if (intent?.kind === 'consult') {
      music.start(useUi.getState().muted); // the homepage click is the user gesture
      const flow = flowStore.getState();
      if (flow.stage === 'welcome') {
        flow.start();
        if (intent.workType) flowStore.getState().answer('A1', intent.workType);
      }
      // a visitor already in the middle of the flow simply resumes where they were
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const ui = useUi.getState();
      if (ui.zoom) ui.setZoom(null);
    };
    window.addEventListener('keydown', onKey);
    // Back (phone gesture / browser button) closes what is open first; it leaves the space only
    // when nothing is (feedback 1: Back used to drop the visitor out of the space, music cut dead).
    // popstate runs before App's hashchange, so restoring #space here keeps the space open.
    const onPop = () => {
      const ui = useUi.getState();
      const target = backTarget({ ...ui, folderOpen: useFolder.getState().open });
      if (!target) return;
      history.pushState(null, '', '#space');
      switch (target) {
        case 'zoom':
          return ui.setZoom(null);
        case 'form':
          ui.set({ formOpen: false });
          if (flowStore.getState().stage === 'form') flowStore.getState().back();
          return;
        case 'summary':
          return ui.set({ summaryOpen: false });
        case 'projectView':
          return ui.set({ viewProject: null, projectsOpen: true });
        case 'projects':
          return ui.set({ projectsOpen: false });
        case 'folder':
          return useFolder.getState().close();
        case 'lookUp':
          return ui.set({ lookUp: false });
        case 'portfolio':
          return ui.goView('brief');
      }
    };
    window.addEventListener('popstate', onPop);
    if (DEBUG) {
      const w = window as unknown as { __rina?: Record<string, unknown> };
      w.__rina = Object.assign(w.__rina ?? {}, {
        flow: flowStore,
        ui: useUi,
        room: ROOM,
        atrium: useAtrium,
        current: () => {
          const q = currentQuestion(flowStore.getState());
          return q ? { id: q.id, type: q.type, optional: !!q.optional } : null;
        },
        /** the taste vector of the brief as shown (answers + the free-text chips still on) */
        briefVector: () => {
          const s = flowStore.getState();
          return buildBrief(s.answers, activeAdjustments(analysisOf(s))).vector;
        },
      });
    }
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
      music.stop(); // fades out over 1.5 s (audio.ts)
    };
  }, []);

  return (
    <div className="space fixed inset-0 z-50 bg-page" style={{ touchAction: 'none' }}>
      <Canvas
        flat
        dpr={[1, 1.25]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 66, near: 0.05, far: 100, position: [0, 1.2, 0] }}
        className="!fixed inset-0"
      >
        {ROOM === 'classic' ? (
          <PanoramaRoom onLoad={() => useUi.getState().set({ panoReady: true })} />
        ) : (
          <AtriumRoom onLoad={() => useUi.getState().set({ panoReady: true })} />
        )}
        <CameraRig />
        <StationGroup station="welcome">
          <WelcomeStation />
        </StationGroup>
        <StationGroup station="questions">
          <QuestionStation />
        </StationGroup>
        <StationGroup station="brief">
          <BriefStation />
        </StationGroup>
        <StationGroup station="estimate">
          <EstimateStation />
        </StationGroup>
        {DEBUG && <DebugBridge />}
      </Canvas>
      <Overlays onExit={onExit} />
    </div>
  );
}
