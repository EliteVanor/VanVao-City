// V_26: vehicle damage, smashable street props, police cars that shoot, and the co-op combat
// effects packet. Pure: no DOM, no three.js. The runtime lives in world3d-combat.js.

import { policeMayFire } from './world3d-police-logic.js?v=102';
import { SYNC_BOX as BOX } from './world3d-mp-logic.js?v=102';
// ---------- Vehicles ----------

export const WRECK_RULES = {
  hpByKind: { car: 100, bus: 170, bike: 45, heli: 120, plane: 140, boat: 110 },
  hpMul: { police: 1.25, firetruck: 1.6, ambulance: 1.3 },
  dentAt: 0.75, // below 75% the body shows dents
  whiteSmokeAt: 0.5,
  blackSmokeAt: 0.25,
  fuseS: 4, // fire burns this long after the engine reaches 0, then it explodes
  blastR: 6,
  blastDmg: 85, // to a person standing at the centre; falls off with distance
  blastCarDmg: 70, // to other vehicles at the centre
  driverDmg: 45, // whoever is still inside when it explodes
  respawnS: 30, // the wreck goes home after this long...
  respawnClearM: 35, // ...once nobody is this close to it or to its home
  barS: 3, // the vehicle bar shows this long after a hit
  crashMinSpeed: 7, // m/s of speed lost in one hit before it hurts
  crashDmgPerMs: 2.4,
};

/** Engine HP for a vehicle spec (kind plus police / fire truck / ambulance toughness). */
export function vehicleMaxHp(spec = {}) {
  let hp = WRECK_RULES.hpByKind[spec.kind] || WRECK_RULES.hpByKind.car;
  for (const [flag, mul] of Object.entries(WRECK_RULES.hpMul)) if (spec[flag]) hp *= mul;
  return Math.round(hp);
}

export function newWreck(spec = {}) {
  const max = vehicleMaxHp(spec);
  return { hp: max, max, fuse: 0, wreckT: 0, state: 'ok', barT: 0 };
}

/**
 * Damage the engine. Returns { w, lit }: `lit` is true on the hit that takes it to 0
 * (the fire starts and the fuse runs). A burning car or a wreck takes no more damage.
 */
export function damageVehicle(w, dmg) {
  if (!w || w.state !== 'ok') return { w, lit: false };
  const amount = Math.max(0, Number(dmg) || 0);
  if (amount <= 0) return { w, lit: false };
  const hp = Math.max(0, w.hp - amount);
  if (hp > 0) return { w: { ...w, hp, barT: WRECK_RULES.barS }, lit: false };
  return { w: { ...w, hp: 0, state: 'burning', fuse: WRECK_RULES.fuseS, barT: WRECK_RULES.barS }, lit: true };
}

/** What the vehicle looks like: ok, dented, smoke (white), black (black smoke), fire, wreck. */
export function vehicleStage(w) {
  if (!w) return 'ok';
  if (w.state === 'wreck') return 'wreck';
  if (w.state === 'burning') return 'fire';
  const k = w.hp / w.max;
  if (k < WRECK_RULES.blackSmokeAt) return 'black';
  if (k < WRECK_RULES.whiteSmokeAt) return 'smoke';
  if (k < WRECK_RULES.dentAt) return 'dented';
  return 'ok';
}

/** 0 (like new) to 1 (wrecked): how dented the body looks. */
export function dentAmount(w) {
  if (!w) return 0;
  if (w.state !== 'ok') return 1;
  const k = w.hp / w.max;
  return k >= WRECK_RULES.dentAt ? 0 : Math.min(1, (WRECK_RULES.dentAt - k) / WRECK_RULES.dentAt);
}

/**
 * Advance the fuse and the wreck timer. `nobodyNear` says nobody is within
 * WRECK_RULES.respawnClearM of the wreck or its home. Returns { w, exploded, respawn }.
 */
export function stepWreck(w, dt, { nobodyNear = false } = {}) {
  dt = Math.max(0, Number(dt) || 0);
  if (!w) return { w, exploded: false, respawn: false };
  const barT = Math.max(0, (w.barT || 0) - dt);
  if (w.state === 'burning') {
    const fuse = w.fuse - dt;
    if (fuse > 0) return { w: { ...w, fuse, barT }, exploded: false, respawn: false };
    return { w: { ...w, fuse: 0, state: 'wreck', wreckT: 0, barT: 0 }, exploded: true, respawn: false };
  }
  if (w.state === 'wreck') {
    const wreckT = w.wreckT + dt;
    if (wreckT >= WRECK_RULES.respawnS && nobodyNear) return { w: { ...w, hp: w.max, state: 'ok', fuse: 0, wreckT: 0, barT: 0 }, exploded: false, respawn: true };
    return { w: { ...w, wreckT, barT }, exploded: false, respawn: false };
  }
  if (barT === w.barT) return { w, exploded: false, respawn: false };
  return { w: { ...w, barT }, exploded: false, respawn: false };
}

