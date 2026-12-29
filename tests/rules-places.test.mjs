// Seats in the city and furniture at home, as a player sees them. V_128: what nothing noticed when it broke (tools/mutate.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/world3d-seats-logic.js?v=132';
import * as H from '../js/world3d-home-logic.js?v=132';
import { BUILDINGS } from '../js/world3d-logic.js?v=132';
import { localDims, worldToLocal } from '../js/world3d-city-logic.js?v=132';

const near = (a, b, d = 1e-6, why = '') => assert.ok(Math.abs(a - b) <= d, `${why} ${a} is not ${b}`);
const ahead = (s, m = 1) => ({ x: s.x + Math.sin(s.yaw) * m, z: s.z + Math.cos(s.yaw) * m });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FACE = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
const walkIns = BUILDINGS.filter((b) => b.enterable && !b.doorEnterable);

test('in a shop you sit on a seat that is there, with its back behind you and your feet on the floor', () => {
  for (const b of walkIns) {
    const plan = S.walkInInteriorPlan(b); const { lw, ld } = localDims(b); const things = [...plan.boxes.map((q) => ({ ...q, top: q.ly + q.h / 2, low: q.ly - q.h / 2, rx: q.w / 2, rz: q.d / 2 })), ...plan.cyls.map((q) => ({ ...q, top: q.ly + q.h / 2, low: q.ly - q.h / 2, rx: q.rt, rz: q.rt }))];
    for (const q of things) { assert.ok(Math.abs(q.lx) + q.rx < lw / 2 + 0.01 && Math.abs(q.lz) + q.rz < ld / 2 + 0.01, `${b.id}: inside its walls (${q.lx}, ${q.lz})`); assert.ok(q.low >= 0.16, `${b.id}: not under the floor`); }
    for (const s of plan.spots.filter((x) => x.type === 'sit')) {
      const { lx, lz } = worldToLocal(b, s.x, s.z); const yaw = s.yaw - FACE[b.facing || 'S']; const on = things.filter((q) => Math.abs(q.lx - lx) < q.rx && Math.abs(q.lz - lz) < q.rz);
      near(Math.max(...on.map((q) => q.top)), s.y, 0.07, `${b.id}: the seat is under you:`); assert.ok(on.some((q) => q.low <= 0.18), `${b.id}: the seat stands on the floor`); assert.equal(s.groundY, 0.17);
      const back = (k) => things.some((q) => q.top > s.y + 0.4 && q.low < s.y + 0.1 && Math.abs(q.lx - (lx + Math.sin(yaw) * k)) < q.rx && Math.abs(q.lz - (lz + Math.cos(yaw) * k)) < q.rz); if (s.label !== 'Ngồi ghế đẩu') assert.ok(back(-0.3), `${b.id}: ${s.label} has a back`); assert.ok(!back(0.3), `${b.id}: nothing in your face`);
    }
    const bench = plan.spots.filter((x) => x.label === 'Ngồi ghế dài'); if (bench.length === 2) assert.ok(dist(...bench) > 0.9, 'room for two');
    const up = plan.spots.find((x) => x.type === 'stairs'); const at = worldToLocal(b, up.x, up.z); const steps = plan.boxes.filter((q) => q.d === 0.52 && q.w === 1.75).sort((p, q) => q.lz - p.lz); assert.equal(steps.length, 5);
    steps.forEach((q, i) => { near(q.ly - q.h / 2, 0.17); near(q.h, 0.38 * (i + 1), 1e-6, 'each step is higher:'); if (i) near(steps[i - 1].lz - q.lz, 0.52); }); assert.ok(at.lz > steps[0].lz && Math.abs(at.lx - steps[0].lx) < 0.9, `${b.id}: you stand in front of the stairs`); near(Math.cos(up.yaw - FACE[b.facing || 'S']), -1, 1e-6, 'looking up them:');
  }
});

