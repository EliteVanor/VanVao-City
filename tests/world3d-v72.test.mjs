// V_72: the city book (stats, goals, rewards, saves).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as B from '../js/world3d-progress-logic.js?v=130';
import { REGION_BEACONS } from '../js/world3d-regions-logic.js?v=130';
import { FISH_SPECIES, CRITTER_SPECIES, FAST_TRAVEL_SPOTS } from '../js/world3d-activities-logic.js?v=130';
import { LUCKY_CAT_RULES } from '../js/world3d-luckycat-logic.js?v=130';
import {
  DISTRICTS, BUILDINGS, VEHICLE_SPECS, WORLD, createAdaptiveRes, stepAdaptiveRes, restFrameMs, FRAME_REST,
} from '../js/world3d-logic.js?v=130';
import { WEATHER_MODES } from '../js/world3d-weather-logic.js?v=130';
import { ROOM_RULES } from '../js/world3d-mp-logic.js?v=130';

import { ghostFingers } from '../js/world3d-touch-logic.js?v=130';
import * as THREE from '../vendor/three.module.min.js';
import { crayonLayerOf, crayonBase, crayonBytes, crayonArrayMaterial, toArrayUv, setupCrayonArray, CRAYON_LAYERS } from '../js/world3d-crayon-array.js?v=130';
import { batchStaticMeshes } from '../js/world3d-batch.js?v=130';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('goals: well formed, unique, steps climb and pay, about 40 of them', () => {
  const ids = new Set();
  const titles = new Set();
  const groups = new Set(B.GOAL_GROUPS.map((g) => g.id));
  for (const g of B.GOALS) {
    assert.ok(!ids.has(g.id), g.id); ids.add(g.id);
    assert.ok(B.STATS.has(g.stat), `${g.id}: stat ${g.stat}`);
    assert.ok(groups.has(g.group), `${g.id}: group`);
    assert.equal(g.steps.length, g.cash.length, `${g.id}: one reward per step`);
    g.steps.forEach((s, i) => { assert.ok(s > (g.steps[i - 1] ?? 0), `${g.id} steps climb`); assert.ok(g.cash[i] > 0); });
    if (g.title) { assert.ok(!titles.has(g.title), g.title); titles.add(g.title); }
    if (g.secret) assert.ok(g.hint, `${g.id}: a secret needs a hint`);
    assert.equal(B.STATS.get(g.stat).kind === 'set' && g.steps.at(-1) > B.SET_CAP, false, `${g.id}: over the set cap`);
  }
  assert.ok(B.GOALS.length >= 40, `${B.GOALS.length} goals`);
  assert.ok(titles.size >= 10);
});

test('goals: every last step can be reached with what the city has', () => {
  const last = (id) => B.goalById(id).steps.at(-1);
  assert.equal(last('districts'), DISTRICTS.length);
  assert.equal(last('beacons'), REGION_BEACONS.length);
  assert.equal(last('landmarks'), FAST_TRAVEL_SPOTS.length);
  assert.equal(last('cats'), LUCKY_CAT_RULES.total);
  assert.equal(last('fish-kinds'), FISH_SPECIES.length);
  assert.equal(last('critters'), CRITTER_SPECIES.length);
  assert.ok(last('garage') <= VEHICLE_SPECS.filter((c) => c.kind !== 'train').length);
  assert.ok(last('rooms') <= BUILDINGS.filter((b) => b.doorEnterable).length);
  assert.equal(last('weather'), WEATHER_MODES.filter((m) => m !== 'auto').length);
  assert.ok(last('big-fish') <= Math.max(...FISH_SPECIES.map((f) => f.maxCm)));
  assert.ok(last('friends') <= ROOM_RULES.maxPlayers - 1);
});

