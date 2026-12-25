// V_58: co-op world sync. Pure: no DOM, no three.js.
//
// The host runs the shared world: the weather, the street event, the stadium ball, the police chase.
// Guests mirror it from the host's packets. Knocked props are replayed on every screen. Cash, stars and
// rewards stay personal: a guest who stands in a finished event's ring (or by the pitch for a goal)
// gets the reward on their own screen.

import { WEATHER_MODES } from './world3d-weather-logic.js?v=122';
import { STREET_EVENT_TYPES, EVENT_CONFIG } from './world3d-events.js?v=122';
import { SYNC_BOX as BOX } from './world3d-mp-logic.js?v=122';

export const WORLD_SYNC = {
  rewardPadM: 4, // a guest this close to a finished event's ring shares the reward
  goalShareM: 45, // a guest this close to the pitch centre shares a goal's reward
  ballSnapM: 4, // a guest's ball jumps when the host's is farther than this
  maxProps: 4096,
  starsMax: 5,
};

const WEATHER_KINDS = ['sunny', 'petals', 'rain', 'fireflies', 'storm']; // new kinds go last: friends send the index
const num = (v, lo, hi, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

// ---- weather ----

/** [mode, active, timer, rainbowTimer] */
export function packWeather(ws) {
  if (!ws) return null;
  return [WEATHER_MODES.indexOf(ws.mode), WEATHER_KINDS.indexOf(ws.active), r1(ws.timer || 0), r1(ws.rainbowTimer || 0)];
}

export function cleanWeather(raw) {
  if (!Array.isArray(raw) || raw.length < 4) return null;
  // V_62: indexes only (a string such as 'length' or 'constructor' used to pick a non-mode).
  if (!Number.isInteger(raw[0]) || !Number.isInteger(raw[1])) return null;
  const mode = WEATHER_MODES[raw[0]];
  const active = WEATHER_KINDS[raw[1]];
  if (!mode || !active) return null;
  return { mode, active, timer: num(raw[2], 0, 600), rainbowTimer: num(raw[3], 0, 120) };
}

// ---- street event ----

/** [id, type, x, z, yaw, timeLeft, progress], or null when there is no event. */
export function packEvent(ev) {
  if (!ev) return null;
  return [String(ev.id).slice(0, 40), ev.type, r1(ev.x), r1(ev.z), r2(ev.yaw || 0), r1(ev.timeLeft || 0), r2(ev.progress || 0)];
}

/** The host's event as a full event object (null for none, undefined for junk). */
export function cleanEvent(raw) {
  if (raw === null) return null;
  if (!Array.isArray(raw) || raw.length < 7) return undefined;
  const [id, type, x, z, yaw, timeLeft, progress] = raw;
  if (typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id) || !STREET_EVENT_TYPES.includes(type)) return undefined;
  const cfg = EVENT_CONFIG[type];
  return {
    id, type, emoji: cfg.emoji, title: cfg.title, description: cfg.description,
    x: num(x, BOX.minX, BOX.maxX), y: 0, z: num(z, BOX.minZ, BOX.maxZ), yaw: num(yaw, -50, 50),
    radius: cfg.radius, timeLeft: num(timeLeft, 0, cfg.timeLimitSec), timeLimitSec: cfg.timeLimitSec,
    progress: num(progress, 0, cfg.targetProgress), targetProgress: cfg.targetProgress, rewardCash: cfg.rewardCash,
  };
}

/** The finished event (`evdone`): { id, type, x, z, r, reward }. */
export function cleanEventDone(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (typeof msg.id !== 'string' || !/^[\w-]{1,40}$/.test(msg.id) || !STREET_EVENT_TYPES.includes(msg.type)) return null;
  const cfg = EVENT_CONFIG[msg.type];
  return { id: msg.id, type: msg.type, x: num(msg.x, BOX.minX, BOX.maxX), z: num(msg.z, BOX.minZ, BOX.maxZ), r: cfg.radius, reward: cfg.rewardCash };
}

/** Does this player share a finished event's reward? */
export function sharesEventReward(me, done) {
  if (!me || !done) return false;
  return Math.hypot(me.x - done.x, me.z - done.z) <= done.r + WORLD_SYNC.rewardPadM;
}

/** The player an event reacts to: the one closest to it (the host and every friend outdoors and alive). */
export function nearestPlayer(players, at) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (!p || p.indoors || p.dead || !Number.isFinite(p.x)) continue;
    const d = Math.hypot(p.x - at.x, p.z - at.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// ---- stadium ball ----

/** [x, z, vx, vz, goals, celebrateTimer] */
export function packBall(s) {
  if (!s) return null;
  return [r2(s.x), r2(s.z), r2(s.vx || 0), r2(s.vz || 0), s.goals | 0, r1(s.celebrateTimer || 0)];
}

export function cleanBall(raw) {
  if (!Array.isArray(raw) || raw.length < 6 || !raw.slice(0, 6).every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  return {
    x: num(raw[0], BOX.minX, BOX.maxX), z: num(raw[1], BOX.minZ, BOX.maxZ), vx: num(raw[2], -60, 60), vz: num(raw[3], -60, 60),
    goals: Math.max(0, Math.min(1e6, raw[4] | 0)), celebrateTimer: num(raw[5], 0, 10),
  };
}

/** A guest's kicker entry from a friend's smoothed track (they kick the host's ball too). */
export function friendKicker(rp, { inCar = false } = {}) {
  return { x: rp.x, z: rp.z, vx: num(rp.vx, -30, 30), vz: num(rp.vz, -30, 30), radius: inCar ? 1.55 : 0.78 };
}

// ---- props ----

/** A knocked prop to replay: { i, carX, carZ, carYaw, speed }. */
export function cleanPropKnock(msg, count = WORLD_SYNC.maxProps) {
  if (!msg || typeof msg !== 'object') return null;
  if (!Number.isInteger(msg.i) || msg.i < 0 || msg.i >= count) return null;
  const vals = [msg.cx, msg.cz, msg.cyaw, msg.spd];
  if (!vals.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  return { i: msg.i, carX: num(msg.cx, BOX.minX, BOX.maxX), carZ: num(msg.cz, BOX.minZ, BOX.maxZ), carYaw: num(msg.cyaw, -50, 50), speed: num(msg.spd, -80, 80) };
}

// ---- police ----

export function cleanStars(v) {
  return Number.isInteger(v) ? Math.max(0, Math.min(WORLD_SYNC.starsMax, v)) : 0;
}

/** Who a police car or officer goes after: the nearest wanted player (host or friend), or null. */
export function wantedTarget(players, at) {
  return nearestPlayer(players.filter((p) => p && p.stars > 0 && !p.dead && !p.inCar), at)
    || nearestPlayer(players.filter((p) => p && p.stars > 0 && !p.dead), at);
}
