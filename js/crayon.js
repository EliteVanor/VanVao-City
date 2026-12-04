// Crayon drawing helpers. Everything in the game is drawn like a kid's crayon picture:
// grainy fills where the paper shows through, doubled wobbly outlines, and "line boil"
// (the wobble changes a few times per second, like hand-drawn animation).

export const INK = '#26221f';
export const PAPER = '#fbf7ec';

let boil = 0;
/** Call once per frame. The wobble pattern changes about 7 times per second. */
export function setBoil(now) { boil = Math.floor(now / 140); }

/** Repeatable pseudo-random number in [0, 1) for a given index and the current boil frame. */
export function wob(i) {
  const x = Math.sin(boil * 127.1 + i * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

let grainCanvas = null;
function makeGrain() {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  g.lineCap = 'round';
  // short diagonal streaks of paper showing through the wax
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 96, y = Math.random() * 96, l = 3 + Math.random() * 9;
    g.strokeStyle = `rgba(255,253,245,${0.18 + Math.random() * 0.32})`;
    g.lineWidth = 0.6 + Math.random() * 1.3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.55); g.stroke();
  }
  // paper speckles
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(255,255,250,${0.25 + Math.random() * 0.4})`;
    g.fillRect(Math.random() * 96, Math.random() * 96, 1 + Math.random(), 1 + Math.random());
  }
  return c;
}

const patterns = new WeakMap();
export function grain(g) {
  let p = patterns.get(g);
  if (!p) {
    grainCanvas ||= makeGrain();
    p = g.createPattern(grainCanvas, 'repeat');
    patterns.set(g, p);
  }
  return p;
}

/**
 * Fill and outline a Path2D like crayon.
 * @param {CanvasRenderingContext2D} g
 * @param {Path2D} path
 * @param {string|null} fill fill color, or null for outline only
 * @param {{lw?:number, ink?:string|null, id?:number, grainy?:boolean}} o
 */
export function crayon(g, path, fill, { lw = 3, ink = INK, id = 0, grainy = true } = {}) {
  if (fill) {
    g.fillStyle = fill;
    g.fill(path);
    if (grainy) { g.fillStyle = grain(g); g.fill(path); }
  }
  if (ink && lw > 0) {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = ink;
    g.lineWidth = lw;
    g.stroke(path);
    // second, thinner pass a little off: the "drew it twice" look
    g.save();
    g.translate((wob(id) - 0.5) * lw * 1.1, (wob(id + 7) - 0.5) * lw * 1.1);
    g.rotate((wob(id + 3) - 0.5) * 0.025);
    g.globalAlpha *= 0.5;
    g.lineWidth = lw * 0.5;
    g.stroke(path);
    g.restore();
  }
}

/** A wobbly hand-drawn ellipse as a Path2D. */
export function blob(cx, cy, rx, ry, id = 0, amt = 0.06, n = 14) {
  const p = new Path2D();
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (wob(id + i) - 0.5) * amt * 2;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  smoothClosed(p, pts);
  return p;
}

/** Closed smooth curve through points (midpoint quadratic). */
export function smoothClosed(p, pts) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const c = pts[i], m = mid(c, pts[(i + 1) % n]);
    p.quadraticCurveTo(c[0], c[1], m[0], m[1]);
  }
  p.closePath();
}

/** A wobbly rounded rectangle centred at the origin. */
export function wobRect(w, h, r, id = 0, amt = 0.04) {
  const p = new Path2D();
  const j = (i) => (wob(id + i) - 0.5) * Math.min(w, h) * amt * 2;
  r = Math.min(r, w / 2, h / 2);
  const x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y + j(1));
  p.lineTo(x + w - r, y + j(2));
  p.quadraticCurveTo(x + w + j(3), y, x + w + j(4), y + r);
  p.lineTo(x + w + j(5), y + h - r);
  p.quadraticCurveTo(x + w, y + h + j(6), x + w - r, y + h + j(7));
  p.lineTo(x + r, y + h + j(8));
  p.quadraticCurveTo(x + j(9), y + h, x + j(10), y + h - r);
  p.lineTo(x + j(11), y + r);
  p.quadraticCurveTo(x, y + j(12), x + r, y + j(1));
  p.closePath();
  return p;
}

/** A crayon line through points, drawn with a slight wobble. */
export function scribbleLine(g, pts, { lw = 3, color = INK, id = 0 } = {}) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => {
    const jx = (wob(id + i * 2) - 0.5) * lw * 0.8, jy = (wob(id + i * 2 + 1) - 0.5) * lw * 0.8;
    if (i === 0) p.moveTo(x + jx, y + jy); else p.lineTo(x + jx, y + jy);
  });
  crayon(g, p, null, { lw, ink: color, id });
}

/** Back-and-forth crayon coloring inside a path (the kid-scribble fill). Static: uses Math.random. */
export function hatchFill(g, path, color, { x, y, w, h, gap = 6, lw = 3, angle = -0.5, alpha = 0.85 }) {
  g.save();
  g.clip(path);
  g.strokeStyle = color;
  g.globalAlpha = alpha;
  g.lineWidth = lw;
  g.lineCap = 'round';
  const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h) / 2 + gap;
  g.translate(cx, cy);
  g.rotate(angle);
  g.beginPath();
  for (let yy = -R; yy < R; yy += gap * (0.7 + Math.random() * 0.6)) {
    g.moveTo(-R, yy + (Math.random() - 0.5) * gap);
    g.lineTo(R, yy + (Math.random() - 0.5) * gap);
  }
  g.stroke();
  g.restore();
}

/** Five-point star path. */
export function starPath(cx, cy, r, id = 0) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = (i % 2 ? r * 0.45 : r) * (1 + (wob(id + i) - 0.5) * 0.15);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

/** Hand-written caption with a paper-white outline, in the kid-handwriting font. */
export function handText(g, text, size, fill = INK, outline = PAPER) {
  g.font = `${size}px Pangolin, "Comic Sans MS", cursive`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (outline) {
    g.lineWidth = Math.max(3, size * 0.2);
    g.strokeStyle = outline;
    g.strokeText(text, 0, 0);
  }
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
}
