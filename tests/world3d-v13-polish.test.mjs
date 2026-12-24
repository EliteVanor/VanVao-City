// V_13 gameplay polish: parachute rig, pet carry, phone controls, detail culling, adaptive resolution.
import { VIEWS, inRange } from '../js/world3d-view-logic.js?v=115';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PARACHUTE_SHAPE, parachuteRiserAnchors, 
  ADAPTIVE_RES, createAdaptiveRes, stepAdaptiveRes, INDOOR_CAMERA, computeCameraRig,
} from '../js/world3d-logic.js?v=115';
import { stepPetFollow, PET_CARRY_OFFSET } from '../js/world3d-activities-logic.js?v=115';

// ---------- parachute (bug: a gap between the canopy and the strings) ----------

test('every parachute riser is tied to a point ON the canopy rim', () => {
  const { radius: R, cap, scaleY, scaleZ } = PARACHUTE_SHAPE;
  const anchors = parachuteRiserAnchors();
  assert.equal(anchors.length, PARACHUTE_SHAPE.riserCount);
  for (const a of anchors) {
    // Undo the squash: the point must sit on the sphere, at the cap's polar angle.
    const ux = a.x;
    const uy = a.y / scaleY;
    const uz = a.z / scaleZ;
    assert.ok(Math.abs(Math.hypot(ux, uy, uz) - R) < 1e-9, 'anchor is on the dome sphere');
    assert.ok(Math.abs(Math.acos(uy / R) - cap) < 1e-9, 'anchor is on the rim, not below it');
  }
});

test('risers split evenly between the two hands', () => {
  const anchors = parachuteRiserAnchors();
  const left = anchors.filter((a) => a.x < 0).length;
  const right = anchors.filter((a) => a.x > 0).length;
  assert.ok(Math.abs(left - right) <= 2, `left ${left} vs right ${right}`);
});

// ---------- pet (bug: the pet floated in mid-air beside the gliding player) ----------

test('the pet holds on to the player while gliding instead of floating beside them', () => {
  const player = { x: 10, y: 40, z: -5 };
  const pet = stepPetFollow({ x: 12, y: 40, z: -3 }, player, 0, 0.016, false, { carry: 'chute' });
  assert.equal(pet.carried, 'chute');
  assert.ok(Math.abs(pet.y - (player.y + PET_CARRY_OFFSET.chute.up)) < 1e-9);
  assert.ok(Math.hypot(pet.x - player.x, pet.z - player.z) <= PET_CARRY_OFFSET.chute.back + 1e-9);
});

test('the pet rides on the player while swimming, and hides in a vehicle', () => {
  const swim = stepPetFollow(null, { x: 0, y: -0.9, z: 0 }, 0, 0.016, false, { carry: 'swim' });
  assert.equal(swim.carried, 'swim');
  const inCar = stepPetFollow(null, { x: 0, y: 0, z: 0 }, 0, 0.016, true, { carry: 'chute' });
  assert.equal(inCar.visible, false, 'vehicle hiding wins over carrying');
});

test('after landing, the pet drops straight to the ground instead of sliding down through the air', () => {
  const carried = { x: 0, y: 1.25, z: -0.42, yaw: 0, carried: 'chute' };
  const pet = stepPetFollow(carried, { x: 0, y: 0, z: 0 }, 0, 0.016, false, {});
  assert.equal(pet.y, 0);
  assert.equal(pet.carried, undefined);
});

test('on a roof edge the pet tucks in behind the player instead of standing on air', () => {
  const player = { x: 0, y: 30, z: 0 };
  const groundAt = (x) => (Math.abs(x) < 0.8 ? 30 : 0); // a narrow roof: the usual trailing spot is a drop
  let pet = { x: 0, y: 30, z: -0.5 };
  for (let i = 0; i < 60; i++) pet = stepPetFollow(pet, player, 0, 0.05, false, { groundAt });
  assert.ok(groundAt(pet.x, pet.z) >= player.y - 0.6, `pet stays over the roof (x=${pet.x.toFixed(2)})`);
});

