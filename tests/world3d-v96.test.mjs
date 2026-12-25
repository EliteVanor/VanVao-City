// V_96: Noel in Saigon: when it is on, the presents on roofs, the present run, midnight, the save, and the batch's size balls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import {
  FESTIVALS, FESTIVAL_CHOICES, GIFTS, GIFT_RULES, MIDNIGHT, NOEL, NOEL_SOLIDS, RUN, cleanNoel, dropPoint, festivalOn, giftAt, legSeconds,
  nextGift, packNoel, placeGifts, planRun, seasonOf, startRun, stepRun, strikesTwelve, throwGift,
} from '../js/world3d-festival-logic.js?v=118';
import { FESTIVAL_BUILDERS, giftPieces, hatPieces } from '../js/world3d-festival-build.js?v=118';
import { COMFORT, cleanSettings } from '../js/settings-logic.js?v=118';
import { BUILDINGS, ROOF_PLATFORMS, DISTRICTS } from '../js/world3d-logic.js?v=118';
import { GOALS, STATS } from '../js/world3d-progress-logic.js?v=118';
import { talkTopics } from '../js/world3d-talk-logic.js?v=118';
import { ALLOWED_ACCESSORIES } from '../js/world3d-mp-logic.js?v=118';
import { mergePieces } from '../js/world3d-kit.js?v=118';
import { buildConfettiBurst3D, buildSplashBurst3D } from '../js/world3d-art.js?v=118';
import { onePass } from '../js/world3d-shade.js?v=118';
import { CityMesh } from '../js/world3d-city-batch.js?v=118';

const day = (y, m, d, h = 12) => new Date(y, m - 1, d, h);

test('Noel is on from Dec 15 to Jan 1, and a choice of the player wins over the calendar', () => {
  const on = (m, d, choice, h) => festivalOn(day(2026, m, d, h), choice)?.id || null;
  assert.equal(on(12, 14, 'auto', 23), null);
  assert.equal(on(12, 15, 'auto', 0), 'noel');
  assert.equal(on(12, 25), 'noel');
  assert.equal(on(1, 1, 'auto', 23), 'noel');
  assert.equal(on(1, 2, 'auto', 0), null);
  assert.equal(on(7, 1), null);
  assert.equal(on(7, 1, 'noel'), 'noel');
  assert.equal(on(12, 25, 'off'), null);
  assert.equal(on(12, 25, 'constructor'), 'noel', 'an unknown choice is the calendar');
  assert.equal(seasonOf(day(2027, 1, 1)), 2026);
  assert.equal(seasonOf(day(2026, 12, 31)), 2026);
});

test('the setting offers every festival, and a broken save falls back to the calendar', () => {
  assert.deepEqual([...COMFORT.get('festival')].sort(), [...FESTIVAL_CHOICES].sort());
  assert.equal(cleanSettings({ festival: 'tet-x' }).festival, 'auto');
  assert.equal(cleanSettings({ festival: 'off' }).festival, 'off');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const c of FESTIVAL_CHOICES) assert.ok(html.includes(`data-set="festival" data-value="${c}"`), c);
  for (const f of FESTIVALS) assert.ok(FESTIVAL_BUILDERS.has(f.props), f.id);
});

test('16 presents: one in every district, each on a real roof, no roof twice', () => {
  const gifts = placeGifts(ROOF_PLATFORMS);
  assert.equal(gifts.length, 16);
  assert.equal(new Set(GIFTS.map((g) => g.id)).size, 16);
  assert.equal(new Set(GIFTS.map((g) => g.roof)).size, 16);
  assert.deepEqual(GIFTS.map((g) => g.id).sort(), DISTRICTS.map((d) => d.id).sort());
  for (const g of gifts) {
    const p = ROOF_PLATFORMS.find((q) => q.id === g.roof);
    assert.ok(g.x > p.minX && g.x < p.maxX && g.z > p.minZ && g.z < p.maxZ && Number.isFinite(g.y), g.id);
    assert.ok(g.hint.length > 5);
  }
});

