// V_91: the street kitchen. Three places, their dishes, a three-minute shift, the round of bowls to deliver.
// Pure rules: no DOM, no Three.js.

/** What a cook can tap. `svg` names a picture in kitchen-icons.js, where no emoji fits. */
export const PARTS = new Map(Object.entries({
  noodle: { svg: 'noodle', name: 'Bánh phở' }, beef: { emoji: '🥩', name: 'Thịt tái' }, chicken: { emoji: '🍗', name: 'Thịt gà' },
  ball: { svg: 'ball', name: 'Bò viên' }, onion: { emoji: '🧅', name: 'Hành' }, herb: { emoji: '🌿', name: 'Rau thơm' },
  chili: { emoji: '🌶️', name: 'Ớt' }, fish: { emoji: '🐟', name: 'Cá tươi' },
  bread: { emoji: '🥖', name: 'Ổ bánh' }, pate: { svg: 'pate', name: 'Pa-tê' }, ham: { emoji: '🥓', name: 'Thịt nguội' }, egg: { emoji: '🍳', name: 'Trứng ốp' },
  cake: { emoji: '🍥', name: 'Chả cá' }, pickle: { emoji: '🥕', name: 'Đồ chua' },
  milk: { svg: 'milk', name: 'Sữa đặc' }, phin: { svg: 'phin', name: 'Phin' }, stir: { emoji: '🥄', name: 'Khuấy' }, ice: { emoji: '🧊', name: 'Đá' },
  dong: { svg: 'dong', name: 'Lá dong' }, chuoi: { svg: 'chuoi', name: 'Lá chuối' }, nep: { svg: 'nep', name: 'Nếp' }, dau: { svg: 'dau', name: 'Đậu xanh' },
  thit: { svg: 'thit', name: 'Thịt ba chỉ' }, gac: { svg: 'gac', name: 'Nếp gấc' }, // V_112: Tết
  yolk: { emoji: '🥚', name: 'Lòng đỏ' }, coconut: { emoji: '🥥', name: 'Cốt dừa' }, sugar: { emoji: '🍯', name: 'Đường' },
}));
/** The last step of every dish. It is a matter of timing, not of finding the button. */
export const POUR = 'pour';

const dish = (id, emoji, name, steps, no = [], plus = [], extra = {}) => ({ id, emoji, name, steps, no, plus, ...extra });
/** `no` and `plus`: what a guest may leave out or add. `fish`: on the menu once the player has caught one. */
export const PLACES = [
  {
    id: 'pho', building: 'pho-beo', icon: '🍜', name: 'Phở Béo', pour: { icon: '🍲', name: 'Chan nước lèo' },
    tray: ['noodle', 'beef', 'chicken', 'ball', 'onion', 'herb', 'chili', 'fish'],
    dishes: [
      dish('pho-tai', '🍜', 'Phở tái', ['noodle', 'beef', 'onion'], ['onion'], ['chili', 'herb']),
      dish('pho-ga', '🍲', 'Phở gà', ['noodle', 'chicken', 'onion', 'herb'], ['onion', 'herb'], ['chili']),
      dish('pho-bo-vien', '🧆', 'Phở bò viên', ['noodle', 'ball', 'herb'], ['herb'], ['chili', 'onion']),
      dish('bun-ca', '🐟', 'Bún cá nhà câu', ['noodle', 'fish', 'herb'], ['herb'], ['chili', 'onion'], { fish: true }),
    ],
  },
  {
    id: 'banhmi', building: 'sunny-bakery', icon: '🥖', name: 'Bánh mì Nắng Mai', pour: { icon: '🥫', name: 'Xịt nước sốt' },
    tray: ['bread', 'pate', 'ham', 'egg', 'cake', 'pickle', 'herb', 'chili'],
    dishes: [
      dish('banh-mi-thit', '🥖', 'Bánh mì thịt', ['bread', 'pate', 'ham', 'pickle', 'herb'], ['herb', 'pickle'], ['chili']),
      dish('banh-mi-trung', '🍳', 'Bánh mì ốp la', ['bread', 'egg', 'pickle'], ['pickle'], ['chili', 'herb']),
      dish('banh-mi-cha-ca', '🍥', 'Bánh mì chả cá', ['bread', 'cake', 'pickle', 'herb'], ['herb'], ['chili']),
    ],
  },
  {
    id: 'cafe', building: 'cafe-van', icon: '☕', name: 'Cà phê Văn Ngu', pour: { icon: '🫗', name: 'Rót ra ly' },
    tray: ['milk', 'phin', 'stir', 'ice', 'yolk', 'coconut', 'sugar'],
    dishes: [
      dish('sua-da', '🧋', 'Cà phê sữa đá', ['milk', 'phin', 'stir', 'ice'], ['ice'], ['sugar']),
      dish('ca-phe-trung', '🥚', 'Cà phê trứng', ['yolk', 'milk', 'stir', 'phin'], [], ['sugar', 'ice']),
      dish('cot-dua', '🥥', 'Cà phê cốt dừa', ['coconut', 'milk', 'ice', 'phin'], ['milk'], ['sugar']),
    ],
  },
];
/**
 * V_112: a kitchen of a festival: no tools, no deliveries, no part of the nine stars. The order in the leaves is the real
 * one: rice, beans, pork, beans, rice, then the strings. `stars`: its dishes are longer, so it counts its own way.
 */
