// V_77: challenges with three stars. Pure rules: no DOM, no Three.js.
// This is the shared shape for every star in the city: { id, kind, x, z, goals: [1★, 2★, 3★] }.
// V_77 fills it with courses: rings in the sky and buoys on the water. A later kind (speed traps,
// long jumps, drift zones) adds a row to KINDS and its challenges to CHALLENGES.

/** How a result is read. `low`: a smaller number is better (a time). */
export const KINDS = Object.assign(Object.create(null), {
  ring: { emoji: '🛩️', low: true, vehicles: ['heli', 'plane'], gateR: 8, need: 'Lái trực thăng hoặc máy bay' },
  buoy: { emoji: '🚤', low: true, vehicles: ['boat'], gateR: 9, need: 'Lái thuyền' },
});

export const RUN = {
  maxS: 180, // a run that takes longer is dropped
  strayM: 190, // this far from the next gate drops the run
  rearmS: 3, // after a dropped run the start waits this long
  minSpeed: 3, // drifting into the start does nothing
  starCash: [150, 300, 600], // paid once for each new star
  againCash: 40,
};

const course = (id, kind, name, goals, gates) => ({
  id, kind, name, goals, x: gates[0][0], z: gates[0][2], gates: gates.map(([x, y, z]) => ({ x, y, z })),
});

export const CHALLENGES = [
  course('sky-coast', 'ring', 'Lượn Bờ Biển', [52, 34, 27], [
    [200, 20, 40], [212, 28, -20], [228, 36, -80], [268, 42, -122], [318, 34, -96], [340, 24, -30], [330, 14, 34], [340, 22, 100],
    [318, 32, 160], [262, 40, 176], [218, 34, 140], [200, 24, 90], [226, 12, 36], [290, 18, 34]]),
  course('sky-center', 'ring', 'Nóc Phố Trung Tâm', [58, 38, 30], [
    [60, 34, 40], [0, 40, 10], [-60, 46, -30], [-90, 46, -90], [-60, 44, -150], [0, 38, -170], [60, 34, -140], [100, 40, -80],
    [140, 46, -20], [130, 42, 50], [80, 38, 100], [10, 42, 110], [-60, 46, 100], [-110, 40, 50]]),
  course('sky-south', 'ring', 'Sài Gòn Trên Cao', [58, 39, 31], [
    [90, 42, 470], [30, 46, 440], [-40, 38, 420], [-110, 30, 400], [-180, 22, 396], [-250, 28, 380], [-270, 36, 320], [-220, 42, 280],
    [-150, 40, 290], [-80, 34, 320], [-10, 30, 340], [60, 38, 350], [120, 46, 390], [140, 42, 450]]),
  course('sky-airport', 'ring', 'Cất Cánh Meo Air', [56, 38, 30], [
    [-30, 10, -272], [40, 20, -272], [110, 32, -256], [150, 42, -200], [130, 48, -140], [70, 46, -110], [0, 40, -110], [-60, 34, -140],
    [-120, 40, -160], [-190, 46, -150], [-250, 40, -190], [-250, 30, -250], [-190, 20, -276], [-120, 12, -272]]),
  course('sea-port', 'buoy', 'Lách Cảng', [52, 34, 27], [
    [230, 0, 34], [222, 0, 62], [246, 0, 86], [222, 0, 108], [244, 0, 134], [300, 0, 134], [364, 0, 136], [372, 0, 180], [340, 0, 236],
    [290, 0, 240], [250, 0, 232], [220, 0, 262], [244, 0, 300], [300, 0, 306]]),
  course('sea-twins', 'buoy', 'Vòng Đảo Đôi', [52, 35, 28], [
    [276, 0, 34], [234, 0, 40], [234, 0, 90], [250, 0, 132], [310, 0, 134], [368, 0, 116], [370, 0, 60], [370, 0, 0], [366, 0, -58],
    [330, 0, -78], [276, 0, -76], [228, 0, -62], [226, 0, -26]]),
  course('sea-halong', 'buoy', 'Vịnh Rồng', [42, 28, 23], [
    [336, 0, 480], [348, 0, 452], [376, 0, 424], [384, 0, 380], [348, 0, 354], [321, 0, 355], [293, 0, 338], [286, 0, 308], [256, 0, 312],
    [232, 0, 332], [222, 0, 300], [240, 0, 268], [296, 0, 256], [350, 0, 276]]),
  course('sea-swamp', 'buoy', 'Xuyên Đầm Lầy', [58, 38, 30], [
    [-140, 0, 186], [-166, 0, 212], [-200, 0, 192], [-240, 0, 212], [-272, 0, 184], [-296, 0, 226], [-256, 0, 262], [-200, 0, 276],
    [-150, 0, 262], [-190, 0, 236], [-236, 0, 236], [-280, 0, 274], [-240, 0, 296], [-180, 0, 296]]),
];

