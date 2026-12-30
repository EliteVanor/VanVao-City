// V_87 (V_86: crayon parts only): the city in a few draws. Meshes that differ only in place, colour or picture are
// drawn together by one THREE.BatchedMesh per kind of paint (world3d-paint-logic.js). The meshes stay in the scene
// as before: they move, hide, change paint and fade there. This only copies where each one is.
//   - A mesh drawn here has layer 0 off and `inBatch` on.
//   - A mesh can have more than one look: `userData.looks` lists the materials it is known to swap between (a
//     building's far and near walls). With any other material or shape (burnt car, target glow) it draws itself.
import * as THREE from '../vendor/three.module.min.js';
import { crayonArrayMaterial, crayonBytes } from './world3d-crayon-array.js?v=136';
import { drawSlots, shapeCopy } from './world3d-batch.js?v=136';
import { paintKind, nearFirst, isGround, PAINT_ORDER } from './world3d-paint-logic.js?v=136';
import { PaintTable, PictureArray, batchPaint } from './world3d-paint.js?v=136';
import { RowTexture } from './world3d-rows.js?v=136';
import { listDrawers, toWalk } from './world3d-walk.js?v=136';
import { boxDistance, paceOf } from './world3d-view-logic.js?v=136';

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

/** The branch itself moved or turned: a parked car that drives off is not quiet any more. 2: it jumped to another place. */
function stirred(g) {
  const { position: p, quaternion: q } = g.node;
  const s = (g.at ||= new Float64Array(6));
  if (s[0] === p.x && s[1] === p.y && s[2] === p.z && s[3] === q.x && s[4] === q.y && s[5] === q.z) return 0;
  const far = Math.abs(s[0] - p.x) + Math.abs(s[1] - p.y) + Math.abs(s[2] - p.z) > JUMP_M;
  s[0] = p.x; s[1] = p.y; s[2] = p.z; s[3] = q.x; s[4] = q.y; s[5] = q.z;
  return far ? 2 : 1;
}

/** `city <paint> <throws><catches a shadow>[ #n]` without the first of the two and the number. */
const shaderOf = (name) => name.replace(/ #\d+$/, '').replace(/.(.)$/, '$1');

const SPLIT_M = 40; // a root whose movers stand farther apart than this is paced in parts

const JUMP_M = 3; // in one frame
const SPARE_M = 6; // room around a mover for what it did since its last turn, and a bubble over a head

const STILL_PER_FRAME = 200; // sleeping parts looked at a frame

const M = new THREE.Matrix4();
const FRUSTUM = new THREE.Frustum();
const BALL = new THREE.Sphere();
const AT = new THREE.Vector3();
const BOX = new THREE.Box3();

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
    this._sorted = new Uint32Array(count);
    this.nearFirst = false;
    this.groundFrom = Infinity; // V_131: from this piece on it is ground, top layer first
    this.places = new RowTexture(this._matricesTexture, 4);
    this.order = new RowTexture(this._indirectTexture, 1);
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
    this._ballAt(id, matrix.elements, matrix); // V_96: also when nothing "moved": three starts a piece at the origin, and the cathedral is built there
    return id;
  }

  place(id, matrix) {
    const e = matrix.elements;
    const at = id * 16;
    const d = this._matricesTexture.image.data;
    let same = true;
    for (let k = 0; k < 16; k++) { const v = Math.fround(e[k]); if (d[at + k] !== v) { d[at + k] = v; same = false; } }
    if (same) return false;
    this.places.touch(at);
    this._ballAt(id, e, matrix);
    return true;
  }

  /** Where the piece is and how big, for the look around. */
  _ballAt(id, e, matrix) {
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
    let above = 0; // how many of them are not ground
    look: for (let i = 0, k = 0; i < shown.length; i++, k += 4) {
      if (!shown[i]) continue;
      const x = b[k]; const y = b[k + 1]; const z = b[k + 2]; const r = -b[k + 3];
      for (let p = 0; p < 6; p++) {
        const { normal: q, constant } = planes[p];
        if (q.x * x + q.y * y + q.z * z + constant < r) continue look;
      }
      if (i < this.groundFrom) above = n + 1;
      ids[n] = i;
      if (this.nearFirst) depth[n] = (c[12] - x) * c[8] + (c[13] - y) * c[9] + (c[14] - z) * c[10] + r;
      n++;
    }
    const list = this.nearFirst ? nearFirst(ids, depth, above, this._sorted) : ids;
    if (list !== ids) for (let k = above; k < n; k++) list[k] = ids[k];
    const out = this._indirectTexture.image.data;
    for (let k = 0; k < n; k++) if (out[k] !== list[k]) { out[k] = list[k]; this.order.touch(k); }
    const bytes = geometry.index ? geometry.index.array.BYTES_PER_ELEMENT : 1;
    for (let k = 0; k < n; k++) {
      const g = this._geometryInfo[this._instanceInfo[out[k]].geometryIndex];
      this._multiDrawStarts[k] = g.start * bytes;
      this._multiDrawCounts[k] = g.count;
    }
    this.order.flush(renderer);
    this._multiDrawCount = n;
  }

  onBeforeShadow(renderer, object, camera, shadowCamera, geometry) { this.onBeforeRender(renderer, null, shadowCamera, geometry); }
}

