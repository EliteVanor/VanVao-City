// V_87 light everywhere: more kinds of paint share a draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { paintKind, nearFirst, MAX_LAYERS } from '../js/world3d-paint-logic.js?v=102';
import { PaintTable, PictureArray } from '../js/world3d-paint.js?v=102';
import { VIEWS, pickView, pixelRatios, phoneLateT, PHONE_LATE_S } from '../js/world3d-view-logic.js?v=102';
import { ADAPTIVE_RES, createAdaptiveRes, stepAdaptiveRes } from '../js/world3d-logic.js?v=102';
import { runNow, runSliced } from '../js/world3d-slices.js?v=102';
import { CityBatch, CityMesh } from '../js/world3d-city-batch.js?v=102';
import { shapeCopy } from '../js/world3d-batch.js?v=102';
import { setupCrayonArray } from '../js/world3d-crayon-array.js?v=102';

const canvas = (w = 256, h = w) => ({ width: w, height: h, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray(w * h * 4) }) }) });
const picture = (w, h) => { const t = new THREE.CanvasTexture(canvas(w, h)); t.colorSpace = THREE.SRGBColorSpace; return t; };
const renderer = { getContext: () => ({}), properties: { get: () => ({}) }, coordinateSystem: THREE.WebGLCoordinateSystem };

test('V_87 paint kinds: colour and opacity never split a draw, anything the batch cannot do does', () => {
  const kind = (o, lit) => paintKind(new (lit ? THREE.MeshToonMaterial : THREE.MeshBasicMaterial)(o))?.key ?? null;
  assert.equal(kind({ color: 1 }), kind({ color: 0xff0000 }));
  assert.equal(kind({ transparent: true, opacity: 0.2 }), kind({ transparent: true, opacity: 0.9, color: 5 }));
  assert.notEqual(kind({}), kind({}, true));
  assert.notEqual(kind({}), kind({ side: THREE.DoubleSide }));
  assert.equal(kind({ map: picture(256, 64) }), kind({ map: picture(256, 64), color: 9 }));
  assert.notEqual(kind({ map: picture(256, 64) }), kind({ map: picture(64, 128) }));
  const rolling = picture(64, 64); rolling.wrapS = rolling.wrapT = THREE.RepeatWrapping; rolling.offset.y = 0.4;
  const photo = new THREE.Texture({ width: 64, height: 64 }); photo.colorSpace = THREE.SRGBColorSpace;
  for (const o of [{ blending: THREE.AdditiveBlending }, { fog: false }, { alphaTest: 0.5 }, { vertexColors: true }, { side: THREE.BackSide },
    { depthTest: false }, { polygonOffset: true }, { map: rolling }, { map: photo }, { map: picture(1024, 512) }]) assert.equal(kind(o), null, JSON.stringify(Object.keys(o)));
  assert.equal(paintKind(new THREE.ShaderMaterial()), null);
  const patched = new THREE.MeshBasicMaterial(); patched.onBeforeCompile = () => {};
  assert.equal(paintKind(patched), null);
});

test('V_87 near pieces are drawn first, none lost', () => {
  const depth = Float32Array.from([90, 2, 400, 0, 30, -3]);
  const out = [...nearFirst(Uint32Array.from([10, 11, 12, 13, 14, 15]), depth, 6, new Uint32Array(6))];
  assert.deepEqual(new Set(out.slice(0, 2)), new Set([13, 15]));
  assert.deepEqual(out.slice(2), [11, 14, 10, 12]);
});

test('V_87 the paint table follows a fading material, grows, and spots a changed one', () => {
  const t = new PaintTable();
  const glow = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });
  const r = t.row(glow);
  assert.equal(t.row(glow), r);
  t.sync();
  t.flush(null); t.sync();
  assert.equal(t.lines.hi, -1, 'nothing changed: no upload');
  glow.opacity = 0.75; t.sync();
  assert.equal(t.texture.image.data[r.i * 8 + 3], 0.75);
  assert.equal(t.lines.hi, 0, 'one row to send (V_93)');
  for (let i = 0; i < 300; i++) t.row(new THREE.MeshBasicMaterial());
  assert.equal(t.uniform.value.image.data[r.i * 8 + 3], 0.75, 'still there in the bigger table');
  t.check(); assert.equal(r.odd, false);
  glow.blending = THREE.AdditiveBlending; t.check(); assert.equal(r.odd, true);
});

