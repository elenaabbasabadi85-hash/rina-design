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

/**
 * Shared look of every panel, card and button in the space (Elena, 24 Aban 1405): warm charcoal glass
 * with a bronze→cream glow from one corner, hairline borders, soft shadows, generous radii, cream
 * primary buttons with dark ink. One set of tokens so cards and buttons always match.
 */
export const UI = {
  ink: '#21180F',
  inkMuted: 'rgba(33,24,15,0.56)',
  ivory: '#F7F0E4',
  ivoryMuted: 'rgba(247,240,228,0.66)',
  cream: '#F7EFE2',
  champagne: '#E4C793',
  bronze: '#B48A5C',
  hair: 'rgba(255,240,222,0.26)',
  hairHot: 'rgba(246,226,192,0.72)',
  /** radius of panels and cards, in texture pixels */
  radius: 40,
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

/** Weight: `true` = 700, `false` = 400, or a number (500 = medium). */
export type Weight = boolean | number;
export function font(g: G, size: number, bold: Weight = false) {
  const w = typeof bold === 'number' ? bold : bold ? 700 : 400;
  g.font = `${w} ${Math.round(size)}px ${fontFamily}`;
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
export function text(g: G, s: string, x: number, y: number, size: number, color: string, bold: Weight = false) {
  font(g, size, bold);
  g.fillStyle = color;
  g.textAlign = 'center';
  g.direction = textDirection;
  g.fillText(s, x, y);
}

/** Centered text that shrinks until it fits maxW. */
export function fitText(g: G, s: string, x: number, y: number, size: number, color: string, bold: Weight, maxW: number) {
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
  bold: Weight,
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

/** Start-aligned paragraph (right in RTL), anchored on its LAST baseline; shrinks to fit maxLines. */
export function paragraphStart(
  g: G,
  s: string,
  xStart: number,
  yLast: number,
  size: number,
  color: string,
  weight: Weight,
  maxW: number,
  maxLines = 3,
) {
  let k = size;
  font(g, k, weight);
  let lines = wrapLines(g, s, maxW);
  while ((lines.length > maxLines || lines.some((l) => g.measureText(l).width > maxW)) && k > 14) {
    k -= 2;
    font(g, k, weight);
    lines = wrapLines(g, s, maxW);
  }
  const lh = k * 1.28;
  g.fillStyle = color;
  g.direction = textDirection;
  g.textAlign = textDirection === 'rtl' ? 'right' : 'left';
  lines.forEach((l, i) => g.fillText(l, xStart, yLast - (lines.length - 1 - i) * lh));
}

/** Right-aligned (RTL) or left-aligned (LTR) text starting at the reading edge. */
export function textStart(g: G, s: string, xStart: number, y: number, size: number, color: string, bold: Weight = false, maxW?: number) {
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

/** Outline buttons get a dark glass backing in the bright atrium; the classic room stays as it was. */
const OUTLINE_BACKING = ROOM === 'atrium';

/** Cream→champagne fill of primary buttons and selected cards (diagonal, light from the top-start). */
function creamFill(g: G, x: number, y: number, w: number, h: number) {
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, '#F9F2E6');
  gr.addColorStop(0.55, '#EEDDBF');
  gr.addColorStop(1, '#DDBE8A');
  return gr;
}

/** Pill button. Filled = primary (cream, dark ink), outline = secondary (dark glass, hairline). */
export function pill(g: G, label: string, cx: number, cy: number, w: number, filled: boolean, h = 62, size = 30) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  roundRect(g, x, y, w, h, h / 2);
  if (filled) {
    g.save();
    g.shadowColor = 'rgba(214,176,118,0.45)';
    g.shadowBlur = 22;
    g.shadowOffsetY = 5;
    g.fillStyle = creamFill(g, x, y, w, h);
    g.fill();
    g.restore();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.stroke();
    fitText(g, label, cx, cy + size * 0.35, size, UI.ink, 500, w - 32);
  } else {
    if (OUTLINE_BACKING) {
      // atrium: the bright white space needs a dark glass behind secondary buttons (same tone as panels)
      g.fillStyle = 'rgba(28,23,19,0.74)';
      g.fill();
    }
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255,240,222,0.5)';
    g.stroke();
    fitText(g, label, cx, cy + size * 0.35, size, UI.ivory, 500, w - 32);
  }
}

/** Small round "selected" mark: a disc with a tick, or an empty ring when not selected. */
export function checkMark(g: G, cx: number, cy: number, r: number, on: boolean, onCream = false) {
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  if (on) {
    g.fillStyle = onCream ? UI.ink : UI.cream;
    g.fill();
    g.beginPath();
    g.moveTo(cx - r * 0.42, cy + r * 0.02);
    g.lineTo(cx - r * 0.1, cy + r * 0.34);
    g.lineTo(cx + r * 0.46, cy - r * 0.3);
    g.lineWidth = Math.max(2, r * 0.2);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = onCream ? UI.cream : UI.ink;
    g.stroke();
  } else {
    g.lineWidth = 2;
    g.strokeStyle = onCream ? 'rgba(33,24,15,0.35)' : UI.hair;
    g.stroke();
  }
}

/** The dark glass body shared by panels and unselected cards. */
function glassBody(g: G, x: number, y: number, w: number, h: number, r: number, hot: boolean, lit: boolean) {
  g.save();
  roundRect(g, x, y, w, h, r);
  g.shadowColor = 'rgba(12,8,5,0.45)';
  g.shadowBlur = hot || lit ? 36 : 26;
  g.shadowOffsetY = 8;
  const base = g.createLinearGradient(x, y, x + w, y + h);
  base.addColorStop(0, 'rgba(29,24,20,0.82)');
  base.addColorStop(1, 'rgba(46,37,29,0.78)');
  g.fillStyle = base;
  g.fill();
  g.restore();
  // bronze → cream light from the bottom corner on the reading-end side
  const cx = textDirection === 'rtl' ? x : x + w;
  const cy = y + h;
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.8);
  const k = hot || lit ? 1.35 : 1;
  glow.addColorStop(0, `rgba(238,216,178,${(0.22 * k).toFixed(3)})`);
  glow.addColorStop(0.4, `rgba(176,132,88,${(0.12 * k).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(176,132,88,0)');
  roundRect(g, x, y, w, h, r);
  g.fillStyle = glow;
  g.fill();
  // faint sheen at the top
  const sheen = g.createLinearGradient(0, y, 0, y + h * 0.5);
  sheen.addColorStop(0, 'rgba(255,255,255,0.07)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fill();
}

/** Glass panel background (the shared look of every panel). `sel` = a selected picture/palette card. */
export function glass(g: G, W: number, H: number, hot: boolean, sel: boolean, pad = 22, radius = UI.radius) {
  g.clearRect(0, 0, W, H);
  const x = pad;
  const y = pad;
  const w = W - 2 * pad;
  const h = H - 2 * pad;
  glassBody(g, x, y, w, h, radius, hot, sel);
  roundRect(g, x, y, w, h, radius);
  g.lineWidth = sel ? 4 : hot ? 2.5 : 2;
  g.strokeStyle = sel ? UI.champagne : hot ? UI.hairHot : UI.hair;
  g.stroke();
}

/**
 * A choice card (questionnaire options and similar): reference number "(01)" and a hairline at the
 * top, the label at the bottom, both on the reading-start side. Selected = cream card with dark ink.
 */
export function choiceCard(
  g: G,
  W: number,
  H: number,
  o: { num: string; label: string; hot: boolean; sel: boolean; check?: boolean },
) {
  g.clearRect(0, 0, W, H);
  const pad = 16;
  const x = pad;
  const y = pad;
  const w = W - 2 * pad;
  const h = H - 2 * pad;
  const r = Math.min(UI.radius, h * 0.22);
  if (o.sel) {
    g.save();
    roundRect(g, x, y, w, h, r);
    g.shadowColor = 'rgba(214,176,118,0.5)';
    g.shadowBlur = 34;
    g.shadowOffsetY = 8;
    g.fillStyle = creamFill(g, x, y, w, h);
    g.fill();
    g.restore();
    roundRect(g, x, y, w, h, r);
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.stroke();
  } else {
    glassBody(g, x, y, w, h, r, o.hot, false);
    roundRect(g, x, y, w, h, r);
    g.lineWidth = o.hot ? 2.5 : 2;
    g.strokeStyle = o.hot ? UI.hairHot : UI.hair;
    g.stroke();
  }
  const rtl = textDirection === 'rtl';
  const inset = Math.max(22, w * 0.11);
  const xs = rtl ? x + w - inset : x + inset;
  const xe = rtl ? x + inset : x + w - inset;
  const numY = y + Math.min(46, h * 0.24);
  textStart(g, o.num, xs, numY, 22, o.sel ? UI.inkMuted : UI.ivoryMuted, 400);
  if (o.check) checkMark(g, xe + (rtl ? 12 : -12), numY - 7, 12, o.sel, o.sel);
  const lineY = numY + 16;
  g.beginPath();
  g.moveTo(xs, lineY);
  g.lineTo(xe, lineY);
  g.lineWidth = 1.5;
  g.strokeStyle = o.sel ? 'rgba(33,24,15,0.16)' : 'rgba(255,240,222,0.16)';
  g.stroke();
  // one label size for every card of a set (it only shrinks for a single word that cannot fit)
  paragraphStart(g, o.label, xs, y + h - Math.max(22, h * 0.12), 27, o.sel ? UI.ink : UI.ivory, 500, w - 2 * inset, 3);
}

/** Round minus/plus button. */
export function roundButton(g: G, cx: number, cy: number, r: number, label: string, enabled: boolean, hot: boolean) {
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = hot && enabled ? creamFill(g, cx - r, cy - r, 2 * r, 2 * r) : 'rgba(255,255,255,0.07)';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = enabled ? (hot ? 'rgba(255,255,255,0.6)' : 'rgba(255,240,222,0.5)') : 'rgba(255,255,255,0.18)';
  g.stroke();
  text(g, label, cx, cy + r * 0.38, r * 1.1, hot && enabled ? UI.ink : enabled ? UI.ivory : 'rgba(255,255,255,0.3)', 500);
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
