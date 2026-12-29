// V_59: car theft stars and the police response by wanted level (pure: no DOM, no three.js).
//
// 1★: the patrol cars chase; police cars and officers shoot at a wanted player's car.
// 3★: police shoot a player on foot too (POLICE_FIRE.stars), and station cars join the chase.
// 4★: every station car plus the police helicopter. 5★: more shooters, a second helicopter, faster fire.
// V_60: stealing alone stops at 3★; chasing cars follow the roads, spread around the target, ram it
// up close, keep apart from each other, and back out when stuck.

export const WANTED_MAX = 5;
export const THEFT_STAR_CAP = 3; // V_60: car theft alone never goes past this

export const POLICE_RESPONSE = {
  // station police cars sent out, by stars (index = stars)
  stationCars: [0, 0, 0, 2, 4, 4],
  heliStars: 4,
  // police cars firing at once, by stars
  shooters: [0, 2, 2, 2, 3, 4],
  carFireStars: 1, // a wanted player in a car is shot at from here
  officerCarRange: 26, // an officer on foot shoots at a stolen car this close
  doorLockStars: 3, // V_61: from here the police chase you, and no door lets you in
};

/** V_61: a player chased by the police (3 stars and up) cannot hide in a building. */
export function doorLocked(stars) {
  return (stars || 0) >= POLICE_RESPONSE.doorLockStars;
}

export const HELI_CHASE = {
  height: 22, // metres above the ground it hovers at
  orbitR: 16, // circles the target this far out
  orbitRate: 0.35, // radians a second
  speed: 24, // top speed, m/s
  climb: 6, // m/s up or down
  fireRate: [0, 0, 0, 0, 1.0, 1.6], // shots a second, by stars
  range: 45,
};

const LAND = new Set(['car', 'bike']);

/** Stars for taking this vehicle: a police vehicle 2, a land vehicle someone is driving 1, else 0. */
export function theftStars(car) {
  if (!car) return 0;
  if (car.police) return 2;
  if (car.npcDriver && LAND.has(car.kind)) return 1;
  return 0;
}

/** V_60: stars a theft really adds now: never past THEFT_STAR_CAP (other crimes can still go higher). */
export function theftStarsToAdd(stars, add) {
  return Math.max(0, Math.min(add | 0, THEFT_STAR_CAP - (stars | 0)));
}

/** V_60: police helicopters in the air by stars: 1 at 4★, 2 at 5★. */
export function helisFor(stars) {
  return stars >= 5 ? 2 : stars >= POLICE_RESPONSE.heliStars ? 1 : 0;
}

export function stationCarsFor(stars) {
  const s = Math.max(0, Math.min(WANTED_MAX, stars | 0));
  return POLICE_RESPONSE.stationCars[s];
}

export function shootersFor(stars) {
  const s = Math.max(0, Math.min(WANTED_MAX, stars | 0));
  return POLICE_RESPONSE.shooters[s];
}

/** Can a police car fire at the player now? In a car from 1★, on foot from `footStars`. */
export function policeMayFire({ stars = 0, inCar = false, footStars = 3 } = {}) {
  return stars >= (inCar ? POLICE_RESPONSE.carFireStars : footStars);
}

