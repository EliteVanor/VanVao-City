// V_116: a home of your own. Which houses are for sale, the 24 pieces, where they stand, and what a friend's home may
// look like when it comes in over co-op. Pure rules: no DOM, no Three.js. A floor is a grid of 12 spots, one piece each,
// so pieces never overlap and there is always a way between them.
import { Builder, INK, ROOM, WHITE, WOOD, WOOD_D, placeAllStairs, resolveInteriorMove, seedFromId } from './world3d-interior-logic.js?v=122';
import { ALBUM } from './world3d-album-logic.js?v=122';
import { ENDINGS } from './world3d-story-logic.js?v=122';

export const HOME = {
  spots: 12, // on one floor
  cols: [-8.5, -3.3, 3.3, 8.5], rows: [-6.9, -2.7, 1.4], // the middle stays free: the way from the door
  half: 1.6, // a piece keeps this close to the middle of its spot
  maxStore: 99,
  stylePrice: 150,
  bytes: 2048, // the longest layout message
  sendS: 0.8, // changes are gathered this long before friends hear of them
};

/** The houses for sale. `floors`: as many as the building has (a test compares them). */
export const HOMES = [
  { id: 'pink-house', icon: '🏠', name: 'Nhà Hồng', where: 'giữa phố, 1 tầng', floors: 1, price: 1200 },
  { id: 'south-villa', icon: '🏖️', name: 'Biệt thự Đảo Nam', where: 'sát biển, 2 tầng', floors: 2, price: 4500 },
  { id: 'hilltop-mansion', icon: '🏰', name: 'Dinh thự Hoàng Hôn', where: 'trên đồi, 2 tầng', floors: 2, price: 9000 },
];
const HOME_BY_ID = new Map(HOMES.map((h) => [h.id, h]));
export const homeById = (id) => HOME_BY_ID.get(id) || null;
export const homeSpots = (id) => HOME.spots * (HOME_BY_ID.get(id)?.floors || 0);

/** Wall and floor colours: names of the rooms' own palettes (buildInteriorRoom3D). */
export const STYLES = [
  { id: 'home', name: 'Kem dâu', swatch: ['#e8f3ff', '#f5dec0', '#ff9ebb'] },
  { id: 'cafe', name: 'Cam đào', swatch: ['#ffe0c8', '#fff3db', '#ff9ebb'] },
  { id: 'clinic', name: 'Bạc hà', swatch: ['#d6f7ec', '#eefcf7', '#5cd6ff'] },
  { id: 'beach', name: 'Bãi biển', swatch: ['#b8f2eb', '#ffe8a3', '#ff944d'] },
  { id: 'office', name: 'Trời xanh', swatch: ['#dceeff', '#e6eef5', '#4da6ff'] },
  { id: 'rooftop_lounge', name: 'Đêm tím', swatch: ['#2c2547', '#3b3252', '#ff7eb6'] },
];

const books = ['#ff5d73', '#ffb36b', '#ffe14d', '#7cff6b', '#4da6ff', '#b892ff'];
/** Stand in front of it and press F. */
const use = (L, act, z = 0.95, x = 0) => { L.spot('use', x, z, Math.PI, 0); L.spots[L.spots.length - 1].act = act; };
const piece = (id, icon, name, price, build, more = {}) => ({ id, icon, name, price, build, ...more });

/**
 * A piece stands around (0, 0) and faces the door (+z). `L` is the rooms' own furniture builder, `v` a number with it:
 * how many fish, how many cups, which picture. `line`: what happens when you use it. `max`: on one floor (each has a sign of its own).
 */
