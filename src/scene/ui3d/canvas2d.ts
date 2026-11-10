import { themes } from '../../theme/themes';
import { ROOM } from '../../experience/uiStore';

/** 2D canvas drawing helpers for the glass panels (CanvasTexture). Pixel units. */

export type G = CanvasRenderingContext2D;

const t = themes.warm;
export const C = {
  accent: t.accent,
  accentSoft: t.accentSoft,
  ivory: t.ivory,
  muted: '#D8CFC2',
  dim: 'rgba(255,255,255,0.45)',
  ink: '#1B1B1B',
  panel: t.panel,
  panelSel: 'rgba(70,54,36,0.78)',
  border: 'rgba(200,164,106,0.8)',
  white: '#FFFFFF',
};

export const FONT_FA = 'Vazirmatn, Tahoma, sans-serif';
export const FONT_EN = 'Manrope, Vazirmatn, system-ui, sans-serif';

let fontFamily = FONT_FA;
let textDirection: CanvasDirection = 'rtl';
/** Called when the language changes; panels repaint afterwards. */
export function setCanvasLanguage(lang: 'fa' | 'en') {
  fontFamily = lang === 'fa' ? FONT_FA : FONT_EN;
  textDirection = lang === 'fa' ? 'rtl' : 'ltr';
}
export const canvasDirection = () => textDirection;

export function font(g: G, size: number, bold = false) {
  g.font = `${bold ? 700 : 400} ${Math.round(size)}px ${fontFamily}`;
}

export function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

/** Centered single-line text. */
export function text(g: G, s: string, x: number, y: number, size: number, color: string, bold = false) {
  font(g, size, bold);
  g.fillStyle = color;
  g.textAlign = 'center';
  g.direction = textDirection;
  g.fillText(s, x, y);
}

/** Centered text that shrinks until it fits maxW. */
export function fitText(g: G, s: string, x: number, y: number, size: number, color: string, bold: boolean, maxW: number) {
  let k = size;
  font(g, k, bold);
  while (g.measureText(s).width > maxW && k > 14) {
    k -= 2;
    font(g, k, bold);
  }
  g.fillStyle = color;
  g.textAlign = 'center';
  g.direction = textDirection;
  g.fillText(s, x, y);
}

/** Splits text into lines no wider than maxW (word wrap). */
export function wrapLines(g: G, s: string, maxW: number): string[] {
  const words = s.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width <= maxW || !line) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Centered paragraph around yMid, shrinking the font until it fits in maxLines. */
export function paragraph(
  g: G,
  s: string,
  x: number,
  yMid: number,
  size: number,
  color: string,
  bold: boolean,
  maxW: number,
  maxLines = 2,
) {
  let k = size;
  font(g, k, bold);
  let lines = wrapLines(g, s, maxW);
  while ((lines.length > maxLines || lines.some((l) => g.measureText(l).width > maxW)) && k > 14) {
    k -= 2;
    font(g, k, bold);
    lines = wrapLines(g, s, maxW);
  }
  const lh = k * 1.35;
  const y0 = yMid - ((lines.length - 1) * lh) / 2 + k * 0.35;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.direction = textDirection;
  lines.forEach((l, i) => g.fillText(l, x, y0 + i * lh));
}

/** Right-aligned (RTL) or left-aligned (LTR) text starting at the reading edge. */
export function textStart(g: G, s: string, xStart: number, y: number, size: number, color: string, bold = false, maxW?: number) {
  let k = size;
  font(g, k, bold);
  while (maxW && g.measureText(s).width > maxW && k > 14) {
    k -= 2;
    font(g, k, bold);
  }
  g.fillStyle = color;
  g.direction = textDirection;
  g.textAlign = textDirection === 'rtl' ? 'right' : 'left';
  g.fillText(s, xStart, y);
}

/** Pill button. Filled = primary (brass), outline = secondary. */
/** Outline buttons get a dark glass backing in the bright atrium; the classic room stays as it was. */
const OUTLINE_BACKING = ROOM === 'atrium';

export function pill(g: G, label: string, cx: number, cy: number, w: number, filled: boolean, h = 62, size = 30) {
  roundRect(g, cx - w / 2, cy - h / 2, w, h, h / 2);
  if (filled) {
    g.fillStyle = C.accent;
    g.fill();
    fitText(g, label, cx, cy + size * 0.35, size, C.ink, true, w - 24);
  } else {
    if (OUTLINE_BACKING) {
      // atrium: the bright white space needs a dark glass behind secondary buttons (same tone as panels)
      g.fillStyle = C.panel;
      g.fill();
    }
    g.lineWidth = 3;
    g.strokeStyle = C.accent;
    g.stroke();
    fitText(g, label, cx, cy + size * 0.35, size, C.white, false, w - 24);
  }
}

/** Glass card background with brass edge (the shared look of every panel). */
export function glass(g: G, W: number, H: number, hot: boolean, sel: boolean, pad = 22, radius = 30) {
  g.clearRect(0, 0, W, H);
  g.save();
  roundRect(g, pad, pad, W - 2 * pad, H - 2 * pad, radius);
  g.shadowColor = C.accent;
  g.shadowBlur = hot || sel ? 34 : 14;
  g.fillStyle = sel ? C.panelSel : C.panel;
  g.fill();
  g.restore();
  const gr = g.createLinearGradient(0, pad, 0, H * 0.55);
  gr.addColorStop(0, 'rgba(255,255,255,0.14)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  roundRect(g, pad, pad, W - 2 * pad, H - 2 * pad, radius);
  g.fillStyle = gr;
  g.fill();
  g.lineWidth = hot || sel ? 6 : 3;
  g.strokeStyle = hot || sel ? C.accent : C.border;
  g.stroke();
}

/** Round minus/plus button. */
export function roundButton(g: G, cx: number, cy: number, r: number, label: string, enabled: boolean, hot: boolean) {
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = hot && enabled ? C.accent : 'rgba(255,255,255,0.08)';
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = enabled ? C.accent : 'rgba(255,255,255,0.2)';
  g.stroke();
  text(g, label, cx, cy + r * 0.38, r * 1.1, hot && enabled ? C.ink : enabled ? C.white : 'rgba(255,255,255,0.3)', true);
}

/** Row of colour swatches (circles) centred on cx. */
export function swatches(g: G, colors: readonly string[], cx: number, cy: number, r: number, gap: number) {
  colors.forEach((c, i) => {
    g.beginPath();
    g.arc(cx + (i - (colors.length - 1) / 2) * (2 * r + gap), cy, r, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.stroke();
  });
}
