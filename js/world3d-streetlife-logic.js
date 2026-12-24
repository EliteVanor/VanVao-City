// Phố Mèo street life: pure placement + state machines (no DOM, no Three.js).
// Parked scooter rows, sidewalk plastic-stool cafés, Saigon-style power lines with perched birds,
// plaza pigeon flocks that scatter, ocean sun glints and beach footprints.
import { WORLD } from './world3d-logic.js?v=114';
import { roadSegments } from './world3d-city-logic.js?v=114';

/** Small deterministic PRNG so the city looks the same on every visit (and in tests). */
export function makeRng(seed = 1) {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/** Road spans shared with the road builder (single source of truth): x-roads run along z, z-roads run along x. */
export function roadSpans() {
  return roadSegments(WORLD).map((s) => ({
    axis: s.axis === 'x' ? 'z' : 'x',
    at: s.at,
    from: s.min,
    to: s.max,
  }));
}

const nearIntersection = (axis, along, gap = 14) => {
  const cross = axis === 'z' ? WORLD.roadsZ : WORLD.roadsX;
  return cross.some((c) => Math.abs(along - c) < gap);
};

/** World point and facing for a spot on a sidewalk `offset` metres from the road centre line. */
function sidewalkPoint(span, along, side, offset) {
  if (span.axis === 'z') {
    return { x: span.at + side * offset, z: along, roadYaw: 0, outYaw: side > 0 ? Math.PI / 2 : -Math.PI / 2 };
  }
  return { x: along, z: span.at + side * offset, roadYaw: Math.PI / 2, outYaw: side > 0 ? 0 : Math.PI };
}

/** Street-life density (one source of truth). V_64: tuned for expanded southern roads so scooters stay under 260. */
export const STREETLIFE_RULES = { scooterRowChance: 0.085, scooterRowMin: 2, scooterRowMax: 4, cafeChance: 0.12 };

export const SCOOTER_COLORS = ['#ff5d73', '#4da3ff', '#ffe14d', '#a3e47d', '#ff9ad5', '#fffdf5', '#8f7cff', '#ff9a3c'];

/**
 * Plan every street-life prop. `isClear(x, z, margin)` says whether a sidewalk spot is free
 * (no building, door, landmark or water). Returns plain data for the scene builder.
 */
export function planStreetLife({ isClear = () => true, seed = 2026 } = {}) {
  const rng = makeRng(seed);
  const scooters = [];
  const cafes = [];
  const poles = [];
  const spans = roadSpans();

  spans.forEach((span, si) => {
    // Power poles on one side of every road, ~24 m apart.
    const poleSide = si % 2 === 0 ? 1 : -1;
    let prevPole = null;
    for (let a = span.from + 10; a <= span.to - 10; a += 24) {
      if (nearIntersection(span.axis, a, 11)) { prevPole = null; continue; }
      const p = sidewalkPoint(span, a, poleSide, 10.7);
      if (!isClear(p.x, p.z, 0.35)) { prevPole = null; continue; }
      const pole = { x: p.x, z: p.z, h: 7.4 + rng() * 0.9, linkPrev: Boolean(prevPole) };
      poles.push(pole);
      prevPole = pole;
    }

    for (const side of [-1, 1]) {
      for (let a = span.from + 16; a <= span.to - 16; a += 9 + Math.floor(rng() * 8)) {
        if (nearIntersection(span.axis, a)) continue;
        const roll = rng();
        if (roll < STREETLIFE_RULES.scooterRowChance) {
          // A short row of parked scooters, angled nose-out toward the road.
          const n = STREETLIFE_RULES.scooterRowMin
            + Math.floor(rng() * (STREETLIFE_RULES.scooterRowMax - STREETLIFE_RULES.scooterRowMin + 1));
          for (let k = 0; k < n; k++) {
            const along = a + k * 1.3;
            if (nearIntersection(span.axis, along)) break;
            const p = sidewalkPoint(span, along, side, 11.9);
            if (!isClear(p.x, p.z, 0.5)) continue;
            scooters.push({
              x: p.x, z: p.z,
              yaw: p.outYaw + Math.PI + (rng() - 0.5) * 0.35,
              color: SCOOTER_COLORS[Math.floor(rng() * SCOOTER_COLORS.length)],
            });
          }
          a += n * 1.25;
        } else if (roll < STREETLIFE_RULES.scooterRowChance + STREETLIFE_RULES.cafeChance) {
          // Cà phê vỉa hè: a low table with 2-4 plastic stools.
          const p = sidewalkPoint(span, a, side, 13.6);
          if (!isClear(p.x, p.z, 1.3)) continue;
          cafes.push({ x: p.x, z: p.z, yaw: rng() * Math.PI * 2, stools: 2 + Math.floor(rng() * 3), blue: rng() < 0.4 });
        }
      }
    }
  });

  const wires = [];
  for (let i = 1; i < poles.length; i++) {
    if (!poles[i].linkPrev) continue;
    const a = poles[i - 1];
    const b = poles[i];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 30) continue;
    wires.push({ a: i - 1, b: i });
  }

  // Birds perched on a few wires.
  const birds = [];
  wires.forEach((w, wi) => {
    if (rng() > 0.28) return;
    const n = 2 + Math.floor(rng() * 4);
    const start = 0.2 + rng() * 0.3;
    for (let k = 0; k < n; k++) birds.push({ wire: wi, t: Math.min(0.85, start + k * 0.07), strand: Math.floor(rng() * 3) });
  });

  return { scooters, cafes, poles, wires, birds };
}

