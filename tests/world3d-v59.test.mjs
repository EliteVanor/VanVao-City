import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  WANTED_MAX, POLICE_RESPONSE, HELI_CHASE, theftStars, stationCarsFor, shootersFor, heliWanted,
  policeMayFire, pickStationCars, stepHeliChase,
} from '../js/world3d-police-logic.js?v=104';
import { shotLineTarget, norm3 } from '../js/world3d-aim-logic.js?v=104';
import { AIM_GLOW, glowLevel } from '../js/world3d-combat-logic.js?v=104';
import { policeCarCanFire, POLICE_FIRE } from '../js/world3d-wreck-logic.js?v=104';
import { addWantedStar, VEHICLE_SPECS, getGroundHeight, PLATFORMS } from '../js/world3d-logic.js?v=104';

const combat = readFileSync(new URL('../js/world3d-combat.js', import.meta.url), 'utf8');
const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');

test('V_59 the shot hits (and glows) the first body on the line, not the one behind it', () => {
  const o = { x: 0, y: 1.3, z: 0 };
  const back = { x: 0, y: 0, z: 20, r: 0.4, h: 2.2, name: 'back' };
  const front = { x: 0.1, y: 0, z: 9, r: 0.4, h: 2.2, name: 'front' };
  const d = norm3({ x: 0, y: 0, z: 1 });
  assert.equal(shotLineTarget(o, d, [back, front], 50), front);
  assert.equal(shotLineTarget(o, d, [back], 50), back);
  assert.equal(shotLineTarget(o, d, [back], 10), null, 'out of reach (a wall at 10 m): no target');
  assert.equal(shotLineTarget(o, d, [{ ...front, dead: true }, back], 50), back, 'a body already down does not block');
  // the aim picks through it: glow and damage come from the same target
  assert.match(combat, /_firstOnShotLine\(wpn, o, t, targets\)/);
  assert.match(combat, /A\.shotLineTarget\(/);
});

test('V_59 the aim glow is about half as bright', () => {
  assert.ok(AIM_GLOW.base <= 0.25 && AIM_GLOW.hit <= 0.6 && AIM_GLOW.tint <= 0.25, JSON.stringify(AIM_GLOW));
  assert.ok(glowLevel(0.1) > glowLevel(0), 'a hit still flashes brighter');
  assert.match(combat, /g\.color\.lerp\(GLOW_RED, C\.AIM_GLOW\.tint\)/);
});

test('V_59 theft stars: a driven land car 1, a police vehicle 2, parked cars, boats and aircraft 0', () => {
  assert.equal(theftStars({ kind: 'car', npcDriver: {} }), 1);
  assert.equal(theftStars({ kind: 'bike', npcDriver: {} }), 1);
  assert.equal(theftStars({ kind: 'car' }), 0, 'parked street car');
  assert.equal(theftStars({ kind: 'boat', npcDriver: {} }), 0);
  assert.equal(theftStars({ kind: 'heli' }), 0);
  assert.equal(theftStars({ kind: 'car', police: true }), 2, 'parked police car still counts');
  assert.equal(theftStars({ kind: 'heli', police: true, policeHeli: true }), 2);
  assert.equal(theftStars(null), 0);
  assert.match(world, /theftStars\((?:near|stolen)\)/); // V_60 caps it (theftStarsToAdd)
});

test('V_59 stars go to 5 and the police grow with them', () => {
  assert.equal(WANTED_MAX, 5);
  let w = { stars: 0, timer: 0 };
  for (let i = 0; i < 8; i++) w = addWantedStar(w);
  assert.equal(w.stars, 5);
  assert.match(world, /addWantedStar\(this\.wanted, WANTED_MAX\)/);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(stationCarsFor), [0, 0, 0, 2, 4, 4]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(heliWanted), [false, false, false, false, true, true]);
  for (let s = 1; s < 5; s++) assert.ok(shootersFor(s + 1) >= shootersFor(s));
  assert.ok(HELI_CHASE.fireRate[5] > HELI_CHASE.fireRate[4] && HELI_CHASE.fireRate[3] === 0);
  assert.equal(stationCarsFor(9), 4, 'clamped');
});

