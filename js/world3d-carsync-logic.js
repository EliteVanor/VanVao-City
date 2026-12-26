// V_56: co-op vehicle sync. Pure: no DOM, no three.js, no PeerJS.
//
// Ownership: a car with a player in the driver's seat belongs to that player; every other car
// belongs to the host. Only the owner moves a car, damages it, blows it up and respawns it.
// Everyone else draws the owner's copy and sends damage to the owner (`cardmg`).
// The host sends each guest the cars near them about 10 times a second (`cars` rows), plus every
// damaged car or wreck in town once a second so a late joiner (or a dropped packet) catches up.

import { SYNC_BOX as BOX } from './world3d-mp-logic.js?v=125';

export const CAR_SYNC = {
  sendS: 0.1, // host → each guest, about 10 Hz
  radiusM: 150, // cars this close to a guest are sent every packet
  fullEvery: 10, // every 10th packet also carries every damaged car and wreck in town
  maxRows: 48, maxFullRows: 96,
  staleS: 1.2, // a car with no row this long runs its own AI again on a guest's screen
  snapM: 15, // further off than this: jump, do not glide
};

export const CAR_STATES = ['ok', 'burning', 'wreck'];
export const CARDMG_RATE = { perS: 12, burst: 20 };
export const CARDMG_MAX = 250;

const num = (v, lo, hi, fb = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fb);
const r2 = (v) => Math.round(v * 100) / 100;
const cleanId = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : null);

/**
 * Who owns `car` on this screen's view of the room: 'me', a peer id, or null when offline
 * (offline, this screen owns everything). `driverId` is the id in seat 0 (mine or a peer's).
 */
export function carOwner(car, { connected = false, isHost = false, myId = null, hostId = null, iDrive = false } = {}) {
  if (!connected) return 'me';
  if (iDrive) return 'me';
  const driver = car?.remoteDriverId || null;
  if (driver) return driver === myId ? 'me' : driver;
  return isHost ? 'me' : (hostId || 'host');
}

/**
 * V_62: may a peer's 'carboom' wreck this car here? Only its owner (the driver, else the host)
 * may; the host is always accepted because it settles a car whose driver has just stepped out.
 * Solo, or with no sender id, it is our own event.
 */
export function carBoomAllowed(from, owner, { connected = false, hostId = null } = {}) {
  if (!connected || !from) return true;
  return from === owner || from === hostId;
}

/** One car as a compact row: [id, x, y, z, yaw, speed, hp, state, fuse, flags]. flags: 1 NPC at the wheel. */
export function packCar(car) {
  const wk = car.wk || {};
  return [
    car.id, r2(car.x), r2(car.y || 0), r2(car.z), r2(car.yaw || 0), r2(car.speed || 0),
    Math.round(wk.hp ?? 0), Math.max(0, CAR_STATES.indexOf(wk.state || 'ok')), r2(wk.fuse || 0),
    car.npcDriver ? 1 : 0,
  ];
}

/** A row from the network, checked. Returns null for anything malformed. */
export function cleanCarRow(row) {
  if (!Array.isArray(row) || row.length < 10) return null;
  const id = cleanId(row[0]);
  if (!id) return null;
  const st = Number.isInteger(row[7]) ? CAR_STATES[row[7]] : null;
  if (!st) return null;
  for (const i of [1, 2, 3, 4, 5, 6, 8]) if (typeof row[i] !== 'number' || !Number.isFinite(row[i])) return null;
  return {
    id,
    x: num(row[1], BOX.minX, BOX.maxX), y: num(row[2], -5, 120), z: num(row[3], BOX.minZ, BOX.maxZ),
    yaw: num(row[4], -100, 100), speed: num(row[5], -100, 100),
    hp: num(row[6], 0, 1000), state: st, fuse: num(row[8], 0, 30),
    npc: row[9] === 1,
  };
}

/** Does a car need to reach a far guest (it differs from new): damaged, burning or wrecked. */
export function carNeedsFullSync(car) {
  const wk = car?.wk;
  return Boolean(wk && (wk.state !== 'ok' || wk.hp < wk.max));
}

/**
 * The rows the host sends one guest. Skips the car that guest drives (they own it). Nearest
 * first, capped at maxRows. `full`: also every damaged car and wreck in town.
 */
