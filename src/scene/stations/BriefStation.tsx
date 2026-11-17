import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { activeAdjustments, analysisFor } from '../../analysis/contract';
import { buildBrief, type DesignBrief } from '../../brief/buildBrief';
import { AXES } from '../../config/axes';
import { PALETTES } from '../../config/palettes';
import { PERSONAS } from '../../config/personas';
import { selectPortfolio } from '../../config/portfolio';
import { isComplete } from '../../config/questions';
import { flowStore, useFlow } from '../../experience/flow';
import { ROOM, useUi } from '../../experience/uiStore';
import { galleryButtonAngles, galleryFrames, toLocal, WALL_FRAME } from '../atrium/gallery';
import { stationRotation } from '../atrium/stops';
import { formatNumber } from '../../i18n/format';
import { drawArt } from '../ui3d/art';
import { usePhotoVersion } from '../ui3d/photos';
import { canvasDirection, fitText, font, pill, roundRect, text, UI, wrapLines, type G } from '../ui3d/canvas2d';
import { drawChipRow, preloadMaterials, useMaterialVersion } from '../ui3d/materials';
import { GlassPanel } from '../ui3d/GlassPanel';
import { PANEL_RADIUS, placement } from '../ui3d/place';
import { BRIEF_ANGLE, BRIEF_CARD, FRAME, PORTFOLIO_ANGLE, PORTFOLIO_FRAMES } from './portfolioLayout';

const R = PANEL_RADIUS;

/**
 * The client's brief, or null until the questionnaire is complete.
 * The free-text chips the client has not removed nudge the taste axes (≤ ±2 each); nothing else.
 */
export function useBrief(): DesignBrief | null {
  const answers = useFlow((s) => s.answers);
  const stage = useFlow((s) => s.stage);
  const analysis = useFlow((s) => s.analysis);
  return useMemo(
    () => (stage !== 'welcome' && stage !== 'questions' && isComplete(answers) ? buildBrief(answers, activeAdjustments(analysisFor(answers.D2, analysis))) : null),
    [answers, stage, analysis],
  );
}

const toEstimate = () => {
  if (!flowStore.getState().goTo('estimate')) useUi.getState().goView('estimate');
};

export function BriefStation() {
  const { t } = useTranslation();
  const brief = useBrief();
  const rtl = useUi((s) => s.lang) === 'fa';
  const side = rtl ? 1 : -1;

  return (
    <group>
      {brief ? (
        <BriefCard brief={brief} />
      ) : (
        <GlassPanel
          label="brief-not-ready"
          w={2.6}
          h={0.9}
          at={{ angle: BRIEF_ANGLE, radius: R, y: 1.7 }}
          deps={[t]}
          draw={(g, W, H) => {
            text(g, t('brief.title'), W / 2, H * 0.42, 44, UI.ink, true);
            fitText(g, t('experience.notReady.brief'), W / 2, H * 0.74, 26, UI.bronzeDeep, 500, W - 70);
          }}
        />
      )}
      <GlassPanel
        label="see-portfolio"
        w={1.4}
        h={0.4}
        bare
        at={{ angle: BRIEF_ANGLE, radius: R - 0.05, y: brief ? 0.02 : 0.9, offset: brief ? -0.85 * side : 0 }}
        deps={[t, !!brief]}
        onClick={() => useUi.getState().goView('portfolio')}
        draw={(g, W, H, s) => pill(g, t('experience.welcome.portfolio'), W / 2, H / 2, W * 0.9, s.hot, 60, 28)}
      />
      {brief && (
        <GlassPanel
          label="to-estimate"
          w={1.7}
          h={0.4}
          bare
          at={{ angle: BRIEF_ANGLE, radius: R - 0.05, y: 0.02, offset: 0.85 * side }}
          deps={[t]}
          onClick={toEstimate}
          draw={(g, W, H, s) => pill(g, t('experience.portfolio.toEstimate'), W / 2, H / 2, W * 0.9, true, s.hot ? 66 : 60, 28)}
        />
      )}
      {ROOM === 'atrium' ? <GalleryWall brief={brief} /> : <PortfolioWall brief={brief} />}
    </group>
  );
}

