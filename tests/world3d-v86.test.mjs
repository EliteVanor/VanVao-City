// V_86: smooth on a laptop: the view table, the keeper, sleeping objects, shadows when due.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VIEWS, PIXELS, KEEP, pickView, pixelRatios, createKeeper, stepKeeper, shadowDue } from '../js/world3d-view-logic.js?v=95';
import { putToSleep, wakeStatic, movedInSleep, refreshMatrices } from '../js/world3d-batch.js?v=95';
import { runNow } from '../js/world3d-slices.js?v=95';
import { CityBatch } from '../js/world3d-city-batch.js?v=95';
import { setupCrayonArray } from '../js/world3d-crayon-array.js?v=95';
import { cleanSettings } from '../js/settings-logic.js?v=95';
import * as THREE from '../vendor/three.module.min.js';

const run = (s, frameMs, workMs, sec) => {
  const seen = [];
  for (let t = 0; t < sec * 1000; t += frameMs) { s = stepKeeper(s, frameMs, workMs); if (s.changed) seen.push([s.view, s.ratio]); }
  return { s, seen };
};

test('V_86 views: every distance grows from light to smooth to nice', () => {
  for (const k of ['detail', 'ink', 'people', 'cars', 'near', 'drop', 'fogFar', 'far', 'half']) {
    assert.ok(VIEWS.light[k] < VIEWS.smooth[k] && VIEWS.smooth[k] < VIEWS.nice[k], k);
  }
  for (const v of Object.values(VIEWS)) assert.ok(v.people <= v.half * 2.2, 'most people in sight have a shadow');
});

test('V_86 which view a device starts with', () => {
  assert.equal(pickView({ phone: true, quality: 'nice' }), 'phone', 'no nice view on a phone');
  assert.equal(pickView({}), 'smooth');
  assert.equal(pickView({ learned: 'light' }), 'light', 'a slow laptop does not start slow again');
  assert.equal(pickView({ learned: '__proto__' }), 'smooth');
  assert.equal(pickView({ quality: 'nice', learned: 'light' }), 'nice', 'the setting wins');
  assert.equal(cleanSettings({ quality: 'ultra' }).quality, 'auto');
});

test('V_86 a laptop never draws more pixels than its budget, whatever the screen', () => {
  for (const [w, h, dpr] of [[1440, 900, 2], [1920, 1080, 1], [3840, 2160, 1], [2560, 1440, 1.5], [1280, 720, 1.25]]) {
    const { max, min } = pixelRatios('smooth', { dpr, w, h });
    assert.ok(max <= dpr && min <= max);
    assert.ok(w * h * max * max <= Math.max(PIXELS.smooth, w * h * 0.75 * 0.75), `${w}x${h}@${dpr}: ${max}`);
  }
  assert.equal(pixelRatios('smooth', { dpr: 1, w: 1920, h: 1080 }).max, 1, 'a plain full HD screen stays sharp');
});

test('V_86 keeper: slow code draws less city, a slow graphics chip draws fewer pixels', () => {
  const lim = { max: 1.5, min: 0.75 };
  const cpu = run(createKeeper('smooth', lim), 25, 18, 8);
  assert.deepEqual(cpu.seen[0], ['light', 1.5]);
  const gpu = run(createKeeper('smooth', lim), 25, 4, 8);
  assert.deepEqual(gpu.seen[0], ['smooth', 1.25]);
  const both = run(createKeeper('smooth', lim), 40, 4, 40);
  assert.equal(both.s.view, 'light');
  assert.equal(both.s.ratio, 0.75, 'and it stops at the floor');
  const fixed = run(createKeeper('nice', lim, { fixed: true }), 40, 30, 40);
  assert.equal(fixed.s.view, 'nice', 'the player chose it');
});

test('V_86 keeper: 60 a second stays as it is, the first seconds do not count', () => {
  const lim = { max: 1.5, min: 0.75 };
  assert.deepEqual(run(createKeeper('smooth', lim), 16.7, 6, 60).seen, []);
  assert.deepEqual(run(createKeeper('smooth', lim), 60, 40, 2.5).seen, [], 'still loading');
  const { s } = run(createKeeper('smooth', lim), 300, 200, 30);
  assert.equal(s.ratio, 1.5, 'a hidden tab is not a slow laptop');
});

test('V_86 keeper: sharpness comes back once, and stays down when that was too much', () => {
  let s = run(createKeeper('light', { max: 1.25, min: 0.75 }), 25, 4, 5).s;
  assert.equal(s.ratio, 1);
  s = run(s, 16.7, 4, 20).s;
  assert.equal(s.ratio, 1.25, 'back up after a good while');
  s = run(s, 25, 4, 4).s;
  assert.ok(s.ratio <= 1);
  assert.ok(run(s, 16.7, 4, 120).seen.every(([, r]) => r <= 1), 'no see-saw');
  assert.ok(KEEP.okMs > 1000 / 60, 'a 60 Hz screen can reach it');
});

test('V_86 shadows: every second frame at most, at once when their box moves', () => {
  assert.equal(shadowDue({ frames: 1, sinceMs: 100 }), false);
  assert.equal(shadowDue({ frames: 5, sinceMs: 20 }), false, 'a 144 Hz screen gets no more than 30 a second');
  assert.equal(shadowDue({ frames: 2, sinceMs: 33 }), true);
  assert.equal(shadowDue({ frames: 0, sinceMs: 1, moved: true }), true);
});

