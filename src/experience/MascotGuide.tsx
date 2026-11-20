import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { currentQuestion } from '../flow/store';
import { useFlow } from './flow';
import { MASCOT_POSE, MASCOT_POSES, mascotStep, type MascotPose, type MascotStep } from './mascotSteps';
import { useUi } from './uiStore';

const SECTION_OF_STOP = ['A', 'A', 'B', 'C'] as const;

/**
 * «دستیار»: a small fixed guide in the corner with one short line per step (demo, no network).
 * The pose changes with a soft fade + small move (transform/opacity only, off with reduced motion).
 * Clicking the bubble closes it; the character stays and brings the bubble back when clicked.
 */
export function MascotGuide() {
  const view = useUi((s) => s.view);
  const navStop = useUi((s) => s.navStop);
  const zoom = useUi((s) => s.zoom);
  const stage = useFlow((s) => s.stage);
  const section = useFlow((s) => (s.stage === 'questions' ? currentQuestion(s)?.section : undefined));
  const step = mascotStep(view, stage, view === 'questions' && stage !== 'questions' && navStop ? SECTION_OF_STOP[navStop] : section);
  if (zoom) return null;
  return <MascotView step={step} />;
}

/** The visual part; takes the step directly so it can be rendered on its own (tests, screenshots) */
export function MascotView({ step, initialOpen = true }: { step: MascotStep; initialOpen?: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(initialOpen);
  const pose = MASCOT_POSE[step];
  const figure = useRef<HTMLButtonElement>(null);
  useDepthTilt(figure);
  const line = t(`experience.mascot.${step}`);
  return (
    <aside className="mascot" aria-label={t('experience.mascot.name')}>
      <button
        type="button"
        ref={figure}
        className="mascot-figure"
        aria-label={open ? t('experience.mascot.name') : t('experience.mascot.show')}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {/* inner wrapper: the slow breathing moves this, the pointer tilt moves the button */}
        <span className="mascot-body">
          {MASCOT_POSES.map((p) => (
            <MascotImage key={p} pose={p} active={p === pose} alt={t(`experience.mascot.alt.${p}`)} />
          ))}
        </span>
      </button>
      {/* the sentence is always read out politely; when closed it is only for screen readers */}
      <div role="status" aria-live="polite" aria-atomic="true">
        {open ? (
          <button type="button" key={step} className="mascot-bubble lq" onClick={() => setOpen(false)} title={t('experience.mascot.close')}>
            <span className="mascot-line">{line}</span>
            <span className="sr-only"> ({t('experience.mascot.close')})</span>
          </button>
        ) : (
          <span className="sr-only">{line}</span>
        )}
      </div>
    </aside>
  );
}

function MascotImage({ pose, active, alt }: { pose: MascotPose; active: boolean; alt: string }) {
  return (
    <img
      src={`/mascot/${pose}.webp`}
      alt={active ? alt : ''}
      aria-hidden={!active}
      width={386}
      height={512}
      decoding="async"
      draggable={false}
      className={`mascot-img ${active ? 'is-active' : ''}`}
    />
  );
}

/**
 * A very small tilt/shift that follows the mouse, for a feeling of depth. Desktop with a real mouse
 * only (off on touch screens and with reduced motion); at most one style write per animation frame,
 * nothing runs while the tab is hidden; the CSS transition smooths it. transform only, no layout.
 */
function useDepthTilt(ref: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined' || !window.matchMedia) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fine.matches || calm.matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      el.style.setProperty('--tilt-x', x.toFixed(3));
      el.style.setProperty('--tilt-y', y.toFixed(3));
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || document.hidden) return;
      x = (e.clientX / window.innerWidth) * 2 - 1;
      y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref]);
}