test('noteStat: sums, best values and sets; a step is won once', () => {
  let p = B.createProgress();
  let out = B.noteStat(p, 'stunts');
  assert.deepEqual(out.won.map((w) => [w.goal.id, w.step, w.cash]), [['stunt', 0, 50]]);
  p = out.p;
  out = B.noteStat(p, 'stunts', 60); // jumps over two steps at once
  assert.deepEqual(out.won.map((w) => w.step), [1, 2]);
  assert.equal(out.won.at(-1).last, true);
  assert.deepEqual(B.noteStat(out.p, 'stunts', 100).won, []);
  // best value
  p = B.noteStat(p, 'jumpBest', 20).p;
  assert.equal(B.noteStat(p, 'jumpBest', 12).p, p, 'a shorter jump changes nothing');
  // sets
  p = B.noteStat(p, 'districts', 'san-dua').p;
  assert.equal(B.noteStat(p, 'districts', 'san-dua').p, p);
  assert.equal(B.statValue(p, 'districts'), 1);
  // junk
  for (const [s, v] of [['nope', 1], ['constructor', 1], ['drive', NaN], ['drive', -5], ['drive', Infinity], ['districts', 'a b<c>'], ['districts', {}]]) {
    assert.equal(B.noteStat(p, s, v).p, p, `${s} ${String(v)}`);
  }
});

test('cleanProgress: a save comes back the same, junk is dropped', () => {
  let p = B.createProgress();
  p = B.noteStat(p, 'props', 300).p;
  p = B.noteStat(p, 'cars', 'taxi-1').p;
  p = B.wearTitle(p, 'Ác Mộng Ghế Đá');
  assert.deepEqual(B.cleanProgress(JSON.parse(JSON.stringify(p))), p);
  for (const bad of [null, 1, 'x', [], { nums: null, sets: 3, steps: 'a' }, { nums: { drive: '900', walk: -1, fly: null }, sets: { cars: [1, {}, '<b>'] }, steps: { road: 1.5, stunt: '2' }, title: 'Vua' }]) {
    assert.deepEqual(B.cleanProgress(bad), B.createProgress());
  }
  assert.equal(B.cleanProgress({ steps: { road: 99 } }).steps.road, B.goalById('road').steps.length);
  assert.equal(B.cleanProgress({ sets: { rooms: Array.from({ length: 500 }, (_, i) => `r${i}`) } }).sets.rooms.length, B.SET_CAP);
  assert.equal(B.cleanProgress({ title: 'Đại Gia Bút Sáp' }).title, null, 'an unearned title is not worn');
});

test('views: secrets stay hidden, closest goals are close and started', () => {
  let p = B.createProgress();
  const nap = B.goalView(p, B.goalById('nap'));
  assert.equal(nap.name, '???');
  assert.ok(!nap.note.includes('/'));
  p = B.noteStat(p, 'sleeps').p;
  assert.equal(B.goalView(p, B.goalById('nap')).name, 'Ngủ nhờ');
  assert.equal(B.closestGoals(B.createProgress()).length, 0);
  p = B.noteStat(p, 'drive', 900).p;
  p = B.noteStat(p, 'walk', 100).p;
  assert.equal(B.closestGoals(p)[0].id, 'road');
  assert.equal(B.goalView(p, B.goalById('road')).note, '900 m / 1 km');
  assert.ok(B.closestGoals(p, 2).length <= 2);
  const all = B.bookScore(p);
  assert.ok(all.done >= 1 && all.total > 100);
});

test('titles: only earned ones can be worn, wearing twice takes it off', () => {
  let p = B.createProgress();
  assert.equal(B.wearTitle(p, 'Vua Phá Lưới'), p);
  p = B.noteStat(p, 'goals', 50).p;
  p = B.wearTitle(p, 'Vua Phá Lưới');
  assert.equal(p.title, 'Vua Phá Lưới');
  assert.equal(B.wearTitle(p, 'Vua Phá Lưới').title, null);
});

test('travelStat: how the player moves picks the distance stat', () => {
  assert.equal(B.travelStat({}), 'walk');
  assert.equal(B.travelStat({ carKind: 'heli' }), 'fly');
  assert.equal(B.travelStat({ carKind: 'boat' }), 'sail');
  assert.equal(B.travelStat({ carKind: 'bike' }), 'drive');
  assert.equal(B.travelStat({ parachute: true }), 'glide');
  assert.equal(B.travelStat({ swimming: true }), 'swim');
  assert.equal(B.travelStat({ carKind: 'car', passenger: true }), null);
  assert.equal(B.travelStat({ indoor: true }), null);
  assert.equal(B.travelStat({ riding: true }), null);
});

