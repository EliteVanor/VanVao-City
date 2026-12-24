// V_89: driving, walking and camera feel.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/world3d-feel-logic.js?v=106';
import { BUILDINGS, PLATFORMS, PLAYER_RULES, VEHICLE_SPECS, isPointInsideBuilding, resolveBuildingCollisions, smoothSteer, stepPlayer, stepVehicle } from '../js/world3d-logic.js?v=106';

const HZ = 1 / 60;
const deg = (d) => (d * Math.PI) / 180;
// A long wall along x at z = 10 (its near side). Cars have a radius of 1.9.
const WALL = [{ id: 'wall', x: 0, z: 15, w: 400, d: 10, h: 10 }];
const car = (over) => ({ ...VEHICLE_SPECS.find((v) => v.id === 'pink-sports'), x: -100, z: 8, y: 0, yaw: Math.PI / 2, speed: 20, nitro: 100, ...over });
function run(c, input, s, dt = HZ, box = WALL) {
  let steer = 0; const seen = { crash: 0, slow: Infinity, scraped: 0 };
  for (let t = 0; t < s; t += dt) {
    steer = smoothSteer(steer, input.steer || 0, dt, F.steerClass(c));
    c = stepVehicle(c, { throttle: 1, nitro: false, ...input, steer }, dt, box);
    seen.crash += c.hitWall ? 1 : 0; seen.scraped += c.scrape ? 1 : 0; seen.slow = Math.min(seen.slow, c.speed);
  }
  return { c, ...seen };
}

test('a scrape along a wall is no dead stop, at 30, 60 and 144 frames a second', () => {
  for (const dt of [1 / 30, HZ, 1 / 144]) {
    for (const a of [5, 12, 20]) { // degrees into the wall
      const r = run(car({ yaw: Math.PI / 2 - deg(a), z: 6 }), {}, 2, dt);
      assert.ok(r.scraped > 0, `${a}° touches the wall`);
      assert.equal(r.crash, 0, `${a}° is no crash`);
      assert.ok(r.slow > 15, `${a}° at ${dt}: never under 15 m/s (${r.slow})`);
      assert.ok(Math.abs(F.turnTo(r.c.yaw, Math.PI / 2)) < deg(2), 'the nose turns along the wall');
    }
  }
  // Steering into the wall the whole time: slower, but it keeps rolling.
  const push = run(car({ z: 7.9 }), { steer: -1 }, 3);
  assert.ok(push.scraped > 0 && push.c.speed > 10, `holding into the wall: ${push.c.speed}`);
});

test('straight into a wall is still a crash, a slanted hit costs speed once', () => {
  const head = run(car({ yaw: 0, z: 0 }), {}, 0.5);
  assert.ok(head.crash >= 1 && head.slow < 0, 'it bounces');
  const slant = run(car({ yaw: Math.PI / 2 - deg(40), z: 5 }), {}, 1);
  assert.equal(slant.crash, 1, 'one hit, not one per frame');
  assert.ok(slant.slow > 8 && slant.slow < 18, `40°: ${slant.slow}`);
});

test('traffic keeps the plain stop at a wall', () => {
  const c = stepVehicle(car({ yaw: Math.PI / 2 - deg(20), z: 8.05 }), { throttle: 0, steer: 0, hardWalls: true }, HZ, WALL);
  assert.equal(c.hitWall, true);
  assert.ok(c.speed < 0);
});

test('reversing along a wall works too', () => {
  const back = run(car({ yaw: -Math.PI / 2 - deg(15), z: 7.5, speed: -10 }), { throttle: -1 }, 1);
  assert.equal(back.crash, 0);
  assert.ok(back.c.speed < -7);
});

test('a handbrake turn swings half round within a second from 20 m/s, and never rolls backwards', () => {
  for (const id of ['pink-sports', 'taxi', 'family-suv']) {
    const spec = VEHICLE_SPECS.find((v) => v.id === id);
    let c = { ...spec, x: 0, z: 0, y: 0, yaw: 0, speed: 20, nitro: 100 };
    let steer = 0; let t = 0; let slow = 99;
    while (Math.abs(c.yaw) < Math.PI && t < 3) {
      steer = smoothSteer(steer, 1, HZ, F.steerClass(c));
      c = stepVehicle(c, { throttle: -1, steer, drift: true }, HZ, []);
      slow = Math.min(slow, c.speed); t += HZ;
    }
    assert.ok(t < 1.1, `${id}: ${t.toFixed(2)} s`);
    assert.ok(slow >= F.HANDBRAKE.minSpeed);
    const turned = c.yaw; // let go: the car is straight again at once
    for (let i = 0; i < 12; i++) { steer = smoothSteer(steer, 0, HZ, F.steerClass(c)); c = stepVehicle(c, { throttle: 1, steer }, HZ, []); }
    assert.ok(Math.abs(c.yaw - turned) < deg(35), `${id} runs on by ${((c.yaw - turned) * 180) / Math.PI}°`);
  }
});

