// V_51: aim in 3D (pure: no DOM, no three.js). Shots follow the camera's centre ray, travel in 3D
// from the gun to what the crosshair is on, and buildings block them (walls and roofs).
// A body is a standing cylinder: feet at t.y, head at t.y + BODY_H, radius t.r (plus the ray width).

export const BODY_H = 1.9;
export const CHEST_Y = 1.2;

export const AIM_RULES = {
  crosshairWidth: 0.3,   // how far from a body the crosshair ray may pass and still count (m)
  lockMaxElev: 1.2,      // soft lock-on skips targets steeper than this below or above (rad)
  roofSlab: 0.6,         // thickness of the roof box over walk-in shops and stations
  carH: 1.7,
};

const EPS = 1e-9;

/** Unit vector for a yaw (atan2(x, z) frame) and a pitch (positive = up). */
export function dirFromYawPitch(yaw, pitch = 0) {
  const c = Math.cos(pitch);
  return { x: Math.sin(yaw) * c, y: Math.sin(pitch), z: Math.cos(yaw) * c };
}

export function norm3(v) {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

/** The direction turned around the vertical axis by `off` radians (shotgun pellets). */
export function yawTurn(dir, off) {
  if (!off) return dir;
  const c = Math.cos(off);
  const s = Math.sin(off);
  // yaw = atan2(x, z): turning by +off maps (x, z) to (x c + z s, z c - x s)
  return { x: dir.x * c + dir.z * s, y: dir.y, z: dir.z * c - dir.x * s };
}

export function bodyHeight(t) {
  return t.h || (t.isCar ? AIM_RULES.carH : BODY_H);
}

/**
 * Where a ray (origin o, unit direction d) first enters target t's body cylinder, as a distance
 * along the ray, or null. `width` widens the body (aim forgiveness).
 */
export function rayBodyHit(o, d, t, width = 0) {
  const R = (t.r || 0) + width;
  const fx = o.x - t.x;
  const fz = o.z - t.z;
  const a = d.x * d.x + d.z * d.z;
  const b = 2 * (fx * d.x + fz * d.z);
  const c = fx * fx + fz * fz - R * R;
  let s0;
  let s1;
  if (a < EPS) {
    if (c > 0) return null;
    s0 = -Infinity;
    s1 = Infinity;
  } else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const q = Math.sqrt(disc);
    s0 = (-b - q) / (2 * a);
    s1 = (-b + q) / (2 * a);
  }
  // Clip to the body's height band [y - 0.15, y + h].
  const lo = (t.y || 0) - 0.15;
  const hi = (t.y || 0) + bodyHeight(t);
  if (Math.abs(d.y) < EPS) {
    if (o.y < lo || o.y > hi) return null;
  } else {
    let y0 = (lo - o.y) / d.y;
    let y1 = (hi - o.y) / d.y;
    if (y0 > y1) [y0, y1] = [y1, y0];
    s0 = Math.max(s0, y0);
    s1 = Math.min(s1, y1);
  }
  if (s1 < Math.max(0, s0)) return null;
  return Math.max(0, s0);
}

/** A homing rocket: `dir` turned toward `target`, at `rate` a second. A bad or negative dt turns nothing. */
export function homeToward(dir, from, target, dt, rate = 3) {
  const want = norm3({ x: target.x - from.x, y: target.y - from.y, z: target.z - from.z });
  const k = dt > 0 ? Math.min(1, rate * dt) : 0;
  return norm3({ x: dir.x + (want.x - dir.x) * k, y: dir.y + (want.y - dir.y) * k, z: dir.z + (want.z - dir.z) * k });
}

/** Targets a 3D ray passes through, nearest first, up to `pierce`, no further than `range`. */
export function rayHits3(o, d, targets, range, { pierce = 1, width = 0.4 } = {}) {
  const hits = [];
  for (const t of targets) {
    if (!t || t.dead) continue;
    const s = rayBodyHit(o, d, t, width);
    if (s == null || s > range) continue;
    hits.push({ t, s });
  }
  hits.sort((a, b) => a.s - b.s);
  return hits.slice(0, pierce);
}

/**
 * V_59: who a shot along `d` really hits: the first body (or car) on the line within `range`, else
 * null. The aim glow and the damage both use it, so they always agree.
 */
export function shotLineTarget(o, d, targets, range, width = 0.45) {
  const [first] = rayHits3(o, d, targets, range, { pierce: 1, width });
  return first ? first.t : null;
}

/**
 * Solid boxes that stop bullets, from building data: the colliders (walls, with door gaps) up to
 * the building's height, plus a roof slab over buildings whose colliders leave the inside open.
 * `collidersOf(b)` returns [{ minX, maxX, minZ, maxZ }] (buildingColliders in the city logic).
 */
