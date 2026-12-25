// V_108: two cars that turn into one lane side by side, and the sidewalks downtown.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { givesWay, nearestLaneEntry, roadSegments, trafficLane } from '../js/world3d-city-logic.js?v=120';
import { buildSidewalkGraph } from '../js/world3d-crowd-logic.js?v=120';
import { MARKET, addLane } from '../js/world3d-night-logic.js?v=120';
import { BUILDINGS, VEHICLE_SPECS, WORLD, isWaterPoint, resolveBuildingCollisions } from '../js/world3d-logic.js?v=120';

const car = (id, x, z, more = {}) => ({ id, kind: 'car', x, z, yaw: 0, speed: 11, ...more });

test('V_108: of two cars side by side in one lane exactly one gives way, the one behind', () => {
  const a = car('a', 0, 0);
  const b = car('b', 1.2, 1.5);
  assert.equal(givesWay(a, [a, b], 0, 1), true);
  assert.equal(givesWay(b, [a, b], 0, 1), false);
  const twin = car('c', 0, 0); // on the very same spot
  assert.notEqual(givesWay(a, [a, twin], 0, 1), givesWay(twin, [a, twin], 0, 1));
});

test('V_108: the next lane, the other way, a scooter on the edge and a standing car do not count', () => {
  const a = car('a', 4, 0);
  for (const o of [car('o', 6.4, 1), car('o', 4, 1, { yaw: Math.PI }), car('o', 6.2, 1, { kind: 'bike' }), car('o', 4, 1, { speed: 0 }), car('o', 4, 1, { kind: 'heli' }), car('o', 4, 6)]) {
    assert.equal(givesWay(a, [a, o], 0, 1), false, JSON.stringify(o));
  }
});

test('V_108: two that merge into one lane end one behind the other', () => {
  const a = car('a', 4, 0); const b = car('b', 5.4, 0.6);
  for (let t = 0; t < 4; t += 1 / 30) {
    const slow = [a, b].map((c) => givesWay(c, [a, b], 0, 1));
    [a, b].forEach((c, i) => {
      c.speed += ((slow[i] ? 5 : 11.2) - c.speed) * Math.min(1, 3.8 / 30);
      c.z += c.speed / 30;
      c.x += (4.7 - c.x) / 30;
    });
  }
  assert.ok(Math.abs(a.z - b.z) > 4, `${Math.abs(a.z - b.z).toFixed(1)} m apart`);
});

test('V_108: no two vehicles start on the same spot of a lane', () => {
  const extra = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8').match(/const EXTRA_AI_ROUTES = \{([\s\S]*?)\n\};/)[1];
  const more = new Map([...extra.matchAll(/'([\w-]+)': \{ loop: '(\w+)' \}/g)].map((m) => [m[1], m[2]]));
  assert.ok(more.size >= 4);
  const starts = VEHICLE_SPECS.map((v) => {
    const loop = (!v.parked && v.loop) || more.get(v.id);
    const lane = loop && trafficLane(loop, v.kind);
    const [x, z] = lane ? nearestLaneEntry({ [loop]: lane }, v.x, v.z).pt : [v.x, v.z];
    return { id: v.id, x, z, y: v.y || 0 };
  });
  for (const a of starts) for (const b of starts) if (a.id < b.id && Math.abs(a.y - b.y) < 3) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3, `${a.id} and ${b.id}`);
});

const blocked = (x, z) => isWaterPoint(x, z) || resolveBuildingCollisions(x, z, 0.4, BUILDINGS, 0, { solidEnterable: true }).hit;
const LIT = [[0, 0], [112, 0], [-112, 0], [0, -112], [0, 112], [112, -112], [112, 112], [-112, -112]];

test('V_108: every downtown street has two sidewalks, and none goes through a house', () => {
  const g = buildSidewalkGraph(roadSegments(WORLD), LIT, { blocked });
  addLane(g, MARKET.gate, MARKET.lane);
  // from one corner every other corner of the four middle blocks can be walked to, without a zebra: round each block
  const at = (x, z) => g.nodes.findIndex((n) => Math.hypot(n.x - x, n.z - z) < 0.2);
  for (const [cx, cz] of [[56, 56], [-56, 56], [56, -56], [-56, -56]]) {
    const start = at(cx - 45.2, cz - 45.2);
    const seen = new Set([start]); const todo = [start];
    while (todo.length) for (const e of g.nodes[todo.pop()].edges) if (!e.light && !seen.has(e.to)) { seen.add(e.to); todo.push(e.to); }
    for (const [sx, sz] of [[1, -1], [1, 1], [-1, 1]]) assert.ok(seen.has(at(cx + sx * 45.2, cz + sz * 45.2)), `block ${cx},${cz}: corner ${sx},${sz}`);
  }
  for (const [i, a] of g.nodes.entries()) for (const e of a.edges) {
    if (e.to < i || e.light) continue;
    const b = g.nodes[e.to];
    const n = Math.ceil(e.len);
    let hit = 0;
    for (let k = 1; k < n; k++) hit += blocked(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n);
    assert.ok(hit <= 1, `${a.x},${a.z} to ${b.x},${b.z}: ${hit} m inside a house`);
  }
});