test('a sports car and a bike answer the wheel faster than a bus', () => {
  const frames = (c) => { let s = 0; let n = 0; while (s < 0.95) { s = smoothSteer(s, 1, HZ, F.steerClass(c)); n++; } return n; };
  const at = (id) => frames(VEHICLE_SPECS.find((v) => v.id === id));
  assert.ok(at('neon-bike') <= at('pink-sports') && at('pink-sports') < at('taxi') && at('taxi') < at('icecream'));
  for (const v of VEHICLE_SPECS) assert.ok(F.steerClass(v).rise > 0 && F.steerClass(v).fall > 0);
});

test('the body squats, dives and leans out of the turn, a bike leans in, and it all comes to rest', () => {
  const go = (c, move, s, dt = HZ, opt) => { const st = F.bodyStart(c); for (let t = 0; t < s; t += dt) { move(c, dt); F.stepBody(st, c, opt, dt); } return st; };
  const base = (over) => ({ kind: 'car', speed: 10, yaw: 0, grounded: true, ...over });
  assert.ok(go(base(), (c, dt) => { c.speed += 20 * dt; }, 0.4).pitch < -0.03, 'gas: nose up');
  assert.ok(go(base({ speed: 30 }), (c, dt) => { c.speed -= 30 * dt; }, 0.4).pitch > 0.03, 'brake: nose down');
  const left = (c, dt) => { c.yaw += 1.5 * dt; };
  assert.ok(go(base({ speed: 25 }), left, 0.5).roll > 0.03, 'a car leans out');
  assert.ok(go(base({ speed: 25, kind: 'bike' }), left, 0.5).roll < -0.2, 'a bike leans in');
  assert.ok(go(base({ speed: 20, drifting: true }), left, 0.5).slip > 0.1, 'the nose points into the slide');
  for (const dt of [1 / 20, 1 / 30, HZ, 1 / 144]) { // rough driving at any frame rate stays in its limits and settles
    const c = base({ speed: 0 }); const st = F.bodyStart(c); let t = 0;
    for (; t < 6; t += dt) {
      const k = Math.floor(t * 4) % 4;
      c.speed = [30, -10, 25, 0][k]; c.yaw += (k - 1.5) * dt; c.drifting = k === 2;
      F.stepBody(st, c, { steer: k - 1, fall: k === 3 ? 20 : 0 }, dt);
      assert.ok(Math.abs(st.pitch) < 0.2 && Math.abs(st.roll) < 0.25 && Math.abs(st.slip) < 0.7 && Math.abs(st.y) <= 0.16, `${dt}: ${JSON.stringify(st)}`);
    }
    c.speed = 0; c.drifting = false;
    for (t = 0; t < 1.5; t += dt) F.stepBody(st, c, { steer: 0 }, dt);
    assert.ok(F.bodyRests(st), JSON.stringify(st));
  }
});

// ---------- walking ----------

const flat = (p, input, dt = HZ) => stepPlayer(p, { cameraYaw: 0, ...input }, dt, [], []);
test('legs start in the first frame and reach full speed, or stand, within 0.15 s', () => {
  let p = flat({ x: 0, y: 0, z: 0, vy: 0, yaw: 0 }, { forward: 1 });
  assert.ok(Math.abs(p.z) > 0.03, 'the first frame moves');
  for (let i = 0; i < 9; i++) p = flat(p, { forward: 1 });
  assert.ok(Math.abs(p.vz) > PLAYER_RULES.walkSpeed * 0.93);
  const from = p.z;
  for (let i = 0; i < 30; i++) p = flat(p, {});
  assert.ok(Math.abs(p.z - from) < 0.65, `stops within ${Math.abs(p.z - from).toFixed(2)} m`);
  const far = (dt) => { let q = { x: 0, y: 0, z: 0, vy: 0, yaw: 0 }; for (let i = 0; i < Math.round(1 / dt); i++) q = flat(q, { forward: 1 }, dt); return Math.abs(q.z); };
  assert.ok(Math.abs(far(1 / 30) - far(1 / 120)) < 0.3, 'as far at any frame rate');
});

test('a jump just past an edge and just before the ground counts, but there is no jump in the air', () => {
  const ledge = [{ id: 'l', minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 4 }];
  const step = (p, input) => stepPlayer(p, { cameraYaw: 0, ...input }, HZ, [], ledge);
  const walkOff = (wait) => {
    let p = { x: 0, y: 4, z: -4.8, vy: 0, yaw: 0, vz: -10.5 };
    while (p.y >= 4) p = step(p, { forward: 1 });
    for (let i = 0; i < wait; i++) p = step(p, { forward: 1 });
    return step(p, { forward: 1, jump: true }).jumped;
  };
  assert.equal(walkOff(2), true, '0.05 s after the edge');
  assert.equal(walkOff(12), false, '0.2 s after the edge');
  // One tap, let go before the feet touch the ground.
  const early = (left) => {
    let p = flat({ x: 0, y: 0, z: 0, vy: 0, yaw: 0 }, { jump: true });
    p = flat(p, {});
    const air = [p]; while (air.at(-1).y > 0) air.push(flat(air.at(-1), {}));
    let q = air[air.length - 1 - left];
    q = flat(q, { jump: true });
    for (let i = 0; i < left + 2; i++) { q = flat(q, {}); if (q.jumped) return true; }
    return false;
  };
  assert.equal(early(5), true, 'pressed 0.08 s early');
  assert.equal(early(20), false, 'pressed 0.33 s early');
  let p = flat({ x: 0, y: 0, z: 0, vy: 0, yaw: 0 }, { jump: true }); let jumps = 0;
  for (let i = 0; i < 20; i++) { p = flat(p, { jump: i % 4 < 2 }); jumps += p.jumped ? 1 : 0; }
  assert.equal(jumps, 0, 'tapping in the air');
});

