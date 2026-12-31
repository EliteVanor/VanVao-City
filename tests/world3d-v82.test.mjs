// V_82: drift boost, and stars on the road: speed traps, long jumps, drift zones, laps.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/world3d-drift-logic.js?v=137';
import * as C from '../js/world3d-challenge-logic.js?v=137';
import * as R from '../js/world3d-road-logic.js?v=137';
import * as T from '../js/world3d-trial-logic.js?v=137';
import {
  BUILDINGS, DISTRICTS, PLATFORMS, STUNT_RAMPS, VEHICLE_SPECS, driftComboStart, getGroundHeight, isWaterPoint,
  resolveBuildingCollisions, smoothSteer, stepCarHeight, stepDriftCombo, stepVehicle,
} from '../js/world3d-logic.js?v=137';
import { createStuntState, stepStuntJump } from '../js/world3d-events.js?v=137';

const HZ = 1 / 60;
const FASTEST = ['stunt-racer', 'neon-bike'];
const STOCK = ['white-hatch', 'pink-sports', ...FASTEST];
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** A car with the real physics: walls, steering feel, combo, boost, ramps. */
function drive(id, at, { boost = false } = {}) {
  const s = { car: { ...VEHICLE_SPECS.find((v) => v.id === id), y: 0, vy: 0, nitro: 100, ...at }, steer: 0, bst: D.boostStart(), combo: driftComboStart(), walls: 0 };
  s.tick = (inp, dt = HZ) => {
    s.steer = smoothSteer(s.steer, inp.steer || 0, dt);
    Object.assign(s.car, stepVehicle(s.car, { throttle: 1, nitro: false, ...inp, steer: s.steer, push: boost ? D.boostMul(s.bst) : 1 }, dt));
    if (s.car.hitWall) s.walls += 1;
    const facts = { drifting: s.car.drifting, steer: s.steer, speed: s.car.speed, crashed: s.car.hitWall };
    s.bst = D.stepBoost(s.bst, facts, dt).st;
    s.combo = stepDriftCombo(s.combo, facts, dt).st;
    Object.assign(s.car, stepCarHeight(s.car, getGroundHeight(s.car.x, s.car.y, s.car.z, PLATFORMS), dt));
  };
  return s;
}
const behind = (c, yaw, m) => ({ x: c.x - Math.sin(yaw) * m, z: c.z - Math.cos(yaw) * m, yaw });

function trapRun(c, id, nitro, dir) {
  const yaw = c.yaw + dir;
  const s = drive(id, { ...behind(c, yaw, 90), speed: 12 });
  let st = { last: null, off: null };
  for (let t = 0; t < 12; t += HZ) {
    s.tick({ nitro });
    const out = R.stepTraps(st, s.car);
    st = out.st;
    if (out.hit?.id === c.id) return { value: out.hit.value, walls: s.walls };
  }
  return { value: 0, walls: s.walls };
}

const RAMP_YAW = { 'stunt-ramp-north': 0, 'stunt-ramp-east': Math.PI / 2, 'stunt-ramp-west': -Math.PI / 2, 'beach-jump-ramp': 0 };
function jumpRun(c, id, nitro) {
  let best = 0;
  for (const run of [25, 45]) {
    const s = drive(id, { ...behind(c, RAMP_YAW[c.ramp], run), speed: 20 });
    const st = createStuntState();
    for (let t = 0; t < 8; t += HZ) {
      s.tick({ nitro });
      const out = stepStuntJump(st, s.car, HZ);
      if (out.completed) { best = Math.max(best, out.distance); break; }
    }
  }
  return best;
}

/** Round and round inside the ring. */
function zoneRun(c, id) {
  const s = drive(id, { x: c.x - 9, z: c.z, yaw: 0, speed: 18 });
  let st = R.zoneStart();
  for (let t = 0; t < 14; t += HZ) {
    s.tick({ steer: 0.9, drift: true });
    const out = R.stepZone(st, s.car, s.combo, HZ, { crashed: s.car.hitWall });
    st = out.st;
    if (out.event === 'finish') return { points: out.points, walls: s.walls };
    if (out.event === 'drop') return { points: 0, walls: s.walls };
  }
  return { points: 0, walls: s.walls };
}

