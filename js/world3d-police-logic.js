// V_59: car theft stars and the police response by wanted level (pure: no DOM, no three.js).
//
// 1★: the patrol cars chase; police cars and officers shoot at a wanted player's car.
// 3★: police shoot a player on foot too (POLICE_FIRE.stars), and station cars join the chase.
// 4★: every station car plus the police helicopter. 5★: more shooters, and the helicopter fires faster.

export const WANTED_MAX = 5;

export const POLICE_RESPONSE = {
  // station police cars sent out, by stars (index = stars)
  stationCars: [0, 0, 0, 2, 4, 4],
  heliStars: 4,
  // police cars firing at once, by stars
  shooters: [0, 2, 2, 2, 3, 4],
  carFireStars: 1, // a wanted player in a car is shot at from here
  officerCarRange: 26, // an officer on foot shoots at a stolen car this close
};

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

export function stationCarsFor(stars) {
  const s = Math.max(0, Math.min(WANTED_MAX, stars | 0));
  return POLICE_RESPONSE.stationCars[s];
}

export function shootersFor(stars) {
  const s = Math.max(0, Math.min(WANTED_MAX, stars | 0));
  return POLICE_RESPONSE.shooters[s];
}

export function heliWanted(stars) {
  return stars >= POLICE_RESPONSE.heliStars;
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
export function stepHeliChase(heli, target, home, dt) {
  dt = Math.max(0, dt || 0);
  let ang = heli.ang || 0;
  let gx, gy, gz;
  if (target) {
    ang += HELI_CHASE.orbitRate * dt;
    gx = target.x + Math.cos(ang) * HELI_CHASE.orbitR;
    gz = target.z + Math.sin(ang) * HELI_CHASE.orbitR;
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
