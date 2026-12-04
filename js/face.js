// Face loading, auto-detection (MediaPipe, loaded only when needed) and the manual crop tool.

const MP_VERSION = '1.3.0';
const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL_URL = new URL('../models/blaze_face_short_range.tflite', import.meta.url).href;

export const FACE_W = 260;
export const FACE_H = 320;
const FACE_ASPECT = FACE_H / FACE_W;
const MAX_SRC = 1400; // downscale huge photos

let detectorPromise = null;

function getDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const { FilesetResolver, FaceDetector } = await import(`${MP_BASE}/vision_bundle.mjs`);
      const fileset = await FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
      return FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.45,
      });
    })().catch((err) => {
      detectorPromise = null; // allow a retry later
      throw err;
    });
  }
  return detectorPromise;
}

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

/** Returns face boxes [{x,y,w,h,score}] in source pixels, biggest first. Throws if detection is unavailable. */
export async function detectFaces(source) {
  const detector = await withTimeout(getDetector(), 25000);
  const { detections } = detector.detect(source);
  return detections
    .filter((d) => d.boundingBox)
    .map((d) => ({
      x: d.boundingBox.originX,
      y: d.boundingBox.originY,
      w: d.boundingBox.width,
      h: d.boundingBox.height,
      score: d.categories?.[0]?.score ?? 0,
    }))
    .sort((a, b) => b.w * b.h - a.w * a.h);
}