test('every kind of shop has its own colours', () => {
  const seat = (id) => S.walkInInteriorPlan({ ...walkIns[0], id }).boxes.map((q) => q.color).join(); const kinds = ['hotel', 'boba', 'cafe', 'pho', 'bank', 'police', 'cinema', 'arcade', 'garage', 'airport', 'mart']; const looks = kinds.map((k) => seat(`the-${k}`)); assert.equal(new Set(looks).size, kinds.length);
  assert.equal(S.walkInInteriorPlan(null), null); assert.equal(S.walkInInteriorPlan({ ...walkIns[0], enterable: false }), null); assert.equal(S.walkInInteriorPlan({ ...walkIns[0], doorEnterable: true }), null);
});

test('café chairs outside come in pairs that look at each other over a table, clear of the door, whichever way the house faces', () => {
  const withPatio = BUILDINGS.filter((b) => b.hasPatio && b.id !== 'hotel-meo'); assert.ok(withPatio.length > 5); const plain = { id: 'x', x: 100, z: 50, w: 14, d: 10, h: 9, hasPatio: true }; let pairs = 0;
  for (const b of [...withPatio, ...['S', 'N', 'E', 'W'].map((facing) => ({ ...plain, facing }))]) {
    const seats = S.buildingExteriorSeats(b).filter((s) => s.label === 'Ngồi ghế cà phê'); assert.equal(seats.length % 2, 0); const { lw, ld } = localDims(b);
    for (let i = 0; i < seats.length; i += 2) { const [p, q] = [seats[i], seats[i + 1]]; const d = dist(p, q); assert.ok(d > 1.2 && d < 1.6, `${d}`); near(dist(ahead(p, d), q), 0, 1e-6, `${b.id}: p looks at q:`); near(dist(ahead(q, d), p), 0, 1e-6, `${b.id}: q looks at p:`); const l = worldToLocal(b, p.x, p.z); near(l.lz, ld / 2 + 1.38, 1e-6, `${b.id}: in front of the house:`); assert.ok(Math.abs(l.lx) < lw / 2 + 0.8 && p.y > 0.3 && p.y < 0.45); if (b.enterable) assert.ok(Math.min(Math.abs(l.lx), Math.abs(worldToLocal(b, q.x, q.z).lx)) > (b.doorW || 4.4) / 2, `${b.id}: the door is free`); pairs++; }
  }
  assert.ok(pairs > 10); const n = (w, more) => S.buildingExteriorSeats({ ...plain, w, ...more }).length; assert.deepEqual([n(14), n(6), n(5)], [4, 2, 0]); assert.equal(n(14, { hasPatio: false }), 0); assert.equal(n(14, { id: 'hotel-meo' }), 0); assert.deepEqual(S.buildingExteriorSeats(null), []);
});

test('on a roof with a pool you lie beside it, in a garden you sit on its bench, both on that roof', () => {
  const b = { id: 'x', x: 100, z: 50, w: 14, d: 12, h: 9, facing: 'E' }; const at = (s) => worldToLocal(b, s.x, s.z); const pool = S.buildingExteriorSeats({ ...b, roofFeature: 'pool' }, { roofBaseY: 11, roofW: 8, roofD: 8 }); assert.equal(pool.length, 2);
  for (const s of pool) { assert.equal(s.recline, true); assert.equal(s.groundY, 11); near(s.y, 11.34); assert.ok(Math.abs(at(s).lx) < 4 && at(s).lz > 1.5 && at(s).lz < 4, 'beside the water, on the roof'); near(s.yaw, Math.PI / 2 + Math.PI); } near(at(pool[0]).lx, -at(pool[1]).lx); assert.ok(dist(...pool) > 2);
  const garden = S.buildingExteriorSeats({ ...b, roofFeature: 'garden' }); assert.equal(garden.length, 2); for (const s of garden) { assert.equal(s.groundY, 9); near(s.y, 9.56); assert.equal(s.recline, undefined); near(at(s).lz, (14 - 1.4) * 0.2, 0.01); } near(dist(...garden), 1.1); assert.equal(S.buildingExteriorSeats(b).length, 0); assert.equal(S.buildingExteriorSeats({ ...b, id: 'hotel-meo', roofFeature: 'pool' }).length, 0);
});