export const FEASTS = [
  {
    id: 'banhchung', icon: '🟩', name: 'Nồi bánh Tết', feast: 'tet', pour: { icon: '🪢', name: 'Cột lạt' }, stars: [40, 170, 360],
    help: 'Lá, nếp, đậu, thịt, đậu, nếp: gói theo đúng hình. Bước cuối: cột lạt khi vạch vào vùng xanh.', go: '🟩 Gói bánh 3 phút',
    tray: ['dong', 'chuoi', 'nep', 'dau', 'thit', 'gac'],
    dishes: [
      dish('banh-chung', '🟩', 'Bánh chưng', ['dong', 'nep', 'dau', 'thit', 'dau', 'nep'], ['thit']),
      dish('banh-tet', '🌯', 'Bánh tét', ['chuoi', 'nep', 'dau', 'thit', 'dau', 'nep'], ['thit']),
      dish('banh-chung-gac', '🟥', 'Bánh chưng gấc', ['dong', 'gac', 'dau', 'thit', 'dau', 'gac'], ['thit']),
    ],
  },
];
const PLACE = new Map([...PLACES, ...FEASTS].map((p) => [p.id, p]));
const BY_BUILDING = new Map(PLACES.map((p) => [p.building, p]));
export const placeById = (id) => PLACE.get(id) || null;
export const placeOf = (building) => BY_BUILDING.get(building) || null;

/** One set for each place. */
export const TOOLS = [
  { id: 'tray', icon: '🍱', name: 'Khay soạn sẵn', text: 'Món nào cũng có sẵn bước đầu', price: 400 },
  { id: 'ladle', icon: '🥣', name: 'Vá to', text: 'Vạch xanh rộng hơn khi chan, rót', price: 600 },
  { id: 'knife', icon: '🔪', name: 'Dao bén', text: 'Bấm nhầm chỉ mất nửa giây', price: 800 },
];
const TOOL = new Map(TOOLS.map((t) => [t.id, t]));

export const SHIFT = {
  lengthS: 180, slots: 3,
  firstS: 0.6, gapS: [10, 5], // seconds between guests, at the start and at the end of a shift
  helper: 0.6,       // with a second cook the guests come this much quicker
  idleS: 0.25,       // nobody is waiting: the next guest is already at the door
  patienceS: [36, 24],
  wishFrom: 3, wish: 0.4, // from the 4th guest on, this share of them wants something changed
  wrongS: 2, wrongKnifeS: 0.5,
  sweepS: 1.1, zone: 0.24, zoneLadle: 0.4, middle: 0.62, // the pour: how fast the mark runs, how wide the green is, and where
  points: { dish: 10, fast: 5, pour: 4, streak: 1, streakMax: 4, wrong: 3, least: 4 },
  stars: [70, 250, 460],
  cash: 1.2, mostCash: 1800, starCash: 120, // V_122: a shift pays like a taxi ride (tools/income.mjs)
};

const MAX_POINTS = 4000; // a script that never misses gets about 1900
const GUESTS = ['👩', '👨', '👵', '👴', '🧒', '👧', '👮', '👷', '🧑‍🎓', '🧑‍🎤', '🐱', '🧑‍💼'];
const mix = (range, k) => range[0] + (range[1] - range[0]) * Math.max(0, Math.min(1, k));