/** Engine damage from one crash: speed lost in the hit, above a small free amount. */
export function crashDamage(speedBefore, speedAfter) {
  const lost = Math.abs(Number(speedBefore) || 0) - Math.abs(Number(speedAfter) || 0);
  const over = lost - WRECK_RULES.crashMinSpeed;
  return over > 0 ? Math.round(over * WRECK_RULES.crashDmgPerMs) : 0;
}

/** Explosion damage at distance d: full at the centre, 30% at the edge, 0 outside. */
export function blastFalloff(d, r = WRECK_RULES.blastR) {
  if (!(d >= 0) || d > r) return 0;
  return 1 - 0.7 * (d / r);
}

/** Who gets hurt by a blast at `c`: items are { x, z }. Returns [{ t, falloff }]. */
export function blastHits(c, items, r = WRECK_RULES.blastR) {
  const out = [];
  for (const t of items) {
    if (!t) continue;
    const f = blastFalloff(Math.hypot(t.x - c.x, t.z - c.z), r);
    if (f > 0) out.push({ t, falloff: f });
  }
  return out;
}

/** Can someone drive this vehicle? Wrecks and burning cars cannot be driven. */
export function vehicleDrivable(w) {
  return !w || w.state === 'ok';
}

// ---------- Smashable props ----------

/**
 * Small street things a car knocks flying. Big things (buildings, walls, power-line poles,
 * lamps, palms) are not here and stay solid.
 */
export const SMASHABLE = {
  kiosk: { mass: 3.0 }, // vendor carts and food kiosks
  cafe: { mass: 1.0 }, // café sets: table, chairs, stools
  stools: { mass: 0.8 }, // street café: low table and plastic stools
  bench: { mass: 1.6 },
  hydrant: { mass: 2.0 },
  scooter: { mass: 1.3 },
  signal: { mass: 2.4 }, // traffic lights
  sign: { mass: 1.2 },
  bin: { mass: 0.9 },
};

export const PROP_RULES = {
  minSpeed: 3, // a car slower than this just bumps (the prop stays solid)
  slowMul: 0.82, // the car keeps this much speed after knocking a prop away
  heavySlowMul: 0.65, // ...or this much for a kiosk / traffic light
  resetS: 60,
  resetClearM: 25,
  gravity: 20,
  settleS: 2.2, // after this long on the ground it stops tumbling
};

export function isSmashable(kind) {
  return Object.prototype.hasOwnProperty.call(SMASHABLE, kind);
}

/** A fresh prop at its home spot. */
export function newProp(kind, x, z, yaw = 0) {
  return { kind, homeX: x, homeZ: z, homeYaw: yaw, x, y: 0, z, yaw, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, spin: 0, tumble: 0, down: false, t: 0, airborne: false };
}

/**
 * A car at (carX, carZ) moving along `carYaw` at `speed` hits the prop.
 * Returns { p, slowMul } or null when the car is too slow to knock it.
 */
export function knockProp(p, { carX, carZ, carYaw = 0, speed = 0, seed = 0 } = {}) {
  const spec = SMASHABLE[p?.kind];
  if (!spec || p.down) return null;
  const v = Math.abs(speed);
  if (v < PROP_RULES.minSpeed) return null;
  // Push along the car's heading, plus a little away from the car's centre.
  const fx = Math.sin(carYaw) * Math.sign(speed || 1);
  const fz = Math.cos(carYaw) * Math.sign(speed || 1);
  let ax = p.x - carX;
  let az = p.z - carZ;
  const al = Math.hypot(ax, az) || 1;
  ax /= al; az /= al;
  const k = Math.min(1.6, 9 / (spec.mass * 6)) * v;
  const jitter = ((seed * 9301 + 49297) % 233280) / 233280 - 0.5;
  const out = {
    ...p,
    vx: (fx * 0.8 + ax * 0.45) * k,
    vz: (fz * 0.8 + az * 0.45) * k,
    vy: Math.min(9, 2.5 + v * 0.35 / spec.mass),
    spin: (jitter * 10) / spec.mass,
    tumble: (4 + v * 0.3) / spec.mass,
    down: true,
    airborne: true,
    t: 0,
  };
  const heavy = spec.mass >= 2.4;
  return { p: out, slowMul: heavy ? PROP_RULES.heavySlowMul : PROP_RULES.slowMul };
}

/**
 * Fly, land, slide to a stop, then go home after PROP_RULES.resetS once nobody is within
 * PROP_RULES.resetClearM of it or its home (`nobodyNear`). Returns { p, reset }.
 */