test('wiring: every goal stat is reported somewhere', () => {
  // every world runtime file, minus the goal tables themselves: a new system must not need a new name here
  const src = fs.readdirSync(new URL('../js/', import.meta.url)).filter((f) => /^world3d.*\.js$/.test(f) && !f.endsWith('-logic.js')).map((f) => read(`js/${f}`)).join('\n') + B.travelStat.toString();
  for (const stat of new Set(B.GOALS.map((g) => g.stat))) assert.ok(src.includes(`'${stat}'`), `nothing reports ${stat}`);
  void WORLD;
});

// ---------- frame rate ----------

const run = (s, ms, n) => { for (let i = 0; i < n; i++) s = stepAdaptiveRes(s, ms); return s; };

test('adaptive resolution: a phone capped at 30 fps gets its sharpness back, a slow one does not', () => {
  let s = run(createAdaptiveRes(2, 1), 33.3, 600);
  assert.equal(s.ratio, 2, 'fewer pixels did not help, so full resolution comes back');
  s = run(s, 33.3, 3000);
  assert.equal(s.ratio, 2, 'and stays');
  s = run(s, 50, 1200);
  assert.equal(s.ratio, 1, 'clearly slower frames still drop it');
  assert.equal(run(createAdaptiveRes(2, 1), 60, 3000).ratio, 1);
  // Fewer pixels that do help: 40 ms at full, 20 ms at the floor.
  let g = createAdaptiveRes(2, 1);
  for (let i = 0; i < 2000; i++) g = stepAdaptiveRes(g, g.ratio > 1.3 ? 40 : 20);
  assert.ok(g.ratio < 2);
});

test('rest: half the frames in the menu or when nobody plays, never while playing or measuring', () => {
  assert.equal(restFrameMs({}), 0);
  // V_125: the owner's laptop fell from full speed to 33 pictures a second when the in-game phone opened.
  assert.equal(restFrameMs({ windowOpen: true }), 0, 'a computer never slows down for an open window');
  assert.equal(restFrameMs({ windowOpen: true, touch: true }), FRAME_REST.frameMs, 'a touch device rests while you stand and read');
  assert.equal(restFrameMs({ windowOpen: true, touch: true, moving: true }), 0, 'not while you move');
  assert.equal(restFrameMs({ film: true }), FRAME_REST.frameMs);
  assert.equal(restFrameMs({ idleS: FRAME_REST.idleS, touch: true }), FRAME_REST.frameMs);
  assert.equal(restFrameMs({ idleS: FRAME_REST.idleS }), 0, 'V_126: on a computer you may just sit and watch');
  assert.equal(restFrameMs({ idleS: FRAME_REST.computerIdleS }), FRAME_REST.frameMs, 'five minutes: nobody is there');
  assert.equal(restFrameMs({ idleS: 999, moving: true }), 0);
  assert.equal(restFrameMs({ idleS: 999, film: true, windowOpen: true, touch: true, measuring: true }), 0);
});

// ---------- touch ----------

test('ghostFingers: names the finger that left the glass without a word', () => {
  const stick = { id: 1, x: 80, y: 700 };
  const look = { id: 2, x: 300, y: 400 };
  assert.deepEqual(ghostFingers([stick, look], [{ x: 82, y: 705 }, { x: 310, y: 380 }]), []);
  assert.deepEqual(ghostFingers([stick, look], [{ x: 310, y: 380 }]), [1]);
  assert.deepEqual(ghostFingers([stick, look], [{ x: 90, y: 690 }]), [2]);
  assert.deepEqual(ghostFingers([stick, look], []).sort(), [1, 2]);
  assert.deepEqual(ghostFingers([look], [{ x: 0, y: 0 }, { x: 300, y: 400 }]), [], 'a finger we never saw land frees nobody');
  // The lost thumb and the new thumb at nearly the same spot: only one of the two goes.
  assert.equal(ghostFingers([stick, { id: 3, x: 84, y: 703 }], [{ x: 84, y: 703 }]).join(), '1');
});

// ---------- one draw for all crayon fills ----------

const fill = (color, seed, { border = true, repeat = 1 } = {}) => {
  const map = new THREE.Texture();
  map.repeat.set(repeat, repeat);
  map.userData.crayon = [...crayonBase(color, '#fbf7ec'), crayonLayerOf(seed, border)];
  const m = new THREE.MeshToonMaterial({ map });
  m.userData.shared = true;
  return m;
};