export const menuOf = (placeId, fish = false) => (placeById(placeId)?.dishes || []).filter((d) => fish || !d.fish);

/** The steps of a dish with the guest's wish in it. */
export function stepsOf(d, wish = null) {
  let steps = d.steps;
  if (wish?.no && d.no.includes(wish.no)) steps = steps.filter((s) => s !== wish.no);
  if (wish?.plus && d.plus.includes(wish.plus) && !steps.includes(wish.plus)) steps = [...steps, wish.plus];
  return [...steps, POUR];
}

export function wishText(wish) {
  if (wish?.no) return `Không ${PARTS.get(wish.no).name.toLowerCase()}`;
  if (wish?.plus) return `Thêm ${PARTS.get(wish.plus).name.toLowerCase()}`;
  return '';
}

export function startShift(placeId, { tools = [], fish = false } = {}) {
  const place = placeById(placeId);
  if (!place) return null;
  return {
    place: place.id, tools: tools.filter((t) => TOOL.has(t)), fish, t: SHIFT.lengthS, next: SHIFT.firstS, n: 0, cooks: 1,
    orders: [], points: 0, served: 0, clean: 0, pours: 0, wrong: 0, streak: 0, last: null,
  };
}

function newOrder(run, rand) {
  const k = 1 - run.t / SHIFT.lengthS;
  let menu = menuOf(run.place, run.fish);
  if (menu.length > 1) menu = menu.filter((d) => d.id !== run.last); // never the same dish twice in a row
  const d = menu[Math.floor(rand() * menu.length) % menu.length];
  let wish = null;
  if (run.n >= SHIFT.wishFrom && rand() < SHIFT.wish) {
    const all = [...d.no.map((no) => ({ no })), ...d.plus.map((plus) => ({ plus }))];
    if (all.length) wish = all[Math.floor(rand() * all.length) % all.length];
  }
  const patience = mix(SHIFT.patienceS, k);
  run.last = d.id;
  run.n += 1;
  return { id: run.n, guest: GUESTS[Math.floor(rand() * GUESTS.length) % GUESTS.length], dish: d.id, wish, steps: stepsOf(d, wish), at: run.tools.includes('tray') ? 1 : 0, patience, left: patience, wrong: 0, by: null };
}

/** Time passes. Changes `run`. Returns 'guest' when somebody new came, 'end' when the shift is over. */
export function stepShift(run, dt, rand = Math.random) {
  if (run.t <= 0) return null;
  run.t = Math.max(0, run.t - dt);
  for (const o of run.orders) o.left = Math.max(0, o.left - dt);
  if (run.t === 0) return 'end';
  if (!run.orders.length) run.next = Math.min(run.next, SHIFT.idleS);
  run.next -= dt;
  if (run.next > 0 || run.orders.length >= SHIFT.slots) return null;
  run.orders.push(newOrder(run, rand));
  run.next = mix(SHIFT.gapS, 1 - run.t / SHIFT.lengthS) * (run.cooks > 1 ? SHIFT.helper : 1);
  return 'guest';
}

/** The order a cook works on: the one they began, else the first nobody has. */
export const orderFor = (run, cook) => run.orders.find((o) => o.by === cook) || run.orders.find((o) => !o.by) || null;

/** Points for a finished dish. Late, wrong taps and a bad pour cost some, never everything. */
export function rateOrder(o, perfect, streak = 0) {
  const P = SHIFT.points;
  const raw = P.dish + Math.round(P.fast * (o.left / o.patience)) + (perfect ? P.pour : 0) + Math.min(P.streakMax, streak * P.streak) - P.wrong * o.wrong;
  return Math.max(P.least, o.left > 0 ? raw : Math.round(raw * 0.6));
}

export const pourZone = (tools) => (tools.includes('ladle') ? SHIFT.zoneLadle : SHIFT.zone);
/** Where the mark is, 0 to 1 and back, `t` seconds after the pour began. */
export function pourMark(t) {
  const k = (Math.max(0, t) / SHIFT.sweepS) % 2;
  return k <= 1 ? k : 2 - k;
}
export const pourHits = (mark, tools) => Math.abs(mark - SHIFT.middle) <= pourZone(tools) / 2;

