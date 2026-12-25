// V_112: Tết. Its days by the Vietnamese calendar, the flower street, the lion, the wishes, the red envelopes and the
// customs. Pure: no DOM, no audio, no Three.js.
import { RADIO_STATIONS } from './songs.js?v=122';

// ---------- the days ----------
/**
 * New Year's Day (mùng 1) by the VIETNAMESE calendar. A table, not the browser's lunar calendar: that one is China's,
 * an hour ahead, and it can name another day (2030: Feb 3 there, Feb 2 here). A test works the new moons out for
 * Hanoi's clock and compares. After the last row Tết comes only when the player picks it in MeoOS.
 */
export const TET_DAYS = [
  { year: 2027, month: 2, day: 6, can: 'Đinh Mùi', animal: 'goat', pet: 'con Dê' },
  { year: 2028, month: 1, day: 26, can: 'Mậu Thân', animal: 'monkey', pet: 'con Khỉ' },
  { year: 2029, month: 2, day: 13, can: 'Kỷ Dậu', animal: 'rooster', pet: 'con Gà' },
  { year: 2030, month: 2, day: 2, can: 'Canh Tuất', animal: 'dog', pet: 'con Chó' },
];
export const TET_SPAN = { before: 14, after: 14 };

/** Whole days from Tết to `date`, both by the player's own calendar (so summer time cannot lose a day). */
const daysFrom = (row, date) => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(row.year, row.month - 1, row.day)) / 864e5);

/** The Tết whose season `date` is in, or null. */
export const tetOn = (date) => TET_DAYS.find((r) => { const d = daysFrom(r, date); return d >= -TET_SPAN.before && d <= TET_SPAN.after; }) || null;

/** The Tết to dress up for: the season's, else the next one, else the last we know. */
export const tetFor = (date) => TET_DAYS.find((r) => daysFrom(r, date) <= TET_SPAN.after) || TET_DAYS.at(-1);

/** "Còn 5 ngày nữa là Tết" */
export function tetCount(date) {
  const row = tetFor(date);
  const d = daysFrom(row, date);
  if (d < 0) return `Còn ${-d} ngày nữa là Tết ${row.can}`;
  return d < 10 ? `Hôm nay mùng ${d + 1} Tết ${row.can}` : `Xuân ${row.can}`;
}

// ---------- the flower street: Nguyễn Huệ, in front of the Bitexco ----------
const HALF = Math.PI / 2;
export const TET = {
  gate: { x: 140, z: 465 },
  mascot: { x: 140, z: 470.4, r: 1.7 },
  master: { x: 129.4, z: 471.4, yaw: HALF, r: 1.1 },
  wrap: { x: 150.6, z: 472.2, yaw: -HALF, r: 1.5 },
  pot: { x: 152.2, z: 476.4, r: 1 },
  poles: [{ x: 126, z: 467.4 }, { x: 154, z: 467.4 }, { x: 126, z: 489.6 }, { x: 154, z: 489.6 }],
  mai: [{ x: 127, z: 476.6 }, { x: 127.4, z: 482 }, { x: 153, z: 481.2 }, { x: 134.6, z: 467.8 }, { x: 145.4, z: 467.8 }],
  tubs: [[134.1, 475.2], [145.9, 475.2], [146.4, 478.4], [146.6, 482.6], [143.8, 485], [136.4, 485], [148.6, 487.8], [150.8, 487.8]],
  /** Where you stand to talk to them. */
  masterStand: { x: 131.8, z: 471.4, reach: 2 },
  wrapStand: { x: 148, z: 472.2, reach: 2.2 },
  middle: { x: 140, z: 478 },
};
/** Peach blossom belongs to the north: by the bridge of the turtle's lake in Hà Nội. */
export const PEACH = { x: -142, z: 392, seeM: 110, trees: [{ x: -143.2, z: 382.6 }, { x: -143.2, z: 401.4 }, { x: -139.6, z: 379 }, { x: -139.6, z: 405 }] };

// ---------- the lion ----------
/**
 * Six posts, two rows of three. The head stands on a post of the front row, the tail on the one behind it; the lane of a
 * note is the post to hop to. The dancer looks at it from the fountain (toward +z).
 */
