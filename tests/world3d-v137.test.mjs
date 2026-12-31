// V_137: Southward Vietnam map expansion (maxZ 560 -> 810, 4 new biome regions VN-05..VN-08,
// 8 landmarks/precincts, 16 buildings, 20 stationed NPCs, 8 Mekong sampans, 4 vehicles, 4 gates, 4 beacons).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD, DISTRICTS, BUILDINGS, PLATFORMS, VEHICLE_SPECS,
  getDistrictAt, getGroundHeight, isWaterPoint, clampToWorld, resolveBuildingCollisions,
  hasForbiddenNpcPrefix, getBuildingInteraction,
} from '../js/world3d-logic.js?v=137';
import {
  VIETNAM_DISTRICTS, VIETNAM_LANDMARKS, VIETNAM_COLLIDERS, VIETNAM_WALL_COLLIDERS,
  VIETNAM_PRECINCTS, VIETNAM_BUILDING_SPECS, VIETNAM_SAMPAN_BOATS, VIETNAM_PRECINCT_NPCS,
  resolveVietnamCollisions,
} from '../js/world3d-vietnam-logic.js?v=137';
import { roadSegments, trafficLane, TRAFFIC_LOOP_CENTERS } from '../js/world3d-city-logic.js?v=137';
import { buildRoadGraph, planRoute, MAP_FRAME, worldToMap } from '../js/world3d-gps-logic.js?v=137';
import { cleanCarRow } from '../js/world3d-carsync-logic.js?v=137';
import { cleanNpcRow } from '../js/world3d-npcsync-logic.js?v=137';
import { SYNC_BOX } from '../js/world3d-mp-logic.js?v=137';
import { getRegionTheme } from '../js/world3d-regions-logic.js?v=137';
import { getRegionMusicTheme } from '../js/bgm-ac.js?v=137';

const NEW_DISTRICTS = ['sa-pa', 'da-lat', 'mekong', 'phu-quoc'];

test('V_137: world expands southward to 705m x 1120m with VN-05..VN-08', () => {
  assert.equal(WORLD.oceanMaxX - WORLD.minX, 705);
  assert.equal(WORLD.maxZ - WORLD.minZ, 1120);
  assert.equal(WORLD.maxZ, 810);
  assert.equal(VIETNAM_DISTRICTS.length, 8);
  assert.equal(DISTRICTS.length, 20);
  for (const id of NEW_DISTRICTS) {
    const d = DISTRICTS.find((x) => x.id === id);
    assert.ok(d, `district ${id} exists`);
    assert.equal(getDistrictAt((d.minX + d.maxX) / 2, (d.minZ + d.maxZ) / 2).id, id);
    assert.equal(getRegionTheme(id).id, id);
    assert.equal(getRegionMusicTheme(id).group, id.replace('-', ''));
  }
  assert.ok(SYNC_BOX.maxZ >= 850, 'SYNC_BOX accepts expanded southern coords');
});