export const PIECES = [
  piece('sofa', '🛋️', 'Ghế sofa', 120, (L) => { L.rug(0, 0.4, 3.1, 2.3, '#ffd6e4'); L.sofa(0, -0.75, 2.6, '#ff8fab'); L.box(0, 0, 0.65, 1.3, 0.4, 0.6, WOOD); L.collide(0, 0.65, 1.3, 0.6); }),
  piece('ghe', '💺', 'Ghế bành', 90, (L) => { L.rug(0, 0, 2.2, 2.2, '#cfeaff'); L.armchair(-0.3, -0.2, '#4da6ff'); L.cyl(0.75, 0, -0.1, 0.32, 0.55, WOOD); L.box(0.75, 0.55, -0.1, 0.2, 0.2, 0.2, '#ff5d73', 0.4, true); L.collide(0.75, -0.1, 0.6, 0.6); }),
  piece('ban-an', '🍽️', 'Bàn ăn', 150, (L) => { L.table(0, 0, 1.6, 1.1, WOOD, 0.8, 'sides', '#ffb36b'); L.cyl(0, 0.8, 0, 0.3, 0.12, WHITE); L.box(0, 0.92, 0, 0.3, 0.14, 0.3, '#ff944d', 0.5); }),
  piece('ban-nhua', '🍜', 'Bàn nhựa vỉa hè', 60, (L) => { L.lowSet(0, 0); L.cyl(0, 0.48, 0, 0.2, 0.14, WHITE); }),
  piece('tra', '🍵', 'Góc trà', 110, (L) => { L.rug(0, 0, 2.9, 2.6, '#c9efb5'); L.box(0, 0, 0, 1.2, 0.32, 0.8, WOOD_D); L.cyl(0, 0.32, 0, 0.16, 0.2, '#5a8f6a'); for (const s of [-1, 1]) { L.cyl(s * 0.35, 0.32, 0.1, 0.07, 0.09, WHITE, true); L.cushion(s * 1.05, 0, '#ff9ebb', -s * Math.PI / 2); } L.collide(0, 0, 1.2, 0.8); }),
  piece('giuong', '🛏️', 'Giường êm', 250, (L) => { L.rug(0, 0.3, 3, 2.6, '#e6dcff'); L.bed(0, -0.25, '#b892ff', WHITE, true, 2.4, 1.8); L.box(1.3, 0, -1.15, 0.5, 0.5, 0.45, WOOD); L.glowBox(1.3, 0.55, -1.15, 0.26, 0.3, 0.26, '#ffe89c'); L.collide(1.3, -1.15, 0.5, 0.45); }),
  piece('du', '🏖️', 'Ghế nằm dưới dù', 130, (L) => { L.box(0, 0, 0, 3, 0.03, 2.8, '#ffe8a3'); L.lounger(-0.35, 0, '#ff944d'); L.cyl(0.85, 0, -0.5, 0.05, 2.3, WHITE); L.cyl(0.85, 2.2, -0.5, 1.05, 0.1, '#ff5d73'); L.cyl(0.85, 2.3, -0.5, 0.65, 0.14, WHITE); L.collide(0.85, -0.5, 0.2, 0.2); }),
  piece('ban-hoc', '🖥️', 'Bàn máy tính', 200, (L) => { L.desk(0, 0.5, WOOD); }),
  piece('sach', '📚', 'Tủ sách', 160, (L) => {
    L.box(0, 0, -1.2, 2.4, 2.5, 0.12, WOOD_D);
    for (const s of [-1, 1]) L.box(s * 1.18, 0, -0.95, 0.1, 2.5, 0.6, WOOD);
    for (let r = 0; r < 4; r++) {
      L.box(0, 0.1 + r * 0.62, -0.95, 2.3, 0.07, 0.6, WOOD);
      for (let i = 0; i < 7; i++) if ((r * 3 + i) % 6 !== 5) L.box(-0.95 + i * 0.31, 0.17 + r * 0.62, -0.9, 0.22, 0.32 + ((i * 7 + r) % 3) * 0.06, 0.38, books[(r * 2 + i) % 6], 0, i % 2 === 1);
    }
    L.collide(0, -0.98, 2.46, 0.62);
    use(L, 'sach', 0);
  }, { line: 'Đọc một chương rồi nghỉ mắt.' }),
  piece('tu', '👗', 'Tủ quần áo', 180, (L) => { L.cabinet(0, -0.95, 2, 2.5, 0.8, '#ffb3c7'); L.box(0, 2.5, -0.95, 2.1, 0.1, 0.9, WHITE); use(L, 'tu', 0.05); }, { line: 'Bộ nào cũng hợp với bạn.' }),
  piece('tivi', '📺', 'Tivi lớn', 300, (L) => { L.box(0, 0, -1.05, 2.6, 0.5, 0.6, WOOD); L.box(0, 0.6, -1.1, 2.3, 1.35, 0.1, INK); L.glowBox(0, 0.68, -1.03, 2.14, 1.19, 0.03, '#8fd3ff'); L.glowBox(-0.4, 0.85, -1.01, 0.7, 0.5, 0.02, '#ffe14d'); L.glowBox(0.5, 0.95, -1.01, 0.5, 0.5, 0.02, '#ff7eb6'); L.collide(0, -1.05, 2.6, 0.6); use(L, 'tivi', 0.1); }, { line: 'Tối nay chiếu phim mèo.' }),
  piece('tu-lanh', '🧊', 'Tủ lạnh', 200, (L) => { L.box(0, 0, -0.95, 1.1, 2.2, 0.85, '#bfe9ff'); L.box(0, 1.4, -0.52, 1.0, 0.04, 0.03, INK); L.box(0.36, 0.8, -0.5, 0.06, 0.45, 0.06, INK); L.box(0.36, 1.55, -0.5, 0.06, 0.35, 0.06, INK); L.box(-0.2, 1.7, -0.51, 0.2, 0.2, 0.03, '#ffe14d', 0, true); L.collide(0, -0.95, 1.1, 0.85); use(L, 'tu-lanh', 0.05); }, { line: 'Còn một hũ sữa chua. May ghê!' }),
  piece('bep', '🍳', 'Bếp nhà', 350, (L) => {
    L.box(0, 0, -0.95, 2.8, 0.95, 0.8, '#7ce8c8'); L.box(0, 0.95, -0.95, 2.9, 0.08, 0.9, WHITE);
    L.box(-0.8, 1.03, -0.95, 0.8, 0.05, 0.6, INK); L.cyl(-0.98, 1.08, -0.95, 0.2, 0.2, '#ff5d73'); L.glowBox(-0.62, 1.08, -0.95, 0.2, 0.03, 0.2, '#ff944d');
    L.box(0.75, 1.0, -0.95, 0.7, 0.06, 0.5, '#b8c2cc'); L.box(0, 2.1, -1.2, 2.8, 0.6, 0.35, '#7ce8c8'); L.box(0, 1.03, -1.33, 2.8, 1.1, 0.06, WHITE);
    L.collide(0, -0.95, 2.9, 0.9); use(L, 'bep', 0.05);
  }, { line: 'Nồi canh sôi rồi, thơm quá!' }),
  piece('cay', '🪴', 'Góc cây xanh', 50, (L) => { L.plant(0, -0.4, true); L.plant(-0.95, 0.25); L.plant(0.95, 0.25); }),
  piece('den', '💡', 'Đèn đứng', 50, (L) => { L.rug(0, 0, 1.8, 1.8, '#fff0c2'); L.lamp(0, 0); L.collide(0, 0, 0.4, 0.4); }),
  piece('mai', '🌼', 'Chậu mai vàng', 120, (L) => {
    L.cyl(0, 0, 0, 0.55, 0.6, '#c0563f'); L.cyl(0, 0.55, 0, 0.09, 1.1, WOOD_D);
    for (const [x, y, z, r] of [[-0.5, 1.45, 0, 0.3], [0.5, 1.6, 0.1, 0.3], [0, 2.15, -0.1, 0.34], [0.15, 1.45, 0.5, 0.26], [-0.1, 1.6, -0.55, 0.3], [-0.35, 1.9, 0.2, 0.3], [0.35, 2.0, -0.2, 0.26], [0.1, 1.85, 0.3, 0.3], [-0.55, 1.75, -0.2, 0.22], [0.6, 1.9, 0.2, 0.2]]) { L.box(x, y, z, r, r * 0.9, r, r > 0.27 ? '#ffe14d' : '#ffb800', x * 5 + z); L.box(x / 2, (y + 1.5) / 2 - 0.1, z / 2, 0.07, y - 1.35, 0.07, WOOD_D, 0, true); }
    L.box(0.3, 1.35, 0.45, 0.05, 0.4, 0.05, '#ff3b4e', 0, true); L.collide(0, 0, 1, 1);
  }),
  piece('game', '🕹️', 'Máy điện tử', 600, (L) => { L.machine(-0.55, -0.9, '#ff4fd8'); L.machine(0.6, -0.9, '#4d5dff', '#ffe14d'); use(L, 'game', 0.1); }, { line: 'Phá kỷ lục cũ rồi!' }),
  piece('dan', '🎹', 'Đàn piano', 700, (L) => {
    L.box(0, 0, -0.85, 2.2, 1.2, 0.6, '#3b3550'); L.box(0, 0.75, -0.45, 2.2, 0.12, 0.5, '#3b3550'); L.box(0, 0.87, -0.42, 2, 0.05, 0.36, WHITE);
    for (let i = 0; i < 7; i++) L.box(-0.84 + i * 0.28, 0.92, -0.5, 0.1, 0.04, 0.2, INK, 0, true);
    L.collide(0, -0.72, 2.2, 0.95); L.bench(0, 0.35, 1.1, WOOD, Math.PI); use(L, 'dan', 0.95, 0.9);
  }, { line: 'Một khúc nhỏ, cả xóm im nghe.' }),
  piece('loa', '🔊', 'Loa kẹo kéo', 450, (L) => { for (const s of [-1, 1]) { L.box(s * 0.8, 0, -0.7, 0.8, 1.7, 0.7, INK); L.glowBox(s * 0.8, 1.05, -0.34, 0.44, 0.44, 0.03, '#ff7eb6'); L.glowBox(s * 0.8, 0.25, -0.34, 0.58, 0.58, 0.03, '#4df5ff'); L.collide(s * 0.8, -0.7, 0.8, 0.7); } use(L, 'loa', 0.3); }, { line: 'Mở nhỏ thôi, hàng xóm ngủ rồi!' }),
  piece('be-ca', '🐠', 'Bể cá', 400, (L, v) => {
    L.box(0, 0, -0.6, 2.4, 0.7, 0.9, WOOD); L.box(0, 0.7, -0.6, 2.4, 0.12, 0.9, '#ffe8a3'); L.glowBox(0, 0.82, -0.6, 2.3, 1.1, 0.8, '#bfe9ff');
    for (let i = 0; i < Math.min(12, v); i++) { const x = -0.95 + (i % 4) * 0.62; const y = 1.0 + Math.floor(i / 4) * 0.3; L.box(x, y, -0.45 - (i % 3) * 0.15, 0.24, 0.13, 0.07, books[i % 6]); L.box(x - 0.16, y + 0.01, -0.45 - (i % 3) * 0.15, 0.08, 0.16, 0.05, books[(i + 1) % 6], 0, true); }
    L.cyl(-0.9, 0.82, -0.8, 0.05, 0.6, '#5bbf5a'); L.cyl(0.95, 0.82, -0.75, 0.05, 0.45, '#7ad66a'); L.box(0, 1.92, -0.6, 2.4, 0.08, 0.9, INK);
    L.collide(0, -0.6, 2.4, 0.9); use(L, 'be-ca', 0.4);
  }, { count: true, line: 'Mỗi loài cá bạn câu được có một con ở đây.' }),
  piece('cup', '🏆', 'Kệ cúp', 200, (L, v) => {
    L.box(0, 0, -1, 2.4, 0.9, 0.6, WOOD); L.box(0, 1.55, -1.05, 2.4, 0.08, 0.5, WOOD); L.box(0, 0, -1.3, 2.4, 2.5, 0.08, WOOD_D);
    for (let i = 0; i < Math.min(8, Math.ceil(v / 6)); i++) { const x = -0.9 + (i % 4) * 0.6; const y = i < 4 ? 0.9 : 1.63; const c = ['#ffd23f', '#dfe6ee', '#e09a5b'][i % 3]; L.box(x, y, -1, 0.24, 0.1, 0.24, INK); L.cyl(x, y + 0.1, -1, 0.05, 0.14, c); L.cyl(x, y + 0.22, -1, 0.15, 0.24, c); }
    L.collide(0, -1.05, 2.4, 0.7); use(L, 'cup', 0);
  }, { count: true, line: 'Cứ 6 ngôi sao thử thách là thêm một chiếc cúp.' }),
  piece('anh', '🖼️', 'Giá ảnh album', 80, (L, v) => {
    for (const s of [-1, 1]) L.box(s * 0.75, 0, -0.35, 0.1, 2.6, 0.1, WOOD_D);
    L.box(0, 1.0, -0.33, 2.3, 1.38, 0.1, WOOD); L.box(0, 1.08, -0.27, 2.12, 1.2, 0.03, '#8fd3ff'); L.box(0, 1.08, -0.26, 2.12, 0.42, 0.03, '#9be077'); L.rod(0.55, 1.95, -0.26, 0.18, 0.05, '#ffe14d', 'z');
    const e = ALBUM[v] || ALBUM[0];
    L.picture = { id: e.id, x: 0, y: 1.68, z: -0.24, w: 2.12, h: 1.2, rot: 0 };
    L.sign(`${e.icon} ${e.name}`, 0, 0.75, -0.3, 1.9, 0.4, '#fffdf5'); L.collide(0, -0.35, 2.3, 0.3); use(L, 'anh', 0.75);
  }, { pick: 'album', max: 3, line: 'Tấm này chụp hôm đó vui ghê.' }),
  piece('qua', '🎁', 'Quà của hàng xóm', 0, (L, v) => {
    const e = ENDINGS[v] || ENDINGS[0];
    L.cyl(0, 0, -0.3, 0.75, 0.2, WHITE); L.cyl(0, 0.2, -0.3, 0.55, 0.6, '#ffb3c7'); L.glowBox(0, 0.8, -0.3, 0.75, 0.75, 0.75, '#dff6ff');
    L.box(0, 0.82, -0.3, 0.36, 0.36, 0.36, '#ff5d73', 0.5); L.box(0, 1.18, -0.3, 0.4, 0.08, 0.1, '#ffe14d', 0.5);
    L.sign(`${e.icon} ${e.name}`, 0, 1.9, -0.3, 1.9, 0.42, '#ffe14d'); L.collide(0, -0.3, 1.4, 1.4); use(L, 'qua', 0.95);
  }, { pick: 'gifts', max: 3, line: 'Nhớ người tặng quá.' }),
  piece('nha-meo', '🐈', 'Nhà mèo', 250, (L) => {
    L.box(0, 0, -0.4, 1.3, 0.9, 1.0, '#ffb36b'); L.box(0, 0.12, 0.105, 0.55, 0.55, 0.03, INK); L.box(-0.36, 0.9, -0.4, 0.82, 0.1, 1.1, '#ff5d73'); L.box(0.36, 0.9, -0.4, 0.82, 0.1, 1.1, '#ff5d73');
    for (const s of [-1, 1]) L.box(s * 0.45, 1.0, -0.1, 0.28, 0.28, 0.12, '#ff5d73', 0, true);
    L.cyl(1.1, 0, 0.3, 0.2, 0.1, '#4da6ff'); L.box(-1.05, 0, -0.4, 0.4, 1.4, 0.4, '#f5dec0'); L.box(-1.05, 1.4, -0.4, 0.7, 0.1, 0.7, '#7ce8c8');
    L.collide(-0.2, -0.4, 2.1, 1.05); L.cat = { x: 0.2, z: 0.75 };
  }, { max: 1 }),
];
const PIECE = new Map(PIECES.map((p) => [p.id, p]));
export const pieceById = (id) => PIECE.get(id) || null;
/** What a piece with a choice can show: how many there are. */
const CHOICES = new Map([['album', ALBUM.length], ['gifts', ENDINGS.length]]);

