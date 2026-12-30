// V_32: co-op trust rules, pure (no DOM, no PeerJS). js/world3d-mp.js runs them.
// A peer is a stranger with a code: everything it sends is checked against these limits.

import { HEADSHOT_MUL } from './world3d-aim-logic.js?v=136';

/** V_98: how far out a co-op position may lie. One box for every message (the city grew north past the old 420 m). */
export const SYNC_BOX = { minX: -500, maxX: 500, minZ: -500, maxZ: 640 };

export const ROOM_RULES = {
  codeLen: 6,          // generated codes: 32^6 ≈ 1.07 billion, too many to guess by trying
  maxPlayers: 6,       // host included (matches the most car seats)
  lostS: 30,           // V_129: a cut line is given up after this long
  staleS: 6,           // a remote peer silent this long can make room for a new one
};

export const RATE_RULES = {
  state: { perS: 30, burst: 15 },     // players send about 18 a second
  kitchen: { perS: 12, burst: 16 },   // V_91: taps of a second cook, and the owner's word on the shift
  tet: { perS: 12, burst: 16 },       // V_112: hops of a friend in the same lion
  table: { perS: 6, burst: 16 },     // V_118: moves at the tables, and the host's word on each
  home: { perS: 0.5, burst: 6 },      // V_116: how somebody's home looks: sent when you meet and when it changes
  name: { minGapS: 2 },               // a name may change once every 2 s
  prize: { cooldownS: 2, slackM: 6, heightM: 6, holdS: 1 }, // holdS: wait this long for the claimer's next spot
};

// No 0/O or 1/I: codes are read aloud and typed on phones.
export const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Upper case, letters and digits only, at most 6. Old 4-letter codes still normalise (to join old rooms). */
export function normalizeRoomCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_RULES.codeLen);
}

/**
 * A new room code from a crypto source. `randBytes(n)` returns n random bytes (a Uint8Array).
 * ROOM_CHARS has 32 letters, so a byte's low 5 bits pick one with no bias.
 */
export function generateRoomCode(randBytes = cryptoBytes) {
  const bytes = randBytes(ROOM_RULES.codeLen);
  let code = '';
  for (let i = 0; i < ROOM_RULES.codeLen; i++) code += ROOM_CHARS[bytes[i] & 31];
  return code;
}

function cryptoBytes(n) {
  const out = new Uint8Array(n);
  globalThis.crypto.getRandomValues(out);
  return out;
}

/** A custom code for a new room counts only at full length; anything shorter gets a generated code. */
export function hostRoomCode(custom, randBytes = cryptoBytes) {
  const c = normalizeRoomCode(custom);
  return c.length === ROOM_RULES.codeLen ? c : generateRoomCode(randBytes);
}

/** Token bucket. Returns the new bucket and whether this event may pass. Time in seconds. */
export function bucketAllow(bucket, nowS, rule) {
  const b = bucket || { tokens: rule.burst, at: nowS };
  const tokens = Math.min(rule.burst, b.tokens + Math.max(0, nowS - b.at) * rule.perS);
  if (tokens < 1) return { bucket: { tokens, at: nowS }, ok: false };
  return { bucket: { tokens: tokens - 1, at: nowS }, ok: true };
}

/** Whether the host has room for one more guest (`guests` = connections already open). */
export function hostHasRoom(guests) {
  return guests < ROOM_RULES.maxPlayers - 1;
}

/**
 * V_129: what to leave out of a `state` message: the receiver fills in no, nothing and 'none' by itself. A room of six
 * passes on hundreds a second, and three quarters of each was that. A zero stays: x 0 is a place.
 */
export function slimState(state) {
  const out = {};
  for (const k in state) { const v = state[k]; if (v !== false && v != null && v !== 'none') out[k] = v; }
  return out;
}

/**
 * V_129: whether a `state` is worth sending. The same one goes out five times (the others stop your figure with those), then
 * every fourth: 4 a second. `last` is { state, n } and this keeps it.
 */
export function worthSaying(last, state) {
  const was = last.state;
  let same = Boolean(was);
  for (const k in state) if (same && was[k] !== state[k]) same = false;
  if (same) for (const k in was) if (!(k in state)) same = false;
  last.n = same ? last.n + 1 : 0;
  last.state = state;
  return last.n < 5 || last.n % 4 === 0;
}

/** V_129: a friend on a slow link hears no more places until this many bytes have left, or they would see the past. */
export const LIVE_MAX_BYTES = 48 * 1024;

/**
 * V_129: the rows of cars or people a guest does not know yet. Half of them stand still: such a row goes out three times,
 * then only with `all` (twice a second, well inside `staleS`). `told` is a Map this fills: row[0] -> { row, n }.
 */
export function newRows(rows, told, all = false) {
  return rows.filter((row) => {
    const was = told.get(row[0]);
    if (!was || was.row.length !== row.length || row.some((v, i) => v !== was.row[i])) { told.set(row[0], { row, n: 1 }); return true; }
    was.n++;
    return all || was.n <= 3;
  });
}
export const ALL_ROWS_EVERY = 5; // packets, ten a second

