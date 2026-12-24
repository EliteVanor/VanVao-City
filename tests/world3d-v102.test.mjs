// V_102: the neighbours: where they are, what they say, hearts and favours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as N from '../js/world3d-neighbours-logic.js?v=109';
import { HOBBIES } from '../js/world3d-hobbies-logic.js?v=109';
import * as L from '../js/world3d-logic.js?v=109';
import { buildSidewalkGraph } from '../js/world3d-crowd-logic.js?v=109';
import { roadSegments, doorPoint } from '../js/world3d-city-logic.js?v=109';
import { wrapBubble } from '../js/world3d-talk-logic.js?v=109';
import { ALBUM, albumMatches } from '../js/world3d-album-logic.js?v=109';
import { lockMove, lockStart } from '../js/world3d-look-logic.js?v=109';
import { nearestRoadPoint } from '../js/world3d-gps-logic.js?v=109';

const { NEIGHBOUR, NEIGHBOURS } = N;
const blocked = (x, z) => L.isWaterPoint(x, z) || L.resolveBuildingCollisions(x, z, 0.4, L.BUILDINGS, 0, { solidEnterable: true }).hit;
const graph = buildSidewalkGraph(roadSegments(L.WORLD), [], { blocked });
/** Metres from a point to the nearest sidewalk edge that crosses no road. */
const offWalk = (x, z) => {
  let best = Infinity;
  for (const a of graph.nodes) for (const e of a.edges) {
    if (e.light) continue;
    const b = graph.nodes[e.to];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(a.x + dx * t - x, a.z + dz * t - z));
  }
  return best;
};

test('v102: twelve neighbours, pure names, one look each', () => {
  assert.equal(NEIGHBOURS.length, NEIGHBOUR.count);
  assert.equal(new Set(NEIGHBOURS.map((r) => r.id)).size, 12);
  assert.equal(new Set(NEIGHBOURS.map((r) => r.name)).size, 12);
  for (const r of NEIGHBOURS) {
    for (const p of L.FORBIDDEN_NPC_PREFIXES) assert.ok(!r.name.toLowerCase().startsWith(`${p.toLowerCase()} `), `${r.name} starts with ${p}`);
    assert.equal(r.look.length, 3);
    assert.equal(r.at.length, 4);
    assert.equal(r.spots.length, 4);
  }
});

test('v102: everyone walks a whole day on the sidewalk and gets to every place in time', () => {
  for (const r of NEIGHBOURS) {
    const reached = [false, false, false, false];
    let was = N.neighbourAt(r, 0);
    for (let i = 1; i <= 600; i++) {
      const p = N.neighbourAt(r, i / 600);
      assert.ok(Math.hypot(p.x - was.x, p.z - was.z) <= NEIGHBOUR.speed * (NEIGHBOUR.dayS / 600) + 0.01, `${r.id} never jumps`);
      if (i % 10 === 0) assert.ok(offWalk(p.x, p.z) < 0.7, `${r.id} is on the sidewalk at ${i / 600} (${p.x}, ${p.z})`);
      if (!p.moving && Math.hypot(p.x - r.at[p.part][0], p.z - r.at[p.part][1]) < 0.01) reached[p.part] = true;
      was = p;
    }
    assert.deepEqual(reached, [true, true, true, true], r.id);
  }
});

test('v102: no place is at a door or a shop, where F already means something', () => {
  for (const r of NEIGHBOURS) for (const [x, z] of r.at) {
    assert.equal(L.findNearestDoorBuilding(x, z, 0)?.id, undefined, `${r.id} ${x},${z}`);
    assert.equal(L.findNearestShop(x, z, 0)?.id, undefined, `${r.id} ${x},${z}`);
  }
});