// ---------- one home: { style, cells: Map(spot -> { id, rot, v }) } ----------

const whole = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const newHome = () => ({ style: 0, cells: new Map() });
/** The way a piece faces when you put it down: into the room, its back to the nearest wall. */
export const restRot = (cell) => { const c = cell % 4; return Math.floor((cell % HOME.spots) / 4) === 0 ? 0 : c === 0 ? 1 : c === 3 ? 3 : 0; };
const countOn = (cells, id, floor, but = -1) => { let n = 0; for (const [c, p] of cells) if (c !== but && p.id === id && Math.floor(c / HOME.spots) === floor) n++; return n; };

/** A list of [spot, id, rotation, number], whoever wrote it: what makes sense stays, the rest is dropped piece by piece. */
function cleanCells(list, spots) {
  const cells = new Map();
  for (const row of Array.isArray(list) ? list.slice(0, spots) : []) {
    if (!Array.isArray(row)) continue;
    const cell = whole(row[0], spots - 1);
    const p = typeof row[1] === 'string' ? PIECE.get(row[1]) : null;
    if (cell === null || !p || cells.has(cell) || (p.max && countOn(cells, p.id, Math.floor(cell / HOME.spots)) >= p.max)) continue;
    cells.set(cell, { id: p.id, rot: whole(row[2], 3) ?? 0, v: whole(row[3], p.pick ? CHOICES.get(p.pick) - 1 : 99) ?? 0 });
  }
  return cells;
}
const packCells = (cells) => [...cells].map(([c, p]) => (p.v ? [c, p.id, p.rot, p.v] : [c, p.id, p.rot]));
const cleanHome = (h) => ({ style: whole(h.s, STYLES.length - 1) ?? 0, cells: cleanCells(h.f, homeSpots(h.id)) });