/**
 * A guest keeps at most maxPlayers - 1 remote players. When a new one shows up at the cap,
 * the longest-silent one makes room if it has been quiet for `staleS`; otherwise the new one waits.
 * `seen` is a Map of peerId -> last time (s) a packet came. Returns { ok, evict }.
 */
export function guestAdmitPeer(seen, pid, nowS) {
  if (seen.has(pid) || seen.size < ROOM_RULES.maxPlayers - 1) return { ok: true, evict: null };
  let oldest = null;
  let oldestAt = Infinity;
  for (const [id, at] of seen) {
    if (at < oldestAt) { oldestAt = at; oldest = id; }
  }
  if (oldest !== null && nowS - oldestAt >= ROOM_RULES.staleS) return { ok: true, evict: oldest };
  return { ok: false, evict: null };
}

/** The name to show: a change counts only once every `minGapS`. Returns { name, at }. */
export function nextPeerName(prev, wanted, nowS) {
  if (!prev) return { name: wanted, at: nowS };
  if (prev.name === wanted) return prev;
  if (nowS - prev.at < RATE_RULES.name.minGapS) return prev;
  return { name: wanted, at: nowS };
}

/**
 * Whether a remote player's claim of a prize can be true: their last known spot (car position when
 * seated) is within pickup reach of the prize, and they have not claimed one in the last cooldownS (no real player reaches two prizes that fast).
 * `peer` is the cleaned state, `prize` has x/y/z, `lastAt` the time (s) of their last accepted claim.
 */
export function remotePrizeAllowed({ peer, prize, nowS, lastAt = -Infinity, pickupR = 3.8 }) {
  if (!peer || !prize) return false;
  if (peer.interiorId) return false; // prizes are outdoors, and nobody picks one up from a room
  if (nowS - lastAt < RATE_RULES.prize.cooldownS) return false;
  const seated = peer.inCarId && Number.isFinite(peer.carX);
  const x = seated ? peer.carX : peer.x;
  const y = seated ? peer.carY : peer.y;
  const z = seated ? peer.carZ : peer.z;
  if (![x, y, z].every(Number.isFinite)) return false;
  const reach = pickupR + 1.5 + RATE_RULES.prize.slackM; // + the cat-ears bonus + network lag
  if (Math.abs((prize.y || 0) - y) > RATE_RULES.prize.heightM) return false;
  return Math.hypot(prize.x - x, prize.z - z) <= reach;
}

/**
 * V_39: smooth remote players and the cars they drive. States arrive about 18 times a second, so
 * chasing the last one left a fast car metres behind and moving in steps. Each state now carries a
 * velocity (from the last two states, or the car's own speed and heading), the drawn body aims at
 * where that velocity says the friend is now (at most `maxLead` s ahead), and eases there at `rate`.
 * A jump over `snapDist` (respawn, fast travel) carries no velocity, so it never shoots past.
 * Times are the receiving world's seconds.
 */
export const REMOTE_SMOOTH = { rate: 12, maxLead: 0.2, snapDist: 15, maxSpeed: 60 };

export function trackRemote(prev, next, nowS, rules = REMOTE_SMOOTH) {
  const out = { x: next.x || 0, y: next.y || 0, z: next.z || 0, vx: 0, vz: 0, at: nowS };
  if (Number.isFinite(next.speed) && Number.isFinite(next.yaw)) {
    out.vx = Math.sin(next.yaw) * next.speed;
    out.vz = Math.cos(next.yaw) * next.speed;
  } else if (prev && nowS - prev.at > 0.005 && nowS - prev.at < 1) {
    const dt = nowS - prev.at;
    const dx = out.x - prev.x;
    const dz = out.z - prev.z;
    if (Math.hypot(dx, dz) <= rules.snapDist) {
      // Half the new reading, half the old one: one late packet must not double the speed.
      out.vx = (dx / dt + (prev.vx || 0)) * 0.5;
      out.vz = (dz / dt + (prev.vz || 0)) * 0.5;
    }
  }
  const v = Math.hypot(out.vx, out.vz);
  if (v > rules.maxSpeed) { out.vx *= rules.maxSpeed / v; out.vz *= rules.maxSpeed / v; }
  return out;
}

/** Where a tracked remote should be drawn now: its last state moved on by its velocity. */
export function predictRemote(track, nowS, rules = REMOTE_SMOOTH) {
  if (!track) return null;
  const lead = Math.max(0, Math.min(rules.maxLead, nowS - track.at));
  return { x: track.x + track.vx * lead, y: track.y, z: track.z + track.vz * lead };
}

/**
 * One frame of a remote body: carried along by the tracked velocity, then eased toward the
 * prediction. A plain chase trails a steady mover by speed / rate (2.5 m for a car at 30 m/s);
 * moving with the velocity first leaves no trail. Once the last state is older than `maxLead`
 * the velocity is stale and only the ease runs, so a friend who stopped sending never drifts off.
 */
