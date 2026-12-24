// V_89: how moving feels: walls, steering, the body of the car, and the camera behind you. Pure rules: no DOM, no Three.js.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** -π..π */
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** The part of a gap that closes in `dt` at `rate` a second. The same after a second at 30, 60 or 144 frames. */
export const ease = (rate, dt) => 1 - Math.exp(-rate * Math.max(0, dt));

// ---------- walls ----------

/** `headOn`: more than this part of the speed goes into the wall, and the car bounces. Below it, it slides along. */
export const WALL = { headOn: 0.82, bounce: -0.25, lose: 0.8, align: 12, drag: 3, dragInto: 14, touchS: 0.25, crashInto: 0.45 };

/**
 * A car touches something solid. (`nx`, `nz`) points out of it (any length). `touch`: seconds left of the last touch,
 * so one long scrape is one hit. Returns { speed, yaw, touch, crash, scrape }.
 */
export function hitWall({ speed = 0, yaw = 0, touch = 0 }, nx, nz, dt, rules = WALL) {
  const len = Math.hypot(nx, nz);
  const way = speed < 0 ? -1 : 1;
  const dx = Math.sin(yaw) * way;
  const dz = Math.cos(yaw) * way;
  const into = len > 1e-6 ? -(dx * nx + dz * nz) / len : 0; // pushed by nothing: it only rolls along
  if (into >= rules.headOn) return { speed: speed * rules.bounce, yaw, touch: rules.touchS, crash: true, scrape: false };
  if (into <= 0) return { speed, yaw, touch: rules.touchS, crash: false, scrape: false };
  const first = touch <= 0;
  let v = Math.abs(speed) * (first ? 1 - rules.lose * into * into : 1);
  v = Math.max(0, v - (rules.drag + rules.dragInto * into) * dt);
  const along = Math.atan2(dx + (nx / len) * into, dz + (nz / len) * into);
  return {
    speed: v * way,
    yaw: yaw + turnTo(Math.atan2(dx, dz), along) * ease(rules.align, dt),
    touch: rules.touchS,
    crash: first && into > rules.crashInto,
    scrape: true,
  };
}

// ---------- steering ----------

/** How fast the wheel turns, by kind of car. `rise` toward the lock, `fall` back to straight (a second). */
export const STEER_CLASS = {
  sport: { rise: 9, fall: 14 },
  normal: { rise: 7, fall: 11 },
  heavy: { rise: 5, fall: 9 },
  bike: { rise: 10, fall: 14 },
};
export function steerClass(car) {
  if (car?.kind === 'bike') return STEER_CLASS.bike;
  if (car?.van || car?.bus || car?.limo || car?.firetruck || car?.ambulance || car?.kind === 'boat') return STEER_CLASS.heavy;
  return (car?.maxSpeed || 0) >= 30 ? STEER_CLASS.sport : STEER_CLASS.normal;
}

/** Handbrake turn: slide and brake at once. The nose swings round and the car slows down, but never starts to reverse. */
export const HANDBRAKE = { turn: 2.3, brake: 15, grip: 0.75, minSpeed: 2 };

// ---------- the body of a car ----------

export const BODY = {
  spring: 12, damp: 0.6,
  pitch: 0.0032, maxPitch: 0.085, // nose down when it brakes
  roll: 0.0028, maxRoll: 0.1, // a car leans out of the turn
  lean: 0.011, maxLean: 0.42, // a bike or a plane leans into it
  slip: 0.17, maxSlip: 0.42, // in a slide the nose points further in than the car goes
  drop: 0.05, maxDrop: 0.16, // a landing presses it down
  wheel: 0.5,
};
const INTO = new Set(['bike', 'plane', 'heli']);
export const bodyStart = (car) => ({ pitch: 0, roll: 0, slip: 0, y: 0, vPitch: 0, vRoll: 0, vSlip: 0, vY: 0, speed: car?.speed || 0, yaw: car?.yaw || 0, wheel: 0 });

