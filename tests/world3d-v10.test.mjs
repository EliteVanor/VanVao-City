import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD, VEHICLE_SPECS, PLAYER_RULES, BUILDINGS, PLATFORMS,
  stepPlayer, isOceanSwimPoint, findNearestCar,
  vehicleGetsNpcDriver, createEjectedDriver, stepEjectedDriver, EJECT_TIMELINE,
  stepCameraZoom, CAMERA_ZOOM, computeCameraRig,
  INDOOR_CAMERA,
} from '../js/world3d-logic.js?v=110';

const walkEast = (player, n, input = {}) => {
  let p = player;
  for (let i = 0; i < n; i++) {
    p = stepPlayer(p, { forward: 1, right: 0, cameraYaw: -Math.PI / 2, ...input }, 0.05, BUILDINGS, PLATFORMS);
  }
  return p;
};

test('swimming: ocean point detection excludes land, pier and islands', () => {
  assert.equal(isOceanSwimPoint(215, 32), true);
  assert.equal(isOceanSwimPoint(100, 32), false);
  assert.equal(isOceanSwimPoint(220, 0), false); // wooden pier
  assert.equal(isOceanSwimPoint(-220, 215), false); // swamp stays wade-able land
});

test('swimming: regression - walkers were clamped at the shoreline and could not reach the boat', () => {
  const start = { x: 200, y: 0, z: 32, yaw: 0, vy: 0 };
  const blocked = walkEast(start, 60);
  assert.ok(blocked.x <= WORLD.maxX + 0.01, 'without allowSwim the shore still blocks');
  const swum = walkEast(start, 120, { allowSwim: true });
  assert.ok(swum.x > 212, `swimmer should get out to sea, got x=${swum.x}`);
  assert.equal(swum.swimming, true);
  const boat = VEHICLE_SPECS.find((v) => v.id === 'ocean-boat');
  const near = findNearestCar(boat.x - 3, boat.z, [{ ...boat, seatsState: [null] }], PLAYER_RULES.enterCarRadius, swum.y);
  assert.ok(near, 'a swimmer next to the boat can board it');
});

test('swimming: slower than walking, no jumping, back to walking on land', () => {
  const sea = { x: 230, y: 0, z: 32, yaw: 0, vy: 0, swimming: true };
  const s = stepPlayer(sea, { forward: 1, cameraYaw: 0, jump: true, allowSwim: true }, 0.05);
  assert.equal(s.swimming, true);
  assert.equal(s.jumped, false);
  assert.ok(Math.abs(s.speed - PLAYER_RULES.walkSpeed * PLAYER_RULES.swimSpeedMul) < 1e-9);
  const land = stepPlayer({ x: 150, y: 0, z: 32, yaw: 0, vy: 0, swimming: true }, { forward: 1, cameraYaw: 0, allowSwim: true }, 0.05);
  assert.equal(land.swimming, false);
});

test('npc drivers: only moving AI ground traffic gets one', () => {
  assert.equal(vehicleGetsNpcDriver({ ai: true, kind: 'car' }), true);
  assert.equal(vehicleGetsNpcDriver({ ai: true, kind: 'bus' }), true);
  assert.equal(vehicleGetsNpcDriver({ ai: false, kind: 'car' }), false);
  // V_18: a car flagged `parked` in its spec that still drives a route (bus, buggy, limo...) needs a driver too.
  assert.equal(vehicleGetsNpcDriver({ ai: true, kind: 'car', parked: true }), true);
  assert.equal(vehicleGetsNpcDriver({ ai: false, kind: 'car', parked: true }), false);
  for (const kind of ['boat', 'plane', 'heli']) assert.equal(vehicleGetsNpcDriver({ ai: true, kind }), false);
});

test('npc drivers: ejected driver tumbles out the driver side, lands, shakes fist, walks off, despawns', () => {
  const car = { x: 0, y: 0, z: 0, yaw: 0, kind: 'car' };
  let st = createEjectedDriver(car, 3);
  assert.equal(st.phase, 'tumble');
  assert.ok(st.vx > 0, 'flung to the left (driver door, local +x; V_62)');
  const seen = new Set();
  let landed = false;
  for (let t = 0; t < EJECT_TIMELINE.fade + 1; t += 0.05) {
    st = stepEjectedDriver(st, 0.05, 0);
    seen.add(st.phase);
    if (st.phase === 'getUp') landed = st.y === 0;
  }
  assert.deepEqual([...seen], ['tumble', 'getUp', 'angry', 'walk', 'done']);
  assert.ok(landed);
  assert.equal(st.done, true);
  assert.ok(Math.hypot(st.x, st.z) > 8, 'walked away from the car');
});

test('camera zoom: wheel clamps, zooming in past min enters first person, zooming out leaves it', () => {
  let r = { zoom: 1, mode: 'normal' };
  for (let i = 0; i < 40; i++) r = stepCameraZoom(r.zoom, 1, r.mode);
  assert.equal(r.zoom, CAMERA_ZOOM.max);
  for (let i = 0; i < 40 && r.mode !== 'firstperson'; i++) r = stepCameraZoom(r.zoom, -1, r.mode);
  assert.equal(r.mode, 'firstperson');
  assert.equal(r.zoom, CAMERA_ZOOM.min);
  r = stepCameraZoom(r.zoom, 1, r.mode);
  assert.equal(r.mode, 'normal');
});

test('camera rig: zoom scales third person only; first person and photo ignore it', () => {
  const base = computeCameraRig({ mode: 'normal', zoom: 1 }).dist;
  assert.equal(computeCameraRig({ mode: 'normal', zoom: 2 }).dist, base * 2);
  assert.equal(computeCameraRig({ mode: 'firstperson', zoom: 2 }).dist, 0.25);
  assert.equal(computeCameraRig({ photoMode: true, photoDist: 7, zoom: 2 }).dist, 7);
  assert.equal(computeCameraRig({ indoors: true, zoom: 2 }).dist, INDOOR_CAMERA.dist, 'zoom does not change the room camera');
  assert.equal(computeCameraRig({ mode: 'normal', vehicleKind: 'heli' }).dist, 18);
  assert.ok(computeCameraRig({ swimming: true }).targetY < computeCameraRig({}).targetY);
});

test('camera wall pull-in: stops in front of the first blocked sample, untouched when clear', async () => {
  const { cameraClearFraction, isPointInsideBuilding, BUILDINGS } = await import('../js/world3d-logic.js?v=110');
  assert.equal(cameraClearFraction(0, 2, 0, 10, 4, 0, () => false), 1);
  const f = cameraClearFraction(0, 2, 0, 10, 4, 0, (x) => x > 5);
  assert.ok(f > 0.3 && f < 0.5, `fraction ${f}`);
  assert.equal(cameraClearFraction(0, 2, 0, 10, 4, 0, () => true), 0.12);
  const b = BUILDINGS.find((q) => !q.enterable) || BUILDINGS[0];
  assert.equal(isPointInsideBuilding(b.x, 1, b.z), true);
  assert.equal(isPointInsideBuilding(b.x, (b.h || 10) + 30, b.z), false, 'above the roof is open sky');
});
