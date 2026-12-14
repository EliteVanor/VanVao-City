// V_61: getting into a car takes time (pure: no DOM, no three.js).
//
// An empty car: the door opens and you sit down. A car someone drives: the car stops, you pull the
// driver out, then you sit down. Walking away, the car driving off or a knock-out cancels it.

export const BOARD_RULES = {
  doorS: 0.4, // an empty car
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