// ------------------------------------------------------------------ portfolio (140°)

function PortfolioWall({ brief }: { brief: DesignBrief | null }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const photos = usePhotoVersion((s) => s.v); // class build: repaint when a photo arrives
  const rtl = useUi((s) => s.lang) === 'fa';
  const side = rtl ? 1 : -1;
  const items = selectPortfolio(brief?.persona, brief?.branch, page);
  const title = brief ? t('experience.portfolio.titleFor', { name: t(`personas.${brief.persona}.name`) }) : t('experience.portfolio.title');
  const note = t('experience.portfolio.sampleNote');
  const tint = brief ? PALETTES[brief.palette.chosen ?? brief.palette.suggested] : null;

  return (
    <group>
      <GlassPanel
        label="portfolio-title"
        w={2.8}
        h={0.4}
        at={{ angle: PORTFOLIO_ANGLE, radius: R, y: 2.72 }}
        deps={[title]}
        draw={(g, W, H) => fitText(g, title, W / 2, H * 0.64, 32, UI.ink, true, W - 70)}
      />
      {items.map((it, i) => {
        const name = t(`experience.portfolio.items.${it.id}`);
        const at = PORTFOLIO_FRAMES[i]!.at;
        return (
          <GlassPanel
            key={`${i}:${it.id}`}
            label={`frame:${i}`}
            w={FRAME.w}
            h={FRAME.h}
            pxPerM={480}
            at={{ ...at, offset: (at.offset ?? 0) * side }}
            deps={[it.id, name, note, tint, photos]}
            onClick={() => useUi.getState().setZoom({ index: i, level: 2 })}
            draw={(g, W, H, s) => drawFrame(g, W, H, it.art, `portfolio.${it.id}`, name, note, s.hot, tint)}
          />
        );
      })}
      <GlassPanel
        label="portfolio-more"
        w={1.4}
        h={0.4}
        bare
        at={{ angle: PORTFOLIO_ANGLE, radius: R - 0.05, y: 0.28, offset: (brief ? -0.8 : 0) * side }}
        deps={[t, !!brief]}
        onClick={() => setPage((p) => p + 1)}
        draw={(g, W, H, s) => pill(g, t('experience.portfolio.more'), W / 2, H / 2, W * 0.9, s.hot, 60, 26)}
      />
      {brief && (
        <GlassPanel
          label="back-to-brief"
          w={1.4}
          h={0.4}
          bare
          at={{ angle: PORTFOLIO_ANGLE, radius: R - 0.05, y: 0.28, offset: 0.8 * side }}
          deps={[t]}
          onClick={() => useUi.getState().goView('brief')}
          draw={(g, W, H, s) => pill(g, t('experience.portfolio.backToBrief'), W / 2, H / 2, W * 0.9, true, s.hot ? 66 : 60, 26)}
        />
      )}
    </group>
  );
}

// ------------------------------------------------------------------ atrium: portfolio on the ramp wall (s5)