/** A saved book: { homes: Map(id -> home), store: Map(piece -> how many are put away) }. */
export function cleanHomeBook(saved) {
  const book = { homes: new Map(), store: new Map() };
  for (const h of Array.isArray(saved?.homes) ? saved.homes : []) if (h && HOME_BY_ID.has(h.id) && !book.homes.has(h.id)) book.homes.set(h.id, cleanHome(h));
  for (const row of Array.isArray(saved?.store) ? saved.store : []) {
    const n = Array.isArray(row) ? whole(row[1], HOME.maxStore) : null;
    if (n && typeof row[0] === 'string' && PIECE.has(row[0])) book.store.set(row[0], n);
  }
  return book;
}
const packHomes = (homes) => [...homes].map(([id, h]) => ({ id, s: h.style, f: packCells(h.cells) }));
export const packHomeBook = (b) => ({ homes: packHomes(b.homes), store: [...b.store] });

/** Co-op: every home of one friend, or null when the message is none. */
export function cleanHomeMsg(m) {
  if (!m || typeof m !== 'object' || !Array.isArray(m.h)) return null;
  const homes = new Map();
  for (const h of m.h.slice(0, HOMES.length)) if (h && HOME_BY_ID.has(h.id) && !homes.has(h.id)) homes.set(h.id, cleanHome(h));
  return homes;
}
export const packHomeMsg = (homes) => ({ h: packHomes(homes) });

