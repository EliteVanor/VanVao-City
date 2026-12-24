// V_25 (pure): stamina, the armor pieces sold at the gym kiosk, their perks, and the
// Minecraft-style status rows (hearts, vests, bolts). No food, no hunger: see docs/COMBAT_PLAN.md.

import { RARITIES, RARITY_NAMES } from './world3d-arsenal-logic.js?v=116';

export const STAMINA_RULES = {
  max: 100,            // 10 bolts
  sprintPerS: 14,      // a full bar lasts about 7 s of sprinting
  jumpCost: 8,
  meleeCost: 6,
  refillDelayS: 1,     // it refills after about 1 s without draining
  refillPerS: 100 / 6, // full again in about 6 s
  unlockAt: 0.3,       // at 0 you cannot sprint until it is back to 30%
};

export const HUD_ICONS = 10;
/** Armor points shown by the 10 vests (each vest = 10 armor). */
export const ARMOR_DISPLAY_MAX = 100;

export function newStamina(max = STAMINA_RULES.max) {
  return { v: max, max, idle: 99, exhausted: false };
}

/**
 * One frame of stamina. `sprinting` is the sprint key held while moving on foot,
 * `jumped` and `swung` are one-off costs this frame. Perks: maxAdd, refillMul.
 * Returns the new state and whether sprinting is allowed this frame.
 */
export function stepStamina(st, { dt = 0, sprinting = false, jumped = false, swung = false, refillMul = 1 } = {}) {
  dt = Math.max(0, Number(dt) || 0);
  const R = STAMINA_RULES;
  let { v, idle, exhausted } = st;
  const canSprint = !exhausted && v > 0;
  let drain = 0;
  if (sprinting && canSprint) drain += R.sprintPerS * dt;
  if (jumped) drain += R.jumpCost;
  if (swung) drain += R.meleeCost;
  if (drain > 0) {
    v = Math.max(0, v - drain);
    idle = 0;
  } else {
    idle += dt;
    if (idle >= R.refillDelayS) v = Math.min(st.max, v + R.refillPerS * Math.max(0.1, Number.isFinite(refillMul) ? refillMul : 1) * dt);
  }
  if (v <= 0) exhausted = true;
  else if (exhausted && v >= st.max * R.unlockAt) exhausted = false;
  return { st: { ...st, v, idle, exhausted }, canSprint: canSprint && !exhausted };
}

/** Change the stamina cap (armor perks) and keep the same fill share. */
export function withStaminaMax(st, max) {
  if (st.max === max || !(Number.isFinite(max) && max > 0)) return st; // V_62: a bad cap keeps the old one
  const k = st.max > 0 ? st.v / st.max : 1;
  return { ...st, max, v: Math.min(max, k * max) };
}

// ---- Armor pieces ----

export const PERKS = ['hp', 'defense', 'speed', 'jump', 'regen', 'stamina', 'staminaRegen'];
export const PERK_NAMES = {
  hp: 'Thêm máu', defense: 'Chống đòn', speed: 'Chạy nhanh', jump: 'Nhảy cao',
  regen: 'Hồi máu nhanh', stamina: 'Thêm thể lực', staminaRegen: 'Hồi thể lực nhanh',
};
const ARMOR_PRICE = { common: 300, uncommon: 600, rare: 1000, epic: 1800, legendary: 3000, mythical: 5000 };

// Perk values: hp and stamina add points; defense adds to the share armor soaks;
// speed, jump, regen and staminaRegen are multipliers above 1.
const RAW = [
  { id: 'armor-vest', name: '🦺 Áo giáp chống đạn', rarity: 'common', armor: 50, perks: {}, colors: ['#3d4f60', '#ffd23d'], police: true },
  { id: 'jogger-vest', name: '🏃 Áo Chạy Bộ Sọc', rarity: 'common', armor: 30, perks: { speed: 1.06 }, colors: ['#4da3ff', '#ffffff'] },
  { id: 'spring-vest', name: '🦘 Áo Lò Xo', rarity: 'uncommon', armor: 40, perks: { jump: 1.15 }, colors: ['#7cff6b', '#2b2f36'] },
  { id: 'iron-belly', name: '🛡️ Giáp Bụng Sắt', rarity: 'uncommon', armor: 60, perks: { defense: 0.08 }, colors: ['#9aa3ad', '#55606b'] },
  { id: 'heart-vest', name: '💗 Áo Tim Hồng', rarity: 'rare', armor: 50, perks: { hp: 25 }, colors: ['#ff8fc8', '#d7263d'] },
  { id: 'tea-coat', name: '🍵 Áo Trà Xanh', rarity: 'rare', armor: 50, perks: { regen: 1.6, staminaRegen: 1.3 }, colors: ['#3fa34d', '#e6ffb0'] },
  { id: 'wind-guard', name: '🌪️ Giáp Gió Lốc', rarity: 'epic', armor: 60, perks: { speed: 1.12, stamina: 30 }, colors: ['#4df5ff', '#3b3a7a'] },
  { id: 'dragon-scale', name: '🐉 Giáp Vảy Rồng', rarity: 'legendary', armor: 80, perks: { defense: 0.12, hp: 30 }, colors: ['#d7263d', '#ffc93d'] },
  { id: 'neon-guard', name: '🌈 Giáp Neon Huyền Thoại', rarity: 'mythical', armor: 100, perks: { hp: 40, staminaRegen: 1.5, jump: 1.1 }, colors: ['#ff4fd8', '#4df5ff'] },
];

