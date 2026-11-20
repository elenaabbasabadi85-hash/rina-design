import { useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PALETTE_MATERIALS, type PaletteId } from '../../config/palettes';
import {
  branchOf,
  type Answers,
  type CountersQuestion,
  type CountersValue,
  type LocationValue,
  type PointsQuestion,
  type PointsValue,
  type Question,
} from '../../config/questions';
import { flowStore, useFlow } from '../../experience/flow';
import { ROOM, useUi } from '../../experience/uiStore';
import { currentQuestion, progress, sectionProgress } from '../../flow/store';
import { formatNumber } from '../../i18n/format';
import { PAIR_ART, drawArt } from '../ui3d/art';
import { usePhotoVersion } from '../ui3d/photos';
import { drawBoard, drawMaterial, preloadMaterials, useMaterialVersion } from '../ui3d/materials';
import { buttonGradient, canvasDirection, checkMark, choiceCard, font, fitText, glass, onGradient, paragraph, paragraphStart, peachGradient, pill, roundButton, roundRect, text, textStart, UI, type G } from '../ui3d/canvas2d';
import { GlassPanel, type Region } from '../ui3d/GlassPanel';
import { cardGrid, PANEL_RADIUS, rowOffsets } from '../ui3d/place';

const A = 90;
const R = PANEL_RADIUS;
const BODY_Y = 1.42;
const CONTINUE_Y = 0.48;
export const AUTO_ADVANCE_MS = 280;

// ------------------------------------------------------------------ helpers

function useAdvance(qid: string) {
  const pending = useRef(false);
  /** Store the answer; for single-step choices move on after 280 ms (RINA-PLAN-v3 §3). */
  return (value: Parameters<ReturnType<typeof flowStore.getState>['answer']>[1], auto = true) => {
    if (pending.current) return;
    if (!flowStore.getState().answer(qid, value)) return;
    if (!auto) return;
    pending.current = true;
    window.setTimeout(() => {
      pending.current = false;
      flowStore.getState().next();
    }, AUTO_ADVANCE_MS);
  };
}

/** "(01)" / "(۰۱)": the small reference number of a choice card */
export function choiceNum(k: number, lang: 'fa' | 'en') {
  return `(${formatNumber(Math.floor((k + 1) / 10), lang)}${formatNumber((k + 1) % 10, lang)})`;
}

function sectionKey(q: Question, a: Answers) {
  return q.section === 'B' && branchOf(a) === 'facade' ? 'sections.BF' : `sections.${q.section}`;
}

function ContinuePill({
  enabled,
  onClick,
  label,
  at = { angle: A, radius: R - 0.05, y: CONTINUE_Y },
}: {
  enabled: boolean;
  onClick: () => void;
  label: string;
  at?: { angle: number; radius: number; y: number; offset?: number };
}) {
  return (
    <GlassPanel
      label="continue"
      w={1.3}
      h={0.42}
      bare
      at={at}
      deps={[enabled, label]}
      onClick={enabled ? onClick : undefined}
      draw={(g, W, H, s) => {
        g.globalAlpha = enabled ? 1 : 0.4;
        pill(g, label, W / 2, H / 2, W * 0.86, true, s.hot ? 70 : 64, 30);
        g.globalAlpha = 1;
      }}
    />
  );
}

// ------------------------------------------------------------------ station

export function QuestionStation() {
  const { t } = useTranslation();
  const stage = useFlow((s) => s.stage);
  const answers = useFlow((s) => s.answers);
  const step = useFlow((s) => s.step);

  if (stage !== 'questions') {
    const done = stage !== 'welcome';
    return (
      <GlassPanel
        label="questions-idle"
        w={2.8}
        h={0.9}
        at={{ angle: A, radius: R, y: 1.6 }}
        deps={[done, t]}
        draw={(g, W, H) => {
          text(g, t('experience.nav.questions'), W / 2, H * 0.42, 44, UI.ink, true);
          fitText(g, done ? t('experience.questions.done') : t('experience.questions.idle'), W / 2, H * 0.74, 28, UI.bronzeDeep, 500, W - 80);
        }}
      />
    );
  }

  const q = currentQuestion({ stage, answers, step });
  const prog = progress({ answers, step });
  if (!q || !prog) return null;
  return (
    <group>
      <Header q={q} answers={answers} step={prog.step} total={prog.total} />
      <ProgressDots step={prog.step} total={prog.total} low={q.type === 'palette'} />
      <QuestionBody key={q.id} q={q} answers={answers} />
    </group>
  );
}

