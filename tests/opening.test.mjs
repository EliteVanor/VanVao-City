// V_130: opening the city. What is painted, linked and copied only as often as it must be, and given back.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { crayonTexture, paintedLater } from '../js/world3d-art.js?v=137';
import { shaderCases, toRootSpace, warmShaders } from '../js/world3d-batch.js?v=137';
import { CityBatch } from '../js/world3d-city-batch.js?v=137';
import { runNow } from '../js/world3d-slices.js?v=137';

test('V_130 a crayon fill is painted when somebody asks for its picture, once, not when it is made', () => {
  const real = globalThis.document;
  let painted = 0;
  const brush = new Proxy({}, { get: () => () => {}, set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => { painted += 1; return brush; } }) };
  try {
    const t = crayonTexture('#123456', 77);
    assert.equal(crayonTexture('#123456', 77), t, 'kept by colour and seed');
    assert.equal(t.userData.crayon.length, 4, 'what a merged mesh needs is there without a picture');
    assert.ok(t.version > 0, 'three sends it when a mesh shows it');
    assert.equal(painted, 0);
    const copy = t.clone();
    assert.equal(t.image.width, 128);
    assert.equal(copy.image, t.image, 'a clone shares the picture');
    assert.equal(painted, 1);
    const kept = Object.getOwnPropertyDescriptor(t.source, 'data');
    assert.equal(kept.value, t.image, 'V_136: a plain value from then on, three asks for it in every frame');
    t.source.data = 'other';
    assert.equal(t.image, 'other', 'and it can be changed');
  } finally { globalThis.document = real; }
  const t = paintedLater(new THREE.Texture(), () => { throw new Error('not asked for'); });
  t.image = 'mine';
  assert.equal(t.image, 'mine', 'a picture that is set wins');
});

test('V_130 the quick copy of a shape has the numbers of three, to the last bit', () => {
  const byThree = (geo, m) => geo.clone().applyMatrix4(m);
  const matrices = [
    new THREE.Matrix4(),
    new THREE.Matrix4().compose(new THREE.Vector3(123.4, -5.6, 789.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.1, -2.2)), new THREE.Vector3(1.3, 0.2, 7)),
    new THREE.Matrix4().compose(new THREE.Vector3(1, 2, 3), new THREE.Quaternion().setFromEuler(new THREE.Euler(3, 0.01, 1)), new THREE.Vector3(-1, 1, 0.5)),
    new THREE.Matrix4().makeScale(0, 1, 1),
  ];
  const shapes = [new THREE.SphereGeometry(1.7, 9, 7), new THREE.BoxGeometry(1, 2, 3), new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 2, 3))];
  for (const geo of shapes) for (const m of matrices) {
    const before = Object.fromEntries(Object.entries(geo.attributes).map(([k, a]) => [k, a.array.slice()]));
    const mine = toRootSpace(geo, m);
    const want = byThree(geo, m);
    assert.deepEqual(Object.keys(mine.attributes).sort(), Object.keys(want.attributes).sort());
    for (const k of Object.keys(want.attributes)) {
      assert.deepEqual(mine.attributes[k].array, want.attributes[k].array, k);
      assert.deepEqual(geo.attributes[k].array, before[k], 'the shape itself stays');
    }
    assert.deepEqual(mine.index && [...mine.index.array], want.index && [...want.index.array]);
  }
  // Mixed data (position and normal in one list) and whole-number data go the slow way, with the same result.
  const both = new THREE.InterleavedBuffer(new Float32Array([1, 2, 3, 0, 1, 0, 4, 5, 6, 1, 0, 0]), 6);
  const mixed = new THREE.BufferGeometry();
  mixed.setAttribute('position', new THREE.InterleavedBufferAttribute(both, 3, 0));
  mixed.setAttribute('normal', new THREE.InterleavedBufferAttribute(both, 3, 3));
  const got = toRootSpace(mixed, new THREE.Matrix4().makeTranslation(10, 0, 0));
  assert.deepEqual([...got.attributes.position.array], [11, 2, 3, 14, 5, 6]);
  assert.deepEqual([...got.attributes.normal.array], [0, 1, 0, 1, 0, 0]);
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.BufferAttribute(new Int16Array([1, 2, 3]), 3));
  assert.deepEqual([...toRootSpace(whole, new THREE.Matrix4().makeTranslation(0.5, 0, 0)).attributes.position.array], [1.5, 2, 3]);
});

/** A renderer that notes what it is asked to link. */
const linker = () => {
  const asked = [];
  let target = null;
  return {
    asked,
    info: { programs: [] },
    getRenderTarget: () => target,
    setRenderTarget(t) { target = t; },
    compile(part, camera, scene) {
      let lights = 0;
      scene.traverseVisible((o) => { if (o.isLight) lights += 1; });
      const slice = [];
      part.traverse((o) => slice.push({ object: o, material: o.material, instanced: Boolean(o.isInstancedMesh) }));
      asked.push({ slice, scene, lights, shadow: target !== null });
    },
  };
};

