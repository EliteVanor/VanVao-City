// V_87 (V_86: crayon parts only): the city in a few draws. Meshes that differ only in place, colour or picture are
// drawn together by one THREE.BatchedMesh per kind of paint (world3d-paint-logic.js). The meshes stay in the scene
// as before: they move, hide, change paint and fade there. This only copies where each one is.
//   - A mesh drawn here has layer 0 off and `inBatch` on.
//   - A mesh can have more than one look: `userData.looks` lists the materials it is known to swap between (a
//     building's far and near walls). With any other material or shape (burnt car, target glow) it draws itself.
import * as THREE from '../vendor/three.module.min.js';
import { crayonArrayMaterial, crayonBytes } from './world3d-crayon-array.js?v=89';
import { drawSlots, shapeCopy } from './world3d-batch.js?v=89';
import { paintKind, nearFirst } from './world3d-paint-logic.js?v=89';
import { PaintTable, PictureArray, batchPaint } from './world3d-paint.js?v=89';

const MIN_PARTS = 4; // fewer of a kind are not worth a batch
const fresh = THREE.Object3D.prototype.onBeforeRender;

const plainMesh = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && !o.userData.noBatch
  && !o.userData.shadowProxy && o.renderOrder === 0 && o.frustumCulled && o.onBeforeRender === fresh
  && !(o.geometry?.morphAttributes && Object.keys(o.geometry.morphAttributes).length)
  && o.geometry?.attributes?.position && o.geometry.attributes.normal && o.geometry.drawRange.count === Infinity
  && o.matrixWorld.determinant() > 0;

const inkFits = (o) => o.isLineSegments && o.userData.ink && o.material?.isLineBasicMaterial && !o.material.transparent
  && o.renderOrder === 0 && o.frustumCulled && o.geometry.drawRange.count === Infinity && o.geometry.attributes.position?.isBufferAttribute;

/** Outlines as plain pairs of points. */
function inkCopy(o) {
  const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(src.attributes.position.array), 3));
  return geo;
}

/** Can anything in here draw itself (or light the street) until the next look? A hidden thing may blink on, a house's details only come with a look. */
function drawsItself(o) {
  if (!o.visible && o.userData.lodDetail) return false;
  if (o.layers.mask && (o.isMesh || o.isLine || o.isPoints || o.isSprite || o.isLight)) return true;
  for (const c of o.children) if (drawsItself(c)) return true;
  return false;
}

const STILL_PER_FRAME = 1200; // parts looked at a frame after a distance check

const M = new THREE.Matrix4();
const FRUSTUM = new THREE.Frustum();

/**
 * A BatchedMesh that finds what the camera sees with a sphere per piece, kept up to date when the piece moves.
 * three's own check rebuilds every matrix and sphere for the view and again for the shadows.
 */
export class CityMesh extends THREE.BatchedMesh {
  constructor(count, verts, index, material) {
    super(count, verts, index, material);
    this.shown = new Uint8Array(count);
    this.ball = new Float32Array(count * 4);
    this._local = new Float32Array(count * 4);
    this._ids = new Uint32Array(count);
    this._depth = new Float32Array(count);
    this.nearFirst = false;
    this.colorTexture = null; // three r170 asks for this name but never sets it, and then works out the shader anew every frame
    this.frustumCulled = false;
    this.sortObjects = false;
    this.matrixAutoUpdate = false;
    this.userData.noBatch = true;
  }

  addPiece(shapeId, matrix) {
    const id = this.addInstance(shapeId);
    const s = this.getBoundingSphereAt(shapeId, new THREE.Sphere());
    this._local.set([s.center.x, s.center.y, s.center.z, s.radius], id * 4);
    this.shown[id] = 1;
    this.place(id, matrix);
    return id;
  }

