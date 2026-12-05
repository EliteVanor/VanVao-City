// Landmark-based face fitting ("face swap" onto a head shape).
// 1. The 478 MediaPipe landmarks of the friend's face (precomputed, assets/friend-landmarks.json)
//    plus two rings outside the face are triangulated.
// 2. Each point is moved radially so the face outline lands on the target head's ellipse:
//    a light morph that keeps his proportions but makes the face fill the head.
// 3. The photo is warped triangle by triangle (affine) onto the new points.
// 4. For animals, his skin is recolored to the fur (shading kept), eyes and mouth stay natural,
//    and the edge fades into the fur. Everything is rendered once into a canvas.

// MediaPipe Face Mesh landmark indices.
export const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
export const LEFT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
export const RIGHT_EYE = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
export const LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const RINGS = [1.3, 1.7]; // extra point rings outside the face outline (forehead, hair, ears)

// ---------- pure geometry (unit tested) ----------

/** Delaunay triangulation (Bowyer-Watson). points: [[x,y]]. Returns [[i,j,k]]. */
export function delaunay(points) {
  const n = points.length;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  const d = Math.max(maxX - minX, maxY - minY) * 20 || 1;
  const mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
  const pts = [...points, [mx - d, my - d], [mx + d, my - d], [mx, my + d]];
  const circum = (a, b, c) => {
    const [ax, ay] = pts[a], [bx, by] = pts[b], [cx, cy] = pts[c];
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(D) < 1e-12) return { x: 0, y: 0, r2: Infinity };
    const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
    const x = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / D;
    const y = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / D;
    return { x, y, r2: (ax - x) ** 2 + (ay - y) ** 2 };
  };
  let tris = [{ v: [n, n + 1, n + 2], c: circum(n, n + 1, n + 2) }];
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[i];
    const bad = [], keep = [];
    for (const t of tris) ((px - t.c.x) ** 2 + (py - t.c.y) ** 2 < t.c.r2 ? bad : keep).push(t);
    const edges = new Map();
    for (const t of bad) {
      for (let e = 0; e < 3; e++) {
        const a = t.v[e], b = t.v[(e + 1) % 3];
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        edges.set(key, edges.has(key) ? null : [a, b]);
      }
    }
    for (const e of edges.values()) if (e) keep.push({ v: [e[0], e[1], i], c: circum(e[0], e[1], i) });
    tris = keep;
  }
  return tris.filter((t) => t.v.every((k) => k < n)).map((t) => t.v);
}

/** Centroid of the face outline and its radius at any angle (the outline is star-shaped). */
export function ovalProfile(pts) {
  const oval = FACE_OVAL.map((i) => pts[i]);
  const cx = oval.reduce((s, p) => s + p[0], 0) / oval.length;
  const cy = oval.reduce((s, p) => s + p[1], 0) / oval.length;
  const polar = oval.map(([x, y]) => ({ a: Math.atan2(y - cy, x - cx), r: Math.hypot(x - cx, y - cy) })).sort((p, q) => p.a - q.a);
  const radiusAt = (a) => {
    for (let i = 0; i < polar.length; i++) {
      const p = polar[i], q = polar[(i + 1) % polar.length];
      let qa = q.a;
      if (i === polar.length - 1) qa += Math.PI * 2;
      let aa = a;
      if (aa < p.a) aa += Math.PI * 2;
      if (aa >= p.a && aa <= qa) {
        const t = (aa - p.a) / (qa - p.a || 1);
        return p.r + (q.r - p.r) * t;
      }
    }
    return polar[0].r;
  };
  return { cx, cy, radiusAt };
}

/** Source mesh points: the landmarks (pixels) plus rings outside the face outline. */
export function meshPoints(landmarks, w, h) {
  const pts = landmarks.map(([x, y]) => [x * w, y * h]);
  const { cx, cy } = ovalProfile(pts);
  const out = [...pts];
  for (const k of RINGS) {
    for (const i of FACE_OVAL) {
      const [x, y] = pts[i];
      out.push([cx + (x - cx) * k, cy + (y - cy) * k]);
    }
  }
  return out;
}

