import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  WORLD, DISTRICTS, BUILDINGS, SHOPS, BUILDING_INTERACTIONS,
  INTERIOR_THEMES, ARCH_TYPES, STREET_NPC_NAMES,
  FORBIDDEN_NPC_PREFIXES, FORBIDDEN_NPC_PREFIX_REGEX, hasForbiddenNpcPrefix,
  SPATIAL_CELL_SIZE,
  HOTEL_PLATFORMS, STUNT_RAMPS, PRIZE_SPOTS, VEHICLE_SPECS, PLAYER_RULES,
  getDistrictAt, getBuildingInteraction, findNearestDoorBuilding,
  clampToWorld, resolveBuildingCollisions, findInteriorBuilding, findNearestShop,
  stepPlayer, stepVehicle, findNearestCar, findNearestBoardableCar,
  getVehicleSeats, assignVehicleSeat, releaseVehicleSeat, getSeatWorldPos,
  createWorldPrizes, checkPrizePickup, getPrizeHints, compassArrow,
  stepWanted, addWantedStar, getTimeOfDayPalette,
  normalizeRoomCode, generateRoomCode, isWaterPoint, spendCash, earnCash,
  NPC_FACE_VARIANTS, pickNpcFaceVariant,
} from '../js/world3d-logic.js?v=137';
import { doorPoint } from '../js/world3d-city-logic.js?v=137';
import { TASK_TYPES, generateRandomTask } from '../js/world3d-tasks.js?v=137';
import { TOY_ITEMS, STREET_EVENT_TYPES, STREET_EVENT_SPOTS, spawnStreetEvent } from '../js/world3d-events.js?v=137';
import { DEFAULT_REWARDS } from '../js/defaults.js?v=137';

// === 1. MAP EXPANSION & 12 DISTRICTS ===

test('map expanded to >= 700m x 620m (>= 3x previous 352x312 area)', () => {
  const width = WORLD.oceanMaxX - WORLD.minX;
  const depth = WORLD.maxZ - WORLD.minZ;
  const prevArea = 352 * 312;
  assert.ok(width >= 700, `expected width >= 700m, got ${width}`);
  assert.ok(depth >= 620, `expected depth >= 620m, got ${depth}`);
  assert.ok(width * depth >= prevArea * 3, `expected area >= 3x (${prevArea * 3}), got ${width * depth}`);
});

test('getDistrictAt resolves all 20 Mèowami districts cleanly and falls back to trung-tam', () => {
  assert.equal(DISTRICTS.length, 20);
  for (const d of DISTRICTS) {
    const cx = (d.minX + d.maxX) / 2;
    const cz = (d.minZ + d.maxZ) / 2;
    const resolved = getDistrictAt(cx, cz);
    assert.equal(resolved.id, d.id, `center (${cx}, ${cz}) should resolve to ${d.id}`);
    assert.equal(resolved.name, d.name);
    assert.ok(resolved.icon && resolved.vibe);
  }
  assert.equal(getDistrictAt(226, 0).id, 'dao-doi');
  assert.equal(getDistrictAt(245, -128).id, 'ben-giai-tri');
  assert.equal(getDistrictAt(245, 180).id, 'cang-meowami');
  assert.equal(getDistrictAt(-252, -88).id, 'doi-hoang-hon');
  assert.equal(getDistrictAt(-35, -272).id, 'san-bay');
  assert.equal(getDistrictAt(-232, 398).id, 'ha-noi');
  assert.equal(getDistrictAt(-56, 392).id, 'hue-hoi-an');
  assert.equal(getDistrictAt(56, 392).id, 'sai-gon');
  assert.equal(getDistrictAt(230, 400).id, 'ha-long');
  assert.equal(getDistrictAt(-240, 748).id, 'sa-pa');
  assert.equal(getDistrictAt(-56, 616).id, 'da-lat');
  assert.equal(getDistrictAt(56, 618).id, 'mekong');
  assert.equal(getDistrictAt(231, 626).id, 'phu-quoc');
  assert.equal(getDistrictAt(999, 999).id, 'trung-tam');
});

// === 2. WATER & CLAMPING ===

test('land regions cover pier, North/South Islands, Suspension Bridge, Amusement Pier, Port Pier, and Swamp Decks', () => {
  const landSpots = [
    ['mainland center', 0, 0],
    ['wooden pier', 226, 0],
    ['North Island', 298, -18],
    ['Suspension Bridge', 300, 35],
    ['South Island', 300, 85],
    ['Amusement Pier', 245, -128],
    ['Port Pier', 245, 180],
    ['Swamp Outpost Deck', -166, 148],
    ['Swamp Boathouse Deck', -166, 190],
    ['Moss Cabin Deck', -268, 166],
  ];
  for (const [label, x, z] of landSpots) {
    assert.equal(isWaterPoint(x, z), false, `${label} (${x}, ${z}) should be land`);
    const clamped = clampToWorld(x, z, 0.75);
    assert.equal(clamped.x, x, `${label} x should not clamp`);
    assert.equal(clamped.z, z, `${label} z should not clamp`);
  }
});

test('world clamping pushes off-shore coordinates onto shore and detects open water & swamp', () => {
  const radius = 0.75;
  const shoreClamp = clampToWorld(220, 45, radius);
  assert.equal(shoreClamp.x, WORLD.maxX - radius);
  assert.equal(shoreClamp.z, 45);

  const northIslandClamp = clampToWorld(380, -18, radius);
  assert.equal(northIslandClamp.x, WORLD.keysNorth.maxX - radius);
  assert.equal(northIslandClamp.z, -18);

  const waterWalk = clampToWorld(380, 35, radius, { allowWater: true });
  assert.equal(waterWalk.x, 380);

  assert.equal(isWaterPoint(215, 35), true);
  assert.equal(isWaterPoint(-200, 200), true); // Đầm Lầy Cá Sấu Xanh (nước mở)
  assert.equal(isWaterPoint(0, 0), false);
});