test('street seats turn with what they belong to', () => {
  const local = (s, yaw) => { const [dx, dz] = [s.x - 100, s.z - 50]; return [dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)]; }; const want = { bench: [[-0.62, 0.05], [0.62, 0.05]], patio: [[-1.1, 0], [1.1, 0]], kiosk: [[-0.78, 1.48], [0.78, 1.48]], umbrella: [[-1.35, 0.4], [1.35, 0.4]] };
  for (const yaw of [0, 0.7, -2]) for (const [kind, spots] of Object.entries(want)) { const prop = {}; const got = S.propSeatsFor(kind, 100, 50, yaw, prop); got.forEach((s, i) => { const [x, z] = local(s, yaw); near(x, spots[i][0], 1e-6, kind); near(z, spots[i][1], 1e-6, kind); assert.equal(s.prop, prop); assert.equal(Boolean(s.recline), kind === 'umbrella'); assert.ok(s.y > 0.3 && s.y < 0.75); });
    if (kind === 'patio') near(dist(ahead(got[0], 2.2), got[1]), 0); if (kind === 'kiosk') got.forEach((s) => assert.ok(dist(ahead(s), { x: 100, z: 50 }) < dist(s, { x: 100, z: 50 }), 'to the counter')); if (kind === 'bench') got.forEach((s) => near(s.yaw, yaw)); }
  assert.deepEqual(S.propSeatsFor('bin', 1, 2), []);
  for (const yaw of [0, 1.2]) { const c = S.streetCafeSeats({ x: 100, z: 50, yaw, stools: 4 }); c.forEach((s, i) => { near(dist(s, { x: 100, z: 50 }), 0.78 * 1.4); near(dist(ahead(s, 0.78 * 1.4), { x: 100, z: 50 }), 0, 1e-6, 'at the table:'); near(dist(s, c[(i + 1) % 4]), 0.78 * 1.4 * Math.SQRT2, 1e-6, 'evenly round it:'); }); near(Math.atan2(c[0].x - 100, c[0].z - 50), Math.atan2(Math.cos(0.3), Math.sin(0.3)) + yaw, 1e-6); } assert.deepEqual(S.streetCafeSeats(null), []); assert.deepEqual(S.streetCafeSeats({ x: 1, z: 1 }), []);
});

test('in the stand everyone looks at the pitch, each row above and behind the one before', () => {
  const [gym, ...rows] = S.landmarkWorldSeats(); assert.deepEqual([gym.x, gym.y, gym.z], [186, 0.8, 10]); assert.equal(rows.length, 30);
  for (const side of [-1, 1]) { const mine = rows.filter((s) => Math.sign(s.z - 180) === side); for (const s of mine) { assert.ok(Math.abs(ahead(s, 5).z - 180) < Math.abs(s.z - 180)); near(ahead(s, 5).x, s.x); near(s.x - 56, Math.round((s.x - 56) / 6) * 6); assert.ok(Math.abs(s.x - 56) <= 12); } const tier = (t) => mine.filter((s) => s.label.endsWith(String(t))); for (const t of [1, 2, 3]) { assert.equal(tier(t).length, 5); for (const s of tier(t)) { near(s.y, 0.9 * t); near(Math.abs(s.z - 180), 12.2 + (t - 1) * 1.65); near(s.groundY, 0.9 * (t - 1)); } } }
});

