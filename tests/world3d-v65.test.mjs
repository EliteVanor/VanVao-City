// V_65: expanded 22x18x6.2 building interiors, 1-4 floors across all 180 buildings,
// furnished walk-in ground floors with stairs to Floor 2+, and all chairs sittable indoors & outdoors.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, SHOPS } from '../js/world3d-logic.js?v=107';
import {
  ROOM, INTERIOR_KINDS, interiorLayout, buildingFloorCount, buildingFloorsFor,
  buildingFloorLayout, floorRoomId, PLAYER_RADIUS,
} from '../js/world3d-interior-logic.js?v=107';
import {
  standUpPoint, findNearestWorldSpot, spotHud,
} from '../js/world3d-room-actions-logic.js?v=107';
import {
  walkInInteriorPlan, buildingExteriorSeats, propSeatsFor, streetCafeSeats,
  landmarkWorldSeats, createWorldSpotGrid, queryWorldSpotGrid,
} from '../js/world3d-seats-logic.js?v=107';
import { buildingColliders, localDims, worldToLocal } from '../js/world3d-city-logic.js?v=107';

test('V_65: ROOM shell is expanded to 22m x 18m x 6.2m with walk and exit bounds inside', () => {
  assert.equal(ROOM.halfW, 11);
  assert.equal(ROOM.halfD, 9);
  assert.equal(ROOM.height, 6.2);
  assert.deepEqual(ROOM.walk, { minX: -10, maxX: 10, minZ: -8, maxZ: 8 });
  assert.deepEqual(ROOM.exit, { x: 0, z: 7.4 });
  assert.ok(ROOM.exit.z < ROOM.walk.maxZ);
});

test('V_65: all 200 buildings map cleanly to 1-4 floors, walk-in buildings get 2+, hilltop-mansion stays 2 with karaoke', () => {
  assert.equal(BUILDINGS.length, 200);
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const b of BUILDINGS) {
    const n = buildingFloorCount(b);
    assert.ok(n >= 1 && n <= 4, `${b.id} floor count ${n}`);
    dist[n]++;
    const list = buildingFloorsFor(b);
    assert.equal(list.length, n, `${b.id} floor descriptors match floor count`);
    if (b.enterable) {
      assert.ok(n >= 2, `walk-in ${b.id} has at least 2 floors`);
    }
  }
  assert.ok(dist[2] > 100 && dist[3] >= 20 && dist[4] >= 10, `floor distribution ${JSON.stringify(dist)}`);
  const hm = BUILDINGS.find((b) => b.id === 'hilltop-mansion');
  assert.equal(buildingFloorCount(hm), 2);
  const hm2 = buildingFloorLayout(hm, 2);
  assert.equal(hm2.kind, 'karaoke');
  assert.equal(floorRoomId(hm.id, 2), 'hilltop-mansion#2');
});

test('V_65: middle floors on 3- and 4-story buildings carry both down and up staircases with valid toFloor', () => {
  const sample3 = BUILDINGS.find((b) => b.doorEnterable && buildingFloorCount(b) === 3);
  const sample4 = BUILDINGS.find((b) => b.doorEnterable && buildingFloorCount(b) === 4);
  assert.ok(sample3 && sample4);
  for (const b of [sample3, sample4]) {
    const total = buildingFloorCount(b);
    for (let floor = 1; floor <= total; floor++) {
      const L = buildingFloorLayout(b, floor);
      const st = L.spots.filter((s) => s.type === 'stairs');
      const down = st.filter((s) => s.dir === 'down');
      const up = st.filter((s) => s.dir === 'up');
      assert.equal(down.length, floor > 1 ? 1 : 0, `${b.id} f${floor} down stairs`);
      assert.equal(up.length, floor < total ? 1 : 0, `${b.id} f${floor} up stairs`);
      if (down.length) {
        assert.equal(down[0].toFloor, floor - 1);
        assert.equal(spotHud(down[0]).label, `Xuống tầng ${floor - 1}`);
      }
      if (up.length) {
        assert.equal(up[0].toFloor, floor + 1);
        assert.equal(spotHud(up[0]).label, `Lên tầng ${floor + 1}`);
      }
    }
  }
});

test('V_65: all 34 interior kinds have >= 2 sittable seats and every spot stands up cleanly', () => {
  const kinds = Object.keys(INTERIOR_KINDS);
  assert.equal(kinds.length, 34);
  for (const kind of kinds) {
    const L = interiorLayout(kind, 7);
    const sits = L.spots.filter((s) => s.type === 'sit');
    assert.ok(sits.length >= 2, `${kind} has only ${sits.length} sit spots`);
    for (const s of L.spots) {
      const p = standUpPoint(s, L.colliders);
      assert.ok(p.x >= ROOM.walk.minX && p.x <= ROOM.walk.maxX && p.z >= ROOM.walk.minZ && p.z <= ROOM.walk.maxZ);
      for (const c of L.colliders) {
        const nx = Math.max(c.minX, Math.min(c.maxX, p.x));
        const nz = Math.max(c.minZ, Math.min(c.maxZ, p.z));
        assert.ok(Math.hypot(p.x - nx, p.z - nz) >= PLAYER_RADIUS - 0.02, `${kind} standUp inside furniture`);
      }
    }
  }
});