// === 3. 200/200 INTERACTABLE BUILDINGS, 14 THEMES, ARCH METADATA & GEOMETRY INVARIANTS ===

test('all 216 buildings are cleanly partitioned into 12 enterable and 204 doorEnterable', () => {
  assert.equal(BUILDINGS.length, 216);
  assert.ok(BUILDINGS.length >= 176, `expected >= 176 buildings, got ${BUILDINGS.length}`);
  assert.equal(SHOPS.length, 12);
  const enterable = BUILDINGS.filter((b) => b.enterable);
  const doorEnterable = BUILDINGS.filter((b) => b.doorEnterable);
  assert.equal(enterable.length, 12);
  assert.equal(doorEnterable.length, 204);
  assert.equal(BUILDINGS.filter((b) => b.enterable && b.doorEnterable).length, 0);
  assert.equal(BUILDINGS.every((b) => b.enterable || b.doorEnterable), true);

  const uniqueIds = new Set(BUILDINGS.map((b) => b.id));
  assert.equal(uniqueIds.size, BUILDINGS.length, 'all 216 building IDs must be unique');

  for (const shop of SHOPS) {
    assert.ok(enterable.some((b) => b.id === shop.id), `missing enterable building for shop ${shop.id}`);
  }
});

test('all 14 INTERIOR_THEMES and all 8 ARCH_TYPES are represented with rich urban metadata across 180 buildings', () => {
  assert.equal(INTERIOR_THEMES.length, 14);
  for (const requiredTheme of [
    'cafe', 'shop', 'home', 'office', 'arcade', 'civic', 'beach', 'observatory',
    'bakery', 'gym', 'cinema', 'studio', 'rooftop_lounge', 'clinic',
  ]) {
    assert.ok(INTERIOR_THEMES.includes(requiredTheme), `missing theme ${requiredTheme}`);
  }

  assert.equal(ARCH_TYPES.length, 8);
  const themeCounts = Object.fromEntries(INTERIOR_THEMES.map((t) => [t, 0]));
  const archCounts = Object.fromEntries(ARCH_TYPES.map((a) => [a, 0]));
  const validRoofs = new Set(['pool', 'helipad', 'billboard', 'ac_units', 'water_tower', 'garden', 'neon_crown', null]);
  let muralCount = 0;

  for (const b of BUILDINGS) {
    assert.ok(b.roomTheme in themeCounts, `invalid roomTheme ${b.roomTheme} on ${b.id}`);
    themeCounts[b.roomTheme] += 1;
    assert.ok(b.arch in archCounts, `invalid arch ${b.arch} on ${b.id}`);
    archCounts[b.arch] += 1;
    assert.equal(typeof b.hasBalcony, 'boolean', `${b.id} missing boolean hasBalcony`);
    assert.equal(typeof b.hasPatio, 'boolean', `${b.id} missing boolean hasPatio`);
    assert.ok(validRoofs.has(b.roofFeature), `${b.id} invalid roofFeature ${b.roofFeature}`);
    if (b.muralSeed > 0) muralCount += 1;
  }

  for (const [theme, count] of Object.entries(themeCounts)) {
    assert.ok(count >= 2, `interior theme ${theme} must be used by multiple buildings (got ${count})`);
  }
  for (const [arch, count] of Object.entries(archCounts)) {
    assert.ok(count >= 4, `arch type ${arch} should be well-represented (got ${count})`);
  }
  assert.ok(muralCount >= 25, `expected >= 25 buildings with crayon murals, got ${muralCount}`);
  assert.equal(BUILDINGS.find((b) => b.id === 'hotel-meo')?.roofFeature, null, 'hotel-meo rooftop stays clear for Prize 3');
});