export function bulletBoxes(buildings, collidersOf) {
  const out = [];
  for (const b of buildings) {
    if (!(b.h > 0)) continue;
    const cols = collidersOf(b);
    for (const c of cols) out.push({ minX: c.minX, maxX: c.maxX, minY: 0, maxY: b.h, minZ: c.minZ, maxZ: c.maxZ });
    if (cols.length > 1) {
      const xs = cols.flatMap((c) => [c.minX, c.maxX]);
      const zs = cols.flatMap((c) => [c.minZ, c.maxZ]);
      out.push({
        minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs),
        minY: Math.max(0, b.h - AIM_RULES.roofSlab), maxY: b.h,
      });
    }
  }
  return out;
}

/** A grid over the boxes so a segment only tests the boxes near it. */
export function boxGrid(boxes, cell = 32) {
  const cells = new Map();
  boxes.forEach((bx, i) => {
    for (let cx = Math.floor(bx.minX / cell); cx <= Math.floor(bx.maxX / cell); cx++) {
      for (let cz = Math.floor(bx.minZ / cell); cz <= Math.floor(bx.maxZ / cell); cz++) {
        const k = `${cx},${cz}`;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(i);
      }
    }
  });
  return { boxes, cells, cell };
}

/** Fraction (0..1) along segment a→b where it first enters a box, or null. Slab method. */
export function segmentBoxEnter(a, b, bx) {
  let t0 = 0;
  let t1 = 1;
  for (const k of ['x', 'y', 'z']) {
    const K = k.toUpperCase();
    const min = bx[`min${K}`];
    const max = bx[`max${K}`];
    const d = b[k] - a[k];
    if (Math.abs(d) < EPS) {
      if (a[k] <= min || a[k] >= max) return null;
      continue;
    }
    let u0 = (min - a[k]) / d;
    let u1 = (max - a[k]) / d;
    if (u0 > u1) [u0, u1] = [u1, u0];
    t0 = Math.max(t0, u0);
    t1 = Math.min(t1, u1);
    if (t0 >= t1) return null;
  }
  return t0;
}

/** First fraction along a→b that hits a building, or null when the way is clear. */
export function segmentBlockedAt(a, b, grid) {
  if (!grid) return null;
  const { boxes, cells, cell } = grid;
  const minCx = Math.floor(Math.min(a.x, b.x) / cell);
  const maxCx = Math.floor(Math.max(a.x, b.x) / cell);
  const minCz = Math.floor(Math.min(a.z, b.z) / cell);
  const maxCz = Math.floor(Math.max(a.z, b.z) / cell);
  let best = null;
  const seen = new Set();
  for (let cx = minCx; cx <= maxCx; cx++) {
    for (let cz = minCz; cz <= maxCz; cz++) {
      const list = cells.get(`${cx},${cz}`);
      if (!list) continue;
      for (const i of list) {
        if (seen.has(i)) continue;
        seen.add(i);
        const u = segmentBoxEnter(a, b, boxes[i]);
        if (u != null && (best == null || u < best)) best = u;
      }
    }
  }
  return best;
}

export function lineOfSight(a, b, grid) {
  return segmentBlockedAt(a, b, grid) == null;
}

export function chestOf(t) {
  return { x: t.x, y: (t.y || 0) + (t.isCar ? 0.8 : CHEST_Y), z: t.z };
}

/**
 * What the crosshair is on: the first body the camera's centre ray passes through, past the
 * player (`sMin` along the ray), within `range` of the gun (o), with a clear line from the gun.
 * Returns the target or null.
 */
export function crosshairTarget(cam, dir, o, targets, range, opts = {}) {
  return crosshairAim(cam, dir, o, targets, range, opts)?.t || null;
}

/**
 * V_54: crosshairTarget plus where on the body the crosshair is: { t, head } or null. `head` is
 * true when the camera ray's closest pass by the body's axis is in its head band (`isHeadAt`).
 */
export function crosshairAim(cam, dir, o, targets, range, { sMin = 0, grid = null, width = AIM_RULES.crosshairWidth } = {}) {
  const hits = [];
  for (const t of targets) {
    if (!t || t.dead) continue;
    const s = rayBodyHit(cam, dir, t, width);
    if (s == null || s < sMin) continue;
    const c = chestOf(t);
    if (Math.hypot(c.x - o.x, c.y - o.y, c.z - o.z) > range) continue;
    hits.push({ t, s });
  }
  hits.sort((a, b) => a.s - b.s);
  for (const h of hits) {
    // A wall between the camera and the body hides it: the first such body ends the search.
    const camEnter = rayPoint(cam, dir, h.s);
    if (!lineOfSight(cam, camEnter, grid)) return null;
    if (lineOfSight(o, chestOf(h.t), grid)) return { t: h.t, head: isHeadAt(h.t, rayAxisY(cam, dir, h.t)) };
  }
  return null;
}

