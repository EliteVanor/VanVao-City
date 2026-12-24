import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../vendor/three.module.min.js';
import {
  WORLD,
  BUILDINGS,
  isWaterPoint,
  clampToWorld,
  resolveBuildingCollisions,
  getDistrictAt,
} from '../js/world3d-logic.js?v=116';
import {
  FISHING_SPOTS,
  FISH_SPECIES,
  createFishingState,
  findNearestFishingSpot,
  castFishingLine,
  stepFishing,
  reelFishing,
  cancelFishing,
  CRITTER_SPECIES,
  spawnCritters,
  stepCritters,
  findNearestCritter,
  catchCritter,
  createPresentBalloonState,
  spawnPresentBalloon,
  stepPresentBalloon,
  tryPopPresentBalloon,
  SCENIC_RIDES,
  findNearestScenicRide,
  computeRidePose,
  PET_CATALOG,
  getPetSpec,
  stepPetFollow,
  FAST_TRAVEL_SPOTS,
  FIREWORK_STAND_POS,
  COLLECTION_ACCESSORIES,
  createCollectionState,
  recordFishCatch,
  recordCritterCatch,
  recordBalloonPop,
  recordFirework,
  recordLandmarkVisit,
  getCollectionSummary,
} from '../js/world3d-activities-logic.js?v=116';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// === 1. SPATIAL SAFETY: BOUNDS, LAND (!isWaterPoint), AND ZERO BUILDING COLLISION ===

test('every FISHING_SPOTS, SCENIC_RIDES, FAST_TRAVEL_SPOTS, FIREWORK_STAND_POS, and critter spawn is in bounds, !isWaterPoint, and clear of all 200 BUILDINGS', () => {
  assert.equal(FISHING_SPOTS.length, 8);
  for (const spot of FISHING_SPOTS) {
    assert.equal(isWaterPoint(spot.x, spot.z), false, `fishing spot ${spot.id} must be on walkable ground`);
    const clamped = clampToWorld(spot.x, spot.z, 0.72, { allowWater: false });
    assert.ok(Math.abs(clamped.x - spot.x) < 0.01 && Math.abs(clamped.z - spot.z) < 0.01, `fishing spot ${spot.id} out of world bounds`);
    const col = resolveBuildingCollisions(spot.x, spot.z, 0.72, BUILDINGS, 0, { solidEnterable: true });
    assert.equal(col.hit, false, `fishing spot ${spot.id} collides with a building`);
  }

  assert.equal(SCENIC_RIDES.length, 4);
  for (const ride of SCENIC_RIDES) {
    const bp = ride.boardPos;
    assert.equal(isWaterPoint(bp.x, bp.z), false, `ride ${ride.id} boardPos must not be in water`);
    const clamped = clampToWorld(bp.x, bp.z, 0.72, { allowWater: false });
    assert.ok(Math.abs(clamped.x - bp.x) < 0.01 && Math.abs(clamped.z - bp.z) < 0.01, `ride ${ride.id} out of world bounds`);
    const col = resolveBuildingCollisions(bp.x, bp.z, 0.72, BUILDINGS, 0, { solidEnterable: true });
    assert.equal(col.hit, false, `ride ${ride.id} collides with a building`);
  }

  assert.equal(FAST_TRAVEL_SPOTS.length, 12);
  const expectedDistricts = [
    'trung-tam',
    'bai-bien',
    'ben-giai-tri',
    'dao-doi',
    'doi-hoang-hon',
    'pho-dem',
    'san-bay',
    'dam-lay',
    'ha-noi',
    'hue-hoi-an',
    'sai-gon',
    'ha-long',
  ];
  assert.deepEqual(FAST_TRAVEL_SPOTS.map((s) => s.district), expectedDistricts);
  for (const ft of FAST_TRAVEL_SPOTS) {
    assert.equal(isWaterPoint(ft.x, ft.z), false, `fast-travel ${ft.id} must not be in water`);
    const clamped = clampToWorld(ft.x, ft.z, 0.72, { allowWater: false });
    assert.ok(Math.abs(clamped.x - ft.x) < 0.01 && Math.abs(clamped.z - ft.z) < 0.01, `fast-travel ${ft.id} out of bounds`);
    const col = resolveBuildingCollisions(ft.x, ft.z, 1.0, BUILDINGS, 0, { solidEnterable: true });
    assert.equal(col.hit, false, `fast-travel ${ft.id} collides with a building`);
    assert.equal(getDistrictAt(ft.x, ft.z).id, ft.district, `fast-travel ${ft.id} district mismatch`);
  }

  // Firework stand on beach
  assert.equal(isWaterPoint(FIREWORK_STAND_POS.x, FIREWORK_STAND_POS.z), false);
  assert.equal(
    resolveBuildingCollisions(FIREWORK_STAND_POS.x, FIREWORK_STAND_POS.z, 1.5, BUILDINGS, 0, { solidEnterable: true }).hit,
    false,
  );

  // All 18 critter spawns clear of water and buildings (including flutter radius)
  const critters = spawnCritters('day');
  assert.equal(critters.length, 18);
  for (const c of critters) {
    assert.equal(isWaterPoint(c.homeX, c.homeZ), false, `critter ${c.id} in water`);
    const col = resolveBuildingCollisions(c.homeX, c.homeZ, 2.0, BUILDINGS, 0, { solidEnterable: true });
    assert.equal(col.hit, false, `critter ${c.id} near/inside a building`);
  }
});

