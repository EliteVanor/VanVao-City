// V_105: near things the camera cannot see get a turn every third frame, and are right on the frame they come into view.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { CityBatch } from '../js/world3d-city-batch.js?v=108';
import { runNow } from '../js/world3d-slices.js?v=108';
import { refreshMatrices } from '../js/world3d-batch.js?v=108';
import { PACE, paceOf } from '../js/world3d-view-logic.js?v=108';

function town(places) {
  const ext = new THREE.Group(); const flat = new THREE.MeshBasicMaterial(); const box = new THREE.BoxGeometry();
  const movers = places.map(([x, z]) => { const g = new THREE.Group(); g.position.set(x, 0, z); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(box, flat); m.position.y = i; g.add(m); } ext.add(g); return g; });
  ext.updateMatrixWorld(true);
  const b = runNow(new CityBatch(ext, { movers }).build());
  const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 600);
  cam.position.set(0, 2, 0); // looks along -z
  const m = new THREE.Matrix4();
  const at = (g, k) => { const p = b.groups.flatMap((q) => q.parts).find((q) => q.o === g.children[0]).looks[0].pieces[0]; return p.mesh.getMatrixAt(p.id, m).elements[k]; };
  return { ext, movers, b, cam, x: (g) => at(g, 12), z: (g) => at(g, 14), frame: () => { b.pace(cam); refreshMatrices(ext); b.sync(); } };
}

test('v105: out of view is slower, but far, quiet and asleep still say how slow', () => {
  assert.equal(paceOf({ dist: 5 }), 1);
  assert.equal(paceOf({ dist: 5, seen: false }), PACE.unseen);
  assert.equal(paceOf({ dist: 400, seen: false }), 12);
  assert.equal(paceOf({ dist: 5, seen: false, quiet: PACE.quietFrames, whole: true }), PACE.quiet);
  assert.equal(paceOf({ dist: 5, seen: false, asleep: true }), PACE.asleep);
});

test('v105: in front every frame, behind every third', () => {
  const t = town([[0, -20], [0, 30], [60, 0]]);
  const seen = t.movers.map(() => new Set());
  for (let f = 0; f < 60; f++) { t.movers.forEach((g) => { g.position.x += 0.05; }); t.frame(); t.movers.forEach((g, i) => seen[i].add(t.x(g))); }
  assert.equal(seen[0].size, 60);
  for (const s of seen.slice(1)) assert.ok(s.size >= 19 && s.size <= 21, `${s.size}`);
});

test('v105: nothing is ever drawn where it was: the camera turns, looks back, or the thing drives in', () => {
  const t = town([[0, 25], [14, 14], [-40, 6], [0, -300]]);
  const eye = new THREE.Frustum(); const pm = new THREE.Matrix4(); const p = new THREE.Vector3();
  let looked = 0;
  for (let f = 0; f < 720; f++) {
    t.cam.rotation.y = f % 90 < 45 ? f * 0.11 : f * 0.11 + Math.PI; // turns fast and looks back at once
    t.movers.forEach((g, i) => { g.position.x += Math.sin(f / 9 + i) * 0.7; g.position.z += Math.cos(f / 7 + i) * 0.7; });
    t.frame();
    t.cam.updateMatrixWorld();
    eye.setFromProjectionMatrix(pm.multiplyMatrices(t.cam.projectionMatrix, t.cam.matrixWorldInverse));
    for (const g of t.movers.slice(0, 3)) {
      if (!eye.intersectsSphere(new THREE.Sphere(p.set(g.position.x, 1, g.position.z), 2))) continue;
      looked++;
      assert.ok(Math.abs(t.x(g) - g.position.x) < 1e-3 && Math.abs(t.z(g) - g.position.z) < 1e-3, `frame ${f}`);
    }
  }
  assert.ok(looked > 200, `${looked}`);
});

test('v105: something that jumps to another place is there at once', () => {
  const t = town([[0, 30], [0, -10]]);
  for (let f = 0; f < 50; f++) t.frame();
  for (let k = 0; k < 6; k++) { t.movers[0].position.x = 40 + k * 10; t.frame(); assert.equal(t.x(t.movers[0]), 40 + k * 10); t.frame(); }
});
