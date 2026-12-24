// V_75: the night market, the crowd tide, and passengers with their own hours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DISHES, MARKET, STALLS, TIDE, addLane, busyness, marketOpen, stallAt, tideMove,
} from '../js/world3d-night-logic.js?v=108';
import { CROWD, buildSidewalkGraph, newWalk, outOfSight, pickEdge, stepWalk, onRoad } from '../js/world3d-crowd-logic.js?v=108';
import { roadSegments } from '../js/world3d-city-logic.js?v=108';
import { BUILDINGS, DISTRICTS, WORLD, getDistrictAt, getTimeOfDayPalette } from '../js/world3d-logic.js?v=108';
import { RIDER_MOODS, createFare, fareStars, honkFare, moodById, moodForTask, stepFare } from '../js/world3d-ride-logic.js?v=108';

const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
const LIT = JSON.parse(src.match(/const INTERSECTIONS = (\[[\s\S]*?\]);/)[1].replace(/\s+/g, '').replace(/,\]$/, ']'));
const SEGS = roadSegments(WORLD);
const city = () => {
  const graph = buildSidewalkGraph(SEGS, LIT);
  const lane = addLane(graph, MARKET.gate, MARKET.lane);
  const places = graph.nodes.map((n, i) => (lane.includes(i) ? 'market' : getDistrictAt(n.x, n.z)?.id || 'none'));
  return { graph, lane, places };
};
const seeded = (n) => { let a = n; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };

test('market: 14 stalls with 14 dishes, clear of the road and of every building', () => {
  assert.equal(STALLS.length, 14);
  assert.equal(new Set(DISHES.map((d) => d.id)).size, 14);
  assert.equal(new Set(MARKET.sellers).size, 14);
  for (const s of STALLS) {
    assert.ok(!onRoad(s.x, s.z, SEGS), s.dish.id);
    for (const b of BUILDINGS) assert.ok(Math.abs(s.x - b.x) > b.w / 2 + 2 || Math.abs(s.z - b.z) > b.d / 2 + 1.5, `${s.dish.id} and ${b.id}`);
    assert.equal(stallAt(s.front.x, s.front.z), s, 'its own counter is the nearest');
    assert.ok(['heal', 'speed', 'jump'].includes(s.dish.effect));
  }
  assert.equal(stallAt(-29, -169), null, 'the middle of the lane buys nothing');
});

test('market: closed by day, open at night', () => {
  assert.equal(marketOpen(getTimeOfDayPalette(0.14).nightFactor), false);
  assert.equal(marketOpen(getTimeOfDayPalette(0.85).nightFactor), true);
  assert.equal(marketOpen(undefined), false);
});

test('lane: joined to the sidewalks, and a walker can go in and come out', () => {
  const { graph, lane } = city();
  assert.equal(lane.length, MARKET.lane.length);
  graph.nodes.forEach((n, i) => { for (const e of n.edges) assert.ok(graph.nodes[e.to].edges.some((b) => b.to === i), `edge ${i}-${e.to} goes both ways`); });
  for (const i of lane) for (const s of STALLS) assert.ok(Math.hypot(graph.nodes[i].x - s.x, graph.nodes[i].z - s.z) > 1.9, 'the path keeps off the stalls');
  const rand = seeded(4);
  let walk = newWalk(graph, lane[0], rand);
  let out = 0;
  for (let i = 0; i < 9000 && out < 1; i++) { walk = stepWalk(graph, walk, 2.5, 0.2, i * 0.2, rand).walk; if (!lane.includes(walk.to) && !lane.includes(walk.from)) out += 1; }
  assert.equal(out, 1, 'nobody is trapped');
});

test('pull: walkers prefer a place that draws them, and choose evenly without one', () => {
  const graph = { nodes: [{ x: 0, z: 0, edges: [{ to: 1 }, { to: 2 }] }, { x: 1, z: 0, edges: [{ to: 0 }] }, { x: 0, z: 1, edges: [{ to: 0 }] }] };
  const share = () => { const rand = seeded(2); let n = 0; for (let i = 0; i < 2000; i++) if (pickEdge(graph, 0, -1, rand).to === 1) n += 1; return n / 2000; };
  assert.ok(Math.abs(share() - 0.5) < 0.05);
  graph.pull = new Map([[1, 5]]);
  assert.ok(share() > 0.78);
  assert.ok(pickEdge(graph, 0, -1, () => 1), 'a rand of 1 still picks one');
});