/**
 * A cook taps a part (or POUR, with `mark`). Changes `run`.
 * Returns { ok, wrong, done, perfect, points, order }.
 */
export function stepOrder(run, id, part, cook = 'me', mark = 0) {
  const o = run.orders.find((x) => x.id === id);
  if (!o || run.t <= 0 || (o.by && o.by !== cook)) return { ok: false };
  const want = o.steps[o.at];
  if (part !== want) {
    if (part === POUR) return { ok: false }; // the pour button is not there yet
    o.by = cook;
    o.wrong += 1;
    run.wrong += 1;
    run.streak = 0;
    run.t = Math.max(0.05, run.t - (run.tools.includes('knife') ? SHIFT.wrongKnifeS : SHIFT.wrongS));
    return { ok: false, wrong: true, order: o };
  }
  for (const other of run.orders) if (other !== o && other.by === cook) other.by = null; // a cook holds one order
  o.by = cook;
  if (part !== POUR) { o.at += 1; return { ok: true, order: o }; }
  const perfect = pourHits(mark, run.tools);
  const points = rateOrder(o, perfect, run.streak);
  run.orders = run.orders.filter((x) => x !== o);
  run.points += points;
  run.served += 1;
  run.pours += perfect ? 1 : 0;
  if (o.wrong === 0) { run.clean += 1; run.streak += 1; }
  return { ok: true, done: true, perfect, points, order: o };
}

export const starsAt = (placeId) => placeById(placeId)?.stars || SHIFT.stars;
export const shiftStars = (points, placeId) => starsAt(placeId).filter((s) => points >= s).length;
/** What a shift pays: { stars, cash, gained }. Every new star pays once more. */
export function settleShift(points, best = 0, placeId = null) {
  const p = Number.isFinite(points) ? Math.max(0, Math.min(MAX_POINTS, points)) : 0;
  const stars = shiftStars(p, placeId);
  const gained = Math.max(0, stars - best);
  return { stars, gained, cash: Math.min(SHIFT.mostCash, Math.round(p * SHIFT.cash)) + gained * SHIFT.starCash };
}

// ---------- the save ----------
export function cleanKitchen(saved) {
  const out = { stars: new Map(), tools: new Map() };
  for (const p of PLACES) {
    const n = saved?.stars && Object.hasOwn(saved.stars, p.id) ? saved.stars[p.id] : 0;
    out.stars.set(p.id, Number.isInteger(n) && n > 0 ? Math.min(3, n) : 0);
    const t = saved?.tools && Object.hasOwn(saved.tools, p.id) ? saved.tools[p.id] : [];
    out.tools.set(p.id, TOOLS.map((x) => x.id).filter((id) => Array.isArray(t) && t.includes(id)));
  }
  return out;
}
export const packKitchen = (k) => ({ stars: Object.fromEntries(k.stars), tools: Object.fromEntries(k.tools) });
export const kitchenStars = (k) => [...k.stars.values()].reduce((a, b) => a + b, 0);
export const KITCHEN_STARS = PLACES.length * 3;

// ---------- two cooks ----------
/** The cook who opened the shift owns the orders and sends them. A helper sends taps. */
export function packShift(run) {
  return {
    k: 's', p: run.place, s: Math.round(run.t * 10) / 10, pt: run.points, sv: run.served, st: run.streak, tl: run.tools, f: run.fish ? 1 : 0,
    o: run.orders.map((o) => [o.id, o.guest, o.dish, o.wish?.no || '', o.wish?.plus || '', o.at, Math.round(o.patience * 10) / 10, Math.round(o.left * 10) / 10, o.wrong, o.by || '']),
  };
}
const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : null);
const int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);

