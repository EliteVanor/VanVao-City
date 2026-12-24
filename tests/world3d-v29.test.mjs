// V_29: merge by area. Shadow stand-ins must cast the same shape (and only in the shadow pass),
// area merges must keep every triangle in the same world place with the same material, and the
// skip rules must keep out anything the world changes later.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { mergeShadowCasters, mergeArea, snapshotSources, auditBatched, enableShadowLayer } from '../js/world3d-batch.js?v=104';
import { AREA_CELL, SHADOW_LAYER, cellKey, areaSkipReason, shadowSkipReason, groupByCell } from '../js/world3d-batch-logic.js?v=104';

const worldTris = (mesh) => {
  mesh.updateMatrixWorld(true);
  const g = mesh.geometry;
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const out = [];
  const n = g.index ? g.index.count : p.count;
  for (let i = 0; i < n; i += 3) {
    const tri = [];
    for (let k = 0; k < 3; k++) {
      v.fromBufferAttribute(p, g.index ? g.index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
      tri.push(v.toArray().map((x) => (Math.abs(x) < 5e-4 ? 0 : x).toFixed(3)).join(','));
    }
    out.push(tri.sort().join('|'));
  }
  return out.sort();
};

const scene = () => {
  const root = new THREE.Group();
  root.position.set(5, 0, -3);
  const b = new THREE.Group();
  b.position.set(10, 0, 4);
  b.rotation.y = 0.7;
  root.add(b);
  const mat = new THREE.MeshToonMaterial({ color: '#f80' });
  const a1 = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 1), mat);
  a1.position.set(1, 1.5, 0);
  const a2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  a2.position.set(-2, 0.5, 1);
  a2.rotation.x = 0.4;
  const multi = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), [mat, mat, new THREE.MeshBasicMaterial(), mat, mat, mat]);
  for (const m of [a1, a2, multi]) { m.castShadow = true; m.receiveShadow = true; b.add(m); }
  root.updateMatrixWorld(true);
  return { root, b, a1, a2, multi, mat };
};

test('cells: 64 m grid keys, negatives floor down, grouping keeps every item once', () => {
  assert.equal(AREA_CELL, 64);
  assert.equal(cellKey(0, 0), '0,0');
  assert.equal(cellKey(63.9, 64), '0,1');
  assert.equal(cellKey(-0.1, -64.1), '-1,-2');
  const items = [{ x: 1, z: 1 }, { x: 70, z: 1 }, { x: 2, z: 3 }, { x: -5, z: 1 }];
  const cells = groupByCell(items);
  assert.equal(cells.size, 3);
  assert.equal([...cells.values()].flat().length, items.length);
});

test('skip rules: small, movers, smashables, LOD, hidden, see-through and material arrays stay out of area merges', () => {
  assert.equal(areaSkipReason({}), null);
  for (const k of ['mover', 'smashable', 'lod', 'small', 'hidden', 'instanced', 'skinned', 'morph', 'custom', 'extraChildren', 'multiMaterial', 'transparent']) {
    assert.equal(areaSkipReason({ [k]: true }), k, k);
  }
  // Shadows only care about shape: material arrays, see-through and ink children are fine...
  assert.equal(shadowSkipReason({ castShadow: true, multiMaterial: true, transparent: true, extraChildren: true }), null);
  // ...but anything that moves, hides or is culled on its own keeps its own shadow.
  for (const k of ['mover', 'smashable', 'lod', 'small', 'hidden']) assert.equal(shadowSkipReason({ castShadow: true, [k]: true }), k);
  assert.equal(shadowSkipReason({ castShadow: false }), 'noShadow');
  assert.equal(shadowSkipReason({ castShadow: true, alphaCut: true }), 'alphaCut');
});

test('shadow stand-in: same triangles in the same world place, sources stop casting, only on the shadow layer', () => {
  const { root, a1, a2, multi } = scene();
  const before = [...worldTris(a1), ...worldTris(a2), ...worldTris(multi)].sort();
  const proxies = mergeShadowCasters([a1, a2, multi], root, SHADOW_LAYER);
  assert.equal(proxies.length, 1, 'all front-sided: one stand-in');
  const p = proxies[0];
  assert.deepEqual(worldTris(p), before, 'every triangle cast before is cast by the stand-in');
  assert.ok(p.castShadow && !p.receiveShadow);
  assert.ok(p.layers.isEnabled(SHADOW_LAYER) && !p.layers.isEnabled(0), 'never in the view (layer 0)');
  for (const o of [a1, a2, multi]) assert.equal(o.castShadow, false);
  assert.ok(!p.geometry.attributes.normal && !p.geometry.attributes.uv, 'positions only (memory)');
});

