// Arena backdrops, drawn like a kid's crayon picture. Each one is painted once per resize.

import { crayon, hatchFill, blob, starPath, scribbleLine, PAPER, INK } from './crayon.js?v=104';

export const BACKGROUNDS = {
  day: { id: 'day', name: 'Ban ngày', emoji: '☀️' },
  night: { id: 'night', name: 'Ban đêm', emoji: '🌙' },
};
export const BG_ORDER = ['day', 'night'];

export function paintBackground(id, w, h, floorY, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  (PAINTERS[id] || PAINTERS.day)(g, w, h, floorY, opts);
  return c;
}

function paper(g, w, h) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  // faint paper fibres
  g.strokeStyle = 'rgba(120,100,70,0.05)';
  g.lineWidth = 1;
  for (let i = 0; i < (w * h) / 2500; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + Math.random() * 10, y + (Math.random() - 0.5) * 4); g.stroke();
  }
}

/** Light-blue crayon sky: loose horizontal strokes so the paper shows through. */
export function crayonSky(g, w, top, bottom, color = '#7cc4f0') {
  g.save();
  g.strokeStyle = color;
  g.lineCap = 'round';
  const step = 7;
  for (let y = top; y < bottom; y += step * (0.6 + Math.random() * 0.6)) {
    const fade = 1 - (y - top) / (bottom - top);
    g.globalAlpha = 0.25 + fade * 0.45;
    g.lineWidth = 5 + Math.random() * 4;
    g.beginPath();
    let x = -20;
    g.moveTo(x, y);
    while (x < w + 20) { x += 40 + Math.random() * 60; g.lineTo(x, y + (Math.random() - 0.5) * 6); }
    g.stroke();
  }
  g.restore();
}

export function cloud(g, x, y, s, id) {
  const p = new Path2D();
  const puffs = [[-0.9, 0.1, 0.55], [-0.35, -0.25, 0.7], [0.3, -0.3, 0.65], [0.85, 0.05, 0.5], [0, 0.2, 0.75]];
  for (const [dx, dy, r] of puffs) p.addPath(blob(x + dx * s, y + dy * s, r * s, r * s * 0.8, id + dx * 10, 0.08));
  hatchFill(g, p, '#a9dbf7', { x: x - 2 * s, y: y - s, w: 4 * s, h: 2 * s, gap: 5, lw: 3, angle: -0.3 });
  crayon(g, p, null, { lw: 2.5, ink: '#5aa9de', id });
}

export function sun(g, x, y, r, { rays = 12, id = 1 } = {}) {
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    scribbleLine(g, [[x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2], [x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75]], { lw: Math.max(3, r * 0.1), color: '#f5b400', id: id + i });
  }
  const p = blob(x, y, r, r, id, 0.05);
  hatchFill(g, p, '#ffd84a', { x: x - r, y: y - r, w: r * 2, h: r * 2, gap: 5, lw: 4, angle: 0.6, alpha: 0.95 });
  crayon(g, p, null, { lw: Math.max(3, r * 0.08), ink: '#f0a000', id });
}

function grassField(g, w, top, h, { base = '#8fd16a', blade = '#3fa34d' } = {}) {
  const p = new Path2D();
  p.rect(0, top, w, h);
  hatchFill(g, p, base, { x: 0, y: top, w, h, gap: 6, lw: 4, angle: -0.15, alpha: 0.9 });
  g.save();
  g.strokeStyle = blade;
  g.lineCap = 'round';
  for (let x = 0; x < w; x += 5 + Math.random() * 6) {
    const bh = 10 + Math.random() * 16;
    g.lineWidth = 2 + Math.random() * 1.5;
    g.globalAlpha = 0.7 + Math.random() * 0.3;
    g.beginPath(); g.moveTo(x, top + 4); g.lineTo(x + (Math.random() - 0.3) * 6, top - bh); g.stroke();
  }
  g.restore();
}

function flower(g, x, y, s, petal, id) {
  scribbleLine(g, [[x, y], [x + s * 0.1, y - s * 1.6]], { lw: Math.max(2, s * 0.18), color: '#3fa34d', id });
  const cy = y - s * 1.7;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    crayon(g, blob(x + Math.cos(a) * s * 0.45, cy + Math.sin(a) * s * 0.45, s * 0.38, s * 0.38, id + i, 0.1, 8), petal, { lw: 2, id: id + i });
  }
  crayon(g, blob(x, cy, s * 0.3, s * 0.3, id + 9, 0.1, 8), '#ffd84a', { lw: 2, id: id + 9 });
}

