// V_21: right-hand traffic, scooters, drivers never culled, gift balloon on foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRAFFIC_LOOP_CENTERS, LANE_OFFSETS, laneLoop, trafficLane, trafficLanes, nearestLaneEntry, detailItemMoved,
} from '../js/world3d-city-logic.js?v=137';
import { WORLD, VEHICLE_SPECS, PLAYER_RULES, vehicleGetsNpcDriver, kneeBend, seatedRootY, SEAT_FIT } from '../js/world3d-logic.js?v=137';
import {
  spawnPresentBalloon, stepPresentBalloon, stepBalloonGroundHold, BALLOON_GROUND_POP,
} from '../js/world3d-activities-logic.js?v=137';

/** Signed side of a lane segment against the middle of its road: + is right of travel. */
function laneSideOffset([ax, az], [bx, bz], roadsX, roadsZ) {
  const near = (v, list) => list.reduce((best, c) => (Math.abs(c - v) < Math.abs(best - v) ? c : best));
  return Math.abs(bx - ax) < 1e-6 ? (ax - near(ax, roadsX)) * -Math.sign(bz - az) : (az - near(az, roadsZ)) * Math.sign(bx - ax);
}

test('every traffic segment drives on the right half of its road (Vietnam drives on the right)', () => {
  for (const kind of ['car', 'bike']) {
    const want = kind === 'bike' ? LANE_OFFSETS.bike : LANE_OFFSETS.car;
    for (const [name, pts] of Object.entries(trafficLanes(kind))) {
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length];
        const off = laneSideOffset(a, b, WORLD.roadsX, WORLD.roadsZ);
        assert.ok(Math.abs(off - want) < 1e-9, `${kind} ${name} segment ${i} is ${off} m from the centre (want +${want})`);
        assert.ok(off < WORLD.roadWidth / 2 - 1, `${kind} ${name} segment ${i} stays on the road`);
      });
    }
  }
});

test('lanes follow the loop direction: the same road both ways uses opposite sides', () => {
  const a = trafficLane('innerCW');
  const b = trafficLane('hotelLoop'); // the same block, driven the other way round
  assert.notDeepEqual(a, b);
  // laneLoop works on any right-angle loop, both turning directions
  const cw = laneLoop([[0, 0], [10, 0], [10, 10], [0, 10]], 1);
  assert.deepEqual(cw[0], [1, 1]); // this loop turns right, so the right-hand lane is on its inside
  const ccw = laneLoop([[0, 0], [0, 10], [10, 10], [10, 0]], 1);
  assert.deepEqual(ccw[0], [-1, -1]); // the other way round it is on the outside
  assert.equal(trafficLane('nope'), null);
  assert.equal(Object.keys(TRAFFIC_LOOP_CENTERS).length, 13); // V_64: +3 southern loops, V_80: bus line, V_137: +2 southern loops
});

test('a car joins the nearest lane on its own side, facing along it', () => {
  const lanes = trafficLanes('car');
  const e = nearestLaneEntry({ outerCCW: lanes.outerCCW }, -108.5, 24); // red coupe spawn
  assert.ok(e.d < 1, `close to the lane (${e.d})`);
  const pts = lanes.outerCCW;
  const next = pts[e.waypointIdx];
  const heading = Math.atan2(next[0] - e.pt[0], next[1] - e.pt[1]);
  assert.ok(Math.abs(Math.atan2(Math.sin(heading - e.yaw), Math.cos(heading - e.yaw))) < 1e-6, 'yaw points at the next corner');
});

test('scooters ride the road edge with a rider; every AI ground vehicle gets a driver', () => {
  const scooters = VEHICLE_SPECS.filter((v) => v.scooter);
  assert.equal(scooters.length, 13); // V_21: 4, V_56: +6, V_64: +2, V_137: +1 Vietnamese scooters
  for (const s of scooters) {
    assert.equal(s.kind, 'bike');
    assert.ok(trafficLane(s.loop, 'bike'), `${s.id} has a bike lane`);
    assert.ok(vehicleGetsNpcDriver({ ...s, ai: true }), `${s.id} gets a rider`);
  }
});

test('a statically culled object that moved leaves the cull list (drivers showed as wire frames)', () => {
  const item = { mx: 10, mz: 20 };
  assert.equal(detailItemMoved(item, 10.2, 20.1), false);
  assert.equal(detailItemMoved(item, 40, 20), true);
});

