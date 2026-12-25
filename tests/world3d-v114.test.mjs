// V_114: whoever left the sidewalk walks back to a place they can reach, not through a house.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSidewalkGraph, joinWalk, walkPoint } from '../js/world3d-crowd-logic.js?v=120';
import { BUILDINGS, WORLD, isWaterPoint, resolveBuildingCollisions } from '../js/world3d-logic.js?v=120';
import { roadSegments } from '../js/world3d-city-logic.js?v=120';

const hit = (x, z, r) => resolveBuildingCollisions(x, z, r, BUILDINGS, 0, { solidEnterable: true }).hit;
const graph = buildSidewalkGraph(roadSegments(WORLD), [], { blocked: (x, z) => isWaterPoint(x, z) || hit(x, z, 0.4) });
const clearFrom = (x, z) => (tx, tz) => {
  const n = Math.max(1, Math.ceil(Math.hypot(tx - x, tz - z) / 1.2));
  for (let i = 1; i <= n; i++) if (hit(x + ((tx - x) * i) / n, z + ((tz - z) * i) / n, 0.35)) return false;
  return true;
};

test('V_114: from nearly everywhere in the city there is a way back that meets no house', () => {
  let all = 0;
  let through = 0;
  for (let x = -170; x <= 170; x += 7) {
    for (let z = -170; z <= 170; z += 7) {
      if (isWaterPoint(x, z) || hit(x, z, 0.7)) continue;
      all++;
      const walk = joinWalk(graph, x, z, clearFrom(x, z));
      assert.ok(!walk.light && !walk.waiting && walk.from !== walk.to);
      const p = walkPoint(graph, walk);
      assert.ok(Number.isFinite(p.x + p.z));
      if (!clearFrom(x, z)(p.x, p.z)) through++;
    }
  }
  assert.ok(all > 500, `${all} places`);
  assert.ok(through / all < 0.02, `${through} of ${all} go through a house`);
});

test('V_114: the nearest place wins, a wall in between moves it on, a graph without edges has none', () => {
  const g = { nodes: [{ x: 0, z: 0, edges: [{ to: 1 }, { to: 2, light: 'ns' }] }, { x: 20, z: 0, edges: [{ to: 0 }] }, { x: 0, z: 9, edges: [{ to: 0, light: 'ns' }, { to: 3 }] }, { x: 20, z: 9, edges: [{ to: 2 }] }] };
  assert.deepEqual(joinWalk(g, 5, 3, () => true), { from: 0, to: 1, light: null, t: 5, waiting: false });
  assert.equal(joinWalk(g, 5, 3, (x, z) => z > 4).from, 2, 'a house on the near side');
  assert.equal(joinWalk(g, 5, 3, () => false).from, 0, 'shut in: the nearest');
  assert.equal(joinWalk({ nodes: [{ x: 0, z: 0, edges: [] }] }, 5, 3, () => true), null);
});
