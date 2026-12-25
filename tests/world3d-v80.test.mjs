// V_80: the bus line: the route, the driver's plan, and a player's shift.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../js/world3d-bus-logic.js?v=118';
import { roadSegments, trafficLane } from '../js/world3d-city-logic.js?v=118';
import { WORLD, BUILDINGS, findNearestDoorBuilding, findNearestShop, DISTRICTS, isWaterPoint, VEHICLE_SPECS } from '../js/world3d-logic.js?v=118';
import { GOALS } from '../js/world3d-progress-logic.js?v=118';
import { CROWD, personInLane } from '../js/world3d-crowd-logic.js?v=118';

const SEATS = VEHICLE_SPECS.find((c) => c.id === B.BUS.id).seatCount - 1;

test('bus: the route is a closed loop, and a place on it reads back the same', () => {
  assert.ok(B.ROUTE_M > 1200 && B.ROUTE_M < 1500, `${B.ROUTE_M}`);
  for (let s = 0; s < B.ROUTE_M; s += 7) {
    const p = B.routePoint(s);
    const back = B.routeAt(p.x, p.z);
    assert.ok(back.off < 1e-6);
    const d = Math.abs(back.s - s);
    assert.ok(Math.min(d, B.ROUTE_M - d) < 1e-6, `${s} -> ${back.s}`);
    const q = B.routePoint(s + 0.01);
    if (q.waypointIdx === p.waypointIdx) assert.ok((q.x - p.x) * Math.sin(p.yaw) + (q.z - p.z) * Math.cos(p.yaw) > 0, 'yaw points along the route');
    assert.ok(p.waypointIdx >= 0 && p.waypointIdx < trafficLane(B.BUS.loop).length);
  }
  assert.equal(B.routePoint(-5).x, B.routePoint(B.ROUTE_M - 5).x);
});

test('bus: ten stops in driving order, on a road, with a shelter on dry free ground beside it', () => {
  assert.equal(B.STOPS.length, 10);
  assert.equal(new Set(B.STOPS.map((s) => s.id)).size, 10);
  let laps = 0;
  B.STOPS.forEach((st, i) => {
    const next = B.STOPS[(i + 1) % 10];
    if (next.s < st.s) laps += 1;
    assert.ok(B.metresTo(st.s, (i + 1) % 10) > 60, `${st.id}: room before the next stop`);
    assert.ok(roadSegments(WORLD).length > 0 && Math.hypot(st.bay.x - st.x, st.bay.z - st.z) < 4.5, `${st.id}: the bay is in the lane`);
    // Lights stop cars 14.5 m and more before a junction: a stop closer than that would block the zebra.
    for (const v of [...WORLD.roadsZ.filter(() => st.z !== 448 && st.z !== -112).map((z) => Math.abs(z - st.z)), ...(st.z === 448 || st.z === -112 ? [0, 112].map((x) => Math.abs(x - st.x)) : [])]) assert.ok(v >= 24, `${st.id}: ${v} m from a junction`);
    // The shelter is on the bus's right, off the road, short of the walkers.
    const { side, bay } = st;
    const right = (side.x - bay.x) * -Math.cos(bay.yaw) + (side.z - bay.z) * Math.sin(bay.yaw);
    assert.ok(right > 4, `${st.id}: on the right-hand side (${right})`);
    assert.ok(B.BUS.sideM > 8.2 && B.BUS.sideM < CROWD.sidewalkM - 1);
    assert.ok(!isWaterPoint(side.x, side.z), st.id);
    for (const b of BUILDINGS) assert.ok(Math.abs(side.x - b.x) > b.w / 2 + 0.8 || Math.abs(side.z - b.z) > b.d / 2 + 0.8, `${st.id} is clear of ${b.id}`);
    // Nobody who waits, or walks to the bus, stands in a door's or a shop's reach: the button would open that.
    for (let a = -3; a <= 3; a++) for (let o = 0; o <= 5; o++) {
      const px = side.x + Math.cos(side.yaw) * a + Math.sin(side.yaw) * o;
      const pz = side.z - Math.sin(side.yaw) * a + Math.cos(side.yaw) * o;
      const hit = findNearestDoorBuilding(px, pz, 0.14) || findNearestShop(px, pz, 0.14);
      assert.equal(hit?.id, undefined, st.id);
    }
    assert.ok(Math.sin(side.yaw) * (bay.x - side.x) + Math.cos(side.yaw) * (bay.z - side.z) > 0, 'the bench faces the road');
  });
  assert.equal(laps, 1);
  const seen = new Set(B.STOPS.map((s) => DISTRICTS.find((d) => s.side.x >= d.minX && s.side.x <= d.maxX && s.side.z >= d.minZ && s.side.z <= d.maxZ)?.id));
  assert.ok(seen.size >= 3, [...seen].join());
  assert.equal(GOALS.find((g) => g.stat === 'busStops').steps.at(-1), B.STOPS.length);
});