function house(g, x, y, w, h, wall, roof, id) {
  const body = new Path2D();
  body.rect(x, y - h, w, h);
  hatchFill(g, body, wall, { x, y: y - h, w, h, gap: 5, lw: 4, angle: 1.2 });
  crayon(g, body, null, { lw: 3, ink: '#8a2f6f', id });
  const r = new Path2D();
  r.moveTo(x - w * 0.12, y - h); r.lineTo(x + w / 2, y - h - w * 0.75); r.lineTo(x + w * 1.12, y - h); r.closePath();
  hatchFill(g, r, roof, { x: x - w * 0.2, y: y - h - w, w: w * 1.4, h: w, gap: 5, lw: 4, angle: 0.4 });
  crayon(g, r, null, { lw: 3, ink: '#8a2f6f', id: id + 1 });
  for (let i = 0; i < 3; i++) {
    const win = new Path2D();
    const wy = y - h + h * (0.15 + i * 0.27);
    win.rect(x + w * 0.3, wy, w * 0.4, h * 0.14);
    crayon(g, win, '#a9dbf7', { lw: 2.5, ink: '#3a6fb0', id: id + 3 + i });
    scribbleLine(g, [[x + w * 0.5, wy], [x + w * 0.5, wy + h * 0.14]], { lw: 2, color: '#3a6fb0', id: id + 8 + i });
  }
}

function tree(g, x, y, s, id) {
  const trunk = new Path2D();
  trunk.rect(x - s * 0.12, y - s * 1.6, s * 0.24, s * 1.6);
  hatchFill(g, trunk, '#8d5a34', { x: x - s * 0.2, y: y - s * 1.7, w: s * 0.4, h: s * 1.7, gap: 4, lw: 3, angle: 1.5 });
  crayon(g, trunk, null, { lw: 2.5, ink: '#5d3a1f', id });
  const crown = blob(x, y - s * 2.1, s * 0.8, s * 0.7, id + 2, 0.12);
  hatchFill(g, crown, '#6cc24a', { x: x - s, y: y - s * 3, w: s * 2, h: s * 1.6, gap: 5, lw: 4, angle: -0.8 });
  crayon(g, crown, null, { lw: 2.5, ink: '#3c8a2e', id: id + 2 });
}

function bird(g, x, y, s, id) {
  scribbleLine(g, [[x - s, y], [x - s * 0.4, y - s * 0.5], [x, y], [x + s * 0.4, y - s * 0.5], [x + s, y]], { lw: Math.max(2, s * 0.18), color: INK, id });
}

function river(g, w, top, h) {
  const p = new Path2D();
  p.rect(0, top, w, h);
  hatchFill(g, p, '#5fb8ec', { x: 0, y: top, w, h, gap: 6, lw: 4, angle: -0.05, alpha: 0.85 });
  const fishColors = ['#ff8a3d', '#e94b6a', '#4caf50'];
  for (let i = 0; i < Math.max(2, Math.round(w / 260)); i++) {
    const fx = (i + 0.5) * (w / Math.max(2, Math.round(w / 260))) + (Math.random() - 0.5) * 60;
    const fy = top + h * (0.4 + Math.random() * 0.3), s = Math.min(18, h * 0.3);
    const f = new Path2D();
    f.ellipse(fx, fy, s, s * 0.5, 0, 0, Math.PI * 2);
    f.moveTo(fx - s, fy); f.lineTo(fx - s * 1.6, fy - s * 0.5); f.lineTo(fx - s * 1.6, fy + s * 0.5); f.closePath();
    crayon(g, f, fishColors[i % 3], { lw: 2, id: 300 + i });
    g.fillStyle = INK; g.beginPath(); g.arc(fx + s * 0.5, fy - s * 0.1, 1.8, 0, Math.PI * 2); g.fill();
  }
}

/** The bright crayon day scene. Shared by the entrance (no floor) and the arena. */
export function paintDay(g, w, h, horizon, { noSun = false, groundBottom = h } = {}) {
  paper(g, w, h);
  crayonSky(g, w, 0, horizon + 6);
  const m = Math.min(w, h);
  if (!noSun) sun(g, w * 0.08 + m * 0.04, m * 0.1, m * 0.075, { id: 5 });
  const nClouds = Math.max(3, Math.round(w / 280));
  for (let i = 0; i < nClouds; i++) {
    cloud(g, ((i + 0.5) / nClouds) * w + (Math.random() - 0.5) * 60, horizon * (0.18 + (i % 2) * 0.16), m * (0.055 + Math.random() * 0.02), 20 + i * 13);
  }
  bird(g, w * 0.36, horizon * 0.42, m * 0.025, 80);
  bird(g, w * 0.44, horizon * 0.36, m * 0.02, 90);
  grassField(g, w, horizon, groundBottom - horizon);
}