function Header({ q, answers, step, total }: { q: Question; answers: Answers; step: number; total: number }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const variant = q.titleVariant?.(answers);
  const title = t(`questions.${q.id}.${variant ?? 'title'}`);
  const hintKey = q.type === 'pair' ? 'experience.pair.chooseHint' : `questions.${q.id}.hint`;
  const hint = i18n.exists(hintKey) ? t(hintKey) : '';
  const n = (v: number) => formatNumber(v, lang);
  const sp = ROOM === 'atrium' ? sectionProgress({ answers, step: step - 1 }) : undefined;
  const counter = sp
    ? t('flow.sectionStepOf', { section: n(sp.sectionIndex), sections: n(sp.sections), step: n(sp.step), total: n(sp.total) })
    : t('flow.stepOf', { step: n(step), total: n(total) });
  const line1 = `${t(sectionKey(q, answers))}   •   ${counter}`;
  return (
    <GlassPanel
      label="question-header"
      w={3.3}
      h={0.95}
      at={{ angle: A, radius: R, y: 2.6 }}
      deps={[title, hint, line1]}
      draw={(g, W, H) => {
        fitText(g, line1, W / 2, H * 0.3, 27, UI.bronzeDeep, true, W - 90);
        fitText(g, title, W / 2, H * (hint ? 0.6 : 0.68), 42, UI.ink, true, W - 90);
        if (hint) fitText(g, hint, W / 2, H * 0.84, 24, UI.inkMuted, false, W - 90);
      }}
    />
  );
}

function ProgressDots({ step, total, low = false }: { step: number; total: number; low?: boolean }) {
  const portrait = useThree((st) => st.size.width < st.size.height);
  const rtl = useUi((s) => s.lang) === 'fa';
  return (
    <GlassPanel
      label="progress"
      w={2.4}
      h={0.2}
      bare
      at={{ angle: A, radius: R, y: low ? (portrait ? PALETTE_PORTRAIT.dotsY : PALETTE_LANDSCAPE.dotsY) : 0.1 }}
      deps={[step, total, rtl]}
      draw={(g, W, H) => {
        for (let i = 0; i < total; i++) {
          const x = W * 0.04 + (i * (W * 0.92)) / Math.max(1, total - 1);
          const cx = rtl ? W - x : x;
          const here = i === step - 1;
          // done = gold-bronze · now = glowing orange-gold · ahead = white bead with a bronze rim
          g.save();
          g.beginPath();
          g.arc(cx, H / 2, here ? 10 : 6, 0, Math.PI * 2);
          if (here) {
            g.shadowColor = 'rgba(255,150,70,0.9)';
            g.shadowBlur = 12;
            g.fillStyle = peachGradient(g, cx - 10, H / 2 - 10, 20, 20);
          } else g.fillStyle = i < step - 1 ? UI.bronze : 'rgba(255,255,255,0.9)';
          g.fill();
          g.restore();
          g.lineWidth = here ? 2 : 1.5;
          g.strokeStyle = here ? '#FFFFFF' : i < step - 1 ? 'rgba(255,255,255,0.7)' : UI.bronze;
          g.stroke();
        }
      }}
    />
  );
}

function QuestionBody({ q, answers }: { q: Question; answers: Answers }) {
  switch (q.type) {
    case 'single':
      return <SingleOrMulti q={q} answers={answers} multi={false} />;
    case 'multi':
      return <SingleOrMulti q={q} answers={answers} multi />;
    case 'pair':
      return <Pair q={q} answers={answers} />;
    case 'palette':
      return <Palette q={q} answers={answers} />;
    case 'counters':
      return <Counters q={q} answers={answers} />;
    case 'points':
      return <Points q={q} answers={answers} />;
    case 'location':
      return <Location answers={answers} />;
    case 'number':
    case 'text':
      return <TypedValue q={q} answers={answers} />;
  }
}

// ------------------------------------------------------------------ choice cards