test('the nearest seat within reach, also across the lines of the search grid', () => {
  const seat = (x, z, y = 0.5) => ({ type: 'sit', x, y, z, groundY: 0 }); const [a, b, c] = [seat(15.5, 15.5), seat(16.8, 16.8), seat(-1, -1)]; const g = S.createWorldSpotGrid([a, b, c]); assert.equal(g.count, 3); assert.equal(S.queryWorldSpotGrid(g, 16.1, 0, 16.1), a); assert.equal(S.queryWorldSpotGrid(g, 16.3, 0, 16.3), b); assert.equal(S.queryWorldSpotGrid(g, 0.5, 0, 0.5), c); assert.equal(S.queryWorldSpotGrid(g, 20, 0, 20), null); assert.equal(S.queryWorldSpotGrid(g, 100, 0, 100), null); assert.equal(S.queryWorldSpotGrid(null, 1, 1, 1), null); assert.equal(S.queryWorldSpotGrid({}, 1, 1, 1), null); assert.equal(S.createWorldSpotGrid(null).count, 0);
  assert.equal(S.queryWorldSpotGrid(S.createWorldSpotGrid([seat(40, 0)]), 5, 0, 0, 40).x, 40, 'three cells away');
});

// ---- at home ----
const rich = { cash: 1e9 }; const id = H.HOMES[1].id; const fresh = () => { const b = H.cleanHomeBook(null); assert.equal(H.homeDo(b, { act: 'buy', id }, rich).ok, true); return b; };
const [one, two] = H.PIECES.filter((p) => !p.max && !p.pick); const single = H.PIECES.find((p) => p.max === 1); const doIt = (b, o, more = rich) => H.homeDo(b, { id, ...o }, more);

test('new colours cost money: once, only with enough, only for a real style, and not for the one you have', () => {
  const b = fresh(); const P = H.HOME.stylePrice; assert.deepEqual(doIt(b, { act: 'style', style: 2 }, { cash: P }), { ok: true, price: P }); assert.equal(b.homes.get(id).style, 2); assert.equal(doIt(b, { act: 'style', style: 2 }).why, 'same'); assert.deepEqual(doIt(b, { act: 'style', style: 1 }, { cash: P - 1 }), { ok: false, why: 'cash', price: P }); assert.equal(b.homes.get(id).style, 2);
  for (const style of [-1, H.STYLES.length, 1.5, '1', undefined]) assert.equal(doIt(b, { act: 'style', style }).ok, false, String(style)); assert.equal(doIt(b, { act: 'style', style: H.STYLES.length - 1 }).ok, true); assert.equal(H.cleanHomeBook(H.packHomeBook(b)).homes.get(id).style, H.STYLES.length - 1); assert.equal(H.homeDo(b, { act: 'style', id: H.HOMES[0].id, style: 1 }, rich).why, 'none', 'not your house');
});

test('a piece is paid once: what you put away comes back free, piece by piece', () => {
  const b = fresh(); const put = (cell, piece = one.id, more = rich) => doIt(b, { act: 'put', cell, piece }, more); const store = () => b.store.get(one.id) || 0; assert.equal(put(0).price, one.price); assert.equal(put(0).why, 'same'); assert.equal(put(1).price, one.price); assert.equal(put(2, one.id, { cash: one.price - 1 }).why, 'cash'); assert.equal(put(2, one.id, { cash: one.price }).ok, true);
  for (const cell of [0, 1, 2]) doIt(b, { act: 'away', cell }); assert.equal(store(), 3); assert.equal(doIt(b, { act: 'away', cell: 0 }).why, 'none'); assert.deepEqual([put(5, one.id, { cash: 0 }).price, store(), put(6).price, store(), put(7).price, store(), put(8).price], [0, 2, 0, 1, 0, 0, one.price]); assert.equal(put(5, two.id).price, two.price); assert.equal(store(), 1, 'the one it stood in for went to the store'); assert.equal(put(3, 'no-such').why, 'none'); for (const cell of [-1, 24, 1.5, undefined]) assert.equal(put(cell).why, 'none'); assert.equal(put(23).ok, true);
});