/** Height of strand `strand` of a sagging wire at parameter t (0..1) between two pole tops. */
export function wireHeight(ha, hb, t, strand = 0, sag = 0.9) {
  const top = ha + (hb - ha) * t - 0.35 - strand * 0.42;
  return top - sag * 4 * t * (1 - t);
}

// === PIGEON FLOCKS ===

export const PIGEON_PLAZAS = [
  { x: 56, z: 56, count: 12, rMin: 6.8, rMax: 10.5 }, // around the central park fountain
  { x: 28, z: -26, count: 8, rMin: 1.5, rMax: 6.5 }, // VIP pink carpet plaza
  { x: 188, z: 110, count: 7, rMin: 1.0, rMax: 5.0 }, // beach sand
  { x: -56, z: 56, count: 7, rMin: 1.0, rMax: 6.0 },
  { x: 140, z: 420, count: 10, rMin: 2.8, rMax: 6.2 }, // Công Trường Công Xã Paris — Nhà Thờ Đức Bà
];

export const PIGEON_RULES = { scareRadius: 5.5, flyTime: 5.5, settleTime: 1.2, height: 7 };

/** Pigeons for every plaza, keeping only homes where `isClear(x, z)` holds. */
export function planPigeons(isClear = () => true) {
  const out = [];
  PIGEON_PLAZAS.forEach((plaza, pi) => {
    const rng = makeRng(31 + pi * 101);
    for (let i = 0; i < plaza.count * 2 && out.filter((p) => p.plaza === pi).length < plaza.count; i++) {
      const p = createPigeon(plaza, i, rng);
      if (isClear(p.hx, p.hz)) out.push({ ...p, plaza: pi });
    }
  });
  return out;
}

/** Initial state for one pigeon around its plaza. */
export function createPigeon(plaza, i, rng = makeRng(i + 7)) {
  const ang = rng() * Math.PI * 2;
  const rMin = plaza.rMin ?? 1.2;
  const r = rMin + rng() * ((plaza.rMax ?? 4.6) - rMin);
  const hx = plaza.x + Math.cos(ang) * r;
  const hz = plaza.z + Math.sin(ang) * r;
  return { hx, hz, x: hx, y: 0, z: hz, yaw: rng() * Math.PI * 2, phase: 'peck', t: rng() * 3, seed: rng() * 100 };
}

/** V_92: birds and café steam farther than this from the player stand still: too small to see move, and each one cost a matrix and an upload a frame. */
export const LIVELY_M = 90;
export const lively = (x, z, playerX, playerZ) => (x - playerX) ** 2 + (z - playerZ) ** 2 < LIVELY_M * LIVELY_M;