function SingleOrMulti({ q, answers, multi }: { q: Question & { options: readonly string[] }; answers: Answers; multi: boolean }) {
  const { t } = useTranslation();
  const lang = useUi((s) => s.lang);
  const rtl = lang === 'fa';
  const choose = useAdvance(q.id);
  const current = answers[q.id];
  const [picked, setPicked] = useState<string[]>(Array.isArray(current) ? current : []);
  const portrait = useThree((st) => st.size.width < st.size.height);
  const grid = cardGrid(q.options.length, portrait, rtl, BODY_Y);
  const max = q.type === 'multi' ? q.max : 1;
  const min = q.type === 'multi' ? q.min : 1;

  return (
    <group>
      {q.options.map((opt, k) => {
        const label = t(`questions.${q.id}.options.${opt}`);
        const sel = multi ? picked.includes(opt) : current === opt;
        return (
          <GlassPanel
            key={opt}
            label={`option:${opt}`}
            w={grid.w}
            h={grid.h}
            bare
            selected={sel}
            at={{ angle: A, radius: R, y: grid.cells[k]!.y, offset: grid.cells[k]!.offset }}
            deps={[label, lang]}
            onClick={() => {
              if (!multi) return choose(opt);
              setPicked((p) => (p.includes(opt) ? p.filter((x) => x !== opt) : p.length < max ? [...p, opt] : [...p.slice(1), opt]));
            }}
            draw={(g, W, H, s) => choiceCard(g, W, H, { num: choiceNum(k, lang), label, hot: s.hot, sel: s.sel, check: multi })}
          />
        );
      })}
      {multi && (
        <ContinuePill
          enabled={picked.length >= min}
          label={t('flow.continue')}
          onClick={() => {
            if (flowStore.getState().answer(q.id, picked)) flowStore.getState().next();
          }}
        />
      )}
    </group>
  );
}

function Pair({ q, answers }: { q: Question; answers: Answers }) {
  const { t } = useTranslation();
  const rtl = useUi((s) => s.lang) === 'fa';
  const choose = useAdvance(q.id);
  const [rightArt, leftArt] = PAIR_ART[q.id] ?? ['minimal', 'layered'];
  const sides = [
    { id: 'right', art: rightArt, offset: 0.82 },
    { id: 'left', art: leftArt, offset: -0.82 },
  ] as const;
  const sample = t('flow.sampleImage');
  const photos = usePhotoVersion((s) => s.v); // class build: repaint when a photo arrives
  return (
    <group>
      {sides.map((side) => {
        const label = t(`questions.${q.id}.options.${side.id}`);
        return (
          <GlassPanel
            key={side.id}
            label={`pair:${side.id}`}
            w={1.5}
            h={1.4}
            selected={answers[q.id] === side.id}
            // the "right" image is always on the viewer's right (RTL reading start)
            at={{ angle: A, radius: R, y: BODY_Y - 0.02, offset: rtl ? side.offset : -side.offset }}
            deps={[label, side.art, sample, photos]}
            onClick={() => choose(side.id)}
            draw={(g, W, H, s) => drawPictureCard(g, W, H, side.art, `${q.id}.${side.id}`, label, sample, s.hot, s.sel)}
          />
        );
      })}
      <GlassPanel
        label="pair:both"
        w={1.8}
        h={0.42}
        bare
        at={{ angle: A, radius: R - 0.05, y: CONTINUE_Y }}
        deps={[t, answers[q.id]]}
        onClick={() => choose('both')}
        draw={(g, W, H, s) =>
          pill(g, t(`questions.${q.id}.options.both`), W / 2, H / 2, W * 0.86, answers[q.id] === 'both' || s.hot, s.hot ? 68 : 64, 28, answers[q.id] === 'both')
        }
      />
    </group>
  );
}

function drawPictureCard(g: G, W: number, H: number, art: string, photoKey: string, label: string, sample: string, hot: boolean, sel = false) {
  const pad = 40;
  const ih = H * 0.66;
  g.save();
  roundRect(g, pad, pad, W - 2 * pad, ih, 26);
  g.clip();
  drawArt(art, g, pad, pad, W - 2 * pad, ih, photoKey);
  g.restore();
  // white frame around the picture
  roundRect(g, pad, pad, W - 2 * pad, ih, 26);
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.stroke();
  // "sample image" tag
  g.fillStyle = 'rgba(20,16,12,0.65)';
  roundRect(g, pad + 10, pad + 10, 150, 36, 18);
  g.fill();
  fitText(g, sample, pad + 85, pad + 35, 20, UI.ivory, false, 140);
  if (sel) checkMark(g, W - pad - 26, pad + 28, 17, true);
  fitText(g, label, W / 2, H * 0.855, 32, hot || sel ? UI.accentText : UI.ink, sel ? 700 : 500, W - 60);
}