/** Same items, zoom and buttons as the classic wall, but hung on the real ramp wall of the s5 panorama. */
function GalleryWall({ brief }: { brief: DesignBrief | null }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const photos = usePhotoVersion((s) => s.v);
  const rtl = useUi((s) => s.lang) === 'fa';
  const items = selectPortfolio(brief?.persona, brief?.branch, page);
  const note = t('experience.portfolio.sampleNote');
  const tint = brief ? PALETTES[brief.palette.chosen ?? brief.palette.suggested] : null;

  // the brief station group is turned onto s5; frames are placed in world space, so undo that turn
  const poses = useMemo(() => {
    const rot = stationRotation('brief', 4);
    const frames = galleryFrames(rtl).map((p) => toLocal(p, rot));
    const a = galleryButtonAngles();
    const button = (angle: number) => toLocal(placement({ angle, radius: 2.8, y: 1.05 }), rot);
    // reading-start side (right in RTL) gets "back to brief", as in the classic wall
    return { frames, start: button(rtl ? a.right : a.left), end: button(rtl ? a.left : a.right) };
  }, [rtl]);

  return (
    <group>
      {items.map((it, i) => {
        const name = t(`experience.portfolio.items.${it.id}`);
        return (
          <GlassPanel
            key={`${i}:${it.id}`}
            label={`frame:${i}`}
            w={WALL_FRAME.w}
            h={WALL_FRAME.h}
            pxPerM={480}
            bare
            pose={poses.frames[i]}
            deps={[it.id, name, note, tint, photos]}
            onClick={() => useUi.getState().setZoom({ index: i, level: 2 })}
            draw={(g, W, H, s) => drawWallFrame(g, W, H, it.art, `portfolio.${it.id}`, name, note, s.hot, tint)}
          />
        );
      })}
      <GlassPanel
        label="portfolio-more"
        w={0.8}
        h={0.24}
        pxPerM={420}
        bare
        pose={poses.end}
        deps={[t]}
        onClick={() => setPage((p) => p + 1)}
        draw={(g, W, H, s) => pill(g, t('experience.portfolio.more'), W / 2, H / 2, W * 0.9, s.hot, 72, 30)}
      />
      {brief && (
        <GlassPanel
          label="back-to-brief"
          w={0.8}
          h={0.24}
          pxPerM={420}
          bare
          pose={poses.start}
          deps={[t]}
          onClick={() => useUi.getState().goView('brief')}
          draw={(g, W, H, s) => pill(g, t('experience.portfolio.backToBrief'), W / 2, H / 2, W * 0.9, true, s.hot ? 78 : 72, 30)}
        />
      )}
    </group>
  );
}

/** Opaque gallery frame: walnut border, ivory mat, artwork and name (covers the painted frame below it). */
function drawWallFrame(g: G, W: number, H: number, art: string, photoKey: string, name: string, note: string, hot: boolean, tint: readonly string[] | null) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#2A211B';
  g.fillRect(0, 0, W, H);
  g.lineWidth = hot ? 10 : 4;
  g.strokeStyle = hot ? UI.peach : 'rgba(217,165,95,0.6)';
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
  const b = 26;
  g.fillStyle = '#EFE9DF';
  g.fillRect(b, b, W - 2 * b, H - 2 * b);
  const pad = 54;
  const ih = H * 0.66;
  g.save();
  g.beginPath();
  g.rect(pad, pad, W - 2 * pad, ih);
  g.clip();
  drawArt(art, g, pad, pad, W - 2 * pad, ih, photoKey);
  if (tint) {
    g.globalAlpha = 0.16;
    g.fillStyle = tint[1]!;
    g.fillRect(pad, pad, W - 2 * pad, ih);
    g.globalAlpha = 1;
  }
  g.restore();
  g.fillStyle = 'rgba(20,16,12,0.7)';
  roundRect(g, pad + 12, pad + 12, 230, 48, 24);
  g.fill();
  fitText(g, note, pad + 127, pad + 45, 27, UI.ivory, false, 210);
  fitText(g, name, W / 2, pad + ih + (H - b - pad - ih) / 2 + 17, 46, hot ? '#8A6A3A' : '#2A211B', true, W - 2 * pad);
}

function drawFrame(g: G, W: number, H: number, art: string, photoKey: string, name: string, note: string, hot: boolean, tint: readonly string[] | null) {
  const pad = 60;
  const ih = H * 0.68;
  g.save();
  roundRect(g, pad, pad, W - 2 * pad, ih, 24);
  g.clip();
  drawArt(art, g, pad, pad, W - 2 * pad, ih, photoKey);
  if (tint) {
    g.globalAlpha = 0.16;
    g.fillStyle = tint[1]!;
    g.fillRect(pad, pad, W - 2 * pad, ih);
    g.globalAlpha = 1;
  }
  g.restore();
  g.fillStyle = 'rgba(20,16,12,0.65)';
  roundRect(g, pad + 14, pad + 14, 230, 50, 25);
  g.fill();
  fitText(g, note, pad + 129, pad + 48, 28, UI.ivory, false, 210);
  fitText(g, name, W / 2, H * 0.87, 48, hot ? UI.accentText : UI.ink, true, W - 110);
}

