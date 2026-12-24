// V_93 no hitches: the worst frames by name, tables that send only what changed, houses built in slices.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { HITCH, createClock, topParts, keepWorst, hitchLine } from '../js/hitch-logic.js?v=107';
import { dirtyRuns, RowTexture } from '../js/world3d-rows.js?v=107';
import { HouseKits, HOUSES, nextHouse } from '../js/world3d-houses.js?v=107';
import { VIEWS, PACE, paceOf, boxDistance } from '../js/world3d-view-logic.js?v=107';
import { CityBatch } from '../js/world3d-city-batch.js?v=107';
import { mergePieces, mergeWork } from '../js/world3d-kit.js?v=107';
import { refreshMatrices } from '../js/world3d-batch.js?v=107';
import { runNow } from '../js/world3d-slices.js?v=107';

test('V_93 the clock gives a part its own time, not the time of a part inside it', () => {
  let t = 0;
  const c = createClock(() => t);
  c.run('camera', () => { t += 2; c.run('nét mực', () => { t += 5; }); t += 1; });
  assert.deepEqual([...c.parts], [['camera', 3], ['nét mực', 5]]);
  assert.deepEqual(topParts(c.parts, 10).map((p) => [p.name, p.ms]), [['nét mực', 5], ['camera', 3], ['khác', 2]]);
  assert.throws(() => c.run('vỡ', () => { t += 1; throw new Error('x'); }), /x/);
  c.run('vẽ', () => { t += 1; });
  assert.equal(c.parts.get('vỡ'), 1, 'a part that throws is closed');
  c.reset(); assert.equal(c.parts.size, 0);
});

test('V_93 the list keeps the worst frames, longest first, and says when it was not our code', () => {
  const list = [];
  const f = (workMs, gapMs = 16.7) => ({ workMs, gapMs, t: 3, x: 1.2, z: -4, top: [{ name: 'vẽ', ms: workMs }], shapes: 2, pictures: 0, shaders: 0 });
  for (let i = 1; i <= 40; i++) keepWorst(list, f(i));
  assert.equal(list.length, HITCH.keep);
  assert.deepEqual(list.slice(0, 3).map((r) => r.workMs), [40, 39, 38]);
  assert.equal(keepWorst(list, f(5)), false);
  assert.equal(keepWorst(list, f(4, 300)), true, 'very late with little work');
  assert.equal(list[0].ours, false);
  assert.match(hitchLine(list[0]), /máy bận/);
  assert.equal(hitchLine(list[1]), '40.0 ms · vẽ 40.0 · +2 khối · (1, -4) giây 3');
});

test('V_93 changed rows go out in runs', () => {
  const rows = new Uint8Array(20); for (const y of [2, 3, 5, 12, 19]) rows[y] = 1;
  assert.deepEqual(dirtyRuns(rows, 2, 19, []), [2, 4, 12, 1, 19, 1]);
  assert.deepEqual(dirtyRuns(new Uint8Array(4), 0, 3, []), []);
});

test('V_93 a table sends only its changed rows, and all of it to a new or restored graphics context', () => {
  const tex = new THREE.DataTexture(new Float32Array(8 * 8 * 4), 8, 8, THREE.RGBAFormat, THREE.FloatType);
  const sent = [];
  const gl = { pixelStorei() {}, texSubImage2D: (...a) => sent.push([a[3], a[5], a[9]]) };
  const props = {};
  const renderer = { getContext: () => gl, properties: { get: () => props }, state: { bindTexture() {} } };
  const rows = new RowTexture(tex, 4);
  rows.touch(0); rows.flush(renderer);
  assert.deepEqual(sent, []); assert.equal(tex.version, 1, 'three has not made it yet: three sends it');
  Object.assign(props, { __webglTexture: {}, __version: 1 });
  rows.touch(8 * 4 * 3 + 5); rows.touch(8 * 4 * 4); rows.flush(renderer);
  assert.deepEqual(sent, [[3, 2, 8 * 4 * 3]]); assert.equal(tex.version, 1);
  rows.flush(renderer); assert.equal(sent.length, 1, 'nothing changed: nothing sent');
  delete props.__webglTexture; rows.touch(0); rows.flush(renderer);
  assert.equal(tex.version, 2);
});