test('V_87 a picture that is painted again reaches its layer; one that changed size does not', () => {
  const a = new PictureArray(renderer, { w: 64, h: 64, wrap: THREE.ClampToEdgeWrapping });
  const maps = [picture(64, 64), picture(64, 64)];
  assert.deepEqual([a.layerOf(maps[0]), a.layerOf(maps[1]), a.layerOf(maps[0])], [0, 1, 0]);
  a.finish();
  const t = new PaintTable();
  const r = t.row(new THREE.MeshBasicMaterial({ map: maps[1] }));
  r.pic = { array: a, layer: 1 };
  t.check(); assert.equal(a.dirty.size, 0);
  maps[1].needsUpdate = true; t.check();
  assert.deepEqual([...a.dirty], [1]);
  maps[1].image = canvas(128); maps[1].needsUpdate = true; t.check();
  assert.equal(r.odd, true);
  assert.equal(MAX_LAYERS, 256);
});

test('V_87 a slot of a shape keeps only its own corners', () => {
  const box = new THREE.BoxGeometry(2, 2, 2);
  const geo = shapeCopy({ geometry: box }, new THREE.MeshBasicMaterial(), [box.groups[2]], { uv: true });
  assert.deepEqual([geo.attributes.position.count, geo.index.count], [4, 6]);
  for (let i = 0; i < 4; i++) assert.equal(geo.attributes.position.getY(i), 1, 'the top');
});

test('V_87 houses: far and near walls are two looks of one mesh, any other paint draws itself', () => {
  setupCrayonArray({ getContext: () => ({}) }, () => {});
  const wax = (n) => { const map = new THREE.Texture(); map.userData.crayon = new Uint8Array([n, 1, 1, 0]); const m = new THREE.MeshToonMaterial({ map }); m.userData.shared = true; return m; };
  const roof = wax(9); const near = wax(5);
  const ext = new THREE.Group();
  const houses = Array.from({ length: 5 }, (_, i) => {
    const wall = new THREE.MeshToonMaterial({ color: i * 1000, map: picture(256) });
    const far = [wall, wall, roof, roof, wall, wall]; const close = [near, near, roof, roof, near, near];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), far);
    mesh.userData.swaps = [0, 1, 4, 5]; mesh.userData.looks = [far, close];
    mesh.position.x = i * 10; ext.add(mesh);
    return { mesh, far, close };
  });
  ext.updateMatrixWorld(true);
  const b = runNow(new CityBatch(ext, { still: houses.map((h) => h.mesh), renderer }).build());
  assert.equal(b.count, 5);
  assert.equal(b.meshes.length, 2, 'walls with a picture, and crayon');
  const seen = () => b.meshes.reduce((n, m) => n + m.shown.reduce((x, y) => x + y, 0), 0);
  assert.equal(seen(), 10, 'far: walls and roof apart');
  houses[0].mesh.material = houses[0].close; b.syncStill();
  assert.equal(seen(), 9, 'near: all crayon, one piece');
  assert.equal(houses[0].mesh.layers.isEnabled(0), false);
  houses[1].mesh.material = new THREE.MeshBasicMaterial(); b.syncStill();
  assert.equal(seen(), 7);
  assert.equal(houses[1].mesh.layers.isEnabled(0), true);
  houses[1].mesh.material = houses[1].far; houses[0].mesh.material = houses[0].far; b.syncStill();
  assert.deepEqual([seen(), houses[1].mesh.layers.isEnabled(0)], [10, false]);
});

test('V_87 a mesh with one unknown material stays whole and draws itself', () => {
  const ext = new THREE.Group();
  const odd = new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending }); const flat = new THREE.MeshBasicMaterial();
  for (let i = 0; i < 6; i++) ext.add(new THREE.Mesh(new THREE.BoxGeometry(), i < 5 ? flat : [flat, flat, flat, flat, flat, odd]));
  ext.updateMatrixWorld(true);
  const b = runNow(new CityBatch(ext, { still: [...ext.children], renderer }).build());
  assert.equal(b.count, 5);
  assert.equal(ext.children[5].layers.isEnabled(0), true);
});