export const ARMOR_PIECES = RAW.map((a) => ({ ...a, price: a.police ? 250 : ARMOR_PRICE[a.rarity] }));
// V_62: no prototype, so a saved id such as 'constructor' finds nothing (it crashed the vest every frame).
export const ARMOR_BY_ID = Object.assign(Object.create(null), Object.fromEntries(ARMOR_PIECES.map((a) => [a.id, a])));
export const BASE_SOAK = 0.7;

/** What a worn piece (or nothing) does to the player. */
export function armorEffects(id) {
  const p = ARMOR_BY_ID[id]?.perks || {};
  return {
    maxHpAdd: p.hp || 0,
    soak: Math.min(0.92, BASE_SOAK + (p.defense || 0)),
    speedMul: p.speed || 1,
    jumpMul: p.jump || 1,
    regenMul: p.regen || 1,
    staminaAdd: p.stamina || 0,
    staminaRefillMul: p.staminaRegen || 1,
  };
}

/** Short Vietnamese perk captions for a piece, e.g. "Chạy nhanh +6%". */
export function perkLabels(piece) {
  return Object.entries(piece.perks).map(([k, v]) => {
    if (k === 'hp' || k === 'stamina') return `${PERK_NAMES[k]} +${v}`;
    if (k === 'defense') return `${PERK_NAMES[k]} +${Math.round(v * 100)}%`;
    return `${PERK_NAMES[k]} +${Math.round((v - 1) * 100)}%`;
  });
}

/** Rows the armor seller shows: buy a piece, wear one you own, or patch the one you wear. */
export function armorShopItems(gear) {
  const rows = [];
  for (const a of ARMOR_PIECES) {
    if (a.police) continue;
    const owned = gear.owned.includes(a.id);
    const perks = perkLabels(a).join(', ');
    const tag = `${RARITY_NAMES[a.rarity]} · 🛡️ ${a.armor}${perks ? ` · ${perks}` : ''}`;
    if (!owned) rows.push({ id: `armor:${a.id}`, name: `${a.name} (${tag})`, price: a.price, armor: a.id, kind: 'buy' });
    else if (gear.worn !== a.id) rows.push({ id: `wear:${a.id}`, name: `Mặc ${a.name} (${tag})`, price: 0, armor: a.id, kind: 'wear' });
  }
  if (gear.worn) rows.push({ id: 'patch', name: `🧵 Vá đầy ${ARMOR_BY_ID[gear.worn]?.name || 'giáp'}`, price: patchPrice(gear.worn), armor: gear.worn, kind: 'patch' });
  return rows;
}

export function patchPrice(id) {
  const a = ARMOR_BY_ID[id];
  return a ? Math.max(50, Math.round(a.armor * 2 / 50) * 50) : 100;
}

export function newGear() { return { owned: [], worn: null }; }

export function cleanGear(saved) {
  const g = newGear();
  if (!saved || typeof saved !== 'object') return g;
  g.owned = Array.isArray(saved.owned) ? saved.owned.filter((id) => ARMOR_BY_ID[id]) : [];
  g.worn = ARMOR_BY_ID[saved.worn] && g.owned.includes(saved.worn) ? saved.worn : null;
  return g;
}

/** Buying or wearing a piece: it becomes the one worn (one at a time). */
export function wearArmor(gear, id) {
  if (!ARMOR_BY_ID[id]) return gear;
  const owned = gear.owned.includes(id) ? gear.owned : [...gear.owned, id];
  return { owned, worn: id };
}

// ---- Status rows (10 icons each) ----

/** 10 icons, each 'full', 'half' or 'empty', for value out of max (Minecraft style). */
export function iconRow(value, max, icons = HUD_ICONS) {
  const out = [];
  // V_62: no max (0 or NaN) shows an empty row, not a full one.
  if (!(max > 0) || !Number.isFinite(value)) { for (let i = 0; i < icons; i++) out.push('empty'); return out; }
  const per = max / icons;
  for (let i = 0; i < icons; i++) {
    const left = value - i * per;
    out.push(left >= per - 1e-6 ? 'full' : left >= per / 2 - 1e-6 ? 'half' : 'empty');
  }
  return out;
}

export const heartRow = (hp, maxHp) => iconRow(Math.max(0, hp), maxHp);
export const vestRow = (armor) => iconRow(Math.max(0, armor), ARMOR_DISPLAY_MAX);
export const boltRow = (st) => iconRow(Math.max(0, st.v), st.max);

export { RARITIES };

// ---- The armor seller: a kiosk outside the Phòng Gym Neon downtown (neon-gym-dt, door at 56, -50.6) ----
export const ARMOR_SELLER_SPOTS = [[63.5, -47.5], [48.5, -47.5], [67, -49], [45, -49], [62, -45.5]];
export const ARMOR_SELLER = {
  name: 'Khang',
  lines: [
    'Giáp tốt thì đỡ đòn, giày tốt thì khỏi phải đỡ.',
    'Mặc một bộ thôi nhé, chồng hai bộ là không chạy nổi đâu.',
    'Hết giáp thì quay lại đây vá, rẻ hơn viện phí.',
    'Thở đều, chạy nhẹ, thể lực sẽ tự hồi.',
  ],
  skin: '#8a5a3c',
};
