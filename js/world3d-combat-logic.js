// V_23: combat rules (pure: no DOM, no three.js). Decisions live in docs/COMBAT_PLAN.md.
// Weapons follow Pixel Gun 3D's mechanics (categories, fire modes, magazines, attributes) with our own
// names, models and sounds.

export const CATEGORIES = ['primary', 'backup', 'melee', 'special', 'sniper', 'heavy'];
export const CATEGORY_NAMES = {
  primary: 'Súng chính', backup: 'Súng phụ', melee: 'Cận chiến', special: 'Đặc biệt', sniper: 'Bắn tỉa', heavy: 'Hạng nặng',
};
export const FIRE_MODES = ['melee', 'automatic', 'single', 'burst', 'charge', 'shotgun', 'beam', 'rocket', 'bolt'];

// dmg is per hit (per pellet for shotguns, per second for beams). rate = shots per second.
// mag 0 means no ammo (punch, rod). reserve = spare ammo when bought. range in metres.
// attrs: bleeding, burning, stun, slow, area, piercing, knockback, chain.
export const WEAPONS = [
  { id: 'punch', name: 'Nắm Đấm', cat: 'melee', mode: 'melee', dmg: 12, rate: 2.4, range: 1.9, mag: 0, reserve: 0, reload: 0, price: 0, attrs: ['knockback'], color: '#ffd6b0' },
  { id: 'rod', name: 'Gậy Sét', cat: 'special', mode: 'bolt', dmg: 22, rate: 0.8, range: 12, mag: 0, reserve: 0, reload: 0, price: 0, attrs: ['stun', 'chain'], color: '#ffe14d', stunS: 2, chain: 1 },
  { id: 'pocket-pistol', name: 'Súng Ngắn Bỏ Túi', cat: 'backup', mode: 'single', dmg: 14, rate: 3, range: 32, mag: 12, reserve: 48, reload: 1.1, price: 0, attrs: [], color: '#9aa3ad' },
  { id: 'candy-smg', name: 'Tiểu Liên Kẹo Ngọt', cat: 'backup', mode: 'automatic', dmg: 7, rate: 11, range: 24, mag: 30, reserve: 120, reload: 1.4, price: 450, attrs: [], color: '#ff8fc8' },
  { id: 'twin-pocket', name: 'Hai Nòng Bỏ Túi', cat: 'backup', mode: 'shotgun', dmg: 6, pellets: 6, spread: 0.2, rate: 1.6, range: 12, mag: 2, reserve: 24, reload: 1.3, price: 600, attrs: ['bleeding'], color: '#b07a4f' },
  { id: 'cat-rifle', name: 'Liên Thanh Mèo', cat: 'primary', mode: 'automatic', dmg: 10, rate: 8, range: 40, mag: 30, reserve: 150, reload: 1.6, price: 900, attrs: [], color: '#4f6b8a' },
  { id: 'thunder-burst', name: 'Ba Phát Sấm', cat: 'primary', mode: 'burst', dmg: 13, burst: 3, rate: 2.2, range: 42, mag: 24, reserve: 120, reload: 1.7, price: 1100, attrs: ['piercing'], color: '#7a5cff' },
  { id: 'bloom-shotgun', name: 'Hoa Cải Nổ', cat: 'primary', mode: 'shotgun', dmg: 8, pellets: 8, spread: 0.16, rate: 1.2, range: 16, mag: 6, reserve: 36, reload: 2.0, price: 1000, attrs: ['knockback'], color: '#3fa34d' },
  { id: 'hawk-eye', name: 'Mắt Diều Hâu', cat: 'sniper', mode: 'single', dmg: 60, rate: 0.9, range: 90, mag: 5, reserve: 25, reload: 2.2, price: 1500, attrs: ['piercing'], color: '#2b2f36' },
  { id: 'full-charge', name: 'Nạp Đầy Rồi Bắn', cat: 'sniper', mode: 'charge', dmg: 90, chargeS: 1.2, rate: 0.7, range: 85, mag: 4, reserve: 20, reload: 2.4, price: 1800, attrs: ['burning'], color: '#ff944d' },
  { id: 'shark-cannon', name: 'Pháo Cá Mập', cat: 'heavy', mode: 'rocket', dmg: 70, radius: 4.5, rate: 0.6, range: 60, mag: 3, reserve: 12, reload: 2.6, price: 2400, attrs: ['area', 'knockback'], color: '#5d8fd6', rocketSpeed: 34 },
  { id: 'windmill', name: 'Cối Xay Gió', cat: 'heavy', mode: 'automatic', dmg: 6, rate: 16, range: 30, mag: 90, reserve: 270, reload: 3.0, price: 2000, attrs: [], color: '#c9a227', spinUpS: 0.35 },
  { id: 'ice-beam', name: 'Tia Kem Lạnh', cat: 'heavy', mode: 'beam', dmg: 28, rate: 10, range: 18, mag: 60, reserve: 180, reload: 2.2, price: 1700, attrs: ['slow'], color: '#7ce8ff' },
];
export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
export const STARTER_WEAPONS = ['punch', 'rod', 'pocket-pistol'];

export const COMBAT_RULES = {
  maxHp: 100,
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
};

// Where the player comes back after dying: the plaza in front of the starting spot.
export const SPAWN_POINT = { x: 0, z: 14, yaw: 0.2 };
// The gun vendor stands at the edge of the park plaza (first clear candidate wins at runtime).
export const VENDOR_SPOTS = [[40, 74], [36, 70], [74, 40], [44, 38], [70, 74]];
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
  return { hp: maxHp, maxHp, armor: 0, sinceHit: 99, bleed: 0, burn: 0, slow: 0, stun: 0, dead: false, deathT: 0 };
}

