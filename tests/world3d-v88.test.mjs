// V_88 steady frames: no single frame pays for a whole distance check or a new house.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { CityBatch } from '../js/world3d-city-batch.js?v=91';
import { runNow } from '../js/world3d-slices.js?v=91';
import { mergePieces } from '../js/world3d-kit.js?v=91';

test('V_88 house details: the quick way gives the same corners, directions and colours', () => {
  const pieces = [['b', 1, 2, 3, 2, 1, 0.5, '#ff8040', 0.7], ['cx', -4, 1, 0, 3, 0.4, 0.4, '#20c0ff', 0], ['co', 0, 5, 2, 1, 1, 0.2, '#fff', Math.PI / 2]];
  const { geometry, edges } = mergePieces(pieces);
  const pos = geometry.attributes.position; const nrm = geometry.attributes.normal;
  // The first piece by hand: a box, stretched, turned, moved.
  const box = new THREE.BoxGeometry(2, 1, 0.5).rotateY(0.7).translate(1, 2, 3);
  const at = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)];
  for (let i = 0; i < 24; i++) {
    at(box.attributes.position, i).forEach((v, k) => assert.ok(Math.abs(v - at(pos, i)[k]) < 1e-5));
    at(box.attributes.normal, i).forEach((v, k) => assert.ok(Math.abs(v - at(nrm, i)[k]) < 1e-5));
  }
  for (let i = 0; i < nrm.count; i++) assert.ok(Math.abs(Math.hypot(...at(nrm, i)) - 1) < 1e-5);
  const c = new THREE.Color('#ff8040');
  assert.deepEqual([...geometry.attributes.color.array.slice(0, 3)], [c.r, c.g, c.b].map((v) => Math.round(v * 255)));
  for (const g of [geometry, edges]) {
    const { center, radius } = g.boundingSphere; const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) assert.ok(Math.hypot(p.getX(i) - center.x, p.getY(i) - center.y, p.getZ(i) - center.z) <= radius + 1e-5, 'inside the ball');
  }
});

test('V_88 the distance check does one part a frame, and a house without details is asked once', () => {
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.match(src, /if \(part === 1\) this\._updateBuildingLod\(false\);\n\s*else if \(part === 2\) this\._updateDetailCull\(\);\n\s*else if \(part === 3\) this\._updateInkCull\(\);/);
  assert.match(src, /visible && item\.kit === null && item\.kitFactory && builds < maxBuilds/);
});

test('V_88 a house whose details just came is brought up to date at once', () => {
  const ext = new THREE.Group(); const flat = new THREE.MeshBasicMaterial();
  const houses = Array.from({ length: 5 }, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(), flat)); ext.add(g); g.isAsleep = true; return g; });
  ext.updateMatrixWorld(true);
  const b = runNow(new CityBatch(ext, { still: houses }).build());
  assert.equal(b.toWalk(ext.children).includes(houses[2]), false);
  houses[2].add(new THREE.LineSegments()); houses[2].children[0].visible = false;
  b.refresh(houses[2]);
  assert.equal(b.toWalk(ext.children).includes(houses[2]), true);
  assert.equal(b.meshes[0].shown.reduce((x, y) => x + y, 0), 4);
  b.refresh(new THREE.Group()); // not in the batch: nothing happens
});