test('v102: what they ask for exists, and a car can get there', () => {
  const built = (id) => L.BUILDINGS.find((b) => b.id === id);
  for (const r of NEIGHBOURS) {
    assert.ok(built(r.dish.from), r.dish.from);
    assert.ok(ALBUM.find((e) => e.id === r.photo)?.at, r.photo);
    assert.ok(r.ride.at || built(r.ride.to), r.ride.to);
    const to = r.ride.at ? { x: r.ride.at[0], z: r.ride.at[1] } : doorPoint(built(r.ride.to));
    const road = nearestRoadPoint(to.x, to.z);
    // The two big sights of Saigon stand in the middle of their block, 56 m from its roads.
    assert.ok(Math.hypot(road.x - to.x, road.z - to.z) < (r.ride.at ? 57 : 40), `${r.id} ${r.ride.name}`);
    assert.ok(Math.min(...r.at.map(([x, z]) => Math.hypot(x - road.x, z - road.z))) > 45, `${r.id}: the ride goes somewhere`);
  }
});

test('v102: twelve lines and more each, on two rows, and none twice in ten talks', () => {
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const r of NEIGHBOURS) {
    const all = [...r.say, ...r.warm, ...r.close, r.rain, r.night];
    assert.ok(new Set(all).size >= 12, r.id);
    for (const line of all) for (const row of wrapBubble(line)) assert.ok(row.length <= 22, `${r.id}: ${row}`);
    for (const hearts of [0, 3, 5]) {
      const recent = [];
      for (let i = 0; i < 60; i++) {
        const line = N.neighbourLine(r, { time: 'day', weather: 'clear' }, { hearts, last: hearts ? 'dish' : null, recent, rand });
        assert.ok(line && !recent.includes(line), `${r.id} repeats "${line}"`);
        recent.push(line);
        if (recent.length > NEIGHBOUR.remember - 1) recent.shift();
      }
    }
  }
});

test('v102: hearts only grow, three favours a day, one for each person', () => {
  const b = N.createNeighbourBook();
  N.openDay(b, '2026-12-24');
  assert.equal(N.greet(b, 'kim-chi'), true);
  assert.equal(N.greet(b, 'kim-chi'), false, 'one greeting a day counts');
  assert.equal(N.greet(b, 'nobody'), false);
  assert.ok(N.thank(b, 'kim-chi', 'cat').cash > 0);
  assert.equal(N.thank(b, 'kim-chi', 'dish'), null, 'the same person asks once a day');
  assert.ok(N.thank(b, 'tan-loc', 'fish'));
  assert.ok(N.thank(b, 'thao-my', 'photo'));
  assert.equal(N.thank(b, 'bich-lien', 'dish'), null, 'three a day');
  const before = N.pointsOf(b, 'kim-chi');
  assert.equal(N.openDay(b, '2026-12-24'), false);
  assert.equal(N.openDay(b, '2026-12-01'), false, 'a clock turned back opens nothing');
  assert.equal(N.openDay(b, '2027-03-01'), true, 'weeks away cost nothing');
  assert.equal(N.pointsOf(b, 'kim-chi'), before);
  assert.equal(N.favoursLeft(b), 3);
});

test('v102: the gift comes once at three hearts, the friend once at five', () => {
  const b = N.createNeighbourBook();
  let [gifts, friends, days] = [0, 0, 0];
  for (; days < 30; days++) {
    N.openDay(b, `2027-01-${String(days + 1).padStart(2, '0')}`);
    N.greet(b, 'huu-phuoc');
    const kind = N.favourKind(b, 'huu-phuoc');
    if (days === 0) assert.equal(kind, 'cat', 'the first favour is close by');
    else assert.notEqual(kind, b.last.get('huu-phuoc'), 'never the same thing twice');
    const got = N.thank(b, 'huu-phuoc', kind);
    if (got.gift) { gifts += 1; assert.equal(got.hearts, 3); assert.ok(got.cash >= NEIGHBOUR.giftCash); }
    if (got.friend) { friends += 1; assert.equal(got.hearts, 5); assert.ok(days <= 7, `friends after ${days + 1} days`); }
  }
  assert.deepEqual([gifts, friends], [1, 1]);
});

