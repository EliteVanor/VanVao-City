// The Punch Face logo: a crayon glove bonks his head (bandage, bump, dizzy stars). No words.
// Drawn with the game's own helpers, so it matches the game. Render the PNGs with
// `node tools/logo.cjs` while `npm start` is running.

import { crayon, blob, wobRect, starPath, scribbleLine, setBoil, INK, PAPER } from '../js/crayon.js?v=40';
import { FACE_W, FACE_H, OUTSIDE_PAD, loadFriendFace } from '../js/face.js?v=40';

const RED = '#e53935', YELLOW = '#ffe14d', SUN = '#ffd84a';

/** Jagged burst (the "BỐP!" shape). */
function burst(cx, cy, r, spikes, id) {
  const p = new Path2D();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + 0.2;
    const rr = (i % 2 ? r * 0.62 : r) * (0.9 + ((Math.sin(i * 91.3 + id) + 1) / 2) * 0.2);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i) p.lineTo(x, y); else p.moveTo(x, y);
  }
  p.closePath();
  return p;
}

/** A boxing glove pointing along +x, size s (about the fist's width). */
function glove(g, s, lw) {
  crayon(g, wobRect(s * 0.5, s * 0.62, s * 0.08, 70), '#ffffff', { lw, id: 70 }); // cuff
  g.save(); g.translate(-s * 0.25, 0);
  crayon(g, wobRect(s * 0.06, s * 0.66, s * 0.02, 71), RED, { lw: lw * 0.6, id: 71 }); // cuff band
  g.restore();
  g.save(); g.translate(s * 0.58, 0);
  crayon(g, blob(0, 0, s * 0.52, s * 0.46, 72, 0.04, 16), RED, { lw, id: 72 }); // fist
  crayon(g, blob(-s * 0.08, s * 0.3, s * 0.3, s * 0.17, 73, 0.05), RED, { lw, id: 73 }); // thumb
  // shine
  const shine = new Path2D();
  shine.ellipse(s * 0.1, -s * 0.22, s * 0.18, s * 0.07, -0.3, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill(shine);
  g.restore();
}

/** His head, centred at the origin, face width fw. Same layering as the game head. */
function head(g, f, fw, lw) {
  const fh = fw * (FACE_H / FACE_W);
  const ew = fw * (1 + OUTSIDE_PAD.x * 2), eh = fh * (1 + OUTSIDE_PAD.top);
  g.drawImage(f.ears, -ew / 2, fh / 2 - eh, ew, eh); // hair and ears, once
  const skin = new Path2D();
  skin.ellipse(0, 0, fw / 2 - 1, fh / 2 - 1, 0, 0, Math.PI * 2);
  g.fillStyle = f.tone; g.fill(skin);
  g.imageSmoothingQuality = 'high';
  g.drawImage(f.face, -fw / 2, -fh / 2, fw, fh);
  // a red cheek where the glove lands
  const cheek = g.createRadialGradient(-fw * 0.3, fh * 0.12, 0, -fw * 0.3, fh * 0.12, fw * 0.2);
  cheek.addColorStop(0, 'rgba(230,60,60,0.55)'); cheek.addColorStop(1, 'rgba(230,60,60,0)');
  g.fillStyle = cheek; g.fill(skin);
  crayon(g, blob(0, 0, fw / 2, fh / 2, 21, 0.025, 18), null, { lw, id: 21 });
  // bump on top
  const bump = new Path2D();
  bump.arc(fw * 0.14, -fh * 0.47, fw * 0.11, Math.PI, 0); bump.closePath();
  crayon(g, bump, '#e58aa0', { lw: lw * 0.8, id: 25 });
  // crossed bandage on the forehead, right side
  for (const [rot, id] of [[0.7, 40], [-0.7, 42]]) {
    g.save(); g.translate(fw * 0.27, -fh * 0.36); g.rotate(rot);
    crayon(g, wobRect(fw * 0.3, fw * 0.1, fw * 0.05, id), '#f5c99b', { lw: lw * 0.6, ink: '#8d6e63', id });
    crayon(g, wobRect(fw * 0.08, fw * 0.06, 2, id + 1), '#e0a979', { lw: 0, id: id + 1 });
    g.restore();
  }
  return fh;
}

/** Dizzy swirl with stars over the head. */
function dizzy(g, fw, fh, lw) {
  const cy = -fh * 0.68, rx = fw * 0.5, ry = fw * 0.14;
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI * 0.15 + (i / 40) * Math.PI * 1.7;
    pts.push([Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  scribbleLine(g, pts, { lw: lw * 0.55, color: INK, id: 80 });
  [[-0.95, 0.2], [0.1, 1], [0.95, -0.1]].forEach(([k, s], i) => {
    const a = Math.PI * (1 + k * 0.5);
    crayon(g, starPath(Math.cos(a) * rx, cy + Math.sin(a) * ry + (i === 1 ? ry : 0), fw * (0.1 + s * 0.03), 30 + i), SUN, { lw: lw * 0.6, id: 30 + i });
  });
}

/** The mark: sun-burst disc, head, glove, impact. Fits a square of size S centred at (cx, cy). */
function mark(g, f, cx, cy, S, { disc = true } = {}) {
  const lw = Math.max(2, S * 0.012);
  g.save(); g.translate(cx, cy);
  if (disc) crayon(g, burst(0, 0, S * 0.48, 14, 3), YELLOW, { lw, id: 90 });
  const fw = S * 0.44;
  g.save(); g.translate(S * 0.08, S * 0.06); g.rotate(0.12);
  const fh = head(g, f, fw, lw);
  dizzy(g, fw, fh, lw);
  g.restore();
  // the glove coming in from the lower left
  g.save(); g.translate(-S * 0.5, S * 0.29); g.rotate(-0.38);
  glove(g, S * 0.34, lw);
  g.restore();
  // little impact burst where the glove lands
  crayon(g, burst(-S * 0.17, S * 0.09, S * 0.07, 8, 7), '#ffffff', { lw: lw * 0.8, id: 91 });
  g.restore();
}


function paper(g, W, H) {
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
}

export const VARIANTS = {
  // the logo: transparent square mark (README header, favicon). No words.
  // the glove reaches about 0.7 S left of centre and the burst 0.48 S right, so the centre sits right of middle
  logo: { w: 512, h: 512, draw(g, f) { mark(g, f, 300, 258, 415); } },
  // GitHub social preview (1280 x 640): the mark on paper
  social: { w: 1280, h: 640, draw(g, f) { paper(g, 1280, 640); mark(g, f, 690, 322, 540); } },
};

/** Draw a variant on a fresh canvas. Fixed boil frame so the wobble is the same every run. */
export async function render(name) {
  const f = await loadFriendFace();
  if (!f.ears) throw new Error('landmarks did not load');
  const v = VARIANTS[name];
  const c = document.createElement('canvas');
  c.width = v.w; c.height = v.h;
  setBoil(0);
  v.draw(c.getContext('2d'), f);
  return c;
}