/**
 * Light morph: move every point radially so the face outline lands on an ellipse
 * (rx * fill, ry * fill) centred at (ox, oy). Proportions inside the face are kept.
 */
export function fitToEllipse(points, landmarkCount, { ox, oy, rx, ry, fill = 0.9, earStretch = 1, forehead = 1 }) {
  const { cx, cy, radiusAt } = ovalProfile(points.slice(0, landmarkCount));
  return points.map(([x, y]) => {
    const dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx);
    const ro = radiusAt(a) || 1;
    const ex = Math.cos(a), ey = Math.sin(a);
    const re = 1 / Math.sqrt((ex * ex) / (rx * rx) + (ey * ey) / (ry * ry)); // ellipse radius at angle a
    // MediaPipe's outline stops below the hairline. forehead = hairline radius / outline radius at
    // the top: the fit shrinks toward the top so the hairline, not the outline, meets the head.
    const up = Math.max(0, -ey) ** 2;
    const k = (re * fill) / (ro * (1 + (forehead - 1) * up));
    const r = Math.hypot(dx, dy);
    // earStretch > 1 stretches what lies beyond the face outline sideways (the ears), so they
    // reach past the head. It fades out toward the top and bottom, so hair and chin keep their shape.
    const out = 1 + (earStretch - 1) * Math.abs(ex) ** 6;
    const rr = r <= ro ? r * k : (ro + (r - ro) * out) * k;
    return [ox + ex * rr, oy + ey * rr];
  });
}

// ---------- rendering ----------

/** Warp `img` from src triangles to dst triangles on ctx (affine per triangle, slightly inflated to hide seams). */
export function warpTriangles(g, img, src, dst, tris) {
  for (const [i, j, k] of tris) {
    const [x0, y0] = src[i], [x1, y1] = src[j], [x2, y2] = src[k];
    let [u0, v0] = dst[i], [u1, v1] = dst[j], [u2, v2] = dst[k];
    const det = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
    if (Math.abs(det) < 1e-6) continue;
    // inflate the destination triangle by ~0.7px around its centroid for the clip
    const mx = (u0 + u1 + u2) / 3, my = (v0 + v1 + v2) / 3;
    const grow = (u, v) => { const l = Math.hypot(u - mx, v - my) || 1; return [u + ((u - mx) / l) * 0.7, v + ((v - my) / l) * 0.7]; };
    const [c0, c1, c2] = [grow(u0, v0), grow(u1, v1), grow(u2, v2)];
    // affine matrix mapping source pixel coords to destination coords
    const a = (u0 * (y1 - y2) + u1 * (y2 - y0) + u2 * (y0 - y1)) / det;
    const b = (v0 * (y1 - y2) + v1 * (y2 - y0) + v2 * (y0 - y1)) / det;
    const c = (u0 * (x2 - x1) + u1 * (x0 - x2) + u2 * (x1 - x0)) / det;
    const d = (v0 * (x2 - x1) + v1 * (x0 - x2) + v2 * (x1 - x0)) / det;
    const e = (u0 * (x1 * y2 - x2 * y1) + u1 * (x2 * y0 - x0 * y2) + u2 * (x0 * y1 - x1 * y0)) / det;
    const f = (v0 * (x1 * y2 - x2 * y1) + v1 * (x2 * y0 - x0 * y2) + v2 * (x0 * y1 - x1 * y0)) / det;
    g.save();
    g.beginPath(); g.moveTo(c0[0], c0[1]); g.lineTo(c1[0], c1[1]); g.lineTo(c2[0], c2[1]); g.closePath();
    g.clip();
    g.transform(a, b, c, d, e, f);
    g.drawImage(img, 0, 0);
    g.restore();
  }
}