test('V_137: Mekong river, Tra Su canal, Kiss Bridge, Phu Quoc & Bai Sao water/land behave correctly', () => {
  // Chợ Nổi Cái Răng river vs Bến Ninh Kiều & Cầu Đi Bộ Cần Thơ
  assert.equal(isWaterPoint(35, 618), true, 'west Sông Hậu is water');
  assert.equal(isWaterPoint(75, 618), true, 'east Sông Hậu is water');
  assert.equal(isWaterPoint(56, 584), false, 'Bến Ninh Kiều wharf is land');
  assert.equal(isWaterPoint(56, 618), false, 'Cầu Đi Bộ Cần Thơ is walkable');
  // Rừng Tràm Trà Sư canal vs bamboo bridge
  assert.equal(isWaterPoint(30, 734), true, 'Trà Sư canal is water');
  assert.equal(isWaterPoint(56, 712), false, 'Trà Sư bamboo bridge is walkable');
  assert.equal(isWaterPoint(56, 734), false, 'Trà Sư central deck is walkable');
  // All 8 sampans float in open water clear of the pedestrian bridge
  assert.equal(VIETNAM_SAMPAN_BOATS.length, 8);
  for (const sb of VIETNAM_SAMPAN_BOATS) {
    assert.equal(isWaterPoint(sb.x, sb.z), true, `sampan ${sb.id} in water`);
    assert.ok(sb.x < 50 || sb.x > 62, `sampan ${sb.id} clear of bridge`);
  }
  // Phú Quốc Kiss Bridge, Sunset Town, Bãi Sao bridge, Bãi Sao island & dock
  assert.equal(isWaterPoint(231, 626), false, 'Kiss Bridge is walkable');
  assert.equal(isWaterPoint(231, 600), true, 'open sea north of Kiss Bridge');
  assert.equal(isWaterPoint(310, 626), false, 'Đảo Ngọc Phú Quốc is land');
  assert.equal(isWaterPoint(307, 683), false, 'Bãi Sao bridge is walkable');
  assert.equal(isWaterPoint(310, 730), false, 'Bãi Sao island is land');
  assert.equal(isWaterPoint(306, 780), false, 'Phú Quốc dock is land');
  assert.equal(isWaterPoint(306, 794), true, 'Phú Quốc yacht parked in open sea');
  assert.equal(clampToWorld(231, 626, 0.7).x, 231);
  assert.equal(clampToWorld(310, 730, 0.7).x, 310);
});

test('V_137: walkable terraces, Fansipan summit, Mekong bridges, and Kiss Bridge return exact heights', () => {
  assert.equal(getGroundHeight(-212, 1, 616, PLATFORMS), 0.6, 'Mù Cang Chải tier 1');
  assert.equal(getGroundHeight(-239, 2, 616, PLATFORMS), 1.4, 'Mù Cang Chải tier 2');
  assert.equal(getGroundHeight(-269, 3, 616, PLATFORMS), 2.2, 'Mù Cang Chải tier 3');
  assert.equal(getGroundHeight(-213, 7, 748, PLATFORMS), 6.5, 'Fansipan mid terrace');
  assert.equal(getGroundHeight(-252, 15, 748, PLATFORMS), 14.0, 'Fansipan 3.143m summit');
  const midStair = getGroundHeight(-195, 5, 748, PLATFORMS);
  assert.ok(midStair > 2.5 && midStair < 4.0, `Fansipan lower stair midpoint (${midStair})`);
  assert.equal(getGroundHeight(56, 3, 618, PLATFORMS), 2.4, 'Cầu Đi Bộ Cần Thơ center');
  assert.equal(getGroundHeight(56, 1, 734, PLATFORMS), 0.65, 'Trà Sư bamboo deck');
  assert.equal(getGroundHeight(231, 6, 626, PLATFORMS), 5.2, 'Kiss Bridge center span');
  assert.equal(getGroundHeight(307, 3, 683, PLATFORMS), 2.4, 'Bãi Sao bridge span');
});

test('V_137: colliders block solids while leaving Fansipan climb corridor & precinct gates open', () => {
  assert.equal(resolveVietnamCollisions(-252, 748, 0.7, 14.0).hit, false, 'Fansipan summit is clear');
  assert.equal(resolveVietnamCollisions(-240, 720, 0.7, 0).hit, true, 'Fansipan north slope solid');
  assert.equal(resolveVietnamCollisions(-76, 616, 0.7, 0).hit, true, 'Artichoke dome solid');
  assert.equal(resolveVietnamCollisions(-36, 616, 0.7, 0).hit, true, 'Sunflower pavilion solid');
  assert.equal(resolveVietnamCollisions(-56, 721, 0.7, 0).hit, true, 'Ga Đà Lạt building solid');
  assert.equal(resolveVietnamCollisions(-56, 748, 0.7, 0).hit, true, 'Đà Lạt Express train solid');
  assert.equal(resolveVietnamCollisions(324, 604, 0.7, 0).hit, true, 'Phú Quốc Clock Tower solid');
  assert.equal(resolveVietnamCollisions(326, 748, 0.7, 0).hit, true, 'Dinh Cậu shrine solid');
  assert.equal(VIETNAM_COLLIDERS.length, 18);
  assert.ok(VIETNAM_WALL_COLLIDERS.length >= 60);
  for (const p of VIETNAM_PRECINCTS.slice(10)) {
    assert.equal(resolveBuildingCollisions(p.gate.x, p.gate.z, 0.7, BUILDINGS, 0).hit, false, `open gate ${p.id}`);
  }
});