/** One frame of the body. `steer` -1..1 turns the front wheels, `fall` is the speed of a landing in this frame. Changes `st`. */
export function stepBody(st, car, { steer = null, fall = 0 } = {}, dt, r = BODY) {
  if (!(dt > 0)) return st;
  const speed = car.speed || 0;
  const accel = clamp((speed - st.speed) / dt, -40, 40);
  const rate = clamp(turnTo(st.yaw, car.yaw || 0) / dt, -5, 5);
  st.speed = speed;
  st.yaw = car.yaw || 0;
  const inward = INTO.has(car.kind);
  const air = car.grounded === false && !inward && car.kind !== 'boat';
  const pitch = air ? clamp(-(car.vy || 0) * 0.024, -0.35, 0.35) : clamp(-accel * r.pitch, -r.maxPitch, r.maxPitch);
  const roll = air ? 0 : inward ? clamp(-speed * rate * r.lean, -r.maxLean, r.maxLean) : clamp(speed * rate * r.roll, -r.maxRoll, r.maxRoll);
  const slip = car.drifting ? clamp(rate * r.slip, -r.maxSlip, r.maxSlip) : 0;
  if (fall > 2) st.vY -= Math.min(r.maxDrop, fall * r.drop * 0.3) * r.spring * 1.6;
  for (let left = Math.min(dt, 0.1); left > 1e-6;) { // short steps: a slow frame must not blow the springs up
    const h = Math.min(left, 1 / 60);
    left -= h;
    const pull = (x, v, to) => (to - x) * r.spring * r.spring * h - v * 2 * r.damp * r.spring * h;
    st.vPitch += pull(st.pitch, st.vPitch, pitch); st.pitch += st.vPitch * h;
    st.vRoll += pull(st.roll, st.vRoll, roll); st.roll += st.vRoll * h;
    st.vSlip += pull(st.slip, st.vSlip, slip); st.slip += st.vSlip * h;
    st.vY += pull(st.y, st.vY, 0); st.y = clamp(st.y + st.vY * h, -r.maxDrop, r.maxDrop * 0.5);
  }
  // A friend's wheel is not on the wire: how fast the car turns tells it.
  st.wheel = steer == null ? st.wheel + (clamp(rate * 0.5, -1, 1) - st.wheel) * ease(12, dt) : steer;
  return st;
}
/** Nothing moves any more: the car can be left alone. */
export const bodyRests = (st) => ['pitch', 'roll', 'slip', 'y', 'vPitch', 'vRoll', 'vSlip', 'vY', 'wheel'].every((k) => Math.abs(st[k]) < 0.004);

// ---------- walking ----------

/** Seconds a jump is still good after the edge (`late`) and before the ground (`early`), and how fast legs reach their speed. */
export const STEPS = { late: 0.1, early: 0.13, ground: 20, air: 7 };

/** Does the player jump in this frame? `st`: { off, wish, held }. Returns { jump, st }. */
export function stepJump(st, { held = false, grounded = false, dt = 0 }, r = STEPS) {
  const s = { off: grounded ? 0 : (st?.off ?? 9) + dt, wish: Math.max(0, (st?.wish || 0) - dt), held };
  if (held && !st?.held) s.wish = r.early;
  const jump = (grounded && (held || s.wish > 0)) || (s.off <= r.late && s.wish > 0);
  if (jump) { s.off = 9; s.wish = 0; } // one jump, not a second one from the air
  return { jump, st: s };
}

// ---------- the camera behind you ----------

export const FOLLOW = {
  rate: 3.5, more: 10, from: 0.2, max: 7, wide: 1, lead: 0.4, // turning behind a car
  walk: 12, ride: 8, maxLag: 7, // how close it stays
  dist: 7, out: 3.5, // changes of distance, and going back out after a wall
};

/** The view turns behind a car: it goes with the turn (`carTurn`, radians in this frame) and closes the gap faster when it grows. */
export function followYaw(view, target, carTurn, dt, r = FOLLOW) {
  let gap = turnTo(view, target);
  let yaw = view;
  if (Math.abs(gap) < r.wide && Math.sign(carTurn) === Math.sign(gap)) {
    const lead = clamp(carTurn * r.lead, -Math.abs(gap), Math.abs(gap));
    yaw += lead;
    gap -= lead;
  }
  const rate = Math.abs(gap) < r.wide ? Math.min(r.max, r.rate + r.more * Math.max(0, Math.abs(gap) - r.from)) : r.rate;
  return yaw + gap * ease(rate, dt);
}