export function stepRemote(cur, track, nowS, dt, rules = REMOTE_SMOOTH) {
  if (!track) return { x: cur.x, z: cur.z };
  const step = Math.max(0, dt || 0);
  const fresh = nowS - track.at < rules.maxLead;
  const x = cur.x + (fresh ? track.vx * step : 0);
  const z = cur.z + (fresh ? track.vz * step : 0);
  const aim = predictRemote(track, nowS, rules);
  const k = Math.min(1, step * rules.rate);
  return { x: x + (aim.x - x) * k, z: z + (aim.z - z) * k };
}

/**
 * V_45: where to land when warping to a co-op friend. Indoors: outside their building's door
 * (`exit`, from exitPose). Otherwise 2.5 m beside them on the ground, trying four sides and
 * skipping any inside a building (`isBlocked(x, z)`). `ground(x, z)` gives the floor height, so a
 * friend in a plane or under a parachute puts you on the ground below them.
 */
export const WARP_RULES = { gapM: 2.5, cooldownS: 4 };
export function warpSpotNear(peer, { exit = null, isBlocked = () => false, ground = () => 0 } = {}) {
  if (!peer || !Number.isFinite(peer.x) || !Number.isFinite(peer.z)) return null;
  if (exit) return { x: exit.x, y: 0, z: exit.z, yaw: exit.yaw ?? 0 };
  const yaw = Number.isFinite(peer.yaw) ? peer.yaw : 0;
  for (const turn of [Math.PI, Math.PI / 2, -Math.PI / 2, 0]) {
    const a = yaw + turn;
    const x = peer.x - Math.sin(a) * WARP_RULES.gapM;
    const z = peer.z - Math.cos(a) * WARP_RULES.gapM;
    if (!isBlocked(x, z)) return { x, y: ground(x, z), z, yaw };
  }
  return { x: peer.x, y: ground(peer.x, peer.z), z: peer.z, yaw };
}

// === V_51: PvP between co-op friends ===
// The host turns PvP on or off for the room. The shooter's screen finds the hit (like an NPC hit)
// and sends { k: 'pvp', to, n, w }; the victim's screen checks it here and applies the damage.

export const PVP_RULES = {
  rangeSlackM: 10,   // the shooter's latest state lags a little behind where they shot from
  dmgSlack: 1.15,
  killCreditS: 10,   // a death this soon after a friend's hit counts as their knock-out
};
export const PVP_RATE = { perS: 24, burst: 30 }; // its own bucket: an 18 shots/s gun also sends shot fx

/** Largest damage one packet may carry for a weapon: every pellet of one pull on one body. */
export function pvpMaxHit(weapon) {
  if (!weapon) return 0;
  // V_54: a headshot does HEADSHOT_MUL (1.5x), so the cap allows it.
  return Math.ceil((weapon.dmg || 0) * (weapon.pellets || 1) * PVP_RULES.dmgSlack * HEADSHOT_MUL) + 1;
}

/**
 * The victim's check of a friend's hit. `me` and `shooter` are { x, y, z, dead, indoors };
 * `weapon` comes from our own weapon table (never from the packet). Returns { ok, dmg, why }.
 */
export function pvpHit({ fx, myId, me, shooter, pvpOn, weapon, reach }) {
  if (!pvpOn) return { ok: false, why: 'off' };
  if (!fx || fx.to !== myId) return { ok: false, why: 'not-me' };
  if (!me || me.dead || me.indoors) return { ok: false, why: 'safe' };
  if (!shooter || shooter.dead || shooter.indoors) return { ok: false, why: 'shooter' };
  if (!weapon) return { ok: false, why: 'weapon' };
  const d = Math.hypot(me.x - shooter.x, (me.y || 0) - (shooter.y || 0), me.z - shooter.z);
  if (d > (reach || 0) + (weapon.radius || 0) + PVP_RULES.rangeSlackM) return { ok: false, why: 'range' };
  const dmg = Math.min(Number(fx.n) || 0, pvpMaxHit(weapon));
  if (!(dmg > 0)) return { ok: false, why: 'dmg' };
  return { ok: true, dmg };
}

/** Who gets the knock-out: the last friend who hit us, if that was recent enough. */
export function pvpKiller(last, nowS) {
  return last && nowS - last.at <= PVP_RULES.killCreditS ? last.by : null;
}

/** Every accessory id a player can wear (co-op states and the saved choice are checked against it). */
export const ALLOWED_ACCESSORIES = new Set([
  'none', 'crown', 'shades', 'cowboy', 'shark', 'halo', 'jetpack', 'cat_ears',
  'butterfly_crown', 'star_wings', 'santa_hat',
]);

/** V_62: a saved or received accessory id, or 'none'. */
export function cleanAccessory(id) {
  return typeof id === 'string' && ALLOWED_ACCESSORIES.has(id) ? id : 'none';
}

/** V_121: how long a host waits before the next try to reach the meeting server: 2 s, then twice as long, at most 30 s. */
export const doorWaitS = (tries) => Math.min(30, 2 * 2 ** Math.min(tries, 5));