export class CityBatch {
  /** `still`: roots that sleep. `movers`: roots that go about. All under `ext`. `cull`: the distance cull's items. */
  constructor(ext, { still = [], movers = [], cull = [], renderer = null, like = null, minParts = MIN_PARTS }) {
    this.minParts = minParts;
    this.ext = ext;
    this.renderer = renderer;
    // Only paints that batch has: one made in play must not need a new shader. (Throwing a shadow changes no shader, catching one does.)
    this.like = like && new Set(like.meshes.map((m) => shaderOf(m.name)));
    this.still = [];
    this.groups = [];
    this._byRoot = new Map();
    this._flipped = [];
    this._next = Infinity; // where the spread-out look at the sleepers is
    this.meshes = [];
    this.tables = []; // one per mesh: which paint and picture each piece uses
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
    this.groups = this.groups.flatMap((g) => this._split(g, g.root));
    yield;
    for (const arrays of this._pics.values()) for (const a of arrays) a.finish();
    for (const kind of this._kinds.values()) if (kind.pieces.length) yield* this._build(kind);
    for (const g of [...this.still, ...this.groups]) {
      for (const p of g.parts) {
        p.o.inBatch = true;
        if (p.cull) { p.cull.batched = true; p.cull.part = p; }
        p.o.layers.disable(0);
      }
    }
    for (const g of this.groups) g.reach = this._reachOf(g);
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
    const group = this._group(root, root, parts);
    into.push(group);
    this._byRoot.set(root, group);
  }

  /** `node`: the branch of `root` these parts hang on. `box`: where they are on the map. */
  _group(root, node, parts) { return { root, node, parts, shown: true, seen: true, box: null, quiet: 0 }; }

  /** V_93: a system with things all over town (activities, lucky cats) becomes a group per place, so each has its own pace. */
  _split(g, node) {
    const b = this._boxOf(g.parts);
    if (g.parts.length < 2 || Math.max(b[2] - b[0], b[3] - b[1]) < SPLIT_M) return [this._group(g.root, node, g.parts)];
    const byChild = new Map();
    for (const p of g.parts) {
      let c = p.o;
      while (c !== node && c.parent !== node) c = c.parent;
      if (!byChild.has(c)) byChild.set(c, []);
      byChild.get(c).push(p);
    }
    if (byChild.has(node)) return [this._group(g.root, node, g.parts)]; // its own shape is that big
    return [...byChild].flatMap(([c, parts]) => this._split({ root: g.root, parts }, c));
  }

  _boxOf(parts, b = [0, 0, 0, 0, 0, 0]) {
    b[0] = b[1] = b[4] = Infinity; b[2] = b[3] = b[5] = -Infinity;
    for (const { o } of parts) {
      const e = o.matrixWorld.elements;
      b[0] = Math.min(b[0], e[12]); b[1] = Math.min(b[1], e[14]); b[2] = Math.max(b[2], e[12]); b[3] = Math.max(b[3], e[14]);
      b[4] = Math.min(b[4], e[13]); b[5] = Math.max(b[5], e[13]);
    }
    return b;
  }

  /** V_105: how far things in this group stick out of its box of places, also those that draw themselves. */
  _reachOf(g) {
    const b = this._boxOf(g.parts);
    let reach = 0;
    g.node.traverse((o) => {
      if (o === g.node && !o.geometry) return;
      let r = 1;
      AT.setFromMatrixPosition(o.matrixWorld);
      if (o.geometry && !o.isSprite) {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        BALL.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
        AT.copy(BALL.center);
        r = BALL.radius;
      }
      reach = Math.max(reach, r + Math.hypot(boxDistance(b, AT.x, AT.z), Math.max(b[4] - AT.y, 0, AT.y - b[5])));
    });
    return Number.isFinite(reach) ? reach : Infinity;
  }