/** Damage soaks armor first. Returns the new state plus how much HP was lost. */
export function applyDamage(f, dmg, attrs = [], weapon = null) {
  if (f.dead || dmg <= 0) return { f, lost: 0, killed: false };
  let left = dmg;
  let armor = f.armor;
  if (armor > 0) {
    const soak = Math.min(armor, left * 0.7);
    armor -= soak;
    left -= soak;
  }
  const hp = Math.max(0, f.hp - left);
  const next = { ...f, hp, armor, sinceHit: 0 };
  if (attrs.includes('bleeding')) next.bleed = COMBAT_RULES.bleedS;
  if (attrs.includes('burning')) next.burn = COMBAT_RULES.burnS;
  if (attrs.includes('slow')) next.slow = COMBAT_RULES.slowS;
  if (attrs.includes('stun')) next.stun = Math.max(next.stun, weapon?.stunS || 2);
  const killed = hp <= 0;
  if (killed) { next.dead = true; next.deathT = 0; next.bleed = 0; next.burn = 0; }
  return { f: next, lost: f.hp - hp, killed };
}

/** Timers, damage over time and regeneration. regen=false for NPCs. */
export function stepFighter(f, dt, { regen = true } = {}) {
  dt = Math.max(0, Number(dt) || 0); // the world's first frame can hand over a negative dt
  if (f.dead) return { f: { ...f, deathT: f.deathT + dt }, dot: 0, killed: false };
  let hp = f.hp;
  let dot = 0;
  if (f.bleed > 0) dot += COMBAT_RULES.bleedDps * Math.min(dt, f.bleed);
  if (f.burn > 0) dot += COMBAT_RULES.burnDps * Math.min(dt, f.burn);
  hp -= dot;
  const sinceHit = dot > 0 ? 0 : f.sinceHit + dt;
  const cap = f.maxHp * COMBAT_RULES.regenTo;
  if (regen && sinceHit >= COMBAT_RULES.regenDelayS && hp < cap) hp = Math.min(cap, hp + COMBAT_RULES.regenPerS * dt);
  const next = {
    ...f,
    hp: Math.max(0, hp),
    sinceHit,
    bleed: Math.max(0, f.bleed - dt),
    burn: Math.max(0, f.burn - dt),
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
  if (base.slots[saved.active]) base.active = saved.active;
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
  return { ...lo, active: list[(i + dir + list.length) % list.length] };
}

export function selectSlotByKey(lo, n) {
  const cat = CATEGORIES[n - 1];
  return cat && lo.slots[cat] ? { ...lo, active: cat } : lo;
}

export function buyWeapon(lo, id) {
  const w = WEAPON_BY_ID[id];
  if (!w) return lo;
  const owned = lo.owned.includes(id) ? lo.owned : [...lo.owned, id];
  const ammo = { ...lo.ammo };
  if (w.mag > 0 && !ammo[id]) ammo[id] = { mag: w.mag, reserve: w.reserve };
  return { ...lo, owned, ammo, slots: { ...lo.slots, [w.cat]: id }, active: w.cat };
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
export function reachOf(w) {
  return w.mode === 'melee' ? w.range + 0.9 : w.range;
}

/** Soft lock-on: the closest living target inside the cone, weighted by angle. */
export function pickAimTarget(origin, yaw, targets, range, cone = COMBAT_RULES.aimConeRad) {
  let best = null;
  let bestScore = Infinity;
  for (const t of targets) {
    if (!t || t.dead) continue;
    const dx = t.x - origin.x;
    const dz = t.z - origin.z;
    const d = Math.hypot(dx, dz);
    if (d > range || d < 0.01) continue;
    if (Math.abs((t.y || 0) - (origin.y || 0)) > 4) continue;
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

export function areaHits(center, targets, radius) {
  const out = [];
  for (const t of targets) {
    if (!t || t.dead) continue;
    const d = Math.hypot(t.x - center.x, t.z - center.z);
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
      const d = Math.hypot(t.x - last.x, t.z - last.z);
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

export function vendorItems(lo) {
  const rows = [];
  for (const w of WEAPONS) {
    if (w.mag <= 0) continue;
    const owned = lo.owned.includes(w.id);
    if (!owned && w.price > 0) rows.push({ id: `buy:${w.id}`, name: `${w.name} (${CATEGORY_NAMES[w.cat]})`, price: w.price, weapon: w.id, kind: 'weapon' });
    if (owned) rows.push({ id: `ammo:${w.id}`, name: `Đạn ${w.name} (+${w.reserve})`, price: ammoPrice(w), weapon: w.id, kind: 'ammo' });
  }
  return rows;
}

export const ARMOR_ITEM = { id: 'armor-vest', name: '🦺 Áo giáp chống đạn', price: 250, effect: 'armor' };

export function weaponStats(w) {
  // 0-100 bars like the shop in the reference game
  const dps = w.mode === 'beam' ? w.dmg : w.dmg * (w.pellets || 1) * (w.burst || 1) * w.rate;
  return {
    damage: Math.min(100, Math.round(((w.dmg * (w.pellets || 1)) / 90) * 100)),
    fireRate: Math.min(100, Math.round((w.rate / 16) * 100)),
    capacity: w.mag > 0 ? Math.min(100, Math.round((w.mag / 90) * 100)) : 100,
    range: Math.min(100, Math.round((w.range / 90) * 100)),
    dps: Math.round(dps),
  };
}
