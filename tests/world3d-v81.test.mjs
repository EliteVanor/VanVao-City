// V_81: the countryside: ducks on the road, buffalo to ride, a monkey that takes hats.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/world3d-animals-logic.js?v=116';
import { WORLD, BUILDINGS, isWaterPoint, PLAYER_RULES } from '../js/world3d-logic.js?v=116';
import { ALLOWED_ACCESSORIES } from '../js/world3d-mp-logic.js?v=116';

const clear = (x, z, m = 2) => !BUILDINGS.some((b) => Math.abs(x - b.x) < b.w / 2 + m && Math.abs(z - b.z) < b.d / 2 + m);
const offRoad = (x, z) => !WORLD.roadsX.some((r) => Math.abs(x - r) < 8.3) && !WORLD.roadsZ.some((r) => Math.abs(z - r) < 8.3);

test('ducks: they cross one real road, in a line, and never jump', () => {
  for (const f of A.FLOCKS) {
    assert.ok(WORLD.roadsX.includes(f.roadX));
    assert.ok(!A.onDuckRoad(f, f.a[0]) && !A.onDuckRoad(f, f.b[0]), 'they rest beside the road');
    assert.ok((f.a[0] - f.roadX) * (f.b[0] - f.roadX) < 0, 'on both sides of it');
    let crossed = 0;
    const was = [];
    for (let t = 0; t < 240; t += 0.1) {
      let on = 0;
      for (let i = 0; i < A.DUCKS.perFlock; i++) {
        const d = A.duckAt(f, i, t);
        assert.ok(clear(d.x, d.z, 0.5), `${f.id} duck ${i} in a wall`);
        if (was[i]) assert.ok(Math.hypot(d.x - was[i].x, d.z - was[i].z) < 0.35, `${f.id} duck ${i} jumped at ${t}`);
        was[i] = d;
        if (A.onDuckRoad(f, d.x)) { on++; assert.ok(d.walking); }
      }
      if (on) crossed++;
    }
    const share = crossed / 2400;
    assert.ok(share > 0.1 && share < 0.35, `the road is blocked ${(share * 100).toFixed(0)}% of the time`);
  }
});

test('ducks: thanks go to a driver who stood still and scared nobody', () => {
  const run = (frames) => frames.reduce((o, c) => { const r = A.stepYield(o.st, c, 0.1); return { st: r.st, thanks: o.thanks + r.thanks }; }, { st: { t: 0, scared: false }, thanks: 0 }).thanks;
  const wait = { crossing: true, waiting: true, scared: false };
  const end = { crossing: false, waiting: true, scared: false };
  assert.equal(run([...Array(30).fill(wait), end, end]), 1);
  assert.equal(run([...Array(5).fill(wait), end]), 0, 'a short stop');
  assert.equal(run([...Array(30).fill(wait), { ...wait, scared: true }, end]), 0, 'scared them');
  assert.equal(run(Array(30).fill(end)), 0, 'nobody crossed');
});

test('buffalo: graze inside an open field, and only a far one is lost', () => {
  const f = A.BUFFALO.field;
  for (let x = f.minX; x <= f.maxX; x += 2) for (let z = f.minZ; z <= f.maxZ; z += 2) assert.ok(clear(x, z) && offRoad(x, z) && !isWaterPoint(x, z), `${x},${z}`);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let b = { x: -46, z: 292, yaw: 0, tx: -46, tz: 292, wait: 0, moving: false };
  let far = 0;
  for (let i = 0; i < 20000; i++) {
    b = A.stepBuffalo(b, 0.05, rand);
    assert.ok(b.x > f.minX - 3 && b.x < f.maxX + 3 && b.z > f.minZ - 3 && b.z < f.maxZ + 3);
    far = Math.max(far, Math.hypot(b.x + 46, b.z - 292));
  }
  assert.ok(far > 8, 'it walks about');
  assert.equal(A.buffaloLost(b), false);
  assert.equal(A.buffaloLost({ x: 60, z: 60 }), true);
});

test('monkey: takes a hat, a sprint gets it back, and it always gives it back', () => {
  for (const h of A.MONKEY.hats) assert.ok(ALLOWED_ACCESSORIES.has(h), h);
  for (const [x, z] of [A.MONKEY.home, ...A.MONKEY.loop]) assert.ok(clear(x, z) && offRoad(x, z) && !isWaterPoint(x, z));
  const by = { x: A.MONKEY.home[0] + 3, z: A.MONKEY.home[1], foot: true, hat: true, calm: false };
  assert.equal(A.stepMonkey(A.newMonkey(), { ...by, calm: true }, 0.05).event, null, 'never in calm mode');
  assert.equal(A.stepMonkey(A.newMonkey(), { ...by, foot: false }, 0.05).event, null, 'never from a car');
  assert.equal(A.stepMonkey(A.newMonkey(), { ...by, hat: false }, 0.05).event, 'beg');
  const chase = (mps) => {
    let { m, event } = A.stepMonkey(A.newMonkey(), by, 0.05);
    assert.equal(event, 'steal');
    const p = { ...by };
    for (let t = 0; t < 60; t += 0.05) {
      const d = Math.hypot(m.x - p.x, m.z - p.z) || 1;
      p.x += ((m.x - p.x) / d) * mps * 0.05;
      p.z += ((m.z - p.z) / d) * mps * 0.05;
      ({ m, event } = A.stepMonkey(m, p, 0.05));
      if (event) return { event, t, m };
    }
    return null;
  };
  const run = chase(PLAYER_RULES.sprintSpeed);
  assert.equal(run.event, 'caught');
  assert.ok(run.t > 1.5 && run.t < 20, `${run.t}`);
  assert.equal(chase(0).event, 'bored');
  // Back home it waits before the next one.
  let { m } = run;
  for (let t = 0; t < 40; t += 0.05) m = A.stepMonkey(m, { ...by, x: 0, z: 0 }, 0.05).m;
  assert.equal(m.mode, 'home');
  assert.equal(A.stepMonkey(m, by, 0.05).event, null);
});
