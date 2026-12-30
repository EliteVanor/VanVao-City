// V_132: every activity played from start to end. Whose crash it was, and who may move the arrow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { droveInto } from '../js/world3d-police-logic.js?v=136';
import { gateLeads } from '../js/world3d-challenge-logic.js?v=136';
import { taskBegun } from '../js/world3d-tasks.js?v=136';
import { EAST_PATHS, overSea, planRoute } from '../js/world3d-gps-logic.js?v=136';
import { doorPoint } from '../js/world3d-city-logic.js?v=136';
import { BUILDINGS, WORLD, isWaterPoint, resolveBuildingCollisions, stepVehicle } from '../js/world3d-logic.js?v=136';

test('a crash is mine only when I drove into the other car', () => {
  const me = { x: 0, z: 0, yaw: 0 }; // looks along +z
  const ahead = { x: 0, z: 3, yaw: 0, speed: 0 };
  const behind = { x: 0, z: -3, yaw: 0, speed: 0 };
  assert.equal(droveInto({ ...me, speed: 14 }, ahead), true, 'into a parked police car');
  assert.equal(droveInto({ ...me, speed: 14 }, { ...ahead, speed: 6 }), true, 'into a slower one from behind');
  assert.equal(droveInto({ ...me, speed: -8 }, behind), true, 'backwards into one');
  assert.equal(droveInto({ ...me, speed: 20 }, { ...ahead, yaw: Math.PI, speed: 8 }), true, 'head on, and I was the faster one');
  assert.equal(droveInto({ ...me, speed: 0 }, { ...behind, speed: 18 }), false, 'I stand and get rammed');
  assert.equal(droveInto({ ...me, speed: 14 }, { ...behind, speed: 24 }), false, 'I flee and get rammed from behind');
  assert.equal(droveInto({ ...me, speed: 0 }, { ...ahead, speed: 7 }), false, 'it backs off and still touches me');
  assert.equal(droveInto({ ...me, speed: 14 }, { x: 3, z: 0, yaw: -Math.PI / 2, speed: 12 }), false, 'it comes from the side');
  assert.equal(droveInto({ ...me, speed: 1 }, ahead), false, 'a touch at walking speed');
  assert.equal(droveInto({ ...me, speed: 14 }, { x: 0, z: 0, yaw: 0 }), false, 'in one spot, no speed: no crash, no NaN');
});

test('a lap that started by itself does not take the arrow from what you were doing', () => {
  assert.equal(gateLeads({}), true, 'nothing else leads');
  assert.equal(gateLeads({ other: true }), false, 'a pin or a story keeps it');
  assert.equal(gateLeads({ other: true, passed: 1 }), true, 'a gate passed: you race');
  assert.equal(gateLeads({ other: true, picked: true }), true, 'chosen on the map screen');
});

test('a mission counts as a job at the wheel once something is on board', () => {
  assert.equal(taskBegun(null), false);
  assert.equal(taskBegun({ stage: 'pickup', currentCheckpoint: 0 }), false);
  assert.equal(taskBegun({ stage: 'dropoff' }), true);
  assert.equal(taskBegun({ currentCheckpoint: 2 }), true);
});

test('the way over the piers and islands is dry and free of houses', () => {
  for (const s of EAST_PATHS) {
    for (let t = s.min; t <= s.max; t += 2) {
      const [x, z] = s.axis === 'x' ? [s.at, t] : [t, s.at];
      assert.equal(isWaterPoint(x, z), false, `water at ${x},${z}`);
      const c = resolveBuildingCollisions(x, z, 1.9, BUILDINGS, 0, { solidEnterable: true });
      assert.ok(!c.hit && Math.hypot(c.x - x, c.z - z) < 0.01, `a car does not fit at ${x},${z}`);
    }
  }
});

test('no line on the map leads a car over the sea, from any house to any other', () => {
  const doors = BUILDINGS.map((b) => b.door || doorPoint(b)).filter((p) => p && !isWaterPoint(p.x, p.z));
  const east = doors.filter((p) => p.x > WORLD.oceanStartX);
  assert.ok(east.length >= 15, `${east.length} doors on the piers and islands`);
  const wet = [];
  for (const a of east) {
    for (const b of doors) {
      for (const [p, q] of [[a, b], [b, a]]) {
        const { points } = planRoute(p.x, p.z, q.x, q.z);
        for (let i = 1; i < points.length; i++) if (overSea(points[i - 1].x, points[i - 1].z, points[i].x, points[i].z)) { wet.push(`${p.x},${p.z} to ${q.x},${q.z}`); break; }
      }
    }
  }
  assert.deepEqual(wet, []);
  const far = planRoute(290, -98, 328, 64);
  assert.ok(far.length > 400, 'from the fun fair to the south island: over the land, both piers and the bridge');
  assert.equal(planRoute(290, -98, 328, 64, { direct: true }).points.length, 2, 'a boat goes straight');
});

test('a car pushed against the shore stands still on the speedometer too', () => {
  let car = { kind: 'car', x: 283, z: -140, yaw: Math.PI / 2, speed: 18, maxSpeed: 26, y: 0 };
  let top = 0;
  for (let i = 0; i < 240; i++) {
    const was = car.x;
    car = { ...car, ...stepVehicle(car, { throttle: 1, steer: 0 }, 1 / 60, []) };
    assert.equal(car.hitWall, false, 'no dent from a shore');
    if (i > 60 && Math.abs(car.x - was) < 1e-6) top = Math.max(top, Math.abs(car.speed));
  }
  assert.ok(top < 6, `${top.toFixed(1)} m/s while it does not move`);
});