test('turn, move and swap; what may stand once on a floor stands once on a floor', () => {
  const b = fresh(); const { cells } = b.homes.get(id); doIt(b, { act: 'put', cell: 4, piece: one.id }); doIt(b, { act: 'put', cell: 7, piece: two.id }); doIt(b, { act: 'put', cell: 5, piece: one.id }); doIt(b, { act: 'put', cell: 0, piece: two.id }); doIt(b, { act: 'put', cell: 3, piece: one.id }); assert.deepEqual([4, 7, 5, 0, 3].map((c) => cells.get(c).rot), [1, 3, 0, 0, 0], 'its back to the nearest wall');
  const seen = []; for (let i = 0; i < 4; i++) { doIt(b, { act: 'turn', cell: 4 }); seen.push(cells.get(4).rot); } assert.deepEqual(seen, [2, 3, 0, 1]); const [p, q] = [cells.get(4), cells.get(7)]; assert.equal(doIt(b, { act: 'move', cell: 4, to: 7 }).ok, true); assert.deepEqual([cells.get(7), cells.get(4)], [p, q]); doIt(b, { act: 'move', cell: 4, to: 9 }); assert.equal(cells.has(4), false); assert.equal(cells.get(9), q); for (const to of [9, -1, 24, undefined]) assert.equal(doIt(b, { act: 'move', cell: 9, to }).why, 'none'); assert.equal(doIt(b, { act: 'dance', cell: 9 }).why, 'none'); assert.equal(doIt(b, { act: 'move', cell: 1, to: 2 }).why, 'none');
  doIt(b, { act: 'put', cell: 1, piece: single.id }); assert.equal(doIt(b, { act: 'put', cell: 2, piece: single.id }).why, 'max'); assert.equal(doIt(b, { act: 'put', cell: 13, piece: single.id }).ok, true); assert.equal(doIt(b, { act: 'move', cell: 1, to: 14 }).why, 'max'); assert.equal(doIt(b, { act: 'move', cell: 9, to: 13 }).why, 'max', 'a swap would bring a second one down'); assert.equal(doIt(b, { act: 'move', cell: 1, to: 2 }).ok, true, 'on its own floor it may go anywhere');
});

test('the room: each piece stands on its spot, turned as you turned it, with its shape, its walls and its seat', () => {
  const b = fresh(); const home = b.homes.get(id); const room = { id }; const chair = H.PIECES.find((p) => H.pieceParts(p.id).spots.some((s) => s.type === 'sit') && H.pieceParts(p.id).colliders.length && !p.pick); const empty = H.homeLayout(room, home, 1); assert.equal(empty.totalFloors, 2); assert.equal(empty.floor, 1); assert.equal(empty.stairsList.length, 1); assert.equal(empty.stairs, empty.stairsList[0]); assert.equal(empty.palette, H.STYLES[0].id); assert.equal(empty.cat, null);
  const plain = H.pieceParts(chair.id); for (const floor of [1, 2]) for (let rot = 0; rot < 4; rot++) { home.cells.clear(); const cell = (floor - 1) * 12 + 6; home.cells.set(cell, { id: chair.id, rot, v: 0 }); const at = H.cellAt(cell); const base = H.homeLayout(room, { ...home, cells: new Map() }, floor); const L = H.homeLayout(room, home, floor); assert.equal(H.homeLayout(room, home, 3 - floor).solid.length, H.homeLayout(room, { ...home, cells: new Map() }, 3 - floor).solid.length, 'not on the other floor'); const mine = L.solid.filter((s) => !base.solid.some((o) => JSON.stringify(o) === JSON.stringify(s))); assert.equal(L.solid.length - base.solid.length, plain.solid.length);
    const a = rot * Math.PI / 2; const to = (x, z) => [at.x + x * Math.cos(a) + z * Math.sin(a), at.z + z * Math.cos(a) - x * Math.sin(a)]; for (const s of plain.solid) { const [x, z] = to(s[1], s[3]); assert.ok(mine.some((m) => Math.hypot(m[1] - x, m[3] - z) < 1e-6 && m[2] === s[2] && Math.abs(m[8] - (s[8] || 0) - a) < 1e-9), `turn ${rot}`); }
    const spot = L.spots.find((s) => s.type === 'sit'); const was = plain.spots.find((s) => s.type === 'sit'); const [sx, sz] = to(was.x, was.z); near(spot.x, sx); near(spot.z, sz); near(spot.yaw, was.yaw + a); const box = L.colliders.filter((c) => !base.colliders.some((o) => JSON.stringify(o) === JSON.stringify(c))); assert.equal(box.length, plain.colliders.length); for (const c of box) { assert.ok(c.maxX > c.minX && c.maxZ > c.minZ); assert.ok(Math.abs((c.minX + c.maxX) / 2 - at.x) < 1.6 && Math.abs((c.minZ + c.maxZ) / 2 - at.z) < 1.6); } const area = (l) => l.reduce((n, c) => n + (c.maxX - c.minX) * (c.maxZ - c.minZ), 0); near(area(box), area(plain.colliders)); }
});