function polygon(g, pts, idx) {
  g.beginPath();
  idx.forEach((i, n) => (n ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1])));
  g.closePath();
}

let colorCtx = null;
function parseColor(c) {
  if (!colorCtx) {
    const el = document.createElement('canvas');
    el.width = el.height = 1;
    colorCtx = el.getContext('2d');
  }
  colorCtx.fillStyle = c;
  const v = colorCtx.fillStyle;
  if (v[0] === '#') return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
  return v.match(/[\d.]+/g).slice(0, 3).map(Number);
}

/**
 * Prepare a face once: the photo with its red backdrop keyed out (outside the face only),
 * the mesh, and its triangles. landmarks: [[x,y]] normalized to the photo.
 */
export function prepareFace(photo, landmarks) {
  const w = photo.naturalWidth || photo.width, h = photo.naturalHeight || photo.height;
  const src = document.createElement('canvas');
  src.width = w; src.height = h;
  const g = src.getContext('2d', { willReadFrequently: true });
  g.drawImage(photo, 0, 0);
  const points = meshPoints(landmarks, w, h);
  // protect the face itself (red lips) from the key
  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const mg = mask.getContext('2d', { willReadFrequently: true });
  polygon(mg, points, FACE_OVAL);
  mg.fill();
  try {
    const img = g.getImageData(0, 0, w, h), m = mg.getImageData(0, 0, w, h).data, d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (m[i + 3] > 0) continue;
      const red = d[i] - Math.max(d[i + 1], d[i + 2]);
      const k = Math.min(1, Math.max(0, (red - 105) / 45));
      if (k <= 0) continue;
      d[i + 3] = Math.round(d[i + 3] * (1 - k));
      const cap = Math.max(d[i + 1], d[i + 2]) + 40;
      if (d[i] > cap) d[i] = Math.round(d[i] - (d[i] - cap) * Math.min(1, k * 2));
    }
    g.putImageData(img, 0, 0);
  } catch { /* tainted: keep */ }
  return { src, points, landmarkCount: landmarks.length, tris: delaunay(points) };
}

/** Average color of the cheeks and forehead (his skin), from the photo. */
export function sampleSkin(prep) {
  const g = prep.src.getContext('2d', { willReadFrequently: true });
  const P = prep.points;
  let r = 0, gg = 0, b = 0, n = 0;
  for (const i of [50, 280, 151, 9, 205, 425]) { // cheeks, forehead, mid-forehead
    const d = g.getImageData(Math.round(P[i][0]) - 4, Math.round(P[i][1]) - 4, 8, 8).data;
    for (let j = 0; j < d.length; j += 4) { r += d[j]; gg += d[j + 1]; b += d[j + 2]; n++; }
  }
  return [r / n, gg / n, b / n];
}

/**
 * Render the friend's face fitted to a head of size W x H (ellipse filling the canvas).
 * opts.fill: how much of the head the face outline covers (rest is forehead/hair or fur).
 * opts.fur: recolor the skin to this color and fade the outside into it (animals).
 * opts.behind: color behind keyed-out parts (his skin tone for the human head).
 */
export function renderHead(prep, W, H, { fill = 0.84, fur = null, behind = null } = {}) {
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const g = out.getContext('2d', { willReadFrequently: true });
  const rx = W / 2, ry = H / 2;
  // the oval centroid sits a bit above the face's visual center; nudge it down so eyes sit naturally
  const dst = fitToEllipse(prep.points, prep.landmarkCount, { ox: W / 2, oy: H * 0.53, rx, ry, fill });
  const head = new Path2D();
  head.ellipse(W / 2, H / 2, rx - 1, ry - 1, 0, 0, Math.PI * 2);

  // warp into a layer
  const layer = document.createElement('canvas');
  layer.width = W; layer.height = H;
  const lg = layer.getContext('2d', { willReadFrequently: true });
  lg.imageSmoothingQuality = 'high';
  warpTriangles(lg, prep.src, prep.points, dst, prep.tris);

  if (fur) {
    recolorSkin(lg, layer, dst, prep, fur);
    // hair, ears and neck stay; only the red backdrop was keyed out, so the fur shows there
    g.save(); g.clip(head);
    g.fillStyle = fur; g.fill(head);
    g.drawImage(layer, 0, 0);
    g.restore();
  } else {
    g.save(); g.clip(head);
    if (behind) { g.fillStyle = behind; g.fill(head); }
    g.drawImage(layer, 0, 0);
    g.restore();
  }
  return out;
}

