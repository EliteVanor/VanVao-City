// V_39: input feel, driving feel, combat feel, co-op smoothing, first-use hitches.
import { VIEWS } from '../js/world3d-view-logic.js?v=124';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import {
  stickThrottle, STICK_RESPONSE, stepPlayer, PLAYER_RULES,
  steerGrip, smoothSteer, STEER_FEEL, stepVehicle,
  addShake, stepShake, shakeOffset, blastShake, crashShake, CAMERA_SHAKE, SHAKE_KICK,
} from '../js/world3d-logic.js?v=124';
import { WEAPONS, shotKick, flinchPush, flinchLean, COMBAT_RULES, WEAPON_BY_ID } from '../js/world3d-combat-logic.js?v=124';
import { trackRemote, predictRemote, stepRemote, REMOTE_SMOOTH } from '../js/world3d-mp-logic.js?v=124';
import { warmShaders } from '../js/world3d-batch.js?v=124';
import { worldSource } from './world-source.mjs';

const ROOT = new URL('../', import.meta.url);

// ---- input feel: the touch stick is analog ----

test('V_39 stick: a resting thumb does nothing, a light push walks slowly, 60% push is full speed', () => {
  assert.equal(stickThrottle(0), 0);
  assert.equal(stickThrottle(STICK_RESPONSE.dead), 0, 'inside the dead zone');
  const light = stickThrottle(STICK_RESPONSE.dead + 0.01);
  assert.ok(light >= STICK_RESPONSE.min && light < STICK_RESPONSE.min + 0.05, `just past the dead zone walks at min (${light})`);
  assert.equal(stickThrottle(STICK_RESPONSE.full), 1);
  assert.equal(stickThrottle(1.41), 1, 'diagonal keys stay at 1');
  let last = 0;
  for (let m = 0; m <= 1.001; m += 0.02) { const t = stickThrottle(m); assert.ok(t >= last); last = t; }
  assert.equal(stickThrottle(NaN), 0);
});

test('V_39 stepPlayer: a half push moves slower than a full push; keys still walk at full speed', () => {
  const p = { x: 0, y: 0, z: 0, vy: 0, yaw: 0 };
  // V_89: legs need a tenth of a second to reach their speed, so look at one step after a second of walking.
  const run = (forward) => {
    let q = p;
    for (let i = 0; i < 20; i++) q = stepPlayer(q, { forward, right: 0, cameraYaw: 0 }, 0.05, [], []);
    return stepPlayer({ ...q, x: 0, z: 0 }, { forward, right: 0, cameraYaw: 0 }, 0.05, [], []);
  };
  const keys = run(1);
  const light = run(0.25);
  const rest = run(0.08);
  assert.ok(Math.abs(Math.hypot(keys.x, keys.z) - PLAYER_RULES.walkSpeed * 0.05) < 1e-6, 'keys: full walk');
  assert.ok(Math.hypot(light.x, light.z) < Math.hypot(keys.x, keys.z) * 0.7, 'light push is slower');
  assert.ok(Math.hypot(light.x, light.z) > 0, 'light push moves');
  assert.equal(rest.moving, false, 'a resting thumb does not walk');
  assert.ok(light.speed < keys.speed, 'the walk animation slows with it');
});