// ------------------------------------------------------------------ brief card (180°)

function BriefCard({ brief }: { brief: DesignBrief }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const rtl = lang === 'fa';
  const [top, second] = brief.matches;
  const pct = (n: number) => (rtl ? `${formatNumber(n, lang)}٪` : `${n}%`);
  const materials = t(brief.materialsKey, { returnObjects: true }) as unknown as string[];
  const chosen = brief.palette.chosen;
  const suggested = brief.palette.suggested;
  const mat = useMaterialVersion((s) => s.v); // repaint when a material texture arrives
  useEffect(() => preloadMaterials(), []);

  return (
    <GlassPanel
      label="brief-card"
      w={BRIEF_CARD.w}
      h={BRIEF_CARD.h}
      pxPerM={BRIEF_CARD.pxPerM}
      at={{ angle: BRIEF_ANGLE, radius: R, y: 1.62 }}
      deps={[brief, lang, t, mat]}
      draw={(g, W, H) => {
        const colW = W * 0.44;
        // reading-start column (right in RTL): design direction · other column: space programme
        const xDir = rtl ? W * 0.745 : W * 0.255;
        const xProg = rtl ? W * 0.255 : W * 0.745;

        text(g, t('brief.title'), W / 2, H * 0.075, 30, UI.bronzeDeep, true);
        g.strokeStyle = UI.hair;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(W * 0.06, H * 0.11);
        g.lineTo(W * 0.94, H * 0.11);
        g.moveTo(W / 2, H * 0.14);
        g.lineTo(W / 2, H * 0.88);
        g.stroke();

        // 1. design direction
        text(g, t('brief.direction'), xDir, H * 0.17, 26, UI.inkMuted, true);
        fitText(g, t(`personas.${top!.id}.name`), xDir, H * 0.245, 60, UI.ink, true, colW);
        fitText(g, t(`personas.${top!.id}.subtitle`), xDir, H * 0.3, 28, UI.inkSoft, false, colW);
        text(g, t('brief.match', { percent: rtl ? formatNumber(top!.percent, lang) : top!.percent }), xDir, H * 0.36, 34, UI.accentText, true);
        if (second && second.percent > 0)
          fitText(g, t('experience.briefCard.alsoClose', { name: t(`personas.${second.id}.name`), percent: pct(second.percent) }), xDir, H * 0.405, 24, UI.inkMuted, false, colW);
        drawRadar(g, xDir, H * 0.545, H * 0.105, brief);

        // 3. materials & palette (under the direction)
        text(g, t('brief.materialsPalette'), xDir, H * 0.715, 26, UI.bronzeDeep, true);
        fitText(g, materials.join('  •  '), xDir, H * 0.765, 27, UI.ink, false, colW);
        if (chosen && chosen !== suggested) {
          const xa = xDir + (rtl ? 1 : -1) * colW * 0.25;
          const xb = xDir - (rtl ? 1 : -1) * colW * 0.25;
          drawChipRow(g, chosen, xa, H * 0.825, 30, 6);
          drawChipRow(g, suggested, xb, H * 0.825, 30, 6);
          text(g, t('brief.paletteChosen'), xa, H * 0.875, 20, UI.inkMuted);
          text(g, t('brief.paletteSuggested'), xb, H * 0.875, 20, UI.inkMuted);
        } else {
          drawChipRow(g, chosen ?? suggested, xDir, H * 0.835, 36, 8);
        }

        // 2. space programme
        text(g, t('brief.program'), xProg, H * 0.17, 28, UI.bronzeDeep, true);
        drawProgram(
          g,
          brief.lines.map((l) => ({ need: t(l.needKey), suggestion: `← ${t(l.suggestionKey)}` })),
          xProg,
          H * 0.205,
          brief.flags.length ? H * 0.82 : H * 0.88,
          colW,
        );
        if (brief.flags.length) drawFlags(g, xProg, H * 0.86, colW, brief.flags.map((f) => t(`brief.flags.${f}`)));

        fitText(g, t('brief.footnote'), W / 2, H * 0.945, 20, UI.inkMuted, false, W - 100);
      }}
    />
  );
}

