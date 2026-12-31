// V_96: festivals. Which one is on, and the rules of the Noel games. Pure: no DOM, no Three.js.
// A festival is one row in FESTIVALS: its days, its place, what stands there and what there is to do.

import { CHOIR_SOLIDS } from './world3d-choir-logic.js?v=137';
import { TET, tetOn } from './world3d-tet-logic.js?v=137';

/**
 * `from` and `to` are [month, day], both days included; a span may run over New Year. `area` is where it is built:
 * nothing of it exists farther away than `seeM`. `props` names the builder in world3d-festival-build.js.
 * `days`: a festival of the moon has a table of its own instead of `from` and `to` (V_112).
 */
export const FESTIVALS = [
  {
    id: 'noel', name: 'Noel', icon: '🎄', from: [12, 15], to: [1, 1],
    area: { x: 140, z: 420, seeM: 160, place: 'Nhà thờ Đức Bà' }, props: 'noel', games: ['gifts', 'run', 'choir'],
  },
  {
    id: 'tet', name: 'Tết', icon: '🧧', days: (date) => Boolean(tetOn(date)),
    area: { ...TET.middle, seeM: 150, place: 'phố đi bộ Nguyễn Huệ' }, props: 'tet', games: ['lion', 'wrap', 'lixi', 'customs'],
  },
];
const BY_ID = new Map(FESTIVALS.map((f) => [f.id, f]));

/** What MeoOS offers: by the calendar, one festival all year, or none. */
export const FESTIVAL_CHOICES = ['auto', ...BY_ID.keys(), 'off'];

const dayNo = ([m, d]) => m * 100 + d;

/** The festival of the player's own date, or the one they chose, or null. */
export function festivalOn(date, choice = 'auto') {
  if (choice === 'off') return null;
  if (BY_ID.has(choice)) return BY_ID.get(choice);
  const today = dayNo([date.getMonth() + 1, date.getDate()]);
  return FESTIVALS.find((f) => {
    if (f.days) return f.days(date);
    const [a, b] = [dayNo(f.from), dayNo(f.to)];
    return a <= b ? today >= a && today <= b : today >= a || today <= b;
  }) || null;
}

/** The year a season belongs to: New Year's Day is still last year's Noel. */
export const seasonOf = (date) => (date.getMonth() < 6 ? date.getFullYear() - 1 : date.getFullYear());

// ---------- the square ----------
/** What you walk into: circles for the street's own collision grid. */
export const NOEL = {
  tree: { x: 147.6, z: 424.4, r: 1.5, h: 15 },
  cave: { x: 131.4, z: 424, r: 2 },
  santa: { x: 136.6, z: 426.8, yaw: 0.25, reach: 3.4 },
  gate: { x: 140, z: 431.6 },
  stalls: [
    { x: 127.2, z: 404, yaw: Math.PI / 2 }, { x: 127.2, z: 399.4, yaw: Math.PI / 2 },
    { x: 152.8, z: 404, yaw: -Math.PI / 2 }, { x: 152.8, z: 399.4, yaw: -Math.PI / 2 },
  ],
  snowM: 46, // the foam machines reach this far from the middle of the square
};
export const NOEL_SOLIDS = [
  ...CHOIR_SOLIDS,
  { x: NOEL.tree.x, z: NOEL.tree.z, r: NOEL.tree.r }, { x: NOEL.cave.x, z: NOEL.cave.z, r: NOEL.cave.r },
  { x: NOEL.santa.x, z: NOEL.santa.z, r: 0.6 }, ...NOEL.stalls.map((s) => ({ x: s.x, z: s.z, r: 1.35 })),
];

// ---------- presents on the roofs ----------
/**
 * One in every district. Frozen like the smash boards: an id is a row in the save. The roof must be drawn where its
 * platform is, at the spot itself (e2e v96 checks); `dx` moves the present off the middle.
 */
