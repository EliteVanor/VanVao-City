import test from 'node:test';
import { roundCorner } from '../js/world3d-feel-logic.js?v=124';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CAT_HOME, HOME, HOMES, PIECES, STYLES, cellAt, cleanHomeBook, cleanHomeMsg, homeDo, homeLayout, homeOwner, homeSpots, homeTag, newHomeCat,
  packHomeBook, packHomeMsg, pieceById, pieceParts, restRot, stepHomeCat,
} from '../js/world3d-home-logic.js?v=124';
import { AISLE_HALF, PLAYER_RADIUS, ROOM, buildingFloorCount, resolveInteriorMove } from '../js/world3d-interior-logic.js?v=124';
import { BUILDINGS } from '../js/world3d-logic.js?v=124';
import { ROOM_ACTION_RULES, nearestRoomSpot } from '../js/world3d-room-actions-logic.js?v=124';
import { SAY, sayText } from '../js/say-logic.js?v=124';
import { GOALS, STATS } from '../js/world3d-progress-logic.js?v=124';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=124';

const B = new Map(HOMES.map((h) => [h.id, BUILDINGS.find((b) => b.id === h.id)]));
const spotsOf = homeSpots;
const full = (id) => { const book = cleanHomeBook({ homes: [{ id, s: 1, f: Array.from({ length: spotsOf(id) }, (_, i) => [i, PIECES[i % PIECES.length].id, i % 4, 0]) }] }); return book.homes.get(id); };

test('V_116: three houses are for sale, each has a door, the first one is cheap', () => {
  assert.equal(HOMES.length, 3);
  for (const h of HOMES) assert.ok(B.get(h.id)?.doorEnterable, h.id);
  assert.ok(HOMES[0].price < HOMES[1].price && HOMES[1].price < HOMES[2].price && HOMES[0].price <= 1500);
  assert.deepEqual(HOMES.map((h) => h.floors), HOMES.map((h) => buildingFloorCount(B.get(h.id))));
  assert.deepEqual(HOMES.map((h) => spotsOf(h.id)), [12, 24, 24]);
  assert.equal(homeSpots('meo-boba'), 0);
});

test('V_116: 24 pieces, and none reaches past its spot, turned any way', () => {
  assert.equal(PIECES.length, 24);
  assert.equal(new Set(PIECES.map((p) => p.id)).size, 24);
  for (const p of PIECES) {
    const L = pieceParts(p.id, 99);
    assert.ok(L.solid.length + L.glow.length > 1, p.id);
    for (const c of L.colliders) assert.ok(Math.max(-c.minX, c.maxX, -c.minZ, c.maxZ) <= HOME.half, `${p.id} collides past its spot`);
    for (const s of L.spots) assert.ok(Math.hypot(s.x, s.z) < 2, p.id);
    assert.ok([...L.spots].every((s) => s.type !== 'use' || p.line), `${p.id} says something`);
  }
  for (let i = 0; i < 12; i++) {
    const a = cellAt(i);
    assert.ok(Math.abs(a.x) - HOME.half > AISLE_HALF + 0.3, 'the way from the door stays free');
    for (let j = 0; j < i; j++) { const b = cellAt(j); assert.ok(Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) >= 2 * HOME.half + 2 * PLAYER_RADIUS, `a way between ${i} and ${j}`); }
  }
});

test('V_116: in a full home every seat, bed and thing can be reached on foot from the door, and the stairs have a place', () => {
  for (const { id } of HOMES) {
    const b = B.get(id);
    for (let turnBy = 0; turnBy < 4; turnBy++) {
      const home = full(id);
      for (const p of home.cells.values()) p.rot = (p.rot + turnBy) % 4;
      for (let f = 1; f <= spotsOf(id) / 12; f++) {
        const l = homeLayout(b, home, f);
        assert.equal(l.stairsList.length, spotsOf(id) > 12 ? 1 : 0, `${id} floor ${f} stairs`);
        // walk the room in 0.25 m steps from the door
        const key = (x, z) => `${Math.round(x * 4)},${Math.round(z * 4)}`;
        const free = (x, z) => { const q = resolveInteriorMove(x, z, l.colliders); return Math.hypot(q.x - x, q.z - z) < 1e-6; };
        const seen = new Map([[key(0, 6), [0, 6]]]);
        for (const [x, z] of seen.values()) for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) { const q = [x + dx, z + dz]; if (!seen.has(key(...q)) && free(...q)) seen.set(key(...q), q); }
        for (const s of l.spots) {
          const reach = s.type === 'sleep' ? ROOM_ACTION_RULES.sleepReach : ROOM_ACTION_RULES.reach;
          assert.ok([...seen.values()].some(([x, z]) => Math.hypot(x - s.x, z - s.z) <= reach && nearestRoomSpot(l.spots, x, z) === s), `${id} f${f} turn ${turnBy}: ${s.type} ${s.act || ''} at ${s.x.toFixed(1)},${s.z.toFixed(1)}`);
        }
      }
    }
  }
});