test('tide: people go to the night districts after dark and come back, nobody is lost', () => {
  const { graph, places } = city();
  const rand = seeded(7);
  const people = Array.from({ length: 120 }, (_, i) => { const at = (i * 13) % graph.nodes.length; const n = graph.nodes[at]; return { x: n.x, z: n.z, walk: newWalk(graph, at, rand) }; })
    .filter((p) => graph.nodes[p.walk.from].edges.length);
  const count = (id) => people.filter((p) => places[p.walk.from] === id).length;
  const run = (time) => { for (let i = 0; i < 400; i++) { const m = tideMove(graph, places, people, { time, rand }); if (!m) break; const n = graph.nodes[m.node]; Object.assign(m.walker, { x: n.x, z: n.z, walk: m.walk }); } };
  const total = people.length;
  run('day');
  const day = ['pho-dem', 'market', 'sai-gon', 'dai-hoc'].map(count);
  run('night');
  const night = ['pho-dem', 'market', 'sai-gon', 'dai-hoc'].map(count);
  assert.ok(night[0] > day[0] && night[1] > day[1] + 3 && night[3] < day[3], `${day} -> ${night}`);
  assert.equal(people.length, total);
  assert.equal(tideMove(graph, places, people, { time: 'night', rand }), null, 'it settles');
  run('day');
  assert.ok(count('market') < night[1]);
});

test('tide: nobody appears or vanishes near a player or in the picture', () => {
  const { graph, places } = city();
  const rand = seeded(3);
  const me = { x: -20, z: -150 };
  const cam = { x: -20, z: -140, fx: 0, fz: -1 };
  const people = graph.nodes.map((n, i) => ({ x: n.x, z: n.z, walk: newWalk(graph, i, rand) })).filter((p) => graph.nodes[p.walk.from].edges.length);
  for (let i = 0; i < 200; i++) {
    const m = tideMove(graph, places, people, { time: 'night', players: [me], cam, rand });
    if (!m) break;
    const n = graph.nodes[m.node];
    for (const p of [n, m.walker]) {
      assert.ok(Math.hypot(p.x - me.x, p.z - me.z) >= CROWD.respawnMinM);
      assert.ok(outOfSight(p.x, p.z, [me], cam));
    }
    Object.assign(m.walker, { x: n.x, z: n.z, walk: m.walk });
  }
});

test('tide: every named place is a district or the market', () => {
  const ids = new Set([...DISTRICTS.map((d) => d.id), 'market']);
  for (const t of ['day', 'sunset', 'night']) for (const id of Object.keys(TIDE[t])) assert.ok(ids.has(id), `${t}: ${id}`);
  assert.equal(busyness('nowhere', 'night'), 1);
  assert.equal(busyness('pho-dem', 'noon'), TIDE.day['pho-dem']);
});

test('passengers: some ride only at their hours', () => {
  const at = (time) => new Set(Array.from({ length: 80 }, (_, i) => moodForTask(`taxi-${i}`, time).id));
  assert.ok(at('night').has('sleepy') && !at('day').has('sleepy'));
  assert.ok(at('day').has('tourist') && !at('night').has('tourist'));
  assert.ok(at('sunset').has('hungry'));
  for (const m of RIDER_MOODS) assert.ok(!m.times || m.times.every((t) => ['day', 'sunset', 'night'].includes(t)));
});

test('passengers: each new one gives 5 stars for the ride they like', () => {
  const drive = (id, speed, s) => { let f = createFare(moodById(id)); for (let i = 0; i < s * 20; i++) f = stepFare(f, { speed }, 0.05); return fareStars(f.score); };
  assert.equal(drive('tourist', 10, 18), 5);
  assert.ok(drive('tourist', 30, 10) <= 1);
  assert.equal(drive('sleepy', 14, 15), 5);
  assert.equal(drive('hungry', 20, 14), 5);
});

test('passengers: the horn wakes only the sleepy one, once per moment', () => {
  const sleepy = createFare(moodById('sleepy'));
  const woken = honkFare(sleepy);
  assert.ok(woken.score < sleepy.score);
  assert.equal(honkFare(woken).score, woken.score);
  const calm = createFare(moodById('calm'));
  assert.equal(honkFare(calm), calm);
  assert.equal(honkFare(null), null);
});
