import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CHASE, POLICE_RESPONSE, doorLocked, chaseAvoid, targetAirborne, holdAim, homeAim, advanceRoute,
} from '../js/world3d-police-logic.js?v=124';
import { BOARD_RULES, boardDelay, startBoarding, stepBoarding, boardingProgress } from '../js/world3d-board-logic.js?v=124';
import { planRoute, edgeKey } from '../js/world3d-gps-logic.js?v=124';
import { trafficLanes, nearestLaneEntry, roadSegments } from '../js/world3d-city-logic.js?v=124';
import { WORLD, BUILDINGS, resolveBuildingCollisions } from '../js/world3d-logic.js?v=124';
import { worldSource } from './world-source.mjs';

const world = worldSource();
const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
const touch = readFileSync(new URL('../js/world3d-touch.js', import.meta.url), 'utf8');

test('V_61 doors lock from 3 stars: the police chase, no hiding indoors', () => {
  assert.equal(POLICE_RESPONSE.doorLockStars, 3);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(doorLocked), [false, false, false, true, true, true]);
  assert.equal(doorLocked(undefined), false);
  assert.match(world, /this\._deadLock\(\)\) return false;\n\s+if \((?:!isWalkInUpper && )?doorLocked\(this\.wanted\?\.stars\)\)/, 'enterDoorBuilding refuses it');
  assert.match(world, /doorLocked: doorLocked\(this\.wanted\?\.stars\)/, 'the HUD knows');
  assert.match(main, /h\.nearDoor && h\.doorLocked/, 'the prompt says the door is shut');
});

