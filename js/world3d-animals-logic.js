// V_81: the countryside. Ducks that cross the road, buffalo to ride, a monkey with an eye for hats.
// Pure rules: no DOM, no Three.js. Nothing here can hurt anyone, and nothing here can be hurt.
import { clampDt } from './world3d-logic.js?v=102';

const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

// ---------- Ducks ----------
export const DUCKS = {
  perFlock: 6, // a mother and five ducklings
  gap: 0.85, // metres between two in the line
  mps: 1.7,
  restS: 40, // on the grass between two crossings
  roadHalfM: 8.3,
  frightM: 2.6, // a car this close, this fast, sends them flapping
  frightMps: 3,
  frightS: 1.4,
  waitS: 1.5, // stand this long for them ...
  nearM: 20, // ... within this distance
  cash: 60,
};

/** They walk from a to b, rest, and walk back. The road runs along z at `roadX`. */
export const FLOCKS = [
  { id: 'dong-co', a: [-92, 298], b: [-124.5, 298], roadX: -112, at: 0 },
  { id: 'bai-bien', a: [152, -30], b: [185, -30], roadX: 168, at: 26 },
];
const lengthOf = (f) => Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
const walkM = (f) => lengthOf(f) + DUCKS.gap * (DUCKS.perFlock - 1); // until the last one is there

/** Where duck `i` of a flock is at shared time `t` (every screen in a room agrees). */
export function duckAt(f, i, t) {
  const len = lengthOf(f);
  const walkS = walkM(f) / DUCKS.mps;
  const leg = walkS + DUCKS.restS;
  const p = (((t + f.at) % (2 * leg)) + 2 * leg) % (2 * leg);
  const back = p >= leg;
  const q = back ? p - leg : p; // 0..restS on the grass, then the walk
  const s = Math.max(0, Math.min(len, (q - DUCKS.restS) * DUCKS.mps - i * DUCKS.gap));
  const k = back ? 1 - s / len : s / len;
  const ux = (f.b[0] - f.a[0]) / len;
  const uz = (f.b[1] - f.a[1]) / len;
  // On the grass each one potters about on its own spot; the line forms again just before they leave.
  const loose = q < DUCKS.restS ? smooth(q / 3) * smooth((DUCKS.restS - q) / 3) : 0;
  const a = i * 2.4 + Math.sin(t * 0.21 + i) * 0.5;
  const r = (0.5 + (i % 3) * 0.55) * loose;
  const walking = q >= DUCKS.restS && s > 0 && s < len;
  const dir = back ? -1 : 1;
  return {
    x: f.a[0] + (f.b[0] - f.a[0]) * k + Math.sin(a) * r,
    z: f.a[1] + (f.b[1] - f.a[1]) * k + Math.cos(a) * r,
    yaw: loose > 0.05 ? a + Math.sin(t * 0.8 + i * 2) : Math.atan2(ux * dir, uz * dir),
    walking,
  };
}
export const onDuckRoad = (f, x) => Math.abs(x - f.roadX) < DUCKS.roadHalfM;

/** A driver who waits for the ducks. `st`: { t, scared }. Returns { st, thanks }. */
export function stepYield(st, { crossing, waiting, scared }, rawDt) {
  const dt = clampDt(rawDt);
  if (!crossing) return { st: { t: 0, scared: false }, thanks: st.t >= DUCKS.waitS && !st.scared };
  return { st: { t: st.t + (waiting ? dt : 0), scared: st.scared || scared }, thanks: false };
}

// ---------- Buffalo ----------
export const BUFFALO = {
  field: { minX: -56, maxX: -24, minZ: 284, maxZ: 314 },
  homes: [[-46, 292], [-34, 306]],
  mps: 0.9,
  rideM: 2.8,
  speedMul: 1.2, // with a rider: a bit quicker than on foot
  farM: 70, // left alone this far from the field, and out of sight, it walks home by itself
};
const inField = (x, z) => x >= BUFFALO.field.minX && x <= BUFFALO.field.maxX && z >= BUFFALO.field.minZ && z <= BUFFALO.field.maxZ;