/** Station cars to send: free, drivable, parked ones, nearest to the target first. */
export function pickStationCars(cars, target, want) {
  if (!target || want <= 0) return [];
  const sent = cars.filter((c) => c.dispatched).length;
  const need = want - sent;
  if (need <= 0) return [];
  return cars
    .filter((c) => c.police && c.station && !c.dispatched && c.parked && (!c.wk || c.wk.state === 'ok')
      && !(c.seatsState || []).some((s) => s != null))
    .map((c) => ({ c, d: Math.hypot(c.x - target.x, c.z - target.z) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, need)
    .map((e) => e.c);
}

/**
 * One step of the police helicopter: where it flies this frame.
 * heli { x, y, z, yaw, ang }, target { x, z, ground } (null: go home to `home` { x, y, z }).
 * Returns { x, y, z, yaw, ang, speed, landed }.
 */
export function stepHeliChase(heli, target, home, dt, phase = 0) {
  dt = Math.max(0, dt || 0);
  let ang = heli.ang || 0;
  let gx, gy, gz;
  if (target) {
    ang += HELI_CHASE.orbitRate * dt;
    gx = target.x + Math.cos(ang + phase) * HELI_CHASE.orbitR; // V_60: the 2nd one circles opposite
    gz = target.z + Math.sin(ang + phase) * HELI_CHASE.orbitR;
    gy = (target.ground || 0) + HELI_CHASE.height;
  } else {
    gx = home.x; gz = home.z;
    const flat = Math.hypot(home.x - heli.x, home.z - heli.z);
    gy = flat > 4 ? Math.max(home.y + HELI_CHASE.height * 0.6, heli.y) : home.y;
  }
  const dx = gx - heli.x;
  const dz = gz - heli.z;
  const dist = Math.hypot(dx, dz);
  const step = Math.min(dist, HELI_CHASE.speed * dt);
  const x = dist > 1e-6 ? heli.x + (dx / dist) * step : heli.x;
  const z = dist > 1e-6 ? heli.z + (dz / dist) * step : heli.z;
  const dy = gy - heli.y;
  const y = heli.y + Math.sign(dy) * Math.min(Math.abs(dy), HELI_CHASE.climb * dt);
  // Nose toward the target while chasing, else toward where it flies.
  const face = target ? Math.atan2(target.x - x, target.z - z) : (dist > 0.5 ? Math.atan2(dx, dz) : heli.yaw);
  const landed = !target && dist < 0.5 && Math.abs(y - home.y) < 0.05;
  return { x, y, z, yaw: face, ang, speed: dt > 0 ? step / dt : 0, landed };
}

// ---------- V_60: how a police car chases ----------

export const CHASE = {
  directM: 32, // closer than this with a clear line: leave the road route and go straight
  ramM: 16, // closer than this: drive into the target (ram)
  leadS: 0.5, // aim where the target will be this far ahead
  replanS: 1.0, // plan the road route again this often
  replanMoveM: 15, // ...or when the target moved this far from the route's end
  pointReachM: 7, // a route point counts as reached this close
  separateM: 7, // police cars closer than this push apart
  speed: 15, // chase speed on the road
  ramSpeed: 20, // ramming speed
  stuckS: 1.4, // barely moving this long while trying to drive: stuck
  stuckSpeed: 1.5,
  reverseS: 1.1, // back out for this long
  reverseSpeed: -7,
  maxRammers: 2, // only the nearest chasers ram; the rest close the ring
  ramBackS: 1.6, bodyM: 3.4, // after a ram hit, pull back to the slot this long, then ram again
  bumpMps: 2, // V_132: slower than this, touching a police car is no crash
  slotR: 10, // the ring of slots around the target
  // slot angles from the target's nose, in degrees: behind first, then its sides, then ahead
  slotDeg: [180, 135, -135, 90, -90, 45, -45, 0],
  arriveGain: 1.3, // slot speed = target speed + this x distance to the slot (stops when there)
  sharePenalty: 3, // V_61: a road another chaser of the same target already takes costs this much more
  maxDetour: 1.5, // V_61: ...but never a way in longer than this times the shortest (it would arrive too late)
  airM: 4, // V_61: a target this high above the ground (or flying an aircraft) is out of a car's reach
  holdM: 9, // V_61: ...so the car waits on the road below, this close to that road point
  homeReachM: 6, // V_61: back from a chase, the road route ends this close to the lane entry
};

/**
 * V_61: the roads other chasers of the same target already drive (their route edges), so this
 * car plans a different way in. `others` are cars { chaseId, chaseRoute }.
 */
export function chaseAvoid(car, others) {
  const out = new Set();
  // Only cars ahead in a fixed order (ring slot, then id) count, so two cars never keep swapping roads.
  const before = (o) => (o.chaseSlot ?? 0) < (car.chaseSlot ?? 0)
    || ((o.chaseSlot ?? 0) === (car.chaseSlot ?? 0) && String(o.id) < String(car.id));
  for (const o of others) {
    if (o === car || o.chaseId !== car.chaseId || !before(o)) continue;
    for (const e of o.chaseRoute?.edges || []) out.add(e);
  }
  return out;
}

/** V_61: is the target out of reach of a car (in an aircraft, or high above the ground)? */
export function targetAirborne({ y = 0, ground = 0, aircraft = false } = {}) {
  return aircraft || y - ground > CHASE.airM;
}

/**
 * V_61: the target flies: wait on the road below it. hold { x, z } is the road point under the
 * target, route { points, i } the road way there. Returns { x, z, mode: 'hold' | 'route', speed }.
 */
export function holdAim(car, hold, route) {
  const d = Math.hypot(hold.x - car.x, hold.z - car.z);
  if (d <= CHASE.holdM) return { x: hold.x, z: hold.z, mode: 'hold', speed: 0 };
  const pts = route?.points;
  const p = pts && pts.length > 1 ? pts[Math.min(route.i || 1, pts.length - 1)] : hold;
  return { x: p.x, z: p.z, mode: 'route', speed: Math.min(CHASE.speed, 2 + (d - CHASE.holdM) * CHASE.arriveGain) };
}

/**
 * V_61: after a chase, drive back along the road route to the lane entry. Returns the point to
 * drive at and whether the route is done (then the car swings onto the lane as before).
 */
export function homeAim(car, route) {
  const pts = route?.points || [];
  if (pts.length < 2) return { done: true };
  const i = advanceRoute(route, car);
  const end = pts[pts.length - 1];
  if (Math.hypot(end.x - car.x, end.z - car.z) <= CHASE.homeReachM) return { done: true, i };
  const p = pts[i];
  return { x: p.x, z: p.z, i, done: false };
}

/** Slot `i` near the target, turned by the target's heading. */
export function chaseSlot(i, target) {
  const n = CHASE.slotDeg.length;
  const a = (CHASE.slotDeg[((i % n) + n) % n] * Math.PI) / 180;
  const sx = Math.sin(a) * CHASE.slotR; // right
  const sz = Math.cos(a) * CHASE.slotR; // ahead
  const yaw = target.yaw || 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  // forward = (sin yaw, cos yaw), right = (cos yaw, -sin yaw)
  return { x: target.x + sx * c + sz * s, z: target.z - sx * s + sz * c };
}

/** Where the target will be soon (it keeps its heading and speed). */
export function leadPoint(target, s = CHASE.leadS) {
  const v = target.speed || 0;
  return { x: target.x + Math.sin(target.yaw || 0) * v * s, z: target.z + Math.cos(target.yaw || 0) * v * s };
}

/**
 * What a chasing car drives at this frame.
 * car { x, z }, target { x, z, yaw, speed }, slot index, clear (line of sight), route { points, i } or null,
 * canRam (only the nearest chasers, and not while pulling back after a hit).
 * Returns { x, z, mode: 'ram' | 'slot' | 'route', speed }.
 */
export function chaseAim(car, target, slot, clear, route, { canRam = true } = {}) {
  const dist = Math.hypot(target.x - car.x, target.z - car.z);
  if (clear && canRam && dist <= CHASE.ramM) return { ...leadPoint(target), mode: 'ram', speed: CHASE.ramSpeed };
  if (clear && dist <= CHASE.directM) {
    // V_60: close the ring: drive to its slot, matching the target's speed, and stop there.
    const p = chaseSlot(slot, target);
    const ds = Math.hypot(p.x - car.x, p.z - car.z);
    return { ...p, mode: 'slot', speed: Math.min(CHASE.ramSpeed, Math.abs(target.speed || 0) + ds * CHASE.arriveGain) };
  }
  const pts = route?.points;
  if (pts && pts.length > 1) {
    const p = pts[Math.min(route.i || 1, pts.length - 1)];
    return { x: p.x, z: p.z, mode: 'route', speed: CHASE.speed };
  }
  return { x: target.x, z: target.z, mode: 'route', speed: CHASE.speed };
}

/**
 * V_132: did `me` drive into `other`, or was I hit? Each car's speed toward the other counts. A ram gives no star (V_60), but
 * the police car backs off while it still touches you, and that counted as a crash of yours: 1 star became 5 in seconds.
 */
export function droveInto(me, other, min = CHASE.bumpMps) {
  const dx = other.x - me.x;
  const dz = other.z - me.z;
  const d = Math.hypot(dx, dz) || 1;
  const toward = (c, way) => (way * (c.speed || 0) * (Math.sin(c.yaw) * dx + Math.cos(c.yaw) * dz)) / d;
  const mine = toward(me, 1);
  return mine >= min && mine > toward(other, -1);
}

/** Ram only while one of the nearest few (`rank` by distance), and not while pulling back after a hit. */
export function mayRam(rank, now, ramBackUntil = -Infinity) {
  return rank < CHASE.maxRammers && now >= ramBackUntil;
}

/** Move along the route: skip every point already within reach. Returns the new index. */
export function advanceRoute(route, car) {
  const pts = route?.points || [];
  let i = Math.max(1, route?.i || 1);
  while (i < pts.length - 1 && Math.hypot(pts[i].x - car.x, pts[i].z - car.z) < CHASE.pointReachM) i++;
  return i;
}

/** Should the chase route be planned again? */
export function chaseNeedsReplan(route, target, now) {
  if (!route || !route.points?.length) return true;
  if (now - (route.at ?? -Infinity) >= CHASE.replanS) return true;
  const end = route.points[route.points.length - 1];
  return Math.hypot(end.x - target.x, end.z - target.z) > CHASE.replanMoveM;
}

/**
 * Push an aim point away from other chasing police cars near this one, so they do not stack.
 * Returns the moved aim { x, z } (a ram keeps its aim: the cars meet at the target anyway).
 */
export function spreadAim(aim, car, others) {
  let px = 0;
  let pz = 0;
  for (const o of others) {
    if (o === car) continue;
    const dx = car.x - o.x;
    const dz = car.z - o.z;
    const d = Math.hypot(dx, dz);
    if (d >= CHASE.separateM || d < 1e-6) continue;
    const k = (CHASE.separateM - d) / CHASE.separateM;
    px += (dx / d) * k;
    pz += (dz / d) * k;
  }
  if (!px && !pz) return { x: aim.x, z: aim.z };
  const reach = Math.max(6, Math.hypot(aim.x - car.x, aim.z - car.z));
  return { x: aim.x + px * reach * 0.8, z: aim.z + pz * reach * 0.8 };
}

/** Is another chaser right ahead of this car (so it eases off)? */
export function chaserAhead(car, others, yaw = car.yaw || 0) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  for (const o of others) {
    if (o === car) continue;
    const dx = o.x - car.x;
    const dz = o.z - car.z;
    const ahead = dx * fx + dz * fz;
    if (ahead > 0 && ahead < CHASE.separateM && Math.abs(dx * fz - dz * fx) < 2.4) return true;
  }
  return false;
}

/**
 * Stuck watch: st { t, back }. Trying to drive but hardly moving for stuckS starts a back-out of
 * reverseS. Returns { st, reverse }.
 */
export function stepStuck(st, { speed = 0, want = 0, hitWall = false, dt = 0 } = {}) {
  dt = Math.max(0, dt || 0);
  const s = { t: st?.t || 0, back: st?.back || 0 };
  if (s.back > 0) {
    s.back = Math.max(0, s.back - dt);
    return { st: s, reverse: s.back > 0 };
  }
  const trying = want > CHASE.stuckSpeed * 2;
  s.t = trying && (Math.abs(speed) < CHASE.stuckSpeed || hitWall) ? s.t + dt : 0;
  if (s.t >= CHASE.stuckS) {
    s.t = 0;
    s.back = CHASE.reverseS;
    return { st: s, reverse: true };
  }
  return { st: s, reverse: false };
}

/** V_60: two chasers never sit inside each other: push this car out of any other closer than `bodyM`. */
export function pushApart(car, others, bodyM = CHASE.bodyM) {
  let x = car.x;
  let z = car.z;
  for (const o of others) {
    if (o === car) continue;
    const dx = x - o.x;
    const dz = z - o.z;
    const d = Math.hypot(dx, dz);
    if (d >= bodyM) continue;
    const ux = d > 1e-6 ? dx / d : 1;
    const uz = d > 1e-6 ? dz / d : 0;
    x = o.x + ux * bodyM;
    z = o.z + uz * bodyM;
  }
  return { x, z };
}

/** V_60: the slot lies behind the car and close by: back into it (a three-point turn), don't loop through the target. */
export function slotBehind(car, p, nearM = 14) {
  const dx = p.x - car.x;
  const dz = p.z - car.z;
  const d = Math.hypot(dx, dz);
  if (d < 2 || d > nearM) return false;
  return (dx * Math.sin(car.yaw || 0) + dz * Math.cos(car.yaw || 0)) / d < -0.2;
}

/**
 * V_60: ring slots stay put. A chaser keeps its slot; a newcomer takes the free slot nearest it.
 * `cars` are { x, z, slot } (slot null for a newcomer). Returns the slot for each car, in order.
 */
export function assignSlots(cars, target) {
  const n = CHASE.slotDeg.length;
  const taken = new Set();
  const out = cars.map((c) => {
    const s = Number.isInteger(c.slot) && c.slot >= 0 && c.slot < n && !taken.has(c.slot) ? c.slot : null;
    if (s != null) taken.add(s);
    return s;
  });
  cars.forEach((c, i) => {
    if (out[i] != null) return;
    let best = null;
    let bestD = Infinity;
    for (let k = 0; k < n; k++) {
      if (taken.has(k)) continue;
      const p = chaseSlot(k, target);
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < bestD) { bestD = d; best = k; }
    }
    if (best == null) best = i % n; // more chasers than slots: share
    taken.add(best);
    out[i] = best;
  });
  return out;
}

/**
 * V_61: one symmetric pass that moves every overlapping pair of chasers apart, half each, to `bodyM`.
 * `cars` are { x, z }; returns new { x, z } in the same order. Run a few passes (a crowd of six around
 * the player used to leave one car inside another after the one-car-at-a-time pushApart).
 */
export function separateCars(cars, bodyM = CHASE.bodyM) {
  const out = cars.map((c) => ({ x: c.x, z: c.z }));
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) {
      const a = out[i];
      const b = out[j];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d >= bodyM) continue;
      const ux = d > 1e-6 ? (b.x - a.x) / d : 1; // on one spot: split along x
      const uz = d > 1e-6 ? (b.z - a.z) / d : 0;
      const half = (bodyM - d) / 2;
      a.x -= ux * half; a.z -= uz * half;
      b.x += ux * half; b.z += uz * half;
    }
  }
  return out;
}