// === V_54: head to toe, and headshots ===
// The owner aimed at an NPC's head and got no lock ring: the models stand 2.2 to 2.7 m tall (big
// heads, hats), but the hit body stopped at 1.9 m. Targets now carry their measured height `h`.
// The head is the band from `headY` (1.5 m above the feet, the bottom of the head box on NPCs and
// players) to the top, hat included. A crosshair on the head makes the shot a headshot.
export const HEAD_Y = 1.5;
export const HEADSHOT_MUL = 1.5;

/** Height above the feet where target t's head starts. Cars have none. */
export function headBottom(t) {
  if (t?.isCar) return Infinity;
  return t?.headY ?? HEAD_Y;
}

/** True when world height y is in target t's head band (feet at t.y, top at t.y + its height). */
export function isHeadAt(t, y) {
  if (!t || t.isCar || !Number.isFinite(y)) return false;
  const rel = y - (t.y || 0);
  return rel >= headBottom(t) && rel <= bodyHeight(t) + 0.05;
}

/**
 * The height where a ray passes closest to target t's vertical axis (where on the body it aims).
 * Looking straight up or down there is no closest pass, so it falls back to the camera's height.
 */
export function rayAxisY(o, d, t) {
  const a = d.x * d.x + d.z * d.z;
  if (a < EPS) return o.y;
  const s = Math.max(0, ((t.x - o.x) * d.x + (t.z - o.z) * d.z) / a);
  return o.y + d.y * s;
}

/** The point a shot flies to on target t: the middle of the head for a headshot, else the chest. */
export function aimPointOf(t, head = false) {
  if (!head || t?.isCar) return chestOf(t);
  const feet = t.y || 0;
  return { x: t.x, y: feet + (headBottom(t) + bodyHeight(t)) / 2, z: t.z };
}

export function rayPoint(o, d, s) {
  return { x: o.x + d.x * s, y: o.y + d.y * s, z: o.z + d.z * s };
}

/**
 * Where an empty crosshair ray ends: the first building, the ground plane at `groundY`, or the
 * gun's range past the player. Shots with no target fly toward this point.
 */
export function crosshairPoint(cam, dir, range, { sMin = 0, grid = null, groundY = 0 } = {}) {
  let s = sMin + range;
  if (dir.y < -EPS) s = Math.min(s, (cam.y - groundY) / -dir.y);
  const end = rayPoint(cam, dir, s);
  const u = segmentBlockedAt(cam, end, grid);
  if (u != null) s *= u;
  return rayPoint(cam, dir, Math.max(0, s));
}

/** V_51: third-person shoulder offset (k 0..1): right of the view and a little up. Null at 0. */
export const SHOULDER = { side: 0.85, up: 0.45 };
export function shoulderOffset(cameraYaw, k = 1) {
  if (!(k > 0.001)) return null;
  // The camera looks along (-sin yaw, -cos yaw); right of a heading (hx, hz) is (-hz, hx).
  return { x: Math.cos(cameraYaw) * SHOULDER.side * k, y: SHOULDER.up * k, z: -Math.sin(cameraYaw) * SHOULDER.side * k };
}

// === V_52: lock-on only near the crosshair ===
// The owner saw the lock ring on someone far from the crosshair, and the shot still hit them.
// Ranged weapons now lock only onto a body within a small screen radius of the crosshair.
export const ASSIST_PX = { mouse: 20, touch: 40, pad: 40 }; // V_53: owner found 45 / 80 too loose
export const POINT_BLANK_M = 3; // closer than this, whoever is in front still locks (below the crosshair in third person)

/** The angle (rad) a radius of `px` pixels around the screen centre covers, for a vertical FOV in degrees. */
export function assistAngle(px, fovDeg, viewH) {
  if (!(viewH > 0) || !(px > 0)) return 0;
  return Math.atan((px / (viewH / 2)) * Math.tan((fovDeg * Math.PI) / 360));
}

/**
 * Aim assist: the body whose chest is nearest the crosshair, within `maxAngle` of the camera's
 * centre ray, past the player (`sMin`), in range of the gun and in its sight. Or null.
 */
export function crosshairAssist(cam, dir, o, targets, range, { maxAngle = 0, sMin = 0, grid = null } = {}) {
  let best = null;
  let bestA = maxAngle;
  for (const t of targets) {
    if (!t || t.dead) continue;
    const c = chestOf(t);
    const vx = c.x - cam.x;
    const vy = c.y - cam.y;
    const vz = c.z - cam.z;
    const s = vx * dir.x + vy * dir.y + vz * dir.z;
    if (s < sMin) continue;
    const len = Math.hypot(vx, vy, vz) || 1;
    const ang = Math.acos(Math.max(-1, Math.min(1, s / len)));
    if (ang > bestA) continue;
    if (Math.hypot(c.x - o.x, c.y - o.y, c.z - o.z) > range) continue;
    if (!lineOfSight(o, c, grid)) continue;
    best = t;
    bestA = ang;
  }
  return best;
}