const EAR_SIDES = [[234, 93], [454, 323]]; // face edge at ear height and just below, left and right

/**
 * The game head: ONE warp of the whole head, with his face outline exactly on the head ellipse.
 * Split in two canvases so the bruise code keeps working on a plain W x H face:
 * - face: inside the head ellipse (W x H). His face fills it edge to edge.
 * - outside: what reaches past the ellipse, his hair on top and his ears, with an ink outline
 *   baked in. It is W + 2*padX wide and H + padTop tall: draw it centered on the head,
 *   padX wider on each side and padTop higher.
 * Nothing is drawn twice: each pixel of the warped head lands in exactly one of the two.
 */
export function renderHeadWithEars(prep, W, H, { fill = 1, padX = W * 0.2, padTop = H * 0.3, earStretch = 1.3, forehead = 1.13, band = 1.2, behind = null, ink = '#26221f', lw = W * 0.03 } = {}) {
  const CW = Math.round(W + padX * 2), CH = Math.round(H + padTop), px = (CW - W) / 2, py = CH - H;
  const ox = CW / 2, cy = py + H / 2, oy = py + H * 0.53, rx = W / 2, ry = H / 2;
  const dst = fitToEllipse(prep.points, prep.landmarkCount, { ox, oy, rx, ry, fill, earStretch, forehead });
  const layer = document.createElement('canvas');
  layer.width = CW; layer.height = CH;
  const lg = layer.getContext('2d');
  lg.imageSmoothingQuality = 'high';
  warpTriangles(lg, prep.src, prep.points, dst, prep.tris);

  // face: the ellipse
  const face = document.createElement('canvas');
  face.width = W; face.height = H;
  const fg = face.getContext('2d', { willReadFrequently: true });
  const head = new Path2D();
  head.ellipse(W / 2, H / 2, rx - 1, ry - 1, 0, 0, Math.PI * 2);
  fg.save(); fg.clip(head);
  if (behind) { fg.fillStyle = behind; fg.fill(head); }
  fg.drawImage(layer, -px, -py);
  fg.restore();

  // outside: hair and ears in a short band around the head, down to the ear lobes (not the neck)
  const faceH = dst[152][1] - dst[10][1];
  const neckY = Math.max(...EAR_SIDES.map(([edge, low]) => Math.max(dst[low][1], dst[edge][1]))) + faceH * 0.14;
  const out = document.createElement('canvas');
  out.width = CW; out.height = CH;
  const og = out.getContext('2d', { willReadFrequently: true });
  const mask = document.createElement('canvas');
  mask.width = CW; mask.height = CH;
  const mg = mask.getContext('2d');
  mg.beginPath(); mg.rect(0, 0, CW, neckY); mg.clip();
  mg.beginPath(); mg.ellipse(ox, cy, rx * (band + 0.14), ry * band, 0, 0, Math.PI * 2); mg.fill(); // short cap, not a wig; wider at the sides for the ears
  mg.globalCompositeOperation = 'destination-out';
  mg.beginPath(); mg.ellipse(ox, cy, rx * 0.97, ry * 0.97, 0, 0, Math.PI * 2); mg.fill(); // tuck under the outline
  og.drawImage(layer, 0, 0);
  og.globalCompositeOperation = 'destination-in';
  og.drawImage(mask, 0, 0);
  og.globalCompositeOperation = 'source-over';
  try { // drop faint keyed leftovers so the outline follows hair and ears, not the backdrop haze
    const img = og.getImageData(0, 0, CW, CH), d = img.data;
    const earTop = Math.min(...EAR_SIDES.map(([edge]) => dst[edge][1])) - faceH * 0.02;
    for (let i = 0; i < d.length; i += 4) {
      // red fringe from the backdrop on the hair edge (above the ears only: lit ear skin is red too)
      const red = d[i] - Math.max(d[i + 1], d[i + 2]);
      const fringe = (i / 4 / CW) < earTop ? red > 85 : red > 140;
      d[i + 3] = d[i + 3] < 110 || fringe ? 0 : 255;
      if (red > 40 && d[i] < 85) d[i] = Math.max(d[i + 1], d[i + 2]) + 10; // near-black reddish hair edge -> hair (ears are brighter)
    }
    og.putImageData(img, 0, 0);
  } catch { /* tainted: keep */ }
  const outside = document.createElement('canvas');
  outside.width = CW; outside.height = CH;
  const eg = outside.getContext('2d');
  const sil = document.createElement('canvas');
  sil.width = CW; sil.height = CH;
  const sg = sil.getContext('2d');
  sg.drawImage(out, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = ink; sg.fillRect(0, 0, CW, CH);
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) eg.drawImage(sil, Math.cos(a) * lw, Math.sin(a) * lw);
  eg.drawImage(out, 0, 0);
  return { face, outside };
}

