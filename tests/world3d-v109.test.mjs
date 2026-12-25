// V_109: you slip around a post instead of standing still in front of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { slipAround } from '../js/world3d-feel-logic.js?v=122';
import { buildPropGrid, resolvePropCollisions, PLAYER_RULES } from '../js/world3d-logic.js?v=122';

/** Walk towards (0, 20) from (x, 0) with a post of radius `r` at (0, 6). Seconds until past it, or null. */
function walk(x, r, slip = true, dt = 1 / 60) {
  const grid = buildPropGrid([{ x: 0, z: 6, r, kind: 'lamp' }]);
  const p = { x, z: 0 };
  for (let t = 0; t < 6; t += dt) {
    const d = Math.hypot(-p.x, 20 - p.z);
    const to = { x: p.x - (p.x / d) * PLAYER_RULES.walkSpeed * dt, z: p.z + ((20 - p.z) / d) * PLAYER_RULES.walkSpeed * dt };
    const out = resolvePropCollisions(to.x, to.z, PLAYER_RULES.radius, grid, 0);
    if (out.hit && slip) slipAround(p, to, out);
    Object.assign(p, { x: out.x, z: out.z });
    if (p.z > 6 + r + 1) return t;
  }
  return null;
}

test('V_109: straight into a post, a tree or a bin: past it in under 1.6 seconds', () => {
  for (const r of [0.2, 0.45, 0.8]) for (const x of [0, 0.001, 0.05, -0.05, 0.4, -0.4]) {
    const t = walk(x, r);
    assert.ok(t !== null && t < 1.6, `r ${r}, x ${x}: ${t}`);
  }
  assert.equal(walk(0, 0.45, false), null, 'before: stuck for good');
});

test('V_109: nothing changes when you brush past, walk away or stand', () => {
  const same = (from, to, out) => assert.deepEqual(slipAround(from, to, { ...out }), out);
  same({ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0.1, z: 0 });
  same({ x: 0, z: 0 }, { x: 0, z: 1 }, { x: 0, z: 1 });
  same({ x: 0, z: 0 }, { x: 0, z: -1 }, { x: 0, z: -1.2 });
  same({ x: 0, z: 0 }, { x: 0.8, z: 0.6 }, { x: 0.8, z: 0.5 });
  const out = slipAround({ x: 0, z: 0 }, { x: 0, z: 1 }, { x: 0, z: 0 });
  assert.ok(Math.hypot(out.x, out.z) <= 0.61, 'never faster than you walk');
});
