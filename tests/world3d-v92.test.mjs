// V_92: less garbage a frame, and the shadow pass keeps its shaders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { compactMaterialGroups } from '../js/world3d-batch.js?v=124';
import { carAhead, crossingAhead, trafficLane } from '../js/world3d-city-logic.js?v=124';
import { getSeatWorldPos, getVehicleSeats, moveVehicle, resolveBuildingCollisions, stepVehicle } from '../js/world3d-logic.js?v=124';
import { resolveVietnamCollisions, VIETNAM_COLLIDERS, VIETNAM_WALL_COLLIDERS } from '../js/world3d-vietnam-logic.js?v=124';
import { LIVELY_M, lively } from '../js/world3d-streetlife-logic.js?v=124';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

test('a car brakes for the first vehicle in its lane, and only for that', () => {
  const me = { x: 0, z: 0, kind: 'car' };
  const at = (x, z, kind = 'car') => carAhead(me, [me, { x, z, kind }], 0, 1); // heading +z
  assert.ok(at(0, 6), 'right in front');
  assert.ok(at(1.6, 9), 'still in the lane');
  assert.equal(at(1.8, 6), null, 'a scooter on the edge');
  assert.equal(at(0, 2), null, 'level with me');
  assert.equal(at(0, -6), null, 'behind');
  assert.equal(at(0, 9.6), null, 'too far');
  assert.equal(at(1.5, 9.49), null, 'too far across the corner');
  for (const kind of ['heli', 'plane', 'boat']) assert.equal(at(0, 6, kind), null, kind);
  const first = { x: 0, z: 8, kind: 'car' };
  assert.equal(carAhead(me, [me, first, { x: 0, z: 5, kind: 'bike' }], 0, 1), first, 'the first of the list, as before');
});

test('a red light counts from 24 m to 14.5 m before the crossing, in this road only', () => {
  const at = (x, z) => crossingAhead({ x: 0, z: 0 }, [[x, z]], 0, 1);
  assert.equal(at(0, 20), true);
  assert.equal(at(6.9, 20), true);
  assert.equal(at(7, 20), false);
  assert.equal(at(0, 24), false);
  assert.equal(at(0, 14.5), false);
  assert.equal(at(0, -20), false);
});

test('moveVehicle gives what stepVehicle changes, and never the whole car', () => {
  const rand = seeded(5);
  for (let i = 0; i < 400; i++) {
    const car = { id: 'q', kind: ['car', 'bike', 'heli', 'plane', 'boat'][i % 5], x: rand() * 600 - 300, y: 0, z: rand() * 700 - 200, yaw: rand() * 6, speed: rand() * 40 - 8, maxSpeed: 28, nitro: 50, mesh: {} };
    const input = { throttle: rand() * 2 - 1, steer: rand() * 2 - 1, hardWalls: i % 2 === 0, drift: i % 7 === 0 };
    const part = moveVehicle(car, input, 1 / 60);
    assert.ok(!('mesh' in part) && !('id' in part));
    assert.deepEqual({ ...car, ...part }, stepVehicle(car, input, 1 / 60));
  }
});

test('a seat reads the same place as the list of seats', () => {
  const cars = [{ kind: 'car' }, { kind: 'bike' }, { kind: 'heli' }, { kind: 'plane' }, { kind: 'car', convertible: true }, { kind: 'car', seats: [{ x: 1, y: 2, z: 3 }, { x: -1, y: 0.2, z: 1 }, { x: 0, y: 1, z: -2 }] }, {}];
  for (const c of cars) {
    const seats = getVehicleSeats(c);
    for (const q of [0, 1, 2, 9, -1, null]) {
      const want = seats[Math.max(0, Math.min(seats.length - 1, q || 0))];
      assert.deepEqual(getSeatWorldPos({ ...c, x: 10, y: 1, z: 20, yaw: 0 }, q), { x: 10 + want.x, y: 1 + want.y, z: 20 + want.z, yaw: 0 });
    }
  }
  assert.deepEqual(getSeatWorldPos(null), { x: 0.45, y: 0.4, z: 0.15, yaw: 0 });
});