test('V_59 police fire at a wanted car from 1 star, at a player on foot from 3', () => {
  assert.equal(policeMayFire({ stars: 1, inCar: true }), true);
  assert.equal(policeMayFire({ stars: 1, inCar: false }), false);
  assert.equal(policeMayFire({ stars: 3, inCar: false }), true);
  assert.equal(policeCarCanFire({ stars: 1, dist: 10, inCar: true }), true);
  assert.equal(policeCarCanFire({ stars: 2, dist: 10 }), false);
  assert.equal(policeCarCanFire({ stars: POLICE_FIRE.stars, dist: 10 }), true);
  assert.equal(policeCarCanFire({ stars: 5, dist: 10, inCar: true, inRoom: true }), false);
  assert.equal(policeCarCanFire({ stars: 0, dist: 10, inCar: true }), false);
  assert.ok(POLICE_RESPONSE.officerCarRange > 10);
});

test('V_59 station cars: the nearest free ones, never one already sent, wrecked or taken', () => {
  const car = (id, x, extra = {}) => ({ id, police: true, station: 's', parked: true, x, z: 0, wk: { state: 'ok' }, seatsState: [null, null], ...extra });
  const cars = [car('a', 100), car('b', 10), car('c', 50), car('d', 5, { wk: { state: 'wreck' } }), car('e', 6, { seatsState: ['local', null] }), { id: 'patrol', police: true, x: 1, z: 0 }];
  assert.deepEqual(pickStationCars(cars, { x: 0, z: 0 }, 2).map((c) => c.id), ['b', 'c']);
  cars[1].dispatched = true;
  assert.deepEqual(pickStationCars(cars, { x: 0, z: 0 }, 2).map((c) => c.id), ['c'], 'one already out counts');
  assert.deepEqual(pickStationCars(cars, null, 4), []);
  assert.deepEqual(pickStationCars(cars, { x: 0, z: 0 }, 0), []);
  const stationPolice = VEHICLE_SPECS.filter((v) => v.police && v.station);
  assert.ok(stationPolice.length >= 4, `enough station cars for 4 stars (${stationPolice.length})`);
});

test('V_59 the police helicopter: parked on the HQ helipad, circles the target high up, flies home and lands', () => {
  const spec = VEHICLE_SPECS.find((v) => v.id === 'police-heli');
  assert.ok(spec && spec.kind === 'heli' && spec.police && spec.policeHeli && spec.parked);
  assert.ok(Math.abs(spec.y - getGroundHeight(spec.x, spec.y + 5, spec.z, PLATFORMS)) < 0.05, 'stands on the roof');
  const home = { x: spec.x, y: spec.y, z: spec.z, yaw: 0 };
  let h = { x: home.x, y: home.y, z: home.z, yaw: 0, ang: 0 };
  const target = { x: 0, z: 0, ground: 0 };
  for (let i = 0; i < 60 * 30; i++) h = stepHeliChase(h, target, home, 1 / 60);
  assert.ok(Math.abs(h.y - HELI_CHASE.height) < 0.5, `hovers at its height (${h.y})`);
  const r = Math.hypot(h.x, h.z);
  assert.ok(Math.abs(r - HELI_CHASE.orbitR) < 3, `circles the target (${r})`);
  const a0 = h.ang;
  h = stepHeliChase(h, target, home, 1);
  assert.ok(h.ang > a0, 'keeps circling');
  let landed = false;
  for (let i = 0; i < 60 * 60 && !landed; i++) { h = stepHeliChase(h, null, home, 1 / 60); landed = h.landed; }
  assert.ok(landed && Math.abs(h.x - home.x) < 0.5 && Math.abs(h.y - home.y) < 0.06, `lands home (${JSON.stringify(h)})`);
  const still = stepHeliChase({ ...h, ang: 1 }, target, home, -1);
  assert.equal(still.x, h.x, 'a negative dt moves nothing');
});

test('V_59 a police car that ends a chase drives back onto its lane (not straight to an old waypoint)', () => {
  // V_61: the nearest lane of any loop (not only its old one), reached along the roads.
  assert.match(world, /if \(!chasing && car\.chaseId\) \{[\s\S]{0,300}nearestLaneEntry\(trafficLanes\(car\.kind\), car\.x, car\.z\)[\s\S]{0,400}car\.homeRoute = /);
});