test('a present is taken by touch, on its roof only, and the nearest one is next', () => {
  const gifts = placeGifts(ROOF_PLATFORMS);
  const [a, b] = gifts;
  assert.equal(giftAt(gifts, new Set(), a), a);
  assert.equal(giftAt(gifts, new Set([a.id]), a), null);
  assert.equal(giftAt(gifts, new Set(), { ...a, y: a.y - 8 }), null, 'not from the street below');
  assert.equal(nextGift(gifts, new Set(), b), b);
  assert.notEqual(nextGift(gifts, new Set([b.id]), b), b);
  assert.equal(nextGift(gifts, new Set(gifts.map((g) => g.id)), b), null);
});

test('Santa drops you in the air near the present, with the camera on it and glide to spare', () => {
  for (const g of placeGifts(ROOF_PLATFORMS)) {
    const p = dropPoint(g);
    const d = Math.hypot(p.x - g.x, p.z - g.z);
    assert.ok(Math.abs(d - GIFT_RULES.dropAside) < 0.01);
    // forward is (-sin yaw, -cos yaw)
    assert.ok(Math.hypot(p.x - Math.sin(p.yaw) * d - g.x, p.z - Math.cos(p.yaw) * d - g.z) < 0.01, g.id);
    // a parachute sinks 3.2 m a second and glides 9
    assert.ok((GIFT_RULES.dropUp / 3.2) * 9 > d * 1.5, 'can reach it with room to turn');
  }
});

test('the present run: eight different doors, a clock you can beat, and a scooter pays more', () => {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const route = planRun({ x: 140, z: 440 }, BUILDINGS, (b) => ({ x: b.x, z: b.z }), rand);
  assert.equal(route.length, RUN.stops);
  assert.equal(new Set(route.map((s) => s.building)).size, RUN.stops);
  assert.equal(new Set(route.map((s) => s.who)).size, RUN.stops);
  assert.deepEqual(planRun({ x: 1e5, z: 0 }, BUILDINGS, (b) => b, rand), [], 'nothing near: no run');
  assert.deepEqual(planRun({ x: 140, z: 440 }, BUILDINGS, () => null, rand), [], 'no curb: no run');
  const run = startRun(route);
  assert.equal(stepRun(run, 999), null, 'the clock waits until you go');
  run.going = true;
  const first = run.left;
  stepRun(run, 2);
  assert.equal(run.left, first - 2);
  const car = throwGift({ ...run }, false);
  const bike = throwGift({ ...run }, true);
  assert.ok(bike.cash > car.cash);
  assert.equal(throwGift(run, false).done, false);
  assert.equal(run.left, first - 2 + legSeconds(route[1].m));
  let last;
  while (run.i < 8) last = throwGift(run, false);
  assert.ok(last.done && last.bonus >= RUN.allCash);
  assert.equal(stepRun({ ...run, left: 1 }, 2), 'end');
});

test('midnight strikes once a night, also when the night is chosen by hand', () => {
  assert.equal(strikesTwelve(null, 0.85), false, 'not on the first look');
  assert.equal(strikesTwelve(MIDNIGHT.at - 0.001, MIDNIGHT.at), true);
  assert.equal(strikesTwelve(0.85, 0.86), false);
  assert.equal(strikesTwelve(0.2, 0.85), true);
  assert.equal(strikesTwelve(0.95, 0.1), false);
});

test('the save: per season, only known presents, the hat stays', () => {
  const s = cleanNoel({ year: 2026, found: ['sai-gon', 'nope', 'sai-gon', '__proto__'], hat: true, told: true }, 2026);
  assert.deepEqual([...s.found], ['sai-gon']);
  assert.deepEqual(cleanNoel(JSON.parse(JSON.stringify(packNoel(s))), 2026), s);
  const next = cleanNoel(packNoel(s), 2027);
  assert.deepEqual([next.found.size, next.hat, next.told], [0, true, false]);
  for (const junk of [null, 5, 'x', { found: 3 }, []]) assert.equal(cleanNoel(junk, 2026).found.size, 0);
});

