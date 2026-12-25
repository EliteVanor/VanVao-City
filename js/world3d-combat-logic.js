// V_23: combat rules (pure: no DOM, no three.js). Decisions live in docs/COMBAT_PLAN.md.
// Weapons follow Pixel Gun 3D's mechanics (categories, fire modes, magazines, attributes) with our own
// names, models and sounds.

import { ARSENAL, vendorFor, RARITIES } from './world3d-arsenal-logic.js?v=122';
import { lineOfSight, chestOf, BODY_H, AIM_RULES } from './world3d-aim-logic.js?v=122';

export { RARITIES, RARITY_NAMES, RARITY_COLORS, ATTRIBUTES, ATTRIBUTE_NAMES, vendorFor } from './world3d-arsenal-logic.js?v=122';

export const CATEGORIES = ['primary', 'backup', 'melee', 'special', 'sniper', 'heavy'];
export const CATEGORY_NAMES = {
  primary: 'Súng chính', backup: 'Súng phụ', melee: 'Cận chiến', special: 'Đặc biệt', sniper: 'Bắn tỉa', heavy: 'Hạng nặng',
};
export const FIRE_MODES = ['melee', 'automatic', 'single', 'burst', 'charge', 'shotgun', 'beam', 'rocket', 'bolt'];

// V_24: the 60 weapons live in world3d-arsenal-logic.js (stats, rarity, pixel-art recipe).
// dmg is per hit (per pellet for shotguns, per second for beams). rate = shots per second.
// mag 0 means no ammo (melee, rod). reserve = spare ammo when bought. range in metres.
export const WEAPONS = ARSENAL;
// V_62: no prototype, so an id from a save or a packet such as 'constructor' finds nothing.
export const WEAPON_BY_ID = Object.assign(Object.create(null), Object.fromEntries(WEAPONS.map((w) => [w.id, w])));
export const STARTER_WEAPONS = ['punch', 'rod', 'pocket-pistol'];

export const COMBAT_RULES = {
  maxHp: 100,
  playerMaxHp: 200,    // V_51: the player takes twice the hits to go down (still 10 hearts)
  maxArmor: 50,
  regenDelayS: 5,
  regenTo: 0.5,        // HP refills to 50% after 5 s without damage
  regenPerS: 12,
  adrenalineBelow: 0.3,
  adrenalineMul: 1.3,
  bleedDps: 3,
  bleedS: 5,
  burnDps: 5,
  burnS: 3,
  poisonDps: 4,
  poisonS: 5,
  lifesteal: 0.2,      // share of damage dealt that heals the attacker
  ricochetHop: 7,      // a ricochet jumps to the nearest other target this close
  ricochetMul: 0.6,
  scopedMoveMul: 0.55,
  meleeAreaCone: 1.0,  // half-angle of an area melee swing
  slowMul: 0.55,
  slowS: 2,
  deathS: 1.3,         // crumble + squash before the puff
  npcRespawnS: 30,
  npcBarS: 3,
  respawnCashPct: 0.1,
  respawnCashMax: 100,
  aimConeRad: 0.5,     // soft lock-on cone either side of where you face
  npcFistDmg: 6,
  npcFistRate: 0.9,
  npcFistRange: 1.6,
  npcGunDmg: 5,
  npcGunRate: 0.8,
  npcGunRange: 20,
  npcFleeS: 9,
  npcFleeSpeed: 5.2,
  npcChaseSpeed: 4.4,
  npcAggroS: 14,       // a fighter gives up after this long without being hit again
  npcHp: 60,
  policeHp: 90,
  policeShootStars: 3,
  starsPerAttack: 1,
  starsPerKill: 1,
  starsPerPoliceHit: 2,
  flinchS: 0.18,       // V_39: how long a hit rocks the target back
  flinchLean: 0.32,    // rad at the moment of the hit
};