test('gift balloon: a plain jump cannot reach it, standing in the ring for 1 s pops it', () => {
  const apex = PLAYER_RULES.jumpVel ** 2 / (2 * PLAYER_RULES.gravity);
  assert.ok(apex < 2.4, 'the old jump-to-pop rule was out of reach');
  let st = spawnPresentBalloon({ x: 0, y: 0, z: 0 }, () => 0.3);
  const b = st.balloon;
  const feet = { x: b.x + 1, y: 0, z: b.z };
  let res = stepBalloonGroundHold(st, feet, 0.5);
  assert.equal(res.popped, false);
  assert.ok(Math.abs(res.progress - 0.5) < 1e-9);
  // it barely drifts while you stand there
  const moved = stepPresentBalloon(res.state, 1);
  const speed = Math.hypot(b.vx, b.vz);
  assert.ok(Math.hypot(moved.balloon.x - b.x, moved.balloon.z - b.z) < speed * 0.3);
  res = stepBalloonGroundHold(res.state, feet, 0.55);
  assert.equal(res.popped, true);
  assert.ok(res.reward >= 80);
  assert.equal(res.state.active, false);
});

test('gift balloon: stepping out drains progress; cars and high feet do not count', () => {
  const st = spawnPresentBalloon({ x: 0, y: 0, z: 0 }, () => 0.3);
  const b = st.balloon;
  let res = stepBalloonGroundHold(st, { x: b.x, y: 0, z: b.z }, 0.6);
  res = stepBalloonGroundHold(res.state, { x: b.x + BALLOON_GROUND_POP.radius + 1, y: 0, z: b.z }, 0.2);
  assert.ok(res.progress < 0.6 && res.progress > 0);
  const car = stepBalloonGroundHold(st, { x: b.x, y: 0, z: b.z, inVehicle: true }, 2);
  assert.equal(car.popped, false);
  const roof = stepBalloonGroundHold(st, { x: b.x, y: 8, z: b.z }, 2);
  assert.equal(roof.popped, false);
});

test('phones skip far vehicles and build facade kits closer than desktops', async () => {
  const { VIEWS } = await import('../js/world3d-view-logic.js?v=137');
  assert.ok(VIEWS.phone.cars < VIEWS.smooth.cars);
  assert.ok(VIEWS.phone.near < VIEWS.smooth.near);
  for (const v of Object.values(VIEWS)) assert.ok(v.near + 40 < v.drop, 'kits are freed only after a gap (no thrash)');
});

test('phone fog ends inside the far clip, and the shrunken sky dome fits too', async () => {
  const { VIEWS, fogForView } = await import('../js/world3d-view-logic.js?v=137');
  for (const [n, f] of [[280, 1180], [260, 1120], [155, 660], [220, 980]]) {
    for (const id of ['phone', 'light', 'smooth']) {
      const fog = fogForView(n, f, VIEWS[id]);
      assert.ok(fog.far <= VIEWS[id].far - 20, `${id}: fog ${fog.far} ends before the far clip`);
      assert.ok(fog.near < fog.far);
    }
    assert.deepEqual(fogForView(n, f, VIEWS.nice), { near: n, far: f });
  }
  for (const v of Object.values(VIEWS)) assert.ok(960 * v.sky < v.far, 'sky dome stays inside the far clip');
});

// ---------- room actions ----------
import { INTERIOR_KINDS, interiorLayout, ROOM, PLAYER_RADIUS } from '../js/world3d-interior-logic.js?v=137';
import {
  ROOM_GAMES, ROOM_FUN, ROOM_ACTION_RULES, roomSpots, nearestRoomSpot, standUpPoint, stepRest,
  createTimingGame, stepTimingGame, pressTimingGame, TIMING_GAME,
} from '../js/world3d-room-actions-logic.js?v=137';

/** Walkable 0.25 m cells reachable from the exit mat (circle of PLAYER_RADIUS against the colliders). */
function reachableCells(colliders) {
  const step = 0.25;
  const free = (x, z) => x >= ROOM.walk.minX && x <= ROOM.walk.maxX && z >= ROOM.walk.minZ && z <= ROOM.walk.maxZ
    && colliders.every((c) => {
      const nx = Math.max(c.minX, Math.min(c.maxX, x));
      const nz = Math.max(c.minZ, Math.min(c.maxZ, z));
      return Math.hypot(x - nx, z - nz) >= PLAYER_RADIUS;
    });
  const key = (i, j) => `${i},${j}`;
  const start = [Math.round(ROOM.exit.x / step), Math.round(ROOM.exit.z / step)];
  const seen = new Set([key(...start)]);
  const out = [];
  const queue = [start];
  while (queue.length) {
    const [i, j] = queue.pop();
    out.push([i * step, j * step]);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di; const nj = j + dj;
      if (seen.has(key(ni, nj)) || !free(ni * step, nj * step)) continue;
      seen.add(key(ni, nj));
      queue.push([ni, nj]);
    }
  }
  return out;
}

