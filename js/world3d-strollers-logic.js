// V_113: people who came for the festival. They stroll from spot to spot, step aside for you and for a car, stand around a
// show and hop when it was good, and run from a shot. Each player sees their own: nothing of it is sent. Pure.

export const STROLL = {
  mps: [0.75, 1.15], restS: [1, 5], restOdds: 0.45,
  footM: 0.95, carM: 2.7,      // they are never closer to you than this
  camM: 1.5,                   // nor a head in front of the camera
  bodyM: 0.42, turnPerS: 7,
  watchMps: 2.1, cheerS: 1.8, // a bit of a hurry to get a good place
  scareS: 4, scareMps: 4.6,
  stuckS: 2.5,
};

/** Can you walk straight from `a` to `b`? */
function straight([ax, az], [bx, bz], solids) {
  const [dx, dz] = [bx - ax, bz - az];
  const len2 = dx * dx + dz * dz || 1;
  return solids.every((c) => {
    const t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / len2));
    return Math.hypot(ax + dx * t - c.x, az + dz * t - c.z) >= c.r + STROLL.bodyM * 0.9;
  });
}

/** Which spots see each other: worked out once for a place. Map from a spot to its neighbours. */
export function linkSpots(spots, solids) {
  return new Map(spots.map((a) => [a, spots.filter((b) => a !== b && straight(a, b, solids))]));
}

/** The way to a seat over the spots, shortest first. Straight there when nothing is in between. */
function wayTo(s, seat, { links, solids }) {
  const [from, to] = [[s.x, s.z], [seat.x, seat.z]];
  if (straight(from, to, solids)) return [];
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const open = new Map(); // spot -> { len, prev }
  for (const p of links.keys()) if (straight(from, p, solids)) open.set(p, { len: far(from, p), prev: null });
  const done = new Map();
  while (open.size) {
    const [p, at] = [...open].reduce((a, b) => (b[1].len < a[1].len ? b : a));
    open.delete(p);
    done.set(p, at);
    if (straight(p, to, solids)) { const way = []; for (let q = p; q; q = done.get(q).prev) way.unshift(q); return way; }
    for (const q of links.get(p)) {
      const len = at.len + far(p, q);
      if (!done.has(q) && !(open.get(q)?.len <= len)) open.set(q, { len, prev: p });
    }
  }
  return [];
}

/** `spots`: places to stroll between. Each walker starts at one of its own and knows where to go next. */
export function startStrollers(n, links, rand = Math.random) {
  const spots = [...links.keys()];
  return Array.from({ length: n }, (_, i) => {
    const at = Math.floor((i * spots.length) / n);
    const [x, z] = spots[at];
    const near = links.get(spots[at]);
    return {
      x, z, yaw: rand() * 6.28, goal: near[Math.floor(rand() * near.length)] || spots[at], rest: rand() * 3, pace: STROLL.mps[0] + rand() * (STROLL.mps[1] - STROLL.mps[0]),
      phase: rand() * 6.28, seat: null, way: [], scare: 0, from: null, best: Infinity, stuck: 0, moving: false,
    };
  });
}

/** Out of a circle, to its rim. True: it was inside. */
function pushOut(s, c, r) {
  let dx = s.x - c.x;
  let dz = s.z - c.z;
  let d = Math.hypot(dx, dz);
  if (d >= r) return false;
  if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
  s.x = c.x + (dx / d) * r;
  s.z = c.z + (dz / d) * r;
  return true;
}

/** Seats around a show go to whoever is nearest. */
export function takeSeats(list, seats, place) {
  for (const s of list) s.seat = null;
  for (const seat of seats) {
    let best = null;
    for (const s of list) if (!s.seat && !s.scare && (!best || Math.hypot(s.x - seat.x, s.z - seat.z) < Math.hypot(best.x - seat.x, best.z - seat.z))) best = s;
    if (best) { best.seat = seat; best.way = wayTo(best, seat, place); best.best = Infinity; }
  }
}
export function leaveSeats(list) { for (const s of list) { s.seat = null; s.best = Infinity; } }

/** A shot or a blast at `o`: everyone within `m` runs away from it. */
export function scare(list, o, m) {
  for (const s of list) if (Math.hypot(s.x - o.x, s.z - o.z) < m) { s.scare = STROLL.scareS; s.from = { x: o.x, z: o.z }; s.seat = null; s.rest = 0; }
}

const turnTo = (yaw, to, k) => {
  let d = (to - yaw) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return yaw + d * k;
};

