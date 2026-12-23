// V_101: the shooting stall of a Vietnamese fair ("bắn bia hội chợ"). Pure rules: no DOM, no Three.js.
// Stall space: the player stands at (0, 0) and looks along +z at three shelves. x grows to the player's left
// (so a turned THREE.Group shows it as it is, without a mirror).

export const RANGE = {
  id: 'fair-range',
  playS: 40,
  readyS: 1.2,      // time to look before the first target
  coolS: 0.2,       // between two shots
  eyeY: 2.3,        // the camera in first person
  shelves: [{ y: 1.25, z: 7.2 }, { y: 2.2, z: 8.2 }, { y: 3.15, z: 9.2 }],
  halfW: 3.4,       // targets stay within this on a shelf
  everyS: [0.65, 0.4], // a new target this often, at the start and at the end
  gapX: 0.95,       // two targets on one shelf keep this apart
  most: 7,          // targets up at once
  helpR: { mouse: 0.04, touch: 0.16, pad: 0.16 }, // how much wider a target is for each hand (m)
  streak: 5,        // hits in a row for the next step
  best: 3,          // most times the points
};

/** Where it stands: on the empty square west of the first crossroad, 28 m from where the city starts. */
export const STALL = { x: -20, z: 20, yaw: -Math.PI / 2, reach: 2.4, leaveM: 4, seeM: 46, w: 4 };

/** Stall space to the world, and a world ray to stall space. */
export function toWorld(x, z, s = STALL) {
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  return { x: s.x + x * c + z * n, z: s.z - x * n + z * c };
}
export function turnIn(v, s = STALL) {
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  return { x: v.x * c - v.z * n, y: v.y, z: v.x * n + v.z * c };
}
export const toStall = (p, s = STALL) => turnIn({ x: p.x - s.x, y: p.y, z: p.z - s.z }, s);

/** Round things you cannot walk through: the counter, both sides, the back. Nobody strolls between you and the cans. */
export function stallSolids(s = STALL) {
  const out = [];
  const put = (x, z, r) => out.push({ kind: 'stall', ...toWorld(x, z, s), r });
  for (let x = -3; x <= 3; x += 1) put(x, 1.35, 0.6);
  for (let z = 2.4; z <= 9.6; z += 1.2) { put(-s.w, z, 0.65); put(s.w, z, 0.65); }
  for (let x = -3; x <= 3; x += 1.5) put(x, 10.2, 0.8);
  return out;
}

/** What stands on the shelves. `share`: how often. `life`: seconds it stays up. `speed`: m/s sideways. */
export const TARGETS = {
  can: { r: 0.36, points: 10, share: 0.6, life: 3.4, speed: 0 },
  fish: { r: 0.33, points: 20, share: 0.2, life: 4, speed: 1.3 },
  gold: { r: 0.22, points: 40, share: 0.09, life: 1.8, speed: 0 },
  kitten: { r: 0.36, points: -20, share: 0.11, life: 2.6, speed: 0 }, // not a target: it peeks out
};
const KINDS = Object.entries(TARGETS);

/** Points count this many times after `streak` hits in a row. */
export const timesFor = (streak, r = RANGE) => Math.min(r.best, 1 + Math.floor(streak / r.streak));

export const startRange = () => ({ t: 0, points: 0, streak: 0, bestStreak: 0, shots: 0, hits: 0, wait: 0, cool: 0, up: [], n: 0, done: false });

const pick = (roll) => {
  let sum = 0;
  for (const [kind, k] of KINDS) { sum += k.share; if (roll < sum) return kind; }
  return 'can';
};