const house = (x, log = []) => ({
  x, z: 0, kit: null, near: false, root: {}, detailGroup: new THREE.Group(), setNear: (on) => log.push([x, on]),
  * kitWork() { for (let i = 0; i < 5; i++) yield; const g = new THREE.Group(); g.userData.dispose = () => log.push([x, 'freed']); return g; },
});
const town = (items) => ({ buildingLodItems: items, camera: { position: { x: 0, z: 0 } }, view: { v: { near: 90, drop: 150, kitMs: 1, lite: true } }, cityBatch: { refresh() {}, syncStill() {} } });

test('V_93 a house is built in slices before you arrive, shown when you are near, freed far away', () => {
  const log = []; const h = house(100, log); const none = { ...house(10), * kitWork() { none.asked = (none.asked || 0) + 1; return null; } };
  const w = town([h, none]); let t = 0;
  const k = new HouseKits(w, () => { t += 0.4; return t; });
  k.check();
  let frames = 0; while ((k.job || k.wait) && frames < 50) { k.step(); frames++; }
  assert.ok(frames > 2, 'more than one frame'); assert.ok(h.kit); assert.equal(none.kit, false);
  assert.equal(h.detailGroup.visible, false); assert.deepEqual(log, [], 'too far to show');
  k.check(); assert.equal(none.asked, 1, 'a house without details is asked once'); assert.equal(k.wait, false);
  w.camera.position.x = 20; k.check();
  assert.equal(h.detailGroup.visible, true); assert.deepEqual(log, [[100, true]]);
  w.camera.position.x = -200; k.check();
  assert.deepEqual(log, [[100, true], [100, 'freed'], [100, false]]); assert.equal(h.kit, null);
  w.camera.position.x = 90; k.check(true);
  assert.ok(h.kit && h.near, 'a warp builds at once');
});

test('V_93 the nearest house goes first, and none is built where it would be dropped again', () => {
  const items = [house(80), house(-30), house(300)];
  assert.equal(nextHouse(items, 0, 0, 115), items[1]);
  items[1].kit = false; assert.equal(nextHouse(items, 0, 0, 115), items[0]);
  items[0].kit = {}; assert.equal(nextHouse(items, 0, 0, 115), null);
  for (const [k, v] of Object.entries(VIEWS)) { assert.ok(v.near + HOUSES.aheadM < v.drop, k); assert.ok(v.kitMs > 0 && v.kitMs <= 2, k); }
});

test('V_93 a house built in steps is the house built at once', () => {
  const pieces = Array.from({ length: 100 }, (_, i) => [i % 3 ? 'b' : 'co', i, 1, 2, 1, 2, 0.5, '#ff8040', i]);
  const work = mergeWork(pieces); let steps = 0; let r = work.next();
  while (!r.done) { mergePieces(pieces.slice(0, 40)); steps++; r = work.next(); } // another house in between
  assert.ok(steps >= 3);
  assert.deepEqual(r.value.geometry.attributes.position.array, mergePieces(pieces).geometry.attributes.position.array);
  assert.deepEqual(r.value.edges.attributes.position.array, mergePieces(pieces).edges.attributes.position.array);
});

test('V_93 what the distance checks flip follows on the next picture; standing outlines are read once', () => {
  const ext = new THREE.Group(); const flat = new THREE.MeshBasicMaterial(); const ink = new THREE.LineBasicMaterial();
  const box = new THREE.BoxGeometry(); const edges = new THREE.EdgesGeometry(box);
  const roots = Array.from({ length: 6 }, (_, i) => {
    const g = new THREE.Group(); g.position.x = i * 20; const m = new THREE.Mesh(box, flat); const l = new THREE.LineSegments(edges, ink); l.userData.ink = true; g.add(m, l); ext.add(g); g.isAsleep = true; return g;
  });
  ext.updateMatrixWorld(true);
  const cull = roots.map((g) => ({ obj: g.children[0], shown: true }));
  const b = runNow(new CityBatch(ext, { still: roots, cull }).build());
  const lit = () => b.meshes.map((m) => m.shown.reduce((x, y) => x + y, 0));
  assert.deepEqual(lit().sort(), [6, 6]);
  b.cullInk(0, 0, 50);
  cull[5].shown = false; b.flipped(cull[5].part);
  b.sync();
  assert.deepEqual(lit().sort(), [3, 5], 'without waiting for the sweep');
  assert.ok(roots[0].children[1].inkStill, 'the scene walk leaves it out');
  b.woke(roots[0]);
  assert.equal(roots[0].children[1].inkStill, false, 'awake: its line is followed again');
  b.cullInk(0, 0, 500); b.sync();
  assert.equal(roots[1].children[1].inkStill, true);
  assert.ok(roots[5].children[1].userData.inkShown);
});

