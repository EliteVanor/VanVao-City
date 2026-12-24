// V_74: the fight with a hooked fish, the three rods and the fish buyer's daily order.
// Pure rules: no DOM, no Three.js, no storage. The species, spots and bite are in world3d-activities-logic.js.
import { clampDt } from './world3d-logic.js?v=110';
import { FISH_SPECIES } from './world3d-activities-logic.js?v=110';

/**
 * A fight: every pull brings the fish closer and tightens the line. The line loosens by itself, and
 * the fish swims away again. When it surges, a pull gains little and tightens a lot: wait it out.
 */
export const FIGHT = {
  start: 0.34, // how close the fish is when it is hooked (1 = landed)
  tension: 0.2, // the line's tension then (1 = it snaps)
  pull: 0.072, // closer per pull
  tighten: 0.17, // tension per pull
  loosen: 0.42, // tension lost a second
  surgePull: 0.2, // share of a pull that counts while it surges
  surgeTighten: 1.9, // and how much harder it pulls the line
  surgeS: [0.7, 1.3], // how long a surge lasts
  calmS: [1.2, 2.4], // and the rest between two
  firstS: [0.5, 1], // the first surge comes early, so nobody wins by hammering the button
  hook: 2, // seconds in which the fish cannot leave, to find the button
};

/** How hard a fish fights, by rarity. A common fish comes up at once. */
export const FIGHT_STRENGTH = { common: 0, uncommon: 0.7, rare: 1, legendary: 1.35 };

const span = ([a, b], r) => a + (b - a) * Math.max(0, Math.min(1, r));

/** Rods. `luck` multiplies the chance of rare and legendary fish, `line` how much tension it takes. */
export const RODS = [
  { id: 'tre', name: 'Cần Tre', price: 0, luck: 1, line: 1, biteS: 0, tip: 'Cần của ông để lại, câu cá nhỏ là vừa.' },
  { id: 'carbon', name: 'Cần Carbon', price: 900, luck: 1.6, line: 1.15, biteS: 0.4, tip: 'Dây dai hơn, cá hiếm cắn nhiều hơn.' },
  { id: 'rong', name: 'Cần Rồng', price: 3200, luck: 2.6, line: 1.35, biteS: 0.8, tip: 'Cá mập cũng phải nể.' },
];
const ROD_BY_ID = new Map(RODS.map((r) => [r.id, r]));
export const rodOf = (id) => ROD_BY_ID.get(id) || RODS[0];

/** Start a fight, or null when the fish comes up by itself. */
export function createFight(fish, sizeCm, rand = Math.random) {
  const strength = FIGHT_STRENGTH[fish?.rarity] || 0;
  if (!strength) return null;
  return {
    fish, sizeCm, strength, near: FIGHT.start, tension: FIGHT.tension,
    surging: false, turnIn: span(FIGHT.firstS, rand()), t: 0, end: null,
  };
}

/** One pull (a tap). */
export function pullFight(fight, rod = RODS[0]) {
  if (!fight || fight.end) return fight;
  const surge = fight.surging;
  const near = Math.min(1, fight.near + FIGHT.pull * (surge ? FIGHT.surgePull : 1));
  const tension = fight.tension + (FIGHT.tighten * (surge ? FIGHT.surgeTighten : 1)) / (rod.line || 1);
  return { ...fight, near, tension: Math.min(1, tension), end: tension >= 1 ? 'snapped' : near >= 1 ? 'landed' : null };
}

/** The fight goes on for `dt` seconds. */
export function stepFight(fight, dt, rand = Math.random) {
  if (!fight || fight.end) return fight;
  const s = clampDt(dt);
  const t = fight.t + s;
  let { surging, turnIn } = fight;
  turnIn -= s;
  if (turnIn <= 0) {
    surging = !surging;
    turnIn = span(surging ? FIGHT.surgeS : FIGHT.calmS, rand());
  }
  const away = fight.strength * (surging ? 0.12 : 0.05) * s;
  const near = Math.max(0, fight.near - away);
  return {
    ...fight, t, surging, turnIn, near,
    tension: Math.max(0, fight.tension - FIGHT.loosen * s),
    end: near <= 0 && t > FIGHT.hook ? 'escaped' : null,
  };
}

// ---------- the fish buyer ----------

export const FISHMONGER = {
  id: 'fish-stall',
  name: 'Biển Mặn',
  title: '🐟 Vựa Cá Biển Mặn',
  pay: 2, // an ordered fish pays its price this many times on top
  all: 400, // and this once, when the day's three are done
  lines: ['Cá tươi thì tui mua, cá ươn thì bạn ăn.', 'Đêm mới có cá xịn, ráng thức đi.', 'Cá nó vùng thì buông tay, đừng giằng.', 'Bữa kia có người câu được cái dép. Tui cũng mua.'],
};

const dayHash = (text) => {
  let h = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};
const ORDER_POOLS = [['common'], ['common', 'uncommon'], ['uncommon', 'rare']];

/** The three fish the buyer wants on local calendar day `day` ('YYYY-MM-DD'): the same for everyone. */
export function dailyOrder(day) {
  const out = [];
  for (const [i, rarities] of ORDER_POOLS.entries()) {
    const pool = FISH_SPECIES.filter((f) => rarities.includes(f.rarity) && !out.includes(f.id));
    out.push(pool[dayHash(`${day}#${i}`) % pool.length].id);
  }
  return out;
}

const ZONE_NAMES = { ocean: 'biển', park: 'hồ', swamp: 'đầm lầy' };
const TIME_NAMES = { day: 'ngày', sunset: 'chiều', night: 'đêm' };

/** Where and when to look for a fish, in a few words. */
export function fishHint(fish) {
  const where = fish.zones.map((z) => ZONE_NAMES[z]).join(', ');
  return `${where} · ${fish.times.length === 3 ? 'lúc nào cũng có' : fish.times.map((t) => TIME_NAMES[t]).join(', ')}`;
}

/** The saved part: owned rods, the one in use, and today's delivered fish. Checked by type. */
export function cleanAngler(saved, day) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const rods = Array.isArray(s.rods) ? RODS.map((r) => r.id).filter((id) => id === 'tre' || s.rods.includes(id)) : ['tre'];
  const order = dailyOrder(day);
  const same = s.day === day && Array.isArray(s.done);
  return { rods, rod: rods.includes(s.rod) ? s.rod : 'tre', day, done: same ? order.filter((id) => s.done.includes(id)) : [] };
}

/** A caught fish against the day's order. Returns { state, bonus, all }. */
export function deliver(state, fishId, reward) {
  const order = dailyOrder(state.day);
  if (!order.includes(fishId) || state.done.includes(fishId)) return { state, bonus: 0, all: false };
  const next = { ...state, done: order.filter((id) => id === fishId || state.done.includes(id)) };
  const all = next.done.length === order.length;
  return { state: next, bonus: Math.round(reward * FISHMONGER.pay) + (all ? FISHMONGER.all : 0), all };
}

/** What a rod costs now: 0 once it is yours. */
export function buyRod(state, id, cash) {
  const rod = ROD_BY_ID.get(id);
  if (!rod) return { ok: false, reason: 'none' };
  if (state.rods.includes(id)) return { ok: true, cost: 0, state: { ...state, rod: id } };
  if (!(cash >= rod.price)) return { ok: false, reason: 'cash' };
  return { ok: true, cost: rod.price, state: { ...state, rods: [...state.rods, id], rod: id } };
}