/** A message from another cook, checked by type and size. null: throw it away. */
export function cleanKitchenMsg(m) {
  if (!m || typeof m !== 'object') return null;
  const to = typeof m.to === 'string' ? m.to.slice(0, 64) : ''; // whose shift: other kitchens ignore it
  if (m.k === 'j' || m.k === 'q') return { k: m.k, to };
  if (m.k === 't') {
    const o = int(m.o, 1, 9999);
    const mark = num(m.m ?? 0, 0, 1);
    return o && mark != null && (m.p === POUR || PARTS.has(m.p)) ? { k: 't', to, o, p: m.p, m: mark } : null;
  }
  if (m.k === 'e') {
    const pt = int(m.pt, 0, MAX_POINTS);
    return placeById(m.p) && pt != null ? { k: 'e', p: m.p, pt } : null;
  }
  if (m.k !== 's' || !placeById(m.p) || !Array.isArray(m.o) || m.o.length > SHIFT.slots) return null;
  const run = startShift(m.p, { tools: Array.isArray(m.tl) ? m.tl.slice(0, 3) : [], fish: m.f === 1 });
  run.t = num(m.s, 0, SHIFT.lengthS);
  run.points = int(m.pt, 0, MAX_POINTS);
  run.served = int(m.sv, 0, 999);
  run.streak = int(m.st, 0, 999);
  if ([run.t, run.points, run.served, run.streak].includes(null)) return null;
  for (const row of m.o) {
    if (!Array.isArray(row)) return null;
    const [id, guest, dishId, no, plus, at, patience, left, wrong, by] = row;
    const d = menuOf(m.p, true).find((x) => x.id === dishId);
    if (!d || !int(id, 1, 9999) || !GUESTS.includes(guest) || (no && !d.no.includes(no)) || (plus && !d.plus.includes(plus))) return null;
    const wish = no ? { no } : plus ? { plus } : null;
    const steps = stepsOf(d, wish);
    const o = { id, guest, dish: d.id, wish, steps, at: int(at, 0, steps.length - 1), patience: num(patience, 1, 60), left: num(left, 0, 60), wrong: int(wrong, 0, 99), by: typeof by === 'string' && by ? by.slice(0, 64) : null };
    if ([o.at, o.patience, o.left, o.wrong].includes(null)) return null;
    run.orders.push(o);
  }
  return { k: 's', run };
}

// ---------- delivery ----------
export const DROP = {
  stops: 3, minM: 90, maxM: 260, apartM: 60, // how far the doors are from the kitchen, and from each other
  nearM: 7, slowMps: 4,  // this close and this slow: the bowl changes hands
  base: 25, perM: 0.16,  // what the door pays
  mps: 9, spareS: 14,    // the soup is hot this long: distance / mps + spareS
  allCash: 80,           // all three bowls at 4 stars or better
};
const PEOPLE = ['Bác Sáu', 'Cô Ba', 'Chú Tư', 'Chị Hai', 'Anh Út', 'Bà Năm', 'Em Bi', 'Dì Bảy', 'Ông Chín'];

/** Three doors for a round of bowls, near first. `spotOf(building)` gives the curb { x, z } or null. */
export function planDrops(from, buildings, spotOf, rand = Math.random) {
  const pool = buildings.filter((b) => { const d = Math.hypot(b.x - from.x, b.z - from.z); return d >= DROP.minM && d <= DROP.maxM; });
  const out = [];
  for (let tries = 0; tries < 60 && out.length < DROP.stops && pool.length; tries++) {
    const [b] = pool.splice(Math.floor(rand() * pool.length) % pool.length, 1);
    if (out.some((s) => Math.hypot(s.x - b.x, s.z - b.z) < DROP.apartM)) continue;
    const at = spotOf(b);
    if (at) out.push({ x: at.x, z: at.z, building: b.id, label: b.label });
  }
  let here = from;
  const people = [...PEOPLE];
  const route = [];
  while (out.length) {
    const next = out.reduce((a, s) => (Math.hypot(s.x - here.x, s.z - here.z) < Math.hypot(a.x - here.x, a.z - here.z) ? s : a));
    out.splice(out.indexOf(next), 1);
    const m = Math.hypot(next.x - here.x, next.z - here.z);
    route.push({ ...next, who: people.splice(Math.floor(rand() * people.length) % people.length, 1)[0], m, hotS: Math.round(m / DROP.mps + DROP.spareS) });
    here = next;
  }
  return route;
}

/** What one door pays: { stars, cash }. `soup` is the ride's stars, a cold bowl loses one. */
export function settleDrop(stop, soup, secs, tips) {
  const stars = Math.max(1, Math.min(5, soup) - (secs > stop.hotS ? 1 : 0));
  const base = Math.round(DROP.base + stop.m * DROP.perM);
  return { stars, cash: base + Math.round(base * (tips[stars] || 0)), cold: secs > stop.hotS };
}
