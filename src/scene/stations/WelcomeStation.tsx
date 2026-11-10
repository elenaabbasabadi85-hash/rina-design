import { useTranslation } from 'react-i18next';
import { music } from '../../experience/audio';
import { flowStore, useFlow } from '../../experience/flow';
import { useUi } from '../../experience/uiStore';
import { C, pill, text } from '../ui3d/canvas2d';
import { GlassPanel } from '../ui3d/GlassPanel';
import { PANEL_RADIUS } from '../ui3d/place';

const A = 0;

export function WelcomeStation() {
  const { t } = useTranslation();
  const stage = useFlow((s) => s.stage);
  const rtl = useUi((s) => s.lang) === 'fa';
  const side = rtl ? 1 : -1;

  const start = () => {
    music.start(useUi.getState().muted);
    if (flowStore.getState().stage === 'welcome') flowStore.getState().start();
    else useUi.getState().goView('questions');
  };
  const startLabel = stage === 'welcome' ? t('experience.welcome.start') : t('experience.welcome.resume');

  return (
    <group>
      <GlassPanel
        label="welcome"
        w={3.1}
        h={1.4}
        at={{ angle: A, radius: PANEL_RADIUS + 0.1, y: 1.3 }}
        deps={[t]}
        draw={(g, W, H) => {
          text(g, t('experience.welcome.title'), W / 2, H * 0.3, 88, C.white, true);
          text(g, t('experience.welcome.line1'), W / 2, H * 0.48, 40, '#EFE7DC');
          text(g, t('experience.welcome.line2'), W / 2, H * 0.61, 36, '#EFE7DC');
          text(g, t('experience.welcome.ask'), W / 2, H * 0.8, 38, C.accent, true);
        }}
      />
      <GlassPanel
        label="start"
        w={1.75}
        h={0.48}
        bare
        at={{ angle: A, radius: PANEL_RADIUS + 0.05, y: 0.42, offset: 0.95 * side }}
        deps={[startLabel]}
        onClick={start}
        draw={(g, W, H, s) => pill(g, startLabel, W / 2, H / 2, W * 0.9, true, s.hot ? 76 : 70, 32)}
      />
      <GlassPanel
        label="portfolio"
        w={1.5}
        h={0.48}
        bare
        at={{ angle: A, radius: PANEL_RADIUS + 0.05, y: 0.42, offset: -0.95 * side }}
        deps={[t]}
        onClick={() => useUi.getState().goView('portfolio')}
        draw={(g, W, H, s) => pill(g, t('experience.welcome.portfolio'), W / 2, H / 2, W * 0.86, s.hot, s.hot ? 76 : 70, 32)}
      />
    </group>
  );
}
