// V_64: Vietnamese map expansion (maxZ 310 -> 560, 4 districts, 10 iconic landmarks, 20 buildings).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD, DISTRICTS, BUILDINGS, PLATFORMS, VEHICLE_SPECS,
  getDistrictAt, getGroundHeight, isWaterPoint, clampToWorld, resolveBuildingCollisions,
  hasForbiddenNpcPrefix, getBuildingInteraction,
} from '../js/world3d-logic.js?v=137';
import {
  VIETNAM_WORLD_BOXES, VIETNAM_DISTRICTS, VIETNAM_LANDMARKS, VIETNAM_COLLIDERS,
  VIETNAM_PLATFORMS, VIETNAM_BUILDING_SPECS, VIETNAM_KARSTS, VIETNAM_JUNK_BOATS,
  isInVietnamLandmark,
} from '../js/world3d-vietnam-logic.js?v=137';
import { roadSegments, trafficLane, TRAFFIC_LOOP_CENTERS } from '../js/world3d-city-logic.js?v=137';
import { buildRoadGraph, planRoute } from '../js/world3d-gps-logic.js?v=137';
import { cleanCarRow } from '../js/world3d-carsync-logic.js?v=137';
import { cleanNpcRow } from '../js/world3d-npcsync-logic.js?v=137';
import { cleanEvent, cleanBall } from '../js/world3d-worldsync-logic.js?v=137';

test('V_64: world expands southward to 705m x 1120m with 8 Vietnamese districts', () => {
  assert.equal(WORLD.oceanMaxX - WORLD.minX, 705);
  assert.equal(WORLD.maxZ - WORLD.minZ, 1120);
  assert.equal(WORLD.maxZ, 810);
  assert.equal(VIETNAM_DISTRICTS.length, 8);
  assert.equal(DISTRICTS.length, 20);
  for (const d of VIETNAM_DISTRICTS) {
    assert.equal(getDistrictAt((d.minX + d.maxX) / 2, (d.minZ + d.maxZ) / 2).id, d.id);
  }
});

test('V_64: all 18 Vietnamese landmarks are in bounds and clear of every building and road', () => {
  assert.equal(VIETNAM_LANDMARKS.length, 18);
  const segs = roadSegments(WORLD);
  for (const lm of VIETNAM_LANDMARKS) {
    assert.ok(lm.minX >= WORLD.minX && lm.maxX <= WORLD.oceanMaxX, `${lm.id} x in bounds`);
    assert.ok(lm.minZ >= WORLD.minZ && lm.maxZ <= WORLD.maxZ, `${lm.id} z in bounds`);
    for (const b of BUILDINGS) {
      const ox = b.x + b.w / 2 > lm.minX && b.x - b.w / 2 < lm.maxX;
      const oz = b.z + b.d / 2 > lm.minZ && b.z - b.d / 2 < lm.maxZ;
      assert.equal(ox && oz, false, `building ${b.id} overlaps landmark ${lm.id}`);
    }
    for (const seg of segs) {
      if (seg.axis === 'x') {
        const hit = lm.maxX > seg.at - 8 && lm.minX < seg.at + 8 && lm.maxZ > seg.min && lm.minZ < seg.max;
        assert.equal(hit, false, `landmark ${lm.id} overlaps road x=${seg.at}`);
      } else {
        const hit = lm.maxZ > seg.at - 8 && lm.minZ < seg.at + 8 && lm.maxX > seg.min && lm.minX < seg.max;
        assert.equal(hit, false, `landmark ${lm.id} overlaps road z=${seg.at}`);
      }
    }
  }
});

test('V_64: water, bridges, islands, and docks behave correctly', () => {
  // Hồ Hoàn Kiếm open water vs Cầu Thê Húc / Đảo Ngọc Sơn / Đảo Tháp Rùa
  assert.equal(isWaterPoint(-260, 398), true, 'west lake is water');
  assert.equal(isWaterPoint(-162, 392), false, 'Cầu Thê Húc is walkable');
  assert.equal(isWaterPoint(-190, 392), false, 'Đảo Ngọc Sơn is land');
  assert.equal(isWaterPoint(-232, 398), false, 'Đảo Tháp Rùa is land');
  // Cầu Vàng, Đảo Hạ Long, Cầu Tàu Hạ Long, Vịnh Hạ Long open water
  assert.equal(isWaterPoint(230, 400), false, 'Cầu Vàng is walkable');
  assert.equal(isWaterPoint(300, 400), false, 'Đảo Hạ Long is land');
  assert.equal(isWaterPoint(302, 452), false, 'Cầu Tàu Hạ Long is land');
  assert.equal(isWaterPoint(302, 480), true, 'Vịnh Hạ Long bay is open water');
  // Ha Long karsts & junk boats sit strictly in open water
  for (const k of VIETNAM_KARSTS) assert.equal(isWaterPoint(k.x, k.z), true, `karst ${k.id} in water`);
  for (const jb of VIETNAM_JUNK_BOATS) assert.equal(isWaterPoint(jb.x, jb.z), true, `junk boat ${jb.id} in water`);
  // Clamping keeps walkers on bridges/islands
  assert.equal(clampToWorld(230, 400, 0.7).x, 230);
  assert.equal(clampToWorld(300, 400, 0.7).x, 300);
});

