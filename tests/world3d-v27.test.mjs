// V_27: draw-call savings must not change what is drawn. compactGeometry merges the face groups of
// multi-material meshes; every triangle must keep the material it had.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { compactGeometry, compactMaterialGroups, materialPattern } from '../js/world3d-batch.js?v=118';

const triMaterials = (geo, mats) => {
  const out = [];
  const groups = geo.groups;
  for (const g of groups) for (let i = g.start; i < g.start + g.count; i += 3) {
    const tri = [geo.index.array[i], geo.index.array[i + 1], geo.index.array[i + 2]].sort((a, b) => a - b).join(',');
    out.push([tri, mats[g.materialIndex]]);
  }
  return new Map(out);
};

test('compact groups: a 6-material wall/roof box draws in 2 groups and every triangle keeps its material', () => {
  const geo = new THREE.BoxGeometry(4, 6, 3);
  const F = new THREE.MeshBasicMaterial(); const R = new THREE.MeshBasicMaterial(); const W = new THREE.MeshBasicMaterial();
  const far = [F, F, R, R, F, F];
  const near = [W, W, R, R, W, W]; // setNear swaps to an array with the same pattern
  const next = compactGeometry(geo, materialPattern(far, geo.groups));
  assert.equal(next.groups.length, 2);
  assert.equal(next.index.count, geo.index.count, 'no triangle lost or doubled');
  for (const mats of [far, near]) {
    const before = triMaterials(geo, mats);
    const after = triMaterials(next, mats);
    assert.equal(after.size, before.size);
    for (const [tri, m] of before) assert.equal(after.get(tri), m, `triangle ${tri} changed material`);
  }
  assert.equal(next.attributes.position, geo.attributes.position, 'vertex data is shared, not copied');
});

test('compact groups: nothing to merge leaves the mesh alone; same shape + pattern reuses one geometry', () => {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const six = Array.from({ length: 6 }, () => new THREE.MeshBasicMaterial());
  assert.equal(compactGeometry(geo, materialPattern(six, geo.groups)), null);
  const A = new THREE.MeshBasicMaterial(); const B = new THREE.MeshBasicMaterial();
  const one = new THREE.Mesh(geo, [A, A, B, B, A, A]);
  const two = new THREE.Mesh(geo, [B, B, A, A, B, B]);
  const root = new THREE.Group(); root.add(one, two, new THREE.Mesh(geo, A));
  assert.equal(compactMaterialGroups(root), 8, 'two meshes, 4 group draws saved each');
  assert.equal(one.geometry, two.geometry, 'cached and shared');
  assert.equal(root.children[2].geometry, geo, 'single-material meshes untouched');
  assert.ok(one.geometry.userData.shared, 'marked shared so disposal skips it');
});
