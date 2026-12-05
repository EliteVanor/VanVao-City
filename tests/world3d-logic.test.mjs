import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD, BUILDINGS, SHOPS, PRIZE_SPOTS, VEHICLE_SPECS, PLAYER_RULES,
  clampToWorld, resolveBuildingCollisions, findInteriorBuilding, findNearestShop,
  stepPlayer, stepVehicle, findNearestCar, createWorldPrizes, checkPrizePickup,
  getPrizeHints, compassArrow, stepWanted, addWantedStar, getTimeOfDayPalette,
  normalizeRoomCode, generateRoomCode, isWaterPoint, spendCash, earnCash,
} from '../js/world3d-logic.js';
import { DEFAULT_REWARDS } from '../js/defaults.js';

test('all 3 prize spots are reachable at their elevation and inside playable world', () => {
  assert.equal(PRIZE_SPOTS.length, 3);
  for (const spot of PRIZE_SPOTS) {
    const col = resolveBuildingCollisions(spot.x, spot.z, 1.0, BUILDINGS, spot.y || 0);
    assert.equal(col.hit, false, `prize spot ${spot.spotId} should not collide at y=${spot.y || 0}`);
    assert.ok(Math.hypot(col.x - spot.x, col.z - spot.z) < 0.01, `prize spot ${spot.spotId} should be reachable without clamping`);
  }
});

test('world clamping keeps players on land except along the wooden pier and Leonida Keys island', () => {
  const keysClamp = clampToWorld(170, 10, 0.75);
  assert.equal(keysClamp.x, WORLD.keysIsland.maxX - 0.75);
  const shoreClamp = clampToWorld(120, 45, 0.75);
  assert.equal(shoreClamp.x, WORLD.maxX - 0.75);

  const pierWalk = clampToWorld(104, 0, 0.75);
  assert.equal(pierWalk.x, 104);
  assert.equal(pierWalk.z, 0);

  const keysWalk = clampToWorld(130, 8, 0.75);
  assert.equal(keysWalk.x, 130);
  assert.equal(keysWalk.z, 8);

  assert.equal(isWaterPoint(110, 40), true);
  assert.equal(isWaterPoint(-80, 80), true); // Grassrivers swamp
  assert.equal(isWaterPoint(0, 0), false);
});

test('building collision pushes player cleanly out of AABB', () => {
  const b = { x: 20, z: 20, w: 10, d: 10, h: 10 };
  const res = resolveBuildingCollisions(24.5, 20, 1, [b]);
  assert.equal(res.hit, true);
  assert.ok(res.x >= 26 - 1e-6);
});

test('stepPlayer moves forward relative to cameraYaw and jumps with gravity', () => {
  let p = { x: 0, y: 0, z: 14, vy: 0, yaw: 0 };
  p = stepPlayer(p, { forward: 1, right: 0, sprint: false, jump: true, cameraYaw: 0 }, 0.05, []);
  assert.ok(p.z < 14, 'forward with cameraYaw=0 moves toward -Z');
  assert.equal(p.jumped, true);
  assert.ok(p.y > 0, 'jump lifts player off ground');
  assert.equal(p.moving, true);

  for (let i = 0; i < 40; i++) {
    p = stepPlayer(p, { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 }, 0.05, []);
  }
  assert.equal(p.y, 0);
  assert.equal(p.vy, 0);
});

test('stepVehicle accelerates, steers, brakes, bounces off walls, and supports boats and helicopter', () => {
  let car = { kind: 'car', x: 0, z: 0, yaw: 0, speed: 0, maxSpeed: 30, accel: 25, turnSpeed: 2.5 };
  for (let i = 0; i < 10; i++) {
    car = stepVehicle(car, { throttle: 1, steer: 1, handbrake: false, boost: false }, 0.05, []);
  }
  assert.ok(car.speed > 5, 'car should accelerate');
  assert.ok(car.yaw > 0, 'left steer increases yaw');
  assert.ok(car.z > 0, 'car moves along facing direction');

  const speedBefore = car.speed;
  car = stepVehicle(car, { throttle: 0, steer: 0, handbrake: true, boost: false }, 0.05, []);
  assert.ok(car.speed < speedBefore, 'handbrake slows car down');

  // Helicopter lifts off with climb input and flies over buildings
  let heli = { kind: 'heli', x: 76, y: 0, z: 52, yaw: 0, speed: 0, maxSpeed: 32, accel: 22, turnSpeed: 2.2 };
  for (let i = 0; i < 10; i++) {
    heli = stepVehicle(heli, { throttle: 1, steer: 0, climb: 1 }, 0.05, []);
  }
  assert.ok(heli.y > 5, `helicopter should ascend (y=${heli.y})`);

  // Ocean boat moves freely on water
  let boat = { kind: 'boat', x: 110, y: 0, z: 20, yaw: Math.PI / 2, speed: 0, maxSpeed: 28, accel: 20, turnSpeed: 2.4 };
  for (let i = 0; i < 10; i++) {
    boat = stepVehicle(boat, { throttle: 1, steer: 0 }, 0.05, []);
  }
  assert.ok(boat.x > 112, 'boat glides out onto the ocean');
});

test('findNearestCar picks closest vehicle inside radius', () => {
  const near = findNearestCar(6, 8, VEHICLE_SPECS, PLAYER_RULES.enterCarRadius);
  assert.equal(near?.id, 'pink-sports');
  const none = findNearestCar(-110, -110, VEHICLE_SPECS, PLAYER_RULES.enterCarRadius);
  assert.equal(none, null);
});