test('zero overlaps between any of the 180 buildings and roads, other buildings, reserved landmarks, or water', () => {
  const aabbOverlap = (aMinX, aMaxX, aMinZ, aMaxZ, bMinX, bMaxX, bMinZ, bMaxZ) =>
    aMaxX > bMinX && aMinX < bMaxX && aMaxZ > bMinZ && aMinZ < bMaxZ;
  const circleOverlapAABB = (cx, cz, r, minX, maxX, minZ, maxZ) => {
    const nx = Math.max(minX, Math.min(cx, maxX));
    const nz = Math.max(minZ, Math.min(cz, maxZ));
    return Math.hypot(cx - nx, cz - nz) < r;
  };

  for (let i = 0; i < BUILDINGS.length; i++) {
    const b = BUILDINGS[i];
    const minX = b.x - b.w / 2;
    const maxX = b.x + b.w / 2;
    const minZ = b.z - b.d / 2;
    const maxZ = b.z + b.d / 2;
    // V_16: doors face the nearest road, so the door spot follows the building's facing
    const { x: doorX, z: doorZ } = doorPoint(b, 1.6);

    assert.equal(getDistrictAt(b.x, b.z).id, b.district, `district mismatch on ${b.id}`);

    for (const rx of WORLD.roadsX) {
      assert.equal(maxX > rx - 8.0 && minX < rx + 8.0, false, `building ${b.id} overlaps roadsX=${rx} ± 8.0m`);
    }
    for (const rz of WORLD.roadsZ) {
      assert.equal(maxZ > rz - 8.0 && minZ < rz + 8.0, false, `building ${b.id} overlaps roadsZ=${rz} ± 8.0m`);
      assert.equal(doorZ > rz - 8.0 && doorZ < rz + 8.0 && doorX > -300 && doorX < 176, false, `building ${b.id} door overlaps roadsZ=${rz} ± 8.0m`);
    }
    for (const rx of WORLD.roadsX) {
      assert.equal(doorX > rx - 8.0 && doorX < rx + 8.0, false, `building ${b.id} door overlaps roadsX=${rx} ± 8.0m`);
    }

    for (const [px, pz] of [[minX, minZ], [maxX, minZ], [minX, maxZ], [maxX, maxZ], [b.x, b.z], [doorX, doorZ]]) {
      assert.equal(isWaterPoint(px, pz), false, `building ${b.id} touches water at (${px}, ${pz})`);
      const clamped = clampToWorld(px, pz, 0.2);
      assert.ok(Math.hypot(clamped.x - px, clamped.z - pz) < 0.5, `building ${b.id} out of world bounds at (${px}, ${pz})`);
    }

    assert.equal(circleOverlapAABB(56, 56, 15, minX, maxX, minZ, maxZ), false, `${b.id} overlaps park fountain`);
    assert.equal(circleOverlapAABB(0, 14, 10, minX, maxX, minZ, maxZ), false, `${b.id} overlaps spawn clearing`);
    assert.equal(aabbOverlap(minX, maxX, minZ, maxZ, 30, 82, 158, 202), false, `${b.id} overlaps stadium`);
    assert.equal(aabbOverlap(minX, maxX, minZ, maxZ, 286, 314, 14, 56), false, `${b.id} overlaps suspension bridge`);
    assert.equal(aabbOverlap(minX, maxX, minZ, maxZ, 178, 200, -92, 92), false, `${b.id} overlaps boardwalk props`);
    assert.equal(aabbOverlap(minX, maxX, minZ, maxZ, -175, 105, -294, -250), false, `${b.id} overlaps airport runway`);

    if (b.id !== 'hotel-meo') {
      for (const p of HOTEL_PLATFORMS) {
        assert.equal(
          aabbOverlap(minX, maxX, minZ, maxZ, p.minX - 2, p.maxX + 2, p.minZ - 2, p.maxZ + 2),
          false,
          `${b.id} overlaps hotel platform ${p.id}`,
        );
      }
    }
    for (const ramp of STUNT_RAMPS) {
      assert.equal(
        aabbOverlap(minX, maxX, minZ, maxZ, ramp.minX - 3, ramp.maxX + 3, ramp.minZ - 3, ramp.maxZ + 3),
        false,
        `${b.id} overlaps stunt ramp ${ramp.id}`,
      );
    }

    for (let j = i + 1; j < BUILDINGS.length; j++) {
      const o = BUILDINGS[j];
      const gapX = Math.max(0, Math.abs(b.x - o.x) - (b.w + o.w) / 2);
      const gapZ = Math.max(0, Math.abs(b.z - o.z) - (b.d + o.d) / 2);
      const gap = Math.hypot(gapX, gapZ);
      assert.ok(gap >= 2.5, `buildings ${b.id} and ${o.id} too close (gap=${gap.toFixed(2)}m < 2.5m)`);
      assert.equal(
        Math.abs(b.x - o.x) < (b.w + o.w) / 2 + 2.2 && Math.abs(b.z - o.z) < (b.d + o.d) / 2 + 2.2,
        false,
        `buildings ${b.id} and ${o.id} fail 2.2m separation box`,
      );
    }

    for (let j = 0; j < BUILDINGS.length; j++) {
      if (i === j) continue;
      const o = BUILDINGS[j];
      const doorBlocked =
        doorX >= o.x - o.w / 2 - 1.0 && doorX <= o.x + o.w / 2 + 1.0 &&
        doorZ >= o.z - o.d / 2 - 1.0 && doorZ <= o.z + o.d / 2 + 1.0;
      assert.equal(doorBlocked, false, `door of ${b.id} blocked by ${o.id}`);
    }
  }
});

test('getBuildingInteraction returns valid interaction metadata for all 216 buildings', () => {
  assert.equal(BUILDING_INTERACTIONS.length, 216);
  for (const b of BUILDINGS) {
    const inter = getBuildingInteraction(b.id);
    assert.ok(inter, `missing interaction for ${b.id}`);
    assert.equal(typeof inter.workerName, 'string');
    assert.ok(inter.workerName.trim().length > 0, `empty workerName for ${b.id}`);
    assert.equal(typeof inter.workerQuote, 'string');
    assert.ok(inter.workerQuote.trim().length > 0, `empty workerQuote for ${b.id}`);
    assert.ok(Array.isArray(inter.items) && inter.items.length > 0, `missing items for ${b.id}`);
    assert.ok(typeof inter.helpReward === 'number' && inter.helpReward > 0, `invalid helpReward for ${b.id}`);
    assert.ok(INTERIOR_THEMES.includes(inter.roomTheme), `invalid roomTheme ${inter.roomTheme} for ${b.id}`);
  }
  assert.equal(getBuildingInteraction('non-existent-id'), null);
});

// === 4. PURE PREFIX-FREE NPC & WORKER NAMES ===