test('V_87 a repainted car fades out at the same distance as before', () => {
  const ext = new THREE.Group();
  const flat = new THREE.MeshBasicMaterial();
  for (let i = 0; i < 5; i++) ext.add(new THREE.Mesh(new THREE.BoxGeometry(), flat));
  ext.updateMatrixWorld(true);
  const [car] = ext.children; const cull = [{ obj: car, shown: true }];
  const b = runNow(new CityBatch(ext, { movers: [...ext.children], cull, renderer }).build());
  car.material = new THREE.MeshBasicMaterial({ color: 5 }); b.sync();
  assert.equal(car.layers.isEnabled(0), true);
  cull[0].shown = false; b.sync();
  assert.equal(car.layers.isEnabled(0), false);
});

test('V_87 the batch finds what a camera sees', () => {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const m = new CityMesh(3, 24, 36, new THREE.MeshBasicMaterial());
  m.nearFirst = true;
  const shape = m.addGeometry(box);
  assert.equal(m.colorTexture, null, 'else three r170 works out the shader again every frame');
  const at = (x, z) => new THREE.Matrix4().makeTranslation(x, 0, z);
  const ids = [m.addPiece(shape, at(0, -50)), m.addPiece(shape, at(0, 50)), m.addPiece(shape, at(0, -5))];
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 200); cam.updateMatrixWorld(true);
  const look = () => { m.onBeforeRender(renderer, null, cam, m.geometry); return [...m._indirectTexture.image.data.slice(0, m._multiDrawCount)]; };
  assert.deepEqual(look(), [ids[2], ids[0]], 'behind the camera is out, near first');
  m.place(ids[1], at(3, -20)); m.shown[ids[0]] = 0;
  assert.deepEqual(look(), [ids[2], ids[1]]);
  assert.equal(m._multiDrawCounts[0], 36);
});

test('V_87 slices: rest when the time is up, tell how far it is, pass errors on', async () => {
  let t = 0; let rests = 0; const seen = [];
  const work = function* () { for (let i = 0; i < 10; i++) { t += 10; yield i / 10; } return 'built'; };
  const out = await runSliced(work(), { ms: 25, now: () => t, rest: async () => { rests++; }, onProgress: (p) => seen.push(p) });
  assert.deepEqual([out, rests, seen.length], ['built', 3, 10]);
  await assert.rejects(runSliced((function* () { yield; throw new Error('no WebGL'); }()), { rest: async () => {} }), /no WebGL/);
});

test('V_87 the opening screen: progress only grows, and it leaves on success and on failure', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const src = read('js/world3d.js');
  const init = src.slice(src.indexOf('  * _initScene() {'), src.indexOf('  * _batchSmallParts() {'));
  const marks = [...init.matchAll(/yield (0\.\d+);/g)].map((m) => Number(m[1]));
  assert.ok(marks.length > 8);
  assert.deepEqual(marks, [...marks].sort((a, b) => a - b));
  const main = read('js/main.js');
  assert.match(main, /world3d\.start\(\);[\s\S]{0,300}showOpening\(null\)\);\n    lift\(\);/);
  assert.match(main, /c\.inert = p !== null/, 'no button can be reached before there is a world');
  assert.match(main, /show\('entrance'\); showOpening\(null\);/);
  assert.match(main, /await opening\.build\(showOpening\);\n      world3d = opening;/, 'nobody reaches a half-built world');
});