test('V_116: a full home stays light: few signs, and all furniture in shared meshes', () => {
  for (const { id } of HOMES) for (let f = 1; f <= spotsOf(id) / 12; f++) {
    const home = { style: 0, cells: cleanHomeBook({ homes: [{ id, f: Array.from({ length: 24 }, (_, i) => [i, i % 2 ? 'anh' : 'qua', 0, 0]) }] }).homes.get(id).cells };
    const l = homeLayout(B.get(id), home, f);
    assert.ok(l.signs.length + l.pictures.length <= 11, `${l.signs.length} signs, ${l.pictures.length} pictures`);
  }
});

test('V_116: buy, put down, turn, move, put away: money and the store always add up', () => {
  const book = cleanHomeBook(null);
  const id = 'pink-house';
  let cash = 2000;
  const go = (wish, have) => { const r = homeDo(book, { id, ...wish }, { cash, have }); if (r.ok) cash -= r.price; return r; };
  assert.equal(go({ act: 'put', cell: 0, piece: 'sofa' }).why, 'none', 'not your house yet');
  assert.ok(go({ act: 'buy' }).ok);
  assert.equal(go({ act: 'buy' }).why, 'same');
  assert.equal(cash, 800);
  assert.ok(go({ act: 'put', cell: 4, piece: 'sofa' }).ok);
  assert.equal(cash, 680);
  assert.equal(book.homes.get(id).cells.get(4).rot, restRot(4));
  assert.equal(go({ act: 'put', cell: 4, piece: 'dan' }).why, 'cash');
  assert.equal(book.homes.get(id).cells.get(4).id, 'sofa', 'a piece you cannot pay changes nothing');
  assert.ok(go({ act: 'put', cell: 4, piece: 'giuong' }).ok);
  assert.deepEqual([...book.store], [['sofa', 1]], 'what stood there goes to the store');
  assert.ok(go({ act: 'put', cell: 5, piece: 'sofa' }).ok);
  assert.equal(cash, 430, 'out of the store it is free');
  assert.equal(book.store.size, 0);
  assert.ok(go({ act: 'move', cell: 5, to: 4 }).ok);
  assert.deepEqual([4, 5].map((c) => book.homes.get(id).cells.get(c).id), ['sofa', 'giuong'], 'two pieces change places');
  assert.ok(go({ act: 'move', cell: 4, to: 0 }).ok);
  assert.equal(book.homes.get(id).cells.has(4), false);
  assert.ok(go({ act: 'away', cell: 0 }).ok);
  assert.equal(go({ act: 'turn', cell: 0 }).why, 'none');
  for (const bad of [{ act: 'put', cell: 12, piece: 'cay' }, { act: 'put', cell: -1, piece: 'cay' }, { act: 'put', cell: 1.5, piece: 'cay' }, { act: 'put', cell: 1, piece: '__proto__' }, { act: 'style', style: 99 }, { act: 'fly', cell: 5 }, { act: 'move', cell: 5, to: 77 }]) assert.equal(go(bad).ok, false, JSON.stringify(bad));
  assert.equal(cash, 430);
  assert.equal(homeDo(book, { act: 'buy', id: 'constructor' }, { cash: 1e9 }).why, 'none');
});

test('V_116: pictures and gifts show only what the player has', () => {
  const book = cleanHomeBook({ homes: [{ id: 'pink-house' }] });
  const go = (wish, have) => homeDo(book, { id: 'pink-house', ...wish }, { cash: 9999, have });
  assert.equal(go({ act: 'put', cell: 0, piece: 'anh' }, new Map([['album', []]])).why, 'album');
  const have = new Map([['album', [2, 7]], ['gifts', [3]]]);
  assert.ok(go({ act: 'put', cell: 0, piece: 'anh' }, have).ok);
  assert.equal(book.homes.get('pink-house').cells.get(0).v, 2);
  assert.ok(go({ act: 'next', cell: 0 }, have).ok);
  assert.equal(book.homes.get('pink-house').cells.get(0).v, 7);
  assert.ok(go({ act: 'next', cell: 0 }, have).ok);
  assert.equal(book.homes.get('pink-house').cells.get(0).v, 2, 'round it goes');
  for (const c of [1, 2]) assert.ok(go({ act: 'put', cell: c, piece: 'anh' }, have).ok);
  assert.equal(go({ act: 'put', cell: 3, piece: 'anh' }, have).why, 'max');
  assert.ok(go({ act: 'put', cell: 3, piece: 'nha-meo' }, have).ok);
  assert.equal(go({ act: 'put', cell: 4, piece: 'nha-meo' }, have).why, 'max', 'one cat');
});