/** The road square of a lap: its points, with a corner between two that share no road. */
function lapPath(course) {
  const zs = [Math.min(...[course.start, ...course.gates].map((p) => p.z)), Math.max(...[course.start, ...course.gates].map((p) => p.z))];
  const pts = [course.start, ...course.gates, course.start];
  return pts.flatMap((a, i) => {
    const b = pts[i + 1];
    if (!b || a.x === b.x || a.z === b.z) return [a];
    return [a, { ...(zs.includes(a.z) ? { x: b.x, z: a.z } : { x: a.x, z: b.z }), corner: true }];
  });
}
function lapRun(course, id, { boost = false, nitro = false } = {}) {
  const path = lapPath(course);
  const loop = path.slice(0, -1);
  const yaw = Math.atan2(path[1].x - path[0].x, path[1].z - path[0].z);
  const s = drive(id, { ...behind(path[0], yaw, 25), speed: 18 }, { boost });
  let st = T.trialStart();
  let k = 1;
  for (let t = 0; t < 120; t += HZ) {
    const c = s.car;
    if (Math.hypot(loop[k].x - c.x, loop[k].z - c.z) < (loop[k].corner ? 17 : 8)) k = (k + 1) % loop.length;
    const e = angle(Math.atan2(loop[k].x - c.x, loop[k].z - c.z) - c.yaw);
    const turning = Math.abs(e) > 0.3;
    const drift = boost && (turning || (s.bst.charge > 0.25 && s.bst.charge < 2.25));
    const steer = drift && !turning ? Math.sign(Math.sin(t * 9)) * 0.45 : Math.max(-1, Math.min(1, e * 3));
    s.tick({ steer, drift, nitro: nitro && !turning, throttle: turning && !boost && c.speed > 23 ? -1 : 1 });
    const out = T.stepTrial(st, c, HZ, course);
    st = out.st;
    if (out.event === 'finish') return { time: out.time, walls: s.walls };
    if (out.event === 'abort') break;
  }
  return { time: Infinity, walls: s.walls };
}

// ---------- drift boost ----------

const slide = (s, st = D.boostStart(), dt = HZ, car = { drifting: true, steer: 1, speed: 20 }) => {
  const seen = [];
  for (let t = 0; t < s - 1e-9; t += dt) { const o = D.stepBoost(st, car, dt); st = o.st; if (o.event) seen.push(`${o.event}${o.level || ''}`); }
  return { st, seen };
};
const letGo = (st) => D.stepBoost(st, { drifting: false, steer: 0, speed: 20 }, HZ);

test('a slide charges at 0.9 s and 2.2 s, and letting go pushes by 18% or 30%', () => {
  assert.equal(letGo(slide(0.7).st).event, null, 'too short: nothing');
  const one = letGo(slide(1.2).st);
  assert.deepEqual([one.event, one.level, one.st.left], ['boost', 1, 1.2]);
  assert.ok(Math.abs(D.boostMul(one.st) - 1.18) < 1e-9);
  const two = slide(2.5);
  assert.deepEqual(two.seen, ['level1', 'level2']);
  const out = letGo(two.st);
  assert.ok(Math.abs(D.boostMul(out.st) - 1.3) < 1e-9);
  assert.equal(out.st.left, 2);
  assert.equal(D.boostMul(D.boostStart()), 1);
  assert.ok(D.boostMul({ ...out.st, left: 0.2 }) < 1.1, 'it fades out');
});

test('drift held on a straight road or in reverse charges nothing, and a crash loses it', () => {
  assert.equal(slide(4, D.boostStart(), HZ, { drifting: true, steer: 0.1, speed: 20 }).st.level, 0);
  assert.equal(slide(4, D.boostStart(), HZ, { drifting: true, steer: 1, speed: -9 }).st.level, 0);
  const hit = D.stepBoost(slide(2.5).st, { drifting: true, steer: 1, speed: 5, crashed: true }, HZ);
  assert.equal(hit.event, 'lost');
  assert.equal(letGo(hit.st).event, null);
});

test('the boost goes as far at 30 fps as at 60 fps', () => {
  for (const level of [1.2, 2.5]) {
    const far = (dt) => {
      const s = drive('pink-sports', { x: -56, z: 0, yaw: Math.PI / 2, speed: 27 }, { boost: true });
      s.car.x = -300; s.car.z = 700; // open space: no wall in the way
      s.bst = letGo(slide(level).st).st;
      const from = s.car.x;
      for (let i = 0; i < 3 / dt; i++) {
        s.bst = D.stepBoost(s.bst, { drifting: false, steer: 0, speed: s.car.speed }, dt).st;
        s.car = stepVehicle(s.car, { throttle: 1, nitro: false, push: D.boostMul(s.bst) }, dt, []);
      }
      return s.car.x - from;
    };
    const [a, b] = [far(1 / 60), far(1 / 30)];
    assert.ok(a > 60 && Math.abs(a - b) / a < 0.02, `level ${level}: ${a} m and ${b} m`);
  }
});