/** Layout of the material-palette question (metres). Landscape: one row of 6; portrait: 3 × 2. */
const PALETTE_LANDSCAPE = { cardW: 0.8, cardH: 1.08, gap: 0.07, cardsY: 1.56, boardY: 0.5, boardH: 0.96, dotsY: -0.12 };
const PALETTE_PORTRAIT = { cardW: 1.2, cardH: 1.08, gap: 0.07, row1Y: 1.52, row2Y: 0.37, boardY: -0.66, boardH: 0.92, continueY: -1.5, dotsY: -1.22 };

function Palette({ q, answers }: { q: Question & { options: readonly PaletteId[] }; answers: Answers }) {
  const { t } = useTranslation();
  const lang = useUi((s) => s.lang);
  const rtl = lang === 'fa';
  const choose = useAdvance(q.id);
  const portrait = useThree((st) => st.size.width < st.size.height);
  const mat = useMaterialVersion((s) => s.v); // repaint when a texture tile arrives
  const [hovered, setHovered] = useState<PaletteId | null>(null);
  const chosen = answers[q.id] as PaletteId | undefined;
  useEffect(() => preloadMaterials(), []);

  const n = q.options.length;
  const L = PALETTE_LANDSCAPE;
  const P = PALETTE_PORTRAIT;
  const cols = portrait ? Math.ceil(n / 2) : n;
  const cardW = portrait ? P.cardW : L.cardW;
  const cardH = portrait ? P.cardH : L.cardH;
  const rowW = cols * cardW + (cols - 1) * L.gap;
  const offs = rowOffsets(cols, cardW, L.gap, rtl);
  const cell = (k: number) =>
    portrait ? { offset: offs[k % cols]!, y: k < cols ? P.row1Y : P.row2Y } : { offset: offs[k]!, y: L.cardsY };

  // the board shows the hovered palette, else the chosen one
  const focus = hovered ?? chosen ?? null;
  const continueW = 1.15;
  const boardW = portrait ? rowW : rowW - continueW - L.gap;
  // landscape: board on the reading-start side, «Continue» at the end of the same line
  const sideways = (rowW - boardW) / 2;
  const boardOffset = portrait ? 0 : rtl ? sideways : -sideways;
  const continueOffset = portrait ? 0 : rtl ? -(rowW / 2 - continueW / 2) : rowW / 2 - continueW / 2;

  return (
    <group>
      {q.options.map((p, k) => {
        const label = t(`palettes.${p}`);
        const c = cell(k);
        return (
          <GlassPanel
            key={p}
            label={`palette:${p}`}
            w={cardW}
            h={cardH}
            bare
            selected={chosen === p}
            at={{ angle: A, radius: R, y: c.y, offset: c.offset }}
            deps={[label, lang, mat]}
            onHover={(on) => setHovered((cur) => (on ? p : cur === p ? null : cur))}
            onClick={() => choose(p, false)}
            draw={(g, W, H, s) => drawPaletteCard(g, W, H, p, choiceNum(k, lang), label, s.hot, s.sel)}
          />
        );
      })}
      <MaterialBoard
        palette={focus}
        w={boardW}
        h={portrait ? P.boardH : L.boardH}
        y={portrait ? P.boardY : L.boardY}
        offset={boardOffset}
        twoRows={portrait}
        mat={mat}
      />
      <ContinuePill
        enabled={!!chosen}
        label={t('flow.continue')}
        at={{ angle: A, radius: R - 0.05, y: portrait ? P.continueY : L.boardY, offset: continueOffset }}
        onClick={() => {
          if (chosen) flowStore.getState().next();
        }}
      />
    </group>
  );
}

