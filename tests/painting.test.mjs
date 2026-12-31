// V_131: what is hidden is not painted. The ground and the sky go last, and a slow laptop with a big screen may draw fewer pixels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { isGround, PAINT_ORDER } from '../js/world3d-paint-logic.js?v=137';
import { CityBatch } from '../js/world3d-city-batch.js?v=137';
import { behindAll } from '../js/world3d-shade.js?v=137';
import { pixelRatios, createKeeper, stepKeeper, PIXELS, FEWEST_PIXELS } from '../js/world3d-view-logic.js?v=137';
import { HouseKits } from '../js/world3d-houses.js?v=137';
import { runNow } from '../js/world3d-slices.js?v=137';

const renderer = { getContext: () => ({}), properties: { get: () => ({}) }, coordinateSystem: THREE.WebGLCoordinateSystem };
const FLAT = new THREE.MeshBasicMaterial();

/** A small town: boxes, then stretches of ground [side in metres, height]. The camera looks at it from the south. */
function town(grounds, { movers = [] } = {}) {
  const ext = new THREE.Group();
  for (const z of [-60, -10, -30, -20]) { const m = new THREE.Mesh(new THREE.BoxGeometry(), FLAT); m.position.set(0, 1, z); ext.add(m); }
  const planes = grounds.map(([side, y]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(side, side), FLAT);
    m.rotation.x = -Math.PI / 2; m.position.set(0, y, -30); ext.add(m);
    return m;
  });
  ext.updateMatrixWorld(true);
  const moving = movers.map((i) => planes[i]);
  const b = runNow(new CityBatch(ext, { still: ext.children.filter((o) => !moving.includes(o)), movers: moving, renderer }).build());
  const [mesh] = b.meshes;
  b.sync();
  const cam = new THREE.PerspectiveCamera(60, 1, 0.5, 900); cam.position.set(0, 3, 0); cam.updateMatrixWorld(true);
  mesh.onBeforeRender(renderer, null, cam, mesh.geometry);
  const at = new THREE.Matrix4();
  const drawn = [...mesh._indirectTexture.image.data.slice(0, mesh._multiDrawCount)].map((id) => { mesh.getMatrixAt(id, at); return [at.elements[14], +at.elements[13].toFixed(3), id]; });
  return { mesh, drawn, b };
}

test('V_131 what counts as ground: flat and wide', () => {
  assert.equal(isGround([0, 0, 0, 100, 0.02, 100]), true);
  assert.equal(isGround([0, 0, 0, 100, 3, 100]), false, 'a house');
  assert.equal(isGround([0, 0, 0, 5, 0.02, 5]), false, 'a rug');
  assert.ok(0 < PAINT_ORDER.ground && PAINT_ORDER.ground < PAINT_ORDER.onGround && PAINT_ORDER.onGround < PAINT_ORDER.sky);
});

test('V_131 the ground is painted after everything on it, its top layer first', () => {
  const { mesh, drawn } = town([[300, 0], [200, 0.04], [250, 0.015]]);
  assert.deepEqual(drawn.map(([z, y]) => (y === 1 ? z : y)), [-10, -20, -30, -60, 0.04, 0.015, 0], 'near houses, far houses, road, pavement, meadow');
  assert.equal(mesh.renderOrder, PAINT_ORDER.ground, 'and after the other batches');
  assert.equal(mesh.material.depthFunc, THREE.LessDepth, 'what lies exactly on it was painted before it, and stays');
});

test('V_131 two stretches at one height: the smaller one wins, whichever was built first', () => {
  for (const list of [[[300, 0], [200, 0]], [[200, 0], [300, 0]]]) {
    const { mesh, drawn } = town(list);
    const first = drawn.at(-2)[2];
    assert.ok(mesh.ball[first * 4 + 3] < 150, 'the smaller one is painted first and the other one loses');
  }
});

test('V_131 a batch without ground, and ground that moves, stay as they were', () => {
  const none = town([]);
  assert.deepEqual([none.mesh.renderOrder, none.mesh.groundFrom, none.mesh.material.depthFunc], [0, Infinity, THREE.LessEqualDepth]);
  assert.equal(town([[300, 0]], { movers: [0] }).mesh.groundFrom, Infinity, 'its height may change: no fixed order');
});

