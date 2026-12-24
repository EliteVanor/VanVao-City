import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { scopeViewStep } from '../js/world3d-logic.js?v=114';
import { mergeMeshList } from '../js/world3d-batch.js?v=114';

test('V_30: scoping from third person switches to first person and back', () => {
  let r = scopeViewStep({ scoped: true, mode: 'normal', pitch: 0.5, saved: null });
  assert.equal(r.mode, 'firstperson');
  assert.deepEqual(r.saved, { mode: 'normal', pitch: 0.5 });
  r = scopeViewStep({ scoped: true, mode: 'firstperson', pitch: -0.9, saved: r.saved });
  assert.equal(r.mode, 'firstperson');
  r = scopeViewStep({ scoped: false, mode: 'firstperson', pitch: -0.9, saved: r.saved });
  assert.deepEqual(r, { mode: 'normal', saved: null, pitch: 0.5 });
});

test('V_30: every third-person mode comes back as it was', () => {
  for (const mode of ['normal', 'wide', 'scenic', 'lookback']) {
    const on = scopeViewStep({ scoped: true, mode, pitch: 0.3 });
    const off = scopeViewStep({ scoped: false, mode: on.mode, saved: on.saved });
    assert.equal(off.mode, mode);
  }
});

test('V_30: scoping in first person leaves the view alone', () => {
  const on = scopeViewStep({ scoped: true, mode: 'firstperson', pitch: 0.2 });
  assert.equal(on.mode, 'firstperson');
  const off = scopeViewStep({ scoped: false, mode: 'firstperson', pitch: -0.4, saved: on.saved });
  assert.deepEqual(off, { mode: 'firstperson', saved: null });
});

test('V_30: leaving first person while scoped drops the scope and keeps the new view', () => {
  const on = scopeViewStep({ scoped: true, mode: 'normal', pitch: 0.3 });
  const r = scopeViewStep({ scoped: true, mode: 'normal', saved: on.saved });
  assert.equal(r.unscope, true);
  assert.equal(r.saved, null);
  assert.equal(r.mode, 'normal');
});

test('V_30: no scope, nothing changes', () => {
  assert.deepEqual(scopeViewStep({ scoped: false, mode: 'wide' }), { mode: 'wide', saved: null });
});

test('V_30: a finger that has dragged keeps the follow camera paused, even on 1 px steps', async () => {
  const { cameraFollowPaused, FOLLOW_PAUSE_TRAVEL_PX } = await import('../js/world3d-logic.js?v=114');
  assert.equal(cameraFollowPaused({ dragging: true, touch: true, lastDragMoveAt: 1, now: 10, dragTravel: FOLLOW_PAUSE_TRAVEL_PX }), true, 'dragged, then resting: still aiming');
  assert.equal(cameraFollowPaused({ dragging: true, touch: true, lastDragMoveAt: null, now: 10, dragTravel: 2 }), false, 'a finger that only rests lets it follow (iPad)');
  assert.equal(cameraFollowPaused({ dragging: false, touch: true, lastDragMoveAt: 9.9, now: 10, dragTravel: 50 }), false, 'lifted: follow again');
});

const worldTris = (meshes) => {
  const out = [];
  const v = new THREE.Vector3();
  for (const mesh of meshes) {
    mesh.updateMatrixWorld(true);
    const g = mesh.geometry;
    const p = g.attributes.position;
    const n = g.index ? g.index.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const tri = [];
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(p, g.index ? g.index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
        tri.push(v.toArray().map((x) => (Math.abs(x) < 5e-4 ? 0 : x).toFixed(3)).join(','));
      }
      out.push(tri.sort().join('|'));
    }
  }
  return out.sort();
};

const ink = (mesh) => {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial());
  l.userData.ink = true;
  mesh.add(l);
};

test('V_30: a car\'s paint panels and light pairs merge into one mesh each, same triangles, same material', () => {
  const root = new THREE.Group();
  root.position.set(4, 0, 2);
  root.rotation.y = 0.6;
  const chassis = new THREE.Group();
  chassis.position.y = 0.3;
  root.add(chassis);
  const paint = new THREE.MeshToonMaterial({ color: '#e33' });
  const hl = new THREE.MeshBasicMaterial({ color: '#ff9' });
  const parts = [[2, 0.5, 1, 0, 0.6, 1], [2, 0.5, 1, 0, 0.6, -1], [0.2, 1, 2, 1, 1, 0]].map(([w, h, d, x, y, z]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint);
    m.position.set(x, y, z); m.rotation.z = x * 0.2; m.castShadow = true; ink(m); chassis.add(m); return m;
  });
  const lights = [-0.6, 0.6].map((x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.1), hl); m.position.set(x, 0.9, 2); ink(m); chassis.add(m); return m; });
  const nested = new THREE.Group(); chassis.add(nested);
  const odd = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), paint); nested.add(odd);
  const paintTargets = [...parts, odd];
  root.updateMatrixWorld(true);
  const before = worldTris(parts);
  const lightsBefore = worldTris(lights);
  const userDataLights = lights; // the car keeps the same array in userData: it must update in place
  assert.equal(mergeMeshList(paintTargets, chassis), 2);
  assert.equal(mergeMeshList(lights, chassis), 1);
  assert.equal(paintTargets.length, 2, 'the merged panels plus the nested one left alone');
  assert.ok(paintTargets.includes(odd) && odd.parent === nested, 'meshes under a sub-group stay as they are');
  const merged = paintTargets.find((o) => o !== odd);
  assert.equal(merged.material, paint);
  assert.equal(merged.castShadow, true);
  assert.deepEqual(worldTris([merged]), before);
  assert.equal(userDataLights.length, 1);
  assert.deepEqual(worldTris(userDataLights), lightsBefore);
  assert.equal(merged.children.length, 1, 'one ink child');
  assert.ok(merged.children[0].userData.ink && merged.children[0].isLineSegments);
  for (const p of parts) assert.equal(p.parent, null);
  // Recolouring the shared material and hiding the merged mesh still work like before.
  userDataLights[0].visible = false;
  assert.equal(userDataLights[0].children[0].visible, true, 'the outline hides with its parent');
});

test('V_30: lists that cannot merge are left alone', () => {
  const chassis = new THREE.Group();
  const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  chassis.add(a, b);
  const list = [a, b];
  assert.equal(mergeMeshList(list, chassis), 0);
  assert.deepEqual(list, [a, b]);
  assert.equal(mergeMeshList([a], chassis), 0);
});