test('V_39 the joystick knob travel follows the drawn ring', () => {
  const src = readFileSync(new URL('js/world3d-touch.js', ROOT), 'utf8');
  assert.match(src, /maxR = Math\.max\(32, \(joy\?\.getBoundingClientRect\(\)\.width/);
});

// ---- driving feel ----

test('V_39 steerGrip: builds up to 6 m/s, eases to highMul at top speed, never above 1', () => {
  assert.equal(steerGrip(0, 26), 0);
  assert.equal(steerGrip(6, 26), 1);
  assert.equal(steerGrip(13, 26), 1, 'full grip up to half the top speed');
  assert.ok(Math.abs(steerGrip(26, 26) - STEER_FEEL.highMul) < 1e-9);
  assert.ok(Math.abs(steerGrip(38, 26) - STEER_FEEL.highMul) < 1e-9, 'nitro past max keeps highMul');
  for (let v = 0; v < 40; v += 0.5) { const g = steerGrip(v, 26); assert.ok(g >= 0 && g <= 1); }
});

test('V_39 smoothSteer: a key tap no longer snaps to full lock in one frame', () => {
  const dt = 1 / 60;
  let s = smoothSteer(0, 1, dt);
  assert.ok(s > 0 && s < 0.2, `first frame is a fraction of the lock (${s})`);
  let frames = 1;
  while (s < 1 && frames < 100) { s = smoothSteer(s, 1, dt); frames++; }
  assert.ok(frames >= 6 && frames <= 12, `full lock in about 0.1-0.2 s (${frames} frames)`);
  let back = 0;
  while (s > 0 && back < 100) { s = smoothSteer(s, 0, dt); back++; }
  assert.ok(back < frames, 'returns to centre faster than it turns in');
  assert.equal(smoothSteer(0.5, -3, 10), -1, 'clamped to the lock');
  assert.equal(smoothSteer(NaN, 0, dt), 0);
  assert.equal(smoothSteer(0.3, 1, -1), 0.3, 'a negative dt changes nothing');
});

test('V_39 a car at top speed turns less per second than one at town speed', () => {
  const car = (speed) => ({ x: 0, z: 0, y: 0, yaw: 0, kind: 'car', speed, maxSpeed: 26, accel: 22, nitro: 100 });
  const yawAt = (v) => stepVehicle(car(v), { throttle: 1, steer: 1 }, 0.02, []).yaw;
  assert.ok(yawAt(26) < yawAt(12) * 0.8, 'top speed is calmer');
  assert.ok(yawAt(12) > yawAt(3), 'a crawling car still turns less than a moving one');
});

// ---- camera shake ----

test('V_39 shake: clamps to 1, drains to 0, and moves the camera by trauma squared within the limits', () => {
  assert.equal(addShake(0.9, 0.5), 1);
  assert.equal(addShake(0.2, -1), 0.2, 'negative kicks are ignored');
  assert.equal(addShake(NaN, 0.3), 0.3);
  let t = 1; let s = 0;
  while (t > 0 && s < 200) { t = stepShake(t, 1 / 60); s++; }
  assert.ok(s / 60 < 0.8, `a full knock settles in under 0.8 s (${(s / 60).toFixed(2)} s)`);
  assert.equal(stepShake(0.5, -1), 0.5);
  const zero = shakeOffset(0, 3);
  assert.deepEqual(zero, { x: 0, y: 0, z: 0, roll: 0, pitch: 0 });
  assert.deepEqual(shakeOffset(1, 3, { reducedMotion: true }), zero, 'reduced motion: no shake');
  let maxPos = 0; let maxRoll = 0;
  for (let k = 0; k < 600; k++) {
    const o = shakeOffset(1, k / 60);
    maxPos = Math.max(maxPos, Math.abs(o.x), Math.abs(o.y), Math.abs(o.z));
    maxRoll = Math.max(maxRoll, Math.abs(o.roll));
  }
  assert.ok(maxPos <= CAMERA_SHAKE.pos + 1e-9 && maxPos > CAMERA_SHAKE.pos * 0.5, `position stays within ${CAMERA_SHAKE.pos} m (${maxPos.toFixed(3)})`);
  assert.ok(maxRoll <= CAMERA_SHAKE.roll + 1e-9);
  const small = Math.abs(shakeOffset(0.3, 0.37).x) + Math.abs(shakeOffset(0.3, 0.71).y);
  const big = Math.abs(shakeOffset(0.6, 0.37).x) + Math.abs(shakeOffset(0.6, 0.71).y);
  assert.ok(Math.abs(big - small * 4) < 1e-9, 'twice the trauma, four times the move');
});

test('V_39 blasts and crashes: full near, none far; scrapes give nothing', () => {
  assert.equal(blastShake(0), SHAKE_KICK.blast);
  assert.equal(blastShake(SHAKE_KICK.blastRange), 0);
  assert.ok(blastShake(5) > blastShake(15));
  assert.equal(crashShake(2), 0, 'a 2 m/s scrape');
  assert.ok(crashShake(15) > crashShake(6));
  assert.ok(crashShake(100) <= 0.8);
});

// ---- combat feel ----

test('V_39 every weapon has a finite camera kick; big guns kick harder, beams none', () => {
  for (const w of WEAPONS) {
    const k = shotKick(w, SHAKE_KICK);
    assert.ok(Number.isFinite(k) && k >= 0 && k <= 0.5, `${w.id}: ${k}`);
  }
  const sniper = WEAPONS.find((w) => w.cat === 'sniper' && w.mode !== 'beam' && w.mode !== 'bolt');
  assert.ok(shotKick(sniper, SHAKE_KICK) > shotKick(WEAPON_BY_ID['pocket-pistol'], SHAKE_KICK));
  const beam = WEAPONS.find((w) => w.mode === 'beam');
  if (beam) assert.equal(shotKick(beam, SHAKE_KICK), 0);
  assert.equal(shotKick(null, SHAKE_KICK), 0);
});

test('V_39 hits shove the target: knockback > melee > bullets, and the lean runs out', () => {
  const kb = WEAPONS.find((w) => w.attrs.includes('knockback'));
  assert.ok(kb, 'some gun has knockback');
  assert.equal(flinchPush(kb), 0.7);
  assert.ok(flinchPush(WEAPON_BY_ID.punch) > flinchPush(WEAPON_BY_ID['pocket-pistol']));
  for (const w of WEAPONS) assert.ok(flinchPush(w) > 0 && flinchPush(w) <= 0.7, w.id);
  assert.equal(flinchLean(COMBAT_RULES.flinchS), COMBAT_RULES.flinchLean);
  assert.equal(flinchLean(0), 0);
  assert.equal(flinchLean(-1), 0);
  assert.ok(flinchLean(COMBAT_RULES.flinchS / 2) < COMBAT_RULES.flinchLean);
});

test('V_39 combat wires the feel: shot kick, hit tick once a frame, kill ding, hurt shake', () => {
  const src = readFileSync(new URL('js/world3d-combat.js', ROOT), 'utf8');
  assert.match(src, /this\.w\.shake\?\.\(C\.shotKick\(wpn, SHAKE_KICK\)/);
  assert.match(src, /audio\.play\('killDing'\)/);
  assert.match(src, /this\._tickAt !== this\.w\.elapsed\) audio\.play\('hitTick'\)/);
  assert.match(src, /this\.w\.shake\?\.\(SHAKE_KICK\.hurt\)/);
  const audioSrc = readFileSync(new URL('js/audio.js', ROOT), 'utf8');
  assert.match(audioSrc, /hitTick\(\) \{/);
  assert.match(audioSrc, /killDing\(\) \{/);
});

// ---- co-op smoothing ----

/** Simulate a remote car at constant speed: states at 18 Hz, frames at 60 Hz. Returns the mean distance behind. */
function trail(useNew) {
  const v = 30;
  let car = { x: 0, z: 0 };
  let track = null;
  let target = { x: 0, z: 0 };
  let nextState = 0;
  let sum = 0; let n = 0;
  for (let f = 0; f < 240; f++) {
    const now = f / 60;
    if (now >= nextState) {
      nextState += 1 / 18;
      target = { x: 0, z: v * now };
      track = trackRemote(track, { x: 0, z: v * now, yaw: 0, speed: v }, now);
    }
    if (useNew) car = stepRemote(car, track, now, 1 / 60);
    else { const k = Math.min(1, (1 / 60) * 12); car = { x: car.x + (target.x - car.x) * k, z: car.z + (target.z - car.z) * k }; }
    if (f > 120) { sum += v * now - car.z; n++; }
  }
  return sum / n;
}

test('V_39 a remote car at 30 m/s no longer trails metres behind', () => {
  const before = trail(false);
  const after = trail(true);
  assert.ok(before > 2, `old chase trailed ${before.toFixed(2)} m`);
  assert.ok(Math.abs(after) < 0.6, `new step trails ${after.toFixed(2)} m`);
});

test('V_39 trackRemote: velocity from two foot states, none across a teleport, capped', () => {
  const a = trackRemote(null, { x: 0, z: 0 }, 1);
  assert.equal(a.vx, 0);
  const b = trackRemote(a, { x: 0, z: 0.5 }, 1.05);
  assert.ok(Math.abs(b.vz - 5) < 1e-9, 'half of 10 m/s on the first reading');
  const c = trackRemote(b, { x: 0, z: 1 }, 1.1);
  assert.ok(Math.abs(c.vz - 7.5) < 1e-9);
  const jump = trackRemote(c, { x: 0, z: 1 + REMOTE_SMOOTH.snapDist + 1 }, 1.15);
  assert.equal(jump.vz, 0, 'a respawn jump carries no velocity');
  const late = trackRemote(c, { x: 0, z: 2 }, 3);
  assert.equal(late.vz, 0, 'a state after a long gap carries no velocity');
  const fast = trackRemote(null, { x: 0, z: 0, yaw: 0, speed: 500 }, 0);
  assert.ok(Math.hypot(fast.vx, fast.vz) <= REMOTE_SMOOTH.maxSpeed + 1e-9);
});

test('V_39 predictRemote leads at most maxLead; stepRemote stops drifting once states stop', () => {
  const t = trackRemote(null, { x: 0, z: 0, yaw: 0, speed: 10 }, 0);
  assert.equal(predictRemote(t, 0.1).z, 1);
  assert.equal(predictRemote(t, 5).z, 10 * REMOTE_SMOOTH.maxLead);
  assert.equal(predictRemote(null, 1), null);
  let pos = { x: 0, z: 0 };
  for (let f = 0; f < 600; f++) pos = stepRemote(pos, t, f / 60, 1 / 60);
  assert.ok(Math.abs(pos.z - 10 * REMOTE_SMOOTH.maxLead) < 0.05, `settles at the last prediction (${pos.z.toFixed(2)})`);
  assert.deepEqual(stepRemote({ x: 1, z: 2 }, null, 0, 1 / 60), { x: 1, z: 2 });
});

test('V_39 the world steps remote players and cars with stepRemote', () => {
  const src = worldSource();
  assert.match(src, /const at = stepRemote\(car, car\.remoteTarget\.track, this\.elapsed, dt\)/);
  assert.match(src, /const at = stepRemote\(rp, rp\.track/);
  assert.match(src, /rp\.track = trackRemote\(rp\.track/);
});

// ---- first-use hitches ----

test('V_39 warmShaders compiles hidden objects too and hides them again', () => {
  const scene = new THREE.Scene();
  const shown = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const hidden = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
  hidden.visible = false;
  const hiddenGroup = new THREE.Group();
  hiddenGroup.visible = false;
  const inner = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  hiddenGroup.add(inner);
  scene.add(shown, hidden, hiddenGroup);
  const seen = [];
  const done = Promise.resolve();
  const renderer = { compileAsync: (s) => { s.traverseVisible((o) => { if (o.isMesh) seen.push(o); }); return done; } };
  assert.equal(warmShaders(renderer, scene, new THREE.PerspectiveCamera()), done, 'V_87: linked side by side, told when done');
  assert.deepEqual(new Set(seen), new Set([shown, hidden, inner]), 'every mesh reached compile');
  assert.equal(hidden.visible, false);
  assert.equal(hiddenGroup.visible, false);
  assert.equal(shown.visible, true);
  const throws = { compileAsync: () => { throw new Error('x'); } };
  assert.throws(() => warmShaders(throws, scene, null));
  assert.equal(hidden.visible, false, 'hidden again even when compile throws');
});

test('V_39 the world warms shaders once before it starts and spreads kit builds by a time budget', () => {
  const src = readFileSync(new URL('js/world3d.js', ROOT), 'utf8');
  const main = readFileSync(new URL('js/main.js', ROOT), 'utf8');
  assert.ok(main.indexOf('await world3d.prepare()') < main.indexOf('started3d = true;'), 'behind the opening screen, on the first open only');
  assert.match(src, /warmShaders\(this\.renderer, this\.scene, this\.camera\)/);
  assert.match(src, /this\.houses\.step\(\);/); // V_93: slices of kitMs, see world3d-v93.test.mjs
  for (const v of Object.values(VIEWS)) assert.ok(v.kitMs > 0 && v.kitMs <= 6);
});

test('V_39 the camera shake is laid on for the draw only and drains in _step', () => {
  const src = readFileSync(new URL('js/world3d.js', ROOT), 'utf8');
  assert.match(src, /if \(this\._trauma > 0\) this\._trauma = stepShake\(this\._trauma, dt\);/);
  assert.match(src, /cam\.quaternion\.copy\(this\._shakeQuat\);/);
  assert.match(src, /const knock = crashed \? crashShake\(/); // V_78: one knock shakes the view and the phone
  assert.match(src, /if \(knock\) \{ this\.shake\(knock\); this\.buzz\('crash'\); \}/);
  assert.match(src, /this\._steer = smoothSteer\(this\._steer \|\| 0, -inp\.right, dt, steerClass\(car\)\);/);
});

test('V_39 controls drawn over the 3D view carry no backdrop blur (V_122: the toy wheel neither)', () => {
  const css = readFileSync(new URL('css/style.css', ROOT), 'utf8');
  const blurred = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/backdrop-filter/.test(m[2].replace(/\/\*[\s\S]*?\*\//g, ''))) blurred.push(m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim());
  }
  assert.deepEqual(blurred, []);
});

test('V_39 a flinch ends when combat lets the NPC go (calm or dead), so no body stays tilted', () => {
  const src = readFileSync(new URL('js/world3d-combat.js', ROOT), 'utf8');
  assert.match(src, /if \(intent === 'calm' && cs\.f\.stun <= 0\) \{ this\._endFlinch\(npc\); return false; \}/);
  assert.match(src, /cs\.fleeT = 0;\n    this\._endFlinch\(npc\);/);
  assert.match(src, /_endFlinch\(npc\) \{\n    npc\.cs\.flinchT = 0;\n    if \(npc\.mesh\.root\.rotation\.x\) npc\.mesh\.root\.rotation\.x = 0;/);
});

test('V_39 every InstancedMesh that takes instance colours gets its colour buffer at build', () => {
  const src = readFileSync(new URL('js/world3d-streetlife.js', ROOT), 'utf8');
  assert.match(src, /footprints\.count = 0;[\s\S]{0,400}footprints\.setColorAt\(0, sand\);/);
});

test('V_39 the follow camera waits FOLLOW_RESUME_S after a touch look drag lifts', async () => {
  const { cameraFollowPaused, FOLLOW_RESUME_S } = await import('../js/world3d-logic.js?v=124');
  const base = { dragging: false, touch: true, lastDragMoveAt: 9, now: 10 };
  assert.equal(cameraFollowPaused(base), false, 'no drag ended: follows');
  assert.equal(cameraFollowPaused({ ...base, lastDragEndAt: 9.5 }), true, 'just lifted: waits');
  assert.equal(cameraFollowPaused({ ...base, lastDragEndAt: 10 - FOLLOW_RESUME_S - 0.01 }), false, 'after the wait: follows again');
  assert.equal(cameraFollowPaused({ ...base, touch: false, lastDragEndAt: 9.9 }), false, 'mouse keeps its own rule');
  assert.equal(cameraFollowPaused({ ...base, lastDragEndAt: 11 }), false, 'a clock that went back never freezes it');
});

// V_40 replaced "a finger on a thumb button or the held joystick zone can become the look drag" (a source
// check of the single-slot adoption) with the finger router tests in world3d-v40.test.mjs. The click
// timing checks it also held stay here.
test('V_39 a browser click after a long frame still counts as the touch tap\'s click', () => {
  const main = readFileSync(new URL('js/main.js', ROOT), 'utf8');
  assert.match(main, /inputUntil: e\.timeStamp \+ TAP_CLICK_DROP_MS/);
  assert.match(main, /e\.isTrusted && e\.timeStamp <= tapDone\.inputUntil/);
  // The controls that own a finger stop its pointerdown (the router still sees it in the capture phase).
  const touch = readFileSync(new URL('js/world3d-touch.js', ROOT), 'utf8');
  assert.ok((touch.match(/e\.stopPropagation\(\);/g) || []).length >= 4);
});

test('V_39: the perf overlay repaints even when every frame is over 1 s (stats skip them)', () => {
  const src = readFileSync(new URL('../js/world3d-perf.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('function afterFrame'), src.indexOf('text.innerHTML', src.indexOf('function afterFrame')));
  assert.doesNotMatch(body, /frameMs > 1000\) return/);
  assert.match(body, /if \(frameMs > 0 && frameMs <= 1000\) \{\s*pushFrame\(live/);
});
