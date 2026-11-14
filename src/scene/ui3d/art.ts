import { roundRect, type G } from './canvas2d';
import { drawPhoto } from './photos';

/**
 * Procedural placeholder pictures for the image pairs and sample portfolio
 * (RINA-PLAN-v3 §2: internet photos are never published; real office photos
 * replace these later). Every picture is labelled «تصویر نمونه» by its card.
 * Deterministic (seeded) so repaints on hover never change the picture.
 */

type Art = (g: G, x: number, y: number, w: number, h: number) => void;

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const ACC = '#C8A46A';
const vgrad = (g: G, y: number, h: number, a: string, b: string) => {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  return gr;
};

export const ART: Record<string, Art> = {
  // ---- modern ↔ classic
  modern: (g, x, y, w, h) => {
    g.fillStyle = vgrad(g, y, h, '#ECEDEE', '#B9BFC5');
    g.fillRect(x, y, w, h);
    g.fillStyle = '#D5D7D9';
    g.fillRect(x, y + h * 0.72, w, h * 0.28);
    g.fillStyle = '#5E646B';
    roundRect(g, x + w * 0.22, y + h * 0.56, w * 0.56, h * 0.16, 10);
    g.fill();
    g.fillStyle = '#2F3338';
    g.fillRect(x + w * 0.62, y + h * 0.18, w * 0.2, h * 0.28);
  },
  classic: (g, x, y, w, h) => {
    g.fillStyle = vgrad(g, y, h, '#F4E9D8', '#C9A67C');
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#8A5A2E';
    g.lineWidth = 5;
    for (let k = 0; k < 3; k++) {
      const xx = x + w * 0.08 + k * w * 0.29;
      g.strokeRect(xx, y + h * 0.3, w * 0.24, h * 0.45);
      g.strokeRect(xx + 10, y + h * 0.3 + 10, w * 0.24 - 20, h * 0.45 - 20);
      g.beginPath();
      g.arc(xx + w * 0.12, y + h * 0.3, w * 0.12, Math.PI, 0);
      g.stroke();
    }
    g.fillStyle = '#B8893E';
    g.fillRect(x + w * 0.05, y + h * 0.12, w * 0.9, h * 0.04);
    g.fillRect(x + w * 0.1, y + h * 0.84, w * 0.8, h * 0.04);
  },
  // ---- warm ↔ cool
  warm: (g, x, y, w, h) => {
    g.fillStyle = '#E9D9C0';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#A9714A';
    g.fillRect(x, y + h * 0.7, w, h * 0.3);
    const rg = g.createRadialGradient(x + w * 0.7, y + h * 0.3, 6, x + w * 0.7, y + h * 0.3, w * 0.5);
    rg.addColorStop(0, 'rgba(255,200,120,0.85)');
    rg.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = rg;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#C9A27A';
    roundRect(g, x + w * 0.15, y + h * 0.52, w * 0.5, h * 0.2, 14);
    g.fill();
  },
  cool: (g, x, y, w, h) => {
    g.fillStyle = '#F2F4F6';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#AEB4BA';
    g.fillRect(x, y + h * 0.7, w, h * 0.3);
    const rg = g.createRadialGradient(x + w * 0.3, y + h * 0.3, 6, x + w * 0.3, y + h * 0.3, w * 0.5);
    rg.addColorStop(0, 'rgba(210,230,255,0.9)');
    rg.addColorStop(1, 'rgba(210,230,255,0)');
    g.fillStyle = rg;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#7D858D';
    roundRect(g, x + w * 0.35, y + h * 0.52, w * 0.5, h * 0.2, 14);
    g.fill();
  },
  // ---- minimal ↔ layered
  // A calm, almost empty room: limewash wall lit from a tall arched opening, pale oak floor,
  // one long low sofa, a round travertine table and a single branch — nothing else.
  minimal: (g, x, y, w, h) => {
    const X = (u: number) => x + w * u;
    const Y = (v: number) => y + h * v;
    const horizon = 0.7;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();

    // wall: warm white, brighter towards the opening
    const wall = g.createLinearGradient(x, 0, x + w, 0);
    wall.addColorStop(0, '#E6DACA');
    wall.addColorStop(0.5, '#E0D3C0');
    wall.addColorStop(1, '#D3C4AE');
    g.fillStyle = wall;
    g.fillRect(x, y, w, h * horizon);

    // tall arched opening with soft daylight
    const ax = X(0.39), aw = w * 0.22, atop = Y(0.24), abot = Y(horizon);
    const day = g.createLinearGradient(0, atop, 0, abot);
    day.addColorStop(0, '#FFFDF8');
    day.addColorStop(1, '#F6EFE2');
    g.fillStyle = day;
    g.beginPath();
    g.moveTo(ax, abot);
    g.lineTo(ax, atop + aw / 2);
    g.arc(ax + aw / 2, atop + aw / 2, aw / 2, Math.PI, 0);
    g.lineTo(ax + aw, abot);
    g.closePath();
    g.fill();
    // reveal: the wall thickness on the shaded side of the opening
    g.save();
    g.clip();
    g.fillStyle = 'rgba(150,128,98,0.35)';
    g.fillRect(ax + aw * 0.86, atop, aw * 0.14, abot - atop);
    g.restore();
    g.strokeStyle = 'rgba(120,100,74,0.45)';
    g.lineWidth = Math.max(1, w * 0.004);
    g.stroke();

    // floor: pale oak with boards converging to a vanishing point
    const floor = g.createLinearGradient(0, Y(horizon), 0, y + h);
    floor.addColorStop(0, '#CDB490');
    floor.addColorStop(1, '#B39771');
    g.fillStyle = floor;
    g.fillRect(x, Y(horizon), w, h * (1 - horizon));
    g.strokeStyle = 'rgba(120,96,66,0.16)';
    g.lineWidth = 1;
    const vpx = X(0.55);
    for (let k = -8; k <= 8; k++) {
      g.beginPath();
      g.moveTo(vpx + k * w * 0.05, Y(horizon));
      g.lineTo(vpx + k * w * 0.22, y + h);
      g.stroke();
    }
    // shadow gap between wall and floor
    g.fillStyle = 'rgba(70,58,44,0.28)';
    g.fillRect(x, Y(horizon) - 2, w, 3);

    // daylight pool on the floor from the opening
    g.fillStyle = 'rgba(255,248,232,0.38)';
    g.beginPath();
    g.moveTo(ax, abot);
    g.lineTo(ax + aw, abot);
    g.lineTo(ax + aw * 2.1, y + h);
    g.lineTo(ax + aw * 0.4, y + h);
    g.closePath();
    g.fill();

    // long low sofa (off-white), with a soft contact shadow
    const sx = X(0.27), sw = w * 0.46, sy = Y(0.58), sh = h * 0.14;
    const shadow = g.createRadialGradient(sx + sw / 2, sy + sh, 4, sx + sw / 2, sy + sh, sw * 0.6);
    shadow.addColorStop(0, 'rgba(60,48,36,0.28)');
    shadow.addColorStop(1, 'rgba(60,48,36,0)');
    g.fillStyle = shadow;
    g.fillRect(sx - sw * 0.2, sy + sh - h * 0.04, sw * 1.4, h * 0.1);
    g.fillStyle = '#B9A88F';
    roundRect(g, sx, sy, sw, sh, sh * 0.35);
    g.fill();
    g.fillStyle = '#CDBEA7';
    roundRect(g, sx + sw * 0.02, sy + sh * 0.42, sw * 0.96, sh * 0.42, sh * 0.2);
    g.fill();
    g.strokeStyle = 'rgba(140,124,100,0.25)';
    g.beginPath();
    g.moveTo(sx + sw / 2, sy + sh * 0.45);
    g.lineTo(sx + sw / 2, sy + sh * 0.84);
    g.stroke();

    // round travertine table
    const tx = X(0.5), ty = Y(0.84), tr = w * 0.09;
    g.fillStyle = 'rgba(60,48,36,0.18)';
    g.beginPath();
    g.ellipse(tx, ty + h * 0.035, tr * 1.05, tr * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#C9B9A0';
    g.fillRect(tx - tr, ty, tr * 2, h * 0.035);
    g.fillStyle = '#E4D8C4';
    g.beginPath();
    g.ellipse(tx, ty, tr, tr * 0.24, 0, 0, Math.PI * 2);
    g.fill();

    // a single branch in a slim vase
    const vx = X(0.86), vy = Y(0.6);
    g.fillStyle = '#B9A68A';
    roundRect(g, vx - w * 0.015, vy, w * 0.03, h * 0.1, 4);
    g.fill();
    g.strokeStyle = '#6F6450';
    g.lineWidth = Math.max(1, w * 0.003);
    g.beginPath();
    g.moveTo(vx, vy);
    g.quadraticCurveTo(vx - w * 0.02, vy - h * 0.15, vx + w * 0.03, vy - h * 0.3);
    g.stroke();
    g.fillStyle = '#8E9A74';
    for (const [du, dv] of [[-0.012, -0.12], [0.012, -0.18], [0.02, -0.25], [-0.005, -0.06]] as const) {
      g.beginPath();
      g.ellipse(vx + w * du, vy + h * dv, w * 0.012, h * 0.008, -0.6, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  },
  layered: (g, x, y, w, h) => {
    g.fillStyle = '#6E5A4A';
    g.fillRect(x, y, w, h);
    const cs = ['#C98B5E', '#E8C9A6', '#7FA0B8', '#D9B44A', '#A35C4A'];
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 5; c++) {
        g.fillStyle = cs[(r + c) % 5]!;
        g.fillRect(x + w * (0.06 + c * 0.18), y + h * (0.08 + r * 0.17), w * 0.14, h * 0.12);
      }
    g.fillStyle = '#3E2E24';
    g.fillRect(x, y + h * 0.62, w, h * 0.04);
    for (let k = 0; k < 9; k++) {
      g.fillStyle = cs[k % 5]!;
      g.fillRect(x + w * (0.05 + k * 0.1), y + h * 0.7, w * 0.07, h * 0.22);
    }
  },
  // ---- open ↔ refuge
  open: (g, x, y, w, h) => {
    g.fillStyle = vgrad(g, y, h, '#8EC2EC', '#E8F2FA');
    g.fillRect(x, y, w, h);
    g.fillStyle = '#6E8FA8';
    g.beginPath();
    g.moveTo(x, y + h * 0.7);
    g.lineTo(x + w * 0.3, y + h * 0.42);
    g.lineTo(x + w * 0.55, y + h * 0.62);
    g.lineTo(x + w * 0.78, y + h * 0.38);
    g.lineTo(x + w, y + h * 0.66);
    g.lineTo(x + w, y + h);
    g.lineTo(x, y + h);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.strokeRect(x + w * 0.06, y + h * 0.06, w * 0.88, h * 0.82);
    g.beginPath();
    g.moveTo(x + w * 0.5, y + h * 0.06);
    g.lineTo(x + w * 0.5, y + h * 0.88);
    g.stroke();
  },
  refuge: (g, x, y, w, h) => {
    g.fillStyle = '#2C2724';
    g.fillRect(x, y, w, h);
    const rg = g.createRadialGradient(x + w * 0.5, y + h * 0.55, 10, x + w * 0.5, y + h * 0.55, w * 0.45);
    rg.addColorStop(0, '#F2C48A');
    rg.addColorStop(1, 'rgba(242,196,138,0)');
    g.fillStyle = rg;
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#E8D5BC';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x + w * 0.22, y + h * 0.9);
    g.lineTo(x + w * 0.22, y + h * 0.45);
    g.arc(x + w * 0.5, y + h * 0.45, w * 0.28, Math.PI, 0);
    g.lineTo(x + w * 0.78, y + h * 0.9);
    g.stroke();
    g.fillStyle = '#B5714A';
    roundRect(g, x + w * 0.28, y + h * 0.68, w * 0.44, h * 0.16, 14);
    g.fill();
  },
  // ---- natural ↔ industrial
  natural: (g, x, y, w, h) => {
    g.fillStyle = '#A9714A';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#7E4F31';
    g.lineWidth = 3;
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      g.moveTo(x, y + (h * k) / 9);
      g.bezierCurveTo(x + w * 0.3, y + (h * k) / 9 + 14, x + w * 0.6, y + (h * k) / 9 - 12, x + w, y + (h * k) / 9 + 6);
      g.stroke();
    }
    g.fillStyle = '#C8C1B4';
    g.fillRect(x, y + h * 0.75, w, h * 0.25);
    g.fillStyle = '#5E7F4E';
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.ellipse(x + w * 0.8 + Math.cos(k) * w * 0.05, y + h * (0.45 + k * 0.05), w * 0.06, h * 0.04, k, 0, Math.PI * 2);
      g.fill();
    }
  },
  industrial: (g, x, y, w, h) => {
    const rnd = seeded(7);
    g.fillStyle = '#9A9C9F';
    g.fillRect(x, y, w, h);
    for (let k = 0; k < 220; k++) {
      g.fillStyle = `rgba(60,60,60,${(rnd() * 0.4).toFixed(2)})`;
      g.fillRect(x + rnd() * w, y + rnd() * h, 3, 3);
    }
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 3; c++) {
        g.fillStyle = ['#A6553A', '#B5644A', '#9A4A33'][(r + c) % 3]!;
        g.fillRect(x + w * 0.62 + c * w * 0.12 + (r % 2) * w * 0.05, y + h * (0.55 + r * 0.1), w * 0.1, h * 0.08);
      }
    g.strokeStyle = '#1E1E1E';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x + w * 0.1, y);
    g.lineTo(x + w * 0.1, y + h);
    g.moveTo(x, y + h * 0.15);
    g.lineTo(x + w, y + h * 0.15);
    g.stroke();
  },
  // ---- curved ↔ geometric
  curved: (g, x, y, w, h) => {
    g.fillStyle = '#EDE6DA';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#8A6A45';
    g.lineWidth = 5;
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      g.moveTo(x + (w * k) / 9, y + h);
      g.bezierCurveTo(x + (w * k) / 9 + 40, y + h * 0.6, x + (w * k) / 9 - 40, y + h * 0.3, x + (w * k) / 9 + 14, y);
      g.stroke();
    }
    g.fillStyle = '#F7F6F2';
    g.beginPath();
    g.ellipse(x + w * 0.5, y + h * 0.78, w * 0.3, h * 0.1, 0, 0, Math.PI * 2);
    g.fill();
  },
  geometric: (g, x, y, w, h) => {
    g.fillStyle = '#E4E2DE';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#4A4A4A';
    g.beginPath();
    g.moveTo(x + w * 0.1, y + h * 0.85);
    g.lineTo(x + w * 0.35, y + h * 0.2);
    g.lineTo(x + w * 0.6, y + h * 0.85);
    g.fill();
    g.fillStyle = '#9C9890';
    g.fillRect(x + w * 0.55, y + h * 0.35, w * 0.32, h * 0.5);
    g.strokeStyle = '#2B2B2B';
    g.lineWidth = 4;
    g.strokeRect(x + w * 0.62, y + h * 0.12, w * 0.2, h * 0.2);
  },
  // ---- bright ↔ dramatic light
  bright: (g, x, y, w, h) => {
    g.fillStyle = '#F4F1EA';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,236,170,0.6)';
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(x + w * (0.1 + k * 0.18), y);
      g.lineTo(x + w * (0.18 + k * 0.18), y);
      g.lineTo(x + w * (0.4 + k * 0.18), y + h);
      g.lineTo(x + w * (0.28 + k * 0.18), y + h);
      g.fill();
    }
  },
  dramatic: (g, x, y, w, h) => {
    g.fillStyle = '#17151A';
    g.fillRect(x, y, w, h);
    for (const cx of [0.25, 0.7]) {
      g.fillStyle = 'rgba(255,214,160,0.45)';
      g.beginPath();
      g.moveTo(x + w * (cx - 0.04), y);
      g.lineTo(x + w * (cx + 0.04), y);
      g.lineTo(x + w * (cx + 0.16), y + h * 0.85);
      g.lineTo(x + w * (cx - 0.16), y + h * 0.85);
      g.fill();
    }
    g.fillStyle = '#3A2C22';
    g.fillRect(x, y + h * 0.85, w, h * 0.15);
  },
  // ---- facade
  facadeModern: (g, x, y, w, h) => {
    g.fillStyle = vgrad(g, y, h, '#BFD6EA', '#EEF3F7');
    g.fillRect(x, y, w, h);
    g.fillStyle = '#F2F2F0';
    g.fillRect(x + w * 0.2, y + h * 0.12, w * 0.6, h * 0.88);
    g.fillStyle = '#5D6A75';
    for (let r = 0; r < 4; r++) g.fillRect(x + w * 0.26, y + h * (0.18 + r * 0.2), w * 0.48, h * 0.1);
  },
  facadeClassic: (g, x, y, w, h) => {
    g.fillStyle = vgrad(g, y, h, '#C6DAEA', '#EEF3F7');
    g.fillRect(x, y, w, h);
    g.fillStyle = '#E3D2B6';
    g.fillRect(x + w * 0.2, y + h * 0.14, w * 0.6, h * 0.86);
    g.fillStyle = '#B08D5E';
    g.fillRect(x + w * 0.17, y + h * 0.1, w * 0.66, h * 0.05);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        const wx = x + w * (0.25 + c * 0.18);
        const wy = y + h * (0.22 + r * 0.24);
        g.fillStyle = '#6E5A44';
        g.fillRect(wx, wy, w * 0.1, h * 0.14);
        g.beginPath();
        g.arc(wx + w * 0.05, wy, w * 0.05, Math.PI, 0);
        g.fill();
      }
  },
  facadeUnified: (g, x, y, w, h) => {
    g.fillStyle = vgrad(g, y, h, '#C6DAEA', '#EEF3F7');
    g.fillRect(x, y, w, h);
    g.fillStyle = '#D9D4CB';
    g.fillRect(x + w * 0.2, y + h * 0.12, w * 0.6, h * 0.88);
    g.fillStyle = '#3F454B';
    g.fillRect(x + w * 0.3, y + h * 0.2, w * 0.4, h * 0.62);
  },
  facadeDetailed: (g, x, y, w, h) => {
    ART.facadeClassic!(g, x, y, w, h);
    g.strokeStyle = '#8A6A45';
    g.lineWidth = 3;
    for (let r = 0; r < 6; r++) {
      g.beginPath();
      g.moveTo(x + w * 0.2, y + h * (0.16 + r * 0.14));
      g.lineTo(x + w * 0.8, y + h * (0.16 + r * 0.14));
      g.stroke();
    }
  },
  travertine: (g, x, y, w, h) => {
    g.fillStyle = '#D9C7AE';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(150,120,90,.45)';
    g.lineWidth = 3;
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      g.moveTo(x, y + (h * k) / 9);
      g.bezierCurveTo(x + w * 0.3, y + (h * k) / 9 + 8, x + w * 0.6, y + (h * k) / 9 - 6, x + w, y + (h * k) / 9 + 4);
      g.stroke();
    }
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 3; c++) {
        g.fillStyle = ['#A6553A', '#B5644A', '#9A4A33'][(r + c) % 3]!;
        g.fillRect(x + w * (0.08 + c * 0.11) + (r % 2) * w * 0.05, y + h * (0.6 + r * 0.09), w * 0.09, h * 0.07);
      }
  },
  glassComposite: (g, x, y, w, h) => {
    g.fillStyle = '#8E9196';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#6E7176';
    g.lineWidth = 5;
    for (let k = 1; k < 4; k++) {
      g.beginPath();
      g.moveTo(x + (w * k) / 4, y);
      g.lineTo(x + (w * k) / 4, y + h);
      g.stroke();
    }
    g.fillStyle = 'rgba(180,220,240,.6)';
    g.fillRect(x + w * 0.52, y + h * 0.08, w * 0.4, h * 0.84);
  },
  facadeStriking: (g, x, y, w, h) => {
    g.fillStyle = '#1F2430';
    g.fillRect(x, y, w, h);
    g.strokeStyle = ACC;
    g.lineWidth = 6;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.moveTo(x + w * 0.2, y + h * (0.15 + k * 0.11));
      g.bezierCurveTo(x + w * 0.45, y + h * (0.05 + k * 0.11), x + w * 0.55, y + h * (0.28 + k * 0.11), x + w * 0.8, y + h * (0.15 + k * 0.11));
      g.stroke();
    }
  },
  facadeHarmonious: (g, x, y, w, h) => {
    g.fillStyle = vgrad(g, y, h, '#C6DAEA', '#EEF3F7');
    g.fillRect(x, y, w, h);
    const cols = ['#D8CBB6', '#CFC2AE', '#DDD2C0'];
    for (let b = 0; b < 3; b++) {
      g.fillStyle = cols[b]!;
      g.fillRect(x + w * (0.04 + b * 0.32), y + h * 0.3, w * 0.3, h * 0.7);
      g.fillStyle = '#7C6B58';
      for (let r = 0; r < 3; r++) g.fillRect(x + w * (0.1 + b * 0.32), y + h * (0.38 + r * 0.18), w * 0.18, h * 0.08);
    }
  },
};

/** Picture for each image-pair side: questionId → [right image, left image]. */
export const PAIR_ART: Record<string, [string, string]> = {
  C1: ['modern', 'classic'],
  C2: ['warm', 'cool'],
  C3: ['minimal', 'layered'],
  C4: ['open', 'refuge'],
  C5: ['natural', 'industrial'],
  C6: ['curved', 'geometric'],
  C7: ['bright', 'dramatic'],
  CF1: ['facadeModern', 'facadeClassic'],
  CF2: ['facadeUnified', 'facadeDetailed'],
  CF3: ['travertine', 'glassComposite'],
  CF4: ['curved', 'geometric'],
  CF5: ['facadeStriking', 'facadeHarmonious'],
};

/**
 * Draws the picture `name`. In the LOCAL class build only, a real photo for `photoKey`
 * (scripts/classPhotos.ts) is drawn instead once it has loaded; otherwise always the procedural one.
 */
export function drawArt(name: string, g: G, x: number, y: number, w: number, h: number, photoKey?: string) {
  if (drawPhoto(photoKey, g, x, y, w, h)) return;
  (ART[name] ?? ART.minimal!)(g, x, y, w, h);
}
