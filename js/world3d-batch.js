// V_21: static batching. A building is ~70 small meshes plus ~40 ink outlines, so a phone spent
// thousands of draw calls on the city. This merges a group's static single-material meshes into
// one mesh per material, and all their ink outlines into one line set. Materials are kept, so
// night glow (stored per material) still works. Left alone: multi-material meshes (their
// materials get swapped, e.g. setNear), transparent meshes, sprites, instanced meshes, anything
// with children other than ink, and every subtree in `skip` (detail kits, animated parts).
import * as THREE from '../vendor/three.module.min.js';

function isInkOnly(obj) {
  return obj.children.every((c) => c.isLineSegments && c.userData.ink && c.children.length === 0);
}

/** Can this mesh be merged into its group's batch? */
export function canBatchMesh(obj, { transparent = false } = {}) {
  if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh || !obj.visible) return false;
  const m = obj.material;
  if (!m || Array.isArray(m) || (m.transparent && !transparent) || m.visible === false) return false;
  const g = obj.geometry;
  if (!g?.attributes?.position || !g.attributes.normal) return false;
  if (g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
  if (obj.userData.noBatch) return false;
  return isInkOnly(obj);
}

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
  let v = 0;
  let i = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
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
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/** Copy a geometry into `root`'s frame (positions and normals). Interleaved data is flattened. */
function toRootSpace(geo, matrix) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = geo.attributes[name];
    if (!a) continue;
    const flat = new Float32Array(a.count * a.itemSize);
    for (let k = 0; k < a.count; k++) {
      flat[k * a.itemSize] = a.getX(k);
      if (a.itemSize > 1) flat[k * a.itemSize + 1] = a.getY(k);
      if (a.itemSize > 2) flat[k * a.itemSize + 2] = a.getZ(k);
    }
    g.setAttribute(name, new THREE.BufferAttribute(flat, a.itemSize));
  }
  if (geo.index) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(geo.index.array), 1));
  g.applyMatrix4(matrix);
  return g;
}

/**
 * Merge the static meshes under `root`. Returns { before, after } draw-object counts.
 * Shared (cached) geometries are copied, never disposed.
 */
// V_27: `transparent` also merges see-through meshes that share a material (a building's glow boxes):
// one material, one draw, so sorting inside the group cannot change.
export function batchStaticMeshes(root, { skip = null, minGroup = 2, transparent = false } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map();
  const visit = (obj) => {
    if (skip && skip.has(obj)) return;
    if (obj !== root && canBatchMesh(obj, { transparent })) {
      const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.geometry.attributes.uv ? 1 : 0}`;
      if (!byMat.has(key)) byMat.set(key, []);
      byMat.get(key).push(obj);
      return;
    }
    for (const c of obj.children) visit(c);
  };
  visit(root);

  let before = 0;
  let after = 0;
  const inkGeos = [];
  let inkMat = null;
  const m = new THREE.Matrix4();
  for (const list of byMat.values()) {
    if (list.length < minGroup) continue;
    const geos = list.map((o) => toRootSpace(o.geometry, m.multiplyMatrices(inv, o.matrixWorld)));
    const merged = new THREE.Mesh(mergeInto(geos, Boolean(list[0].geometry.attributes.uv)), list[0].material);
    merged.castShadow = list[0].castShadow;
    merged.receiveShadow = list.some((o) => o.receiveShadow);
    merged.userData.batched = list.length;
    for (const g of geos) g.dispose();
    for (const o of list) {
      before += 1 + o.children.length;
      for (const line of o.children) {
        inkMat = inkMat || line.material;
        line.updateMatrixWorld(true);
        inkGeos.push(toRootSpace(line.geometry, new THREE.Matrix4().multiplyMatrices(inv, line.matrixWorld)));
      }
      o.parent.remove(o);
    }
    root.add(merged);
    after += 1;
  }
  if (inkGeos.length) {
    const lines = new THREE.LineSegments(mergeInto(inkGeos, null), inkMat);
    lines.userData.ink = true;
    lines.userData.batched = inkGeos.length;
    for (const g of inkGeos) g.dispose();
    root.add(lines);
    after += 1;
  }
  return { before, after };
}

// V_27: a box with a 6-material array draws once per face group (6 draw calls) even when it only
// uses 2 materials (walls and roof). This reorders the index so faces that share a material sit
// together, one group per material. The array keeps its length and each group points at the first
// face's slot, so swapping in another array with the same pattern (setNear) still draws right, and
// a single material (wreck char, paint) ignores groups. Compacted geometries are cached and shared.
const compactCache = new Map();

/** Material-slot pattern of a mesh: for each geometry group, the first group index using the same material. */
export function materialPattern(mats, groups) {
  return groups.map((g) => groups.findIndex((h) => mats[h.materialIndex] === mats[g.materialIndex]));
}

/** Geometry with one group per distinct material, or null when nothing would merge. */
export function compactGeometry(geo, pattern) {
  const groups = geo.groups;
  if (!geo.index || groups.length < 2 || new Set(pattern).size === groups.length) return null;
  const key = `${geo.uuid}|${pattern.join(',')}`;
  if (compactCache.has(key)) return compactCache.get(key);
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
  next.userData.shared = true;
  next.userData.compactOf = geo.uuid;
  compactCache.set(key, next);
  return next;
}

/** Compact every multi-material mesh under root. Returns how many group draws it saved. */
export function compactMaterialGroups(root) {
  let saved = 0;
  root.traverse((o) => {
    if (!o.isMesh || !Array.isArray(o.material) || !o.geometry?.groups?.length) return;
    const pattern = materialPattern(o.material, o.geometry.groups);
    const next = compactGeometry(o.geometry, pattern);
    if (!next) return;
    saved += o.geometry.groups.length - next.groups.length;
    o.geometry = next;
  });
  return saved;
}
