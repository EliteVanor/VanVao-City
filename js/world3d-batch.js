// V_21: static batching. A building is ~70 small meshes plus ~40 ink outlines, so a phone spent
// thousands of draw calls on the city. This merges a group's static single-material meshes into
// one mesh per material, and all their ink outlines into one line set. Materials are kept, so
// night glow (stored per material) still works. Left alone: multi-material meshes (their
// materials get swapped, e.g. setNear), transparent meshes, sprites, instanced meshes, anything
// with children other than ink, and every subtree in `skip` (detail kits, animated parts).
import * as THREE from '../vendor/three.module.min.js';
import { crayonBytes, crayonArrayMaterial, toArrayUv } from './world3d-crayon-array.js?v=137';
import { nextTask } from './world3d-slices.js?v=137';

function isInkOnly(obj) {
  return obj.children.every((c) => c.isLineSegments && c.userData.ink && c.children.length === 0);
}

/** Can this mesh be merged into its group's batch? */
export function canBatchMesh(obj, { transparent = false, crayonSides = false } = {}) {
  if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh || !obj.visible) return false;
  const m = obj.material;
  if (!m || (Array.isArray(m) ? !(crayonSides && isCrayonMesh(obj)) : ((m.transparent && !transparent) || m.visible === false))) return false;
  const g = obj.geometry;
  if (!g?.attributes?.position || !g.attributes.normal) return false;
  if (g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
  if (obj.userData.noBatch) return false;
  return isInkOnly(obj);
}

/** A `crayon` attribute (V_72: base colour and scribble layer, world3d-crayon-array.js) is kept when every part has it. */
function mergeInto(geos, withUv) {
  let verts = 0;
  let idx = 0;
  for (const g of geos) {
    verts += g.attributes.position.count;
    idx += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(verts * 3);
  const norm = withUv !== null ? new Float32Array(verts * 3) : null;
  const uv = withUv ? new Float32Array(verts * 2) : null;
  const index = new Uint32Array(idx);
  const crayon = geos.every((g) => g.attributes.crayon) ? new Uint8Array(verts * 4) : null;
  let v = 0;
  let i = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    if (crayon) crayon.set(g.attributes.crayon.array.subarray(0, n * 4), v * 4);
    pos.set(g.attributes.position.array.subarray(0, n * 3), v * 3);
    if (norm) norm.set(g.attributes.normal.array.subarray(0, n * 3), v * 3);
    if (uv && g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, n * 2), v * 2);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) index[i + k] = gi[k] + v;
      i += gi.length;
    } else {
      for (let k = 0; k < n; k++) index[i + k] = v + k;
      i += n;
    }
    v += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (norm) out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (crayon) out.setAttribute('crayon', new THREE.BufferAttribute(crayon, 4));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

const NORMAL = new THREE.Matrix3();
const plain = (a) => !a || (!a.isInterleavedBufferAttribute && !a.normalized && a.array instanceof Float32Array);

/** Copy a geometry into `root`'s frame (positions and normals). Interleaved data is flattened. */
export function toRootSpace(geo, matrix) {
  const g = new THREE.BufferGeometry();
  const { position, normal, uv } = geo.attributes;
  // V_130: thousands of shapes go through here while the city opens, so the usual kind is copied without an object per
  // corner. The numbers are the ones of three's own applyMatrix4, to the last bit (a test compares them).
  const quick = plain(position) && plain(normal) && plain(uv);
  for (const [name, a] of [['position', position], ['normal', normal], ['uv', uv]]) {
    if (!a) continue;
    const size = a.count * a.itemSize;
    const flat = quick ? a.array.slice(0, size) : new Float32Array(size);
    if (!quick) {
      for (let k = 0; k < a.count; k++) {
        flat[k * a.itemSize] = a.getX(k);
        if (a.itemSize > 1) flat[k * a.itemSize + 1] = a.getY(k);
        if (a.itemSize > 2) flat[k * a.itemSize + 2] = a.getZ(k);
      }
    }
    g.setAttribute(name, new THREE.BufferAttribute(flat, a.itemSize));
  }
  if (geo.attributes.crayon) g.setAttribute('crayon', geo.attributes.crayon.clone()); // V_72: a merge of merged parts
  if (geo.index) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(geo.index.array), 1));
  if (!quick) return g.applyMatrix4(matrix);
  movePoints(g.attributes.position.array, matrix.elements);
  if (normal) turnNormals(g.attributes.normal.array, NORMAL.getNormalMatrix(matrix).elements);
  return g;
}

