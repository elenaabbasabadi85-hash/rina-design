import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { formatNumber } from '../i18n/format';
import { STOPS } from '../scene/atrium/stops';
import { useEstimate } from '../scene/stations/EstimateStation';
import { useTargetStop } from './atrium';
import { music } from './audio';
import { flowStore, useFlow } from './flow';
import { cardWindow, openQuestion, stageSteps, windowStart, type IconId, type StageStep, type StepAction } from './stageCards';
import { useUi } from './uiStore';

/**
 * The stage folder (atrium): a cream glass folder with a tab and a round peach button, above the
 * stage menu. Choosing a stage in the menu makes three cards spring out of it and fan (middle card
 * higher, side cards turned a little); choosing another stage sends the cards back in first, then
 * the new ones come out. Clicking the folder opens / closes it.
 *
 * What the cards are and which can be opened: src/experience/stageCards.ts.
 * Motion is CSS (src/index.css, «stage folder»): slow springs, and nothing moves under
 * prefers-reduced-motion (the global rule there shortens every transition).
 */

interface FolderState {
  open: boolean;
  /** Stage picked in the menu; null = follow the stop the visitor stands at */
  stage: number | null;
  show: (stage: number) => void;
  toggle: () => void;
  close: () => void;
}

export const useFolder = create<FolderState>((set) => ({
  open: false,
  stage: null,
  show: (stage) => set({ open: true, stage }),
  toggle: () => set((s) => ({ open: !s.open })),
  close: () => set({ open: false }),
}));

/** Time the cards need to travel back into the folder before the next set appears (ms) */
const RETURN_MS = 560;
/** Below this width the folder is the small one (phones, upright tablets) */
const WIDE = '(min-width: 1024px)';

const FULL = { w: 252, h: 148, tabW: 112, tabH: 20, r: 24, slope: 28 };
const COMPACT = { w: 176, h: 66, tabW: 74, tabH: 12, r: 18, slope: 18 };

/** Outline of the folder: a body with round corners and a tab on the reading-start side. */
export function folderPath(d: typeof FULL, rtl: boolean): string {
  const { w, h, tabW, tabH, r, slope } = d;
  const rt = Math.min(r, tabH + 6);
  const x = (v: number) => (rtl ? w - v : v);
  const sweep = rtl ? 0 : 1;
  return [
    `M${x(0)} ${rt}`,
    `A${rt} ${rt} 0 0 ${sweep} ${x(rt)} 0`,
    `L${x(tabW - slope)} 0`,
    `C${x(tabW - slope / 2)} 0 ${x(tabW - slope / 2)} ${tabH} ${x(tabW)} ${tabH}`,
    `L${x(w - r)} ${tabH}`,
    `A${r} ${r} 0 0 ${sweep} ${x(w)} ${tabH + r}`,
    `L${x(w)} ${h - r}`,
    `A${r} ${r} 0 0 ${sweep} ${x(w - r)} ${h}`,
    `L${x(r)} ${h}`,
    `A${r} ${r} 0 0 ${sweep} ${x(0)} ${h - r}`,
    'Z',
  ].join(' ');
}