// === 2. FISHING MINI-GAME ===

test('FISH_SPECIES defines 20 unique Vietnamese species covering all zones, times, and rarities', () => {
  assert.equal(FISH_SPECIES.length, 20);
  const ids = new Set(FISH_SPECIES.map((f) => f.id));
  const names = new Set(FISH_SPECIES.map((f) => f.name));
  assert.equal(ids.size, 20);
  assert.equal(names.size, 20);

  const validRarities = new Set(['common', 'uncommon', 'rare', 'legendary']);
  const seenRarities = new Set();
  for (const f of FISH_SPECIES) {
    assert.ok(validRarities.has(f.rarity));
    seenRarities.add(f.rarity);
    assert.ok(f.minCm > 0 && f.maxCm > f.minCm);
    assert.ok(f.reward > 0);
    assert.ok(f.emoji && f.quip);
    assert.ok(Array.isArray(f.zones) && f.zones.length > 0);
    assert.ok(Array.isArray(f.times) && f.times.length > 0);
  }
  assert.equal(seenRarities.size, 4, 'all 4 rarities must be represented');

  for (const zone of ['ocean', 'park', 'swamp']) {
    for (const t of ['day', 'sunset', 'night']) {
      const matches = FISH_SPECIES.filter((f) => f.zones.includes(zone) && f.times.includes(t));
      assert.ok(matches.length >= 3, `expected >=3 fish for zone=${zone}, time=${t}, got ${matches.length}`);
    }
  }
});

