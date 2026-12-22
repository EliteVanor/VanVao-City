// V_78: the first five minutes. Five small steps for a player who has never been here, each paid.
// Pure rules: the world hands over facts, this answers what happened. It never blocks play and it goes away
// by itself when the player is busy with something else.

/** `hand`: the real button the drawn hand points at on touch. `keys`: what the chip says on a keyboard. */
export const GUIDE_STEPS = [
  { id: 'walk', icon: '👟', hand: 'w3d-joy', touch: 'Kéo cần để đi', keys: 'Bấm W A S D để đi', pad: 'Đẩy cần trái để đi', cash: 20, done: (f) => f.walked >= 5 },
  { id: 'car', icon: '🚗', hand: 'w3d-touch-car', touch: 'Tới chiếc xe hồng, chạm để lên', keys: 'Tới chiếc xe hồng, bấm F để lên', pad: 'Tới chiếc xe hồng, bấm X để lên', cash: 20, done: (f) => f.driving },
  { id: 'drive', icon: '⭕', hand: 'w3d-touch-gas', touch: 'Giữ ga, chạy tới vòng tím', keys: 'Giữ W, chạy tới vòng tím', pad: 'Giữ RT, chạy tới vòng tím', cash: 20, done: (f) => f.atRing },
  { id: 'snack', icon: '🧋', hand: 'w3d-touch-shop', touch: 'Xuống xe, ghé quầy ăn vặt', keys: 'Bấm F xuống xe, ghé quầy ăn vặt', pad: 'Bấm X xuống xe, ghé quầy ăn vặt', cash: 20, done: (f) => f.snacked },
  { id: 'phone', icon: '📱', hand: 'w3d-btn-phone', touch: 'Mở điện thoại', keys: 'Bấm P mở điện thoại', pad: 'Bấm Start mở điện thoại', cash: 100, done: (f) => f.phoneOpen },
];

export const GUIDE = { patienceS: 90, closerM: 3, ringM: 9 };

/** Only a player with an empty book sees it: no prize, less than 1 km driven, and it has not run before. */
export function guideWanted({ seen = false, driveM = 0, prizes = 0 } = {}) {
  return !seen && !(driveM > 1000) && !(prizes > 0);
}

export const createGuide = () => ({ i: 0, waitS: 0, best: Infinity });

/**
 * One tick. `facts`: { walked, driving, atRing, snacked, phoneOpen, dist (metres to the step's place, or null),
 * busy (the player gave input lately) }. Answers { state, event } with event null, 'step', 'end' or 'quit'.
 * Patience runs only while the player plays and comes no closer: someone who put the phone down keeps the guide.
 */
export function stepGuide(state, facts, dt) {
  const step = GUIDE_STEPS[state.i];
  if (!step) return { state, event: null };
  if (step.done(facts)) {
    const i = state.i + 1;
    return { state: { i, waitS: 0, best: Infinity }, event: i >= GUIDE_STEPS.length ? 'end' : 'step' };
  }
  const dist = Number.isFinite(facts.dist) ? facts.dist : Infinity;
  if (dist < state.best - GUIDE.closerM) return { state: { ...state, waitS: 0, best: dist }, event: null };
  const waitS = state.waitS + (facts.busy ? Math.max(0, dt || 0) : 0);
  return { state: { ...state, waitS }, event: waitS >= GUIDE.patienceS ? 'quit' : null };
}

/**
 * Where the ring and the snack stall are: the nearest stall the car can reach by driving on along its own
 * street, at least `min` metres ahead, with the ring on the road beside it. `road(x, z)` is the nearest road point.
 */
export function guidePlaces(car, kiosks, road, { min = 28, max = 130, ahead: need = 0.8, curb = 16 } = {}) {
  let best = null;
  for (const k of kiosks || []) {
    const r = road(k.x, k.z);
    if (!r || Math.hypot(r.x - k.x, r.z - k.z) > curb) continue; // a stall inside a park is a walk away
    const d = Math.hypot(r.x - car.x, r.z - car.z);
    const ahead = (r.x - car.x) * Math.sin(car.yaw) + (r.z - car.z) * Math.cos(car.yaw);
    if (d < min || d > max || ahead < d * need) continue;
    if (!best || d < best.d) best = { d, ring: { x: r.x, z: r.z }, stall: { x: k.x, z: k.z } };
  }
  return best && { ring: best.ring, stall: best.stall };
}
