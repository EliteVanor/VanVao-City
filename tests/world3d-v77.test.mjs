// V_77: star courses. Rings in the sky, buoys on the water, three stars each.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../js/world3d-challenge-logic.js?v=116';
import { VEHICLE_SPECS, stepVehicle, isWaterPoint } from '../js/world3d-logic.js?v=116';
import { VIETNAM_KARSTS } from '../js/world3d-vietnam-logic.js?v=116';

/** V_82 added the road to the same table: these tests are about the flown and sailed courses. */
const COURSES = C.CHALLENGES.filter((c) => c.gates);

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

/** A plain autopilot: turn to the next gate, brake for sharp turns. Real vehicle physics, real rules. */
function fly(c, id, dt) {
  const spec = VEHICLE_SPECS.find((s) => s.id === id);
  const g = c.gates;
  const yaw = Math.atan2(g[1].x - g[0].x, g[1].z - g[0].z);
  let v = { ...spec, x: g[0].x - Math.sin(yaw) * 14, y: g[0].y, z: g[0].z - Math.cos(yaw) * 14, yaw, speed: spec.maxSpeed * 0.6 };
  let st = C.newRun();
  let walls = 0;
  for (let t = 0; t < 200; t += dt) {
    const n = g[st.id ? st.next : 0];
    const to = Math.atan2(n.x - v.x, n.z - v.z) - v.yaw;
    const e = Math.atan2(Math.sin(to), Math.cos(to));
    const climb = c.kind === 'ring' ? Math.max(-1, Math.min(1, (n.y - v.y) / 2)) : 0;
    v = stepVehicle(v, { throttle: Math.abs(e) > 0.9 && v.speed > 14 ? -0.5 : 1, steer: Math.max(-1, Math.min(1, e * 3)), climb }, dt);
    if (v.hitWall) walls += 1;
    const out = C.stepRun(st, v, dt);
    st = out.st;
    if (out.event === 'finish') return { time: out.time, walls };
    if (out.event === 'drop') return { dropped: true, walls };
  }
  return { stuck: true, walls };
}

const PILOTS = (c) => (c.kind === 'ring' ? ['meo-heli', 'meo-plane'] : c.id === 'sea-swamp' ? ['swamp-airboat'] : ['ocean-boat', 'island-yacht']);

test('every course can be flown clean, and earns 3 stars, with each stock vehicle', () => {
  for (const c of COURSES) {
    for (const id of PILOTS(c)) {
      const r = fly(c, id, 1 / 60);
      assert.ok(r.time, `${c.id} with ${id}: ${JSON.stringify(r)}`);
      assert.equal(r.walls, 0, `${c.id} with ${id} hits a wall`);
      assert.equal(C.starsFor(c, r.time), 3, `${c.id} with ${id}: ${r.time} s against ${c.goals[2]}`);
    }
  }
});

test('30 fps is as fast as 60 fps', () => {
  for (const c of COURSES) {
    const id = PILOTS(c)[0];
    const [a, b] = [fly(c, id, 1 / 60).time, fly(c, id, 1 / 30).time];
    assert.ok(Math.abs(a - b) / a < 0.03, `${c.id}: ${a} and ${b}`);
  }
});

test('the course table is sound', () => {
  assert.equal(COURSES.length, 8);
  assert.equal(C.CHALLENGE_BY_ID.size, C.CHALLENGES.length);
  for (const c of COURSES) {
    assert.ok(c.gates.length >= 12 && c.gates.length <= 14, c.id);
    assert.ok(c.goals[0] > c.goals[1] && c.goals[1] > c.goals[2], c.id);
    if (c.kind === 'buoy') assert.ok(c.gates.every((g) => g.y === 0), c.id);
    for (let i = 1; i < c.gates.length; i++) {
      const d = Math.hypot(c.gates[i].x - c.gates[i - 1].x, c.gates[i].z - c.gates[i - 1].z);
      assert.ok(d > 20 && d < C.RUN.strayM - 40, `${c.id} gate ${i}: ${d} m`);
    }
  }
});