test('V_64: walkable bridges, terraces, Landmark 81 sky-deck, and Bitexco helipad return exact elevations', () => {
  assert.equal(getGroundHeight(-163, 2, 392, PLATFORMS), 1.5, 'Cầu Thê Húc center');
  assert.ok(getGroundHeight(-272, 4, 504, PLATFORMS) >= 3.7, 'Chùa Một Cột deck');
  assert.equal(getGroundHeight(-56, 6, 392, PLATFORMS), 5.6, 'Ngọ Môn terrace');
  assert.equal(getGroundHeight(-56, 2, 504, PLATFORMS), 1.8, 'Chùa Cầu center');
  assert.equal(getGroundHeight(56, 67, 508, PLATFORMS), 66.2, 'Landmark 81 sky-deck');
  assert.equal(getGroundHeight(128, 37, 504, PLATFORMS), 36.2, 'Bitexco helipad');
  assert.equal(getGroundHeight(230, 7, 400, PLATFORMS), 6.2, 'Cầu Vàng span');
  // Midpoint of west Golden Bridge ramp rises smoothly
  const rampMid = getGroundHeight(205, 5, 400, PLATFORMS);
  assert.ok(rampMid > 2.5 && rampMid < 3.7, `Golden Bridge ramp midpoint (${rampMid})`);
});

test('V_64: landmark colliders block solid bodies while leaving Ngọ Môn royal archway open', () => {
  assert.equal(resolveBuildingCollisions(56, 508, 0.7, BUILDINGS, 0).hit, true, 'Landmark 81 blocks on ground');
  assert.equal(resolveBuildingCollisions(56, 508, 0.7, BUILDINGS, 66.2).hit, false, 'Landmark 81 sky-deck is clear');
  assert.equal(resolveBuildingCollisions(56, 392, 0.7, BUILDINGS, 0).hit, true, 'Chợ Bến Thành blocks on ground');
  assert.equal(resolveBuildingCollisions(140, 392, 0.7, BUILDINGS, 0).hit, true, 'Nhà Thờ Đức Bà blocks on ground');
  assert.equal(resolveBuildingCollisions(140, 504, 0.7, BUILDINGS, 0).hit, true, 'Bitexco blocks on ground');
  assert.equal(resolveBuildingCollisions(-56, 392, 0.7, BUILDINGS, 0).hit, false, 'Ngọ Môn central arch is walk-through');
  assert.equal(resolveBuildingCollisions(-69, 392, 0.7, BUILDINGS, 0).hit, true, 'Ngọ Môn west wing is solid');
  assert.equal(resolveBuildingCollisions(-43, 392, 0.7, BUILDINGS, 0).hit, true, 'Ngọ Môn east wing is solid');
  assert.equal(VIETNAM_COLLIDERS.length, 18);
});

test('V_64: southern roads, traffic loops, and GPS routes connect cleanly', () => {
  const g = buildRoadGraph(roadSegments(WORLD));
  const r1 = planRoute(0, 0, 56, 392, { graph: g });
  const r2 = planRoute(0, 0, -144, 392, { graph: g });
  assert.equal(r1.onRoad, true, 'route to Chợ Bến Thành uses roads');
  assert.equal(r2.onRoad, true, 'route to Hồ Hoàn Kiếm uses roads');
  for (const name of ['saigonLoop', 'heritageLoop', 'coastalSouthLoop']) {
    assert.ok(TRAFFIC_LOOP_CENTERS[name], `${name} loop exists`);
    assert.ok(trafficLane(name, 'car'), `${name} car lane valid`);
  }
  const bitexcoHeli = VEHICLE_SPECS.find((v) => v.id === 'heli-bitexco');
  const haLongBoat = VEHICLE_SPECS.find((v) => v.id === 'thuyen-ha-long');
  assert.equal(bitexcoHeli?.y, 36.2);
  assert.equal(isWaterPoint(haLongBoat.x, haLongBoat.z), true);
});

test('V_64: all 36 Vietnamese buildings have valid interactions and pure worker names', () => {
  assert.equal(VIETNAM_BUILDING_SPECS.length, 36);
  for (const spec of VIETNAM_BUILDING_SPECS) {
    const id = spec[0];
    const inter = getBuildingInteraction(id);
    assert.ok(inter, `interaction for ${id}`);
    assert.equal(hasForbiddenNpcPrefix(inter.workerName), false, `pure workerName for ${id}: ${inter.workerName}`);
    assert.ok(isInVietnamLandmark(VIETNAM_WORLD_BOXES.hoanKiemLake.minX + 10, 392), 'landmark helper works');
  }
});

test('V_64: co-op sync clamps accept southern Vietnam coordinates up to z=560', () => {
  assert.equal(cleanCarRow(['taxi', 56, 0, 520, 0, 0, 100, 0, 0, 0])?.z, 520);
  assert.equal(cleanNpcRow([1, 56, 520, 0, 0, 100])?.z, 520);
  assert.equal(cleanEvent(['e1', 'food_truck', 56, 520, 0, 30, 0])?.z, 520);
  assert.equal(cleanBall([56, 520, 0, 0, 0, 0])?.z, 520);
});