test('boost and nitro do not add up, and a boat gets no push', () => {
  const top = (input, id = 'pink-sports') => {
    const at = id === 'ocean-boat' ? { x: 300, z: -220 } : { x: 0, z: -20 }; // V_132: inside the world, its edge holds a car
    let v = { ...VEHICLE_SPECS.find((s) => s.id === id), ...at, y: 0, yaw: 0, speed: 20, nitro: 100 };
    for (let i = 0; i < 90; i++) v = stepVehicle({ ...v, nitro: 100, ...at }, { throttle: 1, ...input }, HZ, []);
    return v.speed;
  };
  assert.ok(Math.abs(top({ nitro: false, push: 1.3 }) - 32 * 1.3) < 0.01);
  assert.ok(Math.abs(top({ nitro: true, push: 1.3 }) - 32 * 1.45) < 0.01, 'nitro stays the cap');
  assert.equal(top({ nitro: false, push: 1.3 }, 'ocean-boat'), top({ nitro: false }, 'ocean-boat'));
});

// ---------- the stars ----------

test('every road star can be earned with a stock car, and plain driving misses the third one on ten of them', () => {
  let hard = 0;
  for (const c of C.CHALLENGES.filter((q) => !q.gates && q.kind !== 'aim')) {
    const low = C.KINDS[c.kind].low;
    let easy; let plain; let full;
    const best = (list) => (low ? Math.min(...list) : Math.max(...list));
    if (c.kind === 'speed') {
      const run = (id, nitro) => [0, Math.PI].map((dir) => trapRun(c, id, nitro, dir)).map((r) => { assert.equal(r.walls, 0, `${c.id}: the road is open`); return r.value; });
      easy = Math.min(...run('white-hatch', false));
      plain = best(FASTEST.flatMap((id) => run(id, false)));
      full = Math.min(...run('pink-sports', true));
    } else if (c.kind === 'jump') {
      easy = jumpRun(c, 'white-hatch', false);
      plain = best(FASTEST.map((id) => jumpRun(c, id, false)));
      full = jumpRun(c, 'pink-sports', true);
    } else if (c.kind === 'drift') {
      const runs = STOCK.map((id) => zoneRun(c, id));
      assert.ok(runs.every((r) => r.walls === 0), `${c.id}: ${JSON.stringify(runs)}`);
      easy = runs[0].points; plain = runs[2].points; full = runs[1].points;
    } else {
      const course = T.TRIAL_COURSES.find((q) => q.id === c.id);
      const runs = [lapRun(course, 'white-hatch'), ...FASTEST.map((id) => lapRun(course, id)), lapRun(course, 'pink-sports', { boost: true, nitro: true })];
      assert.ok(runs.every((r) => r.walls === 0), `${c.id}: ${JSON.stringify(runs)}`);
      easy = runs[0].time; plain = Math.min(runs[1].time, runs[2].time); full = runs[3].time;
    }
    assert.ok(C.starsFor(c, easy) >= 1, `${c.id}: a small car gets a star (${easy})`);
    assert.equal(C.starsFor(c, full), 3, `${c.id}: a sports car with everything gets three (${full})`);
    if (C.starsFor(c, plain) < 3) hard += 1;
  }
  assert.ok(hard >= 10, `${hard} third stars need the boost or nitro`);
});

test('the table: 20 on the road, 29 in all, and every district without a course has one', () => {
  const road = C.CHALLENGES.filter((c) => !c.gates && c.kind !== 'aim');
  assert.equal(road.length, 20);
  assert.equal(C.STAR_MAX, 87); // V_101: +aim, V_137: +4 VN road traps
  assert.equal(C.CHALLENGE_BY_ID.size, 29);
  for (const c of road) {
    const [a, b, d] = c.goals;
    assert.ok(C.KINDS[c.kind].low ? a > b && b > d : a < b && b < d, c.id);
    assert.ok(!isWaterPoint(c.x, c.z), c.id);
  }
  for (const c of road.filter((q) => q.kind === 'jump')) assert.ok(STUNT_RAMPS.some((r) => r.id === c.ramp), c.id);
  const inside = (d, c) => c.x >= d.minX - 9 && c.x <= d.maxX + 9 && c.z >= d.minZ - 9 && c.z <= d.maxZ + 9;
  for (const d of DISTRICTS) assert.ok(C.CHALLENGES.some((c) => inside(d, c)), `${d.id} has a challenge`);
});