export function rowsForPeer(cars, peer, { full = false, radiusM = CAR_SYNC.radiusM, maxRows = CAR_SYNC.maxRows } = {}) {
  if (!peer || !Number.isFinite(peer.x) || !Number.isFinite(peer.z)) return [];
  const pick = [];
  const damaged = [];
  for (const car of cars) {
    if (peer.inCarId === car.id && peer.seatIndex === 0) continue;
    const d = Math.hypot(car.x - peer.x, car.z - peer.z);
    // A full packet lists EVERY damaged car (a guest resets any wreck it lists no more).
    if (full && carNeedsFullSync(car)) damaged.push({ car, d });
    else if (d <= radiusM) pick.push({ car, d });
  }
  pick.sort((a, b) => a.d - b.d);
  const room = Math.max(0, maxRows - damaged.length);
  return [...damaged.slice(0, CAR_SYNC.maxFullRows), ...pick.slice(0, room)].map((p) => packCar(p.car));
}

/**
 * V_56: after a full packet, the cars a guest still shows damaged that the host no longer lists:
 * the host repaired or respawned them while the guest was too far to get their rows.
 */
export function staleDamaged(cars, listedIds, { ownsCar = () => false } = {}) {
  const listed = listedIds instanceof Set ? listedIds : new Set(listedIds);
  return cars.filter((c) => !listed.has(c.id) && !c.remoteDriverId && !ownsCar(c) && carNeedsFullSync(c));
}

/**
 * What a state change from the owner means for this screen:
 * 'ignite' (ok → burning), 'explode' (burning → wreck: blast and charcoal), 'wreck' (ok → wreck:
 * we missed the fire, so it turns to a wreck quietly), 'respawn' (wreck/burning → ok), or null.
 */
export function wreckChange(prev, next) {
  if (prev === next) return null;
  if (next === 'burning') return prev === 'ok' ? 'ignite' : null;
  if (next === 'wreck') return prev === 'burning' ? 'explode' : 'wreck';
  if (next === 'ok') return 'respawn';
  return null;
}

/** A damage request for a car someone else owns. */
export function cleanCarDmg(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const car = cleanId(msg.car);
  const n = num(msg.n, 0, CARDMG_MAX, 0);
  if (!car || !(n > 0)) return null;
  const to = cleanId(msg.to);
  return { car, n: Math.round(n * 10) / 10, to };
}

/** Driver's state: the engine of the car they drive (they own it). */
export function cleanDriverWreck(msg) {
  const st = CAR_STATES.includes(msg?.carSt) ? msg.carSt : null;
  if (!st || typeof msg.carHp !== 'number' || !Number.isFinite(msg.carHp)) return null;
  return { hp: num(msg.carHp, 0, 1000), state: st, fuse: num(msg.carFuse, 0, 30) };
}

/**
 * V_56: traffic lights follow the host's clock. Each screen keeps its own `elapsed`; a guest
 * adds the offset so (elapsed + offset) mod 16 matches the host's cycle.
 */
export const LIGHT_CYCLE_S = 16;
export function lightOffset(hostCycleT, localElapsed) {
  if (!Number.isFinite(hostCycleT) || !Number.isFinite(localElapsed)) return 0;
  const d = (hostCycleT - localElapsed) % LIGHT_CYCLE_S;
  return d < 0 ? d + LIGHT_CYCLE_S : d;
}

/** Light colours for a point in the 16 s cycle (N-S green first, then E-W). */
export function lightsAt(cycleT) {
  const t = ((cycleT % LIGHT_CYCLE_S) + LIGHT_CYCLE_S) % LIGHT_CYCLE_S;
  if (t < 6.2) return { nsLight: 'green', ewLight: 'red' };
  if (t < 8.0) return { nsLight: 'yellow', ewLight: 'red' };
  if (t < 14.2) return { nsLight: 'red', ewLight: 'green' };
  return { nsLight: 'red', ewLight: 'yellow' };
}

/**
 * The host settles who drives when two players claim the same car: the first holder keeps it.
 * Returns true when `claimantId` asks for seat 0 that someone else already holds.
 */
export function seatTaken(seatsState, claimantId) {
  const holder = Array.isArray(seatsState) ? seatsState[0] : null;
  return holder != null && holder !== claimantId;
}