test('every interior kind has a game, a fun spot and text in Vietnamese', () => {
  for (const kind of Object.keys(INTERIOR_KINDS)) {
    assert.ok(ROOM_GAMES[kind], `${kind} has a timing game`);
    assert.ok(ROOM_FUN[kind], `${kind} has a fun spot line`);
    const spots = roomSpots(interiorLayout(kind, 11));
    assert.equal(spots.filter((s) => s.type === 'fun').length, 1, `${kind} has one fun spot`);
  }
});

test('every seat, bed and fun spot can be reached on foot from the door, in full and lite layouts', () => {
  for (const kind of Object.keys(INTERIOR_KINDS)) {
    for (const seed of [3, 4242]) {
      for (const lite of [false, true]) {
        const L = interiorLayout(kind, seed, { lite });
        const cells = reachableCells(L.colliders);
        for (const s of roomSpots(L)) {
          const near = cells.some(([x, z]) => Math.hypot(x - s.x, z - s.z) <= ROOM_ACTION_RULES.reach - 0.1);
          assert.ok(near, `${kind}/${seed}${lite ? '/lite' : ''} ${s.type} at (${s.x.toFixed(2)}, ${s.z.toFixed(2)}) is out of reach`);
        }
      }
    }
  }
});

test('standing up puts you outside the furniture and inside the room', () => {
  for (const kind of Object.keys(INTERIOR_KINDS)) {
    const L = interiorLayout(kind, 5);
    for (const s of L.spots) {
      const p = standUpPoint(s, L.colliders);
      assert.ok(p.x >= ROOM.walk.minX && p.x <= ROOM.walk.maxX && p.z >= ROOM.walk.minZ && p.z <= ROOM.walk.maxZ);
      for (const c of L.colliders) {
        const nx = Math.max(c.minX, Math.min(c.maxX, p.x));
        const nz = Math.max(c.minZ, Math.min(c.maxZ, p.z));
        assert.ok(Math.hypot(p.x - nx, p.z - nz) >= PLAYER_RADIUS - 0.02, `${kind}: stood up inside furniture`);
      }
    }
  }
});

test('the nearest spot wins, and nothing shows past the reach', () => {
  const spots = [{ type: 'sit', x: 0, z: 0 }, { type: 'fun', x: 1, z: 0 }];
  assert.equal(nearestRoomSpot(spots, 0.8, 0).type, 'fun');
  assert.equal(nearestRoomSpot(spots, 5, 5), null);
  // a chair right next to the fun spot does not hide it
  // a bed reaches further (its spot is in its middle): from the foot end 1.45 m away
  assert.equal(nearestRoomSpot([{ type: 'sleep', x: 0, z: 0 }], 1.45, 0)?.type, 'sleep');
  const crowded = [{ type: 'sit', x: 0, z: 0 }, { type: 'fun', x: 0.6, z: 0 }];
  assert.equal(nearestRoomSpot(crowded, 0.1, 0).type, 'fun');
});

test('resting gives the buff once after 3 s, more for a nap, nothing while the room cools down', () => {
  let r = stepRest(null, 2);
  assert.equal(r.buffS, 0);
  r = stepRest(r, 1.2);
  assert.equal(r.buffS, ROOM_ACTION_RULES.restBuffS);
  r = stepRest(r, 10);
  assert.equal(r.buffS, 0, 'once per sit');
  assert.equal(stepRest(null, 5, { sleeping: true }).buffS, ROOM_ACTION_RULES.sleepBuffS);
  assert.equal(stepRest(null, 5, { cooldownLeft: 3 }).buffS, 0);
});

