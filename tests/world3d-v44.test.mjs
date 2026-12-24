import test from 'node:test';
import assert from 'node:assert/strict';
import { speedFeel, SPEED_FEEL } from '../js/world3d-logic.js?v=109';

test('V_44 speed feel stays flat at city speeds and peaks at top speed', () => {
  assert.deepEqual(speedFeel(0, 30), { fov: 0, dist: 0, t: 0 });
  assert.equal(speedFeel(30 * SPEED_FEEL.from, 30).fov, 0, 'nothing below the start');
  const top = speedFeel(30, 30);
  assert.equal(top.fov, SPEED_FEEL.fov);
  assert.equal(top.dist, SPEED_FEEL.dist);
  assert.equal(speedFeel(45, 30).fov, SPEED_FEEL.fov, 'capped past top speed');
  // Rises smoothly and never backwards.
  let prev = -1;
  for (let s = 0; s <= 30; s += 0.5) {
    const f = speedFeel(s, 30).fov;
    assert.ok(f >= prev - 1e-12);
    prev = f;
  }
  assert.equal(speedFeel(-30, 30).fov, SPEED_FEEL.fov, 'reverse counts by size');
});

test('V_44 nitro adds its kick, capped; reduced motion damps it', () => {
  const boost = speedFeel(30, 30, { boosting: true });
  assert.equal(boost.fov, Math.min(SPEED_FEEL.maxFov, SPEED_FEEL.fov + SPEED_FEEL.nitroFov));
  const calm = speedFeel(30, 30, { boosting: true, reducedMotion: true });
  assert.ok(calm.fov < boost.fov / 2 && calm.dist < SPEED_FEEL.dist / 2);
  assert.equal(speedFeel(NaN, NaN).fov, 0, 'bad input is still');
});