function useWide(): boolean {
  const [wide, setWide] = useState(() => typeof matchMedia !== 'function' || matchMedia(WIDE).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia(WIDE);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

export function StageFolder() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const rtl = lang === 'fa';
  const active = useTargetStop();
  const picked = useFolder((s) => s.stage);
  const open = useFolder((s) => s.open);
  const zoom = useUi((s) => s.zoom);
  const reduced = useUi((s) => s.reducedMotion);
  const stage = useFlow((s) => s.stage);
  const answers = useFlow((s) => s.answers);
  const step = useFlow((s) => s.step);
  const formReady = useEstimate()?.result.status === 'ok';
  const wide = useWide();
  const root = useRef<HTMLDivElement>(null);

  const want = picked ?? active;
  // the stage whose cards are in the folder now, and whether they are out
  const [shown, setShown] = useState(want);
  const [out, setOut] = useState(false);
  const returning = useRef(0);

  // when the visitor walks to another stop, the folder follows them again
  useEffect(() => useFolder.setState({ stage: null }), [active]);
  // leaving the space closes the folder for the next visit
  useEffect(() => () => useFolder.setState({ open: false, stage: null }), []);

  // old cards go back in first, then the new ones come out
  useEffect(() => {
    const now = performance.now();
    if (out && (!open || shown !== want)) {
      returning.current = now + (reduced ? 0 : RETURN_MS);
      setOut(false);
      return;
    }
    if (shown !== want) {
      const id = window.setTimeout(() => setShown(want), Math.max(0, returning.current - now));
      return () => window.clearTimeout(id);
    }
    if (open && !out) {
      // two frames: the new cards are first painted inside the folder, then they spring out
      let b = 0;
      const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setOut(true))));
      return () => {
        cancelAnimationFrame(a);
        cancelAnimationFrame(b);
      };
    }
  }, [open, want, shown, out, reduced]);

  // Escape and a click anywhere else (the 3D scene, the answer bar) put the cards away
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useFolder.getState().close();
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (root.current?.contains(el) || el?.closest?.('[data-stage-nav]')) return;
      useFolder.getState().close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [open]);

  const flow = useMemo(() => ({ stage, answers, step }), [stage, answers, step]);
  const faceSteps = useMemo(() => stageSteps(want, flow, formReady), [want, flow, formReady]);
  const cards = useMemo(() => cardWindow(stageSteps(shown, flow, formReady)), [shown, flow, formReady]);

  if (zoom) return null;

  const dims = wide ? FULL : COMPACT;
  const path = folderPath(dims, rtl);
  const num = (n: number) => formatNumber(n, lang).padStart(2, formatNumber(0, lang));
  const name = t(`experience.nav.stops.${STOPS[want]!.id}`);
  const from = windowStart(faceSteps);
  const current = faceSteps.find((s) => s.state === 'current');
  // wide: up to three sub-steps · small folder: the one the visitor is at
  const rows = wide ? faceSteps.slice(from, from + 3) : [current ?? faceSteps[from]!];
  const position = current ? current.n : faceSteps.every((s) => s.state === 'done') ? faceSteps.length : 0;

  const act = (a: StepAction) => {
    const ui = useUi.getState();
    const f = flowStore.getState();
    switch (a.kind) {
      case 'question':
        ui.set({ locationKind: null, draft: '' });
        if (openQuestion(flowStore, a.index)) ui.goView('questions');
        break;
      case 'start':
        music.start(ui.muted);
        if (f.stage === 'welcome') f.start();
        else ui.goView('questions');
        break;
      case 'portfolio':
        ui.goView('portfolio');
        break;
      case 'brief':
        ui.goView('brief');
        break;
      case 'estimate':
        if (!f.goTo('estimate')) ui.goView('estimate');
        break;
      case 'form':
        if (f.stage === 'brief') f.goTo('estimate');
        if (flowStore.getState().goTo('form')) ui.set({ formOpen: true });
        break;
    }
    useFolder.getState().close();
  };

  const mid = (cards.length - 1) / 2;
  const style = { width: dims.w, height: dims.h, '--tab-h': `${dims.tabH}px` } as CSSProperties;

  return (
    <div ref={root} data-testid="stage-folder" className={`stage-folder ${wide ? '' : 'is-compact'} ${open ? 'is-open' : ''} ${out ? 'is-out' : ''}`} style={style}>
      <svg aria-hidden="true" className="folder-shadow" width={dims.w} height={dims.h}>
        <path d={path} />
      </svg>

      <div className="folder-cards" role="group" aria-label={t('experience.folder.cards', { stage: t(`experience.nav.stops.${STOPS[shown]!.id}`) })}>
        {cards.map((c, i) => {
          const o = i - mid; // −1 · 0 · 1 in reading order
          const title = t(c.titleKey);
          const vars = {
            '--o': o,
            '--up': cards.length === 3 && o === 0 ? 1 : 0,
            '--delay-out': `${i * 80}ms`,
            '--delay-in': `${(cards.length - 1 - i) * 50}ms`,
          } as CSSProperties;
          return (
            <button
              key={i}
              type="button"
              data-card={c.key}
              className={`folder-card is-${c.state}`}
              style={vars}
              disabled={!out || !c.action}
              aria-hidden={!out}
              aria-current={c.state === 'current' ? 'step' : undefined}
              aria-label={`${title} — ${t(`experience.folder.state.${c.state}`)}`}
              onClick={() => c.action && act(c.action)}
            >
              <span className="card-top">
                <span>{num(c.n)}</span>
                <CardBadge step={c} />
              </span>
              <span className="card-icon">
                <Icon id={c.icon} />
              </span>
              <span className="card-title">{title}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        data-testid="stage-folder-toggle"
        className="folder-face"
        style={{ clipPath: `path('${path}')` }}
        aria-expanded={open}
        aria-label={t(open ? 'experience.folder.close' : 'experience.folder.open', { stage: name })}
        onClick={() => useFolder.getState().toggle()}
      >
        {wide && (
          <span className="folder-tab">
            <i />
            {num(want + 1)} / {num(STOPS.length)}
          </span>
        )}
        <span className="folder-body">
          <span className="folder-name block">{name}</span>
          <span className="folder-list block">
            {rows.map((s) => (
              <span key={s.key} className={`folder-row is-${s.state}`}>
                <span className="folder-mark">
                  {s.state === 'current' ? <i /> : s.state === 'locked' ? <Glyph d={LOCK} /> : s.state === 'done' ? <Glyph d={CHECK} /> : <Glyph d={DOT} />}
                </span>
                <span>{t(s.titleKey)}</span>
              </span>
            ))}
          </span>
          {wide && position > 0 && (
            <span className="folder-count">
              {num(position)} / {num(faceSteps.length)}
            </span>
          )}
          <span aria-hidden="true" className="folder-knob">
            <Glyph d={CHEVRON} />
          </span>
        </span>
      </button>

      <svg aria-hidden="true" className="folder-edge" width={dims.w} height={dims.h}>
        <path d={path} />
      </svg>
    </div>
  );
}

function CardBadge({ step }: { step: StageStep }) {
  if (step.state === 'locked')
    return (
      <span className="card-badge">
        <Glyph d={LOCK} />
      </span>
    );
  if (step.state === 'done')
    return (
      <span className="card-badge">
        <Glyph d={CHECK} />
      </span>
    );
  if (step.state === 'current') return <span className="card-badge" />;
  return null;
}

// ------------------------------------------------------------------ icons (24 × 24, drawn as strokes)

const LOCK = ['M7 11h10a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 17 20H7a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 7 11Z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'];
const CHECK = ['M5 12.5l4.5 4.5L19 7.5'];
const DOT = ['M12 11.2a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6Z'];
const CHEVRON = ['M6 14.5l6-6 6 6'];

function Glyph({ d, width = 2.2 }: { d: readonly string[]; width?: number }): ReactNode {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {d.map((p) => (
        <path key={p} d={p} />
      ))}
    </svg>
  );
}

const ICONS: Readonly<Record<IconId, readonly string[]>> = {
  compass: ['M12 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z', 'M11 7.3 6.5 20', 'M13 7.3 17.5 20', 'M8.3 15c2.3 1.4 5.1 1.4 7.4 0'],
  home: ['M3.5 11.5 12 4l8.5 7.5', 'M6 9.8V20h12V9.8', 'M10 20v-5.5h4V20'],
  plan: ['M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M4 11h7v9', 'M14 4v6h6'],
  ruler: ['M4 16 16 4l4 4L8 20Z', 'm7.5 13.5 1.5 1.5', 'm10.5 10.5 1.5 1.5', 'm13.5 7.5 1.5 1.5'],
  layers: ['M12 4l8 4.5-8 4.5-8-4.5Z', 'M4 12.5l8 4.5 8-4.5', 'M4 16.2l8 4.5 8-4.5'],
  pin: ['M12 21s-6.5-6.4-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.6 12 21 12 21Z', 'M12 7.6a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Z'],
  building: ['M6 20V5h12v15', 'M4 20h16', 'M9.5 8.5h1', 'M13.5 8.5h1', 'M9.5 12h1', 'M13.5 12h1', 'M11 20v-3.5h2V20'],
  hourglass: ['M7 4h10', 'M7 20h10', 'M8 4v2.5c0 2.5 4 3.5 4 5.5s-4 3-4 5.5V20', 'M16 4v2.5c0 2.5-4 3.5-4 5.5s4 3 4 5.5V20'],
  key: ['M8 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z', 'M11.5 12H20', 'M17 12v3', 'M20 12v2.5'],
  calendar: ['M6.5 5.5h11A2.5 2.5 0 0 1 20 8v9.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5V8a2.5 2.5 0 0 1 2.5-2.5Z', 'M4 10h16', 'M8.5 3.5V7', 'M15.5 3.5V7'],
  people: ['M9 5.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z', 'M3.5 19.5c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5', 'M15.5 5.8a3 3 0 0 1 0 5.6', 'M17 14.3c2.1.6 3.5 2.5 3.5 5.2'],
  clock: ['M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z', 'M12 7.5V12l3 2'],
  door: ['M7 20.5v-16h10v16', 'M4.5 20.5h15', 'M14 12.5h.01'],
  spark: ['M12 3.5l1.8 6.7 6.7 1.8-6.7 1.8-1.8 6.7-1.8-6.7L3.5 12l6.7-1.8Z'],
  tag: ['M4 4h7.5L20 12.5 12.5 20 4 11.5Z', 'M8 6.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z'],
  wrench: ['M14.5 6.5a4 4 0 0 0-5.2 5.2L4 17l3 3 5.3-5.3a4 4 0 0 0 5.2-5.2L15 12l-3-3Z'],
  sofa: ['M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11', 'M3.5 13a1.75 1.75 0 0 1 3.5 0v2h10v-2a1.75 1.75 0 0 1 3.5 0v5h-17Z', 'M6 18v2', 'M18 18v2'],
  target: ['M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z', 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z', 'M12 11.4a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2Z'],
  doc: ['M7 3.5h7l4 4v13H7Z', 'M14 3.5v4h4', 'M9.5 12h5.5', 'M9.5 15.5h5.5'],
  sun: ['M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z', 'M12 3v2.2', 'M12 18.8V21', 'M3 12h2.2', 'M18.8 12H21', 'm5.6 5.6 1.6 1.6', 'm16.8 16.8 1.6 1.6', 'm5.6 18.4 1.6-1.6', 'm16.8 7.2 1.6-1.6'],
  store: ['M4.5 9.5 6 4.5h12l1.5 5', 'M4.5 9.5a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0', 'M6 12v7.5h12V12', 'M10 19.5v-4h4v4'],
  frames: ['M5 8h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 13 19H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 8Z', 'M9.5 8V6.5A1.5 1.5 0 0 1 11 5h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-4.5', 'm5 16.5 2.6-2.8 2 2 1.4-1.4 2 2.2'],
  texture: ['M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z', 'M4 9.5c2.5-2 4.5 2 8 0s5.5-2 8 0', 'M4 14.5c2.5-2 4.5 2 8 0s5.5-2 8 0'],
  shapes: ['M8 11.3a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4Z', 'M14.5 13h5.5a.5.5 0 0 1 .5.5V19a.5.5 0 0 1-.5.5h-5.5a.5.5 0 0 1-.5-.5v-5.5a.5.5 0 0 1 .5-.5Z', 'M12 3.5l4.5 7h-9Z'],
  swatch: ['M5.5 4h4A1.5 1.5 0 0 1 11 5.5v4A1.5 1.5 0 0 1 9.5 11h-4A1.5 1.5 0 0 1 4 9.5v-4A1.5 1.5 0 0 1 5.5 4Z', 'M14.5 4h4A1.5 1.5 0 0 1 20 5.5v4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 13 9.5v-4A1.5 1.5 0 0 1 14.5 4Z', 'M5.5 13h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 9.5 20h-4A1.5 1.5 0 0 1 4 18.5v-4A1.5 1.5 0 0 1 5.5 13Z', 'M14.5 13h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5Z'],
  sliders: ['M4.5 7h15', 'M4.5 12h15', 'M4.5 17h15', 'M9 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z', 'M15 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z', 'M11 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z'],
  pen: ['M4.5 19.5l1-4L16 5a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L8.5 18.5Z', 'm14.5 6.5 3 3'],
  coins: ['M9 4.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z', 'M14.6 8.4a5.5 5.5 0 1 1-4.7 9.5', 'M9 7.5v5', 'M7.6 8.8h2.2'],
  send: ['M20.5 3.5 3.5 10.5l6.5 3 3 6.5Z', 'M20.5 3.5 10 13.5'],
};

function Icon({ id }: { id: IconId }) {
  return <Glyph d={ICONS[id]} width={1.6} />;
}