export const LION = {
  x: 131.4, z: 486.2, apart: 1.75, back: 1.55, high: [0.75, 1.25, 0.75],
  stand: { x: 131.4, z: 481.6, reach: 2 }, leaveM: 3.4, hopS: 0.24, lagS: 0.09, seeM: 90,
  duoCash: 150,
};
/** The dancer sees the lion's face, so a note on the left is the post on the LEFT of the screen: +x when you look to +z. */
export const postAt = (lane, row) => ({ x: LION.x + (1 - lane) * LION.apart, y: LION.high[lane], z: LION.z + row * LION.back });

/** One half of the lion between two posts, `t` seconds after its hop. `stray`: a wobble on the spot. */
export function hopAt(from, to, row, t, { stray = false, calm = false } = {}, out = {}) {
  const a = postAt(from, row);
  const b = postAt(to, row);
  const k = calm ? 1 : Math.max(0, Math.min(1, t / LION.hopS));
  out.x = a.x + (b.x - a.x) * k + (stray && !calm && t >= 0 && t < 0.35 ? Math.sin(t * 40) * 0.12 : 0);
  out.y = a.y + (b.y - a.y) * k + (calm || stray ? 0 : Math.sin(k * Math.PI) * (from === to ? 0.45 : 0.75));
  out.z = a.z;
  return out;
}

/** The drum is the tune: a low, a middle and a high skin, one for each post. Eight bars of eight notes; the patterns are our own. */
const [L, M, H] = [55, 62, 69];
const drum = (bars) => ({
  melody: bars.flatMap((b) => [...b].map((c) => ({ t: L, u: M, c: H }[c] || 0))),
  bass: bars.flatMap((b) => [...b].map((c, i) => (c === 't' || i === 0 ? 33 : c === 'u' ? 36 : 0))),
  chords: bars.map(() => [81, 88]), // two small gongs
  leadWave: 'sine', leadVol: 0.22, bassWave: 'sine', bassVol: 0.4, bassDur: 0.7, chillFeel: false,
});
const DRUMS = {
  'lan-chao': drum(['t...u...', 'c...u...', 't.t.u...', 'c.c.u...', 't...c...', 'u...t...', 't.u.c.u.', 't.......']),
  'lan-xom': drum(['t.t.c...', 'u.u.t...', 't.u.c.u.', 't..tc...', 'c.c.u.u.', 't.t.c...', 't.u.c.t.', 'u.c.t...']),
  'lan-loc': drum(['t.tuc.u.', 't.tuc...', 'c.cut.u.', 'c.cut...', 't.c.t.c.', 'u..uu...', 'tuc.tuc.', 't.c.t...']),
};
Object.assign(RADIO_STATIONS, DRUMS); // audio.startKaraoke looks here; the radio only plays its own stations by name

export const DANCES = [
  { id: 'lan-chao', emoji: '🙇', name: 'Lân chào xóm', words: ['Tùng... tùng... lân chào', 'Cắc... tùng... cúi đầu', 'Bà con ra coi lân', 'Vỗ tay cho lân nhảy', 'Chân trước qua cột', 'Chân sau theo liền', 'Tùng tùng cắc tùng', 'Tùng!'] },
  { id: 'lan-xom', emoji: '🥁', name: 'Lân quậy đầu hẻm', words: ['Tùng tùng cắc!', 'Ông Địa phe phẩy quạt', 'Bụng bự cười khà khà', 'Tùng cắc, lân lắc đầu', 'Chớp mắt, vẫy đuôi', 'Con nít chạy theo sau', 'Nhảy qua ba cây cột', 'Tùng cắc tùng!'] },
  { id: 'lan-loc', emoji: '🧧', name: 'Lân hái lộc', words: ['Lộc treo tuốt trên cao', 'Lân rướn lên coi thử', 'Đuôi giữ cho chắc nha', 'Hụt một chút thôi', 'Leo lên, leo lên', 'Há miệng ra nè', 'Đớp được rồi!', 'Lộc về cả xóm!'] },
];

/** Words between two dancers, checked by type. null: throw it away. */
export function cleanTetMsg(m) {
  if (!m || typeof m !== 'object') return null;
  if (m.k === 'in') return { k: 'in', on: m.on === 1 ? 1 : 0 };
  if (m.k === 'go') return DANCES.some((d) => d.id === m.s) && (m.v === 'easy' || m.v === 'hard') ? { k: 'go', s: m.s, v: m.v } : null;
  if (m.k === 'tap') return [0, 1, 2].includes(m.l) && [0, 1, 2].includes(m.h) ? { k: 'tap', l: m.l, h: m.h, g: m.g === 1 ? 1 : 0 } : null;
  if (m.k === 'end') return [0, 1, 2, 3].includes(m.r) ? { k: 'end', r: m.r } : null;
  return null;
}
/** Which half of the lion a tap moves (`h` of a message). */
export const HALF_OF = { head: 0, tail: 1, both: 2 };