/** Grazing: walk to a spot in the field, eat, walk on. `b`: { x, z, yaw, tx, tz, wait }. */
export function stepBuffalo(b, rawDt, rand = Math.random) {
  const dt = clampDt(rawDt);
  if (b.wait > 0) return { ...b, wait: b.wait - dt, moving: false };
  const dx = b.tx - b.x;
  const dz = b.tz - b.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.4) {
    const f = BUFFALO.field;
    return { ...b, wait: 5 + rand() * 9, tx: f.minX + rand() * (f.maxX - f.minX), tz: f.minZ + rand() * (f.maxZ - f.minZ), moving: false };
  }
  const turn = Math.atan2(Math.sin(Math.atan2(dx, dz) - b.yaw), Math.cos(Math.atan2(dx, dz) - b.yaw));
  const yaw = b.yaw + Math.max(-1.2 * dt, Math.min(1.2 * dt, turn));
  const go = Math.min(d, BUFFALO.mps * dt) * (Math.abs(turn) < 0.6 ? 1 : 0.15);
  return { ...b, yaw, x: b.x + Math.sin(yaw) * go, z: b.z + Math.cos(yaw) * go, moving: true };
}
export const buffaloLost = (b) => !inField(b.x, b.z) && Math.hypot(b.x - BUFFALO.homes[0][0], b.z - BUFFALO.homes[0][1]) > BUFFALO.farM;

// ---------- Monkey ----------
export const MONKEY = {
  home: [-28, 288],
  loop: [[-28, 312], [-52, 300], [-86, 312], [-88, 286], [-58, 288], [-40, 312], [-22, 296]],
  hats: new Set(['crown', 'cowboy', 'shark', 'cat_ears', 'halo', 'shades', 'santa_hat']),
  grabM: 4.5,
  catchM: 2.1,
  graceS: 0.9,
  burstMps: 22, // the first moments, faster than anyone
  burstS: 1.2,
  mps: 13, // then a sprint (16.5) catches it, and it tires
  tireMps: 0.16, // slower by this every second
  boredS: 32,
  coolS: 60,
  cash: 80,
};
export const newMonkey = () => ({ mode: 'home', x: MONKEY.home[0], z: MONKEY.home[1], yaw: 0, t: 0, i: 0, cool: 0 });

/**
 * One step. `ctx`: { x, z (the player), foot, hat, calm }. Events: 'steal', 'caught', 'bored', 'beg'.
 */
export function stepMonkey(m, ctx, rawDt) {
  const dt = clampDt(rawDt);
  const d = Math.hypot(ctx.x - m.x, ctx.z - m.z);
  const walk = (to, mps, st) => {
    const dx = to[0] - m.x;
    const dz = to[1] - m.z;
    const far = Math.hypot(dx, dz);
    const go = Math.min(far, mps * dt);
    return { ...st, x: m.x + (dx / (far || 1)) * go, z: m.z + (dz / (far || 1)) * go, yaw: far > 0.01 ? Math.atan2(dx, dz) : m.yaw, there: far - go < 0.3 };
  };
  if (m.mode === 'run') {
    const t = m.t + dt;
    const end = ctx.foot && d < MONKEY.catchM && t > MONKEY.graceS ? 'caught' : t > MONKEY.boredS ? 'bored' : null;
    if (end) return { m: { ...m, mode: 'back', t: 0, cool: MONKEY.coolS }, event: end };
    const st = walk(MONKEY.loop[m.i], t < MONKEY.burstS ? MONKEY.burstMps : Math.max(6, MONKEY.mps - MONKEY.tireMps * t), { ...m, t });
    return { m: st.there ? { ...st, i: (m.i + 1) % MONKEY.loop.length } : st, event: null };
  }
  const cool = Math.max(0, m.cool - dt);
  if (m.mode === 'back') {
    const st = walk(MONKEY.home, 5, { ...m, cool });
    return { m: st.there ? { ...st, mode: 'home' } : st, event: null };
  }
  const look = { ...m, cool, yaw: d < 14 ? Math.atan2(ctx.x - m.x, ctx.z - m.z) : m.yaw };
  if (!ctx.foot || ctx.calm || cool > 0 || d > MONKEY.grabM) return { m: look, event: null };
  if (!ctx.hat) return { m: { ...look, cool: MONKEY.coolS }, event: 'beg' };
  // Off it goes, first to the corner furthest from the player.
  let i = 0;
  MONKEY.loop.forEach((p, k) => { if (Math.hypot(p[0] - ctx.x, p[1] - ctx.z) > Math.hypot(MONKEY.loop[i][0] - ctx.x, MONKEY.loop[i][1] - ctx.z)) i = k; });
  return { m: { ...look, mode: 'run', t: 0, i }, event: 'steal' };
}
