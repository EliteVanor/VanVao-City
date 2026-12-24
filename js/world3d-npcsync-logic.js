// V_57: co-op NPC sync. Pure: no DOM, no three.js.
//
// The host runs every street NPC (walking, fights, deaths, the crowd keeper). Each guest gets rows
// for the NPCs within NPC_SYNC.radiusM about 10 times a second and draws them smoothly. A guest's hit
// on an NPC goes to the host (npcdmg); an NPC's attack on a guest comes from the host (npcatk).
// NPCs are named by their index: every screen builds the same crowd in the same order.

import { SYNC_BOX as BOX } from './world3d-mp-logic.js?v=102';

export const NPC_SYNC = {
  sendS: 0.1, // rows about 10 times a second
  radiusM: 150, // NPCs this close to a guest
  maxRows: 72,
  fullEvery: 10, // every 10th packet also lists every knocked-out NPC in town
  staleS: 1.2, // a guest runs an NPC itself again when its rows stop this long
  snapM: 6, // farther off than this, a guest's copy jumps instead of gliding
  maxIndex: 4096,
};

// Row flags.
export const NPC_FLAG = { dead: 1, moving: 2, flee: 4, armed: 8, punch: 16, crossing: 32 };
export const NPCDMG_RATE = { perS: 20, burst: 30 };
export const NPCDMG_MAX = 400;
export const NPCATK_MAX = 60;

const num = (v, lo, hi, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

/** The flags for an NPC as the host sees it now. */
export function npcFlags(npc) {
  const cs = npc.cs || {};
  let f = 0;
  if (npc.dead) f |= NPC_FLAG.dead;
  if (npc.netMoving) f |= NPC_FLAG.moving;
  if (cs.intent === 'flee') f |= NPC_FLAG.flee;
  if (cs.intent === 'shoot' || cs.intent === 'shoot-back') f |= NPC_FLAG.armed;
  if ((cs.punchT || 0) > 0) f |= NPC_FLAG.punch;
  if (npc.crossing) f |= NPC_FLAG.crossing;
  return f;
}

/** [index, x, z, yaw, flags, hp] */
export function packNpc(npc) {
  return [npc.index, r1(npc.x), r1(npc.z), r2(npc.yaw || 0), npcFlags(npc), Math.round(npc.cs?.f?.hp ?? 0)];
}

/** A row from the host, checked. Null when it is not a row. */
export function cleanNpcRow(raw, count = NPC_SYNC.maxIndex) {
  if (!Array.isArray(raw) || raw.length < 6) return null;
  const [i, x, z, yaw, flags, hp] = raw;
  if (!Number.isInteger(i) || i < 0 || i >= count) return null;
  if (![x, z, yaw, flags, hp].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  return {
    i, x: num(x, BOX.minX, BOX.maxX), z: num(z, BOX.minZ, BOX.maxZ), yaw: num(yaw, -50, 50),
    flags: Math.max(0, Math.min(63, flags | 0)), hp: num(hp, 0, 2000),
  };
}

/**
 * The rows for one guest: the NPCs near them, nearest first, capped. A full packet also gives
 * `dead`: the index of every knocked-out NPC in town (a guest hides them even far away).
 */
export function npcRowsForPeer(npcs, peer, { full = false, radiusM = NPC_SYNC.radiusM, maxRows = NPC_SYNC.maxRows } = {}) {
  if (!peer || !Number.isFinite(peer.x) || !Number.isFinite(peer.z)) return { r: [], dead: null };
  const near = [];
  const dead = full ? [] : null;
  for (const n of npcs) {
    if (n.seatedCarId) continue;
    if (full && n.dead) dead.push(n.index);
    const d = Math.hypot(n.x - peer.x, n.z - peer.z);
    if (d <= radiusM) near.push({ n, d });
  }
  near.sort((a, b) => a.d - b.d);
  return { r: near.slice(0, maxRows).map((p) => packNpc(p.n)), dead };
}

/** The dead list of a full packet, checked. */
export function cleanDeadList(raw, count = NPC_SYNC.maxIndex) {
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const i of raw.slice(0, count)) if (Number.isInteger(i) && i >= 0 && i < count) out.push(i);
  return out;
}

/** A guest's hit on an NPC: { i, n, w, head }. `w` is the weapon id (null for a blast). */
export function cleanNpcDmg(msg, count = NPC_SYNC.maxIndex) {
  if (!msg || typeof msg !== 'object') return null;
  const i = msg.i;
  if (!Number.isInteger(i) || i < 0 || i >= count) return null;
  const n = num(msg.n, 0, NPCDMG_MAX, 0);
  if (!(n > 0)) return null;
  const w = typeof msg.w === 'string' && /^[a-z0-9-]{1,40}$/.test(msg.w) ? msg.w : null;
  return { i, n: r1(n), w, head: msg.head === true };
}

/** An NPC's attack on a guest: { i, n, kind: 'punch' | 'shot', hit }. */
export function cleanNpcAtk(msg, count = NPC_SYNC.maxIndex) {
  if (!msg || typeof msg !== 'object') return null;
  const i = msg.i;
  if (!Number.isInteger(i) || i < 0 || i >= count) return null;
  const kind = msg.kind === 'punch' ? 'punch' : msg.kind === 'shot' ? 'shot' : null;
  if (!kind) return null;
  return { i, n: num(msg.n, 0, NPCATK_MAX, 0), kind, hit: msg.hit === true };
}

/**
 * Who an NPC fights: the friend who hit it last while they are still a fair target
 * (on foot, outdoors, alive, close), else the local player (the host). Returns a foe id or null.
 */
export function npcFoe(foeId, foes, { maxM = 60, from = null } = {}) {
  if (!foeId) return null;
  const f = foes.get ? foes.get(foeId) : null;
  if (!f || f.dead || f.inCar || f.indoors) return null;
  if (from && Math.hypot(f.x - from.x, f.z - from.z) > maxM) return null;
  return foeId;
}

/** Is a guest's copy of this NPC driven by rows now? */
export function rowFresh(net, now, staleS = NPC_SYNC.staleS) {
  return Boolean(net && now - net.at <= staleS);
}
