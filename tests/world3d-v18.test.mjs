// V_18: every moving car has a driver, abandoned cars get taken by an NPC, roofs can be landed on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS, PLATFORMS, ROOF_PLATFORMS, getGroundHeight, stepPlayer, platformHeightAt,
} from '../js/world3d-logic.js?v=106';
import { roofPlatform, villaPitch } from '../js/world3d-city-logic.js?v=106';

test('V_18 roofs: every building but the hotel has a roof platform over its footprint', () => {
  assert.equal(ROOF_PLATFORMS.length, BUILDINGS.length - 1);
  for (const b of BUILDINGS) {
    const p = roofPlatform(b);
    if (b.id === 'hotel-meo') { assert.equal(p, null); continue; }
    assert.ok(p.minX <= b.x - b.w / 2 + 1e-9 || p.axis === 'pyramid', `${b.id} covers its width`);
    const top = getGroundHeight(b.x, b.h + 8, b.z);
    assert.ok(top >= b.h - 1e-9, `${b.id}: roof centre at ${top}, building ${b.h}`);
  }
});

test('V_18 roofs: the street next to a building stays at ground level', () => {
  for (const b of BUILDINGS) {
    // a step outside each wall, standing on the street
    for (const [dx, dz] of [[b.w / 2 + 1.2, 0], [-b.w / 2 - 1.2, 0], [0, b.d / 2 + 1.2], [0, -b.d / 2 - 1.2]]) {
      const x = b.x + dx;
      const z = b.z + dz;
      const g = getGroundHeight(x, 0, z);
      assert.ok(g < 3, `${b.id}: street at (${x}, ${z}) reads ${g}`);
    }
    // standing at ground level inside a walk-in shop never snaps up to the roof
    assert.ok(getGroundHeight(b.x, 0, b.z) < 2.5 || b.id === 'hotel-meo', `${b.id} ground inside`);
  }
});

test('V_18 roofs: a parachute or a fall lands on the roof and stays there', () => {
  const b = BUILDINGS.find((x) => x.id === 'neon-tower-nw');
  let p = { x: b.x, y: b.h + 30, z: b.z, vy: 0, yaw: 0 };
  for (let i = 0; i < 600; i++) p = stepPlayer(p, { cameraYaw: 0 }, 0.05);
  const top = getGroundHeight(b.x, b.h + 5, b.z);
  assert.ok(Math.abs(p.y - top) < 1e-6, `landed at ${p.y}, roof ${top}`);
  assert.equal(p.parachute, false);
  // walk across the roof: still on top
  for (let i = 0; i < 8; i++) p = stepPlayer(p, { cameraYaw: 0, forward: 1 }, 0.05);
  assert.ok(Math.hypot(p.x - b.x, p.z - b.z) > 1, "actually walked");
  assert.ok(p.y >= b.h - 1e-6, 'walking on the roof keeps you up there');
});

test('V_18 roofs: villa roofs are pyramids, highest in the middle and lowest at the eaves', () => {
  const villas = BUILDINGS.filter((b) => villaPitch(b));
  assert.ok(villas.length >= 1);
  for (const b of villas) {
    const p = roofPlatform(b);
    const { pitchH, half } = villaPitch(b);
    assert.ok(Math.abs(platformHeightAt(p, b.x, b.z) - (b.h + pitchH)) < 1e-9, 'peak');
    assert.ok(Math.abs(platformHeightAt(p, b.x + half, b.z) - b.h) < 1e-9, 'eave');
    const mid = platformHeightAt(p, b.x + half / 2, b.z + half / 4);
    assert.ok(mid > b.h && mid < b.h + pitchH, 'slope in between');
  }
});

test('V_18 roofs: the grid lookup matches a plain scan of all platforms', () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 4000; i++) {
    const x = -320 + rnd() * 700;
    const z = -310 + rnd() * 620;
    const y = rnd() * 40;
    let best = 0;
    for (const p of PLATFORMS) {
      if (x < p.minX - 0.35 || x > p.maxX + 0.35 || z < p.minZ - 0.35 || z > p.maxZ + 0.35) continue;
      const py = platformHeightAt(p, x, z);
      if (py <= y + 1.6 && py > best) best = py;
    }
    assert.equal(getGroundHeight(x, y, z), best, `(${x}, ${y}, ${z})`);
  }
});

