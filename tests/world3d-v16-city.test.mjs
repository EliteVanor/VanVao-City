// V_16: buildings face their street, civic stations with parked emergency vehicles, facade details,
// NPC jobs, police foot patrols and the full-screen prize-3 cinema.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS, SHOPS, WORLD, VEHICLE_SPECS, CIVIC_BUILDINGS, getBuildingInteraction, isWaterPoint,
  resolveBuildingCollisions, findInteriorBuilding, findNearestDoorBuilding, findNearestShop, createWorldPrizes,
} from '../js/world3d-logic.js?v=125';
import {
  localDims, localToWorld, worldToLocal, doorPoint, exitPose, buildingColliders, bayParkingSpots, bayWallSpans,
  roadSegments, faceRoadGap, FACING_YAW, NPC_JOBS, NPC_JOB_IDS, pickNpcJob, blockPatrolRoute, stepPatrol,
  prizeOpensCinema, STATION_KINDS,
} from '../js/world3d-city-logic.js?v=125';
import { facadePieces, groundFloorHeight, upperFloors, shade, hash01 } from '../js/world3d-facade-logic.js?v=125';
import { DEFAULT_REWARDS } from '../js/defaults.js?v=125';

const byId = (id) => BUILDINGS.find((b) => b.id === id);

test('local ↔ world transforms round-trip for every facing', () => {
  for (const facing of ['S', 'N', 'E', 'W']) {
    const b = { x: 10, z: -20, w: 18, d: 12, facing };
    for (const [lx, lz] of [[0, 0], [3, 4], [-5, 2.5], [1, -6]]) {
      const w = localToWorld(b, lx, lz);
      const back = worldToLocal(b, w.x, w.z);
      assert.ok(Math.abs(back.lx - lx) < 1e-9 && Math.abs(back.lz - lz) < 1e-9, `${facing} round trip`);
    }
  }
});

test('the door sits on the facing side and the exit pose looks out of it', () => {
  const b = { x: 0, z: 0, w: 20, d: 10 };
  const near = (p, x, z) => Math.abs(p.x - x) < 1e-9 && Math.abs(p.z - z) < 1e-9;
  assert.ok(near(doorPoint({ ...b, facing: 'S' }, 1), 0, 6));
  assert.ok(near(doorPoint({ ...b, facing: 'N' }, 1), 0, -6));
  assert.ok(near(doorPoint({ ...b, facing: 'E' }, 1), 11, 0));
  assert.ok(near(doorPoint({ ...b, facing: 'W' }, 1), -11, 0));
  for (const f of ['S', 'N', 'E', 'W']) {
    const pose = exitPose({ ...b, facing: f }, 2);
    // walking forward with this yaw moves away from the building center
    const nx = pose.x + Math.sin(pose.yaw);
    const nz = pose.z + Math.cos(pose.yaw);
    assert.ok(Math.hypot(nx, nz) > Math.hypot(pose.x, pose.z), `${f} exit faces out`);
  }
  // E/W swap the frontage and the depth
  assert.deepEqual(localDims({ ...b, facing: 'E' }), { lw: 10, ld: 20 });
});

test('buildings face many ways like a real city, and the hotel keeps facing south', () => {
  const counts = { S: 0, N: 0, E: 0, W: 0 };
  for (const b of BUILDINGS) counts[b.facing] += 1;
  for (const f of ['S', 'N', 'E', 'W']) assert.ok(counts[f] >= 15, `at least 15 buildings face ${f} (saw ${counts[f]})`);
  assert.ok(counts.S <= BUILDINGS.length * 0.5, 'no more than half face south');
  assert.equal(byId('hotel-meo').facing, 'S');
});

test('each turned building faces its nearest road when that road is close', () => {
  const segs = roadSegments(WORLD);
  let turned = 0;
  for (const b of BUILDINGS) {
    if (b.id === 'hotel-meo' || b.facing === 'S') continue;
    turned++;
    const mine = faceRoadGap(b, b.facing, segs);
    assert.ok(Number.isFinite(mine) && mine >= 2.4 && mine <= 34, `${b.id} faces a road (gap ${mine})`);
  }
  assert.ok(turned >= 60, `${turned} buildings turned toward a street`);
});

test('every door spot is on dry land, off the road and clear of other buildings', () => {
  for (const b of BUILDINGS) {
    const d = doorPoint(b, 1.6);
    assert.equal(isWaterPoint(d.x, d.z), false, `${b.id} door in water`);
    for (const o of BUILDINGS) {
      if (o === b) continue;
      const inside = d.x > o.x - o.w / 2 - 0.5 && d.x < o.x + o.w / 2 + 0.5 && d.z > o.z - o.d / 2 - 0.5 && d.z < o.z + o.d / 2 + 0.5;
      assert.equal(inside, false, `${b.id} door blocked by ${o.id}`);
    }
    const col = resolveBuildingCollisions(d.x, d.z, 0.5, BUILDINGS, 0);
    assert.equal(col.hit, false, `${b.id} door spot collides`);
  }
});

