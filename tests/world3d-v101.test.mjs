// V_101: the shooting stall of the fair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../js/world3d-range-logic.js?v=119';
import { CHALLENGE_BY_ID, starsFor, STAR_MAX } from '../js/world3d-challenge-logic.js?v=119';
import { BUILDINGS, WORLD, isWaterPoint, resolveBuildingCollisions, firstPersonLookDir, buildPropGrid, resolvePropCollisions } from '../js/world3d-logic.js?v=119';

const HZ = 1 / 60;
const EYE = { x: 0, y: L.RANGE.eyeY, z: 0 };
const dice = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const look = (x, y, z) => { const n = Math.hypot(x, y, z); return { x: x / n, y: y / n, z: z / n }; };
const at = (u, dx = 0) => { const s = L.RANGE.shelves[u.row]; return look(u.x + dx, s.y + L.TARGETS[u.kind].r - EYE.y, s.z); };
const one = (kind, more = {}) => ({ ...L.startRange(), t: 5, wait: 99, up: [{ id: 0, kind, row: 1, x: 1, dir: 0, age: 0.5, hitAt: -1, ...more }] });

/** A hand: seconds to react, how fast it turns (rad/s), how far off it aims (rad). */
function play(seed, [react, turn, off, help]) {
  const rng = dice(seed);
  const hand = dice(seed + 999);
  const wobble = () => Math.sqrt(-2 * Math.log(1 - hand())) * Math.cos(6.283 * hand()) * off;
  const st = L.startRange();
  let [yaw, pitch, want, think] = [0, 0, null, 0];
  while (!st.done) {
    L.stepRange(st, HZ, rng);
    if (!want || !st.up.includes(want) || want.hitAt >= 0) {
      want = st.up.filter((u) => u.kind !== 'kitten' && u.hitAt < 0).sort((a, b) => Math.abs(a.x / 8 - yaw) - Math.abs(b.x / 8 - yaw))[0] || null;
      think = react;
    }
    think -= HZ;
    if (!want || think > 0) continue;
    const d = at(want);
    const [wy, wp] = [Math.atan2(d.x, d.z), Math.asin(d.y)];
    const step = (from, to) => from + Math.max(-turn * HZ, Math.min(turn * HZ, to - from));
    yaw = step(yaw, wy);
    pitch = step(pitch, wp);
    if (Math.abs(yaw - wy) > 0.02 || Math.abs(pitch - wp) > 0.02 || st.cool > 0) continue;
    const [a, b] = [yaw + wobble(), pitch + wobble()];
    if (!L.shootRange(st, EYE, { x: Math.sin(a) * Math.cos(b), y: Math.sin(b), z: Math.cos(a) * Math.cos(b) }, help)?.hit) think = 0.12;
  }
  return st.points;
}
const middle = (hand) => Array.from({ length: 41 }, (_, i) => play(i + 1, hand)).sort((a, b) => a - b)[20];

test('a slow hand gets one star, a normal one two, a quick one three', () => {
  const c = CHALLENGE_BY_ID.get(L.RANGE.id);
  const { helpR } = L.RANGE;
  assert.equal(starsFor(c, middle([0.75, 1.4, 0.055, helpR.touch])), 1);
  assert.equal(starsFor(c, middle([0.5, 2.4, 0.035, helpR.mouse])), 2);
  assert.equal(starsFor(c, middle([0.32, 4, 0.02, helpR.mouse])), 3);
  assert.equal(STAR_MAX, 75);
});

test('a shot takes the nearest target on its line, and no target twice', () => {
  const st = one('can');
  st.up.push({ ...st.up[0], id: 1, row: 2, x: 1 * (9.2 / 8.2) });
  const d = at(st.up[0]);
  const a = L.shootRange(st, EYE, d);
  assert.deepEqual([a.hit.id, a.points, st.points], [0, 10, 10]);
  assert.equal(L.shootRange(st, EYE, d), null, 'the gun needs a moment');
  st.cool = 0;
  assert.notEqual(L.shootRange(st, EYE, d).hit?.id, 0);
  assert.equal(L.shootRange({ ...one('can'), done: true }, EYE, d), null);
  assert.equal(L.shootRange(one('can'), EYE, { x: 0, y: 0, z: -1 }).hit, null, 'nothing behind you');
});

test('help widens cans, never kittens', () => {
  const beside = 0.45;
  assert.equal(L.shootRange(one('can'), EYE, at(one('can').up[0], beside), 0).hit, null);
  assert.ok(L.shootRange(one('can'), EYE, at(one('can').up[0], beside), 0.16).hit);
  assert.equal(L.shootRange(one('kitten'), EYE, at(one('kitten').up[0], 0.35), 0.16).hit, null);
});