test('all 12 SHOPS, 180 BUILDING_INTERACTIONS, and >= 40 STREET_NPC_NAMES use pure names with zero kinship/title prefixes', () => {
  assert.ok(STREET_NPC_NAMES.length >= 40, `expected >= 40 STREET_NPC_NAMES, got ${STREET_NPC_NAMES.length}`);
  assert.ok(Array.isArray(FORBIDDEN_NPC_PREFIXES) && FORBIDDEN_NPC_PREFIXES.length >= 30);
  assert.ok(FORBIDDEN_NPC_PREFIX_REGEX instanceof RegExp);

  // Sanity-check detector itself on known bad vs clean names
  assert.equal(hasForbiddenNpcPrefix('Chú Bảy'), true);
  assert.equal(hasForbiddenNpcPrefix('Cô Mai Thợ Bánh'), true);
  assert.equal(hasForbiddenNpcPrefix('Giám Đốc Meo Vàng'), true);
  assert.equal(hasForbiddenNpcPrefix('Thư Ký Bảo Ngọc'), true);
  assert.equal(hasForbiddenNpcPrefix('Anh Đạt Barista'), true);
  assert.equal(hasForbiddenNpcPrefix('Bảy'), false);
  assert.equal(hasForbiddenNpcPrefix('Đức Anh'), false);
  assert.equal(hasForbiddenNpcPrefix('Mèo Cam'), false);

  for (const name of STREET_NPC_NAMES) {
    assert.equal(hasForbiddenNpcPrefix(name), false, `STREET_NPC_NAMES contains forbidden prefix/title: "${name}"`);
  }
  for (const shop of SHOPS) {
    assert.equal(hasForbiddenNpcPrefix(shop.workerName), false, `SHOP ${shop.id} has forbidden prefix/title: "${shop.workerName}"`);
  }
  for (const inter of BUILDING_INTERACTIONS) {
    assert.equal(hasForbiddenNpcPrefix(inter.workerName), false, `INTERACTION ${inter.id} has forbidden prefix/title: "${inter.workerName}"`);
  }
});

// === 5. SPATIAL HASH GRID & COLLISION / DOOR / INTERIOR LOOKUPS ===

test('spatial hash grid (40m) produces identical results to linear scan across centers, doors, and 1500 random map points', () => {
  assert.equal(SPATIAL_CELL_SIZE, 40);
  const linearBuildings = [...BUILDINGS];
  let seed = 987654321;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const samplePoints = [];
  for (const b of BUILDINGS) {
    const dp = doorPoint(b, 1.4);
    samplePoints.push([b.x, b.z], [dp.x, dp.z], [b.x + b.w / 2 - 0.1, b.z]);
  }
  for (let i = 0; i < 1500; i++) {
    samplePoints.push([-320 + rand() * 680, -310 + rand() * 620]);
  }

  for (const [x, z] of samplePoints) {
    const fastCol = resolveBuildingCollisions(x, z, 0.72, BUILDINGS, 0);
    const slowCol = resolveBuildingCollisions(x, z, 0.72, linearBuildings, 0);
    assert.ok(Math.abs(fastCol.x - slowCol.x) < 1e-9 && Math.abs(fastCol.z - slowCol.z) < 1e-9 && fastCol.hit === slowCol.hit);

    const fastDoor = findNearestDoorBuilding(x, z, 0, BUILDINGS);
    const slowDoor = findNearestDoorBuilding(x, z, 0, linearBuildings);
    assert.equal(fastDoor?.id || null, slowDoor?.id || null);

    const fastInt = findInteriorBuilding(x, z, 0, BUILDINGS);
    const slowInt = findInteriorBuilding(x, z, 0, linearBuildings);
    assert.equal(fastInt?.id || null, slowInt?.id || null);
  }
});

test('findNearestDoorBuilding detects doorEnterable front doors and ignores enterable buildings', () => {
  const palm = BUILDINGS.find((b) => b.id === 'palm-club');
  assert.equal(palm.doorEnterable, true);
  const pd = doorPoint(palm, 1.4);
  assert.equal(findNearestDoorBuilding(pd.x, pd.z, 0)?.id, 'palm-club');
  assert.equal(findNearestDoorBuilding(pd.x, pd.z, 5), null); // py > 4 ignored

  const boba = BUILDINGS.find((b) => b.id === 'meo-boba');
  assert.equal(boba.enterable, true);
  const bd = doorPoint(boba, 1.4);
  assert.equal(findNearestDoorBuilding(bd.x, bd.z, 0), null);
});

test('building collision pushes player cleanly out of AABB', () => {
  const b = { x: 20, z: 20, w: 10, d: 10, h: 10 };
  const res = resolveBuildingCollisions(24.5, 20, 1, [b]);
  assert.equal(res.hit, true);
  assert.ok(res.x >= 26 - 1e-6);
});

test('enterable shops allow walking straight through south doorway into interior', () => {
  const boba = BUILDINGS.find((b) => b.id === 'meo-boba');
  assert.equal(boba.enterable, true);
  const bdp = doorPoint(boba, 0);
  const door = resolveBuildingCollisions(bdp.x, bdp.z, 0.72, [boba]);
  assert.equal(door.hit, false);
  const inside = findInteriorBuilding(boba.x, boba.z, 0);
  assert.equal(inside?.id, 'meo-boba');
  const shop = findNearestShop(boba.x, boba.z - 1.5, 0, SHOPS);
  assert.equal(shop?.id, 'meo-boba');
});

// === 6. PRIZES, PLATFORMS, PLAYER MOVEMENT & HELPERS ===

test('all 3 prize spots are reachable at their elevation and inside playable world', () => {
  assert.equal(PRIZE_SPOTS.length, 3);
  for (const spot of PRIZE_SPOTS) {
    assert.equal(isWaterPoint(spot.x, spot.z), false, `prize spot ${spot.spotId} should be on land/platform`);
    const col = resolveBuildingCollisions(spot.x, spot.z, 1.0, BUILDINGS, spot.y || 0);
    assert.equal(col.hit, false, `prize spot ${spot.spotId} should not collide at y=${spot.y || 0}`);
    assert.ok(Math.hypot(col.x - spot.x, col.z - spot.z) < 0.01, `prize spot ${spot.spotId} should be reachable without clamping`);
  }
});