// Where the player comes back after dying: the plaza in front of the starting spot.
export const SPAWN_POINT = { x: 0, z: 14, yaw: 0.2 };
// The gun vendor stands at the edge of the park plaza (first clear candidate wins at runtime).
export const VENDOR_SPOTS = [[40, 74], [36, 70], [74, 40], [44, 38], [70, 74]];
// V_24: the second vendor, in a striped carnival tent between the pier Arcade and the coaster.
export const PIER_VENDOR_SPOTS = [[244, -128], [248, -128], [240, -128], [252, -128], [256, -126]]; // 6+ m clear of the coaster track (a test checks)
export const PIER_VENDOR = {
  name: 'Mặt Nạ',
  lines: [
    'Lại gần đây... hàng hiếm không bày ngoài sáng đâu.',
    'Tiếng nhạc tàu lượn át hết mọi câu hỏi. Cứ chọn đi.',
    'Đồ ở đây có linh hồn riêng. Đối xử tử tế với nó.',
    'Ai hỏi thì bảo mua ở quầy kẹo bông nhé.',
  ],
  skin: '#4a2e22',
};
export const VENDOR = {
  name: 'Bóng Đêm',
  lines: [
    'Suỵt... nói nhỏ thôi. Cần đồ chơi mạnh hả?',
    'Hàng tốt, giá mềm. Đừng hỏi từ đâu ra.',
    'Ánh đèn lồng này chỉ sáng cho khách quen.',
    'Mua xong thì quên mặt tôi đi nhé.',
  ],
  skin: '#5a3a28',
};

export function newFighter(maxHp = COMBAT_RULES.maxHp) {
  return { hp: maxHp, maxHp, armor: 0, sinceHit: 99, bleed: 0, burn: 0, poison: 0, slow: 0, stun: 0, dead: false, deathT: 0 };
}

/** Damage soaks armor first. Returns the new state plus how much HP was lost. */
export function applyDamage(f, dmg, attrs = [], weapon = null) {
  if (f.dead || !(dmg > 0)) return { f, lost: 0, killed: false }; // V_62: NaN damage too (it left hp NaN)
  let left = dmg;
  let armor = f.armor;
  if (armor > 0) {
    const soak = Math.min(armor, left * (f.soak ?? 0.7)); // V_25: armor perks raise the soaked share
    armor -= soak;
    left -= soak;
  }
  const hp = Math.max(0, f.hp - left);
  const next = { ...f, hp, armor, sinceHit: 0 };
  if (attrs.includes('bleeding')) next.bleed = COMBAT_RULES.bleedS;
  if (attrs.includes('burning')) next.burn = COMBAT_RULES.burnS;
  if (attrs.includes('poison')) next.poison = COMBAT_RULES.poisonS;
  if (attrs.includes('slow')) next.slow = COMBAT_RULES.slowS;
  if (attrs.includes('stun')) next.stun = Math.max(next.stun, weapon?.stunS || 2);
  const killed = hp <= 0;
  if (killed) { next.dead = true; next.deathT = 0; next.bleed = 0; next.burn = 0; next.poison = 0; }
  return { f: next, lost: f.hp - hp, killed };
}

/**
 * Timers, damage over time and regeneration. regen=false for NPCs.
 * safe=true (V_31): the player is in a room, a car, a ride or watching the prize video. Those places
 * are safe, so bleeding, burning and poison stop there instead of killing them inside.
 */
export function stepFighter(f, dt, { regen = true, safe = false } = {}) {
  dt = Math.max(0, Number(dt) || 0); // the world's first frame can hand over a negative dt
  if (f.dead) return { f: { ...f, deathT: f.deathT + dt }, dot: 0, killed: false };
  if (safe && (f.bleed > 0 || f.burn > 0 || f.poison > 0)) f = { ...f, bleed: 0, burn: 0, poison: 0 };
  let hp = f.hp;
  let dot = 0;
  if (f.bleed > 0) dot += COMBAT_RULES.bleedDps * Math.min(dt, f.bleed);
  if (f.burn > 0) dot += COMBAT_RULES.burnDps * Math.min(dt, f.burn);
  if (f.poison > 0) dot += COMBAT_RULES.poisonDps * Math.min(dt, f.poison);
  hp -= dot;
  const sinceHit = dot > 0 ? 0 : f.sinceHit + dt;
  const cap = f.maxHp * COMBAT_RULES.regenTo;
  // regenPerS is per 100 max HP, so a bigger HP pool refills to its 50% in the same time.
  const regenRate = COMBAT_RULES.regenPerS * (f.maxHp / 100) * (f.regenMul || 1);
  if (regen && sinceHit >= COMBAT_RULES.regenDelayS && hp < cap) hp = Math.min(cap, hp + regenRate * dt);
  const next = {
    ...f,
    hp: Math.max(0, hp),
    sinceHit,
    bleed: Math.max(0, f.bleed - dt),
    burn: Math.max(0, f.burn - dt),
    poison: Math.max(0, (f.poison || 0) - dt),
    slow: Math.max(0, f.slow - dt),
    stun: Math.max(0, f.stun - dt),
  };
  const killed = next.hp <= 0;
  if (killed) { next.dead = true; next.deathT = 0; }
  return { f: next, dot, killed };
}

