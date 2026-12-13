// V_53: third person on foot can look up (to the top of a building); the camera slides in toward
// the player so it never goes under the floor. Cars keep the old limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraPitchLimits, applyLookDelta, lowPitchDist, stepVehicle, NITRO_TAIL_DECEL } from '../js/world3d-logic.js?v=53';
import { WRECK_RULES } from '../js/world3d-wreck-logic.js?v=53';

test('on foot the third-person camera can look well up; in a vehicle it cannot', () => {
  const foot = cameraPitchLimits('normal');
  assert.ok(foot.min <= -0.8, `looks up at least 45 degrees (${foot.min})`);
  const car = cameraPitchLimits('normal', false, { vehicle: true });
  assert.ok(car.min > 0, 'a vehicle camera stays above');
  assert.equal(applyLookDelta({ pitch: 0.3, dy: -10000, mode: 'normal' }).pitch, foot.min);
  assert.equal(applyLookDelta({ pitch: 0.3, dy: -10000, mode: 'normal', vehicle: true }).pitch, car.min);
});

test('looking up pulls the camera in so it stays above the floor', () => {
  const targetY = 2.3;
  assert.equal(lowPitchDist(9, 0.3, targetY, 0), 9, 'looking down: unchanged');
  for (const pitch of [-0.1, -0.4, -0.85]) {
    const d = lowPitchDist(9, pitch, targetY, 0);
    const camY = targetY + Math.sin(pitch) * d;
    assert.ok(camY >= 0.44, `camera above the floor at ${pitch} (y=${camY.toFixed(2)})`);
    assert.ok(d <= 9 && d >= 1.2);
  }
  // on a roof the floor is the roof
  const d = lowPitchDist(9, -0.6, 14.3, 12);
  assert.ok(14.3 + Math.sin(-0.6) * d >= 12.44);
});

// V_53 bug: releasing nitro at top speed snapped the speed cap from 1.45x to 1x in one frame,
// and the crash check read that drop (over 7 m/s) as a hit, so the engine lost HP.
test('releasing nitro eases the speed down, never a crash-sized drop in one frame', () => {
  let car = { kind: 'car', x: 0, z: -400, y: 0, yaw: 0, speed: 0, nitro: 100, maxSpeed: 26, accel: 14 };
  const flat = [];
  for (let i = 0; i < 200; i++) car = { ...car, ...stepVehicle(car, { throttle: 1, nitro: true }, 1 / 60, flat), x: 0, z: -400 };
  assert.ok(car.speed > 26 + WRECK_RULES.crashMinSpeed - 3, `nitro pushes past top speed (${car.speed.toFixed(1)})`);
  let worst = 0;
  let frames = 0;
  while (car.speed > 26.01 && frames < 600) {
    const before = car.speed;
    car = { ...car, ...stepVehicle(car, { throttle: 1, nitro: false }, 1 / 60, flat), x: 0, z: -400 };
    worst = Math.max(worst, before - car.speed);
    frames++;
  }
  assert.ok(worst < WRECK_RULES.crashMinSpeed / 10, `largest one-frame drop ${worst.toFixed(2)} m/s`);
  assert.ok(Math.abs(car.speed - 26) < 0.05, 'settles at normal top speed');
  assert.ok(frames / 60 < (26 * 0.45) / NITRO_TAIL_DECEL + 0.5, `tail lasts about a second (${(frames / 60).toFixed(2)} s)`);
  // A big frame (lag spike) still drops less than a crash.
  const lag = stepVehicle({ ...car, speed: 37 }, { throttle: 1, nitro: false }, 0.1, flat);
  assert.ok(37 - lag.speed < WRECK_RULES.crashMinSpeed, `lag frame drop ${(37 - lag.speed).toFixed(2)}`);
});