test('a drift zone is open ground', () => {
  for (const c of R.ZONES) {
    for (let a = 0; a < 6.28; a += 0.3) {
      for (const r of [0, 8, R.ROAD.zoneR]) {
        const [x, z] = [c.x + Math.cos(a) * r, c.z + Math.sin(a) * r];
        assert.ok(!isWaterPoint(x, z) && !resolveBuildingCollisions(x, z, 1.9, BUILDINGS, 0).hit, `${c.id} at ${x.toFixed()}, ${z.toFixed()}`);
      }
    }
  }
});

test('a trap reads a car once per pass, and only at road level', () => {
  const [c] = R.TRAPS;
  const at = (z, more) => ({ kind: 'car', speed: 30, x: c.x, y: 0, z: c.z + z, ...more });
  let out = R.stepTraps({ last: null, off: null }, at(-20));
  out = R.stepTraps(out.st, at(20));
  assert.deepEqual(out.hit, { id: c.id, value: 108 }, 'a slow frame jumps right over the line and still counts');
  out = R.stepTraps(out.st, at(5));
  assert.equal(out.hit, null, 'turning round on the line reads nothing');
  out = R.stepTraps(out.st, at(40));
  assert.equal(R.stepTraps(out.st, at(0)).hit?.id, c.id, 'left it and came back');
  assert.equal(R.stepTraps({ last: null, off: null }, at(0, { y: 8 })).hit, null, 'over it');
  assert.equal(R.stepTraps({ last: null, off: null }, at(0, { kind: 'heli' })).hit, null);
  assert.equal(R.stepTraps({ last: null, off: null }, null).hit, null, 'on foot');
});

test('a drift zone counts its own ring, once per slide', () => {
  const [c] = R.ZONES;
  const combo = (points, active = true) => ({ active, points });
  let o = R.stepZone(R.zoneStart(), { x: c.x + 40, z: c.z }, combo(50), HZ);
  assert.equal(o.event, null, 'outside');
  o = R.stepZone(o.st, c, combo(60), HZ);
  assert.deepEqual([o.event, o.st.points], ['start', 10], 'points from before the ring stay out');
  o = R.stepZone(o.st, c, combo(100), HZ);
  const crash = R.stepZone(o.st, c, combo(0, false), HZ, { crashed: true });
  assert.equal(crash.event, 'drop');
  o = R.stepZone(o.st, { x: c.x + 30, z: c.z }, combo(130), HZ);
  assert.deepEqual([o.event, o.points], ['finish', 50], 'leaving ends it');
  o = R.stepZone(o.st, c, combo(200), HZ);
  assert.equal(o.event, null, 'the same slide does not start a second try');
  o = R.stepZone(o.st, c, combo(0, false), HZ);
  assert.equal(R.stepZone(o.st, c, combo(5), HZ).event, 'start');
});

test('a pass of a few seconds pays half a course, and nothing the second time', () => {
  const c = C.CHALLENGE_BY_ID.get('trap-coast');
  assert.equal(C.settle(c, c.goals[2], undefined, 0).cash, 525);
  assert.equal(C.settle(c, c.goals[2] + 5, c.goals[2], 0).cash, 0);
  assert.equal(C.settle(C.CHALLENGE_BY_ID.get('hue-loop'), 11, undefined, 0).cash, 1050);
});

test('an old star save still loads, and results read as words', () => {
  const old = C.cleanStars({ 'sky-coast': 27, 'sea-port': 52 });
  assert.equal(C.starTotal(old), 4);
  const now = C.cleanStars({ 'trap-coast': 141, 'jump-pink': 29, 'drift-beach': 'x', 'hue-loop': 11 });
  assert.equal(C.starTotal(now), 3 + 1 + 3);
  assert.equal(C.formatResult(C.CHALLENGE_BY_ID.get('trap-coast'), 141.4), '141 km/h');
  assert.equal(C.formatResult(C.CHALLENGE_BY_ID.get('hue-loop'), 11.62), '0:11.6');
});

test('speed lines and the landing roll follow the shake setting and stay small', () => {
  assert.equal(D.speedLineCount(20, 32, 1), 0);
  assert.ok(D.speedLineCount(32 * 1.3, 32, 1) >= 20);
  assert.equal(D.speedLineCount(40, 32, 0), 0, 'shake off: none');
  assert.equal(D.landRoll(4, 1), 0);
  assert.ok(Math.abs(D.landRoll(60, -1)) <= (2 * Math.PI) / 180 + 1e-9);
  let r = D.landRoll(20, 1);
  for (let i = 0; i < 90; i++) r = D.settleRoll(r, HZ);
  assert.equal(r, 0);
});
