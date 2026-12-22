// V_82: the drift boost. A slide charges in two levels, letting go of drift fires it. Pure: no DOM, no Three.js.
// The V_49 combo (points and cash) runs beside it and does not change.

export const BOOST = {
  minSteer: 0.25, // like the combo: holding drift on a straight road charges nothing
  levels: [
    { at: 0.9, gain: 0.18, s: 1.2 },
    { at: 2.2, gain: 0.3, s: 2 },
  ],
  holdFor: 0.6, // this share of the time at full strength, then it fades to nothing
  accel: 2.4, // how much harder the car pulls while pushed
};

export const boostStart = () => ({ charge: 0, level: 0, left: 0, total: 0, gain: 0 });

/** The level a charge of `s` seconds has reached: 0, 1 or 2. */
export const boostLevel = (s) => BOOST.levels.filter((l) => s >= l.at - 1e-6).length;

/**
 * One frame. `car` = { drifting, steer, speed, crashed }. Returns { st, event } with event 'level' (then `level`),
 * 'boost' (then `level`), 'lost' or null.
 */
export function stepBoost(st, car, dt) {
  const step = Math.max(0, Math.min(Number(dt) || 0, 0.1));
  const s = { ...st, left: Math.max(0, st.left - step) };
  if (!s.left) { s.total = 0; s.gain = 0; }
  if (car.crashed) {
    const had = s.level > 0 || s.left > 0;
    return { st: boostStart(), event: had ? 'lost' : null };
  }
  if (car.drifting) {
    if (Math.abs(Number(car.steer) || 0) < BOOST.minSteer || !(car.speed > 0)) return { st: s, event: null };
    s.charge += step;
    const level = boostLevel(s.charge);
    if (level === s.level) return { st: s, event: null };
    s.level = level;
    return { st: s, event: 'level', level };
  }
  const { level } = s;
  s.charge = 0;
  s.level = 0;
  if (!level) return { st: s, event: null };
  const L = BOOST.levels[level - 1];
  return { st: { ...s, left: L.s, total: L.s, gain: L.gain }, event: 'boost', level };
}

/** The factor on the car's top speed right now: 1 with no boost. */
export function boostMul(st) {
  if (!st || !(st.left > 0) || !(st.total > 0)) return 1;
  const fade = st.total * (1 - BOOST.holdFor);
  return 1 + st.gain * Math.min(1, st.left / fade);
}

// ---------- speed you can see ----------

export const SPEED_LINES = { from: 0.8, max: 26 };

/** How many speed lines to draw: none below 80% of the car's top speed. `shake` is the comfort setting (0 to 1). */
export function speedLineCount(speed, maxSpeed, shake) {
  const k = (Math.abs(speed) / (maxSpeed || 26) - SPEED_LINES.from) / (1.3 - SPEED_LINES.from);
  return Math.round(SPEED_LINES.max * Math.max(0, Math.min(1, k || 0)) * shake);
}

/** A hard landing tips the picture, 2° at most, and it settles in a third of a second. */
export const LAND_ROLL = { minFall: 7, perMs: 0.0028, max: (2 * Math.PI) / 180, back: 9 };
export const landRoll = (fall, side) => (fall < LAND_ROLL.minFall ? 0 : Math.min(LAND_ROLL.max, (fall - LAND_ROLL.minFall) * LAND_ROLL.perMs + 0.008) * side);
export const settleRoll = (roll, dt) => { const r = roll * Math.exp(-LAND_ROLL.back * dt); return Math.abs(r) < 1e-4 ? 0 : r; };