/** A palette card: number + hairline (like every choice card), a 2 × 2 board of real materials, the name. */
function drawPaletteCard(g: G, W: number, H: number, p: PaletteId, num: string, label: string, hot: boolean, sel: boolean) {
  const pad = 16;
  glass(g, W, H, hot, sel, pad, Math.min(UI.radius, (H - 2 * pad) * 0.2));
  const rtl = canvasDirection() === 'rtl';
  const inner = W - 2 * pad;
  const inset = Math.max(20, inner * 0.1);
  const xs = rtl ? W - pad - inset : pad + inset;
  const xe = rtl ? pad + inset : W - pad - inset;
  const numY = pad + 40;
  textStart(g, num, xs, numY, 22, sel ? UI.accentText : UI.bronze, 500);
  if (sel) checkMark(g, xe + (rtl ? 12 : -12), numY - 7, 12, true);
  g.beginPath();
  g.moveTo(xs, numY + 16);
  g.lineTo(xe, numY + 16);
  g.lineWidth = 1.5;
  g.strokeStyle = sel ? 'rgba(232,140,66,0.55)' : UI.hair;
  g.stroke();
  const bx = pad + inset;
  const bw = inner - 2 * inset;
  const by = numY + 30;
  const nameH = 2 * 22 * 1.28 + 18;
  const bh = Math.min(bw, H - pad - by - nameH - 10);
  drawBoard(g, p, bx, by, bw, bh, 6, 10);
  paragraphStart(g, label, xs, H - pad - 22, 22, hot || sel ? UI.accentText : UI.ink, sel ? 700 : 500, bw, 2);
}

/** The focused palette's four materials, large, each with its material and colour name. */
function MaterialBoard({
  palette,
  w,
  h,
  y,
  offset,
  twoRows,
  mat,
}: {
  palette: PaletteId | null;
  w: number;
  h: number;
  y: number;
  offset: number;
  twoRows: boolean;
  mat: number;
}) {
  const { t } = useTranslation();
  const lang = useUi((s) => s.lang);
  const rtl = lang === 'fa';
  return (
    <GlassPanel
      label="material-board"
      w={w}
      h={h}
      at={{ angle: A, radius: R, y, offset }}
      deps={[palette, lang, mat, twoRows, t]}
      draw={(g, W, H) => {
        const pad = 22;
        const inset = 34;
        const xs = rtl ? W - pad - inset : pad + inset;
        if (!palette) {
          paragraph(g, t('questions.C8.hint'), W / 2, H / 2, 28, UI.inkMuted, 400, W - 2 * (pad + inset), 2);
          return;
        }
        textStart(g, `${t('experience.palette.boardTitle')}  ·  ${t(`palettes.${palette}`)}`, xs, pad + 34, 21, UI.bronzeDeep, 700, W - 2 * (pad + inset));
        const items = PALETTE_MATERIALS[palette];
        const cols = twoRows ? 2 : 4;
        const rows = twoRows ? 2 : 1;
        const top = pad + 52;
        const cellW = (W - 2 * (pad + inset)) / cols;
        const cellH = (H - top - pad - 10) / rows;
        const beside = twoRows; // portrait: chip beside the names · landscape: a wide chip above them
        const chip = beside ? Math.min(cellH - 6, 110, cellW * 0.4) : 0;
        const gutter = 18; // space between cells
        const maxW = beside ? cellW - chip - 28 : cellW - gutter;
        // one size for all four names (and one for the colours), the largest that fits every one
        const fit = (keys: string[], size: number, weight: number) => {
          let k = size;
          for (; k > 14; k -= 1) {
            font(g, k, weight);
            if (keys.every((s) => g.measureText(s).width <= maxW)) break;
          }
          return k;
        };
        const nameSize = fit(items.map((m) => t(`materials.${m.kind}`)), twoRows ? 23 : 25, 500);
        const colourSize = fit(items.map((m) => t(`colours.${m.colour}`)), twoRows ? 19 : 21, 400);
        items.forEach((m, i) => {
          const c = i % cols;
          const r = Math.floor(i / cols);
          // cells run from the reading-start side
          const cx0 = rtl ? W - pad - inset - (c + 1) * cellW : pad + inset + c * cellW;
          const cy0 = top + r * cellH;
          if (beside) {
            const chipX = rtl ? cx0 + cellW - chip : cx0;
            drawMaterial(g, m, chipX, cy0, chip, chip, 12);
            const tx = rtl ? chipX - 16 : chipX + chip + 16;
            textStart(g, t(`materials.${m.kind}`), tx, cy0 + chip / 2 - 4, nameSize, UI.ink, 500, maxW);
            textStart(g, t(`colours.${m.colour}`), tx, cy0 + chip / 2 + nameSize + 4, colourSize, UI.inkMuted, 400, maxW);
          } else {
            const chipW = cellW - gutter;
            const chipH = cellH - nameSize - colourSize - 26;
            const chipX = rtl ? cx0 + gutter : cx0;
            drawMaterial(g, m, chipX, cy0, chipW, chipH, 12);
            const tx = rtl ? chipX + chipW : chipX;
            textStart(g, t(`materials.${m.kind}`), tx, cy0 + chipH + nameSize + 6, nameSize, UI.ink, 500, maxW);
            textStart(g, t(`colours.${m.colour}`), tx, cy0 + chipH + nameSize + colourSize + 12, colourSize, UI.inkMuted, 400, maxW);
          }
        });
      }}
    />
  );
}