test('bus: its driver stops once at every stop and drives on, whatever the frame rate', () => {
  for (const dt of [1 / 60, 1 / 12]) {
    let plan = null;
    let s = 20;
    let v = 10;
    const stops = [];
    let was = 0;
    for (let t = 0; t < 420; t += dt) {
      plan = B.stepBus(plan, B.wrapS(s), dt);
      if (plan.hold > 0 && !was) stops.push(plan.next);
      was = plan.hold > 0;
      v += ((plan.hold > 0 ? 0 : 10) - v) * Math.min(1, dt * (plan.hold > 0 ? 7 : 3.8));
      s += v * dt;
      if (plan.hold > 0 && plan.hold < 1) assert.ok(Math.hypot(B.routePoint(s).x - B.STOPS[plan.next].bay.x, B.routePoint(s).z - B.STOPS[plan.next].bay.z) < 4, 'it stands at the shelter');
    }
    assert.ok(stops.length >= 18, `${stops.length} stops`);
    stops.forEach((n, i) => i && assert.equal(n, (stops[i - 1] + 1) % 10));
  }
  assert.ok(B.stepBus({ next: 0, hold: 0 }, B.STOPS[0].s - 1, 0.01, { someoneNear: true }).hold > B.BUS.holdS);
  assert.ok(B.etaS(B.STOPS[0].s - 90, 0) <= 12 && B.etaS(B.STOPS[0].s + 10, 0) > 120);
});

test('shift: people get on and off, a knock costs the tip, and a loop pays the bonus', () => {
  let seed = 3;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let st = B.startShift(0, SEATS, rand);
  const stopAt = (over) => {
    const until = { d: 1, speed: 0, bumped: false, seats: SEATS, ...over };
    for (let i = 0; i < 40; i++) { const r = B.stepShift(st, until, 0.1, rand); st = r.st; if (r.event) return r.event; }
    return null;
  };
  assert.equal(stopAt({ d: 40 }), null, 'not at the stop');
  assert.equal(stopAt({ speed: 5 }), null, 'driving through');
  let carried = 0;
  for (let i = 1; i <= 30; i++) {
    const before = st.riders.length;
    const knock = i % 7 === 0;
    if (knock) st = B.stepShift(st, { d: 90, speed: 9, bumped: true, seats: SEATS }, 0.1, rand).st;
    const e = stopAt();
    carried += e.off;
    assert.equal(st.riders.length, before - e.off + e.on);
    assert.ok(st.riders.length + st.waiting <= SEATS, 'one figure for everybody');
    assert.equal(e.calm, !(knock && before > 0));
    assert.equal(e.pay, e.off * (B.BUS.fare + (e.calm ? B.BUS.calmTip : 0)) + (i % 10 === 0 ? B.BUS.loopBonus : 0));
    assert.ok(st.riders.every((to) => to >= 0 && to < 10));
  }
  assert.ok(carried > 25 && st.carried === carried, `${carried}`);
  // No free seat (a friend sits on it): nobody boards, nothing breaks.
  st = { ...st, riders: [], waiting: 3 };
  assert.equal(stopAt({ seats: 1 }).on, 1);
});

test('traffic: drivers brake for a person in the lane, not for one on the sidewalk', () => {
  // The car drives along +z in the lane 4 m from the road centre; the curb is 8 m from it.
  assert.ok(personInLane(0, 6, 0, 1) && personInLane(1.5, 5, 0, 1) && personInLane(0, -0.5, 0, 1));
  assert.ok(!personInLane(4, 5, 0, 1), 'at the curb');
  assert.ok(!personInLane(B.BUS.sideM - 6.2, 5, 0, 1), 'a scooter passes a person at a bus stop');
  assert.ok(!personInLane(0, -3, 0, 1) && !personInLane(0, 9, 0, 1));
  assert.ok(personInLane(6, 0, 1, 0) && !personInLane(5, 5, 1, 0));
});
