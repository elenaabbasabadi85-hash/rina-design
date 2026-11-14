import { useEffect, useRef, type RefObject } from 'react';

/**
 * Living gold lines over the homepage hero (Canvas 2D, one requestAnimationFrame loop, no library).
 *
 *  - Entrance: each line draws in from left to right, staggered.
 *  - Never static: every line keeps a slow travelling sine motion (two sines per line, so the lines
 *    breathe independently instead of moving as one rigid block).
 *  - Pointer: lines near the cursor bend and glow; the effect grows with cursor speed and proximity
 *    and eases back (damped) to the resting state when the pointer stops.
 *  - Touch / coarse pointers: a slow virtual "wanderer" gives a gentle ambient ripple; real touches
 *    still react.
 *  - prefers-reduced-motion: no entrance and no pointer reaction; only a very slow drift remains.
 *  - The text block (`avoid`) is softly masked so the lines never compete with the headline.
 *  - The loop stops while `paused` (3D experience open) or the tab is hidden.
 */

interface LineSpec {
  /** height at the left and right edge, 0..1 of the canvas height */
  y0: number;
  y1: number;
  /** resting amplitude (fraction of height), spatial frequency, phase, speed (rad/s) */
  amp: number;
  freq: number;
  phase: number;
  speed: number;
  /** second, slower sine: keeps neighbouring lines from moving in lockstep */
  amp2: number;
  freq2: number;
  speed2: number;
  gold: boolean;
  width: number;
  alpha: number;
}

/** Sweeping upwards to the right, like the lit balcony edges of the reference render */
const LINES: LineSpec[] = Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  const gold = i % 3 !== 1;
  return {
    y0: 0.2 + 0.66 * t,
    y1: 0.14 + 0.5 * t + 0.04 * Math.sin(i * 1.7),
    amp: 0.04 + 0.02 * ((i * 7) % 3),
    freq: 0.75 + 0.12 * ((i * 5) % 4),
    phase: i * 0.9,
    speed: 0.22 + 0.05 * ((i * 3) % 4),
    amp2: 0.012 + 0.006 * (i % 2),
    freq2: 1.9 + 0.3 * (i % 3),
    speed2: -(0.12 + 0.04 * (i % 3)),
    gold,
    width: gold ? 2 : 1.1,
    alpha: gold ? 0.95 : 0.5,
  };
});

const GOLD = [226, 192, 138] as const; // champagne gold
const IVORY = [246, 234, 212] as const; // warm ivory

const ENTRANCE_MS = 2200;
const STAGGER_MS = 110;
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const smooth = (u: number) => u * u * (3 - 2 * u);