function movePoints(p, e) {
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    p[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    p[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    p[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
  }
}

function turnNormals(n, e) {
  for (let i = 0; i < n.length; i += 3) {
    const a = n[i], b = n[i + 1], c = n[i + 2];
    const x = e[0] * a + e[3] * b + e[6] * c;
    const y = e[1] * a + e[4] * b + e[7] * c;
    const z = e[2] * a + e[5] * b + e[8] * c;
    const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    n[i] = x * s; n[i + 1] = y * s; n[i + 2] = z * s;
  }
}

/** The materials a mesh really draws with: [{ mat, start, count }] over its index. */
export function drawSlots(o) {
  if (!Array.isArray(o.material)) return [{ mat: o.material, start: 0, count: Infinity }];
  return o.geometry.groups.map((g) => ({ mat: o.material[g.materialIndex], start: g.start, count: g.count }));
}

/**
 * V_72: can this mesh become part of a crayon array mesh? Also true for a box with a crayon fill per
 * side. A mesh with `userData.swaps` (setNear changes those material slots) stays on its own.
 */
export function isCrayonMesh(o) {
  if (!o.geometry?.attributes?.uv || o.userData.swaps) return false;
  if (!Array.isArray(o.material)) return Boolean(o.geometry.attributes.crayon || crayonBytes(o.material));
  return Boolean(o.geometry.index) && o.geometry.groups.length > 0 && drawSlots(o).every((s) => crayonBytes(s.mat));
}

/** What a mesh shares its draw with: its material, or any plain crayon fill. */
function materialKey(o) {
  return isCrayonMesh(o) ? 'crayon' : o.material.uuid;
}

/** Give `geo` (a copy of the crayon mesh `o`) the attribute and uv that the crayon array material reads. */
function toCrayonVertices(o, geo) {
  if (geo.attributes.crayon) return; // already merged once
  const n = geo.attributes.position.count;
  const uv = geo.attributes.uv.array;
  const out = new Uint8Array(n * 4);
  const done = new Uint8Array(n);
  const put = (v, mat) => {
    if (done[v]) return;
    const bytes = crayonBytes(mat);
    if (!bytes) return; // V_87: a side with other paint, left out by shapeCopy
    done[v] = 1;
    out.set(bytes, v * 4);
    toArrayUv(uv.subarray(v * 2, v * 2 + 2), mat.map.repeat);
  };
  for (const { mat, start, count } of drawSlots(o)) {
    if (count === Infinity) { for (let v = 0; v < n; v++) put(v, mat); break; }
    const index = geo.index.array;
    for (let k = start; k < Math.min(index.length, start + count); k++) put(index[k], mat);
  }
  geo.setAttribute('crayon', new THREE.BufferAttribute(out, 4));
}

/**
 * V_86: a mesh's shape in its own space, as a batch wants it: always an index, only the vertices it uses.
 * V_87: `slots` (from drawSlots) limits it to some of its materials, `crayon` writes the crayon attribute and uv.
 */
export function shapeCopy(o, material, slots, { crayon = false, uv = crayon } = {}) {
  const src = toRootSpace(o.geometry, new THREE.Matrix4());
  if (crayon) toCrayonVertices({ geometry: o.geometry, material }, src);
  else src.deleteAttribute('crayon');
  if (!uv) src.deleteAttribute('uv');
  const geo = mergeInto([src], uv);
  src.dispose();
  if (slots[0].count === Infinity) return geo;
  const all = geo.index.array;
  const seen = new Map();
  const index = [];
  for (const { start, count } of slots) {
    for (let k = start; k < Math.min(all.length, start + count); k++) {
      if (!seen.has(all[k])) seen.set(all[k], seen.size);
      index.push(seen.get(all[k]));
    }
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) {
    const data = new a.array.constructor(seen.size * a.itemSize);
    for (const [from, to] of seen) for (let c = 0; c < a.itemSize; c++) data[to * a.itemSize + c] = a.array[from * a.itemSize + c];
    out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  out.setIndex(new THREE.BufferAttribute(Uint32Array.from(index), 1));
  out.computeBoundingSphere();
  return out;
}

/** Merge copies of `list` (meshes with one materialKey) into one geometry; `matrixOf(o)` places each. */
function mergeList(list, matrixOf) {
  // Parts that share one material keep it: nothing to gain from the array.
  const crayon = Array.isArray(list[0].material) || (isCrayonMesh(list[0]) && list.some((o) => o.material !== list[0].material));
  const geos = list.map((o) => toRootSpace(o.geometry, matrixOf(o)));
  if (crayon) list.forEach((o, i) => toCrayonVertices(o, geos[i]));
  const geo = mergeInto(geos, Boolean(list[0].geometry.attributes.uv));
  for (const g of geos) g.dispose();
  return { geo, material: crayon ? crayonArrayMaterial() : list[0].material };
}

/**
 * V_121: a geometry made from `geo` is kept with it, so asking twice gives the same one. It is shared only when
 * `geo` is: a copy of a shape that belongs to one mesh leaves the chip with that mesh.
 */
const derived = new WeakMap();
function deriveOnce(geo, key, make) {
  let kept = derived.get(geo);
  if (!kept) derived.set(geo, kept = new Map());
  if (!kept.has(key)) {
    const next = make();
    if (geo.userData.shared) next.userData.shared = true;
    kept.set(key, next);
  }
  return kept.get(key);
}

/** The groups of `geo` that `keep(group)` picks, as a geometry that shares its vertices. */
function pickGroups(geo, keep) {
  const picked = geo.groups.filter(keep);
  return deriveOnce(geo, `pick|${picked.map((g) => geo.groups.indexOf(g)).join(',')}`, () => groupsOnly(geo, picked));
}

function groupsOnly(geo, picked) {
  const next = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) next.setAttribute(name, geo.attributes[name]);
  const index = new (geo.index.array.constructor)(picked.reduce((n, g) => n + g.count, 0));
  let at = 0;
  for (const g of picked) {
    index.set(geo.index.array.subarray(g.start, g.start + g.count), at);
    next.addGroup(at, g.count, g.materialIndex);
    at += g.count;
  }
  next.setIndex(new THREE.BufferAttribute(index, 1));
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  next.boundingSphere = geo.boundingSphere.clone();
  return next;
}

/**
 * V_72: a building's box draws its walls with a facade and its roof with a crayon fill. The crayon
 * sides move to a mesh of their own next to it, which then merges with the other crayon parts.
 * Slots named in `userData.swaps` (setNear gives them other materials) always stay.
 */
function peelCrayonSides(root, skip, accept) {
  const list = [];
  const visit = (o) => {
    if (skip && skip.has(o)) return;
    if (o !== root && o.isMesh && Array.isArray(o.material) && o.geometry.index && o.geometry.attributes.uv
      && o.visible && !o.userData.noBatch && !o.isInstancedMesh && !o.isSkinnedMesh && (!accept || accept(o))) list.push(o);
    for (const c of o.children) visit(c);
  };
  visit(root);
  for (const o of list) {
    const swaps = o.userData.swaps || [];
    const peel = (g) => !swaps.includes(g.materialIndex) && Boolean(crayonBytes(o.material[g.materialIndex]));
    const n = o.geometry.groups.filter(peel).length;
    if (!n || n === o.geometry.groups.length) continue; // all crayon: it merges whole
    const side = new THREE.Mesh(pickGroups(o.geometry, peel), o.material);
    side.castShadow = o.castShadow;
    side.receiveShadow = o.receiveShadow;
    side.position.copy(o.position);
    side.quaternion.copy(o.quaternion);
    side.scale.copy(o.scale);
    o.parent.add(side);
    side.updateMatrixWorld(true);
    o.geometry = pickGroups(o.geometry, (g) => !peel(g));
  }
}

/**
 * Merge the static meshes under `root`. Returns { before, after } draw-object counts.
 * Shared (cached) geometries are copied, never disposed.
 */
// V_27: `transparent` also merges see-through meshes that share a material (a building's glow boxes):
// one material, one draw, so sorting inside the group cannot change.
// V_72: `accept(mesh)` limits it to some of the meshes, `added` collects the new objects, and
// `oneShadow` lets parts with and without a shadow merge (then the whole piece casts one).
export function batchStaticMeshes(root, { skip = null, minGroup = 2, transparent = false, accept = null, added = null, oneShadow = false } = {}) {
  root.updateMatrixWorld(true);
  peelCrayonSides(root, skip, accept);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map();
  const visit = (obj) => {
    if (skip && skip.has(obj)) return;
    if (obj !== root && (canBatchMesh(obj, { transparent }) || (Array.isArray(obj.material) && canBatchMesh(obj, { crayonSides: true }))) && (!accept || accept(obj))) {
      const key = `${materialKey(obj)}|${obj.castShadow && !oneShadow ? 1 : 0}|${obj.geometry.attributes.uv ? 1 : 0}`;
      if (!byMat.has(key)) byMat.set(key, []);
      byMat.get(key).push(obj);
      return;
    }
    for (const c of obj.children) visit(c);
  };
  visit(root);

  let before = 0;
  let after = 0;
  const ink = inkOf(inv);
  const m = new THREE.Matrix4();
  for (const list of byMat.values()) {
    // One box with a crayon fill per side is several draws by itself, so it is worth merging alone.
    if (list.length < minGroup && !Array.isArray(list[0].material)) continue;
    const { geo, material } = mergeList(list, (o) => m.multiplyMatrices(inv, o.matrixWorld));
    const merged = new THREE.Mesh(geo, material);
    merged.castShadow = list.some((o) => o.castShadow);
    merged.receiveShadow = list.some((o) => o.receiveShadow);
    merged.userData.batched = list.length;
    for (const o of list) {
      before += 1 + o.children.length;
      ink.take(o);
      o.parent.remove(o);
    }
    root.add(merged);
    added?.push(merged);
    after += 1;
  }
  const lines = ink.lines();
  if (lines) {
    root.add(lines);
    added?.push(lines);
    after += 1;
  }
  return { before, after };
}

/** The ink lines of meshes that get merged: `take` each one, then `lines` is one drawing of them all, or null. */
function inkOf(inv) {
  const geos = [];
  let mat = null;
  return {
    take(o) {
      for (const line of o.children) {
        mat = mat || line.material;
        line.updateMatrixWorld(true);
        geos.push(toRootSpace(line.geometry, new THREE.Matrix4().multiplyMatrices(inv, line.matrixWorld)));
      }
    },
    lines() {
      if (!geos.length) return null;
      const lines = new THREE.LineSegments(mergeInto(geos, null), mat);
      lines.userData.ink = true;
      lines.userData.batched = geos.length;
      for (const g of geos) g.dispose();
      return lines;
    },
  };
}

/**
 * V_30: merge a list of meshes that share one material (a car's paint panels, its pair of
 * headlights) into one mesh under `root`. The ink lines become one child of the merged mesh, so
 * hiding it (a broken light) hides its outline too. Returns the merged mesh, or null when the list
 * can't merge (fewer than 2, mixed materials or uv, or a mesh with other children).
 */
export function mergeMeshGroup(list, root) {
  if (!list || list.length < 2) return null;
  const mat = list[0].material;
  const withUv = Boolean(list[0].geometry?.attributes?.uv);
  if (list.some((o) => o.material !== mat || !canBatchMesh(o, { transparent: true }) || Boolean(o.geometry.attributes.uv) !== withUv)) return null;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const geos = list.map((o) => toRootSpace(o.geometry, m.multiplyMatrices(inv, o.matrixWorld)));
  const merged = new THREE.Mesh(mergeInto(geos, withUv), mat);
  merged.name = list[0].name;
  merged.castShadow = list.some((o) => o.castShadow);
  merged.receiveShadow = list.some((o) => o.receiveShadow);
  merged.renderOrder = list[0].renderOrder;
  merged.userData.batched = list.length;
  for (const g of geos) g.dispose();
  const ink = inkOf(inv);
  for (const o of list) {
    ink.take(o);
    o.parent.remove(o);
  }
  const lines = ink.lines();
  if (lines) merged.add(lines);
  root.add(merged);
  return merged;
}

/** V_30: merge each same-material run of `arr` (direct children of `root` only), in place. */
export function mergeMeshList(arr, root) {
  if (!Array.isArray(arr) || arr.length < 2) return 0;
  const byMat = new Map();
  const keep = [];
  for (const o of arr) {
    if (o?.parent !== root) { keep.push(o); continue; }
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(o);
  }
  let saved = 0;
  for (const list of byMat.values()) {
    const merged = list.length > 1 ? mergeMeshGroup(list, root) : null;
    if (merged) { keep.push(merged); saved += list.length - 1; } else keep.push(...list);
  }
  arr.splice(0, arr.length, ...keep);
  return saved;
}

// V_27: a box with a 6-material array draws once per face group (6 draw calls) even when it only
// uses 2 materials (walls and roof). This reorders the index so faces that share a material sit
// together, one group per material. The array keeps its length and each group points at the first
// face's slot, so swapping in another array with the same pattern (setNear) still draws right, and
// a single material (wreck char, paint) ignores groups. Compacted geometries are kept with their source (deriveOnce).
/** Material-slot pattern of a mesh: for each geometry group, the first group index using the same material. */
export function materialPattern(mats, groups) {
  return groups.map((g) => groups.findIndex((h) => mats[h.materialIndex] === mats[g.materialIndex]));
}

/** Geometry with one group per distinct material, or null when nothing would merge. */
export function compactGeometry(geo, pattern) {
  const groups = geo.groups;
  if (!geo.index || groups.length < 2 || new Set(pattern).size === groups.length) return null;
  return deriveOnce(geo, `compact|${pattern.join(',')}`, () => compactOnce(geo, pattern));
}

function compactOnce(geo, pattern) {
  const { groups } = geo;
  const src = geo.index.array;
  const out = new (src.constructor)(src.length);
  const next = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) next.setAttribute(name, geo.attributes[name]);
  let at = 0;
  for (const lead of [...new Set(pattern)]) {
    const start = at;
    groups.forEach((g, i) => {
      if (pattern[i] !== lead) return;
      out.set(src.subarray(g.start, g.start + g.count), at);
      at += g.count;
    });
    next.addGroup(start, at - start, groups[lead].materialIndex);
  }
  next.setIndex(new THREE.BufferAttribute(out, 1));
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  next.boundingSphere = geo.boundingSphere.clone();
  if (geo.boundingBox) next.boundingBox = geo.boundingBox.clone();
  next.userData.shared = true; // for the houses of the city, which stay
  next.userData.compactOf = geo.uuid;
  return next;
}

/**
 * Compact every multi-material mesh under root. Returns how many group draws it saved.
 * V_92: not what the city batch draws already. It knows a mesh by its shape: with a new one the mesh left the batch and drew itself.
 */
export function compactMaterialGroups(root) {
  let saved = 0;
  root.traverse((o) => {
    if (!o.isMesh || o.inBatch || !Array.isArray(o.material) || !o.geometry?.groups?.length) return;
    const pattern = materialPattern(o.material, o.geometry.groups);
    const next = compactGeometry(o.geometry, pattern);
    if (!next) return;
    saved += o.geometry.groups.length - next.groups.length;
    o.geometry = next;
  });
  return saved;
}

/** What tells three to link another shader for the same material: V_130. */
function shaderKind(o) {
  const a = o.geometry?.attributes || {};
  return [o.isSprite, o.isPoints, o.isLine, o.isInstancedMesh, o.instanceColor, o.isBatchedMesh, o._colorsTexture, o.isSkinnedMesh,
    a.uv, a.uv1, a.normal, a.tangent, a.color?.itemSize, o.geometry?.morphAttributes?.position?.length].map((v) => (typeof v === 'number' ? v : v ? 't' : '')).join();
}

/** One object for each different (material, kind of object) of `scene`, as { object, material }, shadow materials apart. */
export function shaderCases(scene) {
  const seen = new Map();
  const seenShadow = new Map();
  const add = (map, o, material, kind) => {
    let kinds = map.get(material);
    if (!kinds) map.set(material, kinds = new Map());
    if (!kinds.has(kind)) kinds.set(kind, { object: o, material });
  };
  scene.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return;
    const kind = shaderKind(o);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) add(seen, o, m, kind);
    if (o.isMesh && o.castShadow && o.customDepthMaterial) add(seenShadow, o, o.customDepthMaterial, kind);
  });
  const flat = (map) => [...map.values()].flatMap((kinds) => [...kinds.values()]);
  return { drawn: flat(seen), shadow: flat(seenShadow) };
}