/** Speed multiplier: adrenaline below 30% HP, slowed by ice, frozen while stunned. */
export function moveMul(f) {
  if (!f || f.dead) return 0;
  if (f.stun > 0) return 0;
  let m = 1;
  if (f.hp > 0 && f.hp / f.maxHp < COMBAT_RULES.adrenalineBelow) m *= COMBAT_RULES.adrenalineMul;
  if (f.slow > 0) m *= COMBAT_RULES.slowMul;
  return m;
}

export function isAdrenaline(f) {
  return Boolean(f && !f.dead && f.hp > 0 && f.hp / f.maxHp < COMBAT_RULES.adrenalineBelow);
}

/** Death look over time: squash down, spread a little, turn grey then black, then a puff. */
export function deathPose(t) {
  const k = Math.min(1, Math.max(0, t / COMBAT_RULES.deathS));
  const e = k * k * (3 - 2 * k);
  return {
    scaleY: 1 - 0.78 * e,
    scaleXZ: 1 + 0.35 * e,
    tilt: Math.sin(k * Math.PI) * 0.35,
    grey: Math.min(1, k * 2.2),       // 0 = own colors, 1 = grey
    dark: Math.max(0, (k - 0.35) / 0.65), // then grey -> black
    puff: k >= 1,
  };
}

export function respawnPenalty(cash) {
  const lose = Math.min(COMBAT_RULES.respawnCashMax, Math.floor(Math.max(0, cash) * COMBAT_RULES.respawnCashPct));
  return { lose, cash: Math.max(0, cash - lose) };
}

// ---- Loadout and ammo ----

export function newLoadout(owned = STARTER_WEAPONS) {
  const ammo = {};
  for (const id of owned) {
    const w = WEAPON_BY_ID[id];
    if (w && w.mag > 0) ammo[id] = { mag: w.mag, reserve: w.reserve };
  }
  const slots = {};
  for (const id of owned) {
    const w = WEAPON_BY_ID[id];
    if (w && !slots[w.cat]) slots[w.cat] = id;
  }
  const first = slots.backup ? 'backup' : 'melee';
  return { owned: [...owned], slots, ammo, active: first };
}

/** Restore a saved loadout, dropping anything that is no longer a weapon. */
export function cleanLoadout(saved) {
  if (!saved || !Array.isArray(saved.owned)) return newLoadout();
  const owned = [...new Set([...STARTER_WEAPONS, ...saved.owned.filter((id) => WEAPON_BY_ID[id])])];
  const base = newLoadout(owned);
  for (const cat of CATEGORIES) {
    const id = saved.slots?.[cat];
    if (id && owned.includes(id) && WEAPON_BY_ID[id].cat === cat) base.slots[cat] = id;
  }
  for (const id of owned) {
    const w = WEAPON_BY_ID[id];
    const a = saved.ammo?.[id];
    if (w.mag > 0 && a) base.ammo[id] = { mag: clampInt(a.mag, 0, w.mag), reserve: clampInt(a.reserve, 0, w.reserve * 3) };
  }
  if (CATEGORIES.includes(saved.active)) base.active = saved.active; // V_27: an empty slot (empty hands) is kept too
  base.bare = Boolean(saved.bare) && Boolean(base.slots[base.active]);
  return base;
}

function clampInt(v, lo, hi) {
  const n = Math.floor(Number(v) || 0);
  return Math.max(lo, Math.min(hi, n));
}

export function activeWeapon(lo) {
  return WEAPON_BY_ID[lo.slots[lo.active]] || WEAPON_BY_ID.punch;
}

/** Slot order for keys 1-6 and the touch chip: only slots that hold a weapon. */
export function filledSlots(lo) {
  return CATEGORIES.filter((c) => lo.slots[c]);
}

export function cycleSlot(lo, dir = 1) {
  const list = filledSlots(lo);
  const i = list.indexOf(lo.active);
  return { ...lo, active: list[(i + dir + list.length) % list.length], bare: false };
}

