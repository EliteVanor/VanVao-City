import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRIAL_COURSE, TRIAL_RULES, trialStart, stepTrial, trialPoint, trialLegs, trialResult, ghostAt, cleanTrialSave, formatLap,
} from '../js/world3d-trial-logic.js?v=125';
import { roadSegments } from '../js/world3d-city-logic.js?v=125';
import { WORLD } from '../js/world3d-logic.js?v=125';
import { nearestRoadPoint } from '../js/world3d-gps-logic.js?v=125';

// Drive a fake car along straight legs through every point of the lap at `speed` m/s.
function driveLap(st, speed = 20, dt = 0.05) {
  const events = [];
  let car = { x: TRIAL_COURSE.start.x - 20, z: TRIAL_COURSE.start.z, yaw: 0, speed };
  const path = [TRIAL_COURSE.start, ...TRIAL_COURSE.gates, TRIAL_COURSE.start];
  let finish = null;
  for (const target of path) {
    for (let i = 0; i < 4000; i++) {
      const d = Math.hypot(target.x - car.x, target.z - car.z);
      if (d < 0.5) break;
      const m = Math.min(d, speed * dt);
      car = { ...car, x: car.x + ((target.x - car.x) / d) * m, z: car.z + ((target.z - car.z) / d) * m, yaw: Math.atan2(target.x - car.x, target.z - car.z) };
      const out = stepTrial(st, car, dt);
      st = out.st;
      if (out.event) events.push(out.event);
      if (out.event === 'finish') finish = out;
    }
  }
  return { st, events, finish };
}

test('V_50 every course point sits on a road centre line', () => {
  const segs = roadSegments(WORLD);
  for (let i = 0; i < trialLegs(); i++) {
    const p = trialPoint(i);
    const r = nearestRoadPoint(p.x, p.z, segs);
    assert.ok(r.dist < 1, `point ${i} is ${r.dist} m off the road`);
  }
});

test('V_50 a lap: start, every gate in order, finish with a time and a ghost, next lap running', () => {
  const r = driveLap(trialStart());
  assert.deepEqual(r.events, ['start', 'gate', 'gate', 'gate', 'finish']);
  assert.ok(r.finish.time > 15 && r.finish.time < 40, `lap time ${r.finish.time}`);
  assert.ok(r.finish.ghost.length > 100);
  assert.equal(r.st.running, true, 'flying lap');
  const g = ghostAt(r.finish.ghost, r.finish.time / 2);
  assert.ok(Number.isFinite(g.x) && !g.done);
  assert.equal(ghostAt(r.finish.ghost, 999).done, true);
});

test('V_50 slow cars, gates out of order and leaving do not count', () => {
  let out = stepTrial(trialStart(), { ...TRIAL_COURSE.start, speed: 1 }, 0.05);
  assert.equal(out.event, null);
  out = stepTrial(trialStart(), { ...TRIAL_COURSE.start, speed: 10 }, 0.05);
  assert.equal(out.event, 'start');
  const g1 = TRIAL_COURSE.gates[1];
  const skip = stepTrial(out.st, { ...g1, speed: 10 }, 0.05);
  assert.equal(skip.event, null, 'gate 2 before gate 1 does nothing');
  const gone = stepTrial(out.st, null, 0.05);
  assert.equal(gone.event, 'abort');
  assert.ok(gone.st.cool > 0);
  assert.equal(stepTrial(gone.st, { ...TRIAL_COURSE.start, speed: 10 }, 0.05).event, null, 'start waits after an abort');
  const far = stepTrial(out.st, { x: 100, z: 100, speed: 10 }, 0.05);
  assert.equal(far.event, 'abort');
});

test('V_50 records, saves and labels', () => {
  assert.deepEqual(trialResult(30, null), { record: true, cash: TRIAL_RULES.finishCash + TRIAL_RULES.recordCash });
  assert.equal(trialResult(31, 30).record, false);
  assert.equal(trialResult(29, 30).record, true);
  assert.equal(cleanTrialSave({ best: 'x' }), null);
  assert.equal(cleanTrialSave({ best: 999 }), null);
  // V_62: one bad sample drops the whole ghost (filtering shifted later samples in time); clean ghosts stay.
  assert.deepEqual(cleanTrialSave({ best: 30, ghost: [[1, 2, 3], [1, 'a', 2], 5] }), { best: 30, ghost: [] });
  assert.deepEqual(cleanTrialSave({ best: 30, ghost: [[1, 2, 3], [4, 5, 6]] }), { best: 30, ghost: [[1, 2, 3], [4, 5, 6]] });
  assert.equal(formatLap(63.456), '1:03.4');
  assert.equal(formatLap(9.95), '0:09.9');
  const y = ghostAt([[0, 0, 3.1], [0, 0, -3.1]], 0.05).yaw;
  assert.ok(Math.abs(y) > 3, 'yaw turns the short way round');
});
