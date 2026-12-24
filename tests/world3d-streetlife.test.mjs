import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  makeRng, roadSpans, planStreetLife, wireHeight, planPigeons, createPigeon, stepPigeon, PIGEON_RULES, PIGEON_PLAZAS,
  createFootprintTrail, stepFootprints, footprintAlpha, isBeachSand, FOOTPRINT_RULES,
} from '../js/world3d-streetlife-logic.js?v=110';
import { WORLD } from '../js/world3d-logic.js?v=110';

test('street life plan is deterministic and stays on sidewalks, off roads and intersections', () => {
  const a = planStreetLife({ seed: 5 });
  const b = planStreetLife({ seed: 5 });
  assert.deepEqual(a, b);
  assert.ok(a.scooters.length > 60, `scooters ${a.scooters.length}`);
  assert.ok(a.cafes.length > 15, `cafes ${a.cafes.length}`);
  assert.ok(a.poles.length > 40 && a.wires.length > 20);
  const onRoad = (x, z) => WORLD.roadsX.some((rx) => Math.abs(x - rx) < 8.5) && WORLD.roadsZ.some((rz) => Math.abs(z - rz) < 8.5);
  for (const p of [...a.scooters, ...a.cafes, ...a.poles]) assert.equal(onRoad(p.x, p.z), false, `prop in an intersection at ${p.x},${p.z}`);
  for (const sc of a.scooters) {
    const dX = Math.min(...WORLD.roadsX.map((rx) => Math.abs(sc.x - rx)));
    const dZ = Math.min(...WORLD.roadsZ.map((rz) => Math.abs(sc.z - rz)));
    assert.ok(Math.min(dX, dZ) > 10.5, 'scooters park on the sidewalk past the curb');
  }
});

test('street life respects the isClear filter', () => {
  const none = planStreetLife({ isClear: () => false });
  assert.equal(none.scooters.length + none.cafes.length + none.poles.length + none.wires.length, 0);
});

test('wires sag in the middle and strands hang below each other', () => {
  const mid = wireHeight(8, 8, 0.5, 0);
  assert.ok(mid < wireHeight(8, 8, 0.05, 0));
  assert.ok(wireHeight(8, 8, 0.5, 1) < mid);
  assert.equal(roadSpans().length, WORLD.roadsX.length + WORLD.roadsZ.length);
});

test('pigeons peck at home, scatter when the player is close, circle, then land back home', () => {
  let p = createPigeon({ x: 0, z: 0, rMin: 2, rMax: 3 }, 1, makeRng(3));
  p = stepPigeon(p, 0.1, 50, 50);
  assert.equal(p.phase, 'peck');
  p = stepPigeon(p, 0.1, p.hx + 1, p.hz);
  assert.equal(p.phase, 'fly');
  let maxY = 0;
  for (let t = 0; t < PIGEON_RULES.flyTime + 0.5; t += 0.05) { p = stepPigeon(p, 0.05, 80, 80); maxY = Math.max(maxY, p.y); }
  assert.ok(maxY > 4, 'flies up high');
  assert.equal(p.phase, 'peck');
  assert.equal(p.y, 0);
  const all = planPigeons();
  assert.equal(all.length, PIGEON_PLAZAS.reduce((s, q) => s + q.count, 0));
  assert.equal(planPigeons(() => false).length, 0);
});

test('footprints: only on dry beach sand, alternate feet, fixed pool, fade then vanish', () => {
  assert.equal(isBeachSand(190, 0), true);
  assert.equal(isBeachSand(100, 0), false);
  let tr = createFootprintTrail();
  for (let i = 0; i < 200; i++) tr = stepFootprints(tr, 0.05, { x: 190, z: i * 0.4, y: 0 });
  assert.ok(tr.prints.length > 0 && tr.prints.length <= FOOTPRINT_RULES.pool);
  const sides = tr.prints.slice(-2).map((p) => Math.sign(p.x - 190));
  assert.notEqual(sides[0], sides[1]);
  let sw = createFootprintTrail();
  for (let i = 0; i < 50; i++) sw = stepFootprints(sw, 0.05, { x: 190, z: i, y: 0, swimming: true });
  assert.equal(sw.prints.length, 0);
  assert.equal(footprintAlpha(0), 1);
  assert.equal(footprintAlpha(FOOTPRINT_RULES.life), 0);
  for (let i = 0; i < 300; i++) tr = stepFootprints(tr, 0.05, { x: 0, z: 0, y: 0 });
  assert.equal(tr.prints.length, 0, 'old prints expire');
});

test('street life logic stays free of DOM and Three.js', () => {
  const src = fs.readFileSync(new URL('../js/world3d-streetlife-logic.js', import.meta.url), 'utf8');
  assert.equal(/THREE|document\.|window\./.test(src), false);
});
