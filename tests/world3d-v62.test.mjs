import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  VIEW_FADE, segmentHitsCylinder, viewBlockingProps, buildPropGrid,
} from '../js/world3d-logic.js?v=129';

const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
const art = readFileSync(new URL('../js/world3d-art.js', import.meta.url), 'utf8');

test('V_62: a camera line through a café canopy band hits it; one under or past it does not', () => {
  const f = VIEW_FADE.cafe;
  // Camera 6 m behind and 3 m up, player chest at 1.2 m, canopy halfway between.
  assert.equal(segmentHitsCylinder(0, 3.4, 6, 0, 1.2, 0, 0, 3, f.r, f.y0, f.y1), true);
  // Same line, canopy 3 m to the side: miss.
  assert.equal(segmentHitsCylinder(0, 3.4, 6, 0, 1.2, 0, 3, 3, f.r, f.y0, f.y1), false);
  // Line that stays under the canopy band (low camera).
  assert.equal(segmentHitsCylinder(0, 1.5, 6, 0, 1.2, 0, 0, 3, f.r, f.y0, f.y1), false);
  // Line entirely above the band.
  assert.equal(segmentHitsCylinder(0, 9, 6, 0, 8, 0, 0, 3, f.r, f.y0, f.y1), false);
  // Vertical line straight through the centre.
  assert.equal(segmentHitsCylinder(0, 4, 0, 0, 1, 0, 0, 0, f.r, f.y0, f.y1), true);
  // Prop beyond the player (t > 1) never blocks.
  assert.equal(segmentHitsCylinder(0, 3.4, 6, 0, 1.2, 0, 0, -3, f.r, f.y0, f.y1), false);
});

test('V_62: viewBlockingProps returns only blocking, standing café items and ignores bad input', () => {
  const a = { kind: 'cafe', x: 0, z: 3 };
  const b = { kind: 'cafe', x: 10, z: 3 };
  const down = { kind: 'cafe', x: 0, z: 2, down: true };
  const pole = { kind: 'pole', x: 0, z: 4 };
  const grid = buildPropGrid([a, b, down, pole]);
  const cam = { x: 0, y: 3.4, z: 6 };
  const player = { x: 0, y: 1.2, z: 0 };
  assert.deepEqual(viewBlockingProps(cam, player, grid), [a]);
  const out = [b];
  assert.equal(viewBlockingProps(cam, player, grid, undefined, out), out, 'writes into out');
  assert.deepEqual(out, [a], 'clears out first');
  assert.deepEqual(viewBlockingProps({ x: NaN, y: 3, z: 6 }, player, grid), []);
  assert.deepEqual(viewBlockingProps(cam, player, null), []);
  // A teleport mid-lerp makes a very long line: no scan.
  assert.deepEqual(viewBlockingProps({ x: -400, y: 3, z: 400 }, player, grid), []);
});

test('V_62: the café canopy is the patio view-fade part and the camera step restores it', () => {
  assert.match(art, /g\.userData\.viewFade = canopy/);
  assert.match(world, /this\._stepViewFade\(\);/);
  assert.match(world, /part\.visible = true;/);
});

// ---- V_62 audit fixes: untrusted saves and packets, NaN and negative time ----
import { cleanGear, patchPrice, ARMOR_BY_ID, wearArmor, iconRow, heartRow, stepStamina, newStamina, withStaminaMax } from '../js/world3d-gear-logic.js?v=129';
import { cleanLoadout, WEAPON_BY_ID, buyWeapon, newLoadout, applyDamage, newFighter } from '../js/world3d-combat-logic.js?v=129';
import { homeToward } from '../js/world3d-aim-logic.js?v=129';
import { cleanWeather, packWeather } from '../js/world3d-worldsync-logic.js?v=129';
import { cleanPin } from '../js/world3d-gps-logic.js?v=129';
import { ghostAt, cleanTrialSave } from '../js/world3d-trial-logic.js?v=129';
import { stepTimingGame, createTimingGame } from '../js/world3d-room-actions-logic.js?v=129';
import { spendCash, earnCash, cleanCash, CASH_MAX, clampDt, stepWanted } from '../js/world3d-logic.js?v=129';
import { createTaskState } from '../js/world3d-tasks.js?v=129';
import { createCollectionState, FISH_SPECIES } from '../js/world3d-activities-logic.js?v=129';
import { cleanAccessory, ALLOWED_ACCESSORIES } from '../js/world3d-mp-logic.js?v=129';