test('V_137: southern roads, traffic loops, GPS routes, MAP_FRAME, and co-op sync connect cleanly', () => {
  const g = buildRoadGraph(roadSegments(WORLD));
  assert.equal(planRoute(0, 0, -144, 602, { graph: g }).onRoad, true, 'route to Sa Pa');
  assert.equal(planRoute(0, 0, -56, 672, { graph: g }).onRoad, true, 'route to Đà Lạt');
  assert.equal(planRoute(0, 0, 56, 672, { graph: g }).onRoad, true, 'route to Mekong');
  for (const loop of ['highlandSouthLoop', 'mekongLoop']) {
    assert.ok(TRAFFIC_LOOP_CENTERS[loop], `${loop} exists`);
    assert.ok(trafficLane(loop, 'car'), `${loop} lane valid`);
  }
  const yacht = VEHICLE_SPECS.find((v) => v.id === 'du-thuyen-phu-quoc');
  assert.ok(yacht && isWaterPoint(yacht.x, yacht.z));
  // MAP_FRAME contains all 4 world corners inside [0, 1000]
  const tl = worldToMap(WORLD.minX, WORLD.minZ, 1000);
  const br = worldToMap(WORLD.oceanMaxX, WORLD.maxZ, 1000);
  assert.ok(tl.x >= 0 && tl.y >= 0 && br.x <= 1000 && br.y <= 1000, `MAP_FRAME fits (${JSON.stringify({ tl, br, MAP_FRAME })})`);
  assert.equal(cleanCarRow(['taxi', 56, 0, 780, 0, 0, 100, 0, 0, 0])?.z, 780);
  assert.equal(cleanNpcRow([1, 56, 780, 0, 0, 100])?.z, 780);
});

test('V_137: 16 new buildings & 20 new NPCs have pure names, valid themes, and clear positions', () => {
  assert.equal(VIETNAM_BUILDING_SPECS.length, 36);
  const newSpecs = VIETNAM_BUILDING_SPECS.slice(20);
  assert.equal(newSpecs.length, 16);
  for (const spec of newSpecs) {
    const inter = getBuildingInteraction(spec[0]);
    assert.ok(inter, `interaction for ${spec[0]}`);
    assert.equal(hasForbiddenNpcPrefix(inter.workerName), false, `pure workerName: ${inter.workerName}`);
  }
  assert.equal(VIETNAM_PRECINCT_NPCS.length, 50);
  const newNpcs = VIETNAM_PRECINCT_NPCS.slice(30);
  for (const npc of newNpcs) {
    assert.equal(hasForbiddenNpcPrefix(npc.name), false, `pure NPC name: ${npc.name}`);
    assert.equal(isWaterPoint(npc.x, npc.z), false, `${npc.id} dry`);
    assert.equal(resolveBuildingCollisions(npc.x, npc.z, 0.5, BUILDINGS, 0).hit, false, `${npc.id} clear`);
  }
  // Ensure landmarks stay inside WORLD bounds
  for (const lm of VIETNAM_LANDMARKS.slice(10)) {
    assert.ok(lm.minX >= WORLD.minX && lm.maxX <= WORLD.oceanMaxX && lm.minZ >= WORLD.minZ && lm.maxZ <= WORLD.maxZ);
  }
});