/** V_27: picking an empty slot means empty hands (nothing held, no attack). Picking the weapon you
 *  already hold puts it away too, so empty hands stay possible when all 6 slots are full. */
export function selectSlotByKey(lo, n) {
  const cat = CATEGORIES[n - 1];
  if (!cat) return lo;
  const putAway = cat === lo.active && Boolean(lo.slots[cat]) && !lo.bare;
  return { ...lo, active: cat, bare: putAway };
}

/** V_27: nothing in hand. activeWeapon still answers fists for stats (speed, scope). */
export function handsEmpty(lo) {
  return Boolean(lo.bare) || !lo.slots[lo.active];
}

// V_28: the hotbar lights the slot you hold. A weapon put away (bare) lights nothing; a picked empty
// slot stays lit, since picking it is how you chose empty hands.
export function slotLit(lo, cat) {
  return cat === lo.active && !lo.bare;
}

export function buyWeapon(lo, id) {
  const w = WEAPON_BY_ID[id];
  if (!w) return lo;
  const owned = lo.owned.includes(id) ? lo.owned : [...lo.owned, id];
  const ammo = { ...lo.ammo };
  if (w.mag > 0 && !ammo[id]) ammo[id] = { mag: w.mag, reserve: w.reserve };
  return { ...lo, owned, ammo, slots: { ...lo.slots, [w.cat]: id }, active: w.cat, bare: false };
}

export function buyAmmo(lo, id) {
  const w = WEAPON_BY_ID[id];
  if (!w || w.mag <= 0 || !lo.owned.includes(id)) return lo;
  const a = lo.ammo[id] || { mag: 0, reserve: 0 };
  return { ...lo, ammo: { ...lo.ammo, [id]: { mag: a.mag, reserve: Math.min(w.reserve * 3, a.reserve + w.reserve) } } };
}

export function ammoPrice(w) {
  return Math.max(20, Math.round(w.price * 0.12 / 10) * 10);
}

/** One trigger pull: spend a round (or a burst). Returns shots fired and the new ammo. */
export function spendRound(lo, w) {
  if (w.mag <= 0) return { lo, shots: w.mode === 'burst' ? w.burst : 1, empty: false };
  const a = lo.ammo[w.id];
  if (!a || a.mag <= 0) return { lo, shots: 0, empty: true };
  const want = w.mode === 'burst' ? w.burst : 1;
  const shots = Math.min(want, a.mag);
  return { lo: { ...lo, ammo: { ...lo.ammo, [w.id]: { ...a, mag: a.mag - shots } } }, shots, empty: false };
}

export function canReload(lo, w) {
  const a = lo.ammo[w.id];
  return Boolean(w.mag > 0 && a && a.mag < w.mag && a.reserve > 0);
}

export function finishReload(lo, w) {
  const a = lo.ammo[w.id];
  if (!a) return lo;
  const take = Math.min(w.mag - a.mag, a.reserve);
  return { ...lo, ammo: { ...lo.ammo, [w.id]: { mag: a.mag + take, reserve: a.reserve - take } } };
}

/** Charge weapons scale damage with how long the trigger was held (40% at a tap, 100% when full). */
export function chargeDamage(w, heldS) {
  if (w.mode !== 'charge') return w.dmg;
  const k = Math.min(1, Math.max(0, heldS / (w.chargeS || 1)));
  return Math.round(w.dmg * (0.4 + 0.6 * k));
}

// ---- Aim ----

/** How far the lock-on looks: a punch lunges a step past the fist's reach. */
/** V_39: how far a hit shoves its target (m): punches and swings far more than bullets, knockback most. */
export function flinchPush(w) {
  if (!w) return 0;
  if (w.attrs?.includes('knockback')) return 0.7;
  if (w.mode === 'melee') return 0.35;
  if (w.mode === 'shotgun' || w.cat === 'sniper' || w.cat === 'heavy') return 0.22;
  return 0.1;
}

/** V_39: the body's backward lean (rad) while a flinch runs out. */
export function flinchLean(t, rules = COMBAT_RULES) {
  const k = Math.max(0, Math.min(1, (t || 0) / rules.flinchS));
  return rules.flinchLean * k;
}