// ---------- detail culling ----------

test('small props cull sooner on phones than on laptops, and well inside the fog start', () => {
  assert.ok(VIEWS.phone.detail < VIEWS.smooth.detail);
  assert.ok(VIEWS.nice.detail < 280, 'fog starts at 280 m');
  assert.ok(inRange((VIEWS.phone.detail - 5) ** 2, VIEWS.phone.detail));
  assert.equal(inRange((VIEWS.phone.detail + 1) ** 2, VIEWS.phone.detail), false);
  assert.ok(inRange((VIEWS.phone.detail + 1) ** 2, VIEWS.smooth.detail));
  assert.ok(VIEWS.phone.people < VIEWS.smooth.people);
});

// ---------- adaptive resolution ----------

test('adaptive resolution drops after sustained slow frames and recovers after sustained fast ones', () => {
  let s = createAdaptiveRes(1.5);
  for (let i = 0; i < 200 && !s.changed; i++) s = stepAdaptiveRes(s, 40);
  assert.equal(s.ratio, 1.25, 'one step down');
  for (let i = 0; i < 2000 && s.ratio < 1.5; i++) s = stepAdaptiveRes(s, 10);
  assert.equal(s.ratio, 1.5, 'back to full');
});

test('adaptive resolution ignores tab-switch hitches, respects the floor, and can be locked', () => {
  let s = createAdaptiveRes(1);
  for (let i = 0; i < 50; i++) s = stepAdaptiveRes(s, ADAPTIVE_RES.ignoreMs + 500);
  assert.equal(s.ratio, 1, 'huge gaps are ignored');
  for (let i = 0; i < 5000; i++) s = stepAdaptiveRes(s, 60);
  assert.equal(s.ratio, ADAPTIVE_RES.minRatio);
  let locked = { ...createAdaptiveRes(2), locked: true };
  for (let i = 0; i < 500; i++) locked = stepAdaptiveRes(locked, 60);
  assert.equal(locked.ratio, 2);
});

// ---------- room camera (bug: on portrait phones the player filled the screen indoors) ----------

test('the room camera looks down from near the ceiling, whatever pitch the player left', () => {
  assert.equal(computeCameraRig({ indoors: true, pitch: 0 }).pitch, INDOOR_CAMERA.minPitch);
  assert.equal(computeCameraRig({ indoors: true, pitch: 1.4 }).pitch, INDOOR_CAMERA.maxPitch);
  assert.ok(INDOOR_CAMERA.spawnZ < 2.4, 'enter far enough in for the camera to fit behind');
});

// ---------- wording (bug: phones were told to "press F" or "use WASD") ----------

