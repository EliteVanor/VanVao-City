// The friend's face: auto-detection (MediaPipe, loaded only when needed), cutting it out,
// and "fitting" it so a photo sits naturally inside a crayon drawing.

const MP_VERSION = '1.3.0';
const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL_URL = new URL('../models/blaze_face_short_range.tflite', import.meta.url).href;
export const FRIEND_URL = new URL('../assets/friend.jpg', import.meta.url).href;

export const FACE_W = 260;
export const FACE_H = 320;
const FACE_ASPECT = FACE_H / FACE_W;
const CACHE_KEY = 'punch-face:friend-ellipse-v2';

let detectorPromise = null;

function getDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const { FilesetResolver, FaceDetector } = await import(`${MP_BASE}/vision_bundle.mjs`);
      const fileset = await FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
      return FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.4,
      });
    })().catch((err) => {
      detectorPromise = null;
      throw err;
    });
  }
  return detectorPromise;
}

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

/** Face boxes [{x,y,w,h,score}] in source pixels, biggest first. Throws if detection is unavailable. */
export async function detectFaces(source) {
  const detector = await withTimeout(getDetector(), 20000);
  const { detections } = detector.detect(source);
  return detections
    .filter((d) => d.boundingBox)
    .map((d) => ({ x: d.boundingBox.originX, y: d.boundingBox.originY, w: d.boundingBox.width, h: d.boundingBox.height, score: d.categories?.[0]?.score ?? 0 }))
    .sort((a, b) => b.w * b.h - a.w * a.h);
}

/** Turn a detected face box into a crop ellipse that also grabs some hair and chin. */
export function boxToEllipse(box) {
  const rx = box.w * 0.7;
  return { cx: box.x + box.w / 2, cy: box.y + box.h * 0.36, rx, ry: rx * FACE_ASPECT };
}

// Hand-measured on assets/friend.jpg, used only if detection cannot run (offline, old browser).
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
 * Load the bundled photo, find the face, and return the cut-out face plus its skin tone.
 * The detected crop is cached so later visits skip the model download.
 */
export async function loadFriendFace() {
  const img = await loadImage(FRIEND_URL);
  const W = img.naturalWidth, H = img.naturalHeight;
  let e = null, source = 'cache';
  try { e = JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { /* no cache */ }
  if (!(e?.rx > 0)) {
    try {
      const boxes = await detectFaces(img);
      if (boxes.length) {
        const b = boxToEllipse(boxes[0]);
        e = { cx: b.cx / W, cy: b.cy / H, rx: b.rx / W };
        source = 'detected';
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(e)); } catch { /* private mode */ }
      }
    } catch (err) {
      console.warn('Face detection unavailable, using the saved crop', err);
    }
  }
  if (!(e?.rx > 0)) { e = FALLBACK; source = 'fallback'; }
  const ellipse = { cx: e.cx * W, cy: e.cy * H, rx: e.rx * W, ry: e.rx * W * FACE_ASPECT };
  const face = cutFace(img, ellipse);
  return { face, tone: skinTone(face), source };
}

/**
 * Cut the ellipse out of the source into a FACE_W x FACE_H canvas, then "fit" it to the drawing:
 * a soft edge, slightly flattened colors and crayon grain, so the photo looks pasted into the picture.
 */
export function cutFace(src, e) {
  const c = document.createElement('canvas');
  c.width = FACE_W;
  c.height = FACE_H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, e.cx - e.rx, e.cy - e.ry, e.rx * 2, e.ry * 2, 0, 0, FACE_W, FACE_H);
  try {
    const img = g.getImageData(0, 0, FACE_W, FACE_H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      // drop a strongly red backdrop near the edge (the photo was taken against red cloth)
      const px = ((i / 4) % FACE_W) / FACE_W - 0.5, py = Math.floor(i / 4 / FACE_W) / FACE_H - 0.5;
      if (Math.hypot(px, py) * 2 > 0.6 && d[i] > 130 && d[i] > d[i + 1] * 2 && d[i] > d[i + 2] * 2) { d[i + 3] = 0; continue; }
      // flatten toward crayon-like color steps, keep it warm and bright
      for (let k = 0; k < 3; k++) {
        const v = d[i + k];
        const stepped = Math.round(v / 24) * 24;
        d[i + k] = Math.min(255, stepped * 0.55 + v * 0.45 + 6);
      }
    }
    g.putImageData(img, 0, 0);
  } catch { /* tainted canvas: keep the photo as is */ }
  // soft oval edge
  g.globalCompositeOperation = 'destination-in';
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.86, 'rgba(0,0,0,1)');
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

/**
 * Draw the face fitted into a head shape centred at the origin: the photo is scaled to the head,
 * clipped to it, and its edge fades into `rim` (the animal's fur or the character's skin).
 */
export function drawFittedFace(g, face, rx, ry, rim) {
  g.save();
  const clip = new Path2D();
  clip.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  g.clip(clip);
  if (rim) { g.fillStyle = rim; g.fill(clip); }
  // the face oval is a bit taller than wide; fill the head without stretching it much
  const s = Math.max((rx * 2) / FACE_W, (ry * 2) / FACE_H) * 1.04;
  g.drawImage(face, (-FACE_W * s) / 2, (-FACE_H * s) / 2, FACE_W * s, FACE_H * s);
  if (rim) {
    const grad = g.createRadialGradient(0, 0, Math.min(rx, ry) * 0.62, 0, 0, Math.max(rx, ry));
    grad.addColorStop(0, withAlpha(rim, 0));
    grad.addColorStop(1, withAlpha(rim, 1));
    g.globalAlpha = 0.7;
    g.fillStyle = grad;
    g.fill(clip);
  }
  g.restore();
}

let colorCtx = null;
/** Any CSS color with a new alpha, so gradients fade without a grey fringe. */
export function withAlpha(color, a) {
  colorCtx ||= document.createElement('canvas').getContext('2d');
  colorCtx.fillStyle = '#000';
  colorCtx.fillStyle = color;
  const v = colorCtx.fillStyle; // '#rrggbb' or 'rgba(r, g, b, a)'
  if (v[0] === '#') return `rgba(${parseInt(v.slice(1, 3), 16)},${parseInt(v.slice(3, 5), 16)},${parseInt(v.slice(5, 7), 16)},${a})`;
  const [r, g, b] = v.match(/[\d.]+/g);
  return `rgba(${r},${g},${b},${a})`;
}