test('walls: the box round the landmarks leaves none of them out, and a miss gives the point back', () => {
  for (const b of [...VIETNAM_COLLIDERS, ...VIETNAM_WALL_COLLIDERS]) {
    for (const [x, z] of [[b.minX - 0.5, (b.minZ + b.maxZ) / 2], [b.maxX + 0.5, (b.minZ + b.maxZ) / 2], [(b.minX + b.maxX) / 2, b.minZ - 0.5], [(b.minX + b.maxX) / 2, b.maxZ + 0.5]]) {
      assert.equal(resolveVietnamCollisions(x, z, 0.72).hit, true, `${x} ${z}`);
    }
  }
  assert.deepEqual(resolveVietnamCollisions(0, 14, 0.72), { x: 0, z: 14, hit: false });
  assert.deepEqual(resolveBuildingCollisions(0, 14, 0.72), { x: 0, z: 14, hit: false });
});

test('lanes: one list per loop and side, none for a loop that does not exist', () => {
  assert.equal(trafficLane('beachLoop', 'car'), trafficLane('beachLoop', 'limo'));
  assert.notEqual(trafficLane('beachLoop', 'car'), trafficLane('beachLoop', 'bike'));
  assert.equal(trafficLane('nowhere'), null);
});

test('birds and steam rest when nobody is near', () => {
  assert.equal(lively(0, 0, LIVELY_M - 1, 0), true);
  assert.equal(lively(0, 0, LIVELY_M + 1, 0), false);
});

test('shadows: each kind of mesh keeps one depth material, so three never swaps its shader', () => {
  const geo = new THREE.BoxGeometry();
  const mat = new THREE.MeshToonMaterial();
  const plain = new THREE.Mesh(geo, mat);
  const many = new THREE.InstancedMesh(geo, mat, 2);
  const colored = new THREE.InstancedMesh(geo, mat, 2);
  colored.setColorAt(0, new THREE.Color('red'));
  const batch = new THREE.BatchedMesh(2, 100, 100, mat);
  const all = [plain, many, colored, batch].map((o) => o.customDepthMaterial);
  assert.equal(new Set(all).size, 4);
  assert.equal(new THREE.Mesh(geo, mat).customDepthMaterial, all[0]);
  all[0].map = new THREE.Texture();
  assert.equal(all[0].map, null, 'a shadow never reads the picture');
  assert.equal(new THREE.Mesh(geo, new THREE.MeshToonMaterial({ alphaTest: 0.5 })).customDepthMaterial, undefined, 'cut-out leaves stay with three');
  assert.equal(new THREE.Mesh(geo, [mat, mat]).customDepthMaterial, all[0]);
  const own = new THREE.MeshDepthMaterial();
  plain.customDepthMaterial = own;
  assert.equal(plain.customDepthMaterial, own);
  assert.equal(new THREE.Mesh(geo, mat).customDepthMaterial, all[0], 'and only for that mesh');
});

test('the traffic loop asks for the short step', () => {
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  const loop = src.slice(src.indexOf('  _stepTraffic(dt, ewLight, nsLight) {'), src.indexOf('\n  }\n', src.indexOf('  _stepTraffic(dt, ewLight, nsLight) {')));
  assert.ok(loop.includes('moveVehicle(car, COAST, dt)') && !loop.includes('stepVehicle('));
});

test('what the city batch draws keeps its shape when the leftovers are compacted', () => {
  const make = () => { const m = new THREE.MeshToonMaterial(); return new THREE.Mesh(new THREE.BoxGeometry(), [m, m, m, m, m, m]); };
  const free = make(); const batched = make(); batched.inBatch = true;
  const root = new THREE.Group().add(free, batched);
  const before = batched.geometry;
  assert.ok(compactMaterialGroups(root) > 0);
  assert.equal(free.geometry.groups.length, 1);
  assert.equal(batched.geometry, before);
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.match(src, /compactMaterialGroups\(this\.scene\);[^\n]*\n    yield\* this\._batchCity\(\);/, 'and everything is compacted before the batch copies it');
});

test('the burnt car has its paint warmed at start', () => {
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  const from = src.indexOf('const WARM_STAND_INS = [');
  const list = src.slice(from, src.indexOf('\n];', from));
  assert.ok(list.includes('CHAR_MAT'));
});