/** The point the camera hangs on runs after the player. It never falls more than `maxLag` behind. Changes `at`. */
export function chase(at, to, rate, dt, r = FOLLOW) {
  const k = ease(rate, dt);
  at.x += (to.x - at.x) * k; at.y += (to.y - at.y) * k; at.z += (to.z - at.z) * k;
  const far = Math.hypot(at.x - to.x, at.y - to.y, at.z - to.z);
  if (far > r.maxLag) {
    const q = r.maxLag / far;
    at.x = to.x + (at.x - to.x) * q; at.y = to.y + (at.y - to.y) * q; at.z = to.z + (at.z - to.z) * q;
  }
  return at;
}

/**
 * How much of the way from the player (`f`) to the camera (`c`) is free, `min`..1. Looks every `step` metres,
 * then closes in on the wall it found, so the camera does not jump along it. `blocked(x, y, z)`: inside something solid.
 */
export function clearWay(f, c, blocked, { step = 0.6, min = 0.02, gap = 0.2 } = {}) {
  const dx = c.x - f.x; const dy = c.y - f.y; const dz = c.z - f.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.01) return 1;
  const n = Math.max(1, Math.ceil(len / step));
  const at = (t) => blocked(f.x + dx * t, f.y + dy * t, f.z + dz * t);
  for (let i = 1; i <= n; i++) {
    if (!at(i / n)) continue;
    let free = (i - 1) / n; let shut = i / n;
    for (let k = 0; k < 4; k++) { const mid = (free + shut) / 2; if (at(mid)) shut = mid; else free = mid; }
    return Math.max(min, free - gap / len);
  }
  return 1;
}

/** In front of a wall at once, back out slowly. */
export const easeClear = (cur, free, dt, r = FOLLOW) => (free <= cur ? free : cur + (free - cur) * ease(r.out, dt));

/**
 * V_109: walking into a post, a tree or a bin. Pushed straight back you stand still in front of it, and a hair to the
 * side you crawl. So at least `share` of the step goes sideways, the way you already lean (dead centre: to the right).
 * `from` → `to` is the step you wanted, `out` where the push left you. Changes and returns `out`.
 */
export function slipAround(from, to, out, share = 0.6) {
  const vx = to.x - from.x; const vz = to.z - from.z;
  const px = out.x - to.x; const pz = out.z - to.z;
  const v = Math.hypot(vx, vz); const p = Math.hypot(px, pz);
  if (v < 1e-4 || p < 1e-6) return out;
  const nx = px / p; const nz = pz / p;
  const into = vx * nx + vz * nz;
  if (into >= 0) return out; // you walk away from it already
  const sx = vx - into * nx; const sz = vz - into * nz;
  const side = Math.hypot(sx, sz);
  if (side >= share * v) return out;
  const centre = side < 0.02 * v;
  const add = share * v - side;
  out.x += (centre ? nz : sx / side) * add;
  out.z += (centre ? -nx : sz / side) * add;
  return out;
}

/**
 * V_116: walking flat into a wall next to its corner. Straight at it you stand still, though the way past is an arm's
 * length to the side. If a spot `reach` to the side and ahead is free (`free(x, z)`), part of the step goes there: the side
 * you lean to first. In the middle of a wall nothing changes. Changes and returns `out`, like slipAround.
 */
export function roundCorner(from, to, out, free, share = 0.6, reach = 1.2) {
  const vx = to.x - from.x; const vz = to.z - from.z;
  const px = out.x - to.x; const pz = out.z - to.z;
  const v = Math.hypot(vx, vz); const p = Math.hypot(px, pz);
  if (v < 1e-3 || p < 0.7 * v) return out; // standing, or the wall takes only a little of the step
  const nx = px / p; const nz = pz / p;
  const along = vx * -nz + vz * nx;
  const first = along < 0 ? -1 : 1;
  for (const s of [first, -first]) {
    const sx = -nz * s; const sz = nx * s;
    if (!free(out.x + sx * reach - nx * reach, out.z + sz * reach - nz * reach)) continue;
    const add = Math.max(0, share * v - along * s);
    out.x += sx * add;
    out.z += sz * add;
    return out;
  }
  return out;
}