test('V_65: all 12 walk-in buildings get themed ground-floor furnishings, >= 2 sittable seats, stairs to Floor 2, and clear doorway/counter', () => {
  const walkIns = BUILDINGS.filter((b) => b.enterable && !b.doorEnterable);
  assert.equal(walkIns.length, 12);
  for (const b of walkIns) {
    const plan = walkInInteriorPlan(b);
    assert.ok(plan, `${b.id} has walk-in plan`);
    assert.ok(plan.boxes.length >= 8, `${b.id} has furnishings`);
    const sits = plan.spots.filter((s) => s.type === 'sit');
    const stairs = plan.spots.filter((s) => s.type === 'stairs');
    assert.ok(sits.length >= 2, `${b.id} has >= 2 sittable seats`);
    assert.equal(stairs.length, 1, `${b.id} has 1 staircase to Floor 2`);
    assert.equal(stairs[0].toFloor, 2);
    assert.equal(stairs[0].buildingId, b.id);
    // Keep doorway entrance lane (|lx| < 1.8, lz near front wall) clear of furniture boxes
    const { lw, ld } = localDims(b);
    for (const bx of plan.boxes) {
      if (bx.ly < 0.3) continue; // ignore flat rug
      const inDoorLane = Math.abs(bx.lx) - bx.w / 2 < 1.5 && bx.lz + bx.d / 2 > ld / 2 - 2.0;
      assert.ok(!inDoorLane, `${b.id} box at (${bx.lx},${bx.lz}) blocks doorway`);
    }
    // Stairs spot lies inside the building footprint
    const sl = worldToLocal(b, stairs[0].x, stairs[0].z);
    assert.ok(Math.abs(sl.lx) < lw / 2 && Math.abs(sl.lz) < ld / 2, `${b.id} stairs spot inside room`);
    // Shop workerPos remains unobstructed by wall colliders
    const shop = SHOPS.find((s) => s.id === b.id);
    if (shop?.workerPos) {
      const cols = buildingColliders(b);
      assert.ok(cols.every((c) => !(shop.workerPos.x > c.minX && shop.workerPos.x < c.maxX && shop.workerPos.z > c.minZ && shop.workerPos.z < c.maxZ)));
    }
  }
});

test('V_65: outdoor seats cover benches, patios, kiosks, umbrella loungers, sidewalk plastic stools, gym bench, bleachers, and rooftops', () => {
  for (const kind of ['bench', 'patio', 'kiosk', 'umbrella']) {
    const seats = propSeatsFor(kind, 10, 20, 0.5, { down: false });
    assert.equal(seats.length, 2, `${kind} generates 2 seats`);
    assert.ok(seats.every((s) => s.type === 'sit' && s.label && Number.isFinite(s.x) && Number.isFinite(s.z)));
  }
  const cafes = streetCafeSeats({ x: 30, z: 40, yaw: 0, stools: 4 }, { down: false });
  assert.equal(cafes.length, 4);
  const landmarks = landmarkWorldSeats();
  assert.equal(landmarks.length, 1 + 2 * 3 * 5); // 1 beach gym bench + 30 stadium bleacher seats
  const poolB = BUILDINGS.find((b) => b.roofFeature === 'pool' && b.id !== 'hotel-meo');
  const gardenB = BUILDINGS.find((b) => b.roofFeature === 'garden' && b.id !== 'hotel-meo');
  const patioB = BUILDINGS.find((b) => b.hasPatio && b.id !== 'hotel-meo');
  assert.ok(buildingExteriorSeats(poolB).some((s) => s.recline && s.y > poolB.h));
  assert.ok(buildingExteriorSeats(gardenB).some((s) => s.y > gardenB.h));
  assert.ok(buildingExteriorSeats(patioB).length >= 2);
});

test('V_65: world spot spatial grid filters vertically by maxDy and skips smashed props', () => {
  const intact = { down: false };
  const smashed = { down: true };
  const spots = [
    { type: 'sit', x: 10, y: 0.6, z: 10, groundY: 0, prop: smashed, label: 'down' },
    { type: 'sit', x: 10.5, y: 12.4, z: 10, groundY: 12, prop: intact, label: 'roof' },
    { type: 'sit', x: 11.2, y: 0.6, z: 10, groundY: 0, prop: intact, label: 'ground' },
  ];
  assert.equal(findNearestWorldSpot(spots, 10, 0, 10, 2.3, 1.4)?.label, 'ground');
  const grid = createWorldSpotGrid(spots, 16);
  assert.equal(queryWorldSpotGrid(grid, 10, 0, 10, 2.3, 1.4)?.label, 'ground');
  assert.equal(queryWorldSpotGrid(grid, 10, 12, 10, 2.3, 1.4)?.label, 'roof');
  assert.equal(queryWorldSpotGrid(grid, 500, 0, 500, 2.3, 1.4), null);
});