test('timing game: hits inside the zone, three rounds, reward by hits', () => {
  let g = createTimingGame('gym', 9);
  assert.equal(g.verb, 'Nâng tạ');
  // Perfect play: put the marker on the zone centre every round.
  for (let i = 0; i < TIMING_GAME.rounds; i++) g = pressTimingGame({ ...g, pos: g.zone.c });
  assert.equal(g.done, true);
  assert.equal(g.hits, 3);
  assert.equal(g.reward, TIMING_GAME.rewards[3]);
  // All misses: press at the far end from the zone.
  let m = createTimingGame('bakery', 9);
  for (let i = 0; i < TIMING_GAME.rounds; i++) m = pressTimingGame({ ...m, pos: m.zone.c > 0.5 ? 0 : 1 });
  assert.equal(m.hits, 0);
  assert.equal(m.reward, TIMING_GAME.rewards[0]);
  assert.equal(createTimingGame('nope').verb, ROOM_GAMES.shop[0]);
});

test('timing game marker bounces inside the bar and zones stay inside it', () => {
  let g = createTimingGame('cafe', 1);
  for (let i = 0; i < 200; i++) {
    g = stepTimingGame(g, 0.07);
    assert.ok(g.pos >= 0 && g.pos <= 1);
  }
  for (let seed = 0; seed < 50; seed++) {
    let h = createTimingGame('cafe', seed);
    for (let r = 0; r < TIMING_GAME.rounds; r++) {
      assert.ok(h.zone.c - h.zone.w / 2 >= 0 && h.zone.c + h.zone.w / 2 <= 1, `zone inside the bar (seed ${seed})`);
      h = pressTimingGame(h);
    }
  }
});

test('co-op: a friend sitting or napping in a room shows that pose; junk values are dropped', async () => {
  const { remotePose } = await import('../js/world3d-logic.js?v=137');
  assert.equal(remotePose({ roomPose: 'sit' }), 'sit');
  assert.equal(remotePose({ roomPose: 'sleep' }), 'sleep');
  assert.equal(remotePose({ roomPose: 'fly' }), 'walk');
  assert.equal(remotePose({ inCarId: 'taxi', roomPose: 'sit' }), 'seat');
});

test('seats face into the room, and chairs at tables, desks and nail stations face their furniture', () => {
  const inside = (c, x, z, pad) => x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad;
  for (const kind of Object.keys(INTERIOR_KINDS)) {
    const L = interiorLayout(kind, 21);
    for (const s of L.spots.filter((p) => p.type === 'sit')) {
      const ax = s.x + Math.sin(s.yaw) * 0.6;
      const az = s.z + Math.cos(s.yaw) * 0.6;
      assert.ok(Math.abs(ax) < ROOM.halfW - 0.05 && Math.abs(az) < ROOM.halfD - 0.05,
        `${kind}: seat at (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) faces the wall`);
    }
  }
  let checked = 0;
  for (const kind of Object.keys(INTERIOR_KINDS)) {
    const L = interiorLayout(kind, 21);
    const chairs = L.spots.filter((p) => p.type === 'sit');
    checked += chairs.length;
    for (const s of chairs) {
      const others = L.colliders.filter((c) => !inside(c, s.x, s.z, 0));
      const ahead = L.colliders.some((c) => inside(c, s.x + Math.sin(s.yaw) * 0.7, s.z + Math.cos(s.yaw) * 0.7, 0.15));
      const behind = others.some((c) => inside(c, s.x - Math.sin(s.yaw) * 0.7, s.z - Math.cos(s.yaw) * 0.7, 0.15));
      assert.ok(ahead || !behind, `${kind}: chair at (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) has its back to its table`);
    }
  }
  assert.ok(checked > 50, `checked ${checked} low seats`);
});

test('knees: straight when standing, shin hangs down when seated, continuous in between', () => {
  assert.equal(kneeBend(0), 0);
  assert.ok(Math.abs(kneeBend(-Math.PI / 2) - Math.PI / 2) < 1e-9, 'seated thigh flat, shin vertical');
  assert.ok(kneeBend(0.5) > 0.3, 'a leg swung back lifts its heel');
  assert.ok(kneeBend(-0.4) < 0.15, 'a forward step stays nearly straight');
  for (let a = -1.6; a < 1.4; a += 0.01) {
    assert.ok(Math.abs(kneeBend(a + 0.01) - kneeBend(a)) < 0.03, `no pop near ${a.toFixed(2)}`);
    assert.ok(kneeBend(a) >= 0 && kneeBend(a) <= Math.PI / 2 + 1e-9);
  }
  assert.equal(kneeBend(NaN), 0);
});