// ---------- wishes for the neighbours ----------
export const WISHES = [
  { id: 'tho', icon: '🧓', text: 'Chúc sống lâu trăm tuổi, cười rụng răng luôn!', to: ['huu-phuoc', 'bich-lien', 'van-lanh'] },
  { id: 'hoc', icon: '📚', text: 'Chúc học một biết mười, thi đâu đậu đó!', to: ['thao-my'] },
  { id: 'ban', icon: '🏪', text: 'Chúc mua may bán đắt, khách xếp hàng dài!', to: ['hong-nhung', 'minh-khang'] },
  { id: 'khoe', icon: '💪', text: 'Chúc khỏe như trâu, việc trôi, về nhà sớm!', to: ['ngoc-han', 'duc-thinh', 'quoc-bao'] },
  { id: 'nghe', icon: '🎨', text: 'Chúc ra món nào là cả phố mê món đó!', to: ['kim-chi', 'diem-quynh'] },
  { id: 'ca', icon: '🎣', text: 'Chúc quăng câu nào là dính cá to câu đó!', to: ['tan-loc'] },
];
export const LIXI = { fitCash: 120, cash: 60, firstCash: 268, fitPoints: 3, points: 1, need: 3 };

/** Three wishes to choose from: the one made for them and two more. The same person always hears the same three. */
export function wishesFor(id) {
  const fit = WISHES.findIndex((w) => w.to.includes(id));
  if (fit < 0) return [];
  const seed = [...id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const rest = WISHES.filter((_, i) => i !== fit);
  const list = [rest[seed % rest.length], rest[(seed + 2) % rest.length]];
  list.splice(seed % 3, 0, WISHES[fit]);
  return list.map((w) => ({ id: w.id, text: `${w.icon} ${w.text}`, fit: w === WISHES[fit] }));
}

/**
 * V_115: xông đất, the first guest of the year. One neighbour asks you, another one each year. It counts from midnight
 * until the evening of the first day (parts of a day: NEIGHBOUR.parts). `fresh`: it counted a moment ago.
 */
export function firstHost(year) {
  const ids = WISHES.flatMap((w) => w.to).sort();
  return ids[((year * 5) % ids.length + ids.length) % ids.length];
}
export const firstDay = (fresh, struck, phase, midnight, evening) => struck || (fresh && (phase >= midnight || phase < evening));

// ---------- red envelopes in the city ----------
/** Frozen: an id is a row in the save. No pin: the riddle in the phone names the place in other words. */
export const ENVELOPES = [
  { id: 'rua', x: -144.6, z: 398.6, hint: 'Hồ nước nơi vua trả gươm cho rùa vàng. Tìm bên đầu cầu.' },
  { id: 'mot-cot', x: -262, z: 516, hint: 'Ngôi chùa đứng một chân giữa hồ sen.' },
  { id: 'khue-van', x: -160, z: 516, hint: 'Cái gác của học trò xưa, giờ in trên tờ một trăm ngàn.' },
  { id: 'ngo-mon', x: -44, z: 412, hint: 'Cửa chính phía nam vào hoàng thành của vua.' },
  { id: 'chua-cau', x: -44, z: 522, hint: 'Cây cầu có mái che, in trên tờ hai chục ngàn.' },
  { id: 'ben-thanh', x: 70, z: 412, hint: 'Ngôi chợ có cái đồng hồ to trên cửa.' },
  { id: 'landmark', x: 70, z: 530, hint: 'Tòa nhà cao nhất nước, tám mươi mốt tầng.' },
  { id: 'duc-ba', x: 128, z: 384, hint: 'Nhà thờ gạch đỏ có hai tháp chuông.' },
  { id: 'khach-san', x: 44, z: -26, hint: 'Khách sạn mang tên loài mèo, ngay giữa phố.' },
  { id: 'thien-van', x: -240, z: -76, hint: 'Trên đồi, chỗ người ta ngắm sao qua ống kính.' },
  { id: 'san-bay', x: -20, z: -233.6, hint: 'Chỗ cả nhà đứng đợi người thân bay về ăn Tết.' },
  { id: 'du-quay', x: 262, z: -112, hint: 'Bánh xe khổng lồ quay hoài mà không đi đâu.' },
];
export const ENVELOPE = { cash: 68, allCash: 868, nearM: 1.9, seeM: 60 }; // 6 and 8 are the lucky ones

export const envelopeAt = (found, p) => ENVELOPES.find((e) => !found.has(e.id) && Math.hypot(e.x - p.x, e.z - p.z) < ENVELOPE.nearM && Math.abs(p.y || 0) < 3) || null;
export const nextEnvelope = (found, p) => ENVELOPES.filter((e) => !found.has(e.id)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null;

// ---------- the word master ----------
export const WORDS = [
  { id: 'phuc', word: 'PHÚC', says: 'nhiều điều tốt lành đến nhà' },
  { id: 'loc', word: 'LỘC', says: 'làm ăn có của ăn của để' },
  { id: 'tho', word: 'THỌ', says: 'sống lâu và khỏe mạnh' },
  { id: 'an', word: 'AN', says: 'cả nhà bình yên' },
  { id: 'tam', word: 'TÂM', says: 'giữ lòng mình tử tế' },
  { id: 'hoc', word: 'HỌC', says: 'chăm chỉ, ham hiểu biết' },
];
/** Three words on the table: those you do not have come first. */
export function wordsFor(have) {
  const fresh = WORDS.filter((w) => !have.has(w.id));
  return [...fresh, ...WORDS.filter((w) => have.has(w.id))].slice(0, 3);
}

// ---------- leaves to sweep ----------
export const LEAVES = [
  [131.6, 476.4], [134.2, 484], [139.6, 487], [146, 487], [149.8, 480.6], [147.8, 468.2], [133.2, 469.6], [131, 467.6],
].map(([x, z], i) => ({ id: i, x, z }));
export const SWEEP = { nearM: 1.5, cash: 100 };

// ---------- the customs ----------
/** `how`: what to do for it here. `why`: one line that says what it is for. */
export const CUSTOMS = [
  { id: 'quet', icon: '🧹', name: 'Quét lá trên phố hoa', how: 'Đi qua 8 đống lá khô trên phố hoa', why: 'Quét trước giao thừa là đuổi xui năm cũ. Mùng một thì cất chổi, sợ quét mất lộc.' },
  { id: 'chuc', icon: '💬', name: 'Chúc Tết ba hàng xóm', how: 'Gặp hàng xóm có tên trên phố rồi bắt chuyện', why: 'Gặp nhau đầu năm, câu chúc đi trước, bao lì xì theo sau.' },
  { id: 'xong', icon: '🚪', name: 'Xông đất', how: 'Coi giao thừa ở phố hoa, rồi tới chúc nhà đã nhờ bạn', why: 'Người xưa tin rằng ai bước vô nhà đầu tiên sau giao thừa sẽ đem vận may cả năm cho nhà đó.' },
  { id: 'goi', icon: '🟩', name: 'Gói bánh chưng', how: 'Quầy bánh trên phố hoa, làm xong một cái', why: 'Bánh chưng vuông của miền Bắc, bánh tét tròn dài của miền Nam. Nồi bánh sôi suốt đêm.' },
  { id: 'chu', icon: '🖌️', name: 'Xin chữ ông đồ', how: 'Ông đồ ngồi chiếu trên phố hoa', why: 'Đầu năm xin một chữ hay, treo trong nhà nhìn cả năm.' },
  { id: 'anh', icon: '📸', name: 'Chụp ảnh cả nhà', how: 'Mở máy ảnh, gọi cả xóm vào chụp chung', why: 'Tết là lúc cả nhà về đủ, nên phải có một tấm chung.' },
];
export const CUSTOM_CASH = 150;

export const customsDone = (s) => CUSTOMS.filter((c) => ({
  quet: s.swept.size >= LEAVES.length, chuc: s.wished.size >= LIXI.need, goi: s.wrapped, chu: s.asked, anh: s.photo, xong: s.first,
}[c.id])).map((c) => c.id);

// ---------- midnight ----------
/** Seconds left to midnight, 10 to 1, or 0. `daySec`: how long the game's day is. */
export function countdown(phase, at, daySec) {
  const left = (at - phase) * daySec;
  return left > 0 && left <= 10 ? Math.ceil(left) : 0;
}
/** Over the water east of the street, as the city does it every year. */
export const SKY = { x: 214, z: 474, apart: 9, y: 3, salvos: 12, everyS: 0.75 };

// ---------- the save ----------
const some = (v, ids) => new Set((Array.isArray(v) ? v : []).filter((id) => ids.has(id)));
const KNOWN = {
  found: new Set(ENVELOPES.map((e) => e.id)), wished: new Set(WISHES.flatMap((w) => w.to)), swept: new Set(LEAVES.map((l) => l.id)), words: new Set(WORDS.map((w) => w.id)),
};
/** A new Tết starts a new save. Only the words you were given and the best cake shift stay. */
export function cleanTet(saved, year) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const same = s.year === year;
  return {
    year, found: some(same && s.found, KNOWN.found), wished: some(same && s.wished, KNOWN.wished), swept: some(same && s.swept, KNOWN.swept),
    words: some(s.words, KNOWN.words), paid: some(same && s.paid, new Set(CUSTOMS.map((c) => c.id))),
    wrapped: same && s.wrapped === true, photo: same && s.photo === true, asked: same && s.asked === true, told: same && s.told === true, first: same && s.first === true,
    cake: Number.isInteger(s.cake) ? Math.max(0, Math.min(3, s.cake)) : 0,
  };
}
export const packTet = (s) => ({ ...s, found: [...s.found], wished: [...s.wished], swept: [...s.swept], words: [...s.words], paid: [...s.paid] });

/** What you walk into on the flower street: circles for the street's collision grid. */
export const TET_SOLIDS = [
  TET.mascot, TET.master, TET.wrap, TET.pot, ...TET.poles.map((p) => ({ ...p, r: 0.2 })), ...TET.mai.map((p) => ({ ...p, r: 0.75 })),
  ...TET.tubs.map(([x, z]) => ({ x, z, r: 0.5 })), ...[0, 1].flatMap((row) => [0, 1, 2].map((l) => ({ ...postAt(l, row), r: 0.45 }))),
].map(({ x, z, r }) => ({ x, z, r }));
/**
 * V_113: the people on the street (world3d-strollers.js). `solids`: what they walk around besides TET_SOLIDS. `seats`: where they
 * stand to watch the lion, never between it and the dancer's camera.
 */
export const TET_CROWD = {
  n: { laptop: 14, phone: 8 }, floor: 0.17, seeM: 95, box: [125.4, 154.6, 466, 491.4],
  spots: [
    [143.2, 466.2], [137, 467.4], [143, 467.4], [135, 470.4], [145, 470.4], [130, 469], [132.4, 468.8], [131.8, 473.4], [140, 473], [148.4, 474.2], [150.4, 468.8], [133.2, 478.6], [145.2, 473.4], [148.9, 484.4], [140, 485.6],
    [141.4, 488.6], [149, 476.8], [127.6, 485], [152.4, 478.4], [133.6, 483.4], [130.6, 477.6], [128.3, 490.2],
  ],
  solids: [
    { x: 140, z: 466, r: 1.2 }, { x: 140, z: 479, r: 5.1 }, // the smash board at the gate, the fountain
    { x: 129, z: 479, r: 0.9 }, { x: 151, z: 479, r: 0.9 }, ...[136.7, 137.7, 142.3, 143.3].map((x) => ({ x, z: 470.9, r: 0.6 })), { x: 134, z: 465, r: 1.2 }, { x: 146, z: 465, r: 1.2 },
    ...[135.2, 136.6, 138, 142, 143.4, 144.8].map((x) => ({ x, z: 490.6, r: 0.6 })), { x: 134, z: 488.5, r: 0.5 }, { x: 146, z: 488.5, r: 0.5 }, { x: 135.4, z: 487.8, r: 1 },
  ],
  seats: [[127.8, 483.4], [127.2, 484.8], [127.2, 486.4], [127.6, 488], [129.6, 490.3], [131.2, 490.5], [132.8, 490.2], [135.4, 483.6]].map(([x, z]) => ({ x, z })),
};
export const PEACH_SOLIDS = PEACH.trees.map((p) => ({ ...p, r: 0.75 }));