/**
 * V_39: compile every shader program the scene can use once, before the first frame. three
 * compiles a program the first time a material comes into view, and on phones that link costs a
 * visible hitch (the bench showed one 120+ ms frame at its start). Hidden objects (fx pools, far kits, night glows) count too.
 * V_130: three looks the shader up for every object (15,000 times); here once for each case (1,800), a few at a time so
 * the opening screen keeps moving, and the shadow shaders too, which the first picture used to stop for.
 * Resolves when the browser has linked them, side by side (V_87).
 */
export async function warmShaders(renderer, scene, camera, { chunk = 80, rest = nextTask } = {}) {
  const { drawn, shadow } = shaderCases(scene);
  const lights = [];
  scene.traverseVisible((o) => { if (o.isLight) lights.push(o); });
  // `under` gives three the lights and the fog. It must be the scene itself for what is on the screen: three keeps the
  // number of lights with it, and that number is part of the name of every shader.
  const compile = (cases, under) => {
    under.traverseVisible = (fn) => lights.forEach(fn); // not a walk over the whole city for each slice
    try {
      renderer.compile({
        // V_136: lend the object its one material and take it back. `Object.create(c.object)` did the same, but an object that
        // is another one's prototype is slow in V8 for good: 1,700 things of the city, 0.4 ms of every frame.
        traverse: (fn) => { for (const { object, material } of cases) { const own = object.material; object.material = material; try { fn(object); } finally { object.material = own; } } },
        traverseVisible() {},
      }, camera, under);
    } finally { delete under.traverseVisible; }
  };
  for (let i = 0; i < drawn.length; i += chunk) { compile(drawn.slice(i, i + chunk), scene); await rest(); }
  // A shadow is drawn into a texture, without fog, from the back of the shapes: another shader than on the screen.
  for (const c of shadow) c.material.side = THREE.BackSide;
  const map = new THREE.WebGLRenderTarget(1, 1);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(map);
  try { compile(shadow, new THREE.Scene()); } finally { renderer.setRenderTarget(before); map.dispose(); }
  // Never for longer than 10 s: a lost graphics chip answers nothing.
  for (let i = 0; i < 1000 && renderer.info.programs.some((p) => !p.isReady()); i++) await new Promise((done) => { setTimeout(done, 10); });
}