/**
 * "need → suggestion" items laid out by their real wrapped height between yTop and yBottom.
 * Shrinks the font (24 → 18 px) only if all items don't fit; items are spread evenly.
 */
function drawProgram(g: G, items: { need: string; suggestion: string }[], cx: number, yTop: number, yBottom: number, maxW: number) {
  let size = 24;
  let blocks: string[][] = [];
  let heights: number[] = [];
  for (; size >= 18; size -= 1) {
    font(g, size, false);
    blocks = items.map((it) => wrapLines(g, it.suggestion, maxW));
    heights = blocks.map((b) => size * 1.25 + b.length * size * 1.3);
    if (heights.reduce((s, h) => s + h, 0) + (items.length - 1) * size * 0.6 <= yBottom - yTop) break;
  }
  const used = heights.reduce((s, h) => s + h, 0);
  const gap = items.length > 1 ? Math.min(size * 1.4, (yBottom - yTop - used) / (items.length - 1)) : 0;
  let y = yTop;
  items.forEach((it, i) => {
    fitText(g, it.need, cx, y + size, size + 1, UI.bronzeDeep, true, maxW);
    blocks[i]!.forEach((line, k) => text(g, line, cx, y + size * 1.25 + (k + 1) * size * 1.3 - size * 0.25, size, UI.ink));
    y += heights[i]! + gap;
  });
}

function drawFlags(g: G, cx: number, y: number, maxW: number, labels: string[]) {
  font(g, 20, true);
  const widths = labels.map((l) => g.measureText(l).width + 30);
  const gap = 10;
  const total = widths.reduce((s, w) => s + w, 0) + (labels.length - 1) * gap;
  const scale = Math.min(1, maxW / total);
  const rtl = canvasDirection() === 'rtl';
  let x = rtl ? cx + (total * scale) / 2 : cx - (total * scale) / 2;
  labels.forEach((l, i) => {
    const w = widths[i]! * scale;
    const x0 = rtl ? x - w : x;
    roundRect(g, x0, y - 22, w, 36, 18);
    g.fillStyle = 'rgba(255,182,118,0.3)';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = UI.bronze;
    g.stroke();
    fitText(g, l, x0 + w / 2, y + 3, 20, UI.bronzeDeep, true, w - 16);
    x = rtl ? x0 - gap * scale : x0 + w + gap * scale;
  });
}

/** Small heptagon: the client's taste (orange-gold) over the persona's reference (ink, dashed). */
function drawRadar(g: G, cx: number, cy: number, r: number, brief: DesignBrief) {
  const n = AXES.length;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const k = r * (0.15 + (0.85 * (v + 10)) / 20);
    return [cx + Math.cos(a) * k, cy + Math.sin(a) * k] as const;
  };
  const poly = (vals: number[]) => {
    g.beginPath();
    vals.forEach((v, i) => {
      const [x, y] = pt(i, v);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.closePath();
  };
  g.strokeStyle = 'rgba(42,36,30,0.16)';
  g.lineWidth = 1.5;
  for (let i = 0; i < n; i++) {
    const [x, y] = pt(i, 10);
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(x, y);
    g.stroke();
  }
  poly(AXES.map(() => 10));
  g.stroke();
  poly(AXES.map((a) => PERSONAS[brief.persona].vector[a]));
  g.setLineDash([6, 5]);
  g.strokeStyle = 'rgba(42,36,30,0.5)';
  g.stroke();
  g.setLineDash([]);
  // the client vector spans about ±6 in practice (pairs ±3, B ±1, text ±2); scale for legibility
  poly(AXES.map((a) => Math.max(-10, Math.min(10, brief.vector[a] * (10 / 6)))));
  g.fillStyle = 'rgba(255,150,80,0.3)';
  g.fill();
  g.strokeStyle = UI.orange;
  g.lineWidth = 3;
  g.stroke();
}