test('fishing state machine transitions idle -> waiting -> bite -> caught / early / escaped cleanly', () => {
  const spot = findNearestFishingSpot(234, 4.5, 0);
  assert.equal(spot?.id, 'pier-east');
  assert.equal(findNearestFishingSpot(0, 0, 0), null);
  assert.equal(findNearestFishingSpot(234, 4.5, 18), null);

  let st = createFishingState();
  assert.equal(st.phase, 'idle');

  // Cast with rand() = 0 -> 1.6s wait; rand() = 1 -> 3.8s wait
  const stMin = castFishingLine(st, spot, 'day', () => 0);
  assert.equal(stMin.phase, 'waiting');
  assert.equal(stMin.waitTimer, 1.6);

  const stMax = castFishingLine(st, spot, 'day', () => 1);
  assert.equal(stMax.waitTimer, 3.8);

  // Reel early while waiting -> early
  const earlyRes = reelFishing(stMin, 'day', () => 0.5);
  assert.equal(earlyRes.ok, false);
  assert.equal(earlyRes.event, 'early');
  assert.equal(earlyRes.fish, null);
  assert.equal(earlyRes.reward, 0);
  assert.equal(earlyRes.state.phase, 'idle');

  // Step through waiting into bite (2.3s window)
  st = castFishingLine(createFishingState(), spot, 'night', () => 0.5); // waitTimer = 2.7
  st = stepFishing(st, 1.2);
  assert.equal(st.phase, 'waiting');
  st = stepFishing(st, 1.6);
  assert.equal(st.phase, 'bite');
  assert.equal(st.event, 'bite');
  assert.equal(st.biteTimer, 2.3);

  // Catch fish during bite window
  const caught = reelFishing(st, 'night', () => 0.42);
  assert.equal(caught.ok, true);
  assert.equal(caught.event, 'caught');
  assert.ok(caught.fish && caught.fish.zones.includes('ocean') && caught.fish.times.includes('night'));
  assert.ok(caught.sizeCm >= caught.fish.minCm && caught.sizeCm <= caught.fish.maxCm);
  assert.equal(caught.reward, caught.fish.reward);
  assert.equal(caught.state.phase, 'idle');
  assert.equal(caught.state.catchesCount, 1);

  // Miss when bite window expires after 2.3s
  let missed = castFishingLine(createFishingState(), FISHING_SPOTS[5], 'day', () => 0);
  missed = stepFishing(missed, 2.0);
  assert.equal(missed.phase, 'bite');
  missed = stepFishing(missed, 2.4);
  assert.equal(missed.phase, 'idle');
  assert.equal(missed.event, 'escaped');

  const lateReel = reelFishing(missed, 'day');
  assert.equal(lateReel.ok, false);
  assert.equal(lateReel.event, 'escaped');

  // Cancel resets to idle
  const waiting = castFishingLine(createFishingState(), spot, 'day');
  assert.equal(cancelFishing(waiting).phase, 'idle');
});

// === 3. BUTTERFLIES & FIREFLIES ===

test('CRITTER_SPECIES defines 6 day/sunset butterflies and 4 glowing night fireflies/moths', () => {
  assert.equal(CRITTER_SPECIES.length, 10);
  const dayBugs = CRITTER_SPECIES.filter((c) => !c.isNight);
  const nightBugs = CRITTER_SPECIES.filter((c) => c.isNight);
  assert.equal(dayBugs.length, 6);
  assert.equal(nightBugs.length, 4);
  for (const c of CRITTER_SPECIES) {
    assert.ok(c.id && c.name && c.emoji && c.color && c.reward > 0);
    assert.ok(Array.isArray(c.times) && c.times.length > 0);
  }
});

test('spawnCritters, stepCritters, findNearestCritter, and catchCritter manage day/night visibility and respawns', () => {
  let critters = spawnCritters('day');
  assert.equal(critters.length, 18);
  const dayCritter = critters.find((c) => !c.isNight);
  const nightCritter = critters.find((c) => c.isNight && !c.times.includes('day'));
  assert.ok(dayCritter && nightCritter);
  assert.equal(dayCritter.active, true);
  assert.equal(nightCritter.active, false);

  // Step forward in day
  critters = stepCritters(critters, 0.5, 2.5, 'day');
  const movedDay = critters.find((c) => c.id === dayCritter.id);
  assert.ok(Math.hypot(movedDay.x - movedDay.homeX, movedDay.z - movedDay.homeZ) > 0.01);
  assert.equal(findNearestCritter(movedDay.x, movedDay.z, 0, critters, 3.8)?.id, movedDay.id);

  // Night critter is not catchable during day
  assert.equal(findNearestCritter(nightCritter.homeX, nightCritter.homeZ, 0, critters, 3.8), null);
  const wrongTime = catchCritter(critters, nightCritter.id, 'day');
  assert.equal(wrongTime.ok, false);

  // Catch day critter
  const res = catchCritter(critters, movedDay.id, 'day', () => 0.3);
  assert.equal(res.ok, true);
  assert.equal(res.reward, movedDay.reward);
  assert.equal(res.critters.find((c) => c.id === movedDay.id).caught, true);
  assert.equal(findNearestCritter(movedDay.x, movedDay.z, 0, res.critters, 3.8), null);

  // Respawns after 18s
  const respawned = stepCritters(res.critters, 19, 25, 'day');
  assert.equal(respawned.find((c) => c.id === movedDay.id).caught, false);

  // Switch to night activates fireflies
  const nightView = stepCritters(respawned, 0.2, 26, 'night');
  assert.equal(nightView.find((c) => c.id === nightCritter.id).active, true);
  const caughtNight = catchCritter(nightView, nightCritter.id, 'night', () => 0.5);
  assert.equal(caughtNight.ok, true);
});

