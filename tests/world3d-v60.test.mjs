import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  THEFT_STAR_CAP, theftStarsToAdd, helisFor, stepHeliChase, HELI_CHASE, CHASE, chaseSlot, leadPoint, chaseAim,
  advanceRoute, chaseNeedsReplan, spreadAim, chaserAhead, stepStuck, mayRam,
} from '../js/world3d-police-logic.js?v=107';
import { VEHICLE_SPECS, getGroundHeight, PLATFORMS } from '../js/world3d-logic.js?v=107';
import { planRoute } from '../js/world3d-gps-logic.js?v=107';

const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');

test('V_60 stealing cars alone stops at 3 stars; other crimes still go higher', () => {
  assert.equal(THEFT_STAR_CAP, 3);
  let stars = 0;
  for (let i = 0; i < 6; i++) stars += theftStarsToAdd(stars, 1);
  assert.equal(stars, 3, 'six carjacks: 3 stars');
  assert.equal(theftStarsToAdd(2, 2), 1, 'a police car at 2 stars adds only 1');
  assert.equal(theftStarsToAdd(4, 2), 0, 'already past the cap: nothing, and never a drop');
  assert.equal(theftStarsToAdd(0, 2), 2);
  assert.equal(theftStarsToAdd(0, 0), 0);
  assert.match(world, /const theft = theftStarsToAdd\(this\.wanted\?\.stars \|\| 0, theftStars\(stolen\)\)/); // V_61: stolen = near, or near with the driver just thrown out
});

test('V_60 a second police helicopter at 5 stars, on the West station roof, circling opposite', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(helisFor), [0, 0, 0, 0, 1, 2]);
  const helis = VEHICLE_SPECS.filter((v) => v.policeHeli);
  assert.deepEqual(helis.map((h) => [h.id, h.heliRank]), [['police-heli', 0], ['police-heli-2', 1]]);
  const two = helis[1];
  assert.ok(Math.abs(two.y - getGroundHeight(two.x, two.y + 5, two.z, PLATFORMS)) < 0.05, 'stands on its roof');
  const target = { x: 0, z: 0, ground: 0 };
  let a = { x: 80, y: 16, z: -80, yaw: 0, ang: 0 };
  let b = { x: -136, y: 12, z: 22, yaw: 0, ang: 0 };
  for (let i = 0; i < 60 * 40; i++) {
    a = stepHeliChase(a, target, { x: 80, y: 16, z: -80 }, 1 / 60, 0);
    b = stepHeliChase({ ...b, ang: a.ang }, target, { x: -136, y: 12, z: 22 }, 1 / 60, Math.PI);
  }
  const gap = Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(gap > HELI_CHASE.orbitR * 1.6, `they circle on opposite sides (${gap.toFixed(1)} m apart)`);
});

test('V_60 chasers spread to different slots around the target, turned with it', () => {
  const t = { x: 10, z: 20, yaw: 0 };
  const pts = [0, 1, 2, 3].map((i) => chaseSlot(i, t));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > 6, `slots ${i} and ${j} are apart`);
  }
  assert.ok(pts[0].z < t.z && Math.abs(pts[0].x - t.x) < 1e-9, 'slot 0 is behind a target facing +z');
  const turned = chaseSlot(0, { ...t, yaw: Math.PI / 2 });
  assert.ok(turned.x < t.x && Math.abs(turned.z - t.z) < 1e-9, 'behind a target facing +x is -x');
  const lead = leadPoint({ x: 0, z: 0, yaw: 0, speed: 20 });
  assert.ok(lead.z > 5, 'aims ahead of a moving target');
});