/**
 * One walker, `dt` seconds. `world`: { links (linkSpots), solids: [{x, z, r}], box: [x0, x1, z0, z1] they never leave,
 * you: {x, z, r} or null, cam: the camera when it hangs low, show: {x, z} they look at from a seat }.
 */
export function stepStroller(s, dt, { links, solids, box, you, cam = null, show }, rand = Math.random) {
  let mps = s.pace;
  let [gx, gz] = s.goal;
  if (s.scare > 0) {
    s.scare = Math.max(0, s.scare - dt);
    const d = Math.hypot(s.x - s.from.x, s.z - s.from.z) || 1;
    gx = s.x + ((s.x - s.from.x) / d) * 5;
    gz = s.z + ((s.z - s.from.z) / d) * 5;
    mps = STROLL.scareMps;
  } else if (s.seat) {
    if (s.way.length && Math.hypot(s.way[0][0] - s.x, s.way[0][1] - s.z) < 0.5) s.way.shift();
    [gx, gz] = s.way[0] || [s.seat.x, s.seat.z];
    mps = STROLL.watchMps;
  } else if (s.rest > 0) { s.rest -= dt; mps = 0; }
  const dx = gx - s.x;
  const dz = gz - s.z;
  const far = Math.hypot(dx, dz);
  const there = far < (s.seat ? 0.12 : 0.5) && !(s.seat && s.way.length);
  s.moving = mps > 0 && !there;
  if (s.moving) {
    const step = Math.min(far, mps * dt);
    s.x += (dx / far) * step;
    s.z += (dz / far) * step;
    s.phase += dt * mps * 7;
    s.yaw = turnTo(s.yaw, Math.atan2(dx, dz), Math.min(1, dt * STROLL.turnPerS));
    // no nearer for a while: something is in the way, so go somewhere else
    if (far < s.best - 0.05) { s.best = far; s.stuck = 0; } else s.stuck += dt;
    if (s.stuck > STROLL.stuckS && !s.seat && !s.scare) next(s, links, rand);
  } else if (s.seat && show) s.yaw = turnTo(s.yaw, Math.atan2(show.x - s.x, show.z - s.z), Math.min(1, dt * STROLL.turnPerS));
  else if (there && !s.scare) {
    next(s, links, rand);
    if (rand() < STROLL.restOdds) s.rest = STROLL.restS[0] + rand() * (STROLL.restS[1] - STROLL.restS[0]);
  }
  if (you) pushOut(s, you, you.r);
  if (cam) pushOut(s, cam, STROLL.camM);
  for (let i = 0; i < solids.length; i++) {
    const c = solids[i];
    if (pushOut(s, c, c.r + STROLL.bodyM) && s.moving) { // slide around it, on the side that is nearer to the goal
      const side = (s.x - c.x) * dz - (s.z - c.z) * dx >= 0 ? 1 : -1;
      const d = Math.hypot(s.x - c.x, s.z - c.z) || 1;
      s.x += ((s.z - c.z) / d) * side * mps * dt * 0.7;
      s.z -= ((s.x - c.x) / d) * side * mps * dt * 0.7;
    }
  }
  s.x = Math.min(box[1], Math.max(box[0], s.x));
  s.z = Math.min(box[3], Math.max(box[2], s.z));
}

/** From a spot you go to one you can see from there. Lost (a car, a shot): to the nearest, and on from there. */
function next(s, links, rand) {
  const far = (p) => Math.hypot(p[0] - s.x, p[1] - s.z);
  const near = links.get(s.goal);
  if (far(s.goal) < 1 && near.length) s.goal = near[Math.floor(rand() * near.length)];
  else s.goal = [...links.keys()].filter((p) => p !== s.goal).reduce((a, b) => (far(b) < far(a) ? b : a));
  s.best = Infinity;
  s.stuck = 0;
}

/** How a paper figure moves: { up, lean }. Walking it waddles, at a show it sways, after a good one it hops. */
export function strollPose(s, t, { cheer = false, calm = false } = {}, out = {}) {
  out.up = 0;
  out.lean = 0;
  if (calm) return out;
  if (cheer) out.up = Math.abs(Math.sin(t * 9 + s.phase)) * 0.35;
  else if (s.moving) { out.up = Math.abs(Math.sin(s.phase)) * 0.06; out.lean = Math.sin(s.phase) * 0.07; }
  else if (s.seat) out.lean = Math.sin(t * 4 + s.phase) * 0.05;
  return out;
}