test('V_61 getting into a car takes time: longer when a driver is pulled out', () => {
  assert.equal(boardDelay({}), BOARD_RULES.doorS);
  assert.equal(boardDelay({ npcDriver: { seed: 1 } }), BOARD_RULES.jackS);
  assert.ok(BOARD_RULES.jackS >= 1 && BOARD_RULES.jackS <= 2, 'a carjack takes a second or two');
  assert.ok(BOARD_RULES.doorS > 0 && BOARD_RULES.doorS < BOARD_RULES.jackS);
  const car = { id: 'c1', x: 10, z: 0, npcDriver: {} };
  const player = { x: 8, z: 0 };
  let b = startBoarding(car, player);
  assert.equal(b.jack, true);
  let done = false;
  let frames = 0;
  while (!done && frames < 1000) {
    const r = stepBoarding(b, { dt: 1 / 60, px: 8, pz: 0, cx: 10, cz: 0 });
    assert.equal(r.cancel, null);
    done = r.done; b = r.b; frames++;
    if (!done) assert.ok(boardingProgress(b) < 1);
  }
  assert.ok(Math.abs(frames / 60 - BOARD_RULES.jackS) < 0.05, `about ${BOARD_RULES.jackS} s (${(frames / 60).toFixed(2)})`);
  // cancels
  const b0 = startBoarding(car, player);
  assert.equal(stepBoarding(b0, { dt: 0.1, px: 8 + BOARD_RULES.walkAwayM + 0.1, pz: 0, cx: 10, cz: 0 }).cancel, 'walk');
  assert.equal(stepBoarding(b0, { dt: 0.1, px: 8, pz: 0, cx: 10 + BOARD_RULES.carGoneM + 0.1, cz: 0 }).cancel, 'car');
  assert.equal(stepBoarding(b0, { dt: 0.1, px: 8, pz: 0, cx: 10, cz: 0, dead: true }).cancel, 'dead');
  assert.equal(stepBoarding(b0, { dt: -5, px: 8, pz: 0, cx: 10, cz: 0 }).b.t, 0, 'a negative dt never runs the clock back');
  // wiring: the player's key and the touch button start the timer; scripts and exits stay instant
  assert.match(world, /this\._stepPlayer\(dt, inp, curPal\);\n\s+this\._stepBoarding\(dt\);/);
  assert.match(touch, /w3d-touch-car'\)\?\.addEventListener\('click', \(\) => getWorld3D\(\)\?\.useVehicle\?\.\(\)\)/);
  assert.match(world, /if \(nearCar \|\| this\.bus\.boardable\(\)\) \{\n\s+this\.useVehicle\(\);/);
  assert.match(world, /if \(car\._boardHold\) shouldBrake = true;/, 'the car stops while its driver is pulled out');
});

test('V_61 chasers far away take different roads to the same target', () => {
  const target = { x: 0, z: 0 };
  const starts = [[-150, -150], [-140, -160], [-160, -140]];
  const cars = [];
  starts.forEach(([x, z], i) => {
    const car = { id: `p${i}`, x, z, chaseId: 'me', chaseSlot: i };
    const r = planRoute(x, z, target.x, target.z, { avoid: chaseAvoid(car, cars), penalty: CHASE.sharePenalty });
    assert.ok(r.onRoad && r.edges.length > 0);
    car.chaseRoute = { edges: r.edges, points: r.points, length: r.length };
    cars.push(car);
  });
  const [a, b, c] = cars.map((k) => k.chaseRoute);
  const shared = (p, q) => p.edges.filter((e) => q.edges.includes(e)).length / p.edges.length;
  assert.ok(shared(b, a) < 0.5, `the second car mostly avoids the first car's roads (${b.edges} vs ${a.edges})`);
  assert.ok(shared(c, a) < 0.5 && shared(c, b) < 0.5, 'the third one too');
  const plain = planRoute(-140, -160, 0, 0);
  assert.ok(b.length <= plain.length * CHASE.maxDetour, 'the second car loses no real time');
  // fixed order: the first car never avoids the later ones, so nobody keeps swapping roads
  assert.equal(chaseAvoid(cars[0], cars).size, 0);
  assert.ok(chaseAvoid(cars[2], cars).size >= a.edges.length);
  assert.equal(chaseAvoid({ ...cars[2], chaseId: 'friend' }, cars).size, 0, 'only chasers of the same target');
  assert.equal(edgeKey(3, 9), edgeKey(9, 3));
  assert.match(world, /planRoute\(car\.x, car\.z, goal\.x, goal\.z, \{ avoid, penalty: CHASE\.sharePenalty \}\)/);
  assert.match(world, /spread\.length <= short\.length \* CHASE\.maxDetour \? spread : short/, 'a detour is capped');
  assert.ok(CHASE.maxDetour >= 1.3 && CHASE.maxDetour <= 2);
});

test('V_61 a flying target: cars wait on the road below and never ram', () => {
  assert.equal(targetAirborne({ y: 0, ground: 0 }), false);
  assert.equal(targetAirborne({ y: 12, ground: 10 }), false, 'on a roof is not flying');
  assert.equal(targetAirborne({ y: 30, ground: 0 }), true);
  assert.equal(targetAirborne({ aircraft: true }), true, 'a plane on the runway still counts: it can take off');
  const hold = { x: 0, z: 0 };
  assert.deepEqual(holdAim({ x: 3, z: 4 }, hold, null), { x: 0, z: 0, mode: 'hold', speed: 0 });
  const far = holdAim({ x: 0, z: 100 }, hold, { points: [{ x: 0, z: 100 }, { x: 0, z: 50 }, hold], i: 1 });
  assert.equal(far.mode, 'route');
  assert.deepEqual([far.x, far.z], [0, 50]);
  assert.ok(far.speed > 0 && far.speed <= CHASE.speed);
});

test('V_61 back from a chase: the road route to the nearest lane never runs through a building', () => {
  // The bug: the car drove in a straight line to its OLD loop and pinned itself on a building.
  const segs = roadSegments(WORLD);
  const lanes = trafficLanes('car');
  let checked = 0;
  for (const seg of segs) {
    for (let t = seg.min + 10; t < seg.max - 10; t += 25) {
      for (const side of [-9, 9]) { // on the sidewalk, either side of the road
        const x = seg.axis === 'x' ? seg.at + side : t; // axis 'x': the road is the line x = at
        const z = seg.axis === 'x' ? t : seg.at + side;
        const free = resolveBuildingCollisions(x, z, 1.9, BUILDINGS, 0, { solidEnterable: true, allowWater: true });
        if (free.x !== x || free.z !== z) continue; // inside a building
        const back = nearestLaneEntry(lanes, x, z);
        const r = planRoute(x, z, back.pt[0], back.pt[1]);
        const route = { points: r.points, i: 1 };
        const car = { x, z };
        for (let k = 0; k < 400; k++) {
          const h = homeAim(car, route);
          if (h.done) break;
          route.i = h.i;
          const dx = h.x - car.x; const dz = h.z - car.z; const d = Math.hypot(dx, dz) || 1;
          car.x += (dx / d) * Math.min(d, 2); car.z += (dz / d) * Math.min(d, 2);
          const col = resolveBuildingCollisions(car.x, car.z, 1.5, BUILDINGS, 0, { solidEnterable: true, allowWater: true });
          assert.ok(Math.hypot(col.x - car.x, col.z - car.z) < 0.05, `from (${x}, ${z}) the way home hits a building at (${car.x.toFixed(1)}, ${car.z.toFixed(1)})`);
        }
        assert.ok(Math.hypot(back.pt[0] - car.x, back.pt[1] - car.z) <= CHASE.homeReachM + 2.5, `from (${x}, ${z}) it gets home`);
        checked++;
      }
    }
  }
  assert.ok(checked > 40, `${checked} spots`);
  assert.match(world, /const back = nearestLaneEntry\(trafficLanes\(car\.kind\), car\.x, car\.z\);/, 'any loop, not only the old one');
  assert.match(world, /if \(!chasing && \(car\.homeRoute \|\| car\.entryPt \|\| car\.rejoin\)\) \{\n(\s+\/\/[^\n]*\n)?\s+const st = stepStuck\(/, 'stuck watch outside the chase too');
  assert.equal(advanceRoute({ points: [{ x: 0, z: 0 }, { x: 0, z: 3 }, { x: 0, z: 50 }], i: 1 }, { x: 0, z: 0 }), 2);
});

test('V_61 joining a lane at its entry point never skips a corner', () => {
  // The frame a car reached its entry point also counted as reaching its next corner, so it aimed at
  // the corner after that and drove diagonally through the buildings (seen after every chase).
  assert.match(world, /car\.entryPt = null; car\.rejoin = true; joinedNow = true;/);
  assert.match(world, /if \(!chasing && !car\.entryPt && !joinedNow && dist < 5\.5\) \{\n\s+car\.waypointIdx = \(car\.waypointIdx \+ 1\) % pts\.length;/);
  // the entry point lies on the segment that ends at waypointIdx, so that corner is still ahead
  const lanes = trafficLanes('car');
  const e = nearestLaneEntry(lanes, 35, 104);
  const corner = lanes[e.loop][e.waypointIdx];
  const prev = lanes[e.loop][(e.waypointIdx - 1 + lanes[e.loop].length) % lanes[e.loop].length];
  const ahead = (corner[0] - e.pt[0]) * (corner[0] - prev[0]) + (corner[1] - e.pt[1]) * (corner[1] - prev[1]);
  assert.ok(ahead > 0, 'the corner is ahead along the lane');
});

test('V_61 boarding animation: walk to the door, pull the driver out, slide into the seat', async () => {
  const { BOARD_POSE, boardPose, ejectDue } = await import('../js/world3d-board-logic.js?v=124');
  const seat = { x: 10, y: 0.9, z: 0, yaw: 0 }; // car faces +z; the driver's door is on its left (-x)
  const start = { x: 6, y: 0, z: -1 };
  const at = (jack, p) => {
    const b = { jack, need: jack ? BOARD_RULES.jackS : BOARD_RULES.doorS, t: p * (jack ? BOARD_RULES.jackS : BOARD_RULES.doorS) };
    return boardPose(b, seat, start, 0);
  };
  // starts where the player stands, ends in the seat facing ahead
  const p0 = at(true, 0);
  assert.ok(Math.hypot(p0.x - start.x, p0.z - start.z) < 1e-6);
  for (const jack of [true, false]) {
    const end = at(jack, 1);
    assert.ok(Math.hypot(end.x - seat.x, end.z - seat.z) < 1e-6 && Math.abs(end.y - seat.y) < 1e-6, 'in the seat');
    assert.ok(Math.abs(end.yaw - seat.yaw) < 1e-6, 'facing ahead');
    assert.ok(end.legL < -1, 'legs up, sitting');
  }
  // at the door during the grab, on the car's left side, facing the seat
  const grab = at(true, BOARD_POSE.reachEnd);
  // V_62: the car's left is local +x (the driver's seat side), so the door is at seat.x + doorM at yaw 0.
  assert.ok(Math.abs(grab.x - (seat.x + BOARD_POSE.doorM)) < 1e-6 && Math.abs(grab.z - seat.z) < 1e-6, 'at the driver door');
  assert.ok(Math.abs(grab.yaw + Math.PI / 2) < 1e-6, 'facing into the car');
  assert.ok(grab.armR < -1.4, 'arms out');
  // the yank leans back, away from the car
  const pull = at(true, (BOARD_POSE.reachEnd + BOARD_POSE.pullEnd) / 2);
  assert.equal(pull.phase, 'pull');
  assert.ok(pull.lean < -0.2 && pull.x > grab.x, 'leans and steps back (away from the car, +x; V_62)');
  // phases in order, the body never jumps more than a stride between frames
  for (const jack of [true, false]) {
    let prev = at(jack, 0);
    for (let i = 1; i <= 100; i++) {
      const q = at(jack, i / 100);
      assert.ok(Math.hypot(q.x - prev.x, q.z - prev.z) < 0.5, `smooth at ${i}%`);
      prev = q;
    }
  }
  // the driver is thrown out once, at the yank
  const need = BOARD_RULES.jackS;
  assert.equal(ejectDue({ jack: true, need, t: need * (BOARD_POSE.ejectAt - 0.01) }), false);
  assert.equal(ejectDue({ jack: true, need, t: need * BOARD_POSE.ejectAt }), true);
  assert.equal(ejectDue({ jack: true, ejected: true, need, t: need }), false);
  assert.equal(ejectDue({ jack: false, need, t: need }), false);
  assert.match(world, /_render\(\) \{\n\s+if \(this\._boarding\) this\._poseBoarding\(\);/);
  assert.match(world, /if \(r\.b && car\?\.npcDriver && ejectDue\(r\.b\)\)/);
});

test('V_61 a crowd of chasers is separated symmetrically: nobody ends inside another', async () => {
  const { separateCars } = await import('../js/world3d-police-logic.js?v=124');
  // six cars squeezed round one spot (the e2e crowd that left two 0.48 m apart)
  let cars = [[0, 0], [1, 0.2], [0.4, 1.1], [-0.8, 0.5], [0.2, -1], [1.5, 1.4]].map(([x, z]) => ({ x, z }));
  const minGap = (cs) => Math.min(...cs.flatMap((a, i) => cs.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.z - b.z))));
  assert.ok(minGap(cars) < 1);
  for (let k = 0; k < 6; k++) cars = separateCars(cars);
  assert.ok(minGap(cars) > CHASE.bodyM * 0.8, `apart after a few passes (${minGap(cars).toFixed(2)} m)`);
  const same = separateCars([{ x: 3, z: 3 }, { x: 3, z: 3 }]);
  assert.ok(Math.abs(Math.hypot(same[0].x - same[1].x, same[0].z - same[1].z) - CHASE.bodyM) < 1e-6, 'two on one spot split to a car width');
  const far = [{ x: 0, z: 0 }, { x: 10, z: 0 }];
  assert.deepEqual(separateCars(far), far, 'cars apart stay put');
  assert.match(world, /this\.policeCars\.separate\(\);\n  \}/, 'runs at the end of _stepTraffic');
});

test('V_61 a wreck respawn puts a car back on its own loop (a chase may have moved it to another)', () => {
  const wreck = readFileSync(new URL('../js/world3d-wreck.js', import.meta.url), 'utf8');
  assert.match(world, /homeLoopName: aiActive \? loopName : null,[^\n]*\n\s+homeWaypoint: waypointIdx,/);
  assert.match(wreck, /if \(car\.homeLoopName\) Object\.assign\(car, \{ loop: car\.homeLoopName, waypointIdx: car\.homeWaypoint \?\? 0 \}\);/);
  assert.match(wreck, /Object\.assign\(car, \{ rejoin: false, homeRoute: null, homeStuck: null \}\);/);
});

test('V_61 police back from a chase never wait on each other forever', () => {
  // CI: three cars ended a chase packed on one spot, each braking for the one "ahead": none moved for 25 s.
  assert.match(world, /policeJam = Boolean\(car\.police && other\.police && Math\.abs\(other\.speed \|\| 0\) < 0\.5\);/);
  assert.match(world, /want: shouldBrake && !policeJam \? 0 : CHASE\.speed/, 'a police jam counts as stuck, so it backs out');
  assert.match(world, /const list = this\.cars\.filter\(\(c\) => c\.police && c\.ai\n\s+&& c !== this\.inCar/, 'every ground police car is separated (homeward and rejoined ones too)');
});
