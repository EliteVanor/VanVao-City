// V_121: code health. Each test here is a bug that the review of round 18 found.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { batchStaticMeshes } from '../js/world3d-batch.js?v=120';
import { crayonBase, crayonLayerOf, setupCrayonArray } from '../js/world3d-crayon-array.js?v=120';

const fill = (color, seed, { border = true, repeat = 1 } = {}) => {
  const map = new THREE.Texture();
  map.repeat.set(repeat, repeat);
  map.userData.crayon = [...crayonBase(color, '#fbf7ec'), crayonLayerOf(seed, border)];
  const m = new THREE.MeshToonMaterial({ map });
  m.userData.shared = true;
  return m;
};

test('a figure built again leaves nothing on the graphics chip (its head was split into new shapes every time)', () => {
  setupCrayonArray({ getContext: () => ({}) }, () => {});
  const paper = new THREE.MeshBasicMaterial();
  const red = fill('#ff0000', 1);
  const head = (geo) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(geo, [red, red, red, red, paper, red]);
    g.add(box, new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), red));
    batchStaticMeshes(g);
    return box.geometry;
  };
  const kept = new THREE.BoxGeometry(1, 1, 1);
  kept.userData.shared = true;
  const first = head(kept);
  assert.notEqual(first, kept, 'the crayon sides moved out');
  assert.equal(head(kept), first, 'a shared head gives the same shape every time');
  assert.ok(first.userData.shared);
  assert.ok(!head(new THREE.BoxGeometry(1, 1, 1)).userData.shared, 'a shape of one mesh is freed with that mesh');
});