test('V_86 sleeping objects are skipped, movers and new faces are right', () => {
  const scene = new THREE.Scene();
  const house = new THREE.Group(); const door = new THREE.Group(); house.add(door);
  house.position.set(5, 0, 0); door.position.set(1, 0, 0);
  const car = new THREE.Group(); const wheel = new THREE.Group(); car.add(wheel); wheel.position.set(0, 1, 0);
  scene.add(house, car);
  scene.updateMatrixWorld(true);
  putToSleep(house);
  const at = (o) => o.matrixWorld.elements.slice(12, 15);
  let looked = 0;
  door.updateMatrix = () => { looked++; };
  car.position.x = 9;
  refreshMatrices(scene);
  assert.deepEqual(at(wheel), [9, 1, 0]);
  assert.deepEqual(at(door), [6, 0, 0]);
  assert.equal(looked, 0, 'nobody looked inside the house');
  car.visible = false; car.position.x = 20; refreshMatrices(scene);
  assert.deepEqual(at(wheel), [9, 1, 0], 'hidden: left alone');
  car.visible = true; refreshMatrices(scene);
  assert.deepEqual(at(wheel), [20, 1, 0], 'right on the frame it shows');
  delete door.updateMatrix;
  door.position.x = 3;
  assert.equal(movedInSleep(door), true);
  assert.equal(movedInSleep(house), false);
  wakeStatic(house); refreshMatrices(scene);
  assert.deepEqual(at(door), [8, 0, 0]);
});

test('V_86 every picture goes through _draw, and a knocked prop wakes up', () => {
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.equal(src.match(/this\.renderer\.render\(/g).length, 1);
  assert.match(readFileSync(new URL('../js/world3d-wreck.js', import.meta.url), 'utf8'), /isAsleep\) wakeStatic\(pr\.obj\)/);
});

test('V_86 crayon batch: pieces move, hide, burn and glow as before', () => {
  setupCrayonArray({ getContext: () => ({}) }, () => {});
  const map = new THREE.Texture(); map.userData.crayon = new Uint8Array([200, 100, 50, 3]);
  const wax = new THREE.MeshToonMaterial({ map }); wax.userData.shared = true;
  const inkMat = new THREE.LineBasicMaterial({ color: 0 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const thing = (x) => {
    const root = new THREE.Group(); root.position.x = x;
    const body = new THREE.Mesh(box, wax);
    const line = new THREE.LineSegments(new THREE.EdgesGeometry(box), inkMat); line.userData.ink = true;
    body.add(line); root.add(body);
    return { root, body, line };
  };
  const ext = new THREE.Group();
  const all = Array.from({ length: 6 }, (_, i) => thing(i * 5));
  for (const t of all) ext.add(t.root);
  ext.updateMatrixWorld(true);
  const cull = [{ obj: all[5].body, shown: true }];
  const b = runNow(new CityBatch(ext, { still: all.slice(3).map((t) => t.root), movers: all.slice(0, 3).map((t) => t.root), cull }).build());
  assert.equal(b.meshes.length, 2, 'one for the fills, one for the outlines');
  assert.equal(b.count, 12);
  const part = (o) => [...b.still, ...b.groups].flatMap((g) => g.parts).find((p) => p.o === o);
  const piece = (o) => part(o).looks[0].pieces[0];
  const shown = (o) => { const q = piece(o); return Boolean(q.mesh.shown[q.id]); };
  const drawnOnce = (o) => shown(o) !== o.layers.isEnabled(0);
  const m = new THREE.Matrix4();
  all[0].root.position.x = 77; refreshMatrices(ext); b.sync();
  const p0 = piece(all[0].body);
  assert.equal(p0.mesh.getMatrixAt(p0.id, m).elements[12], 77, 'it follows');
  all[1].root.visible = false; b.sync();
  assert.deepEqual([shown(all[1].body), shown(all[1].line)], [false, false]);
  all[1].root.visible = true; all[1].body.visible = false; b.sync();
  assert.equal(shown(all[1].line), false, 'an outline goes with its box');
  all[1].body.visible = true;
  const char = new THREE.MeshBasicMaterial(); const red = new THREE.LineBasicMaterial();
  all[2].body.material = char; all[2].line.material = red; b.sync();
  assert.deepEqual([shown(all[2].body), all[2].body.layers.isEnabled(0), all[2].line.layers.isEnabled(0)], [false, true, true], 'burnt or glowing: it draws itself');
  all[2].body.material = wax; all[2].line.material = inkMat; b.sync();
  for (const t of all) for (const o of [t.body, t.line]) assert.ok(drawnOnce(o), 'never twice, never missing');
  cull[0].shown = false; all[4].line.userData.inkShown = false; b.syncStill();
  assert.deepEqual([shown(all[5].body), shown(all[4].body), shown(all[4].line)], [false, true, false], 'too far');
  ext.remove(all[0].root); b.sync();
  assert.equal(shown(all[0].body), false, 'gone from the city');
});