test('V_130 shaders are asked for once for each different case, a few at a time, shadows too', async () => {
  const scene = new THREE.Scene();
  const [wall, roof] = [new THREE.MeshToonMaterial(), new THREE.MeshToonMaterial()];
  const box = new THREE.BoxGeometry();
  for (let i = 0; i < 50; i++) { const m = new THREE.Mesh(box, i % 2 ? wall : [wall, roof]); m.castShadow = i < 9; scene.add(m); }
  const many = new THREE.InstancedMesh(box, wall, 3);
  const bare = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', box.attributes.position), wall);
  const hidden = new THREE.Group(); hidden.visible = false;
  const inside = new THREE.Mesh(box, new THREE.MeshBasicMaterial()); hidden.add(inside);
  const off = new THREE.PointLight(); off.visible = false;
  scene.add(many, bare, hidden, new THREE.DirectionalLight(), off);
  const own = new Map();
  scene.traverse((o) => own.set(o, o.material));
  const { drawn, shadow } = shaderCases(scene);
  assert.equal(drawn.length, 5, 'wall, roof, wall in many places, wall without a picture, and the hidden one');
  assert.equal(shadow.length, 1, 'nine boxes throw the same kind of shadow');

  const r = linker();
  let rests = 0;
  await warmShaders(r, scene, new THREE.PerspectiveCamera(), { chunk: 2, rest: async () => { rests += 1; } });
  const onScreen = r.asked.filter((a) => !a.shadow);
  assert.deepEqual(onScreen.map((a) => a.slice.length), [2, 2, 1]);
  assert.equal(rests, 3, 'the opening screen moves in between');
  assert.ok(onScreen.every((a) => a.scene === scene && a.lights === 1), 'with the scene of the game and only the lights that shine');
  assert.ok(onScreen.flatMap((a) => a.slice).some((c) => c.object === inside), 'hidden things too');
  assert.ok(onScreen.flatMap((a) => a.slice).some((c) => c.instanced));
  // V_136: the things of the city themselves, never a copy with one of them as its prototype: that made every frame a fifth slower.
  assert.ok(r.asked.flatMap((a) => a.slice).every((c) => own.has(c.object)));
  for (const [o, m] of own) assert.equal(o.material, m, 'each has its own material back');
  const [dark] = r.asked.filter((a) => a.shadow);
  assert.equal(dark.slice[0].material, dark.slice[0].object.customDepthMaterial);
  assert.equal(dark.slice[0].material.side, THREE.BackSide, 'as three draws the shadow of a front side');
  assert.equal(r.getRenderTarget(), null, 'the next picture goes to the screen again');
  assert.equal(Object.hasOwn(scene, 'traverseVisible'), false);
  assert.equal(hidden.visible, false);

  const broken = { ...linker(), compile() { throw new Error('x'); } };
  await assert.rejects(() => warmShaders(broken, scene, new THREE.PerspectiveCamera()));
  assert.equal(Object.hasOwn(scene, 'traverseVisible'), false, 'the scene is whole again also after an error');
  let first = true;
  const breaks = { ...linker(), compile(part) { part.traverse(() => { if (first) { first = false; throw new Error('x'); } }); } };
  await assert.rejects(() => warmShaders(breaks, scene, new THREE.PerspectiveCamera()));
  for (const [o, m] of own) assert.equal(o.material, m, 'the materials too');
});

test('V_130 it waits until the browser has linked them', async () => {
  const r = linker();
  let left = 3;
  r.info.programs.push({ isReady: () => { left -= 1; return left <= 0; } });
  await warmShaders(r, new THREE.Scene(), new THREE.PerspectiveCamera());
  assert.equal(left, 0);
});

test('V_130 a batch that goes gives everything back to the graphics chip', () => {
  const ext = new THREE.Group();
  const canvas = (w = 256, h = w) => ({ width: w, height: h, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray(w * h * 4) }) }) });
  const picture = (w, h) => { const t = new THREE.CanvasTexture(canvas(w, h)); t.colorSpace = THREE.SRGBColorSpace; return t; };
  for (let i = 0; i < 12; i++) ext.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(i < 6 ? { map: picture(64, 64) } : { color: i })));
  ext.updateMatrixWorld(true);
  const own = [...ext.children];
  const b = runNow(new CityBatch(ext, { movers: own, renderer: { getContext: () => ({}), properties: { get: () => ({}) } } }).build());
  assert.equal(b.meshes.length, 2, b.meshes.map((m) => m.name).join());
  const held = new Set([...b.textures(), b.paints.texture]);
  for (const m of b.meshes) {
    held.add(m.geometry).add(m.material).add(m._matricesTexture).add(m._indirectTexture);
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    m.material.onBeforeCompile(shader);
    for (const u of Object.values(shader.uniforms)) if (u.value?.isTexture) held.add(u.value);
  }
  const tables = [...held].filter((t) => t.isDataTexture).length;
  assert.ok(tables >= b.meshes.length * 3 + 1, `each mesh has its own three tables (${tables})`);
  const freed = new Set();
  for (const t of held) t.addEventListener('dispose', () => freed.add(t));
  b.dispose();
  assert.deepEqual([...held].filter((t) => !freed.has(t)).map((t) => t.name || t.type), []);
  assert.deepEqual(ext.children, own);
});
