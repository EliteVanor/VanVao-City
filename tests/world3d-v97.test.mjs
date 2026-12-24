// V_97: rescue shifts: which car does which job, the calls, the fire, the patient, the thief, the pay, and who makes way.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/world3d-rescue-logic.js?v=102';
import { BUILDINGS, VEHICLE_SPECS } from '../js/world3d-logic.js?v=102';
import { trafficLanes } from '../js/world3d-city-logic.js?v=102';
import { GOALS } from '../js/world3d-progress-logic.js?v=102';

const { RESCUE } = R;
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const curb = (b) => ({ x: b.x, z: b.z + b.d / 2 + 4 });

test('only the station cars take calls, and each knows its job', () => {
  const kinds = VEHICLE_SPECS.filter((c) => c.station).map((c) => R.kindOf(c));
  assert.deepEqual([...new Set(kinds)].sort(), ['fire', 'medic', 'police']);
  for (const c of VEHICLE_SPECS.filter((q) => R.kindOf(q))) assert.ok(c.police || c.station, c.id);
  assert.equal(R.kindOf(VEHICLE_SPECS.find((c) => c.policeHeli)), null, 'not from the air');
  assert.equal(R.kindOf(null), null);
});

test('from every station there are three different calls, close enough to drive to', () => {
  for (const car of VEHICLE_SPECS.filter((c) => c.station)) {
    const used = new Set();
    let at = car;
    for (let i = 0; i < RESCUE.calls; i++) {
      const c = R.planCall(at, BUILDINGS, used, curb, random(i + 3));
      assert.ok(c, `${car.id} call ${i}`);
      used.add(c.building);
      const d = Math.hypot(c.x - at.x, c.z - at.z);
      assert.ok(d > RESCUE.minM - 30 && d < RESCUE.maxM + 30, `${d}`);
      assert.ok(Math.hypot(c.spot.x - c.x, c.spot.z - c.z) < 4, 'the fire is beside the road');
      at = c;
    }
    assert.equal(used.size, 3);
  }
  assert.equal(R.planCall({ x: 9e4, z: 0 }, BUILDINGS, new Set(), curb), null);
  assert.equal(R.planCall({ x: 0, z: 0 }, BUILDINGS, new Set(), () => null), null, 'no curb: no call, and it ends');
});

const call = { x: 0, z: 0, spot: { x: 3, z: 0 }, name: 'A', building: 'a' };
const run = (c, car, s, more) => { let e = null; for (let t = 0; t < s && !e; t += 0.05) e = R.stepCall(c, car, 0.05, more); return e; };

test('fire: water only while the truck stands near, the fire grows back when it leaves, never past full', () => {
  const c = R.openCall('fire', 0, call, 130);
  assert.ok(c.left >= R.parS(130) + c.heat / RESCUE.waterPerS, 'time for the water too');
  assert.equal(run(c, { x: 6, z: 0, speed: 9 }, 3), null, 'driving past does nothing');
  assert.equal(c.heat, c.full);
  assert.equal(run(c, { x: 6, z: 0, speed: 0 }, 1), null);
  const low = c.heat;
  assert.ok(low < c.full);
  run(c, { x: 60, z: 0, speed: 9 }, 2);
  assert.ok(c.heat > low && c.heat <= c.full);
  assert.equal(run(c, { x: 6, z: 0, speed: 0 }, 6), 'done');
  assert.ok(R.openCall('fire', 2, call, 0).full > c.full, 'the third fire is bigger');
});

test('medic: pick up, drive back, and only a bump with the patient on board costs the star', () => {
  const hospital = { x: 200, z: 0 };
  const c = R.openCall('medic', 0, call, 100, 196);
  R.stepCall(c, { x: 80, z: 0, speed: 9, bumped: true }, 0.05, { hospital });
  assert.equal(c.calm, true, 'nobody on board yet');
  const before = c.left;
  assert.equal(run(c, { x: 4, z: 0, speed: 0 }, 3, { hospital }), 'picked');
  assert.ok(c.phase === 'back' && c.left > before, 'time for the way back');
  assert.equal(run(c, { x: 4, z: 0, speed: 0 }, 3, { hospital }), null);
  R.stepCall(c, { x: 80, z: 0, speed: 9, bumped: true }, 0.05, { hospital });
  assert.equal(c.calm, false);
  assert.equal(run(c, { x: 198, z: 0, speed: 0 }, 3, { hospital }), 'done');
  assert.equal(R.callStars(c), 2);
});

