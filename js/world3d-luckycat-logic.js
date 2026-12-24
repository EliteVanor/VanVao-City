// Mèo Thần Tài: 16 hidden golden lucky cats (like GTA's hidden packages), one or two per district,
// plus a few on rooftops, ramps and piers. Pure and deterministic: no DOM, no Three.js.
import { DISTRICTS, getGroundHeight } from './world3d-logic.js?v=112';
import { makeRng } from './world3d-streetlife-logic.js?v=112';

export const LUCKY_CAT_RULES = {
  total: 16,
  pickupRadius: 1.9,
  pickupHeight: 2.6,
  radarRadius: 45,
  rewardCash: 150,
  completeBonus: 3000,
  minGap: 38,
  storageKey: 'w3d-lucky-cats',
};

/** Hand-placed cats in spots worth climbing or driving to (y = surface height). */
export const LUCKY_CAT_SPECIALS = [
  { id: 'cat-hotel-roof', x: 40, z: -44, hint: 'Sân thượng Khách Sạn Meo' },
  { id: 'cat-ramp-pink', x: -189, z: -178, hint: 'Đỉnh Cầu Nhảy Hồng' },
  { id: 'cat-pier-end', x: 249, z: 0, hint: 'Cuối cầu gỗ Biển Vàng' },
  { id: 'cat-swamp-deck', x: -268, z: 166, hint: 'Sàn gỗ Nhà Gỗ Rêu Xanh' },
];

/**
 * Plan every lucky cat. `isClear(x, z)` says whether a ground spot is open (no building, road or water).
 * Returns [{ id, x, y, z, district, hint }], always the same for the same inputs.
 */
export function planLuckyCats({ isClear = () => true, seed = 811 } = {}) {
  const rng = makeRng(seed);
  const cats = LUCKY_CAT_SPECIALS.map((c) => ({
    ...c, y: getGroundHeight(c.x, 40, c.z), district: districtIdAt(c.x, c.z),
  }));
  const farEnough = (x, z) => cats.every((c) => Math.hypot(c.x - x, c.z - z) >= LUCKY_CAT_RULES.minGap);
  // One cat per district first, then fill the rest anywhere in the districts, round-robin.
  let round = 0;
  while (cats.length < LUCKY_CAT_RULES.total && round < 4) {
    for (const d of DISTRICTS) {
      if (cats.length >= LUCKY_CAT_RULES.total) break;
      for (let attempt = 0; attempt < 60; attempt++) {
        const x = d.minX + 6 + rng() * (d.maxX - d.minX - 12);
        const z = d.minZ + 6 + rng() * (d.maxZ - d.minZ - 12);
        if (!farEnough(x, z) || !isClear(x, z)) continue;
        cats.push({
          id: `cat-${d.id}-${round}`, x: round2(x), y: 0, z: round2(z), district: d.id, hint: d.name,
        });
        break;
      }
    }
    round++;
  }
  return cats;
}

function round2(v) { return Math.round(v * 100) / 100; }

function districtIdAt(x, z) {
  const d = DISTRICTS.find((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ);
  return d ? d.id : null;
}

/** Returns the id of an uncollected cat the player is touching, or null. */
export function findLuckyCatPickup(cats, found, px, py, pz) {
  for (const c of cats) {
    if (found.has(c.id)) continue;
    if (Math.abs((py || 0) - c.y) > LUCKY_CAT_RULES.pickupHeight) continue;
    if (Math.hypot(px - c.x, pz - c.z) <= LUCKY_CAT_RULES.pickupRadius) return c.id;
  }
  return null;
}

/** Nearest uncollected cat inside radar range: { id, dist } or null. Drives the "leng keng" hint. */
export function nearestLuckyCat(cats, found, px, pz, radius = LUCKY_CAT_RULES.radarRadius) {
  let best = null;
  for (const c of cats) {
    if (found.has(c.id)) continue;
    const d = Math.hypot(px - c.x, pz - c.z);
    if (d <= radius && (!best || d < best.dist)) best = { id: c.id, dist: d };
  }
  return best;
}

/** Seconds between radar chimes: faster as you get closer (1.6 s far away, 0.25 s on top of it). */
export function radarChimeInterval(dist, radius = LUCKY_CAT_RULES.radarRadius) {
  const t = Math.max(0, Math.min(1, dist / radius));
  return 0.25 + t * 1.35;
}

/** Reward for picking a cat up: cash, and the completion bonus on the last one. */
export function luckyCatReward(foundCount, total = LUCKY_CAT_RULES.total) {
  const complete = foundCount >= total;
  return { cash: LUCKY_CAT_RULES.rewardCash + (complete ? LUCKY_CAT_RULES.completeBonus : 0), complete };
}

/** Keep only known ids from saved progress (old saves, typos and duplicates drop out). */
export function sanitizeFoundCats(saved, cats) {
  const ids = new Set(cats.map((c) => c.id));
  return new Set((Array.isArray(saved) ? saved : []).filter((id) => typeof id === 'string' && ids.has(id)));
}
