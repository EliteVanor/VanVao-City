import test from 'node:test';
import assert from 'node:assert/strict';
import { warpSpotNear, WARP_RULES } from '../js/world3d-mp-logic.js?v=125';

test('V_45 warp lands beside the friend, on the ground', () => {
  const s = warpSpotNear({ x: 10, y: 60, z: 20, yaw: 0 }, { ground: () => 0.5 });
  assert.ok(Math.abs(Math.hypot(s.x - 10, s.z - 20) - WARP_RULES.gapM) < 1e-9, 'at the gap');
  assert.equal(s.y, 0.5, 'on the floor below a flying friend');
});

test('V_45 warp skips sides inside buildings and uses the door for a friend indoors', () => {
  const blockedBehind = (x, z) => z > 20; // first try (behind) is blocked
  const s = warpSpotNear({ x: 10, z: 20, yaw: 0 }, { isBlocked: blockedBehind });
  assert.ok(s.z <= 20 && !blockedBehind(s.x, s.z));
  const all = warpSpotNear({ x: 3, z: 4 }, { isBlocked: () => true });
  assert.deepEqual([all.x, all.z], [3, 4], 'falls back to their own spot');
  const door = warpSpotNear({ x: 3, z: 4 }, { exit: { x: 50, z: 60, yaw: 1 } });
  assert.deepEqual(door, { x: 50, y: 0, z: 60, yaw: 1 });
  assert.equal(warpSpotNear({ x: NaN, z: 0 }), null);
  assert.equal(warpSpotNear(null), null);
});