/** Short name for a player in a room id: friends see each other only when they stand in the same person's home. */
export const homeTag = (peerId) => seedFromId(String(peerId || 'me')).toString(36);

/**
 * Whose home is behind this door? A friend who is in there now comes first (that is what a visit is), then your own,
 * then any friend's. Null: the house is still for sale. `inside`: ids of friends in there, by whose home they are in.
 */
export function homeOwner(id, { mine, friends, inside = [] }) {
  const host = inside.find((pid) => (pid === 'me' ? mine.has(id) : friends.get(pid)?.has(id)));
  if (host) return host;
  if (mine.has(id)) return 'me';
  for (const [pid, homes] of friends) if (homes.has(id)) return pid;
  return null;
}

// ---------- buying, putting down, putting away ----------

const no = (why, price = 0) => ({ ok: false, why, price });
/** What `have` can a piece show next, after `v`? `have`: Map(kind -> list of numbers the player owns). */
const nextChoice = (p, have, v) => { const all = have.get(p.pick) || []; return all.length ? all.find((n) => n > v) ?? all[0] : null; };

/**
 * One wish: { act: 'buy' | 'put' | 'turn' | 'away' | 'next' | 'move' | 'style', id: house, cell, piece, to, style }.
 * Changes the book and answers { ok: true, price }, or { ok: false, why } and changes nothing.
 */