// === 4. PRESENT BALLOONS ===

test('present balloon spawns, drifts, pops inside radius=4.8, and expires cleanly', () => {
  const init = createPresentBalloonState();
  assert.equal(init.active, false);

  let st = spawnPresentBalloon({ x: 10, y: 0, z: 20 }, () => 0.4);
  assert.equal(st.active, true);
  assert.ok(st.balloon && st.balloon.reward >= 80);

  const x0 = st.balloon.x;
  st = stepPresentBalloon(st, 1.0);
  assert.notEqual(st.balloon.x, x0);

  // Miss outside radius
  const miss = tryPopPresentBalloon(st, { x: st.balloon.x + 12, y: st.balloon.y, z: st.balloon.z }, 4.8);
  assert.equal(miss.popped, false);
  assert.equal(miss.reward, 0);
  assert.equal(miss.state.active, true);

  // Hit inside radius
  const pop = tryPopPresentBalloon(st, { x: st.balloon.x + 1.5, y: st.balloon.y - 2.0, z: st.balloon.z }, 4.8);
  assert.equal(pop.popped, true);
  assert.equal(pop.reward, st.balloon.reward);
  assert.equal(pop.state.active, false);
  assert.equal(pop.state.poppedCount, 1);

  // Expiration
  const expiring = stepPresentBalloon(spawnPresentBalloon({ x: 0, y: 0, z: 14 }, () => 0.2), 50);
  assert.equal(expiring.active, false);
  assert.equal(expiring.balloon, null);
});

// === 5. SCENIC RIDES (4 LANDMARKS + EXACT GEOMETRY MATCH) ===

test('findNearestScenicRide locates all 4 rides and computeRidePose matches 3D Ferris, Coaster, Observatory, and Balloon poses', () => {
  assert.equal(findNearestScenicRide(265, -112, 0)?.id, 'ferris');
  assert.equal(findNearestScenicRide(218, -112, 0)?.id, 'coaster');
  assert.equal(findNearestScenicRide(-252, -77, 0)?.id, 'observatory');
  assert.equal(findNearestScenicRide(-252, -77, 2.4)?.id, 'observatory');
  assert.equal(findNearestScenicRide(-238, 28, 0)?.id, 'hot_balloon');
  assert.equal(findNearestScenicRide(0, 0, 0), null);

  // 1) Ferris wheel exact gondola orbit around hub (274, 22.45, -112), radius 15, speed 0.22
  const f0 = computeRidePose('ferris', 0, 0, 0);
  assert.equal(f0.seatPos.x, 274);
  assert.ok(Math.abs(f0.seatPos.y - 7.45) < 1e-6);
  assert.ok(Math.abs(f0.seatPos.z - (-112)) < 1e-6);
  const fTop = computeRidePose('ferris', Math.PI / 0.22, 0, 0);
  assert.ok(Math.abs(fTop.seatPos.y - 37.45) < 1e-4, `ferris apex should reach 37.45m, got ${fTop.seatPos.y}`);

  // 2) Roller coaster matches THREE.CatmullRomCurve3 centered at (232, 0.45, -112)
  const controlPts = [
    new THREE.Vector3(-14, 2.2, 9.0),
    new THREE.Vector3(0, 2.2, 9.0),
    new THREE.Vector3(14, 2.8, 8.6),
    new THREE.Vector3(19.5, 8.2, 2.5),
    new THREE.Vector3(17.5, 15.2, -5.5),
    new THREE.Vector3(10.5, 16.5, -9.0),
    new THREE.Vector3(4.5, 4.2, -9.0),
    new THREE.Vector3(0, 2.4, -9.0),
    new THREE.Vector3(-4.6, 7.2, -8.5),
    new THREE.Vector3(0, 12.2, -7.8),
    new THREE.Vector3(4.6, 7.2, -7.2),
    new THREE.Vector3(0, 2.5, -6.8),
    new THREE.Vector3(-9.5, 3.8, -6.8),
    new THREE.Vector3(-17.0, 6.8, -6.5),
    new THREE.Vector3(-20.5, 3.6, 0.5),
    new THREE.Vector3(-17.5, 2.4, 7.6),
  ];
  const threeCurve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.5);
  for (const elapsed of [0, 2.5, 5.2, 8.8]) {
    const u = ((elapsed * 0.085) % 1 + 1) % 1;
    const expected = threeCurve.getPointAt(u);
    const pose = computeRidePose('coaster', elapsed, 0, 0);
    assert.ok(Math.abs(pose.seatPos.x - (232 + expected.x)) < 1e-3);
    assert.ok(Math.abs(pose.seatPos.y - (0.45 + expected.y)) < 1e-3);
    assert.ok(Math.abs(pose.seatPos.z - (-112 + expected.z)) < 1e-3);
  }

  // 3) Observatory zoomed telescope atop (-252, 16.5, -88) with fov 36
  const obsA = computeRidePose('observatory', 10, 0, 0);
  const obsB = computeRidePose('observatory', 10, 1.2, 0.2);
  assert.deepEqual(obsA.camPos, { x: -252, y: 16.5, z: -88 });
  assert.equal(obsA.fov, 36);
  assert.notEqual(obsA.lookAt.x, obsB.lookAt.x);

  // 4) Hot-air balloon rises smoothly from y=2 to y=54m and circles Sunset Hills & Mèowami City
  const b0 = computeRidePose('hot_balloon', 0, 0, 0);
  const bMid = computeRidePose('hot_balloon', 6, 0, 0);
  const bHigh = computeRidePose('hot_balloon', 14, 0, 0);
  assert.equal(b0.seatPos.x, -238);
  assert.equal(b0.seatPos.y, 2);
  assert.equal(b0.seatPos.z, 28);
  assert.ok(bMid.seatPos.y > 20 && bMid.seatPos.y < 36);
  assert.ok(bHigh.seatPos.y >= 53 && bHigh.seatPos.y <= 55);
  assert.ok(bHigh.seatPos.x > -200, 'balloon should drift east over Mèowami City');
});

