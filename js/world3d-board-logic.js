// V_61: getting into a car takes time (pure: no DOM, no three.js).
//
// An empty car: the door opens and you sit down. A car someone drives: the car stops, you pull the
// driver out, then you sit down. Walking away, the car driving off or a knock-out cancels it.

export const BOARD_RULES = {
  doorS: 0.7, // an empty car: walk to the door, open it, slide in
  jackS: 1.4, // a car with a driver: pull them out first
  walkAwayM: 0.9, // the player moved this far from where they started: cancelled
  carGoneM: 3.5, // the car moved this far from where it stood: cancelled
};

/** How long getting into this car takes: longer when an NPC drives it. */
export function boardDelay(car) {
  return car?.npcDriver ? BOARD_RULES.jackS : BOARD_RULES.doorS;
}

/** Start boarding car (id, x, z) from the player's spot (x, z). */
export function startBoarding(car, player) {
  return {
    carId: car.id,
    t: 0,
    need: boardDelay(car),
    jack: boardDelay(car) === BOARD_RULES.jackS,
    px: player.x, pz: player.z,
    cx: car.x, cz: car.z,
  };
}

/**
 * One step. now { dt, px, pz, cx, cz, dead }. Returns { b, done, cancel }; cancel is a reason
 * ('walk', 'car', 'dead') or null. Once done or cancelled, b is null.
 */
export function stepBoarding(b, { dt = 0, px, pz, cx, cz, dead = false } = {}) {
  if (!b) return { b: null, done: false, cancel: null };
  if (dead) return { b: null, done: false, cancel: 'dead' };
  if (Math.hypot(px - b.px, pz - b.pz) > BOARD_RULES.walkAwayM) return { b: null, done: false, cancel: 'walk' };
  if (Math.hypot(cx - b.cx, cz - b.cz) > BOARD_RULES.carGoneM) return { b: null, done: false, cancel: 'car' };
  const t = b.t + Math.max(0, dt || 0);
  if (t >= b.need) return { b: null, done: true, cancel: null };
  return { b: { ...b, t }, done: false, cancel: null };
}

/** 0..1 for a progress ring. */
export function boardingProgress(b) {
  return b ? Math.min(1, b.t / (b.need || 1)) : 0;
}

// ---------- V_61: what the player's body does while getting in ----------

export const BOARD_POSE = {
  doorM: 1.3, // the driver's door is this far out from the driver's seat, on the car's left
  reachEnd: 0.3, // carjack: walk to the door and grab the driver until here (share of the time)
  pullEnd: 0.6, // ...yank them out until here, then slide in
  ejectAt: 0.45, // the driver leaves the car here (the existing tumble takes over)
  openEnd: 0.35, // empty car: walk to the door and open it until here, then slide in
};

const ease = (k) => k * k * (3 - 2 * k);
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/** Is it time to throw the driver out (once)? */
export function ejectDue(b) {
  return Boolean(b?.jack && !b.ejected && boardingProgress(b) >= BOARD_POSE.ejectAt);
}

/**
 * The player's pose while boarding. seat { x, y, z, yaw } is the driver's seat in the world, start
 * { x, y, z } where the player stands. Returns the body's place and turn plus limb angles
 * (radians, negative x = forward) and a lean (negative = backwards).
 */
export function boardPose(b, seat, start, t = 0) {
  const p = boardingProgress(b);
  const c = Math.cos(seat.yaw || 0);
  const s = Math.sin(seat.yaw || 0);
  // V_62: the car's left is local +x, world (cos, -sin): the driver's seat (local x +0.45) is there.
  // The door used to be on -x, the passenger side, so the body slid in across the passenger seat.
  const door = { x: seat.x + c * BOARD_POSE.doorM, z: seat.z - s * BOARD_POSE.doorM };
  const face = Math.atan2(seat.x - door.x, seat.z - door.z);
  const walkEnd = b.jack ? BOARD_POSE.reachEnd : BOARD_POSE.openEnd;
  const inStart = b.jack ? BOARD_POSE.pullEnd : BOARD_POSE.openEnd;
  if (p < walkEnd) {
    // walk to the door, arm out for the handle (or the driver's collar)
    const k = p / walkEnd;
    const e = ease(k);
    const swing = Math.sin(t * 11) * 0.55 * (1 - k);
    const reach = -1.5 * e;
    return { x: start.x + (door.x - start.x) * e, y: start.y, z: start.z + (door.z - start.z) * e, yaw: face,
      armL: b.jack ? reach : -swing, armR: reach, legL: swing, legR: -swing, lean: 0, phase: b.jack ? 'grab' : 'open' };
  }
  if (b.jack && p < BOARD_POSE.pullEnd) {
    // both hands in, then a hard yank backwards
    const k = (p - BOARD_POSE.reachEnd) / (BOARD_POSE.pullEnd - BOARD_POSE.reachEnd);
    const yank = Math.sin(clamp01(k) * Math.PI);
    return { x: door.x + c * 0.35 * yank, y: start.y, z: door.z - s * 0.35 * yank, yaw: face, // a step back, away from the car
      armL: -1.5 + 1.1 * k, armR: -1.5 + 1.1 * k, legL: -0.35 * yank, legR: 0.35 * yank, lean: -0.32 * yank, phase: 'pull' };
  }
  // slide in: from the door onto the seat, legs up, turning to face ahead
  const k = clamp01((p - inStart) / (1 - inStart));
  const e = ease(k);
  return { x: door.x + (seat.x - door.x) * e, y: start.y + (seat.y - start.y) * e, z: door.z + (seat.z - door.z) * e,
    yaw: turn(face, seat.yaw || 0, e), armL: -0.45 * e, armR: -0.45 * e, legL: -1.3 * e, legR: -1.3 * e, lean: -0.12 * Math.sin(k * Math.PI), phase: 'in' };
}