export function homeDo(book, { act, id, cell, piece: pid, to, style }, { cash, have = new Map() }) {
  const def = HOME_BY_ID.get(id);
  if (!def) return no('none');
  const spots = homeSpots(id);
  const home = book.homes.get(id);
  if (act === 'buy') {
    if (home) return no('same');
    if (cash < def.price) return no('cash', def.price);
    book.homes.set(id, newHome());
    return { ok: true, price: def.price };
  }
  if (!home) return no('none');
  if (act === 'style') {
    if (whole(style, STYLES.length - 1) === null || style === home.style) return no('same');
    if (cash < HOME.stylePrice) return no('cash', HOME.stylePrice);
    home.style = style;
    return { ok: true, price: HOME.stylePrice };
  }
  if (whole(cell, spots - 1) === null) return no('none');
  const { cells } = home;
  const here = cells.get(cell);
  const floor = Math.floor(cell / HOME.spots);
  if (act === 'put') {
    const p = PIECE.get(pid);
    if (!p) return no('none');
    if (here?.id === pid) return no('same');
    if (p.max && countOn(cells, pid, floor, cell) >= p.max) return no('max');
    const v = p.pick ? nextChoice(p, have, -1) : 0;
    if (v === null) return no(p.pick);
    const kept = book.store.get(pid) || 0;
    if (!kept && cash < p.price) return no('cash', p.price);
    if (here) keep(book, here.id);
    if (kept > 1) book.store.set(pid, kept - 1); else book.store.delete(pid);
    cells.set(cell, { id: pid, rot: here ? here.rot : restRot(cell), v });
    return { ok: true, price: kept ? 0 : p.price };
  }
  if (!here) return no('none');
  if (act === 'turn') here.rot = (here.rot + 1) % 4;
  else if (act === 'away') { keep(book, here.id); cells.delete(cell); }
  else if (act === 'next') {
    const v = PIECE.get(here.id).pick ? nextChoice(PIECE.get(here.id), have, here.v) : null;
    if (v === null || v === here.v) return no('same');
    here.v = v;
  } else if (act === 'move') {
    if (whole(to, spots - 1) === null || to === cell) return no('none');
    const there = cells.get(to);
    const max = (p, c) => p && PIECE.get(p.id).max && Math.floor(c / HOME.spots) !== Math.floor((c === to ? cell : to) / HOME.spots) && countOn(cells, p.id, Math.floor(c / HOME.spots)) >= PIECE.get(p.id).max;
    if (max(here, to) || max(there, cell)) return no('max');
    cells.set(to, here);
    if (there) cells.set(cell, there); else cells.delete(cell);
  } else return no('none');
  return { ok: true, price: 0 };
}
const keep = (book, id) => book.store.set(id, Math.min(HOME.maxStore, (book.store.get(id) || 0) + 1));

