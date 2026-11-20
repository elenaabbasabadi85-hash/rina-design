import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { QualityTier } from '../../config/personas';
import type { WorkType } from '../../config/questions';
import { useRateTable } from '../../config/rateStore';
import { includesNote, minimumNote, timeParts, totalRange } from '../../estimate/format';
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
        h={2.15}
        at={{ angle: A, radius: R, y: 1.82 }}
        deps={[result, workLabel, tierLabel, lang, t]}
        draw={(g, W, H) => {
          text(g, t('experience.estimateCard.approx'), W / 2, H * 0.12, 50, UI.ink, true);
          if (result.status !== 'ok') {
            paragraph(g, t('estimate.unavailable'), W / 2, H * 0.45, 36, UI.accentText, true, W - 120, 2);
            return;
          }
          const qty = `${n(result.quantity)} ${t(`units.${result.unit}`)}`;
          fitText(g, `${workLabel}  •  ${qty}  •  ${t('experience.estimateCard.level', { tier: tierLabel })}`, W / 2, H * 0.215, 30, UI.inkSoft, false, W - 80);
          // the TOTAL project price, large, in a brighter glass well with a white edge
          roundRect(g, W * 0.08, H * 0.27, W * 0.84, H * 0.3, 34);
          g.fillStyle = 'rgba(255,255,255,0.62)';
          g.fill();
          g.lineWidth = 2;
          g.strokeStyle = UI.edge;
          g.stroke();
          fitText(g, t('experience.estimateCard.total'), W / 2, H * 0.325, 24, UI.inkMuted, 500, W * 0.76);
          const range = totalRange(result, t, n);
          font(g, 60, true);
          fitText(g, range, W / 2, H * 0.425, 60, warmTextGradient(g, W / 2, Math.min(W * 0.78, g.measureText(range).width)), true, W * 0.78);
          // under the total, small: what it includes, and that the rates are samples
          const small = [includesNote(result, t), result.isSample ? t('estimate.sample') : ''].filter(Boolean).join('  ·  ');
          fitText(g, small, W / 2, H * 0.515, 24, UI.bronzeDeep, 500, W * 0.78);
          const minimum = minimumNote(result, t, n, answers.A1 as WorkType | undefined);
          // time: full building shows the total, then its two parts (design + construction) under it
          const time = timeParts(result, t, n);
          let y = H * 0.64;
          if (!time) fitText(g, t('experience.estimateCard.noTime'), W / 2, y, 32, UI.ink, false, W - 120);
          else if (!time.parts) fitText(g, t('experience.estimateCard.time', { span: time.total }), W / 2, y, 32, UI.ink, false, W - 120);
          else {
            y = H * 0.625;
            fitText(g, t('experience.estimateCard.timeTotal', { span: time.total }), W / 2, y, 32, UI.ink, false, W - 120);
            y += H * 0.06;
            fitText(g, time.parts, W / 2, y, 24, UI.inkSoft, false, W - 120);
          }
          if (minimum) fitText(g, minimum, W / 2, (y += H * 0.065), 23, UI.inkSoft, false, W - 120);
          paragraph(g, t('estimate.disclaimer'), W / 2, Math.max(y + H * 0.1, H * 0.78), 23, UI.inkMuted, false, W - 120, 2);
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
            draw={(g, W, H, s) => pill(g, label, W / 2, H / 2, W * 0.8, tier === tr, s.hot ? 64 : 60, 28, tier === tr)}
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
