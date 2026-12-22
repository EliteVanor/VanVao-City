// V_50: the race-district time trial. Pure: no DOM, no three.js.
// One fixed lap on the square of roads around Sân Đua (x -224..-112, z -224..-112), so a best
// time means something (task checkpoint races pick random gates). Drive a ground car through the
// start line to start; pass the gates in order; cross the start line again to finish. The best lap
// is saved with a ghost (the car's path, sampled) that replays on the next run.

export const TRIAL_COURSE = {
  id: 'san-dua-loop',
  name: 'Vòng Sân Đua',
  start: { x: -196, z: -112 },
  gates: [
    { x: -112, z: -150 },
    { x: -150, z: -224 },
    { x: -224, z: -186 },
  ],
};

/** V_82: every lap in the city. The first one has its own save (`w3d-trial`, V_50), the others sit in `w3d-trials`. */
export const TRIAL_COURSES = [
  TRIAL_COURSE,
  {
    id: 'hue-loop',
    name: 'Vòng Hoàng Thành',
    start: { x: -56, z: 336 },
    gates: [{ x: 0, z: 392 }, { x: -56, z: 448 }, { x: -112, z: 392 }],
  },
  {
    id: 'uni-loop',
    name: 'Vòng Sinh Viên',
    start: { x: -56, z: 224 },
    gates: [{ x: -112, z: 168 }, { x: -56, z: 112 }, { x: 56, z: 112 }, { x: 112, z: 168 }, { x: 56, z: 224 }],
  },
];

export const TRIAL_RULES = {
  gateR: 9, // a car this close to a gate's centre passes it
  minSpeed: 3, // rolling start: below this the start line does nothing
  maxS: 180, // a lap that takes longer is dropped
  minS: 3, // V_62: no real lap is faster (about 330 m); a saved best below it is junk
  rearmS: 4, // after an abort the start line waits this long
  leaveM: 60, // driving this far outside the course box aborts the lap
  sampleS: 0.1, // ghost sample period
  maxSamples: 1800, // 180 s at 10 Hz
  finishCash: 60,
  recordCash: 200,
};

export function trialStart() {
  return { running: false, t: 0, next: 0, cool: 0, ghost: [], sampleT: 0 };
}

function near(p, x, z, r) {
  return Math.hypot(p.x - x, p.z - z) <= r;
}

/**
 * Point i of the lap: the gates in order, then the start line again as the finish.
 */
export function trialPoint(i, course = TRIAL_COURSE) {
  return i < course.gates.length ? course.gates[i] : course.start;
}

export function trialLegs(course = TRIAL_COURSE) {
  return course.gates.length + 1;
}

/**
 * One frame. `car` is the player's ground car or null (on foot, aircraft, boat, indoors).
 * Returns { st, event } with event one of: 'start', 'gate', 'finish', 'abort' (or null).
 * On 'finish' it also returns { time, ghost }.
 */
export function stepTrial(st, car, dt, course = TRIAL_COURSE) {
  const R = TRIAL_RULES;
  const step = Math.max(0, Math.min(Number(dt) || 0, 0.1));
  const s = { ...(st || trialStart()) };
  s.cool = Math.max(0, s.cool - step);
  if (!s.running) {
    if (!car || s.cool > 0 || Math.abs(car.speed || 0) < R.minSpeed || !near(car, course.start.x, course.start.z, R.gateR)) {
      return { st: s, event: null };
    }
    return {
      st: { running: true, t: 0, next: 0, cool: 0, ghost: [sample(car)], sampleT: 0 },
      event: 'start',
    };
  }
  if (!car) return { st: { ...trialStart(), cool: R.rearmS }, event: 'abort' };
  s.t += step;
  if (s.t > R.maxS || !inCourseBox(car, course)) return { st: { ...trialStart(), cool: R.rearmS }, event: 'abort' };
  s.sampleT += step;
  if (s.sampleT >= R.sampleS && s.ghost.length < R.maxSamples) {
    s.sampleT -= R.sampleS;
    s.ghost = [...s.ghost, sample(car)];
  }
  const p = trialPoint(s.next, course);
  if (!near(car, p.x, p.z, R.gateR)) return { st: s, event: null };
  s.next += 1;
  if (s.next < trialLegs(course)) return { st: s, event: 'gate' };
  const time = Math.round(s.t * 100) / 100;
  // Flying laps: the finish line is the start line, so the next lap starts at once.
  return {
    st: { running: true, t: 0, next: 0, cool: 0, ghost: [sample(car)], sampleT: 0 },
    event: 'finish', time, ghost: [...s.ghost, sample(car)],
  };
}

function inCourseBox(car, course) {
  const pts = [course.start, ...course.gates];
  const m = TRIAL_RULES.leaveM;
  return car.x >= Math.min(...pts.map((p) => p.x)) - m && car.x <= Math.max(...pts.map((p) => p.x)) + m
    && car.z >= Math.min(...pts.map((p) => p.z)) - m && car.z <= Math.max(...pts.map((p) => p.z)) + m;
}

function sample(car) {
  return [Math.round(car.x * 10) / 10, Math.round(car.z * 10) / 10, Math.round((car.yaw || 0) * 100) / 100];
}

/** What a finish pays and whether it is a record. `best` is the saved best time or null. */
export function trialResult(time, best) {
  const record = !(Number(best) > 0) || time < best;
  return { record, cash: TRIAL_RULES.finishCash + (record ? TRIAL_RULES.recordCash : 0) };
}

/** Ghost pose at time t (seconds since the start): linear between samples, the shortest way round for yaw. */
export function ghostAt(ghost, t, period = TRIAL_RULES.sampleS) {
  if (!Array.isArray(ghost) || !ghost.length) return null;
  const f = (Number.isFinite(t) ? Math.max(0, t) : 0) / period;
  const i = Math.floor(f);
  if (i >= ghost.length - 1) {
    const g = ghost[ghost.length - 1];
    return { x: g[0], z: g[1], yaw: g[2], done: true };
  }
  const a = ghost[i];
  const b = ghost[i + 1];
  const k = f - i;
  let dy = b[2] - a[2];
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: a[2] + dy * k, done: false };
}

/** A saved record from localStorage, or null if it is malformed. */
export function cleanTrialSave(v) {
  if (!v || typeof v !== 'object') return null;
  const best = Number(v.best);
  if (!(best >= TRIAL_RULES.minS && best <= TRIAL_RULES.maxS)) return null;
  // V_62: one bad sample drops the whole ghost (filtering it out shifted every later sample 0.1 s early).
  const raw = Array.isArray(v.ghost) ? v.ghost.slice(0, TRIAL_RULES.maxSamples + 1) : [];
  const okSample = (g) => Array.isArray(g) && g.length === 3 && g.every(Number.isFinite)
    && Math.abs(g[0]) <= 1000 && Math.abs(g[1]) <= 1000 && Math.abs(g[2]) <= 100;
  const ghost = raw.every(okSample) ? raw : [];
  return { best, ghost };
}

/** 63.456 → "1:03.4" */
export function formatLap(s) {
  const v = Math.max(0, Number(s) || 0);
  const m = Math.floor(v / 60);
  const rest = v - m * 60;
  const tenths = Math.floor(rest * 10) / 10;
  return `${m}:${tenths < 10 ? '0' : ''}${tenths.toFixed(1)}`;
}