test('a seated body rests its thighs on the seat, and its feet near the floor on a chair', () => {
  for (const seat of [0.3, 0.45, 0.5, 0.95]) {
    const thighBottom = seatedRootY(seat) + SEAT_FIT.hipY - SEAT_FIT.thighHalf;
    assert.ok(Math.abs(thighBottom - seat) < 1e-9);
  }
  // Chair (0.45): knee at hip height, then shin 0.32 + shoe 0.21 down to the sole.
  const footY = seatedRootY(0.45) + SEAT_FIT.hipY - 0.32 - 0.21;
  assert.ok(footY > -0.05 && footY < 0.12, `feet at ${footY.toFixed(2)} m`);
});

// ---------- multi-floor ----------
import { UPPER_FLOORS, buildingFloorLayout, buildingFloorCount, floorRoomId, STAIRS } from '../js/world3d-interior-logic.js?v=137';
import { BUILDINGS } from '../js/world3d-logic.js?v=137';

test('multi-floor buildings: stairs on every floor, reachable, clear of furniture', () => {
  assert.ok(Object.keys(UPPER_FLOORS).length >= 5);
  for (const id of Object.keys(UPPER_FLOORS)) {
    const b = BUILDINGS.find((x) => x.id === id);
    assert.ok(b && b.doorEnterable, `${id} is an enterable building`);
    const total = buildingFloorCount(b);
    assert.ok(total >= 2, `${id} has at least 2 floors`);
    for (let floor = 1; floor <= total; floor++) {
      for (const lite of [false, true]) {
        const L = buildingFloorLayout(b, floor, { lite });
        assert.equal(L.floor, floor);
        assert.ok(L.stairs, `${id} floor ${floor} has stairs`);
        const st = L.spots.filter((s) => s.type === 'stairs');
        const want = (floor > 1 ? 1 : 0) + (floor < total ? 1 : 0);
        assert.equal(st.length, want, `${id} floor ${floor}/${total} has ${want} stairs spot(s)`);
        const cells = reachableCells(L.colliders);
        for (const s of st) {
          assert.ok(cells.some(([x, z]) => Math.hypot(x - s.x, z - s.z) <= 0.6), `${id} floor ${floor} ${s.dir} stairs reachable from the door`);
          assert.ok(L.colliders.every((c) => !(s.x > c.minX && s.x < c.maxX && s.z > c.minZ && s.z < c.maxZ)));
        }
        // The stairs colliders are appended last; none overlap furniture colliders.
        const stCols = L.colliders.slice(-want);
        const furnCols = L.colliders.slice(0, -want);
        for (const sc of stCols) {
          for (const c of furnCols) {
            const hit = c.minX < sc.maxX && c.maxX > sc.minX && c.minZ < sc.maxZ && c.maxZ > sc.minZ;
            assert.ok(!hit, `${id} floor ${floor}: stairs overlap furniture`);
          }
        }
      }
      assert.equal(floorRoomId(id, floor), floor === 1 ? id : `${id}#${floor}`);
    }
  }
  // A one-floor building gets no stairs.
  const plain = BUILDINGS.find((x) => x.doorEnterable && buildingFloorCount(x) === 1);
  assert.ok(plain, 'at least one single-floor door-enterable building exists');
  assert.equal(buildingFloorLayout(plain, 1).stairs, null);
  assert.ok(STAIRS.rise * STAIRS.steps < 2.5);
});

test('spot HUD: every spot type has an emoji, a label and a verb', async () => {
  const { spotHud } = await import('../js/world3d-room-actions-logic.js?v=137');
  assert.equal(spotHud(null), null);
  for (const sp of [{ type: 'sit' }, { type: 'sleep' }, { type: 'fun' }, { type: 'stairs', dir: 'up' }, { type: 'stairs', dir: 'down' }]) {
    const h = spotHud(sp, 'cafe');
    assert.ok(h.emoji && h.label && h.verb, JSON.stringify(sp));
  }
  assert.notEqual(spotHud({ type: 'stairs', dir: 'up' }).emoji, spotHud({ type: 'stairs', dir: 'down' }).emoji);
});