// Rocks do not stop a boat, so the autopilot sails through them: look at the map itself.
test('no gate and no leg goes through a rock, and both buoys of a gate float', () => {
  for (const c of COURSES) {
    c.gates.forEach((a, i) => {
      const b = c.gates[i + 1] || a;
      const len2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
      for (const k of VIETNAM_KARSTS) {
        const t = len2 ? Math.max(0, Math.min(1, ((k.x - a.x) * (b.x - a.x) + (k.z - a.z) * (b.z - a.z)) / len2)) : 0;
        if (a.y + (b.y - a.y) * t > k.h + 8) continue;
        const gap = Math.hypot(a.x + (b.x - a.x) * t - k.x, a.z + (b.z - a.z) * t - k.z) - k.r;
        assert.ok(gap > 4, `${c.id} gate ${i} to ${i + 1} passes ${k.id} at ${gap.toFixed(1)} m`);
        assert.ok(Math.hypot(a.x - k.x, a.z - k.z) - k.r > 8, `${c.id} gate ${i} stands in ${k.id}`);
      }
      if (c.kind !== 'buoy') return;
      const yaw = C.gateYaw(c.gates, i);
      for (const s of [-7, 0, 7]) assert.ok(isWaterPoint(a.x + Math.cos(yaw) * s, a.z - Math.sin(yaw) * s), `${c.id} gate ${i} touches land`);
    });
  }
});

test('a gate counts the whole path of a frame, not only its end', () => {
  const gate = { x: 0, y: 10, z: 0 };
  assert.ok(C.crossed({ x: -30, y: 10, z: 0 }, { x: 30, y: 10, z: 0 }, gate, 8));
  assert.ok(!C.crossed({ x: -30, y: 25, z: 0 }, { x: 30, y: 25, z: 0 }, gate, 8), 'flying over is not through');
  assert.ok(C.crossed(gate, gate, gate, 8), 'standing in it');
});

test('a run drops when you leave, stray or take too long, and the start waits a moment', () => {
  const c = C.CHALLENGES[0];
  const [g0] = c.gates;
  const at = (dx, kind = 'heli') => ({ kind, speed: 10, x: g0.x + dx, y: g0.y, z: g0.z });
  assert.equal(C.stepRun(C.newRun(), { ...at(0), speed: 1 }, 0.016).event, null, 'parked in the ring');
  assert.equal(C.stepRun(C.newRun(), at(0, 'car'), 0.016).event, null, 'wrong vehicle');
  const { st, event } = C.stepRun(C.newRun(), at(0), 0.016);
  assert.equal(event, 'start');
  assert.equal(C.stepRun(st, null, 0.016).event, 'drop');
  assert.equal(C.stepRun(st, at(400), 0.016).event, 'drop');
  assert.equal(C.stepRun({ ...st, t: C.RUN.maxS }, at(0), 0.016).event, 'drop');
  const cool = C.stepRun(st, null, 0.016).st;
  assert.equal(C.stepRun(cool, at(0), 0.016).event, null, 'cooling down');
});

test('each star pays once, and a slower run never lowers the best', () => {
  const c = C.CHALLENGES[0];
  const first = C.settle(c, c.goals[1], undefined);
  assert.deepEqual([first.stars, first.gained, first.record, first.cash], [2, 2, true, C.RUN.againCash + C.RUN.starCash[0] + C.RUN.starCash[1]]);
  const slow = C.settle(c, c.goals[0], first.best);
  assert.deepEqual([slow.best, slow.gained, slow.record, slow.cash], [first.best, 0, false, C.RUN.againCash]);
  const gold = C.settle(c, c.goals[2], first.best);
  assert.deepEqual([gold.gained, gold.cash], [1, C.RUN.againCash + C.RUN.starCash[2]]);
  assert.equal(C.starsFor(c, NaN), 0);
  assert.equal(C.starsFor(c, 0), 0);
});

test('a hand-made save cannot add stars or break the list', () => {
  for (const junk of [null, 7, 'x', [], { nope: 3 }, { __proto__: { 'sky-coast': 5 } }]) assert.equal(C.cleanStars(junk).size, 0);
  assert.equal(C.cleanStars({ 'sky-coast': 'fast' }).size, 0);
  assert.equal(C.cleanStars({ 'sky-coast': 0.1 }).size, 0, 'faster than possible');
  assert.equal(C.starTotal(C.cleanStars({ 'sky-coast': 27, 'sea-port': 52, x: 1 })), 4);
});

test('the map screen fills when the phone opens on it, not only when the tab is clicked', () => {
  const main = read('js/main.js');
  const open = main.slice(main.indexOf('setPhoneOpenFn = (open)'), main.indexOf("$('w3d-phone-close').addEventListener"));
  assert.match(open, /activeTab === 'map'\) \{ renderBeaconTravel\(\); renderCourses\(\); \}/);
});