test('police: the thief runs on the road and can be caught from every station car', () => {
  const lanes = Object.values(trafficLanes('car'));
  for (const car of VEHICLE_SPECS.filter((c) => c.station && c.police)) {
    const thief = R.placeThief(car, lanes);
    const d0 = Math.hypot(thief.x - car.x, thief.z - car.z);
    assert.ok(d0 > 60 && d0 < 160, `${car.id} ${d0}`);
    const c = R.openCall('police', 0, { ...call, x: thief.x, z: thief.z }, d0);
    const me = { x: car.x, z: car.z, speed: 0 };
    let t = 0;
    for (let event = null; !event && t < 60; t += 0.05) { // a driver that heads for him at 15 m/s
      R.stepThief(thief, me, 0.05);
      const d = Math.hypot(thief.x - me.x, thief.z - me.z) || 1;
      const m = Math.min(d, 15 * 0.05);
      me.x += ((thief.x - me.x) / d) * m; me.z += ((thief.z - me.z) / d) * m;
      event = R.stepCall(c, me, 0.05, { thief });
      const off = Math.min(...lanes.flatMap((p) => p.map((a, i) => { const b = p[(i + 1) % p.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const k = Math.max(0, Math.min(1, ((thief.x - a[0]) * (b[0] - a[0]) + (thief.z - a[1]) * (b[1] - a[1])) / (l * l))); return Math.hypot(thief.x - a[0] - (b[0] - a[0]) * k, thief.z - a[1] - (b[1] - a[1]) * k); })));
      assert.ok(off < 0.1, 'he stays on the lane');
    }
    assert.ok(t < 45, `${car.id}: ${t}`);
  }
  assert.ok(RESCUE.thiefMps < 15 && RESCUE.thiefDashMps < 24, 'every rescue car is faster');
});

test('stars and pay: slow and rough still pays, nine stars pay most', () => {
  assert.equal(R.callStars({ left: 0, calm: false }), 1);
  assert.equal(R.callStars({ left: 1, calm: true }), 3);
  assert.ok(R.callPay(1) > 0 && R.callPay(3) > R.callPay(2));
  assert.equal(R.shiftPay(9) - R.shiftPay(8), RESCUE.bestBonus);
  for (const id of ['rescues', 'rescue-best']) assert.ok(GOALS.some((g) => g.id === id));
});

test('the siren: cars ahead on the same side make way, the others do not', () => {
  const me = { x: 0, z: 0, yaw: 0 }; // forward is +z
  const car = (x, z, yaw = 0) => ({ x, z, yaw });
  assert.ok(R.makesWay(me, car(1, 20)));
  assert.ok(!R.makesWay(me, car(1, -20)), 'behind');
  assert.ok(!R.makesWay(me, car(1, 90)), 'far');
  assert.ok(!R.makesWay(me, car(14, 20)), 'another road');
  assert.ok(!R.makesWay(me, car(-4, 20, Math.PI)), 'coming the other way');
  assert.ok(!R.makesWay(me, car(1, 20, Math.PI / 2)), 'crossing');
});

test('a stolen police car becomes a shift when the siren comes in time, and only for that theft', () => {
  const car = {};
  const took = { car, at: 100, stars: 2 };
  assert.ok(R.onDuty(took, car, 2, 105));
  assert.ok(!R.onDuty(took, car, 2, 100 + RESCUE.dutyS + 1), 'too late');
  assert.ok(!R.onDuty(took, car, 3, 105), 'another crime since');
  assert.ok(!R.onDuty(took, {}, 2, 105), 'another car');
  assert.ok(!R.onDuty(null, car, 2, 105));
});

test('the timer can be beaten by road at half the speed of the slowest rescue car', () => {
  const slowest = Math.min(...VEHICLE_SPECS.filter((c) => c.station && R.kindOf(c)).map((c) => c.maxSpeed));
  for (const road of [60, 181, 301, 327]) {
    const c = R.openCall('fire', 2, call, road);
    assert.ok(road / (slowest / 2) + c.full / RESCUE.waterPerS + 5 < c.left, `${road} m: ${c.left}`);
  }
});