test('V_87 a phone that stays slow draws less city, one on battery saver does not', () => {
  const play = (ms) => {
    let r = createAdaptiveRes(1.5, 1); let t = 0; let sec = 0;
    while (sec < 60 && t < PHONE_LATE_S) { r = stepAdaptiveRes(r, ms); t = phoneLateT(t, r, ms, ADAPTIVE_RES.slowMs); sec += ms / 1000; }
    return sec;
  };
  assert.equal(Math.round(play(16.7)), 60, 'fast: never');
  assert.equal(Math.round(play(33.4)), 60, '30 a second whatever the size: never');
  assert.ok(play(45) < 12, 'slow: within 12 seconds');
  assert.equal(pickView({ phone: true }), 'phone');
  assert.equal(pickView({ phone: true, quality: 'light' }), 'phoneLight');
  assert.equal(pickView({ phone: true, learned: 'phoneLight' }), 'phoneLight');
  assert.equal(pickView({ phone: true, learned: 'light' }), 'phone', 'learned on a laptop window');
  assert.equal(pickView({ learned: 'phoneLight' }), 'smooth');
  assert.deepEqual(pixelRatios('phoneLight', { dpr: 3 }), { max: 1.5, min: 1 });
  for (const k of ['detail', 'ink', 'people', 'cars', 'near', 'drop', 'far', 'half']) assert.ok(VIEWS.phoneLight[k] < VIEWS.phone[k], k);
  for (const v of Object.values(VIEWS)) assert.ok(v.fogFar < v.far && v.near < v.drop);
});

test('V_87 three.js only walks what still draws itself', () => {
  const ext = new THREE.Group();
  const flat = new THREE.MeshBasicMaterial();
  const roots = Array.from({ length: 5 }, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(), flat)); ext.add(g); g.isAsleep = true; return g; });
  roots[1].add(new THREE.Sprite());
  const detail = new THREE.Group(); detail.visible = false; detail.userData.lodDetail = true; detail.add(new THREE.Sprite()); roots[2].add(detail);
  const blink = new THREE.Sprite(); blink.visible = false; roots[3].add(blink);
  ext.updateMatrixWorld(true);
  const b = runNow(new CityBatch(ext, { still: roots, renderer }).build());
  const late = new THREE.Group(); ext.add(late);
  // V_93: not the root any more, only the things in it that draw themselves.
  const walked = () => { const l = b.toWalk(ext.children); return [...roots, late].map((r) => l.filter((o) => { for (let q = o; q; q = q.parent) if (q === r) return true; return false; }).length); };
  assert.deepEqual(walked(), [0, 1, 0, 0, 0, 1], 'a name tag, anything new');
  blink.visible = true;
  assert.equal(walked()[3], 1, 'a thing that blinks on: at once');
  detail.visible = true;
  assert.equal(walked()[2], 1, 'near a house');
  roots[4].children[0].material = new THREE.MeshBasicMaterial(); b.syncStill();
  assert.equal(walked()[4], 1, 'a repainted wall');
  const hat = new THREE.Mesh(new THREE.BoxGeometry(), flat); roots[0].children[0].add(hat);
  assert.deepEqual(b.toWalk(ext.children).filter((o) => o === roots[0]), [roots[0]], 'something new in it: walked whole, at once');
  b.syncStill();
  assert.equal(b.toWalk(ext.children).includes(hat), true);
  roots[0].children[0].remove(hat); b.syncStill();
  assert.equal(walked()[0], 0);
  assert.equal(ext.children.length, 7, 'the scene itself is untouched');
});

test('V_87 after a distance check the sleepers are looked at over a few frames', () => {
  const ext = new THREE.Group();
  const flat = new THREE.MeshBasicMaterial(); const geo = new THREE.BoxGeometry();
  const roots = Array.from({ length: 30 }, () => { const g = new THREE.Group(); for (let i = 0; i < 100; i++) g.add(new THREE.Mesh(geo, flat)); ext.add(g); return g; });
  ext.updateMatrixWorld(true);
  const b = runNow(new CityBatch(ext, { still: roots, renderer }).build());
  const shown = () => b.meshes[0].shown.reduce((x, y) => x + y, 0);
  for (const r of roots) r.visible = false;
  b.sync(); assert.equal(shown(), 3000, 'nobody asked');
  b.queueStill();
  const seen = []; for (let i = 0; i < 18; i++) { b.sync(); seen.push(shown()); b.queueStill(); } // V_93: 200 a frame; asking again does not start over
  assert.ok(seen[0] > 2600 && seen[0] < 2900, String(seen));
  assert.equal(seen[17], 0);
});
