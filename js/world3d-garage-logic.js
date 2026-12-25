// V_90: your own garage: which city cars are for sale, their paint and one tuning step each. Pure rules: no DOM, no Three.js.
import { VEHICLE_SPECS } from './world3d-logic.js?v=119';
import { boardPaints, BOARD_RULES } from './world3d-boards-logic.js?v=119';

/** Prices follow how fast a car is. The first one is cheap, so a new player owns something soon. */
export const SALE = [
  ['scooter-mint', 300], ['lime-coupe', 900], ['brown-pickup', 1000], ['icecream', 1200], ['purple-buggy', 1400], ['hills-jeep', 1500],
  ['red-coupe', 2200], ['pink-limo', 2600], ['pink-sports', 3000], ['garage-gt', 3600], ['stunt-racer', 4500], ['neon-bike', 5000],
].map(([id, price]) => ({ id, price }));
const PRICE = new Map(SALE.map((s) => [s.id, s.price]));
const SPEC = new Map(VEHICLE_SPECS.filter((s) => PRICE.has(s.id)).map((s) => [s.id, s]));

export const PAINT_PRICE = 80;
/** `boards`: how many smash boards open the colour (V_83 promised one for every tenth). */
export const PAINTS = [
  { hex: '#ff4fd8', name: 'Hồng neon' }, { hex: '#4df5ff', name: 'Xanh băng' }, { hex: '#ffd84a', name: 'Vàng hoàng kim' }, { hex: '#7cff6b', name: 'Xanh chuối' },
  { hex: '#ff5252', name: 'Đỏ tia chớp' }, { hex: '#b892ff', name: 'Tím vô cực' }, { hex: '#4da6ff', name: 'Xanh trời' }, { hex: '#fbf7ec', name: 'Trắng sữa' },
  { hex: '#3b3550', name: 'Đen bóng đêm', boards: BOARD_RULES.every }, { hex: '#c98f2b', name: 'Đồng cổ', boards: BOARD_RULES.every * 2 }, { hex: '#0f8f78', name: 'Ngọc lục bảo', boards: BOARD_RULES.every * 3 },
];
const PAINT = new Map(PAINTS.map((p) => [p.hex, p]));
export const paintOpen = (hex, boards = 0) => PAINT.has(hex) && boardPaints(boards) * BOARD_RULES.every >= (PAINT.get(hex).boards || 0);

export const TUNE_PRICE = 400;
/** One step for each car. Another one replaces it. */
export const TUNES = [
  { id: 'engine', icon: '⚙️', name: 'Máy khỏe', text: 'Nhanh hơn, bốc hơn', mul: { maxSpeed: 1.06, accel: 1.12 } },
  { id: 'tires', icon: '🛞', name: 'Lốp bám', text: 'Bẻ lái gắt hơn', mul: { turnSpeed: 1.12 } },
  { id: 'tank', icon: '💨', name: 'Bình to', text: 'Nitro xài lâu hơn', mul: { nitroUse: 0.65 } },
];
const TUNE = new Map(TUNES.map((t) => [t.id, t]));

/** The numbers a car drives with, always from the plain spec, so a step never adds up twice. */
export function tunedSpec(id, tune = null) {
  const s = SPEC.get(id);
  if (!s) return null;
  const mul = TUNE.get(tune)?.mul || {};
  return Object.fromEntries(Object.entries({ maxSpeed: s.maxSpeed, accel: s.accel, turnSpeed: s.turnSpeed, nitroUse: 1 }).map(([k, v]) => [k, v * (mul[k] || 1)]));
}

/** A saved garage, whatever is in it: { cars: Map(id -> { color, tune }), pick }. */
export function cleanGarage(saved) {
  const cars = new Map();
  for (const c of Array.isArray(saved?.cars) ? saved.cars : []) {
    if (!c || !PRICE.has(c.id) || cars.has(c.id)) continue;
    cars.set(c.id, { color: PAINT.has(c.color) ? c.color : null, tune: TUNE.has(c.tune) ? c.tune : null });
  }
  return { cars, pick: cars.has(saved?.pick) ? saved.pick : null };
}
export const packGarage = (g) => ({ cars: [...g.cars].map(([id, c]) => ({ id, ...c })), pick: g.pick });

/** What the garage charges for a step, or why not: { ok, price } or { ok: false, why }. */
export function quote(g, cash, boards, { act, id, value = null }) {
  const own = g.cars.get(id);
  const pay = (price) => (cash >= price ? { ok: true, price } : { ok: false, why: 'cash', price });
  if (act === 'buy') return !PRICE.has(id) ? { ok: false, why: 'none' } : own ? { ok: false, why: 'same' } : pay(PRICE.get(id));
  if (!own) return { ok: false, why: 'none' };
  if (act === 'paint') {
    if (own.color === value) return { ok: false, why: 'same' };
    if (value === null) return pay(PAINT_PRICE); // back to its first colour
    return paintOpen(value, boards) ? pay(PAINT_PRICE) : { ok: false, why: 'locked' };
  }
  if (act === 'tune') return own.tune === value ? { ok: false, why: 'same' } : TUNE.has(value) ? pay(TUNE_PRICE) : { ok: false, why: 'none' };
  return { ok: false, why: 'none' };
}

const RANGE = Object.fromEntries(['maxSpeed', 'accel', 'turnSpeed'].map((k) => {
  const all = [...SPEC.values()].map((s) => s[k]);
  return [k, [Math.min(...all) * 0.75, Math.max(...all) * 1.12]];
}));
/** The three bars of a car, 0 to 1. */
export const bars = (id, tune) => {
  const s = tunedSpec(id, tune);
  return Object.fromEntries(Object.entries(RANGE).map(([k, [a, b]]) => [k, Math.max(0, Math.min(1, (s[k] - a) / (b - a)))]));
};
export const saleSpec = (id) => SPEC.get(id) || null;