test('V_131 the sky lies behind everything, whatever its size', () => {
  const shader = { vertexShader: THREE.ShaderLib.basic.vertexShader };
  behindAll(shader);
  assert.match(shader.vertexShader, /#include <project_vertex>\s+gl_Position\.z = gl_Position\.w;/);
  const src = readFileSync(new URL('../js/world3d-outside.js', import.meta.url), 'utf8');
  assert.match(src, /dome\.renderOrder = PAINT_ORDER\.sky;\s+dome\.material\.onBeforeCompile = behindAll;/);
});

test('V_131 the far beach is above the highest wave', () => {
  const src = readFileSync(new URL('../js/world3d-outside.js', import.meta.url), 'utf8');
  const [, base, wave] = src.match(/ocean\.position\.y = (-?[\d.]+) \+ Math\.sin\([^;]*\) \* ([\d.]+);/).map(Number);
  const sand = Number(src.match(/const sandY = (-?[\d.]+);/)[1]);
  assert.ok(sand > base + wave, `${sand} against ${base + wave}`);
  assert.equal([...src.matchAll(/sand(?:North|South)\.position\.set\(192\.5, sandY,/g)].length, 2);
});

test('V_131 a slow laptop may go down to about a million pixels on every screen', () => {
  for (const [w, h, dpr] of [[1440, 900, 2], [1920, 1080, 1], [2560, 1440, 1], [3440, 1440, 1], [3840, 2160, 1], [1920, 1080, 2], [5120, 2880, 1]]) {
    let s = createKeeper('smooth', pixelRatios('smooth', { dpr, w, h }));
    for (let i = 0; i < 1500; i++) s = stepKeeper(s, 40, 4); // a minute at 25 a second, not because of our code
    assert.equal(s.view, 'light');
    const pixels = w * h * s.ratio ** 2;
    assert.ok(pixels <= Math.max(FEWEST_PIXELS, w * h * 0.09) * 1.001, `${w}x${h}@${dpr} stops at ${pixels}`); // never blurrier than 0.3
    const light = pixelRatios('light', { dpr, w, h });
    assert.ok(w * h * light.max ** 2 <= PIXELS.light || w > 5000, `${w}x${h}: the light view keeps its budget`);
  }
  assert.equal(pixelRatios('smooth', { dpr: 1, w: 1920, h: 1080 }).min, 0.75, 'full HD as before');
});

test('V_131 late frames give the houses ahead more time, never more than twice', () => {
  const steps = (dt) => {
    let t = 0; let n = 0;
    const it = { x: 50, z: 0, kit: null, detailGroup: new THREE.Group(), * kitWork() { for (;;) { n++; yield; } } };
    const w = { buildingLodItems: [it], camera: { position: { x: 0, z: 0 } }, view: { v: { near: 90, drop: 150, kitMs: 1, lite: true } } };
    const k = new HouseKits(w, () => { t += 0.25; return t; });
    k.wait = true; k.step(dt);
    return n;
  };
  assert.equal(steps(1 / 30), steps(1 / 60) * 2);
  assert.equal(steps(1 / 10), steps(1 / 30));
  assert.equal(steps(1 / 144), steps(1 / 60), 'a fast screen has the same slice as before');
});

test('V_131 two players share their draws: two pieces of a kind are enough for them, the city asks for four', () => {
  const build = (o) => {
    const ext = new THREE.Group();
    const players = [0, 1].map((x) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(), FLAT)); g.position.x = x * 3; ext.add(g); return g; });
    ext.updateMatrixWorld(true);
    return runNow(new CityBatch(ext, { movers: players, renderer, ...o }).build()).count;
  };
  assert.deepEqual([build({ minParts: 2 }), build({})], [2, 0]);
  assert.match(readFileSync(new URL('../js/world3d-friends.js', import.meta.url), 'utf8'), /minParts: 2/);
});
