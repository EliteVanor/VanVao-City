// Realistic-ish hit damage on the face photo: the hit spot swells up (a real pixel bulge)
// and bruises, going from red to purple to blue. No blood. Everything heals on respawn.

import { FACE_W, FACE_H } from './face.js?v=105';

const MAX_BRUISES = 10;
const MERGE_DIST = 0.16; // hits this close (in face widths) stack onto one bruise

/** Pure: add a hit to the bruise list. x, y are in face space, -0.5..0.5. Returns a new list. */
export function addBruise(list, { x, y, power, now }) {
  const near = list.find((b) => Math.hypot(b.x - x, b.y - y) < MERGE_DIST);
  if (near) {
    return list.map((b) => (b === near
      ? { ...b, x: (b.x * 2 + x) / 3, y: (b.y * 2 + y) / 3, level: Math.min(1, b.level + power * 0.35), last: now }
      : b));
  }
  const next = [...list, { x, y, level: Math.min(1, power * 0.45), born: now, last: now }];
  return next.length > MAX_BRUISES ? next.slice(next.length - MAX_BRUISES) : next;
}

/** Bruise color by age: fresh red, then purple, then deep blue-purple. */
export function bruiseColor(ageMs) {
  const t = Math.min(1, ageMs / 2500);
  const mix = (a, b, k) => Math.round(a + (b - a) * k);
  const red = [205, 40, 60], purple = [110, 30, 120], blue = [60, 40, 110];
  const [c0, c1, k] = t < 0.5 ? [red, purple, t * 2] : [purple, blue, (t - 0.5) * 2];
  return [mix(c0[0], c1[0], k), mix(c0[1], c1[1], k), mix(c0[2], c1[2], k)];
}

/**
 * Apply the swelling pixel bulge for the current bruises. Returns a new FACE_W x FACE_H canvas.
 * Separated from colorBruises so color-aging ticks do not rerun the pixel warp.
 */
export function bulgeFace(face, bruises) {
  const c = document.createElement('canvas');
  c.width = FACE_W; c.height = FACE_H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(face, 0, 0);
  if (!bruises.length) return c;
  try {
    const src = g.getImageData(0, 0, FACE_W, FACE_H);
    const out = g.createImageData(FACE_W, FACE_H);
    const s = src.data, d = out.data;
    const bulges = bruises.map((b) => {
      const r = FACE_W * (0.14 + b.level * 0.14);
      return {
        cx: (b.x + 0.5) * FACE_W, cy: (b.y + 0.5) * FACE_H,
        r, r2: r * r, k: 0.25 + b.level * 0.45,
      };
    });
    for (let y = 0; y < FACE_H; y++) {
      for (let x = 0; x < FACE_W; x++) {
        let sx = x, sy = y;
        for (const q of bulges) {
          const dx = sx - q.cx, dy = sy - q.cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < q.r2) {
            // inverse bulge: sample closer to the center, so the middle looks puffed up
            const f = 1 - q.k * (1 - d2 / q.r2);
            sx = q.cx + dx * f; sy = q.cy + dy * f;
          }
        }
        const xi = Math.max(0, Math.min(FACE_W - 1, Math.round(sx)));
        const yi = Math.max(0, Math.min(FACE_H - 1, Math.round(sy)));
        const i = (y * FACE_W + x) * 4, j = (yi * FACE_W + xi) * 4;
        d[i] = s[j]; d[i + 1] = s[j + 1]; d[i + 2] = s[j + 2]; d[i + 3] = s[i + 3];
      }
    }
    g.putImageData(out, 0, 0);
  } catch { /* tainted canvas: skip the swelling */ }
  return c;
}

/** Paint bruise colors and puffy highlights onto a bulged face canvas. */
export function colorBruises(bulged, maskFace, bruises, now) {
  const c = document.createElement('canvas');
  c.width = FACE_W; c.height = FACE_H;
  const g = c.getContext('2d');
  g.drawImage(bulged, 0, 0);
  if (!bruises.length) return c;
  // bruise color, multiplied in so the skin texture still shows, plus a puffy highlight
  g.save();
  g.globalCompositeOperation = 'source-atop';
  for (const b of bruises) {
    const [r, gg, bb] = bruiseColor(now - b.born);
    const cx = (b.x + 0.5) * FACE_W, cy = (b.y + 0.5) * FACE_H;
    const rad = FACE_W * (0.1 + b.level * 0.12);
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const a = 0.45 + b.level * 0.5;
    grad.addColorStop(0, `rgba(${r},${gg},${bb},${a})`);
    grad.addColorStop(0.6, `rgba(${r},${gg},${bb},${a * 0.6})`);
    grad.addColorStop(1, `rgba(${r},${gg},${bb},0)`);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = grad;
    g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-atop';
    const hl = g.createRadialGradient(cx - rad * 0.3, cy - rad * 0.35, 0, cx - rad * 0.3, cy - rad * 0.35, rad * 0.45);
    hl.addColorStop(0, `rgba(255,255,255,${0.12 + b.level * 0.15})`);
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl;
    g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  // keep the soft oval edge of the original
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(maskFace, 0, 0);
  g.globalCompositeOperation = 'source-over';
  return c;
}

/**
 * Render the face with its bruises: swelling bulges first (pixel warp), then the bruise color.
 * Returns a new FACE_W x FACE_H canvas.
 */
export function renderBruisedFace(face, bruises, now) {
  return colorBruises(bulgeFace(face, bruises), face, bruises, now);
}