// ---------- the camera ----------

test('the view keeps up with a turn, and does not whip round from the front', () => {
  for (const dt of [1 / 30, HZ, 1 / 144]) {
    let yaw = 0; let view = 0; let worst = 0;
    for (let t = 0; t < 2; t += dt) { yaw += 2 * dt; view = F.followYaw(view, yaw, 2 * dt, dt); worst = Math.max(worst, F.turnTo(view, yaw)); }
    assert.ok(worst < deg(20), `${dt}: ${((worst * 180) / Math.PI).toFixed(1)}° behind a full turn`);
    let from = Math.PI; let turn = 0;
    for (let t = 0; t < 0.25; t += dt) { const n = F.followYaw(from, 0, 0, dt); turn += Math.abs(F.turnTo(from, n)); from = n; }
    assert.ok(turn < deg(115), 'eased from the front');
  }
  assert.equal(F.followYaw(1, 1, 0, HZ), 1);
});

test('the point the camera hangs on is never far behind, at any speed or after a teleport', () => {
  const at = { x: 0, y: 0, z: 0 };
  F.chase(at, { x: 500, y: 0, z: 0 }, F.FOLLOW.ride, HZ);
  assert.ok(Math.abs(500 - at.x - F.FOLLOW.maxLag) < 1e-6);
});

test('the camera is never inside a building: 40,000 places and angles round the city', () => {
  const inWall = (x, y, z) => resolveBuildingCollisions(x, z, 0.1, BUILDINGS, y, { allowWater: true, solidEnterable: true }).hit;
  let near = 0; let bad = 0; let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 40000; i++) {
    const b = BUILDINGS[Math.floor(rnd() * BUILDINGS.length)];
    const f = { x: b.x + (rnd() - 0.5) * (b.w + 14), y: 2.3, z: b.z + (rnd() - 0.5) * (b.d + 14) };
    if (resolveBuildingCollisions(f.x, f.z, PLAYER_RULES.radius, BUILDINGS, 0, { allowWater: true, solidEnterable: true }).hit) continue; // nobody can stand here
    const a = rnd() * Math.PI * 2; const p = rnd() * 0.8; const d = 9 + rnd() * 9;
    const c = { x: f.x + Math.sin(a) * Math.cos(p) * d, y: f.y + Math.sin(p) * d, z: f.z + Math.cos(a) * Math.cos(p) * d };
    const k = F.clearWay(f, c, isPointInsideBuilding);
    if (k < 1) near++;
    // 0.35 m of air is part of `isPointInsideBuilding`. A real wall starts behind that.
    if (inWall(f.x + (c.x - f.x) * k, f.y + (c.y - f.y) * k, f.z + (c.z - f.z) * k)) bad++;
  }
  assert.ok(near > 5000, `${near} looks met a wall`);
  assert.equal(bad, 0);
});

test('coming out from behind a wall is slow, going in is at once', () => {
  assert.equal(F.easeClear(1, 0.4, HZ), 0.4);
  const out = F.easeClear(0.4, 1, HZ);
  assert.ok(out > 0.4 && out < 0.45);
});

test('ten minutes of driving round the city: a scrape never stops the car', () => {
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let c = car({ x: 0, z: 40, yaw: 0, speed: 0 }); let steer = 0; let want = 0; let scrapes = 0; let stops = 0; let back = 0;
  for (let i = 0; i < 36000; i++) {
    if (i % 40 === 0) want = (rnd() - 0.5) * 1.6;
    if (c.hitWall) back = 45;
    steer = smoothSteer(steer, back > 0 ? 1 : want, HZ, F.steerClass(c));
    const was = c.speed;
    c = stepVehicle(c, { throttle: back-- > 0 ? -1 : 1, steer, nitro: false }, HZ);
    if (c.scrape && !c.hitWall) { scrapes++; if (Math.abs(was) > 8 && Math.abs(c.speed) < Math.abs(was) * 0.5) stops++; }
  }
  assert.ok(scrapes > 200, `${scrapes} frames along a wall`);
  assert.equal(stops, 0);
  assert.ok(PLATFORMS.length > 0);
});
