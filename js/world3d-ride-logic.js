// V_70: taxi passengers with a mood, and "call my car". Pure rules: no DOM, no Three.js.
import { clampDt, WORLD } from './world3d-logic.js?v=122';
import { roadSegments } from './world3d-city-logic.js?v=122';

/**
 * What each passenger likes. Rates are points per second on a 0-100 score; `hit` and the event values
 * are one-off. The score becomes 1-5 stars, and stars become a tip on top of the fare.
 */
export const RIDER_MOODS = [
  { id: 'calm', emoji: '😌', name: 'Khách say xe', wish: 'Chạy êm thôi nha, đừng tông, đừng drift!', start: 70, hit: -22, smooth: 1.6, drift: -9, tooFast: -4 },
  { id: 'hurry', emoji: '⏰', name: 'Khách trễ giờ', wish: 'Trễ giờ rồi, chạy lẹ lên bác tài!', start: 55, hit: -12, fast: 3, slow: -2.5 },
  { id: 'thrill', emoji: '🤩', name: 'Khách mê cảm giác mạnh', wish: 'Drift đi! Bay luôn đi bác tài!', start: 40, hit: -4, drift: 9, nitro: 4, air: 14, slow: -1.5 },
  // V_75: some passengers ride only at certain hours.
  { id: 'tourist', emoji: '📸', name: 'Khách du lịch', wish: 'Chạy chậm cho tui ngắm phố nha!', start: 50, hit: -16, stroll: 2.2, tooFast: -4, drift: -5, times: ['day', 'sunset'] },
  { id: 'sleepy', emoji: '😴', name: 'Khách buồn ngủ', wish: 'Cho tui ngủ xíu, đừng bóp còi nha...', start: 65, hit: -26, smooth: 1.8, drift: -10, honk: -14, times: ['night'] },
  { id: 'hungry', emoji: '🍜', name: 'Khách đi ăn đêm', wish: 'Lẹ lên bác tài, quán sắp dọn rồi!', start: 50, hit: -10, fast: 3.2, slow: -3, times: ['sunset', 'night'] },
];
/** V_91: a bowl of soup on the back seat. Never a taxi passenger, the same rules. */
export const BOWL_MOOD = { id: 'bowl', emoji: '🍜', name: 'Tô nước lèo', wish: '', start: 95, hit: -22, smooth: 0.8, drift: -14, nitro: -5, air: -16, tooFast: -5 };
const MOOD_BY_ID = new Map([...RIDER_MOODS, BOWL_MOOD].map((m) => [m.id, m]));

export const FARE = {
  fastMps: 17,      // "quick" for a passenger who is late
  slowMps: 5,       // crawling
  strollMps: 14,    // slow enough to look around
  smoothMinMps: 4,  // a parked car is not a smooth ride
  tooFastMps: 25,   // scary for a carsick passenger
  driftSteer: 0.25, // a drift counts only while the car also turns
  crashDropMps: 2.5, // a hit counts when it takes at least this much speed
  hitCooldownS: 1.2, // one crash, one penalty
  reactS: 1.6,      // how long the chip shows a reaction
};
/** Tip as a share of the fare's base pay, by stars. */
export const TIP_BY_STARS = [0, 0, 0, 0.15, 0.4, 0.8];