export function HeroLines({ paused = false, avoid }: { paused?: boolean; avoid?: RefObject<HTMLElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const wakeRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!paused) wakeRef.current();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const g = canvas?.getContext('2d');
    if (!canvas || !host || !g) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const coarse = matchMedia('(pointer: coarse)');
    let W = 0, H = 0, dpr = 1;
    let avoidRect: { x: number; y: number; w: number; h: number } | null = null;

    const measure = () => {
      const r = host.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, coarse.matches ? 1.5 : 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      const a = avoid?.current?.getBoundingClientRect();
      avoidRect = a ? { x: a.left - r.left, y: a.top - r.top, w: a.width, h: a.height } : null;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    if (avoid?.current) ro.observe(avoid.current);

    // ---- pointer state (smoothed position, speed-driven energy with damping)
    const ptr = { x: -9999, y: -9999, tx: -9999, ty: -9999, energy: 0, presence: 0, inside: false, lastMove: 0 };
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const now = performance.now();
      if (ptr.inside) {
        const dt = Math.max(8, now - ptr.lastMove);
        const speed = Math.hypot(x - ptr.tx, y - ptr.ty) / dt; // px per ms
        ptr.energy = Math.min(1, ptr.energy + speed * 0.3);
      } else {
        ptr.x = x;
        ptr.y = y;
      }
      ptr.tx = x;
      ptr.ty = y;
      ptr.inside = x >= 0 && y >= 0 && x <= W && y <= H;
      ptr.lastMove = now;
    };
    const onLeave = () => (ptr.inside = false);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    let raf = 0;
    let last = performance.now();
    const start = last;
    let time = 0;

    const frame = (now: number) => {
      raf = 0;
      if (pausedRef.current || document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const slow = reduced.matches;
      time += dt * (slow ? 0.25 : 1);
      const since = slow ? Infinity : now - start;

      // ambient wanderer on touch screens (no hover), only when nobody is touching
      if (coarse.matches && !slow && now - ptr.lastMove > 1500) {
        ptr.tx = W * (0.5 + 0.38 * Math.sin(time * 0.21));
        ptr.ty = H * (0.55 + 0.25 * Math.sin(time * 0.33 + 1));
        ptr.energy = Math.max(ptr.energy, 0.22);
        ptr.inside = true;
      }
      // damping: position follows the target, energy decays to rest
      const follow = 1 - Math.pow(0.0008, dt);
      ptr.x += (ptr.tx - ptr.x) * follow;
      ptr.y += (ptr.ty - ptr.y) * follow;
      ptr.energy *= Math.pow(0.18, dt);
      // a cursor that is merely present bends the lines a little; entering/leaving eases in and out
      ptr.presence += ((ptr.inside && !slow ? 0.18 : 0) - ptr.presence) * (1 - Math.pow(0.02, dt));
      const energy = slow ? 0 : ptr.energy;
      const presence = ptr.presence;

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      g.lineJoin = 'round';

      const R = Math.max(140, Math.min(W, H) * 0.28); // influence radius
      const A = Math.min(H, W * 0.62); // wave amplitude scale (portrait phones: based on the width)
      const step = Math.max(6, W / 160);
      const pts: number[] = [];

      LINES.forEach((L, i) => {
        const reveal = ease((since - i * STAGGER_MS) / ENTRANCE_MS);
        if (reveal <= 0) return;
        const xEnd = -0.04 * W + reveal * 1.08 * W;
        pts.length = 0;
        let peak = 0;
        for (let x = -0.04 * W; x <= xEnd + step; x += step) {
          const xx = Math.min(x, xEnd);
          const u = xx / W;
          let y =
            H * (L.y0 + (L.y1 - L.y0) * smooth(Math.min(1, Math.max(0, u)))) +
            A * L.amp * Math.sin(Math.PI * 2 * L.freq * u - time * L.speed + L.phase) +
            A * L.amp2 * Math.sin(Math.PI * 2 * L.freq2 * u - time * L.speed2 + L.phase * 1.3);
          // pointer: gaussian falloff around the cursor → local ripple + soft push away
          const dx = xx - ptr.x, dy = y - ptr.y;
          const near = Math.exp(-(dx * dx + dy * dy) / (2 * R * R));
          const k = near * (presence + energy);
          if (k > 0.001) {
            y += k * A * 0.04 * Math.sin(dx / (R * 0.35) - time * 3.2 + i);
            y += (dy / R) * k * R * 0.22;
          }
          if (k > peak) peak = k;
          pts.push(xx, y);
        }
        if (pts.length < 4) return;

        const c = L.gold ? GOLD : IVORY;
        // fade in at the left edge and towards the right end so lines feel like light, not wires
        const grad = g.createLinearGradient(0, 0, W, 0);
        const glow = Math.min(1, peak);
        const a = L.alpha * (0.85 + 0.35 * glow);
        grad.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0)`);
        grad.addColorStop(0.08, `rgba(${c[0]},${c[1]},${c[2]},${a})`);
        grad.addColorStop(0.8, `rgba(${c[0]},${c[1]},${c[2]},${a * 0.9})`);
        grad.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},${a * 0.35})`);

        const path = new Path2D();
        path.moveTo(pts[0]!, pts[1]!);
        for (let p = 2; p < pts.length; p += 2) path.lineTo(pts[p]!, pts[p + 1]!);

        // soft glow pass (wide, faint), then the crisp core
        g.strokeStyle = grad;
        g.globalAlpha = (L.gold ? 0.24 : 0.1) + 0.3 * glow;
        g.lineWidth = L.width * (6 + 4 * glow);
        g.stroke(path);
        g.globalAlpha = 1;
        g.lineWidth = L.width * (1 + 0.6 * glow);
        g.stroke(path);
      });

      // keep the headline area calm: fade the lines (not the background) behind the text block
      if (avoidRect) {
        const { x, y, w, h } = avoidRect;
        g.globalCompositeOperation = 'destination-out';
        const cx = x + w / 2, cy = y + h / 2;
        g.save();
        g.translate(cx, cy);
        g.scale(1, h / w);
        const rg = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.62);
        rg.addColorStop(0, 'rgba(0,0,0,0.6)');
        rg.addColorStop(0.7, 'rgba(0,0,0,0.45)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.fillRect(-w, -w, w * 2, w * 2);
        g.restore();
      }
      g.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (raf || pausedRef.current || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    wakeRef.current = wake;
    const onVisibility = () => wake();
    document.addEventListener('visibilitychange', onVisibility);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      wakeRef.current = () => undefined;
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [avoid]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