export const CHALLENGE_BY_ID = new Map(CHALLENGES.map((c) => [c.id, c]));
export const STAR_MAX = CHALLENGES.length * 3;

/** 0 to 3 stars for a result. */
export function starsFor(challenge, result) {
  if (!challenge || !Number.isFinite(result) || result <= 0) return 0;
  const low = KINDS[challenge.kind].low;
  return challenge.goals.filter((g) => (low ? result <= g : result >= g)).length;
}

export const isBetter = (challenge, result, old) => !Number.isFinite(old) || (KINDS[challenge.kind].low ? result < old : result > old);

/** The way a gate faces: along the path through it. */
export function gateYaw(gates, i) {
  const a = gates[Math.max(0, i - 1)];
  const b = gates[Math.min(gates.length - 1, i + 1)];
  return Math.atan2(b.x - a.x, b.z - a.z);
}

/** Did the straight move from `a` to `b` touch the gate? The path counts, so a low frame rate misses nothing. */
export function crossed(a, b, gate, r) {
  const d = [b.x - a.x, (b.y || 0) - (a.y || 0), b.z - a.z];
  const len2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const to = [gate.x - a.x, (gate.y || 0) - (a.y || 0), gate.z - a.z];
  const t = len2 > 0 ? Math.max(0, Math.min(1, (to[0] * d[0] + to[1] * d[1] + to[2] * d[2]) / len2)) : 0;
  return Math.hypot(to[0] - d[0] * t, to[1] - d[1] * t, to[2] - d[2] * t) <= r;
}

export const newRun = (cool = 0) => ({ id: null, t: 0, next: 0, cool, last: null });

/**
 * One frame of a course run. `v` is what the player drives, or null. Returns { st, event } with event
 * 'start', 'gate', 'finish' (then also `id` and `time`), 'drop' or null.
 */
export function stepRun(st, v, dt, list = CHALLENGES) {
  const step = Math.max(0, Math.min(Number(dt) || 0, 0.1));
  const s = { ...st, cool: Math.max(0, st.cool - step) };
  const here = v ? { x: v.x, y: v.y || 0, z: v.z } : null;
  const from = s.last || here;
  s.last = here;
  if (!s.id) {
    if (!here || s.cool > 0 || Math.abs(v.speed || 0) < RUN.minSpeed) return { st: s, event: null };
    const c = list.find((q) => q.gates && KINDS[q.kind].vehicles.includes(v.kind) && crossed(from, here, q.gates[0], KINDS[q.kind].gateR));
    if (!c) return { st: s, event: null };
    return { st: { ...s, id: c.id, t: 0, next: 1 }, event: 'start', id: c.id };
  }
  const c = list.find((q) => q.id === s.id);
  s.t += step;
  const gate = c?.gates[s.next];
  if (!here || !gate || s.t > RUN.maxS || !KINDS[c.kind].vehicles.includes(v.kind) || Math.hypot(gate.x - here.x, gate.z - here.z) > RUN.strayM) {
    return { st: newRun(RUN.rearmS), event: 'drop', id: s.id };
  }
  if (!crossed(from, here, gate, KINDS[c.kind].gateR)) return { st: s, event: null };
  s.next += 1;
  if (s.next < c.gates.length) return { st: s, event: 'gate', id: c.id };
  return { st: newRun(RUN.rearmS), event: 'finish', id: c.id, time: Math.round(s.t * 100) / 100 };
}

/** Settle a result: { best, stars, gained, record, cash }. Each star pays once. */
export function settle(challenge, result, old) {
  const stars = starsFor(challenge, result);
  const had = starsFor(challenge, old);
  const record = isBetter(challenge, result, old);
  let cash = RUN.againCash;
  for (let i = had; i < stars; i++) cash += RUN.starCash[i];
  return { best: record ? result : old, stars, gained: Math.max(0, stars - had), record, cash };
}

/** Saved results: a Map from challenge id to the best result. Unknown ids and junk are dropped. */
export function cleanStars(saved) {
  const out = new Map();
  if (!saved || typeof saved !== 'object') return out;
  for (const c of CHALLENGES) {
    const v = Object.hasOwn(saved, c.id) ? saved[c.id] : null;
    if (typeof v === 'number' && Number.isFinite(v) && v >= 3 && v <= 100000) out.set(c.id, v);
  }
  return out;
}

export function starTotal(best) {
  let n = 0;
  for (const [id, v] of best) n += starsFor(CHALLENGE_BY_ID.get(id), v);
  return n;
}
