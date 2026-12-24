// Merge many small facade pieces into ONE indexed mesh with vertex colors, plus ONE ink-outline
// LineSegments (V_16). A building's windows, frames, shutters and roof clutter then cost 2 draw calls.
import * as THREE from '../vendor/three.module.min.js';
import { runNow } from './world3d-slices.js?v=112';

/** A five-pointed star, 1 m wide and thick, that faces along z (V_96). */
function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.21 : 0.5;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}

/** The shapes a piece can have: box, cylinder (also lying: 'cx', 'co'), and since V_96 a cone and a star. */
const SHAPES = {
  b: [() => new THREE.BoxGeometry(1, 1, 1), 24],
  c: [() => new THREE.CylinderGeometry(0.5, 0.5, 1, 10), 35],
  k: [() => new THREE.ConeGeometry(0.5, 1, 10), 40],
  s: [starGeometry, 24],
};
const shapeOf = (kind) => (kind === 'cx' || kind === 'co' ? 'c' : kind);
const TEMPLATES = {};
function template(shape) {
  const kind = shapeOf(shape);
  if (TEMPLATES[kind]) return TEMPLATES[kind];
  const [make, corner] = SHAPES[kind];
  const geo = make();
  const edges = new THREE.EdgesGeometry(geo, corner);
  TEMPLATES[kind] = {
    pos: geo.attributes.position.array,
    nrm: geo.attributes.normal.array,
    uv: geo.attributes.uv.array,
    index: geo.index.array,
    edges: edges.attributes.position.array,
  };
  geo.dispose();
  edges.dispose();
  return TEMPLATES[kind];
}

/** Puts pieces around a spot that is turned by `yaw`. */
export const around = (list, spot) => {
  const c = Math.cos(spot.yaw || 0);
  const s = Math.sin(spot.yaw || 0);
  return (shape, x, y, z, sx, sy, sz, color, turn = 0) => list.push([shape, spot.x + x * c + z * s, y, spot.z - x * s + z * c, sx, sy, sz, color, (spot.yaw || 0) + turn]);
};

const _m = new THREE.Matrix4();
const _rot = new THREE.Matrix4();
const _pre = new THREE.Matrix4();
const _nm = new THREE.Matrix3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();
const _yAxis = new THREE.Vector3(0, 1, 0);

const RGB = new Map(); // colour string -> bytes
function rgb(style) {
  if (!RGB.has(style)) { _c.setStyle(style); RGB.set(style, [_c.r, _c.g, _c.b].map((v) => Math.round(v * 255))); }
  return RGB.get(style);
}

/** Matrix for one piece: [shape, x, y, z, sx, sy, sz, color, rotY]. */
function pieceMatrix(p) {
  const [shape, x, y, z, sx, sy, sz, , rotY = 0] = p;
  _q.setFromAxisAngle(_yAxis, rotY);
  _p.set(x, y, z);
  if (shape === 'cx') {
    // lying along local x: template axis Y → X
    _s.set(sy, sx, sz);
    _pre.makeRotationZ(Math.PI / 2);
  } else if (shape === 'co') {
    // axis out of the wall: template axis Y → Z, then the face turn
    _s.set(sx, sy, sz);
    _pre.makeRotationX(Math.PI / 2);
  } else {
    _s.set(sx, sy, sz);
    _pre.identity();
  }
  _m.makeScale(_s.x, _s.y, _s.z);
  _m.premultiply(_pre);
  _rot.makeRotationFromQuaternion(_q);
  _m.premultiply(_rot);
  _m.setPosition(_p);
  return _m;
}

/**
 * Build merged geometry for a list of pieces.
 * @param {Array} pieces
 * @param {{ outlines?: boolean, minOutline?: number }} opts
 * @returns {{ geometry: THREE.BufferGeometry, edges: THREE.BufferGeometry|null }}
 */
export const mergePieces = (pieces, opts) => runNow(mergeWork(pieces, opts));

/** V_93: the same in steps of 32 pieces (world3d-slices.js). */
export function* mergeWork(pieces, { outlines = true, minOutline = 0.3 } = {}) {
  let vCount = 0;
  let iCount = 0;
  let eCount = 0;
  for (const p of pieces) {
    const t = template(p[0]);
    vCount += t.pos.length / 3;
    iCount += t.index.length;
    if (outlines && Math.max(p[4], p[5], p[6]) >= minOutline) eCount += t.edges.length / 3;
  }
  const pos = new Float32Array(vCount * 3);
  const nrm = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const col = new Uint8Array(vCount * 3);
  const idx = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
  const epos = eCount ? new Float32Array(eCount * 3) : null;

  // V_88: plain numbers instead of a Vector3 per corner: a house near you is built in the middle of a drive.
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const place = (e, from, k, to, at) => {
    const x = from[k]; const y = from[k + 1]; const z = from[k + 2];
    to[at] = e[0] * x + e[4] * y + e[8] * z + e[12];
    to[at + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    to[at + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  };
  let vo = 0;
  let io = 0;
  let eo = 0;
  let step = 0;
  for (const p of pieces) {
    if (++step % 32 === 0) yield;
    const t = template(p[0]);
    const m = pieceMatrix(p);
    const e = m.elements;
    const q = _nm.getNormalMatrix(m).elements;
    const [r, g, bl] = rgb(p[7]);
    const n = t.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const at = (vo + i) * 3;
      place(e, t.pos, i * 3, pos, at);
      for (let c = 0; c < 3; c++) { const v = pos[at + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
      const x = t.nrm[i * 3]; const y = t.nrm[i * 3 + 1]; const z = t.nrm[i * 3 + 2];
      const nx = q[0] * x + q[3] * y + q[6] * z; const ny = q[1] * x + q[4] * y + q[7] * z; const nz = q[2] * x + q[5] * y + q[8] * z;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nrm[at] = nx / len; nrm[at + 1] = ny / len; nrm[at + 2] = nz / len;
      uv[(vo + i) * 2] = t.uv[i * 2]; uv[(vo + i) * 2 + 1] = t.uv[i * 2 + 1];
      col[at] = r; col[at + 1] = g; col[at + 2] = bl;
    }
    for (let i = 0; i < t.index.length; i++) idx[io + i] = t.index[i] + vo;
    vo += n;
    io += t.index.length;
    if (epos && Math.max(p[4], p[5], p[6]) >= minOutline) {
      for (let i = 0; i < t.edges.length; i += 3, eo += 3) place(e, t.edges, i, epos, eo);
    }
  }
  // A ball around the box of all corners: a little loose, and no second and third walk over them.
  const ball = () => new THREE.Sphere(
    new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2),
    Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2,
  );

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  geometry.setIndex(new THREE.BufferAttribute(idx, 1));
  geometry.boundingSphere = ball();

  let edges = null;
  if (epos) {
    edges = new THREE.BufferGeometry();
    edges.setAttribute('position', new THREE.BufferAttribute(epos, 3));
    edges.boundingSphere = ball();
  }
  return { geometry, edges };
}
