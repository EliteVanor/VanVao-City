// V_117: only the small things near the camera go to the graphics chip.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { NearInstances, NearSet } from '../js/world3d-near.js?v=122';

const row = (n, tint = true) => { // copies at x = 0, 10, 20, ...
  const mesh = new NearInstances(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    mesh.setMatrixAt(i, m.makeTranslation(i * 10, 0, 0));
    if (tint) mesh.setColorAt(i, new THREE.Color(i / n, 0, 0));
  }
  return mesh;
};
const drawn = (mesh) => Array.from({ length: mesh.count }, (_, s) => mesh.instanceMatrix.array[s * 16 + 12]);

test('V_117: the copies in range are drawn, with their own colours, and come back', () => {
  const mesh = row(20);
  assert.equal(mesh.count, 20, 'all of them until somebody looks');
  assert.equal(mesh.near(100, 0, 25), true);
  assert.deepEqual(drawn(mesh), [80, 90, 100, 110, 120]);
  assert.deepEqual(Array.from({ length: 5 }, (_, s) => Math.round(mesh.instanceColor.array[s * 3] * 20)), [8, 9, 10, 11, 12]);
  assert.equal(mesh.near(101, 0, 25), false, 'the same ones: nothing is sent');
  mesh.near(-500, 0, 25);
  assert.deepEqual([mesh.count, mesh.visible], [0, false]);
  mesh.near(0, 0, 1e4);
  assert.deepEqual([drawn(mesh).length, mesh.visible], [20, true]);
});

test('V_117: a copy keeps its number, seen or not', () => {
  const mesh = row(20);
  mesh.near(100, 0, 25);
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(3, m);
  assert.equal(m.elements[12], 30, 'read while it is not drawn');
  mesh.setMatrixAt(10, m.makeTranslation(101, 5, 0)); // a drawn one moves (a scooter knocked over)
  assert.deepEqual(drawn(mesh), [80, 90, 101, 110, 120]);
  mesh.setMatrixAt(3, m.makeTranslation(33, 0, 0)); // a hidden one moves: nothing drawn changes
  assert.deepEqual(drawn(mesh), [80, 90, 101, 110, 120]);
  mesh.near(30, 0, 5);
  assert.deepEqual(drawn(mesh), [33]);
  mesh.setColorAt(3, new THREE.Color(0, 1, 0));
  assert.deepEqual([...mesh.instanceColor.array.slice(0, 3)], [0, 1, 0]);
});

test('V_117: none at all is fine', () => {
  const mesh = new NearInstances(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 0);
  assert.equal(mesh.count, 0);
  assert.equal(mesh.near(0, 0, 100), false);
});

test('V_117: walking never leaves a gap, one mesh a frame', () => {
  const set = new NearSet(5);
  const meshes = Array.from({ length: 14 }, () => set.add(row(60, false)));
  set.step(0, 0, 75);
  for (const m of meshes) assert.deepEqual(drawn(m).slice(-1), [70], 'the first look takes them all');
  // a fast car: 40 m a second at 60 frames
  for (let x = 0; x < 500; x += 40 / 60) {
    set.step(x, 0, 75);
    for (const m of meshes) { // a camera goes at most 5 m plus 14 frames further than the last look
      const xs = drawn(m);
      const far = Math.min(590, Math.floor((x + 75 - 9.4) / 10) * 10);
      assert.ok(xs.at(-1) >= far, `at ${x.toFixed(1)}: ${xs.at(-1)} of ${far}`);
    }
  }
  set.step(0, 0, 75); // a jump
  for (const m of meshes) assert.equal(drawn(m)[0], 0);
});
