import { useEffect, useRef, type RefObject } from 'react';

/**
 * One silk ribbon across the lower third of the homepage hero (Canvas 2D, one requestAnimationFrame
 * loop, no library). It replaces the earlier set of gold lines.
 *
 *  - A wide, soft, semi-transparent band made of fine filaments (like woven silk). Its twist is real
 *    geometry: the filaments pinch together and open again as the band turns.
 *  - Three very thin brighter threads wrap around the band, drift apart and come back together.
 *  - It runs as one arc from one edge of the screen to the other, inside the lower third only,
 *    below the headline and above the bottom bar.
 *  - It passes BEHIND the guide: her silhouette (public/assets/hero/guide-mask*.png, made from the
 *    photo itself) is cut out of the ribbon, so it never covers her face or body.
 *  - Motion never stops: a slow breathing sway. Near the cursor the band waves a little more and
 *    brightens, then eases back. Touch screens get a gentle automatic sway. With
 *    prefers-reduced-motion there is no entrance and no pointer reaction, only a very slow drift.
 *  - Entrance: the ribbon is drawn out from the reading-start side when the page opens.
 *  - The loop stops while `paused` (3D space open) or the tab is hidden.
 */

const CHAMPAGNE = [231, 207, 162] as const;
const CREAM = [246, 236, 218] as const;
const BRONZE = [190, 146, 98] as const;

const FILAMENTS = 30;
/** the wrapping threads: spatial frequency, speed, phase, width, alpha */
const THREADS = [
  { f: 1.05, s: 0.34, p: 0.0, w: 1.25, a: 0.9 },
  { f: 1.22, s: 0.27, p: 2.1, w: 0.9, a: 0.7 },
  { f: 0.86, s: 0.41, p: 4.0, w: 0.8, a: 0.6 },
];

const ENTRANCE_MS = 2600;
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const rgba = (c: readonly number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);

/** Where the photo is actually painted (object-fit: cover + object-position), in host pixels */
function coverRect(img: HTMLImageElement, hostLeft: number, hostTop: number) {
  const box = img.getBoundingClientRect();
  const nw = img.naturalWidth, nh = img.naturalHeight;
  if (!nw || !nh) return null;
  const scale = Math.max(box.width / nw, box.height / nh);
  const dw = nw * scale, dh = nh * scale;
  const [px = '50%', py = '50%'] = getComputedStyle(img).objectPosition.split(' ');
  const f = (v: string) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5);
  return {
    x: box.left - hostLeft + (box.width - dw) * f(px),
    y: box.top - hostTop + (box.height - dh) * f(py),
    w: dw,
    h: dh,
  };
}