function spawn(st, rng, r) {
  const kind = pick(rng());
  const row = Math.floor(rng() * r.shelves.length) % r.shelves.length;
  const k = TARGETS[kind];
  const dir = k.speed ? (rng() < 0.5 ? -1 : 1) : 0;
  const x = dir ? -dir * r.halfW : (rng() * 2 - 1) * (r.halfW - 0.3);
  // A slider needs its shelf free of standing ones, and the other way round.
  // The next try comes soon, so a full shelf leaves no hole.
  if (st.up.some((u) => u.row === row && (Boolean(u.dir) !== Boolean(dir) || Math.abs(u.x - x) < r.gapX))) return false;
  // One shelf stays free of sliders: with fish on all of them, only more fish could come.
  if (dir && r.shelves.every((_, i) => i === row || st.up.some((u) => u.row === i && u.dir))) return false;
  st.up.push({ id: st.n++, kind, row, x, dir, age: 0, hitAt: -1 });
  return true;
}

/** One step. Changes `st`. Targets that fall (hit) or go down stay in `up` for a moment, so they can be drawn. */
export function stepRange(st, dt, rng = Math.random, r = RANGE) {
  if (st.done) return st;
  const step = Math.max(0, Math.min(dt || 0, 0.1));
  st.t += step;
  st.cool = Math.max(0, st.cool - step);
  for (let i = st.up.length - 1; i >= 0; i--) {
    const u = st.up[i];
    const k = TARGETS[u.kind];
    u.age += step;
    if (u.hitAt < 0) u.x += u.dir * k.speed * step;
    const gone = u.hitAt >= 0 ? u.age - u.hitAt > 0.35 : u.dir ? Math.abs(u.x) > r.halfW + 0.01 : u.age > k.life;
    if (gone) st.up.splice(i, 1);
  }
  if (st.t >= r.readyS + r.playS) { st.done = true; return st; }
  if (st.t < r.readyS) return st;
  st.wait -= step;
  if (st.wait <= 0 && st.up.length < r.most) {
    const [slow, quick] = r.everyS;
    st.wait = spawn(st, rng, r) ? slow + (quick - slow) * Math.min(1, (st.t - r.readyS) / r.playS) : 0.1;
  }
  return st;
}

/** How far up a target stands, 0 (behind the shelf) to 1. It pops up, sinks at the end, and drops when hit. */
export function standing(u) {
  const { life } = TARGETS[u.kind];
  if (u.hitAt >= 0) return Math.max(0, 1 - (u.age - u.hitAt) / 0.25);
  const up = Math.min(1, u.age / 0.16);
  return u.dir ? up : Math.min(up, Math.max(0, (life - u.age) / 0.2));
}

/** What the line `o` + s·`d` (stall space) meets first, or null. `help` makes it wider, but not for a kitten. */
export function aimAt(st, o, d, help = 0, r = RANGE) {
  if (!(d.z > 0.01)) return null;
  let hit = null;
  let best = Infinity;
  for (const u of st.up) {
    if (u.hitAt >= 0 || standing(u) < 0.5) continue;
    const { y, z } = r.shelves[u.row];
    const s = (z - o.z) / d.z;
    if (s <= 0 || s >= best) continue;
    const R = TARGETS[u.kind].r + (u.kind === 'kitten' ? -0.04 : help);
    const dx = o.x + d.x * s - u.x;
    const dy = o.y + d.y * s - (y + TARGETS[u.kind].r);
    if (dx * dx + dy * dy <= R * R) { hit = u; best = s; }
  }
  return hit;
}

/** One shot. Returns null while the gun is not ready, else { hit, points, times } with `hit` the target or null. */
export function shootRange(st, o, d, help = 0, r = RANGE) {
  if (st.done || st.cool > 0) return null;
  st.cool = r.coolS;
  st.shots++;
  const hit = aimAt(st, o, d, help, r);
  if (!hit) { st.streak = 0; return { hit: null, points: 0, times: 1 }; }
  hit.hitAt = hit.age;
  const base = TARGETS[hit.kind].points;
  if (base < 0) {
    st.streak = 0;
    st.points = Math.max(0, st.points + base);
    return { hit, points: base, times: 1 };
  }
  st.hits++;
  st.streak++;
  st.bestStreak = Math.max(st.bestStreak, st.streak);
  const times = timesFor(st.streak, r);
  st.points += base * times;
  return { hit, points: base * times, times };
}

export const leftS = (st, r = RANGE) => Math.max(0, Math.ceil(r.readyS + r.playS - st.t));