// ---------- the room ----------

export const cellAt = (cell) => ({ x: HOME.cols[cell % 4], z: HOME.rows[Math.floor((cell % HOME.spots) / 4)] });

const turn = (x, z, a) => { const c = Math.round(Math.cos(a)); const s = Math.round(Math.sin(a)); return [x * c + z * s, z * c - x * s]; };

/** One piece as furniture data around (0, 0), before it is turned and moved. */
export function pieceParts(id, v = 0) {
  const L = new Builder(seedFromId(id));
  PIECE.get(id).build(L, v);
  return L;
}

/**
 * One floor of a home, in the format of interiorLayout(). `edit`: -1, or the chosen spot while the owner moves things about
 * (free spots then show as mats).
 */
export function homeLayout(b, home, floor = 1, { lite = false, edit = -1 } = {}) {
  const total = homeById(b.id).floors;
  const f = Math.max(1, Math.min(total, floor | 0));
  const L = new Builder(seedFromId(b.id) + f);
  L.pictures = [];
  L.cat = null;
  for (const side of [-1, 1]) for (const z of f === 1 ? [-4.8, -0.6] : [-0.6]) L.window(side, z, 2.5, 2.2, 1.5);
  L.rug(0, 5.4, 2.4, 1.4, STYLES[home.style].swatch[2]);
  for (let i = 0; i < HOME.spots; i++) {
    const cell = (f - 1) * HOME.spots + i;
    const at = cellAt(cell);
    const p = home.cells.get(cell);
    if (edit >= 0 && (cell === edit || !p)) L.box(at.x, 0, at.z, 3.1, 0.02, 3.1, cell === edit ? '#ffe14d' : '#ffffff');
    if (!p) continue;
    const part = pieceParts(p.id, p.v);
    const a = (p.rot * Math.PI) / 2;
    const place = (o) => { const [x, z] = turn(o.x, o.z, a); return { ...o, x: x + at.x, z: z + at.z }; };
    for (const list of ['solid', 'glow']) {
      for (const q of part[list]) {
        const [x, z] = turn(q[1], q[3], a);
        const r = q.slice();
        r[1] = x + at.x; r[3] = z + at.z; r[8] = (q[8] || 0) + a;
        if (q.fine) r.fine = true;
        L[list].push(r);
      }
    }
    for (const c of part.colliders) {
      const [x0, z0] = turn(c.minX, c.minZ, a);
      const [x1, z1] = turn(c.maxX, c.maxZ, a);
      L.colliders.push({ minX: Math.min(x0, x1) + at.x, maxX: Math.max(x0, x1) + at.x, minZ: Math.min(z0, z1) + at.z, maxZ: Math.max(z0, z1) + at.z });
    }
    for (const s of part.spots) {
      const q = place(s);
      q.yaw = s.yaw + a;
      if (Number.isFinite(s.hx)) { const [hx, hz] = turn(s.hx, s.hz, a); q.hx = hx + at.x; q.hz = hz + at.z; }
      if (s.type === 'use') q.cell = cell;
      L.spots.push(q);
    }
    for (const s of part.signs) L.signs.push({ ...place(s), rot: (s.rot || 0) + a });
    if (part.picture) L.pictures.push({ ...place(part.picture), rot: a });
    if (part.cat) L.cat = place(part.cat);
  }
  const stairs = total > 1 ? placeAllStairs(L, [{ dir: f === 1 ? 'up' : 'down', toFloor: f === 1 ? 2 : 1 }], f) : [];
  const fine = (p) => !(lite && p.fine);
  return {
    kind: 'home', name: homeById(b.id).name, palette: STYLES[home.style].id, job: null, tagline: '',
    solid: L.solid.filter(fine), glow: L.glow, signs: L.signs, anim: [], colliders: L.colliders, spots: L.spots, pictures: L.pictures, cat: L.cat,
    stairs: stairs[0] || null, stairsList: stairs, floor: f, totalFloors: total, floorName: f === 1 ? homeById(b.id).name : `${homeById(b.id).name}, tầng 2`,
  };
}

