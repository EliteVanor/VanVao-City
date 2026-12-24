// V_52: the lock ring only appears for a target near the crosshair (owner: a ring far from the
// crosshair still landed hits). Ranged weapons: body under the crosshair, else the nearest body
// within a small screen radius of it, else no lock (the shot goes where the crosshair points).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/world3d-aim-logic.js?v=104';

const cam = { x: 0, y: 3, z: 0 };
const gun = { x: 0, y: 1.45, z: 2, feetY: 0 };
const fwd = A.norm3({ x: 0, y: -0.05, z: 1 });

test('assist angle follows the screen: a radius in pixels, narrower when zoomed', () => {
  const a = A.assistAngle(45, 60, 720);
  assert.ok(Math.abs(a - Math.atan((45 / 360) * Math.tan((30 * Math.PI) / 180))) < 1e-12);
  assert.ok(A.assistAngle(45, 15, 720) < a / 3, 'a 4x scope shrinks the angle');
  assert.equal(A.assistAngle(45, 60, 0), 0);
});

test('only a body near the crosshair gets the lock; one well off it does not', () => {
  const near = { x: 0.9, y: 0, z: 30, r: 0.35 };     // about 1.7 degrees off
  const far = { x: 9, y: 0, z: 30, r: 0.35 };        // about 17 degrees off (the owner's case)
  const max = A.assistAngle(45, 60, 720);
  assert.equal(A.crosshairAssist(cam, fwd, gun, [far], 60, { maxAngle: max }), null);
  assert.equal(A.crosshairAssist(cam, fwd, gun, [near, far], 60, { maxAngle: max }), near);
  // nearest to the crosshair wins, not nearest to the player
  const close = { x: 1.2, y: 0, z: 10, r: 0.35 };
  const onLine = { x: 0.3, y: 0, z: 40, r: 0.35 };
  assert.equal(A.crosshairAssist(cam, fwd, gun, [close, onLine], 60, { maxAngle: max }), onLine);
});

test('assist respects range, the part of the ray behind the player, and walls', () => {
  const max = A.assistAngle(80, 60, 720);
  const t = { x: 0.5, y: 0, z: 30, r: 0.35 };
  assert.equal(A.crosshairAssist(cam, fwd, gun, [t], 10, { maxAngle: max }), null, 'out of range');
  const behindPlayer = { x: 0, y: 0, z: 1, r: 0.35 };
  assert.equal(A.crosshairAssist(cam, fwd, gun, [behindPlayer], 60, { maxAngle: 1, sMin: 2 }), null);
  const grid = A.boxGrid([{ minX: -5, maxX: 5, minY: 0, maxY: 6, minZ: 15, maxZ: 20 }]);
  assert.equal(A.crosshairAssist(cam, fwd, gun, [t], 60, { maxAngle: max, grid }), null, 'hidden behind a building');
  assert.equal(A.crosshairAssist(cam, fwd, gun, [{ ...t, dead: true }], 60, { maxAngle: max }), null);
});

test('V_53: the lock radius is tight (owner: 45 px was too loose)', () => {
  assert.ok(A.ASSIST_PX.mouse <= 20 && A.ASSIST_PX.touch <= 40, JSON.stringify(A.ASSIST_PX));
});