// ------------------------------------------------------------------ counters (B1)

function Counters({ q, answers }: { q: CountersQuestion; answers: Answers }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const rtl = lang === 'fa';
  const init = answers[q.id] as CountersValue | undefined;
  const [v, setV] = useState<CountersValue>(init ?? { counts: { adults: 1 }, toggles: {} });
  const total = q.counters.reduce((s, c) => s + (v.counts[c] ?? 0), 0);

  const W = 2.5 * 260;
  const H = 1.42 * 260;
  const rowH = H * 0.15;
  const regions: Region[] = [];
  const btnR = 26;
  const xMinus = rtl ? 90 : W - 210;
  const xPlus = rtl ? 210 : W - 90;
  q.counters.forEach((c, i) => {
    const cy = H * 0.14 + i * rowH;
    const n = v.counts[c] ?? 0;
    regions.push({ id: `-:${c}`, x: xMinus - 34, y: cy - 34, w: 68, h: 68, enabled: n > 0 });
    regions.push({ id: `+:${c}`, x: xPlus - 34, y: cy - 34, w: 68, h: 68, enabled: n < q.maxEach });
  });
  q.toggles.forEach((tg, i) => {
    const cx = W * (rtl ? 0.72 - i * 0.44 : 0.28 + i * 0.44);
    regions.push({ id: `t:${tg}`, x: cx - W * 0.2, y: H * 0.8 - 34, w: W * 0.4, h: 68 });
  });

  const onRegion = (id: string) => {
    const [kind, key] = id.split(':') as [string, string];
    setV((p) => {
      if (kind === 't') return { ...p, toggles: { ...p.toggles, [key]: !p.toggles[key] } };
      const n = p.counts[key] ?? 0;
      const next = kind === '+' ? Math.min(q.maxEach, n + 1) : Math.max(0, n - 1);
      return { ...p, counts: { ...p.counts, [key]: next } };
    });
  };

  return (
    <group>
      <GlassPanel
        label="counters"
        w={2.5}
        h={1.42}
        at={{ angle: A, radius: R, y: BODY_Y - 0.04 }}
        regions={regions}
        onRegionClick={onRegion}
        deps={[v, lang, t]}
        draw={(g, Wp, Hp, s) => {
          q.counters.forEach((c, i) => {
            const cy = Hp * 0.14 + i * rowH;
            const n = v.counts[c] ?? 0;
            textStart(g, t(`questions.${q.id}.counters.${c}`), rtl ? Wp - 70 : 70, cy + 12, 32, UI.ink, true, Wp * 0.5);
            roundButton(g, xMinus, cy, btnR, '−', n > 0, s.hotRegion === `-:${c}`);
            text(g, formatNumber(n, lang), (xMinus + xPlus) / 2, cy + 13, 36, n > 0 ? UI.accentText : UI.inkDim, true);
            roundButton(g, xPlus, cy, btnR, '+', n < q.maxEach, s.hotRegion === `+:${c}`);
          });
          q.toggles.forEach((tg, i) => {
            const cx = Wp * (rtl ? 0.72 - i * 0.44 : 0.28 + i * 0.44);
            const on = !!v.toggles[tg];
            pill(g, t(`questions.${q.id}.toggles.${tg}`), cx, Hp * 0.8, Wp * 0.4, on || s.hotRegion === `t:${tg}`, 60, 26, on);
          });
          if (total === 0) text(g, t('experience.counters.atLeastOne'), Wp / 2, Hp * 0.95, 22, UI.bronzeDeep, 500);
        }}
      />
      <ContinuePill
        enabled={total > 0}
        label={t('flow.continue')}
        onClick={() => {
          if (flowStore.getState().answer(q.id, v)) flowStore.getState().next();
        }}
      />
    </group>
  );
}

// ------------------------------------------------------------------ points split (D1)