test('V_116: a save round trip keeps everything, and a broken save loses only its broken parts', () => {
  const book = { homes: new Map([['south-villa', full('south-villa')]]), store: new Map([['cay', 3]]) };
  const back = cleanHomeBook(JSON.parse(JSON.stringify(packHomeBook(book))));
  assert.deepEqual(back, book);
  for (const junk of [null, 5, 'x', [], { homes: 'x', store: {} }, { homes: [null, 1, { id: 'nope' }, { id: '__proto__' }], store: [null, ['cay'], ['cay', -1], ['cay', 1e9], ['toString', 2]] }]) assert.deepEqual(cleanHomeBook(junk), { homes: new Map(), store: new Map() });
  const mixed = cleanHomeBook({ homes: [{ id: 'pink-house', s: 77, f: [[0, 'sofa', 9], [0, 'cay', 1], [40, 'cay', 1], ['1', 'cay', 1], [1, 'cay', 1], [2, { a: 1 }, 1], null, [3, 'anh', 1, 9999]] }] }).homes.get('pink-house');
  assert.equal(mixed.style, 0);
  assert.deepEqual([...mixed.cells], [[0, { id: 'sofa', rot: 0, v: 0 }], [1, { id: 'cay', rot: 1, v: 0 }], [3, { id: 'anh', rot: 1, v: 0 }]]);
});

test('V_116: a home sent to friends is small, and a bad one is dropped piece by piece', () => {
  const homes = new Map(HOMES.map((h) => [h.id, full(h.id)]));
  for (const h of homes.values()) for (const p of h.cells.values()) p.v = pieceById(p.id).pick ? 1 : pieceById(p.id).count ? 99 : 0;
  const m = JSON.parse(JSON.stringify(packHomeMsg(homes)));
  assert.ok(JSON.stringify(m).length <= HOME.bytes, `${JSON.stringify(m).length} letters`);
  assert.deepEqual(cleanHomeMsg(m), homes);
  for (const junk of [null, 1, 'h', {}, { h: 5 }, { h: { length: 1e9 } }]) assert.equal(cleanHomeMsg(junk), null);
  const huge = cleanHomeMsg({ h: Array(5000).fill({ id: 'pink-house', f: Array(5000).fill([0, 'sofa', 0]) }) });
  assert.equal(huge.get('pink-house').cells.size, 1);
  for (const s of STYLES) assert.ok(s.id && s.swatch.length === 3);
});

test('V_116: behind the door is the home of whoever is in there, then yours, then a friend\'s', () => {
  const friends = new Map([['an', new Map([['pink-house', {}]])], ['binh', new Map([['pink-house', {}], ['south-villa', {}]])]]);
  const mine = new Map([['pink-house', {}]]);
  assert.equal(homeOwner('pink-house', { mine, friends }), 'me');
  assert.equal(homeOwner('pink-house', { mine, friends, inside: ['binh'] }), 'binh');
  assert.equal(homeOwner('pink-house', { mine: new Map(), friends, inside: ['ghost'] }), 'an', 'somebody unknown opens nothing');
  assert.equal(homeOwner('south-villa', { mine, friends }), 'binh');
  assert.equal(homeOwner('hilltop-mansion', { mine, friends }), null);
  assert.equal(homeOwner('meo-boba', { mine, friends }), null);
  assert.notEqual(homeTag('an'), homeTag('binh'));
  assert.match(homeTag('vanngu-3d-ABC123'), /^[a-z0-9]{1,7}$/);
});