const PROTO_KEYS = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf'];

test('V_62: id tables have no prototype, so a saved "constructor" is not armor or a weapon', () => {
  for (const k of PROTO_KEYS) {
    assert.equal(ARMOR_BY_ID[k], undefined, `armor ${k}`);
    assert.equal(WEAPON_BY_ID[k], undefined, `weapon ${k}`);
  }
  assert.deepEqual(cleanGear({ owned: PROTO_KEYS, worn: 'constructor' }), { owned: [], worn: null });
  assert.equal(patchPrice('constructor'), 100);
  const g = { owned: [], worn: null };
  assert.equal(wearArmor(g, 'constructor'), g);
  const lo = cleanLoadout({ owned: PROTO_KEYS, slots: { melee: 'constructor' } });
  assert.ok(!PROTO_KEYS.some((k) => lo.owned.includes(k)));
  assert.ok(!Object.values(lo.slots).some((id) => PROTO_KEYS.includes(id)));
  const base = newLoadout();
  assert.equal(buyWeapon(base, 'constructor'), base);
  // real ids still work
  const real = Object.keys(ARMOR_BY_ID)[0];
  assert.deepEqual(cleanGear({ owned: [real], worn: real }), { owned: [real], worn: real });
});

test('V_62: cleanWeather takes integer indexes only', () => {
  const good = packWeather({ mode: 'auto', active: 'clear', timer: 5, rainbowTimer: 0 }) || [0, 0, 5, 0];
  assert.ok(cleanWeather([0, 0, 5, 0]));
  for (const bad of [['length', 'length', 0, 0], ['constructor', 1, 0, 0], ['1', 0, 0, 0], [0.5, 0, 0, 0], [0, '0', 0, 0]]) {
    assert.equal(cleanWeather(bad), null, JSON.stringify(bad));
  }
  assert.ok(Array.isArray(good));
});

test('V_62: cleanPin takes numbers only', () => {
  for (const bad of [{ x: null, z: '' }, { x: [5], z: '7' }, { x: '3', z: 4 }, { x: NaN, z: 1 }, { x: 1, z: Infinity }]) {
    assert.equal(cleanPin(bad), undefined, JSON.stringify(bad));
  }
  const ok = cleanPin({ x: 10, z: -20 });
  assert.ok(ok && Number.isFinite(ok.x) && Number.isFinite(ok.z));
  assert.equal(cleanPin({ clear: true }), null);
});

test('V_62: the trial ghost survives a bad time and a junk save', () => {
  const ghost = [[0, 0, 0], [1, 0, 0], [2, 0, 0]];
  assert.deepEqual(ghostAt(ghost, NaN), ghostAt(ghost, 0));
  assert.ok(ghostAt(ghost, Infinity));
  assert.equal(cleanTrialSave({ best: 1e-9, ghost }), null, 'an impossible best lap is junk');
  assert.deepEqual(cleanTrialSave({ best: 30, ghost: [[0, 0, 0], [1e300, 0, 0]] }).ghost, [], 'far-off sample drops the ghost');
});

test('V_62: the timing game bounces in closed form and never hangs', () => {
  const g = createTimingGame('shop', 1);
  for (const dt of [Infinity, 1e8, NaN, -5, 0.016, 0.9]) {
    const n = stepTimingGame(g, dt);
    assert.ok(n.pos >= 0 && n.pos <= 1, `pos in range for dt ${dt}: ${n.pos}`);
    assert.ok(n.dir === 1 || n.dir === -1);
  }
  // Matches a fine-stepped bounce over 0.9 s.
  let fine = g;
  for (let i = 0; i < 900; i++) fine = stepTimingGame(fine, 0.001);
  const big = stepTimingGame(g, 0.9);
  assert.ok(Math.abs(big.pos - fine.pos) < 1e-6, `${big.pos} vs ${fine.pos}`);
  assert.equal(big.dir, fine.dir);
});