test('a cat visits after you sit a while: waits, walks in from the door, pays once, settles beside you', async () => {
  const { stepCatVisit, CAT_VISIT, catVisitTarget } = await import('../js/world3d-room-actions-logic.js?v=137');
  for (const kind of ['cafe', 'hotel', 'dorm', 'home']) {
    const L = interiorLayout(kind, 5);
    for (const spot of L.spots.filter((s) => s.type === 'sit' || s.type === 'sleep').slice(0, 4)) {
      let st = null; let rewards = 0; let walked = false;
      for (let i = 0; i < 200; i++) {
        st = stepCatVisit(st, 0.05, spot, L.colliders);
        if (st.reward) rewards++;
        if (st.phase === 'walk') walked = true;
        if (i < Math.floor(CAT_VISIT.waitS / 0.05) - 1) assert.equal(st.phase, 'wait');
      }
      assert.ok(walked);
      assert.equal(st.phase, 'stay');
      assert.equal(rewards, 1, 'pays out once');
      const tgt = catVisitTarget(spot, L.colliders);
      assert.ok(Math.hypot(st.x - tgt.x, st.z - tgt.z) < 1e-9);
      assert.ok(Math.hypot(tgt.x - spot.x, tgt.z - spot.z) < 1.6, `${kind}: the cat settles near you`);
      if (spot.type === 'sit') {
        assert.ok(Math.abs(tgt.x) <= ROOM.walk.maxX && Math.abs(tgt.z) <= ROOM.walk.maxZ);
      } else {
        assert.ok(tgt.y > 0.5, 'on the bed');
      }
    }
  }
});

test('lying down: head on the pillow, whole body inside the room, on every bed', async () => {
  const { lyingRoot, LIE_FIT } = await import('../js/world3d-logic.js?v=137');
  let beds = 0;
  for (const kind of Object.keys(INTERIOR_KINDS)) {
    for (const seed of [5, 4242]) {
      for (const s of interiorLayout(kind, seed).spots.filter((p) => p.type === 'sleep')) {
        beds++;
        assert.ok(Number.isFinite(s.hx) && Number.isFinite(s.hz), `${kind}: bed spot knows its pillow`);
        const L = interiorLayout(kind, seed);
        const r = lyingRoot(s);
        const f = [Math.sin(s.yaw), Math.cos(s.yaw)];
        // The head is on the pillow end and its top stops short of the headboard (0.05 m from the bed's end).
        const bedEnd = [s.hx - f[0] * 0.3, s.hz - f[1] * 0.3];
        const top = [r.head.x - f[0] * LIE_FIT.headHalf * r.scale, r.head.z - f[1] * LIE_FIT.headHalf * r.scale];
        const along = (top[0] - bedEnd[0]) * f[0] + (top[1] - bedEnd[1]) * f[1];
        assert.ok(along >= 0.1 - 1e-9, `${kind}: head top ${along.toFixed(2)} m from the bed end (headboard is 0.1)`);
        // Head top and feet stay inside the walls; the feet end in no other furniture.
        for (const [x, z, what] of [[top[0], top[1], 'head'], [r.feet.x, r.feet.z, 'feet']]) {
          assert.ok(Math.abs(x) < ROOM.halfW - 0.05 && Math.abs(z) < ROOM.halfD - 0.05,
            `${kind}/${seed}: ${what} at (${x.toFixed(2)}, ${z.toFixed(2)}) goes into the wall`);
        }
        const inBox = (c, x, z) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ;
        const others = L.colliders.filter((c) => !inBox(c, s.x, s.z));
        assert.ok(!others.some((c) => inBox(c, r.feet.x, r.feet.z)), `${kind}/${seed}: feet go into furniture`);
        // The back rests on the mattress.
        assert.ok(Math.abs(r.y - LIE_FIT.backHalf * r.scale - LIE_FIT.mattressTop) < 1e-9);
        // Head top to feet fits on the bed, within 0.2 m past its foot end.
        const footEnd = [bedEnd[0] + f[0] * s.len, bedEnd[1] + f[1] * s.len];
        const past = (r.feet.x - footEnd[0]) * f[0] + (r.feet.z - footEnd[1]) * f[1];
        assert.ok(past < 0.2, `${kind}: feet ${past.toFixed(2)} m past the foot of the bed`);
      }
    }
  }
  assert.ok(beds >= 10, `checked ${beds} beds`);
});

test('lying down: legs lie flat on the mattress, knees straight', async () => {
  const { LIE_FIT } = await import('../js/world3d-logic.js?v=137');
  assert.equal(LIE_FIT.legs, 0, 'hips straight, so the legs lie along the bed');
  assert.equal(kneeBend(LIE_FIT.legs), 0, 'knees straight');
});