test('door prompts find every door-enterable building from its turned door', () => {
  for (const b of BUILDINGS) {
    if (!b.doorEnterable) continue;
    const d = doorPoint(b, 1.4);
    assert.equal(findNearestDoorBuilding(d.x, d.z, 0)?.id, b.id, `${b.id} door prompt`);
    const inter = getBuildingInteraction(b.id);
    assert.ok(Math.hypot(inter.doorPos.x - d.x, inter.doorPos.z - d.z) < 0.02, `${b.id} interaction door matches`);
  }
});

test('turned walk-in shops: walk through the front door to the counter, and the worker stands inside', () => {
  const turnedWalkIns = BUILDINGS.filter((b) => b.enterable && b.facing !== 'S');
  assert.ok(turnedWalkIns.length >= 4, 'several walk-in shops turned');
  for (const b of turnedWalkIns) {
    // step from outside the door to the middle of the room in small steps: never blocked
    const start = doorPoint(b, 2);
    let x = start.x;
    let z = start.z;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const tx = start.x + (b.x - start.x) * t;
      const tz = start.z + (b.z - start.z) * t;
      const col = resolveBuildingCollisions(tx, tz, 0.6, [b], 0);
      x = col.x; z = col.z;
      assert.ok(Math.hypot(col.x - tx, col.z - tz) < 0.01, `${b.id} blocked at t=${t.toFixed(2)}`);
    }
    assert.equal(findInteriorBuilding(x, z, 0)?.id, b.id);
    // the back wall is solid
    const backL = localToWorld(b, 0, -localDims(b).ld / 2);
    assert.equal(resolveBuildingCollisions(backL.x, backL.z, 0.6, [b], 0).hit, true, `${b.id} back wall`);
    const shop = SHOPS.find((s) => s.id === b.id);
    if (shop?.workerPos) {
      const wp = shop.workerPos;
      assert.ok(Math.abs(wp.x - b.x) < b.w / 2 && Math.abs(wp.z - b.z) < b.d / 2, `${b.id} worker inside`);
      assert.equal(wp.yaw, FACING_YAW[b.facing]);
      // standing at the counter, between the door and the worker, opens the shop
      assert.equal(findNearestShop((wp.x + b.x) / 2, (wp.z + b.z) / 2, 0, SHOPS)?.id, b.id);
    }
  }
});

test('civic stations exist with door interactions, and garage bays are open at the front', () => {
  for (const id of ['fire-station', 'police-west', 'police-uni', 'ambulance-115', 'gas-station', 'school-meo', 'school-park', 'post-office']) {
    const b = byId(id);
    assert.ok(b, `missing ${id}`);
    assert.equal(b.civic, CIVIC_BUILDINGS[id]);
    assert.ok(getBuildingInteraction(id)?.workerName, `${id} has an interaction`);
  }
  for (const b of BUILDINGS.filter((bb) => bb.bays)) {
    const { count, width, wall } = b.bays;
    const { lw } = localDims(b);
    assert.ok(count * width + (count + 1) * wall <= lw + 1e-9, `${b.id} bays fit the frontage`);
    // the walls never cover a bay opening
    for (const spot of bayParkingSpots(b)) {
      const loc = worldToLocal(b, spot.x, spot.z);
      for (const [a, c] of bayWallSpans(b)) {
        assert.ok(loc.lx - width / 2 >= c - 1e-6 || loc.lx + width / 2 <= a + 1e-6, `${b.id} bay overlaps a wall`);
      }
    }
    assert.ok(buildingColliders(b).length >= 3, `${b.id} has back block and walls`);
  }
});

test('fire trucks, ambulances and police cars park inside their station bays, nose out', () => {
  const parked = VEHICLE_SPECS.filter((v) => v.station);
  assert.equal(parked.filter((v) => v.firetruck).length, 2);
  assert.equal(parked.filter((v) => v.ambulance).length, 2);
  assert.equal(parked.filter((v) => v.police).length, 4);
  for (const v of parked) {
    const b = byId(v.station);
    assert.equal(v.parked, true);
    // inside the footprint
    assert.ok(Math.abs(v.x - b.x) < b.w / 2 && Math.abs(v.z - b.z) < b.d / 2, `${v.id} inside ${b.id}`);
    // the car body fits between the walls (vehicle collision radius 1.2)
    const col = resolveBuildingCollisions(v.x, v.z, 1.2, [b], 0);
    assert.equal(col.hit, false, `${v.id} clear of walls`);
    // driving forward leaves through the open front
    let x = v.x;
    let z = v.z;
    for (let k = 0; k < 20; k++) {
      x += Math.sin(v.yaw) * 0.5;
      z += Math.cos(v.yaw) * 0.5;
      const c = resolveBuildingCollisions(x, z, 1.2, [b], 0);
      assert.equal(c.hit, false, `${v.id} blocked while leaving at step ${k}`);
    }
  }
  const patrols = VEHICLE_SPECS.filter((v) => v.patrol);
  assert.equal(patrols.length, 2);
  for (const v of patrols) assert.ok(v.police && v.loop && !v.parked);
});

