import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { QualityTier } from '../../config/personas';
import { useRateTable } from '../../config/rateStore';
import { millionRange, minimumNote } from '../../estimate/format';
import { estimateForAnswers } from '../../estimate/forAnswers';
import { flowStore, useFlow } from '../../experience/flow';
import { useUi } from '../../experience/uiStore';
import { formatNumber } from '../../i18n/format';
import { fitText, font, paragraph, pill, roundRect, text, UI, warmTextGradient } from '../ui3d/canvas2d';
import { GlassPanel } from '../ui3d/GlassPanel';
import { PANEL_RADIUS } from '../ui3d/place';
import { useBrief } from './BriefStation';

const A = 270;
const R = PANEL_RADIUS;
export const TIERS: QualityTier[] = ['economy', 'standard', 'luxury'];

export function useEstimate() {
  const brief = useBrief();
  const answers = useFlow((s) => s.answers);
  const chosenTier = useFlow((s) => s.tier);
  const rates = useRateTable(); // sample table + edits from the demo admin panel
  return useMemo(() => {
    if (!brief) return null;
    // free text never touches price, time or quality tier: see estimateForAnswers
    return { brief, ...estimateForAnswers(answers, chosenTier, rates) };
  }, [brief, answers, chosenTier, rates]);
}

export function EstimateStation() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const est = useEstimate();
  const answers = useFlow((s) => s.answers);
  const rtl = lang === 'fa';

  if (!est) {
    return (
      <GlassPanel
        label="estimate-not-ready"
        w={2.6}
        h={1.0}
        at={{ angle: A, radius: R, y: 1.6 }}
        deps={[t]}
        draw={(g, W, H) => {
          text(g, t('estimate.title'), W / 2, H * 0.42, 44, UI.ink, true);
          fitText(g, t('experience.notReady.estimate'), W / 2, H * 0.74, 28, UI.bronzeDeep, 500, W - 70);
        }}
      />
    );
  }

  const { result, tier, suggested } = est;
  const workLabel = t(`questions.A1.options.${answers.A1 as string}`);
  const tierLabel = t(`estimate.tiers.${tier}`);
  const n = (v: number) => formatNumber(v, lang);

  return (
    <group>
      <GlassPanel
        label="estimate-card"
        w={2.9}
        h={2.05}
        at={{ angle: A, radius: R, y: 1.78 }}
        deps={[result, workLabel, tierLabel, lang, t]}
        draw={(g, W, H) => {
          text(g, t('experience.estimateCard.approx'), W / 2, H * 0.14, 54, UI.ink, true);
          if (result.status !== 'ok') {
            paragraph(g, t('estimate.unavailable'), W / 2, H * 0.45, 36, UI.accentText, true, W - 120, 2);
            return;
          }
          const qty = `${n(result.quantity)} ${t(`units.${result.unit}`)}`;
          fitText(g, `${workLabel}  •  ${qty}  •  ${t('experience.estimateCard.level', { tier: tierLabel })}`, W / 2, H * 0.26, 30, UI.inkSoft, false, W - 80);
          // the figure sits in a brighter glass well with a white edge
          roundRect(g, W * 0.1, H * 0.33, W * 0.8, H * 0.2, 30);
          g.fillStyle = 'rgba(255,255,255,0.62)';
          g.fill();
          g.lineWidth = 2;
          g.strokeStyle = UI.edge;
          g.stroke();
          const range = millionRange(result, t, n);
          font(g, 46, true);
          fitText(g, range, W / 2, H * 0.46, 46, warmTextGradient(g, W / 2, Math.min(W * 0.76, g.measureText(range).width)), true, W * 0.76);
          const minimum = minimumNote(result, t, n);
          text(
            g,
            result.weeks ? t('experience.estimateCard.time', { min: n(result.weeks.min), max: n(result.weeks.max) }) : t('experience.estimateCard.noTime'),
            W / 2,
            H * (minimum ? 0.61 : 0.64),
            34,
            UI.ink,
          );
          if (minimum) fitText(g, minimum, W / 2, H * 0.69, 24, UI.inkSoft, false, W - 120);
          paragraph(g, t('estimate.disclaimer'), W / 2, H * (minimum ? 0.785 : 0.765), 24, UI.inkMuted, false, W - 120, 2);
          if (result.isSample) text(g, t('estimate.sample'), W / 2, H * 0.885, 24, UI.bronzeDeep, true);
        }}
      />
      {TIERS.map((tr, i) => {
        const label = `${t(`estimate.tiers.${tr}`)}${tr === suggested ? ' ★' : ''}`;
        const offset = (rtl ? 1 - i : i - 1) * 0.95; // economy first on the reading-start side
        return (
          <GlassPanel
            key={tr}
            label={`tier:${tr}`}
            w={0.9}
            h={0.38}
            bare
            at={{ angle: A, radius: R - 0.02, y: 0.52, offset }}
            deps={[label, tier === tr]}
            onClick={() => flowStore.getState().setTier(tr)}
            draw={(g, W, H, s) => pill(g, label, W / 2, H / 2, W * 0.86, tier === tr, s.hot ? 66 : 60, 28)}
          />
        );
      })}
      {result.status === 'ok' && (
        <GlassPanel
          label="register"
          w={1.7}
          h={0.44}
          bare
          at={{ angle: A, radius: R - 0.05, y: 0.02 }}
          deps={[t]}
          onClick={() => {
            flowStore.getState().goTo('form');
            useUi.getState().set({ formOpen: true });
          }}
          draw={(g, W, H, s) => pill(g, t('experience.estimateCard.register'), W / 2, H / 2, W * 0.9, true, s.hot ? 70 : 64, 30)}
        />
      )}
    </group>
  );
}