  place(id, matrix) {
    const e = matrix.elements;
    const at = id * 16;
    const d = this._matricesTexture.image.data;
    let same = true;
    for (let k = 0; k < 16; k++) { const v = Math.fround(e[k]); if (d[at + k] !== v) { d[at + k] = v; same = false; } }
    if (same) return;
    this._matricesTexture.needsUpdate = true;
    const i = id * 4;
    const l = this._local; const b = this.ball;
    const x = l[i]; const y = l[i + 1]; const z = l[i + 2];
    b[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    b[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    b[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    b[i + 3] = l[i + 3] * matrix.getMaxScaleOnAxis();
  }

  onBeforeRender(renderer, scene, camera, geometry) {
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const { planes } = FRUSTUM.setFromProjectionMatrix(M, renderer.coordinateSystem);
    const c = camera.matrixWorld.elements;
    const { ball: b, shown, _ids: ids, _depth: depth } = this;
    let n = 0;
    look: for (let i = 0, k = 0; i < shown.length; i++, k += 4) {
      if (!shown[i]) continue;
      const x = b[k]; const y = b[k + 1]; const z = b[k + 2]; const r = -b[k + 3];
      for (let p = 0; p < 6; p++) {
        const { normal: q, constant } = planes[p];
        if (q.x * x + q.y * y + q.z * z + constant < r) continue look;
      }
      ids[n] = i;
      if (this.nearFirst) depth[n] = (c[12] - x) * c[8] + (c[13] - y) * c[9] + (c[14] - z) * c[10] + r;
      n++;
    }
    const out = this._indirectTexture.image.data;
    if (this.nearFirst) nearFirst(ids, depth, n, out);
    else out.set(ids.subarray(0, n));
    const bytes = geometry.index ? geometry.index.array.BYTES_PER_ELEMENT : 1;
    for (let k = 0; k < n; k++) {
      const g = this._geometryInfo[this._instanceInfo[out[k]].geometryIndex];
      this._multiDrawStarts[k] = g.start * bytes;
      this._multiDrawCounts[k] = g.count;
    }
    this._indirectTexture.needsUpdate = true;
    this._multiDrawCount = n;
  }

  onBeforeShadow(renderer, object, camera, shadowCamera, geometry) { this.onBeforeRender(renderer, null, shadowCamera, geometry); }
}

export class CityBatch {
  /** `still`: roots that sleep. `movers`: roots that go about. All under `ext`. `cull`: the distance cull's items. */
  constructor(ext, { still = [], movers = [], cull = [], renderer = null }) {
    this.ext = ext;
    this.renderer = renderer;
    this.still = [];
    this.groups = [];
    this._byRoot = new Map();
    this._next = Infinity; // where the spread-out look at the sleepers is
    this.meshes = [];
    this.paints = new PaintTable();
    this._pics = new Map(); // picture size -> its arrays
    const culled = new Map(cull.map((it) => [it.obj, it]));
    this._kinds = new Map(); // key -> { key, make, wants: [{ part, look, ... }] }
    this._culled = culled;
    this._todo = { still, movers };
  }

  /** Do the work in steps (world3d-slices.js). Until it is done nothing changes in the city. */
  * build() {
    const { still, movers } = this._todo;
    for (const r of still) { this._collect(r, this.still); yield; }
    for (const r of movers) { this._collect(r, this.groups); yield; }
    this._settle();
    yield;
    for (const arrays of this._pics.values()) for (const a of arrays) a.finish();
    for (const kind of this._kinds.values()) if (kind.pieces.length) yield* this._build(kind);
    for (const g of [...this.still, ...this.groups]) {
      for (const p of g.parts) {
        p.o.inBatch = true;
        if (p.cull) p.cull.batched = true;
        p.o.layers.disable(0);
      }
    }
    this.count = [...this.still, ...this.groups].reduce((n, g) => n + g.parts.length, 0);
    this._kinds = this._culled = this._todo = null;
    this.paints.sync();
    this.syncStill();
    this.sync();
    return this;
  }

  _collect(root, into) {
    const parts = [];
    const visit = (o) => {
      for (const c of o.children) visit(c);
      const looks = this._looksOf(o);
      if (!looks) return;
      const part = { o, ink: Boolean(o.isLineSegments), geo: o.geometry, root, looks, now: null, own: false, cull: this._culled.get(o) || null };
      parts.push(part);
      for (const look of looks) for (const piece of look.pieces) piece.part = part;
    };
    visit(root);
    const group = { root, parts, shown: true };
    into.push(group);
    this._byRoot.set(root, group);
    root.batchedWhole = false;
  }

  /** What `o` looks like with each of its materials: [{ mat, pieces }], or null when it must draw itself. */
  _looksOf(o) {
    if (inkFits(o)) {
      const kind = this._kind(`ink ${o.material.uuid}`, { ink: o.material });
      return [this._look(o.material, [{ kind, shapeKey: o.geometry.uuid, copy: () => inkCopy(o) }])];
    }
    if (!plainMesh(o)) return null;
    const mats = o.userData.looks?.includes(o.material) ? o.userData.looks : [o.material];
    if (o.userData.swaps && mats.length === 1) return null;
    const looks = mats.map((mat) => this._meshLook(o, mat));
    return looks.every(Boolean) ? looks : null;
  }

  _look(mat, pieces) { return { mat, pieces, on: null }; }

  _meshLook(o, mat) {
    const g = o.geometry;
    const light = `${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    const slots = drawSlots({ geometry: g, material: mat });
    if (!slots.length || (Array.isArray(mat) && !g.index)) return null;
    const wax = [];
    const byPaint = new Map();
    for (const s of slots) {
      if (!s.mat) return null;
      if (g.attributes.uv && (g.attributes.crayon ? s.mat === crayonArrayMaterial() : crayonBytes(s.mat))) { wax.push(s); continue; }
      if (g.attributes.crayon) return null;
      const kind = paintKind(s.mat);
      if (!kind || (kind.picture && (!g.attributes.uv || !this.renderer))) return null;
      if (!byPaint.has(s.mat)) byPaint.set(s.mat, { kind, slots: [] });
      byPaint.get(s.mat).slots.push(s);
    }
    const where = (list) => (list[0].count === Infinity ? '' : list.map((s) => `${s.start}+${s.count}`).join());
    const pieces = [];
    if (wax.length) {
      const colours = g.attributes.crayon ? '' : wax.map((s) => s.mat.uuid).join();
      pieces.push({
        kind: this._kind(`crayon ${light}`, { crayon: true, o }),
        shapeKey: `${g.uuid}|${where(wax)}|${colours}`,
        copy: () => shapeCopy(o, mat, wax, { crayon: true }),
      });
    }
    for (const [m, { kind, slots: list }] of byPaint) {
      const uv = Boolean(kind.picture);
      pieces.push({
        kind: this._kind(`${kind.key} ${kind.lit ? light : `${light[0]}0`}`, { paint: kind, o }),
        shapeKey: `${g.uuid}|${where(list)}`,
        copy: () => shapeCopy(o, mat, list, { uv }),
        m,
      });
    }
    return this._look(mat, pieces);
  }

  _kind(key, make) {
    if (!this._kinds.has(key)) this._kinds.set(key, { key, make, pieces: [] });
    return this._kinds.get(key);
  }

  /** Kinds with too few pieces are dropped, and with them every mesh that needs one. Then pictures get their layers. */
  _settle() {
    const groups = [...this.still, ...this.groups];
    for (let again = true; again;) {
      again = false;
      for (const k of this._kinds.values()) k.n = 0;
      for (const g of groups) for (const p of g.parts) for (const l of p.looks) for (const q of l.pieces) q.kind.n++;
      for (const g of groups) {
        const keep = g.parts.filter((p) => p.looks.every((l) => l.pieces.every((q) => q.kind.n >= MIN_PARTS)));
        if (keep.length !== g.parts.length) { g.parts = keep; again = true; }
      }
    }
    for (const g of [...this.still, ...this.groups]) {
      for (const p of g.parts) {
        for (const l of p.looks) {
          for (const q of l.pieces) {
            if (q.m) q.row = this.paints.row(q.m);
            if (q.kind.make.paint?.picture) this._picture(q);
            q.kind.pieces.push(q);
          }
        }
      }
    }
  }

  /** A layer for the piece's picture. A second array of one size is a second kind. */
  _picture(q) {
    const { picture } = q.kind.make.paint;
    const key = `${picture.w}x${picture.h}/${picture.wrap}`;
    if (!this._pics.has(key)) this._pics.set(key, []);
    const arrays = this._pics.get(key);
    let array = arrays.find((a) => a.layers.has(q.m.map.source.uuid)) || arrays.find((a) => !a.full);
    if (!array) { array = new PictureArray(this.renderer, picture); arrays.push(array); }
    const layer = array.layerOf(q.m.map);
    q.row.pic = { array, layer };
    const n = arrays.indexOf(array);
    if (n) q.kind = this._kind(`${q.kind.key} #${n}`, q.kind.make);
    q.kind.array = array;
  }

  * _build({ key, make, pieces, array }) {
    const shapes = new Map();
    let verts = 0;
    let index = 0;
    for (const q of pieces) {
      if (shapes.has(q.shapeKey)) continue;
      const geo = q.copy();
      shapes.set(q.shapeKey, { geo, id: -1 });
      verts += geo.attributes.position.count;
      index += geo.index?.count || 0;
      yield;
    }
    const parts = { value: null };
    const material = make.ink ? make.ink.clone() : make.crayon ? crayonArrayMaterial().clone() : batchPaint(make.paint, this.paints, parts, array);
    const mesh = new CityMesh(pieces.length, verts, index, material);
    mesh.name = `city ${key}`;
    if (make.ink) { mesh.isMesh = false; mesh.isLine = true; mesh.isLineSegments = true; }
    else {
      mesh.castShadow = make.o.castShadow;
      mesh.receiveShadow = make.o.receiveShadow;
      mesh.nearFirst = !make.paint?.see;
      if (make.paint?.see) mesh.renderOrder = 0.5; // after the other see-through things: water would paint over a lamp's glow
    }
    for (const s of shapes.values()) { s.id = mesh.addGeometry(s.geo); s.geo.dispose(); }
    yield;
    let data = null;
    if (make.paint) {
      const w = Math.ceil(Math.sqrt(pieces.length));
      data = new Float32Array(w * w * 4);
      parts.value = new THREE.DataTexture(data, w, w, THREE.RGBAFormat, THREE.FloatType);
      parts.value.needsUpdate = true;
    }
    for (const q of pieces) {
      q.mesh = mesh;
      q.id = mesh.addPiece(shapes.get(q.shapeKey).id, q.part.o.matrixWorld);
      const map = q.m?.map;
      if (data) data.set([q.row.i, q.row.pic?.layer ?? 0, map?.repeat.x ?? 1, map?.repeat.y ?? 1], q.id * 4);
      mesh.shown[q.id] = 0;
    }
    this.ext.add(mesh);
    this.meshes.push(mesh);
  }

  /** The picture arrays, to bring to the GPU before the first frame. */
  textures() { return [...this._pics.values()].flat().map((a) => a.texture); }

  _show(look, on) {
    if (look.on === on) return;
    look.on = on;
    for (const q of look.pieces) q.mesh.shown[q.id] = on ? 1 : 0;
  }

  /** The look of a mesh right now, or null while it draws itself (paint or shape the batch does not know). */
  _now(p) {
    let look = null;
    if (p.o.geometry === p.geo) {
      for (const l of p.looks) if (l.mat === p.o.material) { look = l; break; }
      if (look && !p.ink && this.paints.anyOdd) for (const q of look.pieces) if (q.row?.odd) { look = null; break; }
    }
    if ((look === null) !== p.own) {
      p.own = look === null;
      p.o.inBatch = !p.own;
      if (p.own) p.root.batchedWhole = false;
      if (p.own) p.o.layers.enable(0); else p.o.layers.disable(0); // (the ink cull takes over the layer of its lines)
    }
    if (look !== p.now) { if (p.now) this._show(p.now, false); p.now = look; }
    return look;
  }

  _visible(o) {
    for (let q = o; q !== this.ext; q = q.parent) if (!q || !q.visible) return false;
    return true;
  }

  /** Bring one mesh up to date. `place`: it may have moved. */
  _part(p, place) {
    const look = this._now(p);
    if (!look) { // it draws itself, but not farther than the rest
      if (p.cull) { if (p.cull.shown) p.o.layers.enable(0); else p.o.layers.disable(0); }
      return;
    }
    const on = (!p.cull || p.cull.shown) && (!p.ink || p.o.userData.inkShown !== false) && this._visible(p.o);
    this._show(look, on);
    if (on && place) for (const q of look.pieces) q.mesh.place(q.id, p.o.matrixWorld);
  }

  /** Once a drawn frame, after the matrices are fresh. */
  sync() {
    this.paints.sync();
    for (const g of this.groups) {
      if (!g.root.visible || g.root.parent !== this.ext) {
        if (g.shown) { g.shown = false; for (const p of g.parts) for (const l of p.looks) this._show(l, false); }
        continue;
      }
      g.shown = true;
      const place = !g.root.isAsleep;
      for (const p of g.parts) this._part(p, place);
    }
    if (this._next < Infinity) this._stillSome(STILL_PER_FRAME);
  }

  /** After the distance cull: what stands still only shows, hides or changes its look. Spread over a few frames. */
  queueStill() {
    this.paints.check();
    this._next = 0;
  }

  /** The same, all at once. */
  syncStill() {
    this.queueStill();
    this._stillSome(Infinity);
  }

  /** One root right now: a house whose details just came. */
  refresh(root) {
    const g = this._byRoot.get(root);
    if (!g) return;
    for (const p of g.parts) this._part(p, false);
    root.batchedWhole = !drawsItself(root);
  }

  _stillSome(budget) {
    const { still, groups } = this;
    const all = still.length + groups.length;
    let left = budget;
    for (; this._next < all && left > 0; this._next++) {
      const g = this._next < still.length ? still[this._next] : groups[this._next - still.length];
      if (this._next < still.length) for (const p of g.parts) this._part(p, false);
      g.root.batchedWhole = !drawsItself(g.root);
      left -= g.parts.length + 5;
    }
    if (this._next >= all) this._next = Infinity;
  }

  /**
   * What three.js has to look through to draw the city: not the sleepers that are wholly in the batch. It walks the
   * list twice a frame (view and shadows), and most of the 13,000 objects have nothing to draw.
   */
  toWalk(children) {
    const out = (this._walk ||= []);
    let n = 0;
    for (const c of children) if (!(c.batchedWhole && c.isAsleep)) out[n++] = c;
    out.length = n;
    return out;
  }

  /** A sleeper woke up: from now on it is a mover. */
  woke(root) {
    const i = this.still.findIndex((g) => g.root === root);
    if (i >= 0) this.groups.push(...this.still.splice(i, 1));
    if (this._next < Infinity) this._next = 0;
  }
}