function Points({ q, answers }: { q: PointsQuestion; answers: Answers }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const rtl = lang === 'fa';
  const init = answers[q.id] as PointsValue | undefined;
  const [v, setV] = useState<PointsValue>(init ?? Object.fromEntries(q.items.map((i) => [i, 0])));
  const used = q.items.reduce((s, i) => s + (v[i] ?? 0), 0);
  const left = q.total - used;

  const W = 2.5 * 260;
  const H = 1.42 * 260;
  const rowH = H * 0.17;
  const xMinus = rtl ? 90 : W - 250;
  const xPlus = rtl ? 250 : W - 90;
  const regions: Region[] = [];
  q.items.forEach((it, i) => {
    const cy = H * 0.15 + i * rowH;
    regions.push({ id: `-:${it}`, x: xMinus - 34, y: cy - 34, w: 68, h: 68, enabled: (v[it] ?? 0) > 0 });
    regions.push({ id: `+:${it}`, x: xPlus - 34, y: cy - 34, w: 68, h: 68, enabled: left > 0 });
  });

  return (
    <group>
      <GlassPanel
        label="points"
        w={2.5}
        h={1.42}
        at={{ angle: A, radius: R, y: BODY_Y - 0.04 }}
        regions={regions}
        onRegionClick={(id) => {
          const [kind, key] = id.split(':') as [string, string];
          setV((p) => {
            const n = p[key] ?? 0;
            const usedNow = q.items.reduce((s, i) => s + (p[i] ?? 0), 0);
            if (kind === '+' && usedNow >= q.total) return p;
            return { ...p, [key]: kind === '+' ? n + 1 : Math.max(0, n - 1) };
          });
        }}
        deps={[v, lang, t]}
        draw={(g, Wp, Hp, s) => {
          q.items.forEach((it, i) => {
            const cy = Hp * 0.15 + i * rowH;
            const n = v[it] ?? 0;
            textStart(g, t(`questions.${q.id}.items.${it}`), rtl ? Wp - 70 : 70, cy + 12, 30, UI.ink, true, Wp * 0.48);
            roundButton(g, xMinus, cy, 26, '−', n > 0, s.hotRegion === `-:${it}`);
            // bar of points
            const bx = Math.min(xMinus, xPlus) + 40;
            const bw = Math.abs(xPlus - xMinus) - 80;
            g.fillStyle = 'rgba(42,36,30,0.1)';
            roundRect(g, bx, cy - 10, bw, 20, 10);
            g.fill();
            if (n > 0) {
              g.fillStyle = peachGradient(g, bx, cy - 10, bw, 20);
              const fw = (bw * n) / q.total;
              roundRect(g, rtl ? bx + bw - fw : bx, cy - 10, fw, 20, 10);
              g.fill();
            }
            text(g, formatNumber(n, lang), (xMinus + xPlus) / 2, cy - 18, 26, UI.ink, true);
            roundButton(g, xPlus, cy, 26, '+', left > 0, s.hotRegion === `+:${it}`);
          });
          text(g, t('flow.pointsLeft', { left: formatNumber(left, lang) }), Wp / 2, Hp * 0.9, 30, left === 0 ? UI.accentText : UI.bronzeDeep, true);
        }}
      />
      <ContinuePill
        enabled={left === 0}
        label={t('flow.continue')}
        onClick={() => {
          if (flowStore.getState().answer(q.id, v)) flowStore.getState().next();
        }}
      />
    </group>
  );
}

// ------------------------------------------------------------------ location (A5)