test('V_60 chase aim: road route when far or blocked, slot when near, ram up close', () => {
  const target = { x: 0, z: 0, yaw: 0, speed: 10 };
  const route = { points: [{ x: 100, z: 0 }, { x: 60, z: 0 }, { x: 0, z: 0 }], i: 1 };
  assert.equal(chaseAim({ x: 100, z: 0 }, target, 0, false, route).mode, 'route');
  assert.deepEqual(
    (({ x, z }) => ({ x, z }))(chaseAim({ x: 100, z: 0 }, target, 0, false, route)),
    { x: 60, z: 0 }, 'drives to the next route point, not straight at the target');
  assert.equal(chaseAim({ x: 20, z: 5 }, target, 0, false, route).mode, 'route', 'a building in the way: keep to the road');
  assert.equal(chaseAim({ x: 25, z: 5 }, target, 1, true, route).mode, 'slot');
  const ram = chaseAim({ x: 8, z: 0 }, target, 1, true, route);
  assert.equal(ram.mode, 'ram');
  assert.equal(ram.speed, CHASE.ramSpeed, 'rams at full speed');
  // a real road route from one side of the city to the other follows the road graph
  const r = planRoute(-112, -150, 112, 150);
  assert.ok(r.onRoad && r.points.length > 2, 'the planner gives a road route');
  let car = { x: r.points[0].x, z: r.points[0].z };
  let rt = { points: r.points, i: 1 };
  for (let k = 0; k < 400 && rt.i < r.points.length - 1; k++) {
    const p = r.points[rt.i];
    car = { x: car.x + Math.sign(p.x - car.x) * Math.min(3, Math.abs(p.x - car.x)), z: car.z + Math.sign(p.z - car.z) * Math.min(3, Math.abs(p.z - car.z)) };
    rt = { ...rt, i: advanceRoute(rt, car) };
  }
  assert.equal(rt.i, r.points.length - 1, 'following the points reaches the last one');
  assert.equal(chaseNeedsReplan(null, target, 0), true);
  const fresh = { points: [{ x: 5, z: 0 }, { x: 0, z: 0 }], at: 10 };
  assert.equal(chaseNeedsReplan(fresh, target, 10.2), false);
  assert.equal(chaseNeedsReplan(fresh, target, 10 + CHASE.replanS), true, 'once a second');
  assert.equal(chaseNeedsReplan(fresh, { x: 40, z: 0 }, 10.2), true, 'the target moved away from the route end');
});

test('V_60 chasers keep apart and ease off behind each other', () => {
  const car = { x: 0, z: 0, yaw: 0 };
  const near = { x: 2, z: 0 };
  const aim = spreadAim({ x: 0, z: 30 }, car, [car, near]);
  assert.ok(aim.x < 0, 'pushed away from the car on its right');
  assert.deepEqual(spreadAim({ x: 0, z: 30 }, car, [car, { x: 50, z: 0 }]), { x: 0, z: 30 }, 'nobody near: unchanged');
  assert.equal(chaserAhead(car, [car, { x: 0.5, z: 4 }]), true);
  assert.equal(chaserAhead(car, [car, { x: 0.5, z: -4 }]), false, 'behind does not count');
  assert.equal(chaserAhead(car, [car, { x: 5, z: 4 }]), false, 'beside does not count');
});

test('V_60 a stuck chaser backs out, then drives again', () => {
  let st = null;
  let reversed = false;
  for (let i = 0; i < 120 && !reversed; i++) {
    const r = stepStuck(st, { speed: 0.2, want: 15, hitWall: true, dt: 1 / 60 });
    st = r.st; reversed = r.reverse;
  }
  assert.ok(reversed, 'stuck for a moment: backs out');
  let backFrames = 0;
  for (let i = 0; i < 200; i++) {
    const r = stepStuck(st, { speed: -5, want: 15, dt: 1 / 60 });
    st = r.st;
    if (!r.reverse) break;
    backFrames++;
  }
  assert.ok(Math.abs(backFrames / 60 - CHASE.reverseS) < 0.1, `backs out for about ${CHASE.reverseS} s (${(backFrames / 60).toFixed(2)})`);
  assert.equal(stepStuck(null, { speed: 12, want: 15, dt: 5 }).reverse, false, 'moving fine: never');
  assert.equal(stepStuck(null, { speed: 0, want: 0, dt: 5 }).reverse, false, 'waiting on purpose: never');
  assert.equal(stepStuck(null, { speed: 0, want: 15, dt: -3 }).st.t, 0, 'a negative dt adds nothing');
});

