// V_127: less work a frame on a slow phone, with the same picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { listDrawers, toWalk } from '../js/world3d-walk.js?v=131';
import { worldSource } from './world-source.mjs';

test('V_127 a mesh with room for many and none in it is not drawn, and is there again with its first copy', () => {
  const root = new THREE.Group();
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial(), 8);
  const sign = new THREE.Sprite();
  root.add(marks, sign);
  listDrawers(root);
  marks.count = 0;
  assert.deepEqual(toWalk([root], []), [sign]);
  assert.equal(root.drawnItself, 1);
  marks.count = 3;
  assert.deepEqual(toWalk([root], []), [marks, sign]);
});

/** `_updateInkCull` out of the world, to run on a stand-in: the world itself needs a page. */
const inkCull = () => {
  const src = worldSource();
  const from = src.indexOf('  _updateInkCull(third = -1) {');
  const body = src.slice(from, src.indexOf('\n  }\n', from) + 4).trim();
  return new Function('inRange', `return { ${body} }._updateInkCull;`)((sq, m) => sq < m * m);
};

test('V_127 the outlines of the movers are looked at in thirds: after three frames every one is right, and none twice', () => {
  const line = (x) => { const o = new THREE.LineSegments(); o.userData.ink = true; o.position.x = x; o.updateMatrixWorld(); return o; };
  const lines = Array.from({ length: 11 }, (_, i) => line(i * 10));
  const street = new THREE.Group(); street.add(...lines);
  let still = 0;
  const w = { exteriorGroup: { children: [street] }, _inkLines: lines, camera: { position: { x: 0, z: 0 } }, view: { v: { ink: 45 } }, cityBatch: { cullInk: () => { still++; } }, run: inkCull() };
  const seen = []; for (const o of lines) { const e = o.matrixWorld; Object.defineProperty(o, 'matrixWorld', { get() { seen.push(o); return e; } }); }
  for (const k of [0, 1, 2]) {
    const n = seen.length; w.run(k); assert.ok(seen.length - n <= 4, 'a third of them');
  }
  assert.equal(seen.length, 11); assert.equal(new Set(seen).size, 11);
  assert.equal(still, 1, 'the standing ones once');
  assert.deepEqual(lines.map((o) => o.userData.inkShown), lines.map((_, i) => i * 10 < 45));
});
