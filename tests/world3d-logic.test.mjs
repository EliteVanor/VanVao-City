import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD, BUILDINGS, PRIZE_SPOTS, VEHICLE_SPECS, PLAYER_RULES,
  clampToWorld, resolveBuildingCollisions, stepPlayer, stepVehicle,
  findNearestCar, createWorldPrizes, checkPrizePickup, getPrizeHints,
  compassArrow, stepWanted, addWantedStar,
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

test('world clamping keeps players on land except along the wooden beach pier', () => {
  const oceanClamp = clampToWorld(120, 30, 0.75);
  assert.equal(oceanClamp.x, WORLD.maxX - 0.75);

  const pierWalk = clampToWorld(100, 0, 0.75);
  assert.equal(pierWalk.x, 100);
  assert.equal(pierWalk.z, 0);

  const pierEnd = clampToWorld(150, 0, 0.75);
  assert.equal(pierEnd.x, WORLD.pier.maxX - 0.75);
});

test('building collision pushes player cleanly out of AABB', () => {
  const b = { x: 20, z: 20, w: 10, d: 10 };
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

  // Let gravity bring player back down
  for (let i = 0; i < 40; i++) {
    p = stepPlayer(p, { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 }, 0.05, []);
  }
  assert.equal(p.y, 0);
  assert.equal(p.vy, 0);
});

test('stepVehicle accelerates, steers, brakes, and bounces off buildings', () => {
  let car = { x: 0, z: 0, yaw: 0, speed: 0, maxSpeed: 30, accel: 25, turnSpeed: 2.5 };
  for (let i = 0; i < 10; i++) {
    car = stepVehicle(car, { throttle: 1, steer: 1, handbrake: false, boost: false }, 0.05, []);
  }
  assert.ok(car.speed > 5, 'car should accelerate');
  assert.ok(car.yaw > 0, 'left steer increases yaw');
  assert.ok(car.z > 0, 'car moves along facing direction');

  const speedBefore = car.speed;
  car = stepVehicle(car, { throttle: 0, steer: 0, handbrake: true, boost: false }, 0.05, []);
  assert.ok(car.speed < speedBefore, 'handbrake slows car down');

  // Wall bounce
  const wall = [{ x: 0, z: 5, w: 10, d: 4 }];
  const bumped = stepVehicle({ x: 0, z: 2.2, yaw: 0, speed: 20, maxSpeed: 30, accel: 20, turnSpeed: 2 }, { throttle: 1, steer: 0 }, 0.05, wall);
  assert.equal(bumped.hitWall, true);
  assert.ok(bumped.speed <= 0, 'hitting wall bounces speed back');
});

test('findNearestCar picks closest car inside radius', () => {
  const near = findNearestCar(6, 8, VEHICLE_SPECS, PLAYER_RULES.enterCarRadius);
  assert.equal(near?.id, 'pink-sports');
  const none = findNearestCar(-90, -90, VEHICLE_SPECS, PLAYER_RULES.enterCarRadius);
  assert.equal(none, null);
});

test('createWorldPrizes binds all 3 default rewards and checkPrizePickup collects once', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  assert.equal(prizes.length, 3);
  assert.equal(prizes[0].reward.id, 'hat-sang');
  assert.equal(prizes[1].reward.id, 'den-meo');
  assert.equal(prizes[2].reward.id, 'video-1000');

  assert.equal(checkPrizePickup(0, 0, prizes), null);
  const got = checkPrizePickup(100, 0, prizes);
  assert.equal(got?.reward.id, 'hat-sang');
  assert.equal(prizes[0].collected, true);
  // Cannot collect the same prize twice
  assert.equal(checkPrizePickup(100, 0, prizes), null);
});

test('getPrizeHints computes distance and compass arrows', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  const hints = getPrizeHints(0, 0, prizes);
  assert.equal(hints.length, 3);
  assert.equal(hints[0].dist, 100);
  assert.equal(hints[0].arrow, '➡️'); // Beach pier is due East (+X)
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
  // Cannot collect Quà 3 first even on the rooftop
  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 22), null);
  assert.equal(getPrizeHints(0, 0, prizes)[2].locked, true);

  // Collect Quà 1 & Quà 2
  assert.equal(checkPrizePickup(100, 0, prizes, PLAYER_RULES.prizePickupRadius, 0)?.reward.id, 'hat-sang');
  assert.equal(checkPrizePickup(28, 28, prizes, PLAYER_RULES.prizePickupRadius, 0)?.reward.id, 'den-meo');
  assert.equal(getPrizeHints(0, 0, prizes)[2].locked, false);

  // Cannot collect Quà 3 from ground level (y=0) — must climb up to the hotel rooftop (y=22)
  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 0), null);
  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 22)?.reward.id, 'video-1000');
});

test('player can climb Khách Sạn Meo ramps and stand on the rooftop', () => {
  // Walk onto Ramp 1 at x=22, z=-34 -> mid-ramp height ~3.25m
  const p = stepPlayer({ x: 22, y: 3.0, z: -34, vy: 0, yaw: 0 }, { forward: 0, right: 0, cameraYaw: 0 }, 0.05);
  assert.ok(p.y > 3.0 && p.y < 3.6, `expected mid-ramp elevation, got y=${p.y}`);
  // Standing on the hotel rooftop (y=22) is supported
  const roof = stepPlayer({ x: 28, y: 22, z: -41, vy: 0, yaw: 0 }, { forward: 0, right: 0, cameraYaw: 0 }, 0.05);
  assert.equal(roof.y, 22);
});