// ---------------------------------------------------------------------------------------------
// V_29: shadow stand-ins and merging by area.

/**
 * V_92: one depth material for each kind of mesh. three uses a single one for all, and it needs another shader for a
 * plain, an instanced and a batched mesh, so it looked the shader up again 2 or 3 times in every shadow picture.
 * No map either: without an alpha test the shadow does not read it.
 */
const depthMaterial = (name) => {
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.name = `shadow depth, ${name}`;
  depth.userData.shared = true;
  return Object.defineProperty(depth, 'map', { get: () => null, set() {} });
};
const DEPTH = { plain: depthMaterial('plain'), many: depthMaterial('instanced'), manyColored: depthMaterial('instanced, coloured'), batch: depthMaterial('batched') };
const depthOf = (o) => (o.isBatchedMesh ? DEPTH.batch : !o.isInstancedMesh ? DEPTH.plain : o.instanceColor ? DEPTH.manyColored : DEPTH.many);
Object.defineProperty(THREE.Mesh.prototype, 'customDepthMaterial', {
  configurable: true,
  get() { return this.material?.alphaTest > 0 ? undefined : depthOf(this); }, // cut-out leaves keep three's own way
  set(v) { Object.defineProperty(this, 'customDepthMaterial', { value: v, writable: true, configurable: true }); },
});

