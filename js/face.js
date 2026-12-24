// The friend's face. Landmarks were detected once with MediaPipe Face Landmarker
// (tools/landmarks.cjs -> assets/friend-landmarks.json), so no model loads at runtime.
// js/morph.js fits the face to each head along those landmarks.

import { prepareFace, renderHead, renderHeadWithEars, sampleSkin } from './morph.js?v=104';

export const FRIEND_URL = new URL('../assets/friend.jpg', import.meta.url).href;
const LANDMARKS_URL = new URL('../assets/friend-landmarks.json', import.meta.url).href;

// Face canvas size for the game head: about the face's size in the full-resolution photo.
export const FACE_W = 400;
export const FACE_H = 492;
const FACE_ASPECT = FACE_H / FACE_W;
/** The hair-and-ears canvas reaches this far past the face canvas: per side, and on top. */
export const OUTSIDE_PAD = { x: 0.2, top: 0.3 };

// Hand-measured on assets/friend.jpg, used only if the landmarks file cannot load.
const FALLBACK = { cx: 0.508, cy: 0.49, rx: 0.276 };

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error(`Could not load ${src}`));
    i.src = src;
  });
}

/**
 * Load the photo and its landmarks, and fit the face to the game head.
 * Returns { face, tone, prep, source }. prep lets other heads (the animals) be rendered.
 * If the landmarks file is missing, falls back to a plain oval crop.
 */
export async function loadFriendFace() {
  const img = await loadImage(FRIEND_URL);
  try {
    const res = await fetch(LANDMARKS_URL);
    if (!res.ok) throw new Error(`landmarks ${res.status}`);
    const { points } = await res.json();
    const prep = prepareFace(img, points);
    const [r, g, b] = sampleSkin(prep).map(Math.round);
    const tone = `rgb(${r},${g},${b})`;
    // his face outline sits exactly on the head outline; hair and ears poke out
    const { face, outside: ears } = renderHeadWithEars(prep, FACE_W, FACE_H, { fill: 1, padX: OUTSIDE_PAD.x * FACE_W, padTop: OUTSIDE_PAD.top * FACE_H, behind: tone });
    return { face, ears, tone, prep, source: 'landmarks' };
  } catch (err) {
    console.warn('Landmark fit unavailable, using the plain crop', err);
    const W = img.naturalWidth, H = img.naturalHeight, e = FALLBACK;
    const face = cutFace(img, { cx: e.cx * W, cy: e.cy * H, rx: e.rx * W, ry: e.rx * W * FACE_ASPECT });
    return { face, ears: null, tone: skinTone(face), prep: null, source: 'fallback' };
  }
}

/** The friend's face fitted to an animal head of w x h, skin recolored to the fur. */
export function animalHead(prep, w, h, fur) {
  return renderHead(prep, w, h, { fill: 0.8, fur });
}

/**
 * Cut the ellipse out of the source into a FACE_W x FACE_H canvas at full quality.
 * The red cloth behind his head is keyed out with a soft matte (no hard, ragged edges),
 * red spill on the hair edge is removed, and the oval gets a short soft edge.
 */
export function cutFace(src, e) {
  const c = document.createElement('canvas');
  c.width = FACE_W;
  c.height = FACE_H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, e.cx - e.rx, e.cy - e.ry, e.rx * 2, e.ry * 2, 0, 0, FACE_W, FACE_H);
  try {
    const img = g.getImageData(0, 0, FACE_W, FACE_H);
    keyRedBackdrop(img.data, FACE_W, FACE_H);
    g.putImageData(img, 0, 0);
  } catch { /* tainted canvas: keep the photo as is */ }
  // soft oval edge
  g.globalCompositeOperation = 'destination-in';
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.93, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.translate(FACE_W / 2, FACE_H / 2);
  g.scale(FACE_W / 2 - 1, FACE_H / 2 - 1);
  g.fillStyle = grad;
  g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
  g.restore();
  g.globalCompositeOperation = 'source-over';
  return c;
}

/**
 * Soft chroma key for the red backdrop, only in the outer ring of the oval (so lips stay).
 * Pure: works on RGBA pixel data in place. "Redness" = R minus the larger of G and B:
 * skin is about 40-80, lips about 100, the cloth about 150-200.
 */
export function keyRedBackdrop(d, w, h) {
  const LO = 105, HI = 150;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const ring = Math.hypot(x / w - 0.5, y / h - 0.5) * 2; // 0 center .. 1 edge
      if (ring < 0.5) continue;
      const ringW = Math.min(1, (ring - 0.5) / 0.15); // fade the key in, so the center is never touched
      const red = d[i] - Math.max(d[i + 1], d[i + 2]);
      const k = Math.min(1, Math.max(0, (red - LO) / (HI - LO))) * ringW;
      if (k <= 0) continue;
      d[i + 3] = Math.round(d[i + 3] * (1 - k));
      // despill: pull leftover red on hair edges back toward the other channels
      const cap = Math.max(d[i + 1], d[i + 2]) + 40;
      if (d[i] > cap) d[i] = Math.round(d[i] - (d[i] - cap) * Math.min(1, k * 2));
    }
  }
}

/** Average color of the middle of the face, used to color hands, legs and the edge blend. */
export function skinTone(face) {
  try {
    const g = face.getContext('2d');
    const d = g.getImageData(FACE_W * 0.3, FACE_H * 0.45, FACE_W * 0.4, FACE_H * 0.3).data;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) {
      if (d[i + 3] < 200) continue;
      r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
    }
    if (!n) return '#f2c29b';
    return `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`;
  } catch {
    return '#f2c29b';
  }
}