test('things on the wall, beds and what you can use turn with their piece; free spots show only while you arrange', () => {
  const b = fresh(); const home = b.homes.get(id); const room = { id }; const has = (f) => H.PIECES.find((p) => f(H.pieceParts(p.id))); const only = (p, rot, cell = 6) => { home.cells.clear(); home.cells.set(cell, { id: p.id, rot, v: 0 }); return H.homeLayout(room, home, 1); }; const at = H.cellAt(6); const q = Math.PI / 2;
  const pic = has((l) => l.picture); const p0 = H.pieceParts(pic.id).picture; const got = only(pic, 1).pictures; assert.equal(got.length, 1); near(got[0].rot, q); near(got[0].x, at.x + p0.z); near(got[0].z, at.z - p0.x); assert.equal(only(one, 1).pictures.length, 0);
  const bed = has((l) => l.spots.some((s) => Number.isFinite(s.hx))); const s0 = H.pieceParts(bed.id).spots.find((s) => Number.isFinite(s.hx)); const s1 = only(bed, 1).spots.find((s) => Number.isFinite(s.hx)); near(s1.hx, at.x + s0.hz); near(s1.hz, at.z - s0.hx); const tool = has((l) => l.spots.some((s) => s.type === 'use')); assert.ok(only(tool, 0).spots.filter((s) => s.type === 'use').every((s) => s.cell === 6)); assert.ok(only(bed, 0).spots.filter((s) => s.type !== 'use').every((s) => s.cell === undefined));
  const sign = has((l) => l.signs.length); near(only(sign, 1).signs[0].rot, (H.pieceParts(sign.id).signs[0].rot || 0) + q); const cat = has((l) => l.cat); assert.ok(only(cat, 0).cat); near(dist(only(cat, 2).cat, at), dist(H.pieceParts(cat.id).cat, { x: 0, z: 0 }));
  const mats = (edit) => H.homeLayout(room, home, 1, { edit }).solid.filter((s) => s[4] === 3.1 && s[6] === 3.1); assert.equal(mats(-1).length, 0); assert.equal(mats(0).length, 11, 'eleven free spots'); assert.equal(mats(6).length, 12); assert.deepEqual(mats(0).filter((s) => s[7] === '#ffe14d').map((s) => [s[1], s[3]]), [[H.cellAt(0).x, H.cellAt(0).z]]);
  const fine = H.PIECES.find((p) => H.pieceParts(p.id).solid.some((s) => s.fine)); if (fine) { only(fine, 0); assert.ok(H.homeLayout(room, home, 1, { lite: true }).solid.length < H.homeLayout(room, home, 1).solid.length); } assert.equal(H.homeLayout(room, home, 9).floor, 2); assert.equal(H.homeLayout(room, home, 0).floor, 1); assert.match(H.homeLayout(room, home, 2).floorName, /tầng 2/); assert.doesNotMatch(H.homeLayout(room, home, 1).floorName, /tầng 2/); assert.equal(H.homeLayout({ id: H.HOMES[0].id }, home, 1).stairs, null);
  assert.deepEqual(['decor', 'cat', 'use'].map((type) => H.homeSpotHud({ type, act: tool.id }).label), ['Sắp nhà', 'Vuốt mèo', `Xem ${tool.name.toLowerCase()}`]);
});