test('createWorldPrizes binds all 3 default rewards and checkPrizePickup collects once', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  assert.equal(prizes.length, 3);
  assert.equal(prizes[0].reward.id, 'hat-sang');
  assert.equal(prizes[1].reward.id, 'den-meo');
  assert.equal(prizes[2].reward.id, 'video-1000');

  assert.equal(checkPrizePickup(0, 0, prizes), null);
  const got = checkPrizePickup(104, 0, prizes);
  assert.equal(got?.reward.id, 'hat-sang');
  assert.equal(prizes[0].collected, true);
  assert.equal(checkPrizePickup(104, 0, prizes), null);
});

test('getPrizeHints computes distance and compass arrows', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  const hints = getPrizeHints(0, 0, prizes);
  assert.equal(hints.length, 3);
  assert.equal(hints[0].dist, 104);
  assert.equal(hints[0].arrow, '➡️');
  assert.equal(compassArrow(0, -10), '⬆️');
  assert.equal(compassArrow(0, 10), '⬇️');
  assert.equal(compassArrow(-10, 0), '⬅️');
});

test('wanted stars increment up to max and decay over time', () => {
  let w = { stars: 0, timer: 0 };
  w = addWantedStar(w, 3);
  assert.equal(w.stars, 1);
  w = addWantedStar(w, 3);
  w = addWantedStar(w, 3);
  w = addWantedStar(w, 3);
  assert.equal(w.stars, 3);
  w = stepWanted(w, PLAYER_RULES.wantedDecaySec + 0.1);
  assert.equal(w.stars, 2);
});

test('Quà 3 is locked until Quà 1 and Quà 2 are collected, and requires rooftop height', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 22), null);
  assert.equal(getPrizeHints(0, 0, prizes)[2].locked, true);

  assert.equal(checkPrizePickup(104, 0, prizes, PLAYER_RULES.prizePickupRadius, 0)?.reward.id, 'hat-sang');
  assert.equal(checkPrizePickup(28, 28, prizes, PLAYER_RULES.prizePickupRadius, 0)?.reward.id, 'den-meo');
  assert.equal(getPrizeHints(0, 0, prizes)[2].locked, false);

  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 0), null);
  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 22)?.reward.id, 'video-1000');
});

test('player can climb Khách Sạn Meo ramps and stand on the rooftop', () => {
  const p = stepPlayer({ x: 22, y: 3.0, z: -34, vy: 0, yaw: 0 }, { forward: 0, right: 0, cameraYaw: 0 }, 0.05);
  assert.ok(p.y > 3.0 && p.y < 3.6, `expected mid-ramp elevation, got y=${p.y}`);
  const roof = stepPlayer({ x: 28, y: 22, z: -41, vy: 0, yaw: 0 }, { forward: 0, right: 0, cameraYaw: 0 }, 0.05);
  assert.equal(roof.y, 22);
});

test('Day / Sunset / Night palette transitions cleanly across phase', () => {
  assert.equal(getTimeOfDayPalette(0.15).mode, 'day');
  assert.equal(getTimeOfDayPalette(0.15).nightFactor, 0);
  assert.equal(getTimeOfDayPalette(0.55).mode, 'sunset');
  assert.equal(getTimeOfDayPalette(0.85).mode, 'night');
  assert.equal(getTimeOfDayPalette(0.85).nightFactor, 1);
});

test('room code helpers generate and normalize clean 4-char codes', () => {
  const code = generateRoomCode(() => 0.25);
  assert.equal(code.length, 4);
  assert.equal(normalizeRoomCode(' meo-4! '), 'MEO4');
});

test('enterable shops allow walking straight through south doorway into interior', () => {
  const boba = BUILDINGS.find((b) => b.id === 'vice-boba');
  assert.equal(boba.enterable, true);
  // Walking right through the center of the south doorway (x=15, z=-12) succeeds with no hit
  const door = resolveBuildingCollisions(boba.x, boba.z + boba.d / 2, 0.72, [boba]);
  assert.equal(door.hit, false);
  // Standing inside the shop is detected by findInteriorBuilding and findNearestShop
  const inside = findInteriorBuilding(boba.x, boba.z, 0);
  assert.equal(inside?.id, 'vice-boba');
  const shop = findNearestShop(boba.x, boba.z - 2, 0, SHOPS);
  assert.equal(shop?.id, 'vice-boba');
});

test('crayon cash wallet spends safely and earns rewards', () => {
  assert.deepEqual(spendCash(500, 120), { ok: true, balance: 380 });
  assert.deepEqual(spendCash(40, 100), { ok: false, balance: 40 });
  assert.equal(earnCash(380, 50), 430);
});

test('airplane rolls on runway and lifts off, and findNearestCar skips remote-driven cars', () => {
  let plane = { kind: 'plane', x: -64, y: 0, z: -132, yaw: Math.PI / 2, speed: 20, maxSpeed: 46, accel: 24, turnSpeed: 1.75 };
  for (let i = 0; i < 10; i++) {
    plane = stepVehicle(plane, { throttle: 1, steer: 0, climb: 1 }, 0.05, []);
  }
  assert.ok(plane.y > 5, `airplane should climb once moving fast (y=${plane.y})`);
  assert.ok(plane.x > -55, 'airplane should fly east down the runway');

  const cars = [{ id: 'pink-sports', x: 7, z: 8, remoteDriverId: 'friend-1' }];
  assert.equal(findNearestCar(7, 8, cars), null);
});