export const GIFTS = [
  { id: 'trung-tam', roof: 'roof-meo-hospital', hint: 'mái Bệnh Viện Mèo' },
  { id: 'khu-bu-sap', roof: 'roof-cinema-6d', hint: 'nóc rạp phim 6D' },
  { id: 'bai-bien', roof: 'roof-beach-cinema', hint: 'nóc rạp phim bãi biển' },
  { id: 'pho-dem', roof: 'roof-night-market-mall', hint: 'nóc trung tâm mua sắm Phố Đêm' },
  { id: 'dai-hoc', roof: 'roof-meo-uni-main', hint: 'mái Đại Học Mèo' },
  { id: 'sai-gon', roof: 'roof-banh-mi-sg', hint: 'mái tiệm Bánh Mì Sài Gòn' },
  { id: 'cang-meowami', roof: 'roof-harbor-cafe', hint: 'mái cà phê bến cảng' },
  { id: 'ben-giai-tri', roof: 'roof-arcade-pier', hint: 'nóc nhà trò chơi ở bến tàu' },
  { id: 'san-bay', roof: 'roof-meo-hangar', hint: 'nóc nhà chứa máy bay' },
  { id: 'san-dua', roof: 'roof-stunt-club', hint: 'nóc câu lạc bộ nhào lộn' },
  { id: 'doi-hoang-hon', roof: 'roof-acoustic-cinema', hint: 'nóc rạp hát trên Đồi Hoàng Hôn' },
  { id: 'dam-lay', roof: 'roof-moss-cabin', dx: 3.6, hint: 'mái nhà gỗ rêu ở Đầm Lầy' },
  { id: 'dao-doi', roof: 'roof-cat-lighthouse', hint: 'đỉnh Hải Đăng Mèo' },
  { id: 'ha-noi', roof: 'roof-pho-thin-hn', hint: 'chóp mái Phở Thìn, Hà Nội' },
  { id: 'hue-hoi-an', roof: 'roof-tra-cung-dinh', hint: 'chóp mái tiệm Trà Cung Đình, Huế' },
  { id: 'ha-long', roof: 'roof-resort-ti-top', hint: 'chóp mái khu nghỉ Ti Tốp, Hạ Long' },
  { id: 'sa-pa', roof: 'roof-nha-san-cat-cat', hint: 'chóp mái Nhà Sàn Cát Cát, Sa Pa' },
  { id: 'da-lat', roof: 'roof-biet-thu-hoa-dl', hint: 'chóp mái Biệt Thự Cẩm Tú Cầu, Đà Lạt' },
  { id: 'mekong', roof: 'roof-nha-co-binh-thuy', hint: 'chóp mái Nhà Cổ Bình Thủy, Miền Tây' },
  { id: 'phu-quoc', roof: 'roof-resort-hoang-hon-pq', hint: 'chóp mái Resort Hoàng Hôn, Phú Quốc' },
];
export const GIFT_RULES = {
  reach: 2.6, height: 3.4,
  cash: 100, styleCash: 50, styleS: 1.5, // straight out of the parachute pays more
  allCash: 1000,
  dropUp: 34, dropAside: 46, waitS: 3,
};

/** Every present with its place. `platforms` are the roofs. */
export function placeGifts(platforms) {
  return GIFTS.map((g) => {
    const p = platforms.find((q) => q.id === g.roof);
    return { ...g, x: (p.minX + p.maxX) / 2 + (g.dx || 0), z: (p.minZ + p.maxZ) / 2, y: p.y ?? p.y1 };
  });
}

/** The present the player touches now, or null. */
export const giftAt = (gifts, found, p) => gifts.find((g) => !found.has(g.id)
  && Math.hypot(g.x - p.x, g.z - p.z) <= GIFT_RULES.reach && Math.abs(g.y - p.y) <= GIFT_RULES.height) || null;

/** The nearest present still out there, or null when all are found. */
export function nextGift(gifts, found, at) {
  let best = null;
  for (const g of gifts) if (!found.has(g.id) && (!best || Math.hypot(g.x - at.x, g.z - at.z) < Math.hypot(best.x - at.x, best.z - at.z))) best = g;
  return best;
}