test('V_93 the recorder is only in the measuring overlay', () => {
  const src = (n) => readFileSync(new URL(`../js/${n}`, import.meta.url), 'utf8');
  assert.match(src('world3d-perf.js'), /watchHitches\(world\)/);
  for (const n of ['world3d.js', 'main.js', 'preload.js']) assert.doesNotMatch(src(n), /hitch/);
});

test('V_93 pace: near and moving every frame, far or quiet less often', () => {
  assert.deepEqual([0, 131, 201, 351].map((dist) => paceOf({ dist })), [1, 2, 4, 12]);
  assert.equal(paceOf({ dist: 5, quiet: PACE.quietFrames, whole: true }), 4);
  assert.equal(paceOf({ dist: 5, quiet: PACE.quietFrames, whole: false }), 1, 'a name tag in it may still bob');
  assert.equal(paceOf({ dist: 0, asleep: true }), 8);
  assert.deepEqual([boxDistance([0, 0, 10, 10], 5, 5), boxDistance([0, 0, 10, 10], 13, 14)], [0, 5]);
});

test('V_93 a system with things all over town is paced place by place, and nothing hidden or shown is missed', () => {
  const ext = new THREE.Group(); const flat = new THREE.MeshBasicMaterial(); const box = new THREE.BoxGeometry();
  const sys = new THREE.Group(); ext.add(sys);
  const places = [0, 160, 500].map((x) => { const g = new THREE.Group(); g.position.x = x; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(box, flat); m.position.y = i; g.add(m); } sys.add(g); return g; });
  const car = new THREE.Group(); car.position.x = 5; for (let i = 0; i < 3; i++) car.add(new THREE.Mesh(box, flat)); ext.add(car);
  ext.updateMatrixWorld(true);
  const b = runNow(new CityBatch(ext, { movers: [sys, car] }).build());
  assert.equal(b.groups.length, 4);
  const cam = { position: { x: 0, z: 0 } };
  const seen = places.map(() => new Set());
  const piece = (o) => b.groups.flatMap((g) => g.parts).find((p) => p.o === o).looks[0].pieces[0];
  const m = new THREE.Matrix4(); const xOf = (o) => piece(o).mesh.getMatrixAt(piece(o).id, m).elements[12];
  const frame = () => { b.pace(cam); refreshMatrices(ext); b.sync(); };
  for (let f = 1; f <= 48; f++) {
    for (const g of places) g.position.x += 0.01;
    frame(); places.forEach((g, i) => seen[i].add(xOf(g.children[0])));
  }
  assert.ok(seen[0].size >= 48, `near ${seen[0].size}`); assert.ok(seen[1].size > 20 && seen[1].size < 30, `far ${seen[1].size}`); assert.ok(seen[2].size < 8, `very far ${seen[2].size}`);
  b.syncStill();
  let looked = 0; const kid = car.children[0]; const upd = kid.updateMatrix; kid.updateMatrix = function u() { looked++; upd.call(this); };
  for (let f = 0; f < 40; f++) frame();
  looked = 0; for (let f = 0; f < 40; f++) frame();
  assert.equal(looked, 10, 'a parked car: every fourth frame');
  car.position.x = 9; frame(); assert.equal(xOf(kid), 9, 'it drives off: at once');
  const on = (o) => piece(o).mesh.shown[piece(o).id];
  places[2].visible = false; frame(); assert.equal(on(places[2].children[0]), 0, 'hidden at once, however far');
  frame(); places[2].visible = true; frame(); assert.equal(on(places[2].children[0]), 1);
  car.visible = false; frame(); assert.equal(on(kid), 0);
  car.visible = true; frame(); assert.equal(on(kid), 1);
});
