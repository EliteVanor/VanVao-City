import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAP_FRAME, GPS_RULES, mapToWorld, worldToMap, clampPin, pinTap, pinReached,
  nearestRoadPoint, buildRoadGraph, planRoute, routeLength, needsReplan,
} from '../js/world3d-gps-logic.js?v=137';
import { WORLD } from '../js/world3d-logic.js?v=137';
import { roadSegments } from '../js/world3d-city-logic.js?v=137';

const SEGS = roadSegments(WORLD);
const onRoad = (p) => SEGS.some((s) => (s.axis === 'x'
  ? Math.abs(p.x - s.at) < 0.01 && p.z >= s.min - 0.01 && p.z <= s.max + 0.01
  : Math.abs(p.z - s.at) < 0.01 && p.x >= s.min - 0.01 && p.x <= s.max + 0.01));

test('V_43 map pixels and world points round-trip on any canvas size', () => {
  for (const W of [82, 156, 260, 520]) {
    for (const [x, z] of [[0, 0], [-300, 280], [350, -300]]) {
      const px = worldToMap(x, z, W);
      const back = mapToWorld(px.x, px.y, W);
      assert.ok(Math.abs(back.x - x) < 1e-9 && Math.abs(back.z - z) < 1e-9);
    }
  }
  // Same frame as the map renderer: (x + 525) * W / 1160.
  assert.equal(worldToMap(-525, -335, 1160).x, 0);
  assert.equal(worldToMap(-525, -335, 1160).y, 0);
  assert.equal(MAP_FRAME.span, 1160);
  for (const [x, z] of [[WORLD.minX, WORLD.minZ], [WORLD.oceanMaxX, WORLD.minZ], [WORLD.minX, WORLD.maxZ], [WORLD.oceanMaxX, WORLD.maxZ]]) {
    const p = worldToMap(x, z, 520);
    assert.ok(p.x >= 0 && p.x <= 520 && p.y >= 0 && p.y <= 520, `corner (${x},${z}) inside map (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
  }
});

test('V_43 a pin stays inside the world; tapping the pin again clears it', () => {
  const p = clampPin(9999, -9999);
  assert.ok(p.x <= WORLD.oceanMaxX && p.z >= WORLD.minZ);
  const pin = pinTap(null, 10, 20);
  assert.deepEqual(pin, { x: 10, z: 20 });
  assert.equal(pinTap(pin, 10 + GPS_RULES.clearTapM - 1, 20), null, 'a tap on the pin removes it');
  assert.deepEqual(pinTap(pin, 100, 20), { x: 100, z: 20 }, 'a tap elsewhere moves it');
  assert.equal(pinReached(pin, 15, 25), true);
  assert.equal(pinReached(pin, 60, 20), false);
  assert.equal(pinReached(null, 0, 0), false);
});

test('V_43 the road graph joins every road into one network', () => {
  const g = buildRoadGraph(SEGS);
  assert.ok(g.nodes.length >= 25, `crossings and ends (${g.nodes.length})`);
  for (const n of g.nodes) assert.ok(onRoad(n), `node ${n.x},${n.z} on a road`);
  // Every node reachable from the first one.
  const adj = g.nodes.map(() => []);
  for (const [u, v] of g.edges) { adj[u].push(v); adj[v].push(u); }
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) for (const v of adj[stack.pop()]) if (!seen.has(v)) { seen.add(v); stack.push(v); }
  assert.equal(seen.size, g.nodes.length, 'one connected network');
});

test('V_43 nearest road point snaps to a road centre line', () => {
  const p = nearestRoadPoint(5, 50, SEGS);
  assert.equal(p.x, 0);
  assert.equal(p.z, 50);
  assert.equal(p.dist, 5);
});

test('V_43 a route across town follows the roads, turning only at crossings', () => {
  const from = { x: 30, z: 60 };
  const to = { x: -150, z: -170 };
  const r = planRoute(from.x, from.z, to.x, to.z);
  assert.equal(r.onRoad, true);
  assert.deepEqual(r.points[0], from);
  assert.deepEqual(r.points.at(-1), to);
  // Inner points sit on roads, and every inner leg is axis-aligned.
  for (const p of r.points.slice(1, -1)) assert.ok(onRoad(p), `${p.x},${p.z} on a road`);
  for (let i = 1; i < r.points.length - 2; i++) {
    const a = r.points[i];
    const b = r.points[i + 1];
    assert.ok(Math.abs(a.x - b.x) < 0.01 || Math.abs(a.z - b.z) < 0.01, 'legs run along a road');
  }
  assert.ok(Math.abs(routeLength(r.points) - r.length) < 0.5, 'length matches the polyline');
  // Manhattan-ish: never shorter than straight, not absurdly longer.
  const straight = Math.hypot(to.x - from.x, to.z - from.z);
  assert.ok(r.length >= straight && r.length < straight * 1.6, `${r.length} vs ${straight}`);
});

test('V_43 the route is the shortest on the grid', () => {
  // From one crossing to the diagonal one: two blocks, 224 m either way round.
  const r = planRoute(0, 0, 112, 112);
  assert.ok(Math.abs(r.length - 224) < 0.5, `${r.length}`);
});

test('V_43 short hops, boats and aircraft go straight', () => {
  assert.equal(planRoute(0, 10, 0, 30).onRoad, false, 'same road, close by');
  assert.equal(planRoute(-50, -50, -40, -60).onRoad, false, 'next door');
  const air = planRoute(0, 0, -200, -200, { direct: true });
  assert.equal(air.points.length, 2);
});

test('V_43 a pin out at sea ends with a straight leg from the nearest road', () => {
  const r = planRoute(-100, -100, 240, 300); // V_132: really at sea (300, 80 is the south island)
  assert.equal(r.onRoad, true);
  const lastRoad = r.points.at(-2);
  assert.ok(onRoad(lastRoad));
  assert.deepEqual(r.points.at(-1), { x: 240, z: 300 });
});

test('V_43 replanning waits for movement or time', () => {
  assert.equal(needsReplan(null, 0, 0, 0), true);
  const last = { fx: 0, fz: 0, at: 10 };
  assert.equal(needsReplan(last, 1, 1, 10.2), false);
  assert.equal(needsReplan(last, GPS_RULES.replanMoveM, 0, 10.2), true);
  assert.equal(needsReplan(last, 0, 0, 10 + GPS_RULES.replanS), true);
});

test('V_43 the radar centres the player and keeps far blips on its rim', async () => {
  const { mapView, clampBlip, RADAR } = await import('../js/world3d-gps-logic.js?v=137');
  const v = mapView(156, 156, RADAR.zoom, -150, 80);
  const px = (-150 + MAP_FRAME.ox) * v.k + v.offX;
  const py = (80 + MAP_FRAME.oz) * v.k + v.offY;
  assert.ok(Math.abs(px - 78) < 1e-9 && Math.abs(py - 78) < 1e-9, 'player at the centre');
  const full = mapView(260, 260, 1, -150, 80);
  assert.equal(full.offX, 0, 'the full map does not scroll');
  const inside = clampBlip(100, 60, 156, 156);
  assert.deepEqual([inside.x, inside.y, inside.clamped], [100, 60, false]);
  const far = clampBlip(900, 78, 156, 156);
  assert.equal(far.clamped, true);
  assert.equal(far.x, 156 - RADAR.edgePx, 'on the right rim');
  assert.equal(far.y, 78, 'same direction');
  const diag = clampBlip(-500, -500, 156, 156);
  assert.ok(diag.x >= RADAR.edgePx - 1e-9 && diag.y >= RADAR.edgePx - 1e-9);
});

test('V_43 co-op pin packets are cleaned', async () => {
  const { cleanPin } = await import('../js/world3d-gps-logic.js?v=137');
  assert.equal(cleanPin({ clear: true }), null);
  assert.equal(cleanPin({ x: 'a', z: 2 }), undefined);
  assert.equal(cleanPin(null), undefined);
  assert.equal(cleanPin({ x: Infinity, z: 0 }), undefined);
  const p = cleanPin({ x: 1e9, z: -1e9 });
  assert.ok(p.x <= WORLD.oceanMaxX && p.z >= WORLD.minZ, 'clamped into the world');
});

test('V_48 every goal kind has a route colour', async () => {
  const { NAV_COLORS } = await import('../js/world3d-gps-logic.js?v=137');
  for (const k of ['pin', 'task', 'prize']) assert.match(NAV_COLORS[k], /^#[0-9a-f]{6}$/i);
});