/**
 * Let the shadow pass see `layer`. three builds the view's draw list first, then renders shadow
 * maps testing the MAIN camera's layers; so the layer is switched on for exactly that pass and
 * stand-ins on it never reach the view.
 */
export function enableShadowLayer(renderer, layer) {
  const sm = renderer.shadowMap;
  if (sm.userData?.shadowLayer === layer) return;
  const orig = sm.render.bind(sm);
  sm.render = (lights, scene, camera) => {
    const had = camera.layers.isEnabled(layer);
    camera.layers.enable(layer);
    try { orig(lights, scene, camera); } finally { if (!had) camera.layers.disable(layer); }
  };
  sm.userData = { ...(sm.userData || {}), shadowLayer: layer };
}

const proxyMatCache = new Map();
/** Shadow-only material with the same face side the shadow pass would use for `m`. */
function shadowProxyMat(m) {
  const key = `${m.side}|${m.shadowSide}`;
  let pm = proxyMatCache.get(key);
  if (!pm) {
    pm = new THREE.MeshBasicMaterial({ side: m.side, colorWrite: false, depthWrite: false });
    pm.shadowSide = m.shadowSide;
    pm.userData.shared = true;
    proxyMatCache.set(key, pm);
  }
  return pm;
}

/** Positions (and the index slice of each group) of a mesh, copied into `frameInv`'s space. */
function shadowParts(obj, frameInv, out) {
  const geo = obj.geometry;
  const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
  const groups = Array.isArray(obj.material) && geo.groups.length
    ? geo.groups
    : [{ start: 0, count: geo.index ? geo.index.count : geo.attributes.position.count, materialIndex: 0 }];
  const m = new THREE.Matrix4().multiplyMatrices(frameInv, obj.matrixWorld);
  const a = geo.attributes.position;
  let pos = null;
  for (const g of groups) {
    const mat = mats[g.materialIndex];
    if (!mat || mat.visible === false) continue;
    if (!pos) {
      pos = new Float32Array(a.count * 3);
      const v = new THREE.Vector3();
      for (let k = 0; k < a.count; k++) {
        v.fromBufferAttribute(a, k).applyMatrix4(m);
        pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z;
      }
    }
    const count = Math.min(g.count, (geo.index ? geo.index.count : a.count) - g.start);
    const idx = new Uint32Array(count);
    for (let k = 0; k < count; k++) idx[k] = geo.index ? geo.index.getX(g.start + k) : g.start + k;
    // A negative-determinant matrix flips winding; three flips the face side for those meshes, so keep them apart.
    const key = `${mat.side}|${mat.shadowSide}|${m.determinant() < 0 ? 1 : 0}`;
    if (!out.has(key)) out.set(key, { mat, flip: m.determinant() < 0, parts: [] });
    out.get(key).parts.push({ pos, idx });
  }
}

