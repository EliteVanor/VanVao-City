// V_86: people, cars, street props and scenery with a plain crayon fill all read one material (V_72), so the
// graphics chip can draw them in one go: a THREE.BatchedMesh per kind of shadow. The meshes stay in the scene as
// before (they move, hide and change paint there); this only copies where each one is. The black outlines go the
// same way in a batch of lines.
//   - A part drawn here has layer 0 off and `inBatch` on.
//   - A part whose material or shape was swapped (burnt car, target glow) draws itself until it is swapped back.
import * as THREE from '../vendor/three.module.min.js';
import { crayonArrayMaterial } from './world3d-crayon-array.js?v=86';
import { isCrayonMesh, crayonCopy } from './world3d-batch.js?v=86';

const fits = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && !o.userData.noBatch
  && o.renderOrder === 0 && o.frustumCulled && o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender
  && !(o.geometry?.morphAttributes && Object.keys(o.geometry.morphAttributes).length)
  && o.geometry?.attributes?.normal && isCrayonMesh(o) && o.matrixWorld.determinant() > 0;

const inkFits = (o) => o.isLineSegments && o.userData.ink && o.material?.isLineBasicMaterial && !o.material.transparent
  && o.renderOrder === 0 && o.frustumCulled && o.geometry.drawRange.count === Infinity && o.geometry.attributes.position?.isBufferAttribute;

/** Outlines as plain pairs of points. */
function inkCopy(o) {
  const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(src.attributes.position.array), 3));
  return geo;
}

const MIN_PARTS = 4; // fewer of a kind are not worth a batch

export class CrayonBatch {
  /** `still`: roots that sleep. `movers`: roots that go about. All under `ext`, without the subtrees in `skip`. */
  constructor(ext, { still = [], movers = [], cull = [], skip = new Set() }) {
    this.ext = ext;
    this.still = [];
    this.groups = [];
    this.meshes = [];
    const culled = new Map(cull.map((it) => [it.obj, it]));
    const kinds = new Map();
    const collect = (root, into) => {
      const parts = [];
      const visit = (o) => {
        if (skip.has(o)) return; // building details come and go
        for (const c of o.children) visit(c);
        const ink = inkFits(o);
        if (!ink && !fits(o)) return;
        const key = ink ? o.material.uuid : `${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
        if (!kinds.has(key)) kinds.set(key, []);
        const part = { o, ink, mat: o.material, geo: o.geometry, on: true, own: false, mesh: null, id: -1, cull: culled.get(o) || null };
        kinds.get(key).push(part);
        parts.push(part);
      };
      visit(root);
      if (parts.length) into.push({ root, parts, shown: true });
    };
    for (const r of still) collect(r, this.still);
    for (const r of movers) collect(r, this.groups);
    for (const [key, parts] of kinds) if (parts.length >= MIN_PARTS) this._build(parts, key[0] === '1', key[1] === '1');
    for (const g of [...this.still, ...this.groups]) g.parts = g.parts.filter((p) => p.mesh);
    this.still = this.still.filter((g) => g.parts.length);
    this.groups = this.groups.filter((g) => g.parts.length);
    this.count = [...this.still, ...this.groups].reduce((n, g) => n + g.parts.length, 0);
    this.syncStill();
  }

  _build(parts, castShadow, receiveShadow) {
    const { ink } = parts[0];
    const shapes = new Map();
    let verts = 0;
    let index = 0;
    for (const p of parts) {
      const mats = Array.isArray(p.mat) ? p.mat.map((m) => m.uuid).join() : p.mat.uuid;
      const key = `${p.geo.uuid}|${mats}`;
      if (!shapes.has(key)) {
        const geo = ink ? inkCopy(p.o) : crayonCopy(p.o);
        shapes.set(key, { geo, id: -1 });
        verts += geo.attributes.position.count;
        index += geo.index?.count || 0;
      }
      p.shape = shapes.get(key);
    }
    const mesh = new THREE.BatchedMesh(parts.length, verts, index, (ink ? parts[0].mat : crayonArrayMaterial()).clone());
    mesh.name = ink ? 'ink-batch' : 'crayon-batch';
    if (ink) { mesh.isMesh = false; mesh.isLine = true; mesh.isLineSegments = true; }
    mesh.castShadow = !ink && castShadow;
    mesh.receiveShadow = !ink && receiveShadow;
    mesh.frustumCulled = false; // it looks at each piece by itself
    mesh.sortObjects = false; // nothing is see-through
    mesh.userData.noBatch = true;
    mesh.matrixAutoUpdate = false;
    for (const s of shapes.values()) { s.id = mesh.addGeometry(s.geo); s.geo.dispose(); }
    for (const p of parts) {
      p.mesh = mesh;
      p.id = mesh.addInstance(p.shape.id);
      delete p.shape;
      mesh.setMatrixAt(p.id, p.o.matrixWorld);
      p.o.inBatch = true;
      if (p.cull) p.cull.batched = true;
      p.o.layers.disable(0);
    }
    this.ext.add(mesh);
    this.meshes.push(mesh);
  }

  _show(p, on) {
    if (p.on === on) return;
    p.on = on;
    p.mesh.setVisibleAt(p.id, on);
  }

  /** Swapped paint or shape: the part draws itself. Returns true while it does. */
  _own(p) {
    const own = p.o.material !== p.mat || p.o.geometry !== p.geo;
    if (own !== p.own) {
      p.own = own;
      p.o.inBatch = !own;
      if (own) p.o.layers.enable(0); else p.o.layers.disable(0); // (the ink cull takes over the layer of its lines)
    }
    return own;
  }

  _on(p) {
    return !this._own(p) && (!p.cull || p.cull.shown) && (!p.ink || p.o.userData.inkShown !== false) && this._visible(p.o);
  }

  _visible(o) {
    for (let q = o; q !== this.ext; q = q.parent) if (!q || !q.visible) return false;
    return true;
  }

  /** Once a drawn frame, after the matrices are fresh. */
  sync() {
    for (const g of this.groups) {
      if (!g.root.visible || g.root.parent !== this.ext) {
        if (g.shown) { g.shown = false; for (const p of g.parts) this._show(p, false); }
        continue;
      }
      g.shown = true;
      if (g.root.isAsleep) { this._syncStill(g); continue; }
      for (const p of g.parts) {
        const on = this._on(p);
        this._show(p, on);
        if (on) p.mesh.setMatrixAt(p.id, p.o.matrixWorld);
      }
    }
  }

  _syncStill(g) {
    for (const p of g.parts) this._show(p, this._on(p));
  }

  /** After the distance cull: what stands still only shows or hides. */
  syncStill() {
    for (const g of this.still) this._syncStill(g);
  }

  /** A sleeper woke up: from now on it is a mover. */
  woke(root) {
    const i = this.still.findIndex((g) => g.root === root);
    if (i >= 0) this.groups.push(...this.still.splice(i, 1));
  }
}