test('V_62: money stays a finite number', () => {
  assert.deepEqual(spendCash(NaN, 10), { ok: false, balance: NaN });
  assert.equal(earnCash(NaN, 5), 5);
  assert.equal(earnCash(1.7e308, 1e308), CASH_MAX);
  assert.equal(earnCash(10, Infinity), 10);
  assert.equal(cleanCash(1e300), cleanCash(undefined), 'a huge saved wallet starts over');
  assert.equal(cleanCash(500), 500);
});

test('V_62: negative or NaN dt never runs time backwards', () => {
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(NaN), 0);
  assert.equal(clampDt(1), 0.05);
  const w = { stars: 2, timer: 5 };
  assert.equal(stepWanted(w, -3).timer, 5, 'wanted time does not grow');
  assert.deepEqual(homeToward({ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, -0.1), { x: 0, y: 0, z: 1 }, 'no turn away on a negative dt');
});

test('V_62: NaN damage and bad caps leave fighters and stamina sane', () => {
  const f = newFighter();
  const r = applyDamage(f, NaN);
  assert.equal(r.f.hp, f.hp);
  assert.equal(r.killed, false);
  const st = newStamina();
  const s2 = stepStamina({ ...st, v: 50, idle: 99 }, { dt: 1, refillMul: NaN }).st;
  assert.ok(Number.isFinite(s2.v));
  assert.equal(withStaminaMax(st, NaN), st);
  assert.deepEqual(heartRow(0, 0), Array(10).fill('empty'));
  assert.deepEqual(iconRow(NaN, 100), Array(10).fill('empty'));
});