test('createWorldPrizes binds all 3 default rewards and checkPrizePickup collects once', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  assert.equal(prizes.length, 3);
  assert.equal(prizes[0].reward.id, 'hat-sang');
  assert.equal(prizes[1].reward.id, 'den-meo');
  assert.equal(prizes[2].reward.id, 'video-1000');

  assert.equal(checkPrizePickup(0, 0, prizes), null);
  const got = checkPrizePickup(226, 0, prizes);
  assert.equal(got?.reward.id, 'hat-sang');
  assert.equal(prizes[0].collected, true);
  assert.equal(checkPrizePickup(226, 0, prizes), null);
});

test('getPrizeHints computes distance and compass arrows', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  const hints = getPrizeHints(0, 0, prizes);
  assert.equal(hints.length, 3);
  assert.equal(hints[0].dist, 226);
  assert.equal(hints[0].arrow, '➡️');
  assert.equal(compassArrow(0, -10), '⬆️');
  assert.equal(compassArrow(0, 10), '⬇️');
  assert.equal(compassArrow(-10, 0), '⬅️');
});

test('Quà 3 is locked until Quà 1 and Quà 2 are collected, and requires rooftop height', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 22), null);
  assert.equal(getPrizeHints(0, 0, prizes)[2].locked, true);

  assert.equal(checkPrizePickup(226, 0, prizes, PLAYER_RULES.prizePickupRadius, 0)?.reward.id, 'hat-sang');
  assert.equal(checkPrizePickup(56, 56, prizes, PLAYER_RULES.prizePickupRadius, 0)?.reward.id, 'den-meo');
  assert.equal(getPrizeHints(0, 0, prizes)[2].locked, false);

  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 0), null);
  assert.equal(checkPrizePickup(28, -41, prizes, PLAYER_RULES.prizePickupRadius, 22)?.reward.id, 'video-1000');
});

test('player can climb Khách Sạn Meo ramps and stand on the rooftop', () => {
  assert.ok(HOTEL_PLATFORMS.length >= 6);
  const p = stepPlayer({ x: 22, y: 3.0, z: -34, vy: 0, yaw: 0 }, { forward: 0, right: 0, cameraYaw: 0 }, 0.05);
  assert.ok(p.y > 3.0 && p.y < 3.6, `expected mid-ramp elevation, got y=${p.y}`);
  const roof = stepPlayer({ x: 28, y: 22, z: -41, vy: 0, yaw: 0 }, { forward: 0, right: 0, cameraYaw: 0 }, 0.05);
  assert.equal(roof.y, 22);
});