test('five in a row doubles, ten triples; a miss or a kitten starts over, and points never go below zero', () => {
  const st = one('can');
  const hit = (kind = 'can') => { st.up = one(kind).up; st.cool = 0; return L.shootRange(st, EYE, at(st.up[0])); };
  assert.deepEqual(Array.from({ length: 11 }, () => hit().points), [10, 10, 10, 10, 20, 20, 20, 20, 20, 30, 30]);
  assert.equal(st.bestStreak, 11);
  hit('kitten');
  assert.deepEqual([st.streak, hit().points], [0, 10]);
  const poor = one('kitten');
  L.shootRange(poor, EYE, at(poor.up[0]));
  assert.deepEqual([poor.points, poor.hits], [0, 0]);
});

test('targets never overlap, stay on their shelf, and the game ends on time', () => {
  for (let seed = 1; seed < 20; seed++) {
    const rng = dice(seed);
    const st = L.startRange();
    let t = 0;
    let shown = 0;
    while (!st.done) {
      L.stepRange(st, HZ, rng);
      t += HZ;
      shown = Math.max(shown, st.up.length);
      for (const u of st.up) {
        assert.ok(Math.abs(u.x) <= L.RANGE.halfW + 0.05);
        const up = L.standing(u);
        assert.ok(up >= 0 && up <= 1);
        for (const v of st.up) if (v.id < u.id && v.row === u.row && !u.dir && !v.dir && u.hitAt < 0 && v.hitAt < 0) assert.ok(Math.abs(u.x - v.x) > 0.7);
      }
    }
    assert.ok(Math.abs(t - L.RANGE.readyS - L.RANGE.playS) < 0.1);
    assert.ok(shown >= 3 && shown <= L.RANGE.most);
  }
  const st = L.startRange();
  for (const bad of [-1, NaN, undefined, 1e9]) L.stepRange(st, bad);
  assert.ok(st.t <= 0.1);
});

test('the stall: the view looks at the shelves, the ground is free, the counter stops you and the stand does not', () => {
  const d = L.turnIn(firstPersonLookDir(L.STALL.yaw + Math.PI, 0));
  assert.ok(Math.abs(d.x) < 1e-9 && Math.abs(d.z - 1) < 1e-9);
  const p = L.toStall({ ...L.toWorld(1.5, 7), y: 2 });
  assert.ok(Math.abs(p.x - 1.5) < 1e-9 && Math.abs(p.z - 7) < 1e-9 && p.y === 2);
  for (let x = -5; x <= 5; x++) {
    for (let z = -2; z <= 11; z++) {
      const w = L.toWorld(x, z);
      assert.ok(!isWaterPoint(w.x, w.z) && !resolveBuildingCollisions(w.x, w.z, 0.4, BUILDINGS, 0, { solidEnterable: true }).hit, `${x}, ${z}`);
      assert.ok(![...WORLD.roadsX.map((r) => w.x - r), ...WORLD.roadsZ.map((r) => w.z - r)].some((m) => Math.abs(m) < 8), `${x}, ${z} is on a road`);
    }
  }
  const grid = buildPropGrid(L.stallSolids());
  assert.equal(resolvePropCollisions(L.STALL.x, L.STALL.z, 0.35, grid).hit, false);
  for (let x = -3.6; x <= 3.6; x += 0.2) { const w = L.toWorld(x, 1.35); assert.ok(resolvePropCollisions(w.x, w.z, 0.35, grid).hit, `a gap at ${x}`); }
});

test('the touch action button never shows without something to do', () => {
  // Santa, the cat choir and the buffalo showed a button on phones that did nothing.
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.equal(main.split('actBtn.hidden = false').length - 1, 1, 'only showAct shows it');
  assert.ok(main.includes('const showAct = (run) => { actBtn.hidden = false; actRun = run; };'));
  for (const what of ['range', 'festival', 'tet', 'animals']) assert.ok(main.includes(`showAct(() => world3d.${what}.act())`), what);
  assert.ok(main.includes('onContextAction: () => { if (world3d) actRun?.(); }'));
});

test('fish never take all three shelves, so cans keep coming when nobody shoots a fish', () => {
  let seed = 7;
  const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let g = 0; g < 400; g++) {
    const st = L.startRange();
    while (!st.done) {
      L.stepRange(st, 1 / 20, rng);
      assert.ok(new Set(st.up.filter((u) => u.dir).map((u) => u.row)).size < 3, `game ${g}, ${st.t.toFixed(1)} s`);
    }
  }
});