test('V_62: saved tasks, collection and accessory are checked', () => {
  const t = createTaskState({ unlocked: true, completedCount: '5', streak: 1e999, bestStreak: -3, unlockedAccessories: ['halo', 'junk', 'constructor'] });
  assert.equal(t.completedCount, 0);
  assert.equal(t.streak, 0);
  assert.equal(t.bestStreak, 0);
  assert.deepEqual(t.unlockedAccessories, ['halo']);
  assert.equal(createTaskState({ completedCount: 7.6 }).completedCount, 7);
  const fishId = FISH_SPECIES[0].id;
  const c = createCollectionState({
    fish: { [fishId]: { count: 1e999, bestCm: 30 }, junk: { count: 3 } },
    critters: { nope: { count: 2 } },
    unlockedAccessories: ['star_wings', 'junk'],
    landmarks: ['bai-bien', 7],
  });
  assert.deepEqual(Object.keys(c.fish), [fishId]);
  assert.ok(Number.isFinite(c.fish[fishId].count));
  assert.deepEqual(c.critters, {});
  assert.deepEqual(c.unlockedAccessories, ['star_wings']);
  assert.deepEqual(c.landmarks, ['bai-bien']);
  assert.equal(cleanAccessory('crown'), 'crown');
  for (const bad of ['constructor', 'junk', 5, null]) assert.equal(cleanAccessory(bad), 'none');
  assert.ok(ALLOWED_ACCESSORIES.has('star_wings') && ALLOWED_ACCESSORIES.has('halo'));
  assert.match(world, /this\.accessory = cleanAccessory\(loadJSON\('w3d-accessory'/);
});

test('V_62: runtime fixes stay wired (cash save, respawn cleanup, guest bubbles, car boom owner, gun cache)', () => {
  assert.match(world, /this\.cash = earnCash\(this\.cash, ev\.cash\);\n\s*saveJSON\('w3d-cash', this\.cash\);/);
  const leave = world.slice(world.indexOf('  leaveAllPlaces() {'), world.indexOf('  _standUp() {'));
  assert.match(leave, /this\._endTransientActions\(\);/);
  assert.match(leave, /cancelFishing\(\{ silent: true \}\)/);
  assert.match(leave, /this\._boarding = null/);
  const tele = world.slice(world.indexOf('  _teleportTo(spot) {'), world.indexOf('  _teleportTo(spot) {') + 600);
  assert.match(tele, /this\._endTransientActions\(\);/);
  const net = world.slice(world.indexOf('  _stepNetNpc(npc, dt) {'), world.indexOf('  _stepNetNpc(npc, dt) {') + 1200);
  assert.match(net, /stepNpcBubble\(npc, dt\)/);
  const wreck = readFileSync(new URL('../js/world3d-wreck.js', import.meta.url), 'utf8');
  assert.match(wreck, /carBoomAllowed\(fx\.id, this\.w\._carOwner/);
  const guns = readFileSync(new URL('../js/world3d-guns.js', import.meta.url), 'utf8');
  assert.match(guns, /GUN_GEO\.get\(w\.id\)/);
  const combat = readFileSync(new URL('../js/world3d-combat.js', import.meta.url), 'utf8');
  assert.match(combat, /f\.t \+= dt;/);
});

import { boardPose, startBoarding, BOARD_POSE } from '../js/world3d-board-logic.js?v=129';
import { getSeatWorldPos, createEjectedDriver } from '../js/world3d-logic.js?v=129';

test('V_62: the carjack door, the thrown-out driver and the exit side are all on the driver seat side', () => {
  for (const yaw of [0, 0.7, Math.PI / 2, 2.5, -1.2, Math.PI]) {
    const car = { id: 'c', x: 10, y: 0, z: -4, yaw, kind: 'car' };
    const seat = getSeatWorldPos(car, 0);
    const right = { x: -Math.cos(yaw), z: Math.sin(yaw) }; // the car's right side (passenger)
    const side = (p) => (p.x - car.x) * right.x + (p.z - car.z) * right.z; // > 0 on the right
    assert.ok(side(seat) < 0, 'driver seat on the left');
    const b = { ...startBoarding(car, { x: car.x + 3, z: car.z }), jack: true, need: 1 };
    const grab = boardPose({ ...b, t: 0 }, seat, { x: car.x + 3, y: 0, z: car.z }, 0);
    const atDoor = boardPose({ ...b, t: BOARD_POSE.reachEnd }, seat, { x: car.x + 3, y: 0, z: car.z }, 0);
    assert.ok(side(atDoor) < side(seat), `door outside the driver seat at yaw ${yaw}`);
    assert.ok(grab);
    const ej = createEjectedDriver(car, 1);
    assert.ok(ej.vx * right.x + ej.vz * right.z < 0, `driver flung out the left at yaw ${yaw}`);
  }
  assert.match(world, /const sides = preferRight \? \[-1, 1\] : \[1, -1\];/);
});

import { carBoomAllowed } from '../js/world3d-carsync-logic.js?v=129';
import { stepNpcBubble, stepNpcHop } from '../js/world3d-npc-step.js?v=129';

test('V_62: a car boom counts only from the owner or the host', () => {
  assert.equal(carBoomAllowed('g2', 'g1', { connected: true, hostId: 'h' }), false, 'a bystander guest');
  assert.equal(carBoomAllowed('g1', 'g1', { connected: true, hostId: 'h' }), true, 'the driver');
  assert.equal(carBoomAllowed('h', 'g1', { connected: true, hostId: 'h' }), true, 'the host');
  assert.equal(carBoomAllowed('g2', 'h', { connected: true, hostId: 'h' }), false);
  assert.equal(carBoomAllowed('g2', 'me', { connected: false }), true, 'solo');
});

test('V_62: NPC bubbles time out and hops land', () => {
  const removed = [];
  const npc = { bubble: {}, bubbleTimer: 0.1, y: 0, vy: 6.5, mesh: { root: { remove: (b) => removed.push(b) } } };
  for (let i = 0; i < 100; i++) { stepNpcBubble(npc, 0.05); stepNpcHop(npc, 0.05); }
  assert.equal(npc.bubble, null);
  assert.equal(removed.length, 1);
  assert.equal(npc.y, 0);
  assert.equal(npc.vy, 0);
});
