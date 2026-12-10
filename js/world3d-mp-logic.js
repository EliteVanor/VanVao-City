// V_32: co-op trust rules, pure (no DOM, no PeerJS). js/world3d-mp.js runs them.
// A peer is a stranger with a code: everything it sends is checked against these limits.

export const ROOM_RULES = {
  codeLen: 6,          // generated codes: 32^6 ≈ 1.07 billion, too many to guess by trying
  maxPlayers: 6,       // host included (matches the most car seats)
  staleS: 6,           // a remote peer silent this long can make room for a new one
};

export const RATE_RULES = {
  state: { perS: 30, burst: 15 },     // players send about 18 a second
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