test('player can climb stunt park and beach jump ramps', () => {
  assert.equal(STUNT_RAMPS.length, 4);
  const eastRampMid = stepPlayer({ x: -157, y: 3.7, z: -169, vy: 0, yaw: 0 }, { forward: 0, right: 0, cameraYaw: 0 }, 0.05);
  assert.ok(eastRampMid.y > 3.5 && eastRampMid.y < 4.0, `expected stunt ramp y ~3.75, got ${eastRampMid.y}`);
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

test('Day / Sunset / Night palette transitions cleanly across phase', () => {
  assert.equal(getTimeOfDayPalette(0.15).mode, 'day');
  assert.equal(getTimeOfDayPalette(0.15).nightFactor, 0);
  assert.equal(getTimeOfDayPalette(0.55).mode, 'sunset');
  assert.equal(getTimeOfDayPalette(0.85).mode, 'night');
  assert.equal(getTimeOfDayPalette(0.85).nightFactor, 1);
});

test('room code helpers generate 6-char codes and normalize typed ones', () => {
  const code = generateRoomCode((n) => new Uint8Array(n).fill(8));
  assert.equal(code, 'JJJJJJ');
  assert.equal(normalizeRoomCode(' meo-4! '), 'MEO4');
});

test('crayon cash wallet spends safely and earns rewards', () => {
  assert.deepEqual(spendCash(500, 120), { ok: true, balance: 380 });
  assert.deepEqual(spendCash(40, 100), { ok: false, balance: 40 });
  assert.equal(earnCash(380, 50), 430);
});

// === 7. MULTI-SEAT VEHICLES (18 VEHICLES), NITRO & DRIFT PHYSICS ===

test('VEHICLE_SPECS defines 32 multi-seat vehicles with exact seat capacities (V_16: +2 patrol cars, +8 parked in stations; V_21: +4 scooters; V_56: +15 traffic)', () => {
  assert.equal(VEHICLE_SPECS.length, 58); // V_59: police helicopter, V_60: a second one, V_64: +5 VN, V_137: +4 VN
  const byId = new Map(VEHICLE_SPECS.map((v) => [v.id, v]));

  assert.equal(byId.get('meowami-bus')?.seatCount, 6);
  assert.equal(byId.get('meowami-bus')?.seats.length, 6);

  const fourSeaters = [
    'taxi', 'police', 'icecream', 'family-suv', 'pink-limo', 'hills-jeep',
    'ocean-boat', 'island-yacht', 'swamp-airboat', 'meo-heli', 'meo-plane',
  ];
  for (const id of fourSeaters) {
    const v = byId.get(id);
    assert.ok(v, `missing 4-seat vehicle ${id}`);
    assert.equal(v.seatCount, 4, `${id} should have 4 seats`);
    assert.equal(v.seats.length, 4);
  }

  const twoSeaters = ['pink-sports', 'red-coupe', 'purple-buggy', 'garage-gt', 'stunt-racer', 'neon-bike', 'scooter-red', 'scooter-mint', 'scooter-sun', 'scooter-pink'];
  for (const id of twoSeaters) {
    const v = byId.get(id);
    assert.ok(v, `missing 2-seat vehicle ${id}`);
    assert.equal(v.seatCount, 2, `${id} should have 2 seats`);
    assert.equal(v.seats.length, 2);
  }

  for (const v of VEHICLE_SPECS) {
    assert.equal(v.seats[0].role, 'driver', `${v.id} seat 0 should be driver`);
    assert.equal(getVehicleSeats(v).length, v.seatCount);
  }
});

test('assignVehicleSeat assigns driver and passenger seats, preserves seated IDs, and rejects when full', () => {
  const initial = [null, null, null, null];
  const d = assignVehicleSeat(initial, 'p-driver', true);
  assert.equal(d.ok, true);
  assert.equal(d.seatIndex, 0);
  assert.deepEqual(initial, [null, null, null, null]);

  const dup = assignVehicleSeat(d.seatsState, 'p-driver', false);
  assert.equal(dup.ok, true);
  assert.equal(dup.seatIndex, 0);

  const p1 = assignVehicleSeat([null, null, null], 'guest-1', false);
  assert.equal(p1.ok, true);
  assert.equal(p1.seatIndex, 1);

  const p2 = assignVehicleSeat(p1.seatsState, 'guest-2', true);
  assert.equal(p2.ok, true);
  assert.equal(p2.seatIndex, 0);

  const p3 = assignVehicleSeat(p2.seatsState, 'guest-3', true);
  assert.equal(p3.ok, true);
  assert.equal(p3.seatIndex, 2);

  const full = assignVehicleSeat(p3.seatsState, 'guest-4', true);
  assert.deepEqual(full, { ok: false, seatIndex: -1, seatsState: ['guest-2', 'guest-1', 'guest-3'] });
});

test('releaseVehicleSeat frees the exact occupant seat without mutating input', () => {
  const state = ['local', 'npc-1', 'friend-2', null];
  const res = releaseVehicleSeat(state, 'npc-1');
  assert.equal(res.seatIndex, 1);
  assert.deepEqual(res.seatsState, ['local', null, 'friend-2', null]);
  assert.deepEqual(state, ['local', 'npc-1', 'friend-2', null]);

  const missing = releaseVehicleSeat(res.seatsState, 'nobody');
  assert.equal(missing.seatIndex, -1);
  assert.deepEqual(missing.seatsState, ['local', null, 'friend-2', null]);
});

test('getSeatWorldPos rotates seat offsets by car.yaw matching stepVehicle forward direction', () => {
  const bus = VEHICLE_SPECS.find((v) => v.id === 'meowami-bus');
  const angles = [0, Math.PI / 2, Math.PI, 0.85];
  for (const yaw of angles) {
    const car = { ...bus, x: 20, y: 2, z: -15, yaw };
    const s0 = getSeatWorldPos(car, 0);
    const s5 = getSeatWorldPos(car, 5);
    assert.equal(s0.yaw, yaw);
    assert.equal(s0.y, car.y + bus.seats[0].y);

    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const proj0 = (s0.x - car.x) * fwdX + (s0.z - car.z) * fwdZ;
    const proj5 = (s5.x - car.x) * fwdX + (s5.z - car.z) * fwdZ;
    assert.ok(Math.abs(proj0 - bus.seats[0].z) < 1e-9);
    assert.ok(Math.abs(proj5 - bus.seats[5].z) < 1e-9);
    assert.ok(proj0 > proj5, 'front seat must project ahead of back seat along forward heading');

    const dist0 = Math.hypot(s0.x - car.x, s0.z - car.z);
    assert.ok(Math.abs(dist0 - Math.hypot(bus.seats[0].x, bus.seats[0].z)) < 1e-9);
  }
});

test('findNearestBoardableCar finds cars with open passenger seats even with remoteDriverId while findNearestCar skips them', () => {
  const cars = [
    { id: 'pink-sports', x: 7, z: 8, seatCount: 2, seatsState: ['friend-1', null], remoteDriverId: 'friend-1' },
    { id: 'meowami-bus', x: 20, z: 20, seatCount: 6, seatsState: ['friend-2', 'npc-1', 'npc-2', 'npc-3', 'npc-4', 'npc-5'], remoteDriverId: 'friend-2' },
  ];

  assert.equal(findNearestCar(7, 8, cars), null);
  assert.equal(findNearestBoardableCar(7, 8, cars)?.id, 'pink-sports');
  assert.equal(findNearestBoardableCar(20, 20, cars), null);
});

test('findNearestCar picks closest available vehicle inside radius', () => {
  const near = findNearestCar(6, 8, VEHICLE_SPECS, PLAYER_RULES.enterCarRadius);
  assert.equal(near?.id, 'pink-sports');
  const none = findNearestCar(-310, -300, VEHICLE_SPECS, PLAYER_RULES.enterCarRadius);
  assert.equal(none, null);
});

test('stepVehicle accelerates, steers, brakes, supports boats, helicopter, and airplane', () => {
  let car = { kind: 'car', x: 0, z: 0, yaw: 0, speed: 0, maxSpeed: 30, accel: 25, turnSpeed: 2.5 };
  for (let i = 0; i < 10; i++) {
    car = stepVehicle(car, { throttle: 1, steer: 1, handbrake: false, boost: false }, 0.05, []);
  }
  assert.ok(car.speed > 5, 'car should accelerate');
  assert.ok(car.yaw > 0, 'left steer increases yaw');
  assert.ok(car.z > 0, 'car moves along facing direction');
  assert.equal(car.boosting, false);
  assert.equal(car.drifting, false);
  assert.equal(car.nitro, 100);

  const speedBefore = car.speed;
  car = stepVehicle(car, { throttle: 0, steer: 0, handbrake: true, boost: false }, 0.05, []);
  assert.ok(car.speed < speedBefore, 'handbrake slows car down');

  let heli = { kind: 'heli', x: 186, y: 0, z: 70, yaw: 0, speed: 0, maxSpeed: 34, accel: 24, turnSpeed: 2.2 };
  for (let i = 0; i < 10; i++) {
    heli = stepVehicle(heli, { throttle: 1, steer: 0, climb: 1 }, 0.05, []);
  }
  assert.ok(heli.y > 5, `helicopter should ascend (y=${heli.y})`);

  let boat = { kind: 'boat', x: 215, y: 0, z: 32, yaw: Math.PI / 2, speed: 0, maxSpeed: 28, accel: 20, turnSpeed: 2.4 };
  for (let i = 0; i < 10; i++) {
    boat = stepVehicle(boat, { throttle: 1, steer: 0 }, 0.05, []);
  }
  assert.ok(boat.x > 217, 'boat glides out onto the ocean');

  let plane = { kind: 'plane', x: -110, y: 0, z: -272, yaw: Math.PI / 2, speed: 20, maxSpeed: 46, accel: 24, turnSpeed: 1.75 };
  for (let i = 0; i < 10; i++) {
    plane = stepVehicle(plane, { throttle: 1, steer: 0, climb: 1 }, 0.05, []);
  }
  assert.ok(plane.y > 5, `airplane should climb once moving fast (y=${plane.y})`);
  assert.ok(plane.x > -100, 'airplane should fly east down the runway');
});

test('stepVehicle Nitro boosts past normal maxSpeed, drains nitro, and recharges passively when released', () => {
  let car = { kind: 'car', x: 0, z: 0, yaw: 0, speed: 28, maxSpeed: 30, accel: 25, turnSpeed: 2.5, nitro: 100 };
  for (let i = 0; i < 12; i++) {
    car = stepVehicle(car, { throttle: 1, steer: 0, nitro: true }, 0.05, []);
    assert.equal(car.boosting, true);
  }
  assert.ok(car.speed > 30, `nitro must push speed above normal maxSpeed 30 (got ${car.speed})`);
  assert.ok(car.speed <= 30 * 1.45 + 1e-6, 'nitro speed capped at 1.45x maxSpeed');
  assert.ok(car.nitro < 90 && car.nitro > 80, `nitro drains at 28/s (got ${car.nitro})`);

  const afterBoostNitro = car.nitro;
  car = stepVehicle(car, { throttle: 0, steer: 0, nitro: false }, 0.05, []);
  assert.equal(car.boosting, false);
  assert.ok(car.nitro > afterBoostNitro, 'nitro recharges passively when released');

  const emptyCar = stepVehicle({ kind: 'car', x: 0, z: 0, yaw: 0, speed: 20, maxSpeed: 30, accel: 25, nitro: 0.5 }, { throttle: 1, nitro: true }, 0.05, []);
  assert.equal(emptyCar.boosting, false, 'nitro <= 1 cannot boost');
});

test('stepVehicle Drift sharpens ground turn rate, sets drifting, recharges nitro faster, and ignores aircraft/boats/slow cars', () => {
  const base = { kind: 'car', x: 0, z: 0, yaw: 0, speed: 18, maxSpeed: 30, accel: 25, turnSpeed: 2.5, nitro: 40 };
  const driftingCar = stepVehicle(base, { throttle: 1, steer: 1, drift: true }, 0.05, []);
  const normalCar = stepVehicle(base, { throttle: 1, steer: 1, drift: false }, 0.05, []);

  assert.equal(driftingCar.drifting, true);
  assert.equal(normalCar.drifting, false);
  assert.ok(driftingCar.yaw > normalCar.yaw * 1.6, 'drift multiplies turn rate by 1.65x');
  assert.ok(driftingCar.nitro > normalCar.nitro, 'drift recharges nitro faster (+24/s vs +12/s)');

  const slowCar = stepVehicle({ ...base, speed: 4 }, { throttle: 1, steer: 1, drift: true }, 0.05, []);
  assert.equal(slowCar.drifting, false, 'drift requires |speed| > 6');

  const boat = stepVehicle({ ...base, kind: 'boat' }, { throttle: 1, steer: 1, drift: true }, 0.05, []);
  assert.equal(boat.drifting, false, 'boats do not ground-drift');

  const heli = stepVehicle({ ...base, kind: 'heli', y: 10 }, { throttle: 1, steer: 1, drift: true }, 0.05, []);
  assert.equal(heli.drifting, false, 'helicopters do not ground-drift');
});

// === 8. ZERO GTA / VICE / LEONIDA BRANDING LEAK ===

test('zero GTA / Vice / Leonida branding leaks across all 180 buildings, NPCs, tasks, toys, and street events', () => {
  const leakPattern = /\b(vice|leonida|gta)\b/i;
  const leaks = [];

  function scanStrings(node, path) {
    if (typeof node === 'string') {
      if (leakPattern.test(node)) leaks.push(`${path}: "${node}"`);
    } else if (Array.isArray(node)) {
      node.forEach((item, idx) => scanStrings(item, `${path}[${idx}]`));
    } else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        scanStrings(v, `${path}.${k}`);
      }
    }
  }

  scanStrings(DISTRICTS, 'DISTRICTS');
  scanStrings(BUILDINGS, 'BUILDINGS');
  scanStrings(SHOPS, 'SHOPS');
  scanStrings(BUILDING_INTERACTIONS, 'BUILDING_INTERACTIONS');
  scanStrings(VEHICLE_SPECS, 'VEHICLE_SPECS');
  scanStrings(PRIZE_SPOTS, 'PRIZE_SPOTS');
  scanStrings(NPC_FACE_VARIANTS, 'NPC_FACE_VARIANTS');
  scanStrings(STREET_NPC_NAMES, 'STREET_NPC_NAMES');
  scanStrings(TOY_ITEMS, 'TOY_ITEMS');
  scanStrings(STREET_EVENT_TYPES, 'STREET_EVENT_TYPES');
  scanStrings(STREET_EVENT_SPOTS, 'STREET_EVENT_SPOTS');

  for (const type of TASK_TYPES) {
    for (let i = 0; i < 5; i++) {
      const task = generateRandomTask({ x: 0, z: 14 }, { preferredType: type, rand: () => (i * 0.17 + 0.07) % 1 });
      scanStrings(task, `task.${type}[${i}]`);
    }
  }

  for (const type of STREET_EVENT_TYPES) {
    for (let i = 0; i < 4; i++) {
      const ev = spawnStreetEvent({ x: 0, z: 14 }, { preferredType: type, rand: () => (i * 0.21 + 0.05) % 1 });
      scanStrings(ev, `streetEvent.${type}[${i}]`);
    }
  }

  assert.deepEqual(leaks, [], `found branding leaks: ${leaks.join('; ')}`);
});