test('the cat walks at its own pace, looks where it goes, sits by you and goes home to nap', () => {
  const R = H.CAT_HOME; const c = H.newHomeCat({ x: 1, z: 1 }); const me = { x: 1, z: 5 }; H.stepHomeCat(c, R.napS - 0.1, me, []); assert.equal(c.phase, 'nap'); H.stepHomeCat(c, 0.2, me, []); assert.deepEqual([c.phase, c.goal, c.t], ['walk', 'you', 0]); H.stepHomeCat(c, 0.1, me, []); near(c.z, 1 + R.speed * 0.1); near(c.x, 1); near(c.yaw, 0); assert.equal(c.stuck, 0);
  let t = 0; while (c.phase === 'walk') { H.stepHomeCat(c, 0.05, me, []); t += 0.05; assert.ok(t < 10); } assert.equal(c.phase, 'sit'); assert.equal(c.t, 0); near(dist(c, me), R.nearM, 0.08); H.stepHomeCat(c, R.sitS - 0.1, me, []); assert.equal(c.phase, 'sit'); H.stepHomeCat(c, 0.2, me, []); assert.deepEqual([c.phase, c.goal], ['walk', 'bed']); t = 0; while (c.phase === 'walk') { H.stepHomeCat(c, 0.05, me, []); t += 0.05; assert.ok(t < 10); } assert.equal(c.phase, 'nap'); near(dist(c, { x: 1, z: 1 }), 0, 0.2); near(Math.abs(c.yaw), Math.PI, 1e-6);
  const shut = { ...H.newHomeCat({ x: 1, z: 1 }), phase: 'walk', goal: 'you' }; t = 0; while (shut.phase === 'walk') { H.stepHomeCat(shut, 0.05, me, [{ minX: -9, maxX: 9, minZ: 1.5, maxZ: 2 }]); t += 0.05; assert.ok(t < 5, 'it gives up at a wall'); } assert.ok(t >= R.stuckS); assert.equal(shut.phase, 'sit');
});

test('whose home is behind the door: the one your friend is in, else yours, else a friend\'s', () => {
  const mine = new Set(['a']); const friends = new Map([['an', new Set(['a', 'b'])], ['bo', new Set(['b'])]]); const who = (h, inside, m = mine) => H.homeOwner(h, { mine: m, friends, inside }); assert.equal(who('a'), 'me'); assert.equal(who('b'), 'an'); assert.equal(who('c'), null); assert.equal(who('a', ['an']), 'an'); assert.equal(who('a', ['me']), 'me'); assert.equal(who('b', ['me', 'bo']), 'bo'); assert.equal(who('b', ['gone']), 'an'); assert.equal(who('b', ['me']), 'an');
  for (const j of [null, 5, 'x', {}, { h: 5 }]) assert.equal(H.cleanHomeMsg(j), null); assert.equal(H.cleanHomeMsg({ h: [null, { id: 'no-such' }, { id }, { id, s: 3 }] }).get(id).style, 0, 'the first one counts');
  const rows = [[23, one.id, 2, 5], [23, two.id], [24, one.id], ['1', one.id], [1, 7], [2, 'no-such'], 5, [3, one.id, 9, 1000], [0, single.id], [1, single.id], [12, single.id]]; const { cells } = H.cleanHomeMsg({ h: [{ id, f: rows }] }).get(id); assert.deepEqual([...cells].map(([c, p]) => [c, p.id, p.rot, p.v]), [[23, one.id, 2, 5], [3, one.id, 0, 0], [0, single.id, 0, 0], [12, single.id, 0, 0]]); assert.deepEqual(H.packHomeMsg(new Map([[id, { style: 1, cells }]])).h[0].f[0], [23, one.id, 2, 5]);
});