test('facade details stay on the building and scale with its floors', () => {
  let total = 0;
  for (const b of BUILDINGS) {
    const { solid, glow } = facadePieces(b);
    const { lw, ld } = localDims(b);
    total += solid.length + glow.length;
    assert.ok(solid.length >= 20, `${b.id} has facade detail (${solid.length})`);
    assert.ok(solid.length + glow.length <= 1200, `${b.id} piece budget`);
    for (const p of [...solid, ...glow]) {
      const [shape, x, y, z, sx, sy, sz] = p;
      assert.ok(['b', 'c', 'co', 'cx'].includes(shape));
      for (const v of [x, y, z, sx, sy, sz]) assert.ok(Number.isFinite(v), `${b.id} finite piece`);
      assert.ok(Math.abs(x) <= lw / 2 + 3.5 && Math.abs(z) <= ld / 2 + 3.5, `${b.id} piece near the walls (${x.toFixed(1)}, ${z.toFixed(1)})`);
      assert.ok(y >= -0.01 && y <= b.h + 12, `${b.id} piece height ${y}`);
    }
  }
  assert.ok(total / BUILDINGS.length > 150, 'buildings average well over 150 detail pieces');
  // taller buildings get more floors
  assert.ok(upperFloors({ h: 30, arch: 'art_deco' }) > upperFloors({ h: 12, arch: 'art_deco' }));
  assert.equal(groundFloorHeight({ enterable: true }), 5.4);
  assert.equal(shade('#808080', 1), '#808080');
  assert.ok(hash01(1, 2) >= 0 && hash01(1, 2) < 1);
  assert.equal(hash01(5, 6), hash01(5, 6));
});

test('facade layout reads the building style (balconies, fire escapes, curtain walls, lit windows)', () => {
  const count = (b, color) => facadePieces(b).solid.filter((p) => p[7] === color).length;
  const shop = BUILDINGS.find((b) => b.arch === 'shophouse' && b.h >= 11);
  const loft = BUILDINGS.find((b) => b.arch === 'loft' && b.h >= 12);
  const tower = BUILDINGS.find((b) => b.arch === 'glass_tower' && b.h >= 20);
  assert.ok(count(shop, '#26221f') >= 9, 'shophouse has iron balcony railings');
  assert.ok(count(loft, '#26221f') >= 10, 'loft has a fire escape');
  assert.ok(count(tower, '#eef5fa') >= 20, 'glass tower has curtain-wall mullions');
  const lit = BUILDINGS.reduce((n, b) => n + facadePieces(b).glow.length, 0);
  assert.ok(lit > 2000, `many windows light up at night (${lit})`);
});