test('V_18 drivers: every ground vehicle that starts on a route has a driver (bus, buggy, jeep, GT, limo too)', async () => {
  const { VEHICLE_SPECS, vehicleGetsNpcDriver } = await import('../js/world3d-logic.js?v=106');
  // mirror of the car setup in world3d.js: a route comes from the spec or from EXTRA_AI_ROUTES
  const EXTRA = ['meowami-bus', 'purple-buggy', 'hills-jeep', 'garage-gt', 'pink-limo'];
  for (const spec of VEHICLE_SPECS) {
    const ai = Boolean((!spec.parked && spec.loop) || EXTRA.includes(spec.id));
    const car = { ...spec, ai };
    const ground = !['boat', 'plane', 'heli'].includes(spec.kind);
    assert.equal(vehicleGetsNpcDriver(car), ai && ground, `${spec.id}`);
  }
  for (const id of EXTRA) {
    const spec = VEHICLE_SPECS.find((v) => v.id === id);
    assert.ok(spec, id);
    assert.equal(vehicleGetsNpcDriver({ ...spec, ai: true }), true, `${id} drives with a driver`);
  }
});

test('V_18 abandoned cars: an NPC takes a car left away from its spot for 2 minutes, never a default parked car', async () => {
  const { canNpcTakeCar, stepAbandonedCar, ABANDONED_CAR_RULES: R } = await import('../js/world3d-logic.js?v=106');
  const moved = { kind: 'car', ai: false, x: 50, z: 0, homeX: 0, homeZ: 0, seatsState: [null, null] };
  assert.equal(canNpcTakeCar(moved, 40), true);
  assert.equal(canNpcTakeCar({ ...moved, x: 2 }, 40), false, 'still at its default parking spot');
  assert.equal(canNpcTakeCar({ ...moved, x: 2, homeLoop: true }, 40), true, 'street traffic you stopped anywhere');
  assert.equal(canNpcTakeCar(moved, 10), false, 'not while you are close');
  assert.equal(canNpcTakeCar({ ...moved, seatsState: ['local', null] }, 40), false, 'someone is in it');
  assert.equal(canNpcTakeCar({ ...moved, seatsState: [null, 'npc-3'] }, 40), false, 'a passenger is waiting in it');
  assert.equal(canNpcTakeCar({ ...moved, remoteDriverId: 'p2' }, 40), false, 'a co-op friend drives it');
  assert.equal(canNpcTakeCar({ ...moved, npcDriver: {} }, 40), false);
  assert.equal(canNpcTakeCar({ ...moved, ai: true }, 40), false);
  assert.equal(canNpcTakeCar({ ...moved, y: 9 }, 40), false, 'stuck on a roof');
  for (const kind of ['boat', 'plane', 'heli']) assert.equal(canNpcTakeCar({ ...moved, kind }, 40), false, kind);

  let idle = 0;
  let took = false;
  for (let t = 0; t < R.idleS - 1; t += 0.5) ({ idle, takeOver: took } = stepAbandonedCar(idle, moved, 0.5, 40));
  assert.equal(took, false, 'not before two minutes');
  for (let t = 0; t < 2; t += 0.5) ({ idle, takeOver: took } = stepAbandonedCar(idle, moved, 0.5, 40));
  assert.equal(took, true, 'taken after two minutes');
  // walking back to it resets the clock
  assert.equal(stepAbandonedCar(100, moved, 0.5, 5).idle, 0);
});

test('V_18 abandoned cars: the NPC drives to the nearest traffic waypoint, then follows the loop forward', async () => {
  const { pickTakeoverRoute } = await import('../js/world3d-logic.js?v=106');
  const loops = { a: [[0, 0], [100, 0], [100, 100]], b: [[300, 300], [310, 300]] };
  const r = pickTakeoverRoute(95, 8, loops);
  assert.deepEqual([r.loop, r.waypointIdx, r.entryPt], ['a', 2, [100, 0]]);
  assert.equal(pickTakeoverRoute(309, 299, loops).loop, 'b');
  assert.equal(pickTakeoverRoute(0, 0, {}), null);
});

test('V_18 roofs: a helicopter coming down over a roof lands on it', async () => {
  const { stepVehicle, VEHICLE_SPECS } = await import('../js/world3d-logic.js?v=106');
  const b = BUILDINGS.find((x) => x.id === 'neon-tower-nw');
  const spec = VEHICLE_SPECS.find((v) => v.kind === 'heli');
  let car = { ...spec, x: b.x, z: b.z, y: b.h + 10, yaw: 0, speed: 0 };
  for (let i = 0; i < 120; i++) car = { ...car, ...stepVehicle(car, { climb: -1 }, 0.05) };
  assert.ok(Math.abs(car.y - b.h) < 0.01, `heli rests on the roof at ${car.y} (roof ${b.h})`);
  let open = { ...spec, x: 0, z: 3.5, y: 10, yaw: 0, speed: 0 };
  for (let i = 0; i < 120; i++) open = { ...open, ...stepVehicle(open, { climb: -1 }, 0.05) };
  assert.ok(open.y < 0.01, 'over the street it still comes down to the ground');
});