test('crayon array: any seed has a layer, colours are washed over paper', () => {
  for (const seed of [0, 1, 15, 16, 710, -3, 2.7, NaN]) {
    const a = crayonLayerOf(seed, true);
    const b = crayonLayerOf(seed, false);
    assert.ok(Number.isInteger(a) && a >= 0 && a < CRAYON_LAYERS / 2);
    assert.equal(b, a + CRAYON_LAYERS / 2);
  }
  assert.deepEqual(crayonBase('#000000', '#ffffff', 0.8), [51, 51, 51]);
  assert.deepEqual(crayonBase('#abc', '#aabbcc', 0.5), [170, 187, 204]);
  assert.equal(crayonBase('rgb(1,2,3)', '#ffffff'), null);
  assert.deepEqual([...toArrayUv(new Float32Array([0.5, 0.25]), { x: 2, y: 2 })], [1, 0.5]);
});

test('crayon array: only plain fills join, and nothing does before the renderer is known', () => {
  assert.equal(crayonBytes(fill('#ff0000', 1)), null);
  setupCrayonArray({ getContext: () => ({}) }, () => {});
  assert.equal(crayonBytes(fill('#ff0000', 1)).length, 4);
  for (const change of [{ transparent: true }, { side: THREE.DoubleSide }, { opacity: 0.5 }, { vertexColors: true }]) {
    assert.equal(crayonBytes(Object.assign(fill('#ff0000', 1), change)), null, JSON.stringify(change));
  }
  const tinted = fill('#ff0000', 1);
  tinted.color.set('#00ff00');
  assert.equal(crayonBytes(tinted), null);
  assert.equal(crayonBytes(new THREE.MeshBasicMaterial()), null);
});

test('batch: crayon colours merge into one mesh, also after a second merge, and a facade keeps its walls', () => {
  setupCrayonArray({ getContext: () => ({}) }, () => {});
  const red = fill('#ff0000', 1);
  const blue = fill('#0000ff', 2, { repeat: 2 });
  const wall = new THREE.MeshToonMaterial({ map: new THREE.Texture() });
  const make = (mat, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); m.position.x = x; return m; };
  const g = new THREE.Group();
  g.add(make(red, 0), make(blue, 2));
  const house = make([wall, wall, red, red, wall, wall], 4);
  house.userData.swaps = [0, 1, 4, 5];
  g.add(house);
  batchStaticMeshes(g);
  const crayon = g.children.filter((o) => o.material === crayonArrayMaterial());
  assert.equal(crayon.length, 1);
  assert.equal(g.children.length, 2);
  assert.deepEqual([...new Set(house.geometry.groups.map((x) => x.materialIndex))], [0, 1, 4, 5], 'the walls stay, for setNear');
  const a = crayon[0].geometry.attributes.crayon;
  assert.equal(a.count, crayon[0].geometry.attributes.position.count);
  assert.deepEqual([...a.array.slice(0, 4)], red.map.userData.crayon);
  assert.deepEqual([...a.array.slice(24 * 4, 24 * 4 + 4)], blue.map.userData.crayon);
  // Merged once more with another fill: the first colours are still there.
  const outer = new THREE.Group();
  outer.add(g, make(blue, 8));
  batchStaticMeshes(outer, { skip: new Set([house]) });
  const all = outer.children.find((o) => o.material === crayonArrayMaterial());
  assert.deepEqual([...all.geometry.attributes.crayon.array.slice(-4)], [...blue.map.userData.crayon]);
  assert.ok([...all.geometry.attributes.crayon.array].filter((v) => v === red.map.userData.crayon[0]).length >= 24);
});

test('crayon array: a copied material still reads the array (the red target glow)', () => {
  const copy = crayonArrayMaterial().clone();
  assert.equal(copy.customProgramCacheKey(), 'crayon-array');
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <uv_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>' };
  copy.onBeforeCompile(shader);
  assert.ok(shader.uniforms.crayonArray && shader.fragmentShader.includes('sampler2DArray'));
  assert.equal(copy.clone().customProgramCacheKey(), 'crayon-array');
});