test('V_116: co-op passes a home on, cleaned, and drops a flood', () => {
  let now = 100;
  const heard = [];
  const host = new WorldMultiplayer({ onHome: (pid, homes) => heard.push([pid, homes]) }, { now: () => now });
  host.isHost = true; host.connected = true; host.myId = 'host';
  const out = [];
  host.conns.set('a', { open: true, send: (m) => out.push(['a', m]) });
  host.conns.set('b', { open: true, send: (m) => out.push(['b', m]) });
  const m = packHomeMsg(new Map([['pink-house', full('pink-house')]]));
  m.h[0].f.push([0, 'bomb', 0], 'x');
  host._handleMessage('a', { t: 'home', id: 'someone-else', m });
  assert.equal(heard.length, 1);
  assert.equal(heard[0][0], 'a', 'the sender is who the line says, not who the message says');
  assert.deepEqual(out.map((o) => o[0]), ['b']);
  assert.equal(JSON.stringify(out[0][1]).includes('bomb'), false);
  for (let i = 0; i < 50; i++) host._handleMessage('a', { t: 'home', m });
  assert.ok(heard.length <= 8, `${heard.length} of 51 heard at once`);
  host._handleMessage('a', { t: 'home', m: { h: 'x' } });
});

test('V_116: the cat naps, comes over, sits, and goes home, whatever stands in its way', () => {
  const l = homeLayout(B.get('pink-house'), { style: 0, cells: new Map([[4, { id: 'nha-meo', rot: 1, v: 0 }], [5, { id: 'sofa', rot: 0, v: 0 }]]) });
  const c = newHomeCat(l.cat);
  const me = { x: 3, z: 5 };
  const seen = new Set();
  for (let i = 0; i < 60 * 60; i++) {
    stepHomeCat(c, 1 / 60, me, l.colliders);
    seen.add(c.phase);
    if (c.phase === 'sit') assert.ok(Math.hypot(c.x - me.x, c.z - me.z) < CAT_HOME.nearM + 0.1 || c.stuck > 0);
    const q = resolveInteriorMove(c.x, c.z, l.colliders, CAT_HOME.r, ROOM.walk);
    assert.ok(Math.hypot(q.x - c.x, q.z - c.z) < 0.02, 'never inside furniture');
  }
  assert.deepEqual([...seen].sort(), ['nap', 'sit', 'walk']);
});

test('V_116: twelve quick phrases, short enough for a bubble', () => {
  assert.equal(SAY.length, 12);
  assert.equal(new Set(SAY.map((s) => s.icon)).size, 12, 'a picture each: they work in any language');
  for (const s of SAY) assert.ok(sayText(s.id).length <= 24 && s.short.length <= 9, s.id);
  assert.equal(sayText('__proto__'), null);
});

test('V_116: the new goals read stats that exist', () => {
  for (const id of ['home-own', 'home-pieces', 'home-guests', 'home-visits', 'home-cat', 'say-all']) {
    const g = GOALS.find((x) => x.id === id);
    assert.ok(g && STATS.has(g.stat), id);
  }
});

test('V_116: the page does not load the city early', () => {
  for (const f of ['home-ui.js', 'say-ui.js', 'say-logic.js']) assert.doesNotMatch(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'), /from '\.\/world3d/);
});

test('V_116: flat against a wall next to its corner you walk round it; in the middle of a wall you stand', () => {
  const walk = (x, aim = x, on = true) => { // a wall from x -7 to 7 at z 5; the player (r 0.72) walks +z
    const wall = (px, pz) => px > -7.72 && px < 7.72 && pz > 4.28 && pz < 20;
    const p = { x, z: 0 };
    for (let t = 0; t < 3; t += 1 / 60) {
      const d = Math.hypot(aim - x, 40);
      const to = { x: p.x + ((aim - x) / d) * 10.5 / 60, z: p.z + (40 / d) * 10.5 / 60 };
      const out = wall(to.x, to.z) ? { x: Math.abs(p.x) >= 7.72 ? Math.sign(p.x) * 7.72 : to.x, z: Math.abs(p.x) >= 7.72 ? to.z : 4.28 } : { ...to };
      if (on) roundCorner(p, to, out, (a, b) => !wall(a, b));
      Object.assign(p, out);
      if (p.z > 6) return t;
    }
    return null;
  };
  for (const x of [6.9, 7.3, -6.9]) {
    assert.equal(walk(x, x, false), null, 'before: stuck');
    assert.ok(walk(x) < 1.2, `x ${x}: ${walk(x)}`);
  }
  assert.equal(walk(0), null);
  assert.equal(walk(4), null);
  const out = roundCorner({ x: 0, z: 0 }, { x: 0, z: 1 }, { x: 0, z: 0 }, () => true);
  assert.ok(Math.hypot(out.x, out.z) <= 0.61, 'never faster than you walk');
  assert.deepEqual(roundCorner({ x: 0, z: 0 }, { x: 0.8, z: 0.6 }, { x: 0.8, z: 0.3 }, () => true), { x: 0.8, z: 0.3 }, 'a wall you brush changes nothing');
});
