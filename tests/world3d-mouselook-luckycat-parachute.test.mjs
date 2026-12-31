// V_11: first-person mouse-look, fewer scooters, Mèo Thần Tài collectibles, parachute.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLookDelta, cameraPitchLimits, firstPersonLookDir, FIRST_PERSON_ENTRY_PITCH, LOOK_SENSITIVITY,
  stepPlayer, PLAYER_RULES,
} from '../js/world3d-logic.js?v=137';
import { planStreetLife, STREETLIFE_RULES } from '../js/world3d-streetlife-logic.js?v=137';
import {
  LUCKY_CAT_RULES, LUCKY_CAT_SPECIALS, planLuckyCats, findLuckyCatPickup, nearestLuckyCat,
  radarChimeInterval, luckyCatReward, sanitizeFoundCats,
} from '../js/world3d-luckycat-logic.js?v=137';

// ---------- first-person mouse-look (bug: the view did not follow the mouse) ----------

test('locked mouse-look turns yaw and pitch from movementX/Y without a button', () => {
  const r = applyLookDelta({ yaw: 0, pitch: 0, dx: 100, dy: -50, mode: 'firstperson', locked: true });
  assert.ok(Math.abs(r.yaw - -100 * LOOK_SENSITIVITY.lockYaw) < 1e-9);
  assert.ok(Math.abs(r.pitch - -50 * LOOK_SENSITIVITY.lockPitch) < 1e-9);
});

test('mouse-look drops the one-off huge jump browsers send right after locking', () => {
  const r = applyLookDelta({ yaw: 0.5, pitch: 0.1, dx: -640, dy: -360, mode: 'firstperson', locked: true });
  assert.deepEqual(r, { yaw: 0.5, pitch: 0.1 });
  // A drag (not locked) of the same size is a real drag and still turns the camera.
  assert.notEqual(applyLookDelta({ yaw: 0.5, pitch: 0.1, dx: -640, mode: 'normal' }).yaw, 0.5);
});

test('first person can look far up and down; a third-person vehicle camera stays above', () => {
  const fp = cameraPitchLimits('firstperson');
  assert.ok(fp.min <= -1.2 && fp.max >= 1.2);
  const tp = cameraPitchLimits('normal');
  assert.ok(cameraPitchLimits('normal', false, { vehicle: true }).min > 0); // V_53: on foot may look up (world3d-v53.test)
  assert.equal(applyLookDelta({ pitch: 0, dy: -10000, mode: 'firstperson' }).pitch, fp.min);
  assert.equal(applyLookDelta({ pitch: 0.3, dy: 10000, mode: 'normal' }).pitch, tp.max);
  assert.ok(Math.abs(FIRST_PERSON_ENTRY_PITCH) < 0.15, 'entering first person looks near the horizon');
});

test('the first-person view direction matches where W walks', () => {
  for (const yaw of [0, 0.8, -2.1, 3]) {
    const d = firstPersonLookDir(yaw, 0);
    const p = stepPlayer({ x: 0, y: 0, z: 0, vy: 0, yaw: 0 }, { forward: 1, cameraYaw: yaw }, 0.05, [], []);
    const len = Math.hypot(p.x, p.z);
    assert.ok(Math.abs(p.x / len - d.x) < 1e-6 && Math.abs(p.z / len - d.z) < 1e-6, `yaw ${yaw}`);
  }
  assert.ok(firstPersonLookDir(0, 0.5).y < 0, 'positive pitch looks down');
});

// ---------- fewer scooters ----------

test('scooter rows are about a quarter of V_10 (687 -> under 320 after V_137 expansion)', () => {
  const plan = planStreetLife();
  assert.ok(plan.scooters.length < 320, `scooters ${plan.scooters.length}`);
  assert.ok(plan.scooters.length > 60, 'the street still has some scooters');
  assert.ok(STREETLIFE_RULES.scooterRowChance <= 0.15);
});

// ---------- Mèo Thần Tài ----------

test('16 lucky cats, deterministic, spread out, specials on their surfaces', () => {
  const a = planLuckyCats();
  assert.deepEqual(a, planLuckyCats());
  assert.equal(a.length, LUCKY_CAT_RULES.total);
  assert.equal(new Set(a.map((c) => c.id)).size, a.length);
  for (let i = 0; i < a.length; i++) {
    for (let j = i + 1; j < a.length; j++) {
      assert.ok(Math.hypot(a[i].x - a[j].x, a[i].z - a[j].z) >= LUCKY_CAT_RULES.minGap, `${a[i].id} vs ${a[j].id}`);
    }
  }
  const roof = a.find((c) => c.id === 'cat-hotel-roof');
  assert.equal(roof.y, 22, 'hotel cat sits on the rooftop');
  assert.ok(a.find((c) => c.id === 'cat-ramp-pink').y > 4, 'ramp cat sits near the top of the ramp');
  assert.equal(a.slice(0, LUCKY_CAT_SPECIALS.length).length, 4);
  const filtered = planLuckyCats({ isClear: (x) => x < 0 });
  assert.ok(filtered.slice(4).every((c) => c.x < 0), 'isClear filters the random spots');
});