test('the square leaves the gate free and its pieces merge into few shapes', () => {
  for (const s of NOEL_SOLIDS) assert.ok(Math.hypot(s.x - NOEL.gate.x, s.z - NOEL.gate.z) > s.r + 2.5, 'the way in is open');
  const { solid, lit, glow } = FESTIVAL_BUILDERS.get('noel').pieces();
  for (const list of [solid, lit, ...glow, giftPieces(), hatPieces()]) {
    const { geometry } = mergePieces(list, { outlines: false });
    const p = geometry.attributes.position.array;
    assert.ok(p.length > 0 && p.every(Number.isFinite));
  }
  const all = [solid, lit, ...glow].reduce((n, l) => n + (mergePieces(l, { outlines: false }).geometry.index?.count || 0) / 3, 0);
  assert.ok(all < 14000, `${all} triangles`);
});

test('the kit has cones and stars', () => {
  const at = (shape) => mergePieces([[shape, 0, 0, 0, 1, 1, 1, '#ff0000']], { outlines: false }).geometry;
  for (const s of ['k', 's']) { const g = at(s); g.computeBoundingBox(); assert.ok(g.boundingBox.max.y > 0.3, s); }
});

test('goals, talk and the hat are wired', () => {
  for (const id of ['noel-gifts', 'noel-drops', 'noel-runs', 'snowballs', 'noel-show']) {
    const g = GOALS.find((q) => q.id === id);
    assert.ok(g && STATS.has(g.stat), id);
  }
  assert.equal(GOALS.find((g) => g.id === 'noel-gifts').steps.at(-1), GIFTS.length);
  const plain = talkTopics({ festival: null }).flat().join();
  assert.ok(!plain.includes('Giáng sinh') && talkTopics({ festival: 'noel' }).flat().join().includes('Giáng sinh'));
  assert.ok([...ALLOWED_ACCESSORIES].includes('santa_hat'));
});

test('a batch piece that stands at the origin is seen when it is in view (the cathedral lost its walls)', () => {
  const m = new CityMesh(2, 48, 72, new THREE.MeshBasicMaterial());
  const far = m.addGeometry(new THREE.BoxGeometry(10, 10, 10).translate(0, 0, -100)); // built in world places, like the landmarks
  const id = m.addPiece(far, new THREE.Matrix4());
  assert.ok(m.ball[id * 4 + 3] > 8, 'it has a size');
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
  cam.position.z = -50; // the origin is behind the camera, the piece in front
  cam.updateMatrixWorld(true);
  const renderer = { coordinateSystem: THREE.WebGLCoordinateSystem, properties: { get: () => ({}) }, getContext: () => ({}), state: {} };
  m.onBeforeRender(renderer, null, cam, m.geometry);
  assert.equal(m._multiDrawCount, 1);
});

test('see-through sheets are drawn in one pass, whatever a material asks for', () => {
  onePass(THREE.Material);
  for (const m of [new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }), new THREE.MeshToonMaterial(), new THREE.MeshBasicMaterial({ forceSinglePass: false }).clone()]) {
    assert.equal(m.forceSinglePass, true);
  }
  assert.match(readFileSync(new URL('../vendor/three.module.min.js', import.meta.url), 'utf8'), /!1===\w+\.forceSinglePass/, 'three.js still asks for it by this name');
});

test('a burst of confetti is one draw and a splash is two, and the bits fly as far as the size ball says', () => {
  for (const [build, most, floor] of [[buildConfettiBurst3D, 1, 0.05], [buildSplashBurst3D, 2, 0.06]]) {
    const g = build();
    const meshes = [];
    g.traverse((o) => { if (o.isMesh) meshes.push(o); });
    assert.ok(meshes.length <= most);
    const bits = meshes.find((o) => o.isInstancedMesh);
    const at = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const where = (i) => { bits.getMatrixAt(i, m); return at.setFromMatrixPosition(m).clone(); };
    g.reset();
    const start = where(3);
    let far = 0;
    for (let t = 0; t < 2.4; t += 1 / 30) {
      g.update(1 / 30);
      for (let i = 0; i < bits.count; i++) { far = Math.max(far, where(i).distanceTo(bits.boundingSphere.center)); assert.ok(at.y >= floor - 1e-6); }
    }
    assert.ok(far > 3 && far < bits.boundingSphere.radius, `${far}`);
    assert.equal(g.visible, false, 'over');
    g.reset();
    assert.ok(where(3).distanceTo(start) < 1e-6 && g.visible, 'and again');
  }
});