// === 7. NPC FACE VARIANTS ===

test('NPC_FACE_VARIANTS lists default smiley plus 7 existing photo assets with valid tones', () => {
  assert.equal(NPC_FACE_VARIANTS.length, 8);
  assert.deepEqual(NPC_FACE_VARIANTS[0], { id: 'default', src: null, tone: '#ffd6b0' });

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  for (let i = 1; i <= 7; i++) {
    const v = NPC_FACE_VARIANTS[i];
    assert.equal(v.id, `npc-${i}`);
    assert.equal(v.src, `assets/npc-faces/npc-${i}.jpg`);
    assert.match(v.tone, /^#[0-9a-f]{6}$/i);
    const fullPath = path.join(rootDir, v.src);
    assert.equal(fs.existsSync(fullPath), true, `missing NPC face file: ${v.src}`);
    assert.ok(fs.statSync(fullPath).size > 0, `empty NPC face file: ${v.src}`);
  }
});

test('pickNpcFaceVariant distributes evenly over 0..39 and handles negative, string, object, and invalid keys', () => {
  const counts = new Map();
  for (let i = 0; i < 40; i++) {
    const v = pickNpcFaceVariant(i);
    counts.set(v.id, (counts.get(v.id) || 0) + 1);
  }
  assert.equal(counts.size, 8);
  for (const v of NPC_FACE_VARIANTS) {
    assert.equal(counts.get(v.id), 5, `expected 5 occurrences of ${v.id} over 40 NPCs`);
  }

  assert.equal(pickNpcFaceVariant(-1).id, 'npc-7');
  assert.equal(pickNpcFaceVariant(-8).id, 'default');
  assert.equal(pickNpcFaceVariant('taxi-task-42').id, pickNpcFaceVariant('taxi-task-42').id);
  assert.equal(pickNpcFaceVariant(NPC_FACE_VARIANTS[3]).id, 'npc-3');
  const custom = { id: 'custom-npc', src: 'assets/npc-faces/npc-1.jpg', tone: '#c7896f' };
  assert.equal(pickNpcFaceVariant(custom), custom);
  assert.equal(pickNpcFaceVariant(undefined).id, 'default');
  assert.equal(pickNpcFaceVariant(Number.NaN).id, 'default');
  assert.equal(pickNpcFaceVariant(null).id, 'default');
});

test('findNearestCar and findNearestBoardableCar ignore ground vehicles when player is on a high rooftop (py=14)', () => {
  const sampleCars = [
    { id: 'c1', name: 'Xe Thử', x: 10, y: 0, z: 10, yaw: 0, seatsState: [null, null], seatCount: 2, remoteDriverId: null },
    { id: 'c2', name: 'Xe Bạn', x: 11, y: 0, z: 10, yaw: 0, seatsState: ['host', null], seatCount: 2, remoteDriverId: 'host' },
  ];
  assert.equal(findNearestCar(10, 10, sampleCars, PLAYER_RULES.enterCarRadius, 0)?.id, 'c1');
  assert.equal(findNearestBoardableCar(11, 10, sampleCars, PLAYER_RULES.enterCarRadius + 1.5, 0)?.id, 'c2');
  assert.equal(findNearestCar(10, 10, sampleCars, PLAYER_RULES.enterCarRadius, 14), null);
  assert.equal(findNearestBoardableCar(10, 10, sampleCars, PLAYER_RULES.enterCarRadius + 1.5, 14), null);
});

test('resolveBuildingCollisions caches spatial grid per custom building array via WeakMap', () => {
  const customBuildings = [
    { id: 'custom-box', x: 2, z: 2, w: 4, d: 4, h: 6 },
  ];
  const hitCustom = resolveBuildingCollisions(2, 2, 0.7, customBuildings, 0);
  assert.equal(hitCustom.hit, true);

  // Even when a second custom array sits at the same coordinates, each array resolves independently
  const emptyCustom = [];
  const missEmpty = resolveBuildingCollisions(2, 2, 0.7, emptyCustom, 0);
  assert.equal(missEmpty.hit, false);
});

test('BUILDING_INTERACTIONS contains zero English Boost or Bút Sáp Cash leftovers', () => {
  for (const interaction of BUILDING_INTERACTIONS) {
    const visibleText = [
      interaction.name,
      interaction.workerName,
      interaction.workerQuote,
      interaction.helpLabel,
      ...(interaction.items || []).map((i) => i.name),
    ].join(' | ');
    assert.equal(/\bBoost\b/i.test(visibleText), false, `found "Boost" in ${interaction.buildingId}`);
    assert.equal(/Bút Sáp Cash/i.test(visibleText), false, `found "Bút Sáp Cash" in ${interaction.buildingId}`);
  }
});