/** V_39: camera knock for one trigger pull, by fire mode (kick table from world3d-logic SHAKE_KICK). */
export function shotKick(w, kick) {
  if (!w || !kick) return 0;
  if (w.mode === 'melee') return kick.melee;
  if (w.mode === 'rocket') return kick.rocket;
  if (w.mode === 'shotgun') return kick.shotgun;
  if (w.mode === 'bolt') return kick.bolt;
  if (w.cat === 'sniper') return kick.sniper;
  if (w.mode === 'burst' || w.mode === 'automatic') return kick.burst;
  if (w.mode === 'beam') return 0;
  return kick.shot;
}

export function reachOf(w) {
  return w.mode === 'melee' ? w.range + 0.9 : w.range;
}

/** Feet height of an aim origin (the runtime passes eye height in y and the feet in feetY). */
const feetOf = (o) => o.feetY ?? o.y ?? 0;

/**
 * Soft lock-on: the closest living target inside the cone, weighted by angle.
 * V_51: any height (a roof shooter locks onto the street) up to a steep limit, measured in 3D,
 * and only targets the gun can see when `grid` (bullet boxes) is given.
 */
export function pickAimTarget(origin, yaw, targets, range, cone = COMBAT_RULES.aimConeRad, { grid = null } = {}) {
  let best = null;
  let bestScore = Infinity;
  for (const t of targets) {
    if (!t || t.dead) continue;
    const dx = t.x - origin.x;
    const dz = t.z - origin.z;
    const dh = Math.hypot(dx, dz);
    const dy = (t.y || 0) - feetOf(origin);
    const level = Math.abs(dy) <= 2;
    const d = level ? dh : Math.hypot(dh, dy);
    if (d > range || dh < 0.01) continue;
    if (!level && Math.atan2(Math.abs(dy), dh) > AIM_RULES.lockMaxElev) continue;
    if (grid && !lineOfSight(origin, chestOf(t), grid)) continue;
    const off = Math.abs(angleDiff(Math.atan2(dx, dz), yaw));
    const coneHere = d < 2.5 ? Math.max(cone, 1.2) : cone; // point blank: wider
    if (off > coneHere) continue;
    const score = d * (1 + off * 2.5);
    if (score < bestScore) { bestScore = score; best = t; }
  }
  return best;
}

