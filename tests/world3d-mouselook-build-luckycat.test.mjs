// V_11: first-person mouse-look, fewer scooters, Mèo Thần Tài collectibles, parachute, crayon block building.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLookDelta, cameraPitchLimits, firstPersonLookDir, FIRST_PERSON_ENTRY_PITCH, LOOK_SENSITIVITY,
  stepPlayer, PLAYER_RULES, PLATFORMS, getGroundHeight,
} from '../js/world3d-logic.js';
import { planStreetLife, STREETLIFE_RULES } from '../js/world3d-streetlife-logic.js';
import {
  LUCKY_CAT_RULES, LUCKY_CAT_SPECIALS, planLuckyCats, findLuckyCatPickup, nearestLuckyCat,
  radarChimeInterval, luckyCatReward, sanitizeFoundCats,
} from '../js/world3d-luckycat-logic.js';
import {
  BUILD_RULES, BUILD_COLORS, createBuildState, cellOf, cellCenter, buildTargetCell, columnHeight,
  placeBlock, removeTopBlock, buildPlatforms, resolveBlockCollisions, serializeBuild, deserializeBuild,
} from '../js/world3d-build-logic.js';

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

test('first person can look far up and down; third person stays above the ground', () => {
  const fp = cameraPitchLimits('firstperson');
  assert.ok(fp.min <= -1.2 && fp.max >= 1.2);
  const tp = cameraPitchLimits('normal');
  assert.ok(tp.min > 0);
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

test('scooter rows are about a quarter of V_10 (687 -> under 260)', () => {
  const plan = planStreetLife();
  assert.ok(plan.scooters.length < 260, `scooters ${plan.scooters.length}`);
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
  const glide = stepPlayer({ x: 0, y: 30, z: 0, vy: -2, yaw: 0, parachute: true }, { forward: 1, cameraYaw: 0 }, 0.05, [], []);
  assert.ok(Math.abs(glide.z) > PLAYER_RULES.walkSpeed * 0.05 * 0.8);
  assert.equal(glide.speed, PLAYER_RULES.parachuteGlideSpeed);
});

// ---------- Xây Bút Sáp (build mode) ----------

test('grid cells and the target cell in front of the camera', () => {
  assert.deepEqual(cellOf(0.1, -0.1), { ix: 0, iz: -1 });
  const c = cellCenter(2, -3);
  assert.deepEqual(cellOf(c.x, c.z), { ix: 2, iz: -3 });
  // Camera yaw 0 looks toward -z, so the target is in front (smaller z).
  const t = buildTargetCell(0.75, 0.75, 0);
  assert.equal(t.ix, 0);
  assert.ok(t.iz < 0);
});

test('placing stacks blocks, respects the ground check, layer cap and block cap', () => {
  const st = createBuildState();
  assert.equal(placeBlock(st, 0, 0, BUILD_COLORS[2]).block.iy, 0);
  assert.equal(placeBlock(st, 0, 0, BUILD_COLORS[3]).block.iy, 1);
  assert.equal(columnHeight(st, 0, 0), 2);
  assert.equal(placeBlock(st, 5, 5, BUILD_COLORS[0], () => false).reason, 'blocked');
  // Stacking on an existing column skips the ground check (you build on your own blocks).
  assert.equal(placeBlock(st, 0, 0, BUILD_COLORS[0], () => false).ok, true);
  for (let i = 0; i < BUILD_RULES.maxLayers; i++) placeBlock(st, 1, 1);
  assert.equal(placeBlock(st, 1, 1).reason, 'tall');
  const big = createBuildState();
  for (let i = 0; big.blocks.length < BUILD_RULES.maxBlocks; i++) placeBlock(big, i % 50, Math.floor(i / 50));
  assert.equal(placeBlock(big, 999, 0).reason, 'full');
  assert.equal(placeBlock(createBuildState(), 0, 0, '#not-a-color').block.c, BUILD_COLORS[0]);
});

test('removing takes the top block off; empty columns disappear', () => {
  const st = createBuildState();
  placeBlock(st, 0, 0, BUILD_COLORS[1]);
  placeBlock(st, 0, 0, BUILD_COLORS[4]);
  assert.equal(removeTopBlock(st, 0, 0).c, BUILD_COLORS[4]);
  assert.equal(removeTopBlock(st, 0, 0).c, BUILD_COLORS[1]);
  assert.equal(removeTopBlock(st, 0, 0), null);
  assert.equal(st.blocks.length, 0);
  assert.equal(st.columns.size, 0);
});

test('blocks are walkable steps, and tall columns are walls', () => {
  const st = createBuildState();
  placeBlock(st, 0, -2);                  // one block: a step
  for (let i = 0; i < 3; i++) placeBlock(st, 3, -2); // three blocks: a wall
  const plats = buildPlatforms(st);
  const step = cellCenter(0, -2);
  assert.equal(getGroundHeight(step.x, 0, step.z, [...PLATFORMS, ...plats]), BUILD_RULES.cell);
  // Walking forward (-z) onto the single block steps the player up.
  let p = { x: step.x, y: 0, z: step.z + 2, vy: 0, yaw: 0 };
  for (let i = 0; i < 20; i++) {
    p = stepPlayer(p, { forward: 1, cameraYaw: 0, solidColumns: (x, z, r, y) => resolveBlockCollisions(x, z, r, y, plats) }, 0.05, [], plats);
  }
  assert.ok(p.y >= BUILD_RULES.cell - 0.01 || p.z < step.z - 1, 'walked up onto or over the block');
  // The 3-high column pushes the player out.
  const wall = cellCenter(3, -2);
  const pushed = resolveBlockCollisions(wall.x, wall.z, PLAYER_RULES.radius, 0, plats);
  assert.equal(pushed.hit, true);
  assert.ok(Math.abs(pushed.x - wall.x) > 0.7 || Math.abs(pushed.z - wall.z) > 0.7);
  // Standing on top of it, it is floor, not wall.
  assert.equal(resolveBlockCollisions(wall.x, wall.z, PLAYER_RULES.radius, 3 * BUILD_RULES.cell, plats).hit, false);
});

test('builds save and load, and bad saves are cleaned', () => {
  const st = createBuildState();
  placeBlock(st, 2, 3, BUILD_COLORS[5]);
  placeBlock(st, 2, 3, BUILD_COLORS[6]);
  placeBlock(st, -4, 1, BUILD_COLORS[7]);
  const back = deserializeBuild(serializeBuild(st));
  const sorted = (rows) => rows.map(String).sort();
  assert.deepEqual(sorted(serializeBuild(back)), sorted(serializeBuild(st)));
  const dirty = deserializeBuild([[0, 0, 5, 1], 'x', [1.5, 0, 0, 0], [0, 0, 9, 99], [9999, 0, 0, 0]]);
  assert.equal(dirty.blocks.length, 2, 'bad rows dropped');
  assert.deepEqual(dirty.blocks.map((b) => b.iy), [0, 1], 'layers re-stacked from the ground');
  assert.equal(dirty.blocks[1].c, BUILD_COLORS[0], 'unknown colour falls back');
  assert.equal(deserializeBuild(null).blocks.length, 0);
});

test('new pure logic modules stay free of DOM and Three.js', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const f of ['js/world3d-luckycat-logic.js', 'js/world3d-build-logic.js']) {
    const src = await readFile(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.ok(!/document\.|window\.|THREE|localStorage/.test(src), f);
  }
});