const PAINTERS = {
  day(g, w, h, floorY) {
    paintDay(g, w, h, floorY - Math.min(80, h * 0.1), { groundBottom: floorY + 30 });
    const m = Math.min(w, h);
    house(g, w * 0.04, floorY - 6, Math.min(w * 0.14, m * 0.2), Math.min(floorY * 0.55, m * 0.45), '#f06bb4', '#f39c3d', 400);
    tree(g, w * 0.86, floorY - 8, m * 0.13, 420);
    for (let i = 0; i < 7; i++) flower(g, w * (0.2 + i * 0.1) + (Math.random() - 0.5) * 30, floorY - 4, m * (0.022 + Math.random() * 0.01), ['#e94b6a', '#b06bd6', '#ff8a3d'][i % 3], 440 + i * 10);
    river(g, w, floorY + 30, h - floorY - 30);
  },

  // Night: white paper, black crayon scribble ground, a yellow scribbled moon, stars, a purple house.
  night(g, w, h, floorY) {
    paper(g, w, h);
    const m = Math.min(w, h);
    // crescent moon
    const mx = w * 0.82, my = m * 0.16, mr = m * 0.09;
    const moon = new Path2D();
    moon.arc(mx, my, mr, 0.4, Math.PI * 2 - 0.4 + Math.PI * 0.0, false);
    moon.arc(mx + mr * 0.45, my - mr * 0.15, mr * 0.78, Math.PI * 2 - 0.6, 0.7, true);
    moon.closePath();
    hatchFill(g, moon, '#f4d03f', { x: mx - mr, y: my - mr, w: mr * 2, h: mr * 2, gap: 4, lw: 4, angle: 0.7, alpha: 0.95 });
    crayon(g, moon, null, { lw: 3, ink: '#d4a800', id: 500 });
    // scribble swirls in red, purple and grey
    const swirl = (x, y, r, color, id) => {
      const p = new Path2D();
      for (let i = 0; i < 60; i++) {
        const a = i * 0.55, rr = r * (0.2 + (i / 60) * 0.8) * (0.85 + Math.random() * 0.3);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.9;
        if (i) p.lineTo(px, py); else p.moveTo(px, py);
      }
      crayon(g, p, null, { lw: 2, ink: color, id });
    };
    swirl(w * 0.08, floorY * 0.45, m * 0.08, '#c0392b', 510);
    swirl(w * 0.93, floorY * 0.5, m * 0.07, '#c0392b', 520);
    swirl(w * 0.7, floorY * 0.68, m * 0.05, '#7d3c98', 530);
    swirl(w * 0.5, m * 0.08, m * 0.07, '#888', 540);
    for (let i = 0; i < 10; i++) {
      const sx = Math.random() * w, sy = Math.random() * floorY * 0.6 + 20;
      crayon(g, starPath(sx, sy, m * (0.015 + Math.random() * 0.015), 550 + i), i % 2 ? '#f4d03f' : null, { lw: 2, id: 550 + i });
    }
    // purple house and a little sad stick kid in a frame
    house(g, w * 0.03, floorY - 4, Math.min(w * 0.13, m * 0.18), Math.min(floorY * 0.5, m * 0.42), '#7d5fc9', '#5b3fa8', 600);
    // black scribble hill
    const hill = new Path2D();
    hill.moveTo(0, floorY - 10);
    hill.quadraticCurveTo(w / 2, floorY - 40, w, floorY - 10);
    hill.lineTo(w, h); hill.lineTo(0, h); hill.closePath();
    g.save();
    g.clip(hill);
    g.strokeStyle = INK;
    g.globalAlpha = 0.55;
    g.lineWidth = 1.5;
    for (let i = 0; i < (w * (h - floorY)) / 90; i++) {
      const x = Math.random() * w, y = floorY - 40 + Math.random() * (h - floorY + 40);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 80, y + (Math.random() - 0.5) * 20); g.stroke();
    }
    g.restore();
  },
};
