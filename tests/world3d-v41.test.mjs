// V_41 (owner: "still does not register my dragging finger if I change joystick direction rapidly";
// thumb down first, it stays down, the camera stays frozen until the right finger lifts and lands again).
// Cause: in V_40 the newest look finger owned the camera, so ANY touch that landed after the drag
// finger (the base of the thumb or the palm brushing the glass during a hard swing, a finger iOS never
// lifted) took the camera by landing, and the real drag finger turned nothing until it landed again.
// Rule now: a finger takes the camera only by sliding (TOUCH_RULES.claimPx), so a resting touch never
// freezes the look.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFingerRouter, fingerLand, fingerMove, fingerLift, lookOwner, TOUCH_RULES,
} from '../js/world3d-touch-logic.js?v=41';

const drag = (r, id, x0, y, steps, dx = -4) => {
  let turned = 0;
  for (let i = 1; i <= steps; i++) turned += fingerMove(r, { id, x: x0 + i * dx, y }).dx;
  return turned;
};

test('V_41 a touch that lands and rests while the right finger drags does not freeze the look', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 120, y: 300, role: 'stick' });
  fingerLand(r, { id: 2, x: 600, y: 150, role: 'canvas' });
  assert.ok(drag(r, 2, 600, 150, 5) < 0, 'the right finger turns the view');
  // the thumb's base brushes the view in the stick area while the stick is held (lands as a view finger)
  fingerLand(r, { id: 3, x: 40, y: 200, role: 'stick', fallback: 'canvas', stickFree: false });
  fingerMove(r, { id: 3, x: 41, y: 201 }); // it rests: a pixel of jitter
  assert.equal(drag(r, 2, 580, 150, 10), -40, 'every move of the right finger still turns the view');
  assert.equal(lookOwner(r).id, 2);
});

test('V_41 a resting touch that landed first gives the camera to a finger that slides', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 120, y: 300, role: 'stick' });
  fingerLand(r, { id: 3, x: 40, y: 200, role: 'stick', fallback: 'canvas', stickFree: false }); // palm, owns nothing it moves
  fingerLand(r, { id: 2, x: 600, y: 150, role: 'canvas' });
  const turned = drag(r, 2, 600, 150, 10);
  assert.equal(lookOwner(r).id, 2, 'the sliding finger took the camera');
  assert.ok(turned <= -40 + TOUCH_RULES.claimPx, `at most the claim distance is lost (${turned})`);
});

test('V_41 jitter below claimPx never takes the camera; a real slide does, and the old owner must slide again', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 500, y: 100, role: 'canvas' });
  fingerLand(r, { id: 2, x: 700, y: 100, role: 'canvas' });
  fingerLand(r, { id: 9, x: 300, y: 300, role: 'stick' }); // no pinch with a stick thumb down
  for (let i = 0; i < 40; i++) fingerMove(r, { id: 2, x: 700 + (i % 2 ? 2 : -2), y: 100 });
  assert.equal(lookOwner(r).id, 1, 'jitter does not claim');
  assert.equal(fingerMove(r, { id: 2, x: 700 - TOUCH_RULES.claimPx - 2, y: 100 }).dx !== 0, true, 'a slide claims and turns');
  assert.equal(lookOwner(r).id, 2);
  assert.equal(fingerMove(r, { id: 1, x: 498, y: 100 }).dx, 0, 'the old owner does not take it back by resting');
  fingerMove(r, { id: 1, x: 498 - TOUCH_RULES.claimPx, y: 100 });
  assert.equal(lookOwner(r).id, 1, 'it takes it back by sliding');
});

test('V_41 a stale view finger (its lift never arrived) does not block a new drag', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 120, y: 300, role: 'stick' });
  fingerLand(r, { id: 7, x: 500, y: 100, role: 'canvas' }); // never lifted
  fingerLand(r, { id: 8, x: 650, y: 150, role: 'canvas' });
  drag(r, 8, 650, 150, 4);
  assert.equal(lookOwner(r).id, 8);
  assert.equal(fingerMove(r, { id: 8, x: 620, y: 150 }).dx, -14);
});

test('V_41 when the owner lifts, the newest remaining look finger takes over without a jump', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 9, x: 300, y: 300, role: 'stick' });
  fingerLand(r, { id: 1, x: 500, y: 100, role: 'canvas' });
  fingerLand(r, { id: 2, x: 600, y: 100, role: 'canvas' });
  fingerLand(r, { id: 3, x: 700, y: 100, role: 'canvas' });
  fingerLift(r, 1);
  assert.equal(lookOwner(r).id, 3);
  assert.equal(fingerMove(r, { id: 3, x: 695, y: 100 }).dx, -5);
});