// === 6. PET COMPANIONS ===

test('PET_CATALOG and stepPetFollow support all 5 crayon pets with smooth trailing, hop phase, and vehicle hiding', () => {
  assert.deepEqual(
    PET_CATALOG.map((p) => [p.id, p.name]),
    [
      ['none', 'Không có thú cưng'],
      ['cat', '🐱 Mèo Cam'],
      ['dog', '🐶 Cún Nâu'],
      ['duck', '🦆 Vịt Vàng'],
      ['frog', '🐸 Ếch Xanh'],
      ['pig', '🐷 Heo Hồng'],
    ],
  );
  assert.equal(getPetSpec('duck').id, 'duck');
  assert.equal(getPetSpec('unknown').id, 'none');

  let pet = { x: 0, y: 0, z: 0, yaw: 0, hopPhase: 0 };
  pet = stepPetFollow(pet, { x: 0, y: 0, z: 10 }, 0, 0.05, false);
  assert.equal(pet.visible, true);
  assert.equal(pet.moving, true);
  assert.ok(pet.hopY > 0);
  assert.ok(pet.z > 0, 'pet should move toward player');

  // Far away teleport snaps near player
  const snapped = stepPetFollow({ x: -200, y: 0, z: -200, yaw: 0, hopPhase: 0 }, { x: 20, y: 0, z: 20 }, 0, 0.016, false);
  assert.ok(Math.hypot(snapped.x - 20, snapped.z - 20) < 3.0);

  // Inside vehicle hides pet
  const hidden = stepPetFollow(pet, { x: 10, y: 0, z: 10 }, 0.5, 0.016, true);
  assert.equal(hidden.visible, false);
});

// === 7. CRITTERPEDIA COLLECTION & MILESTONES ===