/** Load a File into a canvas (downscaled, orientation applied by the browser). */
export async function fileToCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not read that image'));
      i.src = url;
    });
    const scale = Math.min(1, MAX_SRC / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Turn a detected face box into a crop ellipse that also grabs some hair and chin. */
export function boxToEllipse(box) {
  const rx = box.w * 0.72;
  return { cx: box.x + box.w / 2, cy: box.y + box.h * 0.42, rx, ry: rx * FACE_ASPECT };
}

export function defaultEllipse(src) {
  const rx = Math.min(src.width, src.height / FACE_ASPECT) * 0.3;
  return { cx: src.width / 2, cy: src.height * 0.42, rx, ry: rx * FACE_ASPECT };
}

/** Cut the ellipse out of the source into a transparent FACE_W x FACE_H canvas. */
export function cutFace(src, e) {
  const c = document.createElement('canvas');
  c.width = FACE_W;
  c.height = FACE_H;
  const g = c.getContext('2d');
  g.save();
  g.beginPath();
  g.ellipse(FACE_W / 2, FACE_H / 2, FACE_W / 2 - 1, FACE_H / 2 - 1, 0, 0, Math.PI * 2);
  g.clip();
  g.drawImage(src, e.cx - e.rx, e.cy - e.ry, e.rx * 2, e.ry * 2, 0, 0, FACE_W, FACE_H);
  g.restore();
  return c;
}

/** Average color of the middle of the face, used to tint hands and legs. */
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

/** A built-in goofy cartoon face so people can play before uploading anyone. */
export function demoFace() {
  const c = document.createElement('canvas');
  c.width = FACE_W;
  c.height = FACE_H;
  const g = c.getContext('2d');
  const W = FACE_W, H = FACE_H;
  g.lineWidth = 6;
  g.strokeStyle = '#1b1b1b';
  // head
  g.fillStyle = '#f4c08f';
  g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 4, H / 2 - 4, 0, 0, Math.PI * 2); g.fill();
  // hair tuft
  g.fillStyle = '#3a2416';
  g.beginPath();
  g.moveTo(W * 0.22, H * 0.22);
  for (let i = 0; i <= 8; i++) g.lineTo(W * (0.22 + i * 0.07), H * (i % 2 ? 0.05 : 0.17));
  g.quadraticCurveTo(W * 0.5, H * 0.3, W * 0.22, H * 0.22);
  g.fill();
  // unibrow
  g.lineWidth = 12; g.lineCap = 'round';
  g.beginPath(); g.moveTo(W * 0.25, H * 0.36); g.quadraticCurveTo(W * 0.5, H * 0.29, W * 0.75, H * 0.36); g.stroke();
  // googly eyes
  g.lineWidth = 5;
  [[0.35, 0.47, 30, 0.04, 0.03], [0.66, 0.46, 24, -0.02, 0.05]].forEach(([x, y, r, px, py]) => {
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(W * x, H * y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#111';
    g.beginPath(); g.arc(W * (x + px), H * (y + py), r * 0.45, 0, Math.PI * 2); g.fill();
  });
  // nose
  g.fillStyle = '#e59a6c';
  g.beginPath(); g.ellipse(W * 0.5, H * 0.6, 20, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  // mustache
  g.fillStyle = '#3a2416';
  g.beginPath();
  g.moveTo(W * 0.5, H * 0.66);
  g.bezierCurveTo(W * 0.38, H * 0.62, W * 0.26, H * 0.7, W * 0.24, H * 0.74);
  g.bezierCurveTo(W * 0.34, H * 0.71, W * 0.44, H * 0.73, W * 0.5, H * 0.7);
  g.bezierCurveTo(W * 0.56, H * 0.73, W * 0.66, H * 0.71, W * 0.76, H * 0.74);
  g.bezierCurveTo(W * 0.74, H * 0.7, W * 0.62, H * 0.62, W * 0.5, H * 0.66);
  g.fill();
  // smug smile
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(W * 0.38, H * 0.8); g.quadraticCurveTo(W * 0.55, H * 0.86, W * 0.66, H * 0.77); g.stroke();
  return c;
}

/**
 * Interactive crop: drag to move the ellipse, slider / wheel / pinch to resize,
 * tap a detected face box to jump to it.
 */
export class CropTool {
  constructor(canvas, zoomInput) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.zoom = zoomInput;
    this.src = null;
    this.ellipse = null;
    this.boxes = [];
    this.pointers = new Map();
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => canvas.addEventListener(t, (e) => this.up(e)));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.resize(e.deltaY < 0 ? 1.06 : 1 / 1.06);
    }, { passive: false });
    zoomInput.addEventListener('input', () => {
      if (!this.ellipse) return;
      this.ellipse.rx = this.maxRx() * Number(zoomInput.value);
      this.ellipse.ry = this.ellipse.rx * FACE_ASPECT;
      this.draw();
    });
  }

  maxRx() { return Math.min(this.src.width, this.src.height / FACE_ASPECT) * 0.6; }

  load(src, boxes = []) {
    this.src = src;
    this.boxes = boxes;
    this.ellipse = boxes.length ? boxToEllipse(boxes[0]) : defaultEllipse(src);
    this.fit();
    this.syncZoom();
    this.draw();
  }

  setBoxes(boxes) {
    this.boxes = boxes;
    if (boxes.length) { this.ellipse = boxToEllipse(boxes[0]); this.syncZoom(); }
    this.draw();
  }

  syncZoom() { this.zoom.value = String(Math.min(1, Math.max(0.05, this.ellipse.rx / this.maxRx()))); }

  fit() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
    this.scale = Math.min(this.canvas.width / this.src.width, this.canvas.height / this.src.height);
    this.ox = (this.canvas.width - this.src.width * this.scale) / 2;
    this.oy = (this.canvas.height - this.src.height * this.scale) / 2;
    this.dpr = dpr;
  }

  toSrc(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * this.dpr;
    const y = (e.clientY - rect.top) * this.dpr;
    return { x: (x - this.ox) / this.scale, y: (y - this.oy) / this.scale };
  }

  resize(f) {
    const e = this.ellipse;
    e.rx = Math.min(this.maxRx(), Math.max(12, e.rx * f));
    e.ry = e.rx * FACE_ASPECT;
    this.syncZoom();
    this.draw();
  }

  down(e) {
    if (!this.src) return;
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.toSrc(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 1) {
      const hit = this.boxes.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      const inEllipse = ((p.x - this.ellipse.cx) / this.ellipse.rx) ** 2 + ((p.y - this.ellipse.cy) / this.ellipse.ry) ** 2 <= 1;
      if (hit && !inEllipse) { this.ellipse = boxToEllipse(hit); this.syncZoom(); }
      this.drag = { start: p, cx: this.ellipse.cx, cy: this.ellipse.cy };
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), rx: this.ellipse.rx };
      this.drag = null;
    }
    this.draw();
  }

  move(e) {
    if (!this.pointers.has(e.pointerId)) return;
    const p = this.toSrc(e);
    this.pointers.set(e.pointerId, p);
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.ellipse.rx = this.pinch.rx;
      this.resize(d / this.pinch.dist);
    } else if (this.drag) {
      this.ellipse.cx = this.drag.cx + (p.x - this.drag.start.x);
      this.ellipse.cy = this.drag.cy + (p.y - this.drag.start.y);
      this.draw();
    }
  }

  up(e) {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (!this.pointers.size) this.drag = null;
  }

  draw() {
    if (!this.src) return;
    const { g, canvas, scale, ox, oy } = this;
    const e = this.ellipse;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(this.src, ox, oy, this.src.width * scale, this.src.height * scale);
    // dim outside the ellipse
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath();
    g.rect(0, 0, canvas.width, canvas.height);
    g.ellipse(ox + e.cx * scale, oy + e.cy * scale, e.rx * scale, e.ry * scale, 0, 0, Math.PI * 2);
    g.fill('evenodd');
    g.restore();
    // detected boxes
    g.lineWidth = 2 * this.dpr;
    g.setLineDash([6 * this.dpr, 5 * this.dpr]);
    g.strokeStyle = '#7CFC00';
    this.boxes.forEach((b, i) => {
      g.strokeRect(ox + b.x * scale, oy + b.y * scale, b.w * scale, b.h * scale);
      g.fillStyle = '#7CFC00';
      g.font = `${14 * this.dpr}px sans-serif`;
      g.fillText(`#${i + 1}`, ox + b.x * scale + 4, oy + b.y * scale - 6);
    });
    g.setLineDash([]);
    g.lineWidth = 4 * this.dpr;
    g.strokeStyle = '#ffeb3b';
    g.beginPath();
    g.ellipse(ox + e.cx * scale, oy + e.cy * scale, e.rx * scale, e.ry * scale, 0, 0, Math.PI * 2);
    g.stroke();
  }

  result() { return cutFace(this.src, this.ellipse); }
}
