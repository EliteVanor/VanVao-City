// Merge many small facade pieces into ONE indexed mesh with vertex colors, plus ONE ink-outline
// LineSegments (V_16). A building's windows, frames, shutters and roof clutter then cost 2 draw calls.
import * as THREE from '../vendor/three.module.min.js';

const TEMPLATES = {};
function template(kind) {
  if (TEMPLATES[kind]) return TEMPLATES[kind];
  const geo = kind === 'b' ? new THREE.BoxGeometry(1, 1, 1) : new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const edges = new THREE.EdgesGeometry(geo, kind === 'b' ? 24 : 35);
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

const _m = new THREE.Matrix4();
const _rot = new THREE.Matrix4();
const _pre = new THREE.Matrix4();
const _nm = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();
const _yAxis = new THREE.Vector3(0, 1, 0);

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
export function mergePieces(pieces, { outlines = true, minOutline = 0.3 } = {}) {
  let vCount = 0;
  let iCount = 0;
  let eCount = 0;
  for (const p of pieces) {
    const t = template(p[0] === 'b' ? 'b' : 'c');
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

  let vo = 0;
  let io = 0;
  let eo = 0;
  for (const p of pieces) {
    const t = template(p[0] === 'b' ? 'b' : 'c');
    const m = pieceMatrix(p);
    _nm.getNormalMatrix(m);
    _c.setStyle(p[7]);
    const r = Math.round(_c.r * 255);
    const g = Math.round(_c.g * 255);
    const bl = Math.round(_c.b * 255);
    const n = t.pos.length / 3;
    for (let i = 0; i < n; i++) {
      _v.fromArray(t.pos, i * 3).applyMatrix4(m);
      pos[(vo + i) * 3] = _v.x; pos[(vo + i) * 3 + 1] = _v.y; pos[(vo + i) * 3 + 2] = _v.z;
      _v.fromArray(t.nrm, i * 3).applyMatrix3(_nm).normalize();
      nrm[(vo + i) * 3] = _v.x; nrm[(vo + i) * 3 + 1] = _v.y; nrm[(vo + i) * 3 + 2] = _v.z;
      uv[(vo + i) * 2] = t.uv[i * 2]; uv[(vo + i) * 2 + 1] = t.uv[i * 2 + 1];
      col[(vo + i) * 3] = r; col[(vo + i) * 3 + 1] = g; col[(vo + i) * 3 + 2] = bl;
    }
    for (let i = 0; i < t.index.length; i++) idx[io + i] = t.index[i] + vo;
    vo += n;
    io += t.index.length;
    if (epos && Math.max(p[4], p[5], p[6]) >= minOutline) {
      const en = t.edges.length / 3;
      for (let i = 0; i < en; i++) {
        _v.fromArray(t.edges, i * 3).applyMatrix4(m);
        epos[eo++] = _v.x; epos[eo++] = _v.y; epos[eo++] = _v.z;
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  geometry.setIndex(new THREE.BufferAttribute(idx, 1));
  geometry.computeBoundingSphere();

  let edges = null;
  if (epos) {
    edges = new THREE.BufferGeometry();
    edges.setAttribute('position', new THREE.BufferAttribute(epos, 3));
    edges.computeBoundingSphere();
  }
  return { geometry, edges };
}
