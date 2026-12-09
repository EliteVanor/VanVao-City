// V_21: right-hand traffic, scooters, drivers never culled, gift balloon on foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRAFFIC_LOOP_CENTERS, LANE_OFFSETS, laneLoop, trafficLane, trafficLanes, laneSideOffset, nearestLaneEntry, detailItemMoved,
} from '../js/world3d-city-logic.js?v=27';
import { WORLD, VEHICLE_SPECS, PLAYER_RULES, vehicleGetsNpcDriver } from '../js/world3d-logic.js?v=27';
import {
  spawnPresentBalloon, stepPresentBalloon, stepBalloonGroundHold, BALLOON_GROUND_POP,
} from '../js/world3d-activities-logic.js?v=27';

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
  assert.equal(Object.keys(TRAFFIC_LOOP_CENTERS).length, 7);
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
  assert.equal(scooters.length, 4);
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
  const { DETAIL_CULL, BUILDING_LOD, isVehicleInRange } = await import('../js/world3d-logic.js?v=27');
  assert.ok(DETAIL_CULL.mobileCarDist < DETAIL_CULL.desktopCarDist);
  assert.equal(isVehicleInRange((DETAIL_CULL.mobileCarDist + 1) ** 2, true), false);
  assert.equal(isVehicleInRange((DETAIL_CULL.mobileCarDist + 1) ** 2, false), true);
  assert.ok(BUILDING_LOD.mobile.near < BUILDING_LOD.desktop.near);
  assert.ok(BUILDING_LOD.mobile.near < BUILDING_LOD.mobile.drop, 'kits are freed only after a gap (no thrash)');
});

test('phone fog ends inside the far clip, and the shrunken sky dome fits too', async () => {
  const { PHONE_VIEW, fogForDevice } = await import('../js/world3d-logic.js?v=27');
  for (const [n, f] of [[280, 1180], [260, 1120], [155, 660], [220, 980]]) {
    const ph = fogForDevice(n, f, true);
    assert.ok(ph.far <= PHONE_VIEW.cameraFar - 20, `fog ${ph.far} ends before the far clip`);
    assert.ok(ph.near < ph.far);
    assert.deepEqual(fogForDevice(n, f, false), { near: n, far: f });
  }
  assert.ok(960 * PHONE_VIEW.skyScale < PHONE_VIEW.cameraFar, 'sky dome stays inside the far clip');
});