/** What the HUD and the F key say in a home. */
export function homeSpotHud(spot) {
  if (spot.type === 'decor') return { type: 'decor', emoji: '🔧', label: 'Sắp nhà', verb: 'sắp xếp nhà cửa' };
  if (spot.type === 'cat') return { type: 'cat', emoji: '🐈', label: 'Vuốt mèo', verb: 'vuốt mèo' };
  const p = PIECE.get(spot.act);
  return { type: 'use', emoji: p.icon, label: `Xem ${p.name.toLowerCase()}`, verb: `xem ${p.name.toLowerCase()}` };
}

// ---------- the cat that moved in ----------

export const CAT_HOME = { napS: 9, sitS: 8, speed: 1.5, nearM: 1.3, r: 0.25, stuckS: 1.2 };

/** Naps by its house, comes over to you, sits a while, goes back. `c` is changed in place (one step of one frame). */
export function stepHomeCat(c, dt, player, colliders, rules = CAT_HOME) {
  c.t += dt;
  if (c.phase === 'nap' || c.phase === 'sit') {
    if (c.t < (c.phase === 'nap' ? rules.napS : rules.sitS)) return c;
    c.goal = c.phase === 'nap' ? 'you' : 'bed';
    c.phase = 'walk'; c.t = 0; c.stuck = 0;
    return c;
  }
  const tx = c.goal === 'you' ? player.x : c.bedX;
  const tz = c.goal === 'you' ? player.z : c.bedZ;
  const dx = tx - c.x;
  const dz = tz - c.z;
  const d = Math.hypot(dx, dz);
  if (d <= (c.goal === 'you' ? rules.nearM : 0.15) || c.stuck > rules.stuckS || c.t > 20) {
    c.phase = c.goal === 'you' ? 'sit' : 'nap'; c.t = 0;
    return c;
  }
  const go = Math.min(d, rules.speed * dt);
  const p = resolveInteriorMove(c.x + (dx / d) * go, c.z + (dz / d) * go, colliders, rules.r, ROOM.walk);
  c.stuck = Math.hypot(p.x - c.x, p.z - c.z) < go * 0.3 ? c.stuck + dt : 0;
  c.yaw = Math.atan2(dx, dz);
  c.x = p.x; c.z = p.z;
  return c;
}
export const newHomeCat = (bed) => ({ phase: 'nap', t: 0, x: bed.x, z: bed.z, yaw: 0, bedX: bed.x, bedZ: bed.z, goal: 'bed', stuck: 0 });