test('NPC jobs: every job has an outfit and lines, and stations staff their own crew', () => {
  assert.ok(NPC_JOB_IDS.length >= 9);
  for (const id of ['police', 'firefighter', 'medic', 'worker', 'student', 'postman', 'chef', 'office', 'vendor', 'elder']) {
    const j = NPC_JOBS[id];
    assert.ok(j, `job ${id}`);
    assert.match(j.shirt, /^#[0-9a-f]{6}$/i);
    assert.ok(j.lines.length >= 3);
  }
  const fire = byId('fire-station');
  const police = byId('police-west');
  const school = byId('school-meo');
  const crew = (b) => Array.from({ length: 100 }, (_, i) => pickNpcJob({ nearBuilding: b, rand: i / 100 }));
  assert.ok(crew(fire).filter((j) => j === 'firefighter').length >= 80);
  assert.ok(crew(police).filter((j) => j === 'police').length >= 80);
  assert.ok(crew(school).filter((j) => j === 'student').length >= 80);
  // ordinary streets mix jobs and plain townsfolk
  const street = Array.from({ length: 100 }, (_, i) => pickNpcJob({ district: 'trung-tam', rand: i / 100 }));
  assert.ok(street.filter((j) => j === null).length >= 20);
  assert.ok(new Set(street.filter(Boolean)).size >= 4);
  // same input, same job (co-op players see the same city)
  assert.equal(pickNpcJob({ nearBuilding: fire, rand: 0.5 }), pickNpcJob({ nearBuilding: fire, rand: 0.5 }));
});

test('police foot patrols walk their whole beat and come back around', () => {
  const route = blockPatrolRoute(0, -112, 112, 0, 9.4);
  assert.deepEqual(route[0], [9.4, -102.6]);
  let st = { leg: 0, x: route[0][0], z: route[0][1] };
  const legs = new Set();
  const perimeter = 2 * ((112 - 18.8) + (112 - 18.8));
  for (let t = 0; t < perimeter / 2 - 0.25; t += 0.5) {
    st = stepPatrol(st, route, 2, 0.5);
    legs.add(st.leg);
    // always on the rectangle
    const onX = Math.abs(st.x - 9.4) < 1e-6 || Math.abs(st.x - 102.6) < 1e-6;
    const onZ = Math.abs(st.z + 102.6) < 1e-6 || Math.abs(st.z + 9.4) < 1e-6;
    assert.ok(onX || onZ, `patrol left the beat at (${st.x}, ${st.z})`);
  }
  assert.equal(legs.size, 4);
  assert.ok(Math.hypot(st.x - route[0][0], st.z - route[0][1]) < 1.5, 'back at the start after one lap');
});

test('only the third prize opens the full-screen cinema, with the bundled video', () => {
  const prizes = createWorldPrizes(DEFAULT_REWARDS);
  assert.deepEqual(prizes.map(prizeOpensCinema), [false, false, true]);
  assert.match(prizes[2].reward.videoSrc, /prize-1000\.mp4/);
  assert.equal(prizeOpensCinema({ index: 2, reward: { title: 'no video' } }), false);
  assert.equal(prizeOpensCinema(null), false);
});

test('station kinds list the vehicle each one parks', () => {
  assert.equal(STATION_KINDS.fire.vehicle, 'firetruck');
  assert.equal(STATION_KINDS.police.vehicle, 'police');
  assert.equal(STATION_KINDS.ambulance.vehicle, 'ambulance');
  assert.equal(STATION_KINDS.gas.vehicle, null);
});

test('V_17: facade pieces stay on their building (side-wall pieces are not turned twice)', () => {
  // Regression: pieces on the L/R walls had their size swapped AND were rotated by ±90°,
  // so floor bands and fins stuck out metres past the corners of every building.
  const margin = 3.0; // balconies, AC units and the school gate may stand a little proud
  for (const b of BUILDINGS) {
    const { lw, ld } = localDims(b);
    const { solid, glow } = facadePieces(b);
    for (const p of [...solid, ...glow]) {
      const [, x, , z, sx, , sz, , r = 0] = p;
      const c = Math.abs(Math.cos(r));
      const s = Math.abs(Math.sin(r));
      const ex = (sx * c + sz * s) / 2;
      const ez = (sx * s + sz * c) / 2;
      const over = Math.max(Math.abs(x) + ex - lw / 2, Math.abs(z) + ez - ld / 2);
      assert.ok(over <= margin, `${b.id} piece ${JSON.stringify(p)} sticks out ${over.toFixed(2)} m`);
    }
  }
});

test('V_17: vehicle camera sits behind the car (front in lookback) and a resting finger does not freeze it', async () => {
  const { vehicleCameraYaw, cameraFollowPaused } = await import('../js/world3d-logic.js?v=125');
  // camera position = player + (sin, cos)(yaw) * dist; the car drives along (sin, cos)(car.yaw)
  for (const carYaw of [0, 1.2, -2.5, Math.PI]) {
    const y = vehicleCameraYaw(carYaw, 'normal');
    const dot = Math.sin(y) * Math.sin(carYaw) + Math.cos(y) * Math.cos(carYaw);
    assert.ok(dot < -0.999, 'normal camera is behind the car');
    const f = vehicleCameraYaw(carYaw, 'lookback');
    assert.ok(Math.sin(f) * Math.sin(carYaw) + Math.cos(f) * Math.cos(carYaw) > 0.999, 'lookback camera is in front');
  }
  assert.equal(cameraFollowPaused({ dragging: false, touch: true, lastDragMoveAt: 9, now: 10 }), false);
  assert.equal(cameraFollowPaused({ dragging: true, touch: false, lastDragMoveAt: null, now: 10 }), true, 'mouse drag holds the view');
  assert.equal(cameraFollowPaused({ dragging: true, touch: true, lastDragMoveAt: 9.5, now: 10 }), true, 'a moving finger holds the view');
  assert.equal(cameraFollowPaused({ dragging: true, touch: true, lastDragMoveAt: 5, now: 10 }), false, 'a resting finger lets it follow');
  assert.equal(cameraFollowPaused({ dragging: true, touch: true, lastDragMoveAt: null, now: 10 }), false, 'a tap that never moved lets it follow');
});