test('shadow stand-in: face sides are kept apart, hidden material groups are not cast', () => {
  const root = new THREE.Group();
  const front = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  const dbl = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const off = new THREE.MeshBasicMaterial({ visible: false });
  const part = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [off, off, off, off, off, new THREE.MeshBasicMaterial()]);
  root.add(front, dbl, part);
  const proxies = mergeShadowCasters([front, dbl, part], root, SHADOW_LAYER);
  const sides = proxies.map((p) => p.material.side).sort();
  assert.deepEqual(sides, [THREE.FrontSide, THREE.DoubleSide].sort());
  const frontProxy = proxies.find((p) => p.material.side === THREE.FrontSide);
  assert.equal(frontProxy.geometry.index.count, 36 + 6, 'the box, plus only the visible face of the part');
});

test('shadow stand-in: a mirrored mesh keeps its winding', () => {
  const root = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), new THREE.MeshBasicMaterial());
  m.scale.x = -1;
  root.add(m);
  m.updateMatrixWorld(true);
  const [p] = mergeShadowCasters([m], root, SHADOW_LAYER);
  // Facing of the first triangle must point the same way in world space as the source's.
  const normalOf = (mesh, flip) => {
    const g = mesh.geometry; const a = g.attributes.position; const ix = g.index;
    const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(a, ix.getX(k)).applyMatrix4(mesh.matrixWorld));
    const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
    return flip ? n.negate() : n;
  };
  assert.ok(normalOf(m, true).distanceTo(normalOf(p, false)) < 1e-6);
});

test('enableShadowLayer: the camera sees the layer only while the shadow map renders', () => {
  const seen = [];
  const renderer = { shadowMap: { render(lights, sc, cam) { seen.push(cam.layers.isEnabled(SHADOW_LAYER)); } } };
  const cam = new THREE.PerspectiveCamera();
  enableShadowLayer(renderer, SHADOW_LAYER);
  enableShadowLayer(renderer, SHADOW_LAYER); // idempotent: wrapping twice must not stack
  renderer.shadowMap.render([], null, cam);
  assert.deepEqual(seen, [true]);
  assert.equal(cam.layers.isEnabled(SHADOW_LAYER), false);
});

test('area merge: one draw per material, triangles and materials unchanged, ink moves without moving', () => {
  const { root, b, a1, a2, mat } = scene();
  const ink = new THREE.LineSegments(new THREE.EdgesGeometry(a1.geometry), new THREE.LineBasicMaterial());
  ink.userData.ink = true;
  a1.add(ink);
  ink.updateMatrixWorld(true);
  const inkAt = ink.matrixWorld.clone();
  const before = [...worldTris(a1), ...worldTris(a2)].sort();
  const r = mergeArea([a1, a2], root);
  assert.deepEqual(r, { before: 2, after: 1 });
  const merged = root.children.find((o) => o.userData.area);
  assert.equal(merged.material, mat);
  assert.deepEqual(worldTris(merged), before);
  assert.equal(a1.parent, null);
  assert.equal(ink.parent, root);
  ink.updateMatrixWorld(true);
  assert.ok(ink.matrixWorld.elements.every((e, i) => Math.abs(e - inkAt.elements[i]) < 1e-9), 'ink line keeps its world place (the ink cull reads it)');
  assert.ok(b.children.length === 1, 'the material-array mesh is untouched');
});

test('audit: a merged piece that moves, hides or swaps material later is reported', () => {
  const { root, b, a1, a2 } = scene();
  const snap = snapshotSources([a1, a2], root);
  mergeArea([a1, a2], root);
  assert.deepEqual(auditBatched(snap), []);
  b.rotation.y += 0.1;
  a2.visible = false;
  a1.material = new THREE.MeshBasicMaterial();
  const bad = auditBatched(snap);
  assert.equal(bad.length, 2);
  assert.ok(bad.some((x) => x.why.includes('material')));
  assert.ok(bad.some((x) => x.why.some((w) => w.startsWith('visible'))));
  assert.ok(bad.every((x) => x.why.some((w) => w.startsWith('moved'))));
});
