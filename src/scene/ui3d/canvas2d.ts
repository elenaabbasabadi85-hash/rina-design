import { ROOM } from '../../experience/uiStore';

/** 2D canvas drawing helpers for the glass panels (CanvasTexture). Pixel units. */

export type G = CanvasRenderingContext2D;

/**
 * Shared look of every panel, card and button in the space (Elena, Aban 1405): peach-gold liquid glass.
 * Light cream translucent bodies with a bright white edge and a soft warm shadow, very round corners;
 * primary buttons in an orange → peach → light-gold gradient with white text; numbers, labels and thin
 * lines in warm gold-bronze; dark ink for text. One set of tokens so cards and buttons always match.
 * (The homepage keeps its own dark tokens in src/theme/themes.ts and src/index.css.)
 */
export const UI = {
  /** main text on glass */
  ink: '#2A241E',
  inkSoft: 'rgba(42,36,30,0.8)',
  inkMuted: 'rgba(42,36,30,0.62)',
  inkDim: 'rgba(42,36,30,0.34)',
  /** light text: only over photos, dark tags and the gradient */
  ivory: '#FFF9F0',
  cream: '#FFF8EE',
  orange: '#FF7E33',
  peach: '#FFB676',
  gold: '#F3D29A',
  /** numbers, small labels, thin lines, dots */
  bronze: '#D9A55F',
  /** the same bronze, deeper: running-text labels that must stay readable on cream glass */
  bronzeDeep: '#A46F28',
  /** orange for emphasised text and figures on cream glass */
  accentText: '#DC6A1E',
  hair: 'rgba(217,165,95,0.5)',
  edge: 'rgba(255,255,255,0.95)',
  /** radius of panels and cards, in texture pixels */
  radius: 48,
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

/** Centered single-line text. `color` may be a gradient. */
export function text(g: G, s: string, x: number, y: number, size: number, color: string | CanvasGradient, bold: Weight = false) {
  font(g, size, bold);
  g.fillStyle = color;
  g.textAlign = 'center';
  g.direction = textDirection;
  g.fillText(s, x, y);
}

/** Centered text that shrinks until it fits maxW. */
export function fitText(g: G, s: string, x: number, y: number, size: number, color: string | CanvasGradient, bold: Weight, maxW: number) {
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

/** The classic round room is dark: its glass is a little more opaque so the dark ink stays readable. */
const DENSE = ROOM === 'classic';

/** Runs `draw` with the soft warm shadow that keeps white text readable on the peach-gold gradient. */
export function onGradient(g: G, draw: () => void) {
  g.save();
  g.shadowColor = 'rgba(150,64,6,0.55)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 1.5;
  draw();
  g.restore();
}

/**
 * Orange → peach → light gold, from the reading-start side. The orange and peach take most of the
 * width so white labels sit on the stronger colours; the light gold is only the far end.
 */
export function peachGradient(g: G, x: number, y: number, w: number, h: number) {
  const rtl = textDirection === 'rtl';
  const gr = g.createLinearGradient(rtl ? x + w : x, y, rtl ? x : x + w, y + h * 0.6);
  gr.addColorStop(0, UI.orange);
  gr.addColorStop(0.5, '#FF9A52');
  gr.addColorStop(0.82, UI.peach);
  gr.addColorStop(1, UI.gold);
  return gr;
}

/** A horizontal gradient for text (orange → gold-bronze), centred on cx. */
export function warmTextGradient(g: G, cx: number, width: number) {
  const rtl = textDirection === 'rtl';
  const x0 = cx - width / 2;
  const gr = g.createLinearGradient(rtl ? x0 + width : x0, 0, rtl ? x0 : x0 + width, 0);
  gr.addColorStop(0, '#F26F1F');
  gr.addColorStop(1, '#C98A34');
  return gr;
}

/** Thin gold line that fades out at both ends. */
export function goldLine(g: G, x0: number, x1: number, y: number, width = 2) {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, 'rgba(217,165,95,0)');
  gr.addColorStop(0.2, UI.bronze);
  gr.addColorStop(0.8, UI.bronze);
  gr.addColorStop(1, 'rgba(217,165,95,0)');
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.lineWidth = width;
  g.strokeStyle = gr;
  g.stroke();
}

/** Latin capitals with wide tracking (the small «RINA DESIGN» label), centred on cx. Always left to right. */
export function trackedLabel(g: G, s: string, cx: number, y: number, size: number, color: string, tracking = 0.34) {
  g.save();
  g.font = `600 ${Math.round(size)}px ${FONT_EN}`;
  g.direction = 'ltr';
  g.textAlign = 'left';
  g.fillStyle = color;
  const gap = size * tracking;
  const chars = [...s];
  const widths = chars.map((ch) => g.measureText(ch).width);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
  chars.forEach((ch, i) => {
    g.fillText(ch, x, y);
    x += widths[i]! + gap;
  });
  g.restore();
}

/** The glossy top half of a liquid-glass shape (call with the shape's path already built). */
function gloss(g: G, y: number, h: number, strength: number) {
  const sheen = g.createLinearGradient(0, y, 0, y + h * 0.55);
  sheen.addColorStop(0, `rgba(255,255,255,${strength})`);
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fill();
}

/**
 * Pill button. Filled = primary (orange → peach → gold gradient, white text with a slight shadow),
 * outline = secondary (light cream glass with a peach shadow, dark ink).
 */
export function pill(g: G, label: string, cx: number, cy: number, w: number, filled: boolean, h = 62, size = 30) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  g.save();
  roundRect(g, x, y, w, h, h / 2);
  g.shadowColor = filled ? 'rgba(255,126,51,0.42)' : 'rgba(214,138,72,0.34)';
  g.shadowBlur = 14;
  g.shadowOffsetY = 5;
  if (filled) g.fillStyle = peachGradient(g, x, y, w, h);
  else {
    const body = g.createLinearGradient(0, y, 0, y + h);
    body.addColorStop(0, `rgba(255,252,247,${DENSE ? 0.94 : 0.86})`);
    body.addColorStop(1, `rgba(255,241,224,${DENSE ? 0.9 : 0.78})`);
    g.fillStyle = body;
  }
  g.fill();
  g.restore();
  roundRect(g, x, y, w, h, h / 2);
  gloss(g, y, h, filled ? 0.34 : 0.5);
  roundRect(g, x + 1, y + 1, w - 2, h - 2, h / 2);
  g.lineWidth = 2;
  g.strokeStyle = filled ? 'rgba(255,255,255,0.78)' : UI.edge;
  g.stroke();
  if (filled) onGradient(g, () => fitText(g, label, cx, cy + size * 0.35, size, '#FFFFFF', 700, w - 36));
  else fitText(g, label, cx, cy + size * 0.35, size, UI.ink, 500, w - 36);
}