test('lucky cat pickup, radar and rewards', () => {
  const cats = planLuckyCats();
  const c = cats[0];
  const found = new Set();
  assert.equal(findLuckyCatPickup(cats, found, c.x + 1, c.y, c.z), c.id);
  assert.equal(findLuckyCatPickup(cats, found, c.x, c.y - 10, c.z), null, 'too far below (street under the rooftop)');
  found.add(c.id);
  assert.equal(findLuckyCatPickup(cats, found, c.x, c.y, c.z), null, 'a found cat cannot be found twice');
  const near = nearestLuckyCat(cats, new Set(), c.x + 10, c.z);
  assert.equal(near.id, c.id);
  assert.ok(radarChimeInterval(1) < radarChimeInterval(40), 'chimes speed up as you get close');
  assert.deepEqual(luckyCatReward(3), { cash: LUCKY_CAT_RULES.rewardCash, complete: false });
  assert.equal(luckyCatReward(16).complete, true);
  assert.equal(luckyCatReward(16).cash, LUCKY_CAT_RULES.rewardCash + LUCKY_CAT_RULES.completeBonus);
  assert.deepEqual([...sanitizeFoundCats([c.id, c.id, 'bogus', 7, null], cats)], [c.id]);
  assert.equal(sanitizeFoundCats('nope', cats).size, 0);
});

// ---------- parachute ----------

const fall = (start, steps, input = {}) => {
  let p = start;
  const trace = [];
  for (let i = 0; i < steps; i++) { p = stepPlayer(p, { cameraYaw: 0, ...input }, 0.05, [], []); trace.push(p); }
  return trace;
};

test('the parachute opens on a long fall and slows it down, then closes on landing', () => {
  const trace = fall({ x: 0, y: 40, z: 0, vy: 0, yaw: 0 }, 400);
  const open = trace.findIndex((p) => p.parachute);
  assert.ok(open > 0 && open < 10, `opens early in the fall (step ${open})`);
  const mid = trace[open + 40];
  assert.ok(mid.parachute && mid.vy >= -PLAYER_RULES.parachuteFallSpeed - 0.05, `slow fall vy=${mid.vy}`);
  const landed = trace[trace.length - 1];
  assert.equal(landed.y, 0);
  assert.equal(landed.parachute, false);
});

test('a normal jump never opens the parachute; gliding is faster than walking', () => {
  const jump = fall({ x: 0, y: 0, z: 0, vy: 0, yaw: 0 }, 40, { jump: true });
  assert.ok(jump.every((p) => !p.parachute));
  const glide = stepPlayer({ x: 0, y: 30, z: 0, vy: -2, yaw: 0, parachute: true, vz: -PLAYER_RULES.parachuteGlideSpeed }, { forward: 1, cameraYaw: 0 }, 0.05, [], []);
  assert.ok(Math.abs(glide.z) > PLAYER_RULES.walkSpeed * 0.05 * 0.8);
  assert.equal(glide.speed, PLAYER_RULES.parachuteGlideSpeed);
});

test('new pure logic modules stay free of DOM and Three.js', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const f of ['js/world3d-luckycat-logic.js']) {
    const src = await readFile(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.ok(!/document\.|window\.|THREE|localStorage/.test(src), f);
  }
});

test('V_17: holding Shift (the ⚡ toggle on touch) under the parachute dives down about 3x faster, and the chute stays open', () => {
  const start = { x: 0, y: 60, z: 0, vy: -3, yaw: 0, parachute: true };
  const calm = fall(start, 30);
  const dive = fall(start, 30, { dive: true, sprint: true });
  const steerHard = fall(start, 30, { sprint: true, forward: 1 }); // sprint alone never dives (touch: a full joystick push sets dive too, V_27)
  assert.ok(Math.abs(steerHard[steerHard.length - 1].vy + PLAYER_RULES.parachuteFallSpeed) < 0.1);
  const calmVy = calm[calm.length - 1].vy;
  const diveVy = dive[dive.length - 1].vy;
  assert.ok(Math.abs(calmVy + PLAYER_RULES.parachuteFallSpeed) < 0.1, `calm sink ${calmVy}`);
  assert.ok(Math.abs(diveVy + PLAYER_RULES.parachuteDiveFallSpeed) < 0.1, `dive sink ${diveVy}`);
  assert.ok(dive[dive.length - 1].y < calm[calm.length - 1].y - 8, 'diving loses height much faster');
  assert.ok(dive.every((p) => p.parachute), 'the canopy stays open while diving');
  // Letting go of Shift eases back to the gentle sink.
  const after = fall(dive[dive.length - 1], 30);
  assert.ok(Math.abs(after[after.length - 1].vy + PLAYER_RULES.parachuteFallSpeed) < 0.1);
});