/** Where Santa lets you go: in the air, on the city's side of the present, the camera looking at it. */
export function dropPoint(g, middle = { x: 0, z: 120 }) {
  const dx = middle.x - g.x;
  const dz = middle.z - g.z;
  const len = Math.hypot(dx, dz) || 1;
  return {
    x: g.x + (dx / len) * GIFT_RULES.dropAside, z: g.z + (dz / len) * GIFT_RULES.dropAside, y: g.y + GIFT_RULES.dropUp,
    yaw: Math.atan2(dx, dz), // forward is (-sin yaw, -cos yaw)
  };
}

// ---------- the present run ----------
export const RUN = {
  stops: 8, minM: 45, maxM: 190,
  nearM: 9, footM: 4.5,     // a present is thrown from the road, no need to stop
  mps: 11, spareS: 7,       // seconds a leg adds to the clock: metres / mps + spareS
  headS: 8,                 // and a little more before the first one
  cash: 35, allCash: 250, secondCash: 5,
  twoWheels: 1.5,           // a scooter or a motorbike pays more, like in the street in December
};
const PEOPLE = ['bé Na', 'bé Tí', 'cu Bo', 'bé Mít', 'bé Su', 'cu Tèo', 'bé Bông', 'bé Gạo', 'cu Bin', 'bé Dâu'];
export const legSeconds = (m) => Math.round(m / RUN.mps + RUN.spareS);

/** Eight doors, each one a short drive from the last. `spotOf(building)` gives its curb { x, z } or null. */
export function planRun(from, buildings, spotOf, rand = Math.random) {
  const route = [];
  const used = new Set();
  let here = from;
  const people = [...PEOPLE];
  while (route.length < RUN.stops) {
    const pool = buildings.filter((b) => { const d = Math.hypot(b.x - here.x, b.z - here.z); return !used.has(b.id) && d >= RUN.minM && d <= RUN.maxM; });
    let stop = null;
    while (pool.length && !stop) {
      const [b] = pool.splice(Math.floor(rand() * pool.length) % pool.length, 1);
      used.add(b.id);
      const at = spotOf(b);
      const m = at && Math.hypot(at.x - here.x, at.z - here.z);
      if (at && m >= RUN.minM * 0.6) stop = { x: at.x, z: at.z, building: b.id, m, who: people.splice(Math.floor(rand() * people.length) % people.length, 1)[0] };
    }
    if (!stop) return [];
    route.push(stop);
    here = stop;
  }
  return route;
}

export const startRun = (route) => ({ route, i: 0, left: legSeconds(route[0].m) + RUN.headS, going: false, cash: 0 });

/** One step of the clock: 'end' when it is out. */
export function stepRun(run, dt) {
  if (!run.going) return null;
  run.left = Math.max(0, run.left - dt);
  return run.left > 0 ? null : 'end';
}

/** A present is thrown: { cash, done, bonus }. The next leg's seconds go on the clock. */
export function throwGift(run, twoWheels) {
  const cash = Math.round(RUN.cash * (twoWheels ? RUN.twoWheels : 1));
  run.i += 1;
  const done = run.i >= run.route.length;
  const bonus = done ? RUN.allCash + Math.floor(run.left) * RUN.secondCash : 0;
  if (!done) run.left += legSeconds(run.route[run.i].m);
  run.cash += cash + bonus;
  return { cash, done, bonus };
}

// ---------- midnight ----------
/** The middle of the game's night. In a room the host's clock is everyone's, so all see the same show. */
export const MIDNIGHT = { at: 0.84, until: 0.9, salvos: 9, everyS: 0.8 };
const inShow = (p) => p >= MIDNIGHT.at && p < MIDNIGHT.until;
export const strikesTwelve = (before, now) => before != null && !inShow(before) && inShow(now);

// ---------- the save ----------
export function cleanNoel(saved, year) {
  const same = saved?.year === year;
  const ids = new Set(same && Array.isArray(saved.found) ? saved.found : []);
  return { year, found: new Set(GIFTS.filter((g) => ids.has(g.id)).map((g) => g.id)), hat: saved?.hat === true, told: same && saved.told === true };
}
export const packNoel = (s) => ({ year: s.year, found: [...s.found], hat: s.hat, told: s.told });