test('Critterpedia collection tracks species, bestCm, balloons, fireworks, landmarks, and unlocks milestone accessories without duplicates', () => {
  assert.deepEqual(
    COLLECTION_ACCESSORIES.map((m) => [m.at, m.accessory]),
    [
      [4, 'butterfly_crown'],
      [10, 'star_wings'],
    ],
  );

  const saved = {
    fish: { 'ca-duoi-but-sap': { count: 2, bestCm: 44 } },
    critters: {},
    landmarks: ['trung-tam'],
    balloonsPopped: 1,
    fireworksLaunched: 0,
    unlockedAccessories: [],
  };
  let col = createCollectionState(saved);
  col.landmarks.push('bai-bien');
  assert.deepEqual(saved.landmarks, ['trung-tam'], 'createCollectionState must clone saved arrays');

  // Catch same fish smaller -> not new species, not new best
  let r = recordFishCatch(col, 'ca-duoi-but-sap', 30);
  assert.equal(r.isNewSpecies, false);
  assert.equal(r.isNewBest, false);
  assert.equal(r.newlyUnlockedAccessory, null);
  col = r.state;

  // Catch same fish bigger -> new best
  r = recordFishCatch(col, 'ca-duoi-but-sap', 55);
  assert.equal(r.isNewSpecies, false);
  assert.equal(r.isNewBest, true);
  col = r.state;

  // Discover 3 more unique species (total = 4) -> unlocks butterfly_crown
  col = recordFishCatch(col, 'cua-cam-bien', 20).state;
  col = recordCritterCatch(col, 'buom-vang-nang').state;
  r = recordCritterCatch(col, 'buom-hong-dao');
  assert.equal(r.isNewSpecies, true);
  assert.equal(r.totalUniqueSpecies, 4);
  assert.equal(r.newlyUnlockedAccessory?.accessory, 'butterfly_crown');
  col = r.state;

  // Duplicate catches never re-unlock butterfly_crown
  const dup = recordCritterCatch(col, 'buom-hong-dao');
  assert.equal(dup.newlyUnlockedAccessory, null);
  col = dup.state;

  // Discover 6 more unique species (total = 10) -> unlocks star_wings
  for (const id of ['tom-hong-meo', 'ca-noc-phong', 'ca-he-san-ho', 'bach-tuoc-tim', 'muc-den-neon']) {
    r = recordFishCatch(col, id, 30);
    col = r.state;
    assert.equal(r.newlyUnlockedAccessory, null);
  }
  r = recordCritterCatch(col, 'dom-dom-vang');
  assert.equal(r.totalUniqueSpecies, 10);
  assert.equal(r.newlyUnlockedAccessory?.accessory, 'star_wings');
  col = r.state;

  col = recordBalloonPop(col).state;
  col = recordFirework(col).state;
  col = recordLandmarkVisit(col, 'dao-doi').state;
  col = recordLandmarkVisit(col, 'dao-doi').state;

  const summary = getCollectionSummary(col);
  assert.equal(summary.fishCaughtSpecies, 7);
  assert.equal(summary.fishTotalSpecies, 20);
  assert.equal(summary.crittersCaughtSpecies, 3);
  assert.equal(summary.crittersTotalSpecies, 10);
  assert.equal(summary.totalUniqueSpecies, 10);
  assert.equal(summary.balloonsPopped, 2);
  assert.equal(summary.fireworksLaunched, 1);
  assert.equal(summary.landmarksVisited, 3);
  assert.deepEqual(summary.unlockedAccessories, ['butterfly_crown', 'star_wings']);
  assert.equal(summary.nextAccessory, null);
});

// === 8. ZERO BRANDING LEAKS & PURE MODULE HYGIENE ===

test('zero vice/leonida/gta leaks and zero DOM/Three dependencies in world3d-activities-logic.js', () => {
  const leakRe = /(vice|leonida|gta)/i;
  const logicSrc = fs.readFileSync(path.join(ROOT_DIR, 'js/world3d-activities-logic.js'), 'utf8');
  const artSrc = fs.readFileSync(path.join(ROOT_DIR, 'js/world3d-activities.js'), 'utf8');

  assert.equal(leakRe.test(logicSrc), false, 'world3d-activities-logic.js contains forbidden term');
  assert.equal(leakRe.test(artSrc), false, 'world3d-activities.js contains forbidden term');
  assert.equal(/speechSynthesis/i.test(logicSrc + artSrc), false, 'speechSynthesis is forbidden');
  assert.equal(/\b(document|window|localStorage|THREE)\b/.test(logicSrc), false, 'logic file must have zero DOM/Three references');
});