/** Small round "selected" mark: a peach-gold disc with a white tick, or an empty bronze ring. */
export function checkMark(g: G, cx: number, cy: number, r: number, on: boolean) {
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  if (on) {
    g.fillStyle = peachGradient(g, cx - r, cy - r, 2 * r, 2 * r);
    g.fill();
    g.lineWidth = Math.max(1.5, r * 0.14);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.stroke();
    g.beginPath();
    g.moveTo(cx - r * 0.42, cy + r * 0.02);
    g.lineTo(cx - r * 0.1, cy + r * 0.34);
    g.lineTo(cx + r * 0.46, cy - r * 0.3);
    g.lineWidth = Math.max(2, r * 0.2);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#FFFFFF';
    g.stroke();
  } else {
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = UI.bronze;
    g.stroke();
  }
}

/**
 * The liquid-glass body shared by panels and cards: light cream, translucent (GlassPanel's shader puts
 * the blurred room behind it), soft warm shadow, glossy top, bright white edge.
 * `lit` = selected: a warmer peach body with an orange-gold edge.
 */
function glassBody(g: G, x: number, y: number, w: number, h: number, r: number, hot: boolean, lit: boolean, shadow = 22) {
  g.save();
  roundRect(g, x, y, w, h, r);
  g.shadowColor = lit ? 'rgba(255,126,51,0.4)' : hot ? 'rgba(232,140,66,0.4)' : 'rgba(214,138,72,0.3)';
  g.shadowBlur = shadow;
  g.shadowOffsetY = shadow * 0.28;
  const body = g.createLinearGradient(0, y, 0, y + h);
  const d = DENSE ? 0.14 : 0;
  if (lit) {
    body.addColorStop(0, 'rgba(255,240,222,0.95)');
    body.addColorStop(1, 'rgba(255,221,186,0.93)');
  } else {
    body.addColorStop(0, `rgba(255,252,246,${(hot ? 0.86 : 0.76) + d})`);
    body.addColorStop(1, `rgba(255,243,228,${(hot ? 0.78 : 0.64) + d})`);
  }
  g.fillStyle = body;
  g.fill();
  g.restore();
  // a breath of peach from the bottom corner on the reading-end side
  const cx = textDirection === 'rtl' ? x : x + w;
  const cy = y + h;
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
  const k = lit ? 1.6 : hot ? 1.3 : 1;
  glow.addColorStop(0, `rgba(255,182,118,${(0.2 * k).toFixed(3)})`);
  glow.addColorStop(0.5, `rgba(243,210,154,${(0.08 * k).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(243,210,154,0)');
  roundRect(g, x, y, w, h, r);
  g.fillStyle = glow;
  g.fill();
  gloss(g, y, h, 0.42);
  // bright edge: white for glass, orange → gold when selected
  roundRect(g, x + 1.5, y + 1.5, w - 3, h - 3, Math.max(0, r - 1.5));
  if (lit) {
    g.lineWidth = 4;
    g.strokeStyle = peachGradient(g, x, y, w, h);
  } else {
    g.lineWidth = hot ? 3.5 : 3;
    g.strokeStyle = UI.edge;
  }
  g.stroke();
  if (!lit) {
    // hairline inside the white edge: the thickness of the glass
    roundRect(g, x + 5, y + 5, w - 10, h - 10, Math.max(0, r - 5));
    g.lineWidth = 1;
    g.strokeStyle = hot ? 'rgba(232,140,66,0.4)' : 'rgba(217,165,95,0.22)';
    g.stroke();
  }
}

/** Glass panel background (the shared look of every panel). `sel` = a selected picture/palette card. */
export function glass(g: G, W: number, H: number, hot: boolean, sel: boolean, pad = 22, radius = UI.radius) {
  g.clearRect(0, 0, W, H);
  glassBody(g, pad, pad, W - 2 * pad, H - 2 * pad, Math.min(radius, (H - 2 * pad) * 0.42), hot, sel, pad);
}

/**
 * A choice card (questionnaire options and similar): reference number "(01)" and a hairline at the
 * top, the label at the bottom, both on the reading-start side. Selected = peach glass, orange-gold edge.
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
  const r = Math.min(UI.radius, h * 0.24);
  glassBody(g, x, y, w, h, r, o.hot, o.sel, pad);
  const rtl = textDirection === 'rtl';
  const inset = Math.max(22, w * 0.11);
  const xs = rtl ? x + w - inset : x + inset;
  const xe = rtl ? x + inset : x + w - inset;
  const numY = y + Math.min(46, h * 0.24);
  textStart(g, o.num, xs, numY, 22, o.sel ? UI.accentText : UI.bronze, 500);
  if (o.check) checkMark(g, xe + (rtl ? 12 : -12), numY - 7, 12, o.sel);
  const lineY = numY + 16;
  g.beginPath();
  g.moveTo(xs, lineY);
  g.lineTo(xe, lineY);
  g.lineWidth = 1.5;
  g.strokeStyle = o.sel ? 'rgba(232,140,66,0.55)' : UI.hair;
  g.stroke();
  // one label size for every card of a set (it only shrinks for a single word that cannot fit)
  paragraphStart(g, o.label, xs, y + h - Math.max(22, h * 0.12), 27, UI.ink, o.sel ? 700 : 500, w - 2 * inset, 3);
}

/** Round minus/plus button. */
export function roundButton(g: G, cx: number, cy: number, r: number, label: string, enabled: boolean, hot: boolean) {
  const on = hot && enabled;
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  if (enabled) {
    g.shadowColor = on ? 'rgba(255,126,51,0.4)' : 'rgba(214,138,72,0.28)';
    g.shadowBlur = 10;
    g.shadowOffsetY = 3;
  }
  g.fillStyle = on ? peachGradient(g, cx - r, cy - r, 2 * r, 2 * r) : enabled ? 'rgba(255,255,255,0.86)' : 'rgba(255,255,255,0.35)';
  g.fill();
  g.restore();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.lineWidth = 2;
  g.strokeStyle = on ? 'rgba(255,255,255,0.85)' : enabled ? UI.bronze : 'rgba(217,165,95,0.3)';
  g.stroke();
  if (on) onGradient(g, () => text(g, label, cx, cy + r * 0.38, r * 1.1, '#FFFFFF', 700));
  else text(g, label, cx, cy + r * 0.38, r * 1.1, enabled ? UI.ink : UI.inkDim, 500);
}
