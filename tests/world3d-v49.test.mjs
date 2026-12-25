import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIFT_COMBO, driftComboStart, stepDriftCombo } from '../js/world3d-logic.js?v=122';

function run(st, car, seconds, dt = 0.05) {
  let out = { st };
  const events = [];
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    out = stepDriftCombo(out.st, car, dt);
    if (out.banked || out.lost) events.push(out);
  }
  return { st: out.st, events };
}

test('V_49 a long turning drift banks cash with a growing multiplier', () => {
  let r = run(driftComboStart(), { drifting: true, steer: 1, speed: 20 }, 4);
  assert.equal(r.st.mul, 3);
  assert.ok(r.st.points > 100);
  r = run(r.st, { drifting: false, steer: 0, speed: 20 }, 1);
  assert.equal(r.events.length, 1);
  const b = r.events[0].banked;
  assert.ok(b.cash > 0 && b.cash <= DRIFT_COMBO.maxCash);
  assert.equal(b.mul, 3);
});

test('V_49 drifting straight scores nothing and a tap is too short', () => {
  let r = run(driftComboStart(), { drifting: true, steer: 0.1, speed: 25 }, 3);
  assert.equal(r.st.active, false);
  r = run(driftComboStart(), { drifting: true, steer: 1, speed: 25 }, 0.5);
  r = run(r.st, { drifting: false }, 1);
  assert.equal(r.events.length, 0);
});

test('V_49 a short gap chains drifts, a crash loses the combo', () => {
  let r = run(driftComboStart(), { drifting: true, steer: 1, speed: 20 }, 1);
  r = run(r.st, { drifting: false }, 0.4);
  assert.equal(r.events.length, 0);
  assert.equal(r.st.active, true);
  r = run(r.st, { drifting: true, steer: 1, speed: 20 }, 1);
  assert.equal(r.st.mul, 2, 'time keeps adding across the chain');
  const lost = stepDriftCombo(r.st, { crashed: true }, 0.016);
  assert.ok(lost.lost.points > 0);
  assert.equal(lost.st.active, false);
  r = run(driftComboStart(), { drifting: true, steer: 1, speed: 20 }, 2);
  r = run(r.st, { drifting: false }, 0.2);
  const hit = stepDriftCombo(r.st, { crashed: true }, 0.016);
  assert.ok(hit.banked && !hit.lost, 'a wall right after the slide banks the combo');
  assert.deepEqual(stepDriftCombo(driftComboStart(), { drifting: true, steer: 1, speed: 20 }, -5).st.points, 0);
});