function hashText(s) {
  let h = 2166136261;
  for (const ch of String(s ?? '')) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** The mood of a fare: the same task at the same time of day always carries the same passenger. */
export function moodForTask(taskId, time = 'day') {
  const out = RIDER_MOODS.filter((m) => !m.times || m.times.includes(time));
  return out[hashText(taskId) % out.length];
}
export const moodById = (id) => MOOD_BY_ID.get(id) || null;

export function createFare(mood) {
  return { mood: mood.id, score: mood.start, hits: 0, cool: 0, react: null, reactT: 0 };
}

export function fareStars(score) {
  const s = Number.isFinite(score) ? score : 0;
  return Math.max(1, Math.min(5, Math.floor(s / 20) + 1));
}

/** One step of the ride. `ride`: { speed, crashed, drifting, steer, nitro, air }. */
export function stepFare(fare, ride = {}, rawDt = 0) {
  const m = fare && MOOD_BY_ID.get(fare.mood);
  if (!m) return fare;
  const dt = clampDt(rawDt);
  const speed = Math.abs(Number(ride.speed) || 0);
  const drifting = Boolean(ride.drifting) && Math.abs(Number(ride.steer) || 0) >= FARE.driftSteer;
  let score = fare.score;
  let { hits, react, reactT } = fare;
  let cool = Math.max(0, fare.cool - dt);
  reactT = Math.max(0, reactT - dt);
  if (reactT === 0) react = null;
  const feel = (emoji) => { react = emoji; reactT = FARE.reactS; };

  if (ride.crashed && cool === 0) {
    score += m.hit;
    hits += 1;
    cool = FARE.hitCooldownS;
    feel(m.id === 'thrill' ? '😵' : '😱');
  }
  if (drifting && m.drift) { score += m.drift * dt; if (!react) feel(m.drift > 0 ? '🔥' : '🤢'); }
  if (ride.nitro && m.nitro && speed > FARE.slowMps) score += m.nitro * dt;
  if (ride.air && m.air) { score += m.air * dt; if (!react) feel('🚀'); }
  if (m.fast && speed >= FARE.fastMps) score += m.fast * dt;
  if (m.stroll && speed >= FARE.smoothMinMps && speed < FARE.strollMps) score += m.stroll * dt;
  if (m.slow && speed < FARE.slowMps) score += m.slow * dt;
  if (m.tooFast && speed > FARE.tooFastMps) score += m.tooFast * dt;
  else if (m.smooth && !drifting && cool === 0 && speed >= FARE.smoothMinMps) score += m.smooth * dt;

  return { mood: fare.mood, score: Math.max(0, Math.min(100, score)), hits, cool, react, reactT };
}

/** The horn: it wakes a sleeping passenger, and nobody else minds. */
export function honkFare(fare) {
  const m = fare && MOOD_BY_ID.get(fare.mood);
  if (!m?.honk || fare.cool > 0) return fare;
  return { ...fare, score: Math.max(0, fare.score + m.honk), cool: FARE.hitCooldownS, react: '😾', reactT: FARE.reactS };
}

/** What the passenger pays on top of the fare: { stars, tip }. */
export function settleFare(fare, basePay = 0) {
  if (!fare) return { stars: 0, tip: 0 };
  const stars = fareStars(fare.score);
  const base = Number.isFinite(basePay) ? Math.max(0, basePay) : 0;
  return { stars, tip: Math.round(base * TIP_BY_STARS[stars]) };
}

/** The live chip: "😌 ★★★★☆" (the face changes for a moment when something happens). */
export function fareChipText(fare) {
  const m = fare && MOOD_BY_ID.get(fare.mood);
  if (!m) return '';
  const n = fareStars(fare.score);
  return `${fare.react || m.emoji} ${'★'.repeat(n)}${'☆'.repeat(5 - n)}`;
}

const count = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1e6, Math.floor(v))) : 0);
/** Saved taxi record: rides finished and five-star rides. */
export function cleanFareLog(saved) {
  const rides = count(saved?.rides);
  return { rides, five: Math.min(rides, count(saved?.five)) };
}
export function logFare(log, stars) {
  const l = cleanFareLog(log);
  return { rides: l.rides + 1, five: l.five + (stars === 5 ? 1 : 0) };
}

// ---------- Call my car ----------
export const VALET = {
  cooldownS: 20,
  maxRoadM: 60,     // no road this close: the valet cannot reach you
  minPlayerM: 5,    // never on top of the player
  clearCarM: 7,     // nor on another car
  maxStars: 2,      // from 3 stars nobody drives your car to you
  curbM: 7,         // parked by the curb, clear of the car lane
  spares: ['pink-sports', 'garage-gt'], // when the last car driven is gone
  steps: [0, 8, -8, 16, -16, 24, -24, 32, -32],
};
const VALET_SKIP = new Set(['boat', 'heli', 'plane']);

/** Can this car be brought to the player? A car somebody sits in, drives or wrecked cannot. */
export function canValet(car) {
  if (!car || VALET_SKIP.has(car.kind) || car.police) return false;
  if (car.ai || car.npcDriver || car.remoteDriverId || car._boardHold) return false;
  if (car.wk && car.wk.state && car.wk.state !== 'ok') return false;
  // NPC passengers ride along (a taxi customer too); a player in any seat keeps the car where it is.
  return !(car.seatsState || []).some((o) => o != null && o !== 'taxi-vip' && !String(o).startsWith('npc-'));
}

/**
 * Where the car is left: by the curb of a road near the player, facing the way that side drives.
 * `blocked(x, z)` rejects a spot, `cars` keeps it clear of traffic. Returns { x, z, yaw } or null.
 */
export function valetSpot(px, pz, { cars = [], blocked = () => false, segs = roadSegments(WORLD), rules = VALET } = {}) {
  if (!Number.isFinite(px) || !Number.isFinite(pz)) return null;
  const roads = segs.map((seg) => {
    const alongP = seg.axis === 'x' ? pz : px;
    const acrossP = seg.axis === 'x' ? px : pz;
    const t = Math.max(seg.min, Math.min(seg.max, alongP));
    return { seg, t, side: acrossP >= seg.at ? 1 : -1, dist: Math.hypot(acrossP - seg.at, alongP - t) };
  }).filter((r) => r.dist <= rules.maxRoadM).sort((a, b) => a.dist - b.dist);
  for (const { seg, t, side } of roads) {
    for (const step of rules.steps) {
      const along = t + step;
      if (along < seg.min || along > seg.max) continue;
      const across = seg.at + side * rules.curbM;
      const x = seg.axis === 'x' ? across : along;
      const z = seg.axis === 'x' ? along : across;
      if (Math.hypot(x - px, z - pz) < rules.minPlayerM) continue;
      if (blocked(x, z) || cars.some((c) => Math.hypot(c.x - x, c.z - z) < rules.clearCarM)) continue;
      return { x, z, yaw: laneYaw(seg.axis, side) };
    }
  }
  return null;
}

/**
 * The way traffic runs on that side of the road (Vietnam drives on the right). Forward for yaw is
 * (sin yaw, cos yaw), and the right of travel (dx, dz) is (-dz, dx), as in `rightOf`.
 */
export function laneYaw(axis, side) {
  if (axis === 'x') return side > 0 ? Math.PI : 0;       // right = +x means travelling -z
  return side > 0 ? Math.PI / 2 : -Math.PI / 2;          // right = +z means travelling +x
}