function Location({ answers }: { answers: Answers }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const rtl = lang === 'fa';
  const choose = useAdvance('A5');
  const current = answers.A5 as LocationValue | undefined;
  const kindUi = useUi((s) => s.locationKind);
  const kind = kindUi ?? current?.kind ?? null;
  const setKind = (k: 'tehran' | 'province' | null) => useUi.getState().set({ locationKind: k });

  if (!kind) {
    const offsets = rowOffsets(2, 1.4, 0.1, rtl);
    return (
      <group>
        {(['tehran', 'province'] as const).map((k, i) => {
          const label = t(`questions.A5.options.${k}`);
          return (
            <GlassPanel
              key={k}
              label={`option:${k}`}
              w={1.4}
              h={0.84}
              bare
              at={{ angle: A, radius: R, y: BODY_Y, offset: offsets[i] }}
              deps={[label, lang]}
              onClick={() => setKind(k)}
              draw={(g, W, H, s) => choiceCard(g, W, H, { num: choiceNum(i, lang), label, hot: s.hot, sel: current?.kind === k })}
            />
          );
        })}
      </group>
    );
  }

  const change = (
    <GlassPanel
      label="location-change"
      w={1.0}
      h={0.36}
      bare
      at={{ angle: A, radius: R - 0.05, y: CONTINUE_Y }}
      deps={[t]}
      onClick={() => setKind(null)}
      draw={(g, W, H, s) => pill(g, t('experience.location.change'), W / 2, H / 2, W * 0.86, s.hot, 56, 26)}
    />
  );

  if (kind === 'province') {
    return (
      <group>
        <TypedValue q={{ id: 'A5', section: 'A', type: 'location' }} answers={answers} />
        {change}
      </group>
    );
  }

  // Tehran: 22 districts as a 2 × 11 grid on one panel
  const W = 3.0 * 260;
  const H = 1.25 * 260;
  const cols = 11;
  const cellW = (W - 80) / cols;
  const regions: Region[] = Array.from({ length: 22 }, (_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = rtl ? W - 40 - (c + 1) * cellW : 40 + c * cellW;
    return { id: String(i + 1), x: x + 4, y: H * 0.36 + r * H * 0.3, w: cellW - 8, h: H * 0.24 };
  });
  const selected = current?.kind === 'tehran' ? String(current.district) : null;
  return (
    <group>
      <GlassPanel
        label="districts"
        w={3.0}
        h={1.25}
        at={{ angle: A, radius: R, y: BODY_Y + 0.05 }}
        regions={regions}
        onRegionClick={(id) => choose({ kind: 'tehran', district: Number(id) })}
        deps={[selected, lang, t]}
        draw={(g, Wp, Hp, s) => {
          text(g, t('experience.location.district'), Wp / 2, Hp * 0.22, 32, UI.ink, true);
          regions.forEach((r) => {
            // selected = deep orange; hover = an orange edge only, so the choice never looks like a hover
            const on = r.id === selected;
            const hot = r.id === s.hotRegion;
            roundRect(g, r.x, r.y, r.w, r.h, 20);
            g.fillStyle = on ? buttonGradient(g, r.x, r.y, r.w, r.h) : 'rgba(255,253,249,0.96)';
            g.fill();
            g.lineWidth = on || hot ? 3 : 2;
            g.strokeStyle = on ? 'rgba(255,255,255,0.95)' : hot ? '#D9581A' : 'rgba(164,111,40,0.6)';
            g.stroke();
            const num = formatNumber(Number(r.id), lang);
            if (on) onGradient(g, () => text(g, num, r.x + r.w / 2, r.y + r.h * 0.66, 30, '#FFFFFF', true));
            else text(g, num, r.x + r.w / 2, r.y + r.h * 0.66, 30, UI.ink, true);
          });
        }}
      />
      {change}
    </group>
  );
}

// ------------------------------------------------------------------ typed values (number / text / province)

function TypedValue({ q, answers }: { q: Question; answers: Answers }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const draft = useUi((s) => s.draft);
  const stored = answers[q.id];
  let shown = draft;
  if (!shown && stored !== undefined) {
    if (typeof stored === 'number') shown = formatNumber(stored, lang);
    else if (typeof stored === 'string') shown = stored;
    else if ((stored as LocationValue).kind === 'province') {
      const l = stored as Extract<LocationValue, { kind: 'province' }>;
      shown = `${l.province}، ${l.city}`;
    }
  }
  const hint =
    q.type === 'number' ? t('experience.input.numberHint') : q.type === 'location' ? t('experience.location.provinceTitle') : t('experience.input.textHint');
  return (
    <GlassPanel
      label="typed-value"
      w={2.8}
      h={1.05}
      at={{ angle: A, radius: R, y: BODY_Y }}
      deps={[shown, hint]}
      draw={(g, W, H) => {
        text(g, hint, W / 2, H * 0.3, 30, UI.inkMuted);
        const has = shown.trim().length > 0;
        const v = !has ? '…' : q.type === 'text' ? `«${shown}»` : shown;
        paragraph(g, v, W / 2, H * 0.66, 52, has ? UI.ink : UI.inkDim, true, W - 80, 2);
      }}
    />
  );
}