export function stepProp(p, dt, { nobodyNear = false, groundY = 0 } = {}) {
  dt = Math.max(0, Math.min(0.1, Number(dt) || 0));
  if (!p?.down) return { p, reset: false };
  const t = p.t + dt;
  if (t >= PROP_RULES.resetS && nobodyNear) {
    return { p: { ...newProp(p.kind, p.homeX, p.homeZ, p.homeYaw) }, reset: true };
  }
  let { x, y, z, vx, vy, vz, rx, rz, yaw, airborne, tumble, spin } = p;
  if (airborne || t < PROP_RULES.settleS) {
    vy -= PROP_RULES.gravity * dt;
    x += vx * dt; y += vy * dt; z += vz * dt;
    rx += tumble * dt;
    yaw += spin * dt;
    if (y <= groundY) {
      y = groundY;
      if (vy < -3) { vy = -vy * 0.3; tumble *= 0.5; } else { vy = 0; airborne = false; }
      const fr = Math.max(0, 1 - dt * 3.5);
      vx *= fr; vz *= fr; spin *= fr; tumble *= fr;
    }
    // Land on a side, not balanced on an edge.
    if (!airborne) rx += (Math.round(rx / (Math.PI / 2)) * (Math.PI / 2) - rx) * Math.min(1, dt * 6);
    rz = 0;
  }
  return { p: { ...p, t, x, y, z, vx, vy, vz, rx, rz, yaw, airborne, tumble, spin }, reset: false };
}

// ---------- Police cars shoot (3 stars) ----------

export const POLICE_FIRE = {
  stars: 3,
  range: 30,
  rate: 1.3, // shots per second per police car
  dmgFoot: 7,
  dmgCar: 6,
  maxShooters: 2, // at most this many police cars fire at once
};

/** Can this police car fire now? V_59: at a wanted player's car from 1 star, on foot from `POLICE_FIRE.stars`. */
export function policeCarCanFire({ stars = 0, dist = Infinity, cd = 0, inRoom = false, dead = false, inCar = false } = {}) {
  return !inRoom && !dead && policeMayFire({ stars, inCar, footStars: POLICE_FIRE.stars }) && dist <= POLICE_FIRE.range && cd <= 0;
}

/** Hit chance falls off with distance and the target's speed. */
export function policeHitChance(dist, targetSpeed = 0) {
  const base = 0.85 - dist / 45;
  const moving = Math.min(0.35, Math.abs(targetSpeed) / 60);
  return Math.max(0.15, Math.min(0.85, base - moving));
}

// ---------- Co-op: combat effects friends see ----------

/** Kinds of combat effect a peer may send. Each screen keeps its own NPCs: these are visuals only. */
export const FX_KINDS = ['shot', 'hit', 'boom', 'die', 'carboom', 'pvp']; // V_51: pvp = a hit on a friend
export const FX_RATE = { perS: 14, burst: 20 };

const clamp = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

/** Sanitize a combat effect packet from a peer. Returns null for anything that is not one. */
export function cleanFx(msg) {
  if (!msg || typeof msg !== 'object' || !FX_KINDS.includes(msg.k)) return null;
  const out = {
    t: 'fx',
    k: msg.k,
    x: clamp(msg.x, BOX.minX, BOX.maxX, 0),
    y: clamp(msg.y, -5, 120, 0),
    z: clamp(msg.z, BOX.minZ, BOX.maxZ, 0),
  };
  if (msg.k === 'shot') {
    out.x2 = clamp(msg.x2, BOX.minX, BOX.maxX, out.x);
    out.y2 = clamp(msg.y2, -5, 120, out.y);
    out.z2 = clamp(msg.z2, BOX.minZ, BOX.maxZ, out.z);
    // The tracer is at most 130 m long (the longest sniper range is 120 m).
    const len = Math.hypot(out.x2 - out.x, out.z2 - out.z);
    if (len > 130) {
      const s = 130 / len;
      out.x2 = out.x + (out.x2 - out.x) * s;
      out.z2 = out.z + (out.z2 - out.z) * s;
    }
  }
  if (msg.k === 'boom' || msg.k === 'carboom') out.r = clamp(msg.r, 1, 12, 4);
  if (msg.k === 'hit') out.n = Math.round(clamp(msg.n, 1, 999, 1));
  if (msg.k === 'carboom' && typeof msg.car === 'string') out.car = msg.car.slice(0, 32);
  if (msg.k === 'pvp') {
    if (typeof msg.to !== 'string' || !msg.to || typeof msg.w !== 'string') return null;
    out.to = msg.to.slice(0, 64);
    out.w = msg.w.slice(0, 32);
    out.n = Math.round(clamp(msg.n, 1, 999, 1));
  }
  if (msg.k === 'die' && typeof msg.by === 'string' && msg.by) out.by = msg.by.slice(0, 64);
  return out;
}

/** Token bucket so a peer cannot flood effects. Returns { bucket, ok }. */
export function fxAllow(bucket, nowS) {
  const b = bucket || { tokens: FX_RATE.burst, at: nowS };
  const tokens = Math.min(FX_RATE.burst, b.tokens + Math.max(0, nowS - b.at) * FX_RATE.perS);
  if (tokens < 1) return { bucket: { tokens, at: nowS }, ok: false };
  return { bucket: { tokens: tokens - 1, at: nowS }, ok: true };
}