/** Turn skin into fur color while keeping light and shadow. Eyes, mouth, glasses, hair are kept. */
function recolorSkin(lg, layer, dst, prep, fur) {
  const W = layer.width, H = layer.height;
  const [fr, fgc, fb] = parseColor(fur);
  const [sr, sg, sb] = sampleSkin(prep);
  const sLum = sr * 0.3 + sg * 0.59 + sb * 0.11;
  // features to keep natural
  const keep = document.createElement('canvas');
  keep.width = W; keep.height = H;
  const kg = keep.getContext('2d', { willReadFrequently: true });
  kg.fillStyle = '#000'; kg.strokeStyle = 'rgba(0,0,0,0.5)'; kg.lineWidth = Math.max(3, W * 0.015);
  for (const idx of [LEFT_EYE, RIGHT_EYE, LIPS]) { polygon(kg, dst, idx); kg.fill(); kg.stroke(); }
  const img = lg.getImageData(0, 0, W, H), d = img.data, km = kg.getImageData(0, 0, W, H).data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const lum = r * 0.3 + gg * 0.59 + b * 0.11;
    // how skin-like this pixel is, by hue: skin runs from red-lit (about 350 deg) to warm (about 40 deg).
    // Grey glasses fail the saturation test, dark hair fails the brightness test.
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx ? (mx - mn) / mx : 0;
    let hue = 0;
    if (mx > mn) hue = mx === r ? 60 * (((gg - b) / (mx - mn)) % 6) : mx === gg ? 60 * ((b - r) / (mx - mn) + 2) : 60 * ((r - gg) / (mx - mn) + 4);
    if (hue > 180) hue -= 360;
    let skin = Math.min(1, Math.max(0, (50 - Math.abs(hue - 15)) / 15)) // full within -20..50 deg
      * Math.min(1, Math.max(0, (sat - 0.12) / 0.1))
      * Math.min(1, Math.max(0, (lum - 40) / 35));
    skin *= 1 - km[i + 3] / 255;
    if (skin <= 0) continue;
    const shade = Math.min(1.3, Math.max(0.45, lum / sLum));
    const k = skin;
    d[i] = r + (Math.min(255, fr * shade) - r) * k;
    d[i + 1] = gg + (Math.min(255, fgc * shade) - gg) * k;
    d[i + 2] = b + (Math.min(255, fb * shade) - b) * k;
  }
  lg.putImageData(img, 0, 0);
}