export function HeroRibbon({
  paused = false,
  rtl = false,
  photo,
}: {
  paused?: boolean;
  /** entrance starts on the reading-start side */
  rtl?: boolean;
  /** the hero <img>, to place the guide's silhouette exactly over her */
  photo?: RefObject<HTMLImageElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const rtlRef = useRef(rtl);
  rtlRef.current = rtl;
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
    let W = 0, H = 0, dpr = 1, portrait = false;

    // ---- the guide's silhouette (cut out of the ribbon)
    const masks: Record<string, HTMLImageElement> = {};
    const maskFor = (src: string) => {
      const key = src.includes('hero-mobile') ? 'mobile' : 'full';
      if (!masks[key]) {
        const m = new Image();
        m.decoding = 'async';
        m.src = key === 'mobile' ? '/assets/hero/guide-mask-mobile.png' : '/assets/hero/guide-mask.png';
        masks[key] = m;
      }
      return masks[key]!;
    };
    let cut: { img: HTMLImageElement; x: number; y: number; w: number; h: number } | null = null;

    const measure = () => {
      const r = host.getBoundingClientRect();
      W = r.width;
      H = r.height;
      portrait = H > W;
      dpr = Math.min(window.devicePixelRatio || 1, coarse.matches ? 1.5 : 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      const img = photo?.current;
      const rect = img && img.complete ? coverRect(img, r.left, r.top) : null;
      cut = img && rect ? { img: maskFor(img.currentSrc || img.src), ...rect } : null;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    const img = photo?.current;
    img?.addEventListener('load', measure);

    // ---- pointer (smoothed position, speed-driven energy with damping)
    const ptr = { x: -9999, y: -9999, tx: -9999, ty: -9999, energy: 0, presence: 0, inside: false, lastMove: 0 };
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const now = performance.now();
      if (ptr.inside) {
        const dt = Math.max(8, now - ptr.lastMove);
        ptr.energy = Math.min(1, ptr.energy + (Math.hypot(x - ptr.tx, y - ptr.ty) / dt) * 0.25);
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
    const top: number[] = [], bot: number[] = [];

    const frame = (now: number) => {
      raf = 0;
      if (pausedRef.current || document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const slow = reduced.matches;
      time += dt * (slow ? 0.3 : 1);
      const reveal = slow ? 1 : ease((now - start - 250) / ENTRANCE_MS);

      if (coarse.matches && !slow && now - ptr.lastMove > 1500) {
        // touch screens: a slow virtual hand drifting along the ribbon
        ptr.tx = W * (0.5 + 0.42 * Math.sin(time * 0.17));
        ptr.ty = H * (portrait ? 0.74 : 0.78);
        ptr.energy = Math.max(ptr.energy, 0.18);
        ptr.inside = true;
      }
      ptr.x += (ptr.tx - ptr.x) * (1 - Math.pow(0.002, dt));
      ptr.y += (ptr.ty - ptr.y) * (1 - Math.pow(0.002, dt));
      ptr.energy *= Math.pow(0.25, dt);
      ptr.presence += ((ptr.inside && !slow ? 0.25 : 0) - ptr.presence) * (1 - Math.pow(0.03, dt));
      const excite = slow ? 0 : ptr.presence + ptr.energy;

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (reveal <= 0) {
        raf = requestAnimationFrame(frame);
        return;
      }

      // ---- geometry (all inside the lower third)
      const S = Math.min(H, W * 0.62); // size scale: tall phones are measured by their width
      // one arch from edge to edge: lowest at the edges, highest a little past the middle
      const yEdge = H * (portrait ? 0.772 : 0.815);
      const arch = H * (portrait ? 0.04 : 0.058);
      const tilt = H * (portrait ? 0.012 : 0.02);
      const halfT = S * (portrait ? 0.1 : 0.06); // half thickness of the band
      const R = Math.max(160, W * 0.16); // pointer influence radius
      const step = Math.max(5, W / 180);
      const n = Math.ceil((W * 1.06) / step) + 1;
      const xs: number[] = [], yc: number[] = [], tw: number[] = [], th: number[] = [], glow: number[] = [];
      for (let k = 0; k < n; k++) {
        const x = -0.03 * W + k * step;
        const u = x / W;
        const uc = Math.min(1, Math.max(0, u));
        let y =
          yEdge - arch * Math.sin(Math.PI * uc) - tilt * uc +
          S * 0.017 * Math.sin(Math.PI * 2 * 0.55 * u - time * 0.32 + 0.6) + // slow breathing sway
          S * 0.008 * Math.sin(Math.PI * 2 * 1.3 * u - time * 0.21 + 2.0);
        const dx = x - ptr.x, dy = y - ptr.y;
        const near = Math.exp(-(dx * dx + dy * dy) / (2 * R * R)) * excite;
        y += near * S * 0.03 * Math.sin(dx / (R * 0.45) - time * 2.2);
        xs.push(x);
        yc.push(y);
        // the twist: −1…1; where it crosses 0 the band is seen edge-on and the filaments pinch
        tw.push(Math.cos(Math.PI * 2 * 0.46 * u - time * 0.24 + 0.4));
        th.push(halfT * (0.78 + 0.22 * Math.sin(Math.PI * 2 * 0.8 * u + time * 0.18)) * (1 + near * 0.3));
        glow.push(Math.min(1, near));
      }

      // entrance: everything beyond the reveal front is clipped, with a soft front edge
      g.save();
      const front = reveal * W * 1.06;
      g.beginPath();
      if (rtlRef.current) g.rect(W - front, 0, front, H);
      else g.rect(-0.03 * W, 0, front, H);
      g.clip();
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      g.lineJoin = 'round';

      // 1) the body of the silk: a faint fill between the two edges, brighter where the band faces us
      top.length = bot.length = 0;
      for (let k = 0; k < n; k++) {
        top.push(yc[k]! - th[k]! * tw[k]!);
        bot.push(yc[k]! + th[k]! * tw[k]!);
      }
      const body = g.createLinearGradient(0, 0, W, 0);
      for (let s = 0; s <= 8; s++) {
        const k = Math.min(n - 1, Math.round((s / 8) * (n - 1)));
        const face = Math.abs(tw[k]!); // facing the viewer → more light
        const c = mix(BRONZE, CHAMPAGNE, face);
        body.addColorStop(s / 8, rgba(c, (0.08 + 0.17 * face + 0.08 * glow[k]!) * (s === 0 || s === 8 ? 0.4 : 1)));
      }
      const band = (spread: number) => {
        g.beginPath();
        g.moveTo(xs[0]!, yc[0]! - (yc[0]! - top[0]!) * spread);
        for (let k = 1; k < n; k++) g.lineTo(xs[k]!, yc[k]! - (yc[k]! - top[k]!) * spread);
        for (let k = n - 1; k >= 0; k--) g.lineTo(xs[k]!, yc[k]! + (bot[k]! - yc[k]!) * spread);
        g.closePath();
      };
      // a faint halo first, then the silk itself
      g.globalAlpha = 0.35;
      band(1.5);
      g.fillStyle = body;
      g.fill();
      g.globalAlpha = 1;
      band(1);
      g.fill();

      // 2) the woven filaments across the band (edges bronze, centre cream)
      for (let j = 0; j < FILAMENTS; j++) {
        const s = (j / (FILAMENTS - 1)) * 2 - 1;
        const centre = 1 - Math.abs(s);
        g.beginPath();
        for (let k = 0; k < n; k++) {
          const y = yc[k]! + th[k]! * tw[k]! * s;
          if (k) g.lineTo(xs[k]!, y);
          else g.moveTo(xs[k]!, y);
        }
        g.strokeStyle = rgba(mix(BRONZE, CREAM, centre), 0.05 + 0.09 * centre);
        g.lineWidth = 0.7;
        g.stroke();
      }

      // 3) three fine threads wrapping around the band, drifting apart and back together
      const peak = Math.max(...glow);
      for (const T of THREADS) {
        const path = new Path2D();
        for (let k = 0; k < n; k++) {
          const u = xs[k]! / W;
          const y = yc[k]! + th[k]! * 1.05 * Math.sin(Math.PI * 2 * T.f * u - time * T.s + T.p);
          if (k) path.lineTo(xs[k]!, y);
          else path.moveTo(xs[k]!, y);
        }
        const line = g.createLinearGradient(0, 0, W, 0);
        line.addColorStop(0, rgba(CREAM, 0));
        line.addColorStop(0.07, rgba(CREAM, T.a * (0.85 + 0.15 * peak)));
        line.addColorStop(0.93, rgba(CHAMPAGNE, T.a * (0.85 + 0.15 * peak)));
        line.addColorStop(1, rgba(CHAMPAGNE, 0));
        g.strokeStyle = line;
        g.globalAlpha = 0.16 + 0.18 * peak; // soft glow under the thread
        g.lineWidth = T.w * 6;
        g.stroke(path);
        g.globalAlpha = 1;
        g.lineWidth = T.w;
        g.stroke(path);
      }

      // soft leading edge of the entrance
      if (reveal < 1) {
        g.globalCompositeOperation = 'destination-out';
        const x0 = rtlRef.current ? W - front : -0.03 * W + front;
        const fade = g.createLinearGradient(x0, 0, x0 + (rtlRef.current ? 1 : -1) * W * 0.12, 0);
        fade.addColorStop(0, 'rgba(0,0,0,1)');
        fade.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = fade;
        g.fillRect(0, 0, W, H);
      }
      g.restore();

      // the ribbon passes behind the guide: cut her silhouette out
      if (cut && cut.img.complete && cut.img.naturalWidth) {
        g.globalCompositeOperation = 'destination-out';
        g.drawImage(cut.img, cut.x, cut.y, cut.w, cut.h);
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
      img?.removeEventListener('load', measure);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [photo]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