test('V_60 the world wires it: road chase aim, police ramming gives no star, slots per target', () => {
  assert.match(world, /chaseAt = this\._policeChaseAim\(car, chaseT, dt\)/);
  assert.match(world, /const policeRam = car\.police && car\.chaseId && car\.chaseMode === 'ram'/);
  assert.match(world, /assignSlots\(list\.map/);
  assert.match(world, /c\.ramRank = i/);
  assert.match(world, /mayRam\(car\.ramRank/);
  assert.match(world, /helisFor\(stars\) > \(car\.heliRank \|\| 0\)/);
});

test('V_60 only the nearest two ram, a rammer pulls back after a hit, the rest stop in the ring', () => {
  assert.equal(CHASE.maxRammers, 2);
  assert.equal(mayRam(0, 10), true);
  assert.equal(mayRam(1, 10), true);
  assert.equal(mayRam(2, 10), false, 'third nearest closes the ring instead');
  assert.equal(mayRam(0, 10, 10.5), false, 'pulling back after a hit');
  assert.equal(mayRam(0, 11, 10.5), true, 'then comes again');
  const target = { x: 0, z: 0, yaw: 0, speed: 0 };
  const near = chaseAim({ x: 6, z: 0 }, target, 3, true, null, { canRam: false });
  assert.equal(near.mode, 'slot');
  const at = chaseSlot(3, target);
  const parked = chaseAim(at, target, 3, true, null, { canRam: false });
  assert.ok(parked.speed < 0.01, `stops on its slot by a still target (${parked.speed})`);
  const moving = chaseAim(at, { ...target, speed: 12 }, 3, true, null, { canRam: false });
  assert.ok(moving.speed >= 12, 'keeps up with a moving target');
  const ring = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => chaseSlot(i, target));
  for (let i = 0; i < ring.length; i++) for (let j = i + 1; j < ring.length; j++) {
    assert.ok(Math.hypot(ring[i].x - ring[j].x, ring[i].z - ring[j].z) > 6, `ring slots ${i} and ${j} are a car apart`);
  }
});

test('V_60 two chasers are pushed apart to a car width', async () => {
  const { pushApart, CHASE } = await import('../js/world3d-police-logic.js?v=107');
  const a = { x: 0, z: 0 };
  const b = { x: 1, z: 0 };
  const out = pushApart(b, [a, b]);
  assert.ok(Math.hypot(out.x - a.x, out.z - a.z) >= CHASE.bodyM - 1e-9);
  assert.deepEqual(pushApart({ x: 10, z: 0 }, [a]), { x: 10, z: 0 }, 'far cars stay put');
  const same = pushApart({ x: 0, z: 0 }, [a, { x: 0, z: 0 }]);
  assert.ok(Math.hypot(same.x, same.z) >= CHASE.bodyM - 1e-9, 'two cars on one spot still separate');
  const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.match(world, /pushApart\(car, car\.chaseBody/);
});

test('V_60 a slot close behind is reached in reverse', async () => {
  const { slotBehind } = await import('../js/world3d-police-logic.js?v=107');
  const car = { x: 0, z: 0, yaw: 0 }; // facing +z
  assert.equal(slotBehind(car, { x: 0, z: -8 }), true, 'behind and near: back up');
  assert.equal(slotBehind(car, { x: 0, z: 8 }), false, 'ahead: drive');
  assert.equal(slotBehind(car, { x: 0, z: -30 }), false, 'far behind: turn round');
  assert.equal(slotBehind(car, { x: 0, z: -1 }), false, 'already there');
  const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.match(world, /slotBehind\(car, aim\)/);
});

test('V_60 ring slots stay put; a newcomer takes the free slot nearest it', async () => {
  const { assignSlots, chaseSlot } = await import('../js/world3d-police-logic.js?v=107');
  const target = { x: 0, z: 0, yaw: 0 };
  const ahead = chaseSlot(7, target); // slotDeg[7] = 0: straight ahead
  const out = assignSlots([{ x: 50, z: 50, slot: 3 }, { x: ahead.x, z: ahead.z + 1, slot: null }, { x: 0, z: -40, slot: 3 }], target);
  assert.equal(out[0], 3, 'keeps its slot even when far');
  assert.equal(out[1], 7, 'newcomer takes the nearest free slot');
  assert.notEqual(out[2], 3, 'a clash gives the second car a new slot');
  assert.equal(new Set(out).size, 3, 'no two cars share a slot');
  const many = assignSlots(Array.from({ length: 10 }, (_, i) => ({ x: i, z: 0, slot: null })), target);
  assert.equal(many.length, 10);
});
