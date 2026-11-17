import { useTranslation } from 'react-i18next';
import { music } from '../../experience/audio';
import { flowStore, useFlow } from '../../experience/flow';
import { useUi } from '../../experience/uiStore';
import { fitText, font, goldLine, pill, text, trackedLabel, UI, warmTextGradient } from '../ui3d/canvas2d';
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
        h={1.62}
        at={{ angle: A, radius: PANEL_RADIUS + 0.1, y: 1.36 }}
        deps={[t]}
        draw={(g, W, H) => {
          // small brand label and a thin gold line, then the greeting; the closing question in orange-gold
          trackedLabel(g, 'RINA DESIGN', W / 2, H * 0.165, 21, UI.bronze);
          goldLine(g, W / 2 - 92, W / 2 + 92, H * 0.215);
          text(g, t('experience.welcome.title'), W / 2, H * 0.4, 84, UI.ink, true);
          fitText(g, t('experience.welcome.line1'), W / 2, H * 0.54, 38, UI.inkSoft, false, W - 130);
          fitText(g, t('experience.welcome.line2'), W / 2, H * 0.65, 34, UI.inkSoft, false, W - 130);
          const ask = t('experience.welcome.ask');
          font(g, 38, true);
          text(g, ask, W / 2, H * 0.825, 38, warmTextGradient(g, W / 2, g.measureText(ask).width), true);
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