/**
 * Step one pigeon: pecks at home, bursts into the air when the player comes close,
 * circles, then glides back down to its home spot.
 */
export function stepPigeon(p, dt, playerX, playerZ) {
  const s = { ...p, t: p.t + dt };
  const R = PIGEON_RULES;
  const playerD = Math.hypot(playerX - s.hx, playerZ - s.hz);
  if (s.phase === 'peck' || s.phase === 'walk') {
    if (playerD < R.scareRadius) {
      return { ...s, phase: 'fly', t: 0, fleeYaw: Math.atan2(s.hx - playerX, s.hz - playerZ) };
    }
    // Small wander around home.
    const wob = Math.sin(s.t * 0.7 + s.seed) * 0.6;
    s.x = s.hx + wob;
    s.z = s.hz + Math.cos(s.t * 0.5 + s.seed) * 0.4;
    s.y = 0;
    s.yaw = s.t * 0.4 + s.seed;
    return s;
  }
  if (s.phase === 'fly') {
    const k = Math.min(1, s.t / R.flyTime);
    const ang = (s.fleeYaw || 0) + s.t * 1.1;
    const rad = 3 + 5 * Math.sin(Math.PI * k);
    s.x = s.hx + Math.sin(ang) * rad;
    s.z = s.hz + Math.cos(ang) * rad;
    s.y = R.height * Math.sin(Math.PI * Math.min(1, k * 1.15));
    s.yaw = ang + Math.PI / 2;
    if (k >= 1) {
      if (playerD < R.scareRadius) return { ...s, t: R.flyTime * 0.35 }; // keep circling while you stand there
      return { ...s, phase: 'peck', t: 0, x: s.hx, y: 0, z: s.hz };
    }
    return s;
  }
  return s;
}

// === BEACH FOOTPRINTS ===

export const FOOTPRINT_RULES = { pool: 28, stride: 0.95, life: 9 };

export function isBeachSand(x, z) {
  return x >= WORLD.beachStartX && x <= WORLD.oceanStartX - 0.5 && z >= WORLD.minZ && z <= WORLD.maxZ;
}

/**
 * Footprint trail: drops alternating left/right prints every `stride` metres walked on sand.
 * `prints` is a fixed-size ring so memory never grows.
 */
export function createFootprintTrail() {
  return { prints: [], next: 0, lastX: null, lastZ: null, left: true };
}

export function stepFootprints(trail, dt, player) {
  const R = FOOTPRINT_RULES;
  const prints = trail.prints.map((p) => ({ ...p, age: p.age + dt })).filter((p) => p.age < R.life);
  const out = { ...trail, prints };
  const onSand = isBeachSand(player.x, player.z) && (player.y || 0) < 0.2 && !player.swimming;
  if (!onSand) { out.lastX = null; out.lastZ = null; return out; }
  if (out.lastX == null) { out.lastX = player.x; out.lastZ = player.z; return out; }
  const d = Math.hypot(player.x - out.lastX, player.z - out.lastZ);
  if (d < R.stride) return out;
  const yaw = Math.atan2(player.x - out.lastX, player.z - out.lastZ);
  const side = out.left ? -1 : 1;
  const px = player.x + Math.cos(yaw) * 0.22 * side;
  const pz = player.z - Math.sin(yaw) * 0.22 * side;
  out.prints = [...prints, { x: px, z: pz, yaw, age: 0, slot: out.next }];
  if (out.prints.length > R.pool) out.prints = out.prints.slice(-R.pool);
  out.next = (out.next + 1) % R.pool;
  out.left = !out.left;
  out.lastX = player.x;
  out.lastZ = player.z;
  return out;
}

/** Fade curve for a footprint: full for the first 60% of its life, then fades out. */
export function footprintAlpha(age) {
  const life = FOOTPRINT_RULES.life;
  if (age <= life * 0.6) return 1;
  return Math.max(0, 1 - (age - life * 0.6) / (life * 0.4));
}
