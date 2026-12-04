// The entrance: a crayon field under a blue sky, with five animals dancing on the grass.
// Every animal wears the friend's face, fitted to its head. Tap an animal and it jumps.

import { crayon, blob, scribbleLine, setBoil, INK } from './crayon.js';
import { paintDay, sun } from './backgrounds.js';
import { drawFittedFace } from './face.js';
import * as audio from './audio.js';

const ANIMALS = [
  { kind: 'pig', color: '#f7a8c4', dark: '#d9779c' },
  { kind: 'cat', color: '#f5a742', dark: '#c77a1f' },
  { kind: 'frog', color: '#6fcf5a', dark: '#3d9a32' },
  { kind: 'dog', color: '#c9a07a', dark: '#8a6243' },
  { kind: 'duck', color: '#ffe14d', dark: '#e0b800' },
];

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export class Entrance {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.face = null;
    this.running = false;
    this.jumps = ANIMALS.map(() => -10);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    canvas.addEventListener('pointerdown', (e) => this.tap(e));
  }

  setFace(face, tone) { this.face = face; this.tone = tone; if (!this.running) this.draw(performance.now()); }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = r.width; this.H = r.height; this.dpr = dpr;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.horizon = this.H * 0.6;
    this.groundY = this.H * 0.9;
    this.s = Math.min(this.W / 7, this.H * 0.16);
    const bg = document.createElement('canvas');
    bg.width = this.canvas.width; bg.height = this.canvas.height;
    const bg2 = bg.getContext('2d');
    bg2.scale(dpr, dpr);
    paintDay(bg2, this.W, this.H, this.horizon, { noSun: true });
    this.bg = bg;
    if (!this.running) this.draw(performance.now());
  }

  slots() {
    const n = ANIMALS.length;
    const gap = Math.min(this.W / n, this.s * 2.1);
    const x0 = this.W / 2 - (gap * (n - 1)) / 2;
    return ANIMALS.map((a, i) => ({ ...a, x: x0 + i * gap, y: this.groundY - (i % 2) * this.s * 0.18 }));
  }

  tap(e) {
    const r = this.canvas.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    this.slots().forEach((a, i) => {
      if (Math.abs(px - a.x) < this.s * 0.8 && py > a.y - this.s * 2.3 && py < a.y + this.s * 0.2) {
        audio.unlockAudio();
        audio.play(['boing', 'pop', 'boing', 'pop', 'quack'][i]);
        this.jumps[i] = performance.now() / 1000;
      }
    });
  }

  start() {
    if (this.running) return;
    if (reduceMotion()) { this.draw(0); return; }
    this.running = true;
    const tick = (now) => {
      if (!this.running) return;
      this.draw(now);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  draw(now) {
    const { g, W, H, dpr } = this;
    if (!W || !this.bg) return;
    setBoil(now);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.bg, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = now / 1000;
    const m = Math.min(W, H);
    g.save();
    g.translate(m * 0.13, m * 0.13);
    g.rotate(this.running ? t * 0.3 : 0);
    sun(g, 0, 0, m * 0.07, { id: 5 });
    g.restore();
    this.slots().forEach((a, i) => {
      const jt = t - this.jumps[i];
      const jump = jt >= 0 && jt < 0.6 ? Math.sin((jt / 0.6) * Math.PI) * this.s * 1.1 : 0;
      drawAnimal(g, a, a.x, a.y - jump, this.s, this.running ? t + i * 0.37 : 0, this.face);
    });
  }
}

/**
 * Draw one dancing animal standing at (x, y) with size unit s.
 * Each kind has its own move: pig wiggles, cat spins, frog jumps, dog sways, duck waddles.
 */
export function drawAnimal(g, a, x, y, s, t, face) {
  const beat = t * Math.PI * 2 * 1.1; // about 130 bpm
  let hop = 0, tilt = 0, flip = 1, armL = 0.6, armR = 0.6, legSpread = 0.25, squash = 1;
  switch (a.kind) {
    case 'pig': hop = Math.abs(Math.sin(beat)) * s * 0.18; tilt = Math.sin(beat * 2) * 0.18; armL = armR = 0.9 + Math.sin(beat) * 0.6; break;
    case 'cat': {
      const cyc = (t % 3) / 3; // spin once every 3 s
      flip = cyc > 0.8 ? Math.cos(((cyc - 0.8) / 0.2) * Math.PI * 2) : 1;
      armL = 2.4 + Math.sin(beat * 2) * 0.4; armR = 2.4 - Math.sin(beat * 2) * 0.4; hop = Math.abs(Math.sin(beat)) * s * 0.08;
      break;
    }
    case 'frog': {
      const ph = (beat / Math.PI / 2) % 1;
      hop = ph < 0.5 ? Math.sin(ph * 2 * Math.PI) * s * 0.55 : 0;
      squash = ph >= 0.5 ? 1 - Math.sin((ph - 0.5) * 2 * Math.PI) * 0.15 : 1.08;
      legSpread = ph < 0.5 ? 0.55 : 0.35; armL = armR = ph < 0.5 ? 2.6 : 0.5;
      break;
    }
    case 'dog': tilt = Math.sin(beat) * 0.22; armL = 1 + Math.sin(beat) * 1.2; armR = 1 - Math.sin(beat) * 1.2; hop = Math.abs(Math.cos(beat)) * s * 0.06; break;
    case 'duck': tilt = Math.sin(beat) * 0.28; armL = armR = 1.2 + Math.abs(Math.sin(beat * 2)) * 1.2; hop = Math.abs(Math.sin(beat)) * s * 0.05; break;
    default: break;
  }
  const lw = Math.max(2.2, s * 0.05);
  // ground shadow scribble
  g.save();
  g.globalAlpha = 0.25;
  crayon(g, blob(x, y + s * 0.05, s * 0.5 * (1 - hop / s * 0.4), s * 0.09, 900), '#3d6b2f', { lw: 0, grainy: false });
  g.restore();

  g.save();
  g.translate(x, y - hop);
  g.rotate(tilt);
  g.scale(flip * (2 - squash), squash);
  const bodyY = -s * 0.55, headY = -s * 1.3;

  // legs (stick legs, like a kid draws them)
  for (const sd of [-1, 1]) {
    const lx = sd * s * 0.2;
    scribbleLine(g, [[lx, bodyY + s * 0.3], [lx + sd * s * legSpread * 0.6, 0]], { lw: lw * 1.3, color: a.dark, id: 700 + sd });
    crayon(g, blob(lx + sd * s * legSpread * 0.6 + sd * s * 0.06, 0, s * 0.12, s * 0.06, 710 + sd), a.kind === 'duck' || a.kind === 'frog' ? '#ff9f2e' : a.dark, { lw: lw * 0.6, id: 710 + sd });
  }
  // tails behind the body
  if (a.kind === 'pig') scribbleLine(g, curl(-s * 0.48, bodyY, s * 0.12), { lw, color: a.dark, id: 720 });
  if (a.kind === 'dog') scribbleLine(g, [[-s * 0.45, bodyY], [-s * 0.7, bodyY - s * 0.25 + Math.sin(t * 25) * s * 0.12]], { lw: lw * 1.4, color: a.dark, id: 721 });
  if (a.kind === 'cat') scribbleLine(g, [[-s * 0.45, bodyY + s * 0.1], [-s * 0.75, bodyY - s * 0.1], [-s * 0.7, bodyY - s * 0.45]], { lw: lw * 1.4, color: a.dark, id: 722 });

  // body
  crayon(g, blob(0, bodyY, s * 0.48, s * 0.42, 730, 0.07), a.color, { lw, id: 730 });
  if (a.kind === 'frog' || a.kind === 'duck') crayon(g, blob(0, bodyY + s * 0.08, s * 0.28, s * 0.24, 731), '#fff7d6', { lw: lw * 0.5, id: 731 });

  // arms (or wings)
  for (const [sd, ang] of [[-1, armL], [1, armR]]) {
    const sx = sd * s * 0.4, sy = bodyY - s * 0.15;
    const ex = sx + sd * Math.sin(ang) * s * 0.45, ey = sy + Math.cos(ang) * s * 0.45;
    if (a.kind === 'duck') {
      const wing = new Path2D();
      wing.moveTo(sx, sy); wing.quadraticCurveTo(ex + sd * s * 0.1, ey - s * 0.1, ex, ey); wing.quadraticCurveTo(sx + sd * s * 0.05, sy + s * 0.2, sx, sy + s * 0.15);
      wing.closePath();
      crayon(g, wing, a.color, { lw: lw * 0.8, id: 740 + sd });
    } else {
      scribbleLine(g, [[sx, sy], [ex, ey]], { lw: lw * 1.3, color: a.dark, id: 740 + sd });
      crayon(g, blob(ex, ey, s * 0.07, s * 0.07, 745 + sd, 0.1, 8), a.color, { lw: lw * 0.6, id: 745 + sd });
    }
  }

  // ears and other bits behind the head
  const hr = s * 0.5, hry = s * 0.58;
  if (a.kind === 'pig') for (const sd of [-1, 1]) crayon(g, tri(sd * hr * 0.55, headY - hry * 0.75, s * 0.2, sd), a.color, { lw, id: 750 + sd });
  if (a.kind === 'cat') for (const sd of [-1, 1]) crayon(g, tri(sd * hr * 0.6, headY - hry * 0.8, s * 0.24, sd, true), a.color, { lw, id: 752 + sd });
  if (a.kind === 'dog') for (const sd of [-1, 1]) crayon(g, blob(sd * hr * 1.0, headY - hry * 0.05, s * 0.14, s * 0.32, 754 + sd), a.dark, { lw, id: 754 + sd });
  if (a.kind === 'frog') for (const sd of [-1, 1]) {
    crayon(g, blob(sd * hr * 0.55, headY - hry * 0.9, s * 0.17, s * 0.15, 756 + sd), a.color, { lw, id: 756 + sd });
    crayon(g, blob(sd * hr * 0.55, headY - hry * 0.92, s * 0.08, s * 0.08, 758 + sd, 0.1, 8), '#fff', { lw: lw * 0.6, id: 758 + sd, grainy: false });
    g.fillStyle = INK; g.beginPath(); g.arc(sd * hr * 0.55, headY - hry * 0.9, s * 0.035, 0, Math.PI * 2); g.fill();
  }

  // the head: friend's face fitted into the animal's head, edge blending into its fur
  g.save();
  g.translate(0, headY);
  crayon(g, blob(0, 0, hr * 1.05, hry * 1.05, 760, 0.04), a.color, { lw: 0, id: 760 });
  if (face) drawFittedFace(g, face, hr, hry, a.color);
  crayon(g, blob(0, 0, hr, hry, 761, 0.04), null, { lw, id: 761 });

  // features drawn over the face, crayon on top of the photo
  if (a.kind === 'pig') {
    crayon(g, blob(0, hry * 0.18, hr * 0.28, hry * 0.17, 770), '#f7a8c4', { lw: lw * 0.8, id: 770 });
    g.fillStyle = a.dark;
    for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * hr * 0.1, hry * 0.18, hr * 0.05, hry * 0.07, 0, 0, Math.PI * 2); g.fill(); }
  }
  if (a.kind === 'cat') {
    for (const sd of [-1, 1]) for (const k of [-1, 0, 1]) scribbleLine(g, [[sd * hr * 0.25, hry * 0.2], [sd * hr * 0.95, hry * (0.12 + k * 0.12)]], { lw: lw * 0.5, color: INK, id: 780 + sd * 3 + k });
  }
  if (a.kind === 'dog') crayon(g, blob(0, hry * 0.12, hr * 0.13, hry * 0.09, 790), INK, { lw: 0, id: 790 });
  if (a.kind === 'duck') {
    const beak = new Path2D();
    beak.ellipse(0, hry * 0.38, hr * 0.42, hry * 0.13, 0, 0, Math.PI * 2);
    crayon(g, beak, '#ff9f2e', { lw: lw * 0.8, id: 795 });
    scribbleLine(g, [[-hr * 0.38, hry * 0.38], [hr * 0.38, hry * 0.38]], { lw: lw * 0.5, color: '#c46a00', id: 796 });
  }
  g.restore();
  g.restore();
}

function tri(x, y, s, side, pointy = false) {
  const p = new Path2D();
  p.moveTo(x - s * 0.5, y + s * 0.3);
  p.lineTo(x + side * s * (pointy ? 0.1 : 0.25), y - s * (pointy ? 0.75 : 0.5));
  p.lineTo(x + s * 0.5, y + s * 0.3);
  p.closePath();
  return p;
}

function curl(x, y, r) {
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 3.2;
    pts.push([x - (i / 14) * r * 1.6 + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5]);
  }
  return pts;
}