  /** Can this camera see the group? `planes` were set for this picture. */
  _inView(g, planes) {
    const b = g.box;
    const x = (b[0] + b[2]) / 2; const y = (b[4] + b[5]) / 2; const z = (b[1] + b[3]) / 2;
    const r = -(Math.hypot(b[2] - b[0], b[3] - b[1], b[5] - b[4]) / 2 + g.reach + SPARE_M);
    for (let i = 0; i < 6; i++) {
      const { normal: q, constant } = planes[i];
      if (q.x * x + q.y * y + q.z * z + constant < r) return false;
    }
    return true;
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
      if (!kind || (this.like && !this.like.has(shaderOf(`city ${this._keyOf(kind, light)}`))) || (kind.picture && (!g.attributes.uv || !this.renderer))) return null;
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
        kind: this._kind(this._keyOf(kind, light), { paint: kind, o }),
        shapeKey: `${g.uuid}|${where(list)}`,
        copy: () => shapeCopy(o, mat, list, { uv }),
        m,
      });
    }
    return this._look(mat, pieces);
  }

  _keyOf(kind, light) { return `${kind.key} ${kind.lit ? light : `${light[0]}0`}`; }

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
        const keep = g.parts.filter((p) => p.looks.every((l) => l.pieces.every((q) => q.kind.n >= this.minParts)));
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

  /** V_131: the wide flat pieces that stand still, the top layer first: what lies under it is then not painted. */
  _groundOf(pieces) {
    const still = new Set(this.still.flatMap((g) => g.parts));
    const found = [];
    for (const q of pieces) {
      if (!still.has(q.part)) continue;
      const { geometry, matrixWorld } = q.part.o;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const { min, max } = BOX.copy(geometry.boundingBox).applyMatrix4(matrixWorld);
      if (isGround([min.x, min.y, min.z, max.x, max.y, max.z])) found.push({ q, top: max.y, area: (max.x - min.x) * (max.z - min.z) });
    }
    return found.sort((a, b) => (Math.abs(b.top - a.top) > 1e-4 ? b.top - a.top : a.area - b.area)).map((f) => f.q); // as high: the smaller one lies on top
  }

  * _build({ key, make, pieces: all, array }) {
    const ground = make.paint && !make.paint.see ? this._groundOf(all) : [];
    const pieces = ground.length ? [...all.filter((q) => !ground.includes(q)), ...ground] : all;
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
      if (ground.length) {
        mesh.groundFrom = pieces.length - ground.length;
        mesh.renderOrder = PAINT_ORDER.ground;
        material.depthFunc = THREE.LessDepth; // what lies exactly on it was painted before it, and stays
      }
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
      this.tables.push(parts.value);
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

  /** V_130: frees everything this batch put on the graphics chip. The one place for it: the tables were forgotten before. */
  dispose() {
    for (const m of this.meshes) { this.ext.remove(m); m.dispose(); m.material.dispose(); }
    for (const t of [...this.tables, ...this.textures(), this.paints.texture]) t?.dispose();
    this.meshes = [];
    this.tables = [];
  }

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
      p.root.drawers = null;
      if (p.own) p.o.layers.enable(0); else p.o.layers.disable(0); // (the ink cull takes over the layer of its lines)
    }
    if (look !== p.now) { if (p.now) this._show(p.now, false); p.now = look; this._changed = true; }
    return look;
  }

  _visible(o) {
    for (let q = o; q !== this.ext; q = q.parent) if (!q || !q.visible) return false;
    return true;
  }

  /** Bring one mesh up to date. `place`: it may have moved. */
  _part(p, place, look = this._now(p)) {
    if (!look) { // it draws itself, but not farther than the rest
      if (p.cull || p.ink) { if (p.cull ? p.cull.shown : p.o.userData.inkShown !== false) p.o.layers.enable(0); else p.o.layers.disable(0); }
      return;
    }
    const on = (!p.cull || p.cull.shown) && (!p.ink || p.o.userData.inkShown !== false) && this._visible(p.o);
    if (look.on !== on) { this._show(look, on); this._changed = true; }
    if (on && place) for (const q of look.pieces) if (q.mesh.place(q.id, p.o.matrixWorld)) this._changed = true;
  }

  /** V_93: before the matrices are made fresh: who gets a turn this frame? Far or quiet things not every time. */
  pace(cam) {
    const { x, z } = cam.position;
    this._frame = (this._frame || 0) + 1;
    let planes = null;
    if (cam.isCamera) { // where it stands now, not where the last picture was taken
      cam.updateMatrixWorld();
      planes = FRUSTUM.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).planes;
    }
    for (let i = 0; i < this.groups.length; i++) {
      const g = this.groups[i];
      const seen = this._visible(g.node);
      const fresh = seen !== g.seen;
      g.seen = seen;
      if (!seen) { g.node.isResting = !fresh; continue; } // one last look, to hide its pieces
      const moved = stirred(g);
      if (moved) g.quiet = 0;
      const every = fresh || !g.box || moved === 2 ? 1
        : paceOf({ dist: boxDistance(g.box, x, z), quiet: g.quiet, whole: !g.root.drawnItself, asleep: g.root.isAsleep, seen: !planes || this._inView(g, planes) });
      g.node.isResting = every > 1 && (this._frame + i) % every !== 0;
    }
  }

  /** Once a drawn frame, after the matrices are fresh. */
  sync() {
    this.paints.sync();
    for (const p of this._flipped) this._part(p, false);
    this._flipped.length = 0;
    for (let i = 0; i < this.groups.length; i++) {
      const g = this.groups[i];
      if (!g.root.visible || g.root.parent !== this.ext) {
        if (g.shown) { g.shown = false; for (const p of g.parts) for (const l of p.looks) this._show(l, false); }
        continue;
      }
      if (g.shown && g.node.isResting) continue;
      g.shown = true;
      const place = !g.root.isAsleep;
      this._changed = false;
      if (!this._frame || (this._frame + i) % 2 === 0) for (const p of g.parts) this._part(p, place);
      else for (const p of g.parts) this._part(p, place, p.now); // V_93: other paint (a hit, a fire) is asked every second frame
      g.quiet = this._changed ? 0 : g.quiet + 1;
      if (!g.box || (this._changed && place)) g.box = this._boxOf(g.parts, g.box || undefined);
    }
    if (this._next < Infinity) this._stillSome(STILL_PER_FRAME);
    this.paints.flush(this.renderer);
    for (const m of this.meshes) m.places.flush(this.renderer);
  }

  /** V_93: the outlines that stand still, by how far they are. Their places are read once. */
  cullInk(x, z, dist) {
    this._ink ||= this._inkPlaces();
    const { parts, at } = this._ink;
    const sq = dist * dist;
    for (let i = 0; i < parts.length; i++) {
      const dx = at[i * 2] - x; const dz = at[i * 2 + 1] - z;
      const near = dx * dx + dz * dz < sq;
      const data = parts[i].o.userData;
      if (near === data.inkShown) continue;
      data.inkShown = near;
      this._flipped.push(parts[i]);
    }
  }

  _inkPlaces() {
    const parts = this.still.flatMap((g) => g.parts.filter((p) => p.ink));
    const at = new Float32Array(parts.length * 2);
    parts.forEach((p, i) => { const e = p.o.matrixWorld.elements; at[i * 2] = e[12]; at[i * 2 + 1] = e[14]; p.o.inkStill = true; });
    return { parts, at };
  }

  /** V_93: the distance check just showed or hid this one: it follows on the next picture, without a look at all the others. */
  flipped(part) { this._flipped.push(part); }

  /** Now and then: did something that stands still get other paint, or blink on? Spread over many frames. */
  queueStill() {
    this.paints.check();
    if (this._next === Infinity) this._next = 0;
  }

  /** The same, all at once. */
  syncStill() {
    this.queueStill();
    this._next = 0;
    this._stillSome(Infinity);
  }

  /** One root right now: a house whose details just came. */
  refresh(root) {
    const g = this._byRoot.get(root);
    if (!g) return;
    for (const p of g.parts) this._part(p, false);
    listDrawers(root);
  }

  _stillSome(budget) {
    const { still, groups } = this;
    const all = still.length + groups.length;
    let left = budget;
    for (; this._next < all && left > 0; this._next++) {
      const g = this._next < still.length ? still[this._next] : groups[this._next - still.length];
      if (this._next < still.length) for (const p of g.parts) this._part(p, false);
      if (!g.root.drawers) listDrawers(g.root);
      left -= g.parts.length + 5;
    }
    if (this._next >= all) this._next = Infinity;
  }

  /** What three.js has to look through to draw the city: only what draws itself (world3d-walk.js). */
  toWalk(children) { return toWalk(children, (this._walk ||= [])); }

  /** A sleeper woke up: from now on it is a mover. */
  woke(root) {
    const i = this.still.findIndex((g) => g.root === root);
    if (i >= 0) this.groups.push(...this.still.splice(i, 1));
    if (this._ink) { for (const p of this._ink.parts) p.o.inkStill = false; this._ink = null; } // read their places again
    if (this._next < Infinity) this._next = 0;
  }
}
