// V_53: third person on foot can look up (to the top of a building); the camera slides in toward
// the player so it never goes under the floor. Cars keep the old limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraPitchLimits, applyLookDelta, lowPitchDist } from '../js/world3d-logic.js?v=53';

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