test('v102: a save of any shape loads, and a good one comes back whole', () => {
  for (const bad of [null, 5, 'x', [], { pts: 'x', helped: 3 }, { pts: { 'kim-chi': 'NaN', __proto__: 4, nobody: 9 }, day: 7, last: { 'kim-chi': 'bank' }, helped: ['nobody', 4], total: -3 }]) {
    const b = N.cleanNeighbourBook(bad);
    assert.equal(N.allHearts(b), 0);
    assert.equal(b.day, null);
    assert.equal(b.total, 0);
    assert.deepEqual(b.helped, []);
    assert.equal(b.last.size, 0);
  }
  const b = N.createNeighbourBook();
  N.openDay(b, '2026-12-24');
  N.greet(b, 'kim-chi');
  N.thank(b, 'kim-chi', 'cat');
  assert.deepEqual(N.cleanNeighbourBook(JSON.parse(JSON.stringify(N.packNeighbourBook(b)))), b);
});

test('v102: a lost cat sits on the same block, a short walk away', () => {
  for (const r of NEIGHBOURS) for (const [x, z] of r.at) for (let seed = 0; seed < 12; seed++) {
    const c = N.catSpot(r, x, z, seed);
    const d = Math.hypot(c.x - x, c.z - z);
    assert.ok(d > 12 && d < 62, `${r.id} ${d}`);
    assert.ok(offWalk(c.x, c.z) < 0.7);
  }
});

test('v102: the album picture needs a friend with five hearts in the frame', () => {
  const e = ALBUM.find((q) => q.id === 'hang-xom');
  assert.ok(e && !e.at);
  const world = readFileSync(new URL('../js/world3d-album.js', import.meta.url), 'utf8');
  assert.match(world, /close: w\.neighbours\.list\.filter\([^;]*>= 5/);
  assert.equal(typeof albumMatches, 'function');
});

test('v102: the crowd did not grow and nothing about neighbours goes over the network', () => {
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.match(src, /TARGET - NEIGHBOURS\.length/);
  const mp = readFileSync(new URL('../js/world3d-mp-logic.js', import.meta.url), 'utf8');
  assert.ok(!/neighbour|resident/i.test(mp));
});

test('v102: the jump there and back when the mouse is caught never turns the view, a fast hand does', () => {
  const run = (moves) => { const st = lockStart(); const sum = { x: 0, y: 0 }; for (const [x, y] of moves) { lockMove(st, x, y); sum.x += st.dx; sum.y += st.dy; } return sum; };
  // As Chrome sent it, moves of nothing first.
  assert.deepEqual(run([[0, 0], [0, 0], [640, 360], [-640, -360], [-640, -360], [0, 0], [0, 0]]), { x: 0, y: 0 });
  assert.deepEqual(run([[0, 0], [640, 360], [-640, -360], [12, 3]]), { x: 12, y: 3 }, 'the hand after it counts');
  assert.deepEqual(run([[0, 0], [5, 0], [410, 20], [452, 18]]), { x: 457, y: 18 }, 'a flick loses one move at most');
});

test('v103: everyone has a hobby to show, small enough for a sidewalk', () => {
  assert.deepEqual(Object.keys(HOBBIES).sort(), NEIGHBOURS.map((r) => r.id).sort());
  for (const [id, h] of Object.entries(HOBBIES)) {
    assert.equal(h.arms.length, 4, id);
    assert.ok(h.pieces.length >= 6 && h.pieces.length <= 45, `${id}: ${h.pieces.length} pieces`);
    for (const [shape, x, y, z, sx, sy, sz, color] of h.pieces) {
      assert.ok(['b', 'c', 'cx', 'co', 'k'].includes(shape), `${id} ${shape}`);
      assert.ok([x, y, z, sx, sy, sz].every(Number.isFinite) && Math.min(sx, sy, sz) > 0, id);
      assert.match(color, /^#[0-9a-f]{6}$/, id);
      assert.ok(Math.abs(x) + sx / 2 < 1.35 && z + sz / 2 < 1.8 && y + sy / 2 < 2.4, `${id}: a piece sticks out (${x}, ${y}, ${z})`);
    }
  }
});