export function angleDiff(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

/** Fixed pellet pattern (no randomness, so tests and co-op agree): angle offsets for a shotgun. */
export function pelletOffsets(w) {
  const n = w.pellets || 1;
  if (n === 1) return [0];
  return Array.from({ length: n }, (_, i) => (i / (n - 1) - 0.5) * 2 * (w.spread || 0.15));
}

/** Targets a pellet / bullet ray hits in order, up to `pierce` of them. */
export function rayHits(origin, yaw, targets, range, { pierce = 1, width = 0.75 } = {}) {
  const sx = Math.sin(yaw);
  const sz = Math.cos(yaw);
  const hits = [];
  for (const t of targets) {
    if (!t || t.dead) continue;
    const dx = t.x - origin.x;
    const dz = t.z - origin.z;
    const along = dx * sx + dz * sz;
    if (along < 0 || along > range) continue;
    const side = Math.abs(dx * sz - dz * sx);
    if (side > width + (t.r || 0)) continue;
    if (Math.abs((t.y || 0) - (origin.y || 0)) > 3) continue;
    hits.push({ t, along });
  }
  hits.sort((a, b) => a.along - b.along);
  return hits.slice(0, pierce).map((h) => h.t);
}

/** Vertical gap from a height to a body's band (0 inside it). */
function bodyGap(y, t) {
  const lo = t.y || 0;
  const hi = lo + BODY_H;
  return y < lo ? lo - y : y > hi ? y - hi : 0;
}

/** Bodies within a blast. V_51: in 3D when the centre has a height (a blast on a roof spares the street). */
export function areaHits(center, targets, radius) {
  const out = [];
  for (const t of targets) {
    if (!t || t.dead) continue;
    const dh = Math.hypot(t.x - center.x, t.z - center.z);
    const d = center.y == null ? dh : Math.hypot(dh, bodyGap(center.y, t));
    if (d <= radius) out.push({ t, falloff: 1 - 0.6 * (d / radius) });
  }
  return out;
}

/** The lightning rod's bolt: the aimed target plus `chain` more within 6 m of the last one. */
export function boltChain(first, targets, chain = 1, hop = 6) {
  if (!first) return [];
  const out = [first];
  let last = first;
  for (let i = 0; i < chain; i++) {
    let best = null;
    let bestD = hop;
    for (const t of targets) {
      if (!t || t.dead || out.includes(t)) continue;
      const d = Math.hypot(t.x - last.x, (t.y || 0) - (last.y || 0), t.z - last.z);
      if (d < bestD) { bestD = d; best = t; }
    }
    if (!best) break;
    out.push(best);
    last = best;
  }
  return out;
}

// ---- NPCs ----

/** 60% flee, 30% fists, 10% armed; police always fight; some jobs shift the odds. Deterministic per NPC. */
export function npcTemperament(job, index) {
  if (job === 'police') return 'police';
  const r = (((index + 1) * 2654435761) % 1000) / 1000;
  const shift = { worker: 0.15, firefighter: 0.1, vendor: 0.05, student: -0.1, medic: -0.2, clinic: -0.2, elder: -0.25 }[job] || 0;
  const fightCut = 0.6 - shift;
  if (r < fightCut) return 'flee';
  if (r < 0.9) return 'fists';
  return 'armed';
}

/** What an NPC does this frame once someone hurt it (or the player is wanted and it is police). */
export function npcCombatIntent({ temperament, aggro, dist, stars, fleeT }) {
  if (temperament === 'flee') return fleeT > 0 ? 'flee' : 'calm';
  const police = temperament === 'police';
  const engaged = aggro > 0 || (police && stars > 0);
  if (!engaged) return 'calm';
  const shoots = temperament === 'armed' || (police && stars >= COMBAT_RULES.policeShootStars);
  if (shoots) return dist <= COMBAT_RULES.npcGunRange ? (dist < 5 ? 'shoot-back' : 'shoot') : 'chase';
  return dist <= COMBAT_RULES.npcFistRange ? 'punch' : 'chase';
}

/** Stars an attack adds. Hitting police counts double; rooms are safe zones (no attacking inside). */
// Stars for one hit. An attack on a civilian counts once per victim (firstHit);
// later hits only add the kill star. Police add stars on their first hit and on a kill.
export function wantedStarsFor({ police = false, killed = false, firstHit = true }) {
  if (police) return (firstHit ? COMBAT_RULES.starsPerPoliceHit : 0) + (killed ? COMBAT_RULES.starsPerKill : 0);
  return (firstHit ? COMBAT_RULES.starsPerAttack : 0) + (killed ? COMBAT_RULES.starsPerKill : 0);
}

// ---- Shop rows ----

/** Rows a vendor sells: weapons it stocks that you don't own, and ammo for every gun you own. */
export function vendorItems(lo, vendor = 'park') {
  const rows = [];
  for (const w of WEAPONS) {
    const owned = lo.owned.includes(w.id);
    if (!owned && w.price > 0 && vendorFor(w) === vendor) rows.push({ id: `buy:${w.id}`, name: `${w.name} (${CATEGORY_NAMES[w.cat]})`, price: w.price, weapon: w.id, kind: 'weapon' });
    if (owned && w.mag > 0) rows.push({ id: `ammo:${w.id}`, name: `Đạn ${w.name} (+${w.reserve})`, price: ammoPrice(w), weapon: w.id, kind: 'ammo' });
  }
  return rows;
}

/** Equip an owned weapon into its category slot (the armory's "Trang bị"). */
export function equipWeapon(lo, id) {
  const w = WEAPON_BY_ID[id];
  if (!w || !lo.owned.includes(id)) return lo;
  return { ...lo, slots: { ...lo.slots, [w.cat]: id }, active: w.cat };
}

export const ARMOR_ITEM = { id: 'armor-vest', name: '🦺 Áo giáp chống đạn', price: 250, effect: 'armor' };

/** The armory's 0-100 bars: damage, fire rate, capacity, mobility, range (plus dps for sorting). */
export function weaponStats(w) {
  const hit = w.dmg * (w.pellets || 1) * (w.burst || 1);
  const dps = w.mode === 'beam' ? w.dmg : hit * w.rate;
  const pct = (v, max) => Math.max(0, Math.min(100, Math.round((v / max) * 100)));
  return {
    damage: pct(w.mode === 'beam' ? w.dmg / 2.5 : hit, 140),
    fireRate: pct(w.rate, 18),
    capacity: w.mag > 0 ? pct(w.mag, 120) : 100,
    mobility: pct(w.mob ?? 70, 100),
    range: pct(w.range, 110),
    dps: Math.round(dps),
  };
}

/** Holding a weapon: heavy guns slow you a little, a scope slows you a lot. */
export function weaponMoveMul(w, scoped = false) {
  const m = 0.78 + 0.22 * Math.min(1, Math.max(0, (w?.mob ?? 100) / 100));
  return scoped ? m * COMBAT_RULES.scopedMoveMul : m;
}

/** Scope zoom for a weapon (0 = it has no scope). */
export function scopeZoom(w) {
  return w?.scope || 0;
}

/** V_55: how strongly the aimed body glows red: steady, brighter while a hit marker shows. */
export const AIM_GLOW = { base: 0.25, hit: 0.6, tint: 0.25 }; // V_59: half as bright
export function glowLevel(hitMarkT = 0) {
  return hitMarkT > 0 ? AIM_GLOW.hit : AIM_GLOW.base;
}

/** V_55: scope zoom range. Min is the weapon's zoom capped at 4x, max twice its zoom capped at 12x. */
export const SCOPE_RULES = { minCap: 4, maxMul: 2, maxZoom: 12 };

/** [min, max] zoom for a scoped weapon, else null. Rifles (scope 2) get 2x-4x. */
export function scopeRange(w) {
  const z = scopeZoom(w);
  if (!z) return null;
  return [Math.min(z, SCOPE_RULES.minCap), Math.min(z * SCOPE_RULES.maxMul, SCOPE_RULES.maxZoom)];
}

/** One wheel notch (dir +1 in, -1 out, 0 snap): whole steps, clamped to the range. */
export function scopeStep(zoom, dir, range) {
  const [lo, hi] = range;
  if (!Number.isFinite(zoom)) return lo;
  return Math.max(lo, Math.min(hi, Math.round(zoom) + Math.sign(dir || 0)));
}

/** The touch slider: 0 (bottom) is the min zoom, 1 (top) the max, in whole steps. */
export function scopeFromSlider(v, range) {
  const [lo, hi] = range;
  const t = Math.max(0, Math.min(1, Number(v) || 0));
  return Math.round(lo + t * (hi - lo));
}

export function sliderFromScope(zoom, range) {
  const [lo, hi] = range;
  return hi > lo ? (Math.max(lo, Math.min(hi, zoom)) - lo) / (hi - lo) : 0;
}

/** Melee swing: the aimed target, or everyone in the cone within reach for area weapons. */
export function meleeHits(origin, yaw, targets, w, aimed) {
  const reach = reachOf(w);
  const sameLevel = (t) => Math.abs((t.y || 0) - feetOf(origin)) <= 1.8; // V_51: no punching a roof from the street
  if (!w.attrs.includes('area')) return aimed && sameLevel(aimed) && Math.hypot(aimed.x - origin.x, aimed.z - origin.z) <= reach ? [aimed] : [];
  return targets.filter((t) => {
    if (!t || t.dead || !sameLevel(t)) return false;
    const d = Math.hypot(t.x - origin.x, t.z - origin.z);
    if (d > reach) return false;
    return d < 1.2 || Math.abs(angleDiff(Math.atan2(t.x - origin.x, t.z - origin.z), yaw)) <= COMBAT_RULES.meleeAreaCone;
  });
}

/** Ricochet: the nearest other living target within hop range of the one just hit. */
export function ricochetTarget(from, targets, exclude = [], hop = COMBAT_RULES.ricochetHop) {
  let best = null;
  let bestD = hop;
  for (const t of targets) {
    if (!t || t.dead || exclude.includes(t) || t === from) continue;
    const d = Math.hypot(t.x - from.x, (t.y || 0) - (from.y || 0), t.z - from.z);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

/** Homing rockets turn toward their target by at most turnRate radians per second. */
export function homingYaw(yaw, from, target, dt, turnRate = 3) {
  if (!target || target.dead) return yaw;
  const want = Math.atan2(target.x - from.x, target.z - from.z);
  const d = angleDiff(want, yaw);
  const t = Number.isFinite(dt) && dt > 0 ? turnRate * dt : 0; // V_62: a negative dt turned it away
  const step = Math.max(-t, Math.min(t, d));
  return yaw + step;
}

/** HP healed by lifesteal for damage dealt. */
export function lifestealHeal(w, dealt) {
  return w.attrs.includes('lifesteal') ? Math.round(dealt * COMBAT_RULES.lifesteal * 10) / 10 : 0;
}