function mergeParts(parts) {
  let verts = 0;
  let idx = 0;
  const seen = new Map();
  for (const p of parts) { if (!seen.has(p.pos)) { seen.set(p.pos, verts); verts += p.pos.length / 3; } idx += p.idx.length; }
  const pos = new Float32Array(verts * 3);
  for (const [arr, at] of seen) pos.set(arr, at * 3);
  const index = new Uint32Array(idx);
  let i = 0;
  for (const p of parts) {
    const base = seen.get(p.pos);
    for (let k = 0; k < p.idx.length; k++) index[i + k] = p.idx[k] + base;
    i += p.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Replace the shadows of `sources` (meshes that never move relative to `frame`) with shadow-only
 * stand-ins added to `frame`: one per face-side pattern, on `layer` (only the shadow camera sees
 * it). The sources keep drawing in the view but stop casting. Returns the stand-ins.
 * `fresh`: every matrix under `frame` is up to date (called once per map cell, that check took half a second).
 */
export function mergeShadowCasters(sources, frame, layer, { fresh = false } = {}) {
  if (!sources.length) return [];
  if (!fresh) frame.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(frame.matrixWorld).invert();
  const byKey = new Map();
  for (const o of sources) shadowParts(o, inv, byKey);
  const out = [];
  for (const { mat, flip, parts } of byKey.values()) {
    const geo = mergeParts(parts);
    if (flip) {
      // Undo the mirror by reversing each triangle, so the stand-in can sit in a plain frame.
      const ix = geo.index.array;
      for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
    }
    const proxy = new THREE.Mesh(geo, shadowProxyMat(mat));
    proxy.castShadow = true;
    proxy.receiveShadow = false;
    proxy.layers.set(layer);
    proxy.matrixAutoUpdate = false;
    proxy.userData.shadowProxy = parts.length;
    proxy.userData.noBatch = true;
    frame.add(proxy);
    proxy.updateMatrixWorld(true);
    out.push(proxy);
  }
  for (const o of sources) o.castShadow = false;
  return out;
}

/** Key for meshes that may share one merged draw. */
function areaKey(o) {
  const g = o.geometry;
  return `${materialKey(o)}|${o.receiveShadow ? 1 : 0}|${o.castShadow ? 1 : 0}|${g.attributes.uv ? 1 : 0}|${o.renderOrder}|${o.frustumCulled ? 1 : 0}`;
}

/**
 * Merge `sources` (single-material static meshes, already grouped into one area) into `frame`,
 * one mesh per material. Ink outlines move to `frame` unchanged (same world place, so the ink
 * cull still treats each one as before). Returns { before, after }.
 */
export function mergeArea(sources, frame, { minGroup = 2, fresh = false } = {}) {
  if (!fresh) frame.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(frame.matrixWorld).invert();
  const byKey = new Map();
  for (const o of sources) {
    const k = areaKey(o);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(o);
  }
  let before = 0;
  let after = 0;
  const m = new THREE.Matrix4();
  for (const list of byKey.values()) {
    if (list.length < minGroup) continue;
    if (!fresh) for (const o of list) o.updateMatrixWorld(true);
    // A mirrored mesh would need its winding reversed: leave those alone.
    const ok = list.filter((o) => m.multiplyMatrices(inv, o.matrixWorld).determinant() > 0);
    if (ok.length < minGroup) continue;
    const { geo, material } = mergeList(ok, (o) => m.multiplyMatrices(inv, o.matrixWorld));
    // Sit the mesh at the middle of its parts: the view sorts opaque draws by object position.
    const mid = geo.boundingSphere.center.clone();
    geo.translate(-mid.x, -mid.y, -mid.z);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const merged = new THREE.Mesh(geo, material);
    merged.position.copy(mid);
    merged.castShadow = ok[0].castShadow;
    merged.receiveShadow = ok[0].receiveShadow;
    merged.renderOrder = ok[0].renderOrder;
    merged.frustumCulled = ok[0].frustumCulled;
    merged.userData.batched = ok.length;
    merged.userData.area = true;
    for (const o of ok) {
      before += 1;
      for (const line of [...o.children]) frame.attach(line);
      o.parent.remove(o);
    }
    frame.add(merged);
    after += 1;
  }
  return { before, after };
}

/**
 * Snapshot of what merged pieces looked like when they were merged: their own transform,
 * visibility, material and shadow flag, plus every ancestor up to `stop`. auditBatched() lists
 * any that changed later (an animation or toggle nobody told the batcher about). Shadow sources
 * pass { material: false }: a material swap (setNear) does not change the shape they cast.
 */
export function snapshotSources(sources, stop, { material = true } = {}) {
  return sources.map((o) => {
    const chain = [];
    for (let p = o; p && p !== stop; p = p.parent) {
      chain.push({ o: p, pos: p.position.clone(), q: p.quaternion.clone(), s: p.scale.clone(), visible: p.visible });
    }
    const at = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    return { o, material: material ? o.material : null, castShadow: o.castShadow, chain, at: [Math.round(at.x), Math.round(at.z)] };
  });
}

export function auditBatched(snap) {
  const bad = [];
  for (const r of snap) {
    const why = [];
    if (r.material && r.o.material !== r.material) why.push('material');
    if (r.o.castShadow !== r.castShadow) why.push('castShadow');
    for (const c of r.chain) {
      if (!c.o.position.equals(c.pos) || !c.o.quaternion.equals(c.q) || !c.o.scale.equals(c.s)) why.push(`moved:${c.o.name || c.o.type}@${c.o.parent?.name || c.o.parent?.type}#${c.o.children.length}`);
      if (c.o.visible !== c.visible) why.push(`visible:${c.o.name || c.o.type}`);
    }
    if (why.length) bad.push({ name: r.o.name || r.o.parent?.name || r.o.type, at: r.at, why: [...new Set(why)] });
  }
  return bad;
}

/**
 * V_44: freeze the local matrices of a subtree that never moves (building shells and facade kits):
 * three.js then skips composing about 8,000 matrices a frame. Call again after adding children.
 */
export function freezeStatic(root) {
  let n = 0;
  root.traverse((o) => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
    n++;
  });
  root.updateMatrixWorld(true);
  return n;
}

/** V_86: a subtree that stands still: refreshMatrices() does not even look inside. */
export function putToSleep(root) {
  freezeStatic(root);
  root.isAsleep = true;
}

/** Something is about to move it: awake for good. */
export function wakeStatic(root) {
  root.isAsleep = false;
  root.traverse((o) => { o.matrixAutoUpdate = true; });
}

const SLEEP_M = new THREE.Matrix4();
/** True when a sleeping object was moved, turned or resized since it fell asleep. */
export function movedInSleep(o) {
  if (o.matrixAutoUpdate) return false;
  SLEEP_M.compose(o.position, o.quaternion, o.scale);
  const a = SLEEP_M.elements; const b = o.matrix.elements;
  for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-5) return true;
  return false;
}

