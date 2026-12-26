// V_24: weapon icons and voxel models from the pixel sprites in world3d-gun-sprite.js.
// Icons: the sprite drawn twice (a darker copy offset down-right for voxel depth, then the face).
// Models: every pixel becomes a column of voxels; only exposed faces are built, with the face
// shading baked into vertex colours (Pixel Gun 3D look). Glowing pixels go in an unlit mesh.

import * as THREE from '../vendor/three.module.min.js';
import { gunSprite, shade } from './world3d-gun-sprite.js?v=124';

const SPRITES = new Map();
const ICONS = new Map();
const LEN = { backup: 0.5, primary: 0.85, sniper: 1.1, heavy: 1.0, melee: 1.0, special: 0.9 };

export function spriteOf(w) {
  if (!SPRITES.has(w.id)) SPRITES.set(w.id, gunSprite(w));
  return SPRITES.get(w.id);
}

/** A canvas with the gun icon (cached as a data URL). px = canvas pixels per sprite pixel. */
export function gunIconCanvas(w, px = 4) {
  const s = spriteOf(w);
  const off = Math.max(1, Math.round(px * 0.6));
  const cv = document.createElement('canvas');
  cv.width = s.w * px + off;
  cv.height = s.h * px + off;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let pass = 0; pass < 2; pass++) {
    const o = pass === 0 ? off : 0;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const p = s.cells[y][x];
      if (!p) continue;
      ctx.fillStyle = pass === 0 ? (p.outline ? p.c : shade(p.c, -0.5)) : p.c;
      ctx.fillRect(x * px + o, y * px + o, px, px);
    }
  }
  return cv;
}

export function gunIconUrl(w, px = 4) {
  const key = `${w.id}@${px}`;
  if (!ICONS.has(key)) ICONS.set(key, gunIconCanvas(w, px).toDataURL());
  return ICONS.get(key);
}

let SOLID_MAT = null;
let GLOW_MAT = null;
const FACE = [
  // dir, neighbour step, face shade, 4 corners (unit cube, x right, y up, z out of the sprite)
  { n: [1, 0, 0], k: 0.86 }, { n: [-1, 0, 0], k: 0.86 },
  { n: [0, 1, 0], k: 1.08 }, { n: [0, -1, 0], k: 0.68 },
  { n: [0, 0, 1], k: 1.0 }, { n: [0, 0, -1], k: 1.0 },
];

function pushQuad(arr, col, pts, k) {
  const [a, b, c, d] = pts;
  for (const p of [a, b, c, a, c, d]) arr.pos.push(p[0], p[1], p[2]);
  const cr = Math.min(1, col.r * k); const cg = Math.min(1, col.g * k); const cb = Math.min(1, col.b * k);
  for (let i = 0; i < 6; i++) arr.col.push(cr, cg, cb);
}

/**
 * Build the voxel model. The barrel points along +z, up is +y; the origin sits on the grip.
 * Returns a Group (two meshes: solid and glow) or null for the bare fist.
 */
export function buildGunModel(w) {
  if (w.id === 'punch') return null;
  if (!SOLID_MAT) {
    SOLID_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    SOLID_MAT.userData.shared = true;
    GLOW_MAT.userData.shared = true;
  }
  // V_62: one geometry set per weapon, shared by every copy (the player's hand, friends, NPCs,
  // shop previews). Gun swaps used to build new GPU buffers each time and never free them.
  let geo = GUN_GEO.get(w.id);
  if (!geo) { geo = gunGeometry(w); GUN_GEO.set(w.id, geo); }
  const g = new THREE.Group();
  for (const [part, mat] of [[geo.solid, SOLID_MAT], [geo.glow, GLOW_MAT]]) {
    if (!part) continue;
    const m = new THREE.Mesh(part, mat);
    m.castShadow = false;
    g.add(m);
  }
  g.userData.voxel = geo.vox;
  g.userData.tris = geo.tris;
  // the bolt weapons fire from the orb / muzzle
  const tip = new THREE.Object3D();
  tip.position.set(0, 0, geo.tipZ);
  g.add(tip);
  g.userData.tip = tip;
  return g;
}

/** Shared voxel geometry per weapon id (built once, never disposed). */
const GUN_GEO = new Map();

function gunGeometry(w) {
  const s = spriteOf(w);
  let minX = s.w; let maxX = 0;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.cells[y][x]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  const vox = (LEN[w.cat] || 0.8) / Math.max(8, maxX - minX + 1);
  const solid = { pos: [], col: [] };
  const glow = { pos: [], col: [] };
  const col = new THREE.Color();
  const cell = (x, y) => (y >= 0 && y < s.h && x >= 0 && x < s.w ? s.cells[y][x] : null);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const p = s.cells[y][x];
    if (!p) continue;
    col.set(p.c);
    const tgt = p.glow ? glow : solid;
    // model space: sprite x -> +z (forward), sprite y -> -y (up), depth -> x
    const z0 = x - s.hold.x; const z1 = z0 + 1;
    const y1 = s.hold.y - y; const y0 = y1 - 1;
    const hx = p.d / 2;
    const nb = { 4: cell(x, y - 1), 5: cell(x, y + 1), 2: cell(x + 1, y), 3: cell(x - 1, y) };
    // up (+y) = sprite y-1, down = y+1, forward (+z) = x+1, back = x-1
    const exposed = (q) => !q || q.d < p.d;
    if (exposed(nb[4])) pushQuad(tgt, col, [[-hx, y1, z0], [-hx, y1, z1], [hx, y1, z1], [hx, y1, z0]], FACE[2].k);
    if (exposed(nb[5])) pushQuad(tgt, col, [[-hx, y0, z0], [hx, y0, z0], [hx, y0, z1], [-hx, y0, z1]], FACE[3].k);
    if (exposed(nb[2])) pushQuad(tgt, col, [[-hx, y0, z1], [hx, y0, z1], [hx, y1, z1], [-hx, y1, z1]], FACE[0].k);
    if (exposed(nb[3])) pushQuad(tgt, col, [[-hx, y0, z0], [-hx, y1, z0], [hx, y1, z0], [hx, y0, z0]], FACE[1].k);
    pushQuad(tgt, col, [[hx, y0, z0], [hx, y1, z0], [hx, y1, z1], [hx, y0, z1]], FACE[4].k);
    pushQuad(tgt, col, [[-hx, y0, z0], [-hx, y0, z1], [-hx, y1, z1], [-hx, y1, z0]], FACE[5].k);
  }
  const out = { solid: null, glow: null, vox, tris: (solid.pos.length + glow.pos.length) / 9, tipZ: (maxX - s.hold.x) * vox };
  for (const [key, arr] of [['solid', solid], ['glow', glow]]) {
    if (!arr.pos.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(arr.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(arr.col, 3));
    geo.computeVertexNormals();
    geo.scale(vox, vox, vox);
    geo.userData.shared = true;
    out[key] = geo;
  }
  return out;
}