test('no world toast names a keyboard key unless it also gives the touch wording', () => {
  const files = ['js/world3d.js', 'js/world3d-activities.js', 'js/world3d-events.js', 'js/world3d-tasks.js'];
  const keyWords = /(bấm|nhấn) [A-Z]\b|WASD|\bSpace\b|\bShift\b|chuột/;
  const offenders = [];
  for (const f of files) {
    readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').split('\n').forEach((line, i) => {
      if (line.includes('onToast') && keyWords.test(line) && !line.includes('_ctl(')) offenders.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(offenders, []);
});

// ---------- street props (bug: the player walked through scooters, poles and stools) ----------

import { PROP_COLLIDERS, buildPropGrid, resolvePropCollisions } from '../js/world3d-logic.js?v=115';

test('walking into a pole slides around it instead of passing through', () => {
  const grid = buildPropGrid([{ kind: 'pole', x: 10, z: 10 }]);
  const r = resolvePropCollisions(10.1, 10, 0.72, grid, 0);
  assert.ok(r.hit);
  assert.equal(r.kind, 'pole');
  const d = Math.hypot(r.x - 10, r.z - 10);
  assert.ok(Math.abs(d - (0.72 + PROP_COLLIDERS.pole.r)) < 1e-9, 'pushed exactly to the edge');
});

test('a jump clears a low prop, a tall one still blocks, and far props are ignored', () => {
  const grid = buildPropGrid([{ kind: 'cafe', x: 0, z: 0 }, { kind: 'palm', x: 20, z: 0 }]);
  assert.equal(resolvePropCollisions(0.2, 0, 0.72, grid, PROP_COLLIDERS.cafe.h + 0.1).hit, false);
  assert.equal(resolvePropCollisions(20.2, 0, 0.72, grid, 3).hit, true);
  assert.equal(resolvePropCollisions(40, 40, 0.72, grid, 0).hit, false);
});

test('props across a grid cell border still collide', () => {
  const grid = buildPropGrid([{ kind: 'scooter', x: 7.9, z: 7.9 }]);
  assert.ok(resolvePropCollisions(8.3, 8.3, 0.72, grid, 0).hit);
});

test('dead-center overlap and junk entries do not produce NaN', () => {
  const grid = buildPropGrid([{ kind: 'hydrant', x: 5, z: 5 }, { kind: 'nope', x: 1, z: 1 }, { kind: 'pole', x: NaN, z: 0 }]);
  const r = resolvePropCollisions(5, 5, 0.72, grid, 0);
  assert.ok(Number.isFinite(r.x) && Number.isFinite(r.z));
  assert.equal(resolvePropCollisions(1, 1, 0.1, grid, 0).hit, false, 'unknown kinds are skipped');
});

// ---------- touch camera follow (bug: on phones the view never turned while running) ----------

import { stepFootCameraFollow, FOOT_CAMERA_FOLLOW } from '../js/world3d-logic.js?v=115';

test('a slight stick tilt swings the camera behind the player, at a capped rate (V_39: inside the cone)', () => {
  // Player 0.4 rad off the camera's forward: the camera turns toward behind them, never past the cap.
  const next = stepFootCameraFollow(Math.PI, -0.4, 0.1);
  const step = Math.abs(next - Math.PI);
  assert.ok(step > 0, 'camera moved');
  assert.ok(step <= FOOT_CAMERA_FOLLOW.rate * 0.1 + 1e-9, 'capped');
  let yaw = Math.PI;
  for (let i = 0; i < 200; i++) yaw = stepFootCameraFollow(yaw, -0.4, 0.05);
  const behind = -0.4 + Math.PI;
  assert.ok(Math.abs(Math.atan2(Math.sin(yaw - behind), Math.cos(yaw - behind))) < 1e-3, 'settles behind');
});

test('V_39: a sideways push strafes; the camera does not chase it (it used to spin while held)', () => {
  // Stick 90 deg right: the heading is camera-relative, so a chase would never close the gap.
  let cam = 0;
  for (let i = 0; i < 60; i++) { const playerYaw = cam + Math.PI - Math.PI / 2; cam = stepFootCameraFollow(cam, playerYaw, 1 / 30); }
  assert.equal(cam, 0, 'no spin from a sideways push');
  // A slight tilt still steers slowly (one thumb can turn), well under the old 1.4 rad/s.
  let cam2 = 0;
  for (let i = 0; i < 30; i++) { const playerYaw = cam2 + Math.PI - 0.2; cam2 = stepFootCameraFollow(cam2, playerYaw, 1 / 30); }
  assert.ok(Math.abs(cam2) > 0.2 && Math.abs(cam2) < 0.6, `slight tilt steers gently (${cam2.toFixed(2)} rad in 1 s)`);
});

test('running toward the camera never flips the view around', () => {
  // Camera behind a player facing +z is yaw pi; the player turns to face the camera (yaw pi).
  assert.equal(stepFootCameraFollow(Math.PI, Math.PI, 0.1), Math.PI);
});

// ---------- skid marks ----------

import { SKID_RULES, skidScale } from '../js/world3d-logic.js?v=115';

test('skid marks stay full, then shrink away before they are recycled', () => {
  assert.equal(skidScale(0), 1);
  assert.equal(skidScale(SKID_RULES.life - SKID_RULES.fade - 0.01), 1);
  const mid = skidScale(SKID_RULES.life - SKID_RULES.fade / 2);
  assert.ok(mid > 0 && mid < 1);
  assert.equal(skidScale(SKID_RULES.life), 0);
  assert.equal(skidScale(NaN), 0);
});

// ---------- goal pointer ----------

import { pickGoal, goalBearingDeg } from '../js/world3d-logic.js?v=115';

test('the goal pointer prefers the active task, else the nearest unlocked prize still to find', () => {
  const prizes = [
    { index: 0, x: 100, z: 0, collected: true, reward: { emoji: '🏖️' } },
    { index: 1, x: 50, z: 0, collected: false, reward: { emoji: '⛲' } },
    { index: 2, x: 10, z: 0, collected: false, requires: 2, reward: { emoji: '🏨' } },
  ];
  const g = pickGoal(prizes, null, 0, 0);
  assert.equal(g.kind, 'prize');
  assert.notEqual(g.emoji, '🏖️', 'collected prizes are skipped');
  assert.equal(pickGoal(prizes, { target: { x: 5, z: 5 } }, 0, 0).kind, 'task');
  assert.equal(pickGoal(prizes.map((p) => ({ ...p, collected: true })), null, 0, 0), null);
});

test('goal bearing is camera-relative: ahead is 0°, right is +90°, behind is ±180°', () => {
  // Camera yaw 0 sits at +z looking toward -z, so "ahead" is -z and "right" is +x.
  assert.ok(Math.abs(goalBearingDeg(0, -10, 0)) < 1e-9);
  assert.ok(Math.abs(goalBearingDeg(10, 0, 0) - 90) < 1e-9);
  assert.ok(Math.abs(Math.abs(goalBearingDeg(0, 10, 0)) - 180) < 1e-9);
  // Turning the camera to yaw pi/2 (sitting at +x looking toward -x): -x is now ahead.
  assert.ok(Math.abs(goalBearingDeg(-10, 0, Math.PI / 2)) < 1e-9);
});

// V_15: the goal chip's screen-reader label says which way to go, not only how far.
import { goalDirectionWord, goalAriaLabel } from '../js/world3d-logic.js?v=115';

test('goalDirectionWord: 8 camera-relative directions in Vietnamese', () => {
  assert.equal(goalDirectionWord(0), 'phía trước');
  assert.equal(goalDirectionWord(20), 'phía trước');
  assert.equal(goalDirectionWord(45), 'phía trước bên phải');
  assert.equal(goalDirectionWord(90), 'bên phải');
  assert.equal(goalDirectionWord(135), 'phía sau bên phải');
  assert.equal(goalDirectionWord(180), 'phía sau');
  assert.equal(goalDirectionWord(-180), 'phía sau');
  assert.equal(goalDirectionWord(-135), 'phía sau bên trái');
  assert.equal(goalDirectionWord(-90), 'bên trái');
  assert.equal(goalDirectionWord(-45), 'phía trước bên trái');
  // Continuous angles from the HUD can run past ±180.
  assert.equal(goalDirectionWord(450), 'bên phải');
  assert.equal(goalDirectionWord(-270), 'bên phải');
});

test('goalAriaLabel names the goal, the direction and the distance', () => {
  assert.equal(goalAriaLabel({ kind: 'task', bearing: 90, dist: 70 }), 'Nhiệm vụ ở bên phải, cách 70 mét');
  assert.equal(goalAriaLabel({ kind: 'prize', bearing: 0, dist: 12 }), 'Phần thưởng ở phía trước, cách 12 mét');
});

test('main.js builds the goal label from goalAriaLabel', () => {
  const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(src, /goalAriaLabel\(/);
});