/**
 * V_86: what scene.updateMatrixWorld() did, without the waste: sleeping and hidden subtrees are skipped. A hidden
 * one is marked, so everything in it is right again on the frame it shows. Code that needs the place of a hidden
 * object uses getWorldPosition(), which always works it out.
 */
export function refreshMatrices(o, force = false) {
  if (!o.visible) { o.matrixWorldNeedsUpdate = true; return; }
  if (o.isResting) { if (force) o.matrixWorldNeedsUpdate = true; return; } // V_93: not this frame (CityBatch.pace)
  if (o.isAsleep && !force && !o.matrixWorldNeedsUpdate) return;
  if (o.matrixAutoUpdate) o.updateMatrix();
  let f = force;
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    else o.matrixWorld.copy(o.matrix);
    o.matrixWorldNeedsUpdate = false;
    f = true;
  }
  const c = o.children;
  for (let i = 0, n = c.length; i < n; i++) refreshMatrices(c[i], f);
}

/** V_44: names of frozen objects whose stored matrix no longer matches their position, rotation or scale. */
export function frozenAudit(roots, THREE) {
  const bad = [];
  const m = new THREE.Matrix4();
  for (const root of roots) {
    root.traverse((o) => {
      if (o.matrixAutoUpdate) return;
      m.compose(o.position, o.quaternion, o.scale);
      for (let i = 0; i < 16; i++) {
        if (Math.abs(m.elements[i] - o.matrix.elements[i]) > 1e-6) { bad.push(o.name || o.type); return; }
      }
    });
  }
  return bad;
}

/** Free what a thing put on the chip when it leaves for good. Shared shapes and materials stay. */
export function disposeTransientGroup(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.isInstancedMesh) child.dispose(); // V_96: the places and colours of a burst's bits
    if (child.geometry && !child.geometry.userData?.shared) {
      child.geometry.dispose();
    }
    const mats = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
    for (const m of mats) {
      if (!m || m.userData?.shared) continue;
      if (m.map && !m.map.userData?.shared) m.map.dispose();
      m.dispose();
    }
  });
}
