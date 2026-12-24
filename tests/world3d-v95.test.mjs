// V_95: name the graphics chip, and say which half of a frame is slow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chipName, isSoftware, middle, slowHalf } from '../js/gpu-logic.js?v=109';
import { watchChip, readChip } from '../js/world3d-gpu.js?v=109';

test('chip names are short, whatever the browser wraps them in', () => {
  assert.equal(chipName('ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'Intel UHD Graphics 620');
  assert.equal(chipName('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU (0x00002520) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'NVIDIA GeForce RTX 3060 Laptop GPU');
  assert.equal(chipName('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'), 'Apple M2');
  assert.equal(chipName('Apple GPU'), 'Apple GPU');
  assert.equal(chipName('Mali-G57 MC2'), 'Mali-G57 MC2');
  assert.equal(chipName(null), '');
});

test('drawing without a chip is known by its name, real chips are not blamed', () => {
  for (const n of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Apple Software Renderer']) assert.ok(isSoftware(n), n);
  for (const n of ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Adreno (TM) 610', 'Apple GPU', '', null]) assert.ok(!isSoftware(n), String(n));
});

test('the slow half: the chip, our code, neither, or not known', () => {
  assert.match(slowHalf({ gapMs: 16.7, cpuMs: 6, gpuMs: 9 }), /mượt/);
  assert.match(slowHalf({ gapMs: 33, cpuMs: 7, gpuMs: 28 }), /chip đồ họa chậm hơn/);
  assert.match(slowHalf({ gapMs: 33, cpuMs: 27, gpuMs: 8 }), /tính toán/);
  assert.match(slowHalf({ gapMs: 33, cpuMs: 6, gpuMs: 8 }), /đang giữ lại/);
  assert.match(slowHalf({ gapMs: 33, cpuMs: 6, gpuMs: null }), /không đo được/);
  assert.match(slowHalf({ gapMs: 100, cpuMs: 6, gpuMs: 90, software: true }), /không dùng chip/);
  assert.equal(middle([]), null);
  assert.equal(middle([9, 1, 5]), 5);
});

function fakeGl({ timer = true, broken = () => false } = {}) {
  const log = [];
  let n = 0;
  return {
    log, RENDERER: 1, QUERY_RESULT: 2, QUERY_RESULT_AVAILABLE: 3,
    getExtension: (k) => (k === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 9 } : timer ? { TIME_ELAPSED_EXT: 7, GPU_DISJOINT_EXT: 8 } : null),
    getParameter: (k) => (k === 8 ? broken() : k === 9 ? 'Mali-G57' : ''),
    isContextLost: () => false,
    createQuery: () => ({ id: n++ }), deleteQuery: (q) => log.push(`gone ${q.id}`),
    beginQuery: (_, q) => log.push(`begin ${q.id}`), endQuery: () => log.push('end'),
    getQueryParameter: (q, k) => (k === 3 ? true : (q.id + 1) * 1e6),
  };
}
class World { constructor(gl) { this.renderer = { getContext: () => gl }; this.drawn = 0; } _draw(fail) { this.drawn++; if (fail) throw new Error('no'); return 'ok'; } }

test('each picture is timed once, a throwing draw closes its question, and stop puts the world back', () => {
  const gl = fakeGl();
  const w = new World(gl);
  const c = watchChip(w);
  assert.deepEqual(readChip(gl), { name: 'Mali-G57', software: false });
  assert.equal(c.ms(), null);
  assert.equal(w._draw(), 'ok');
  assert.throws(() => w._draw(true));
  assert.equal(w._draw(), 'ok');
  assert.equal(gl.log.filter((l) => l === 'end').length, 3);
  assert.equal(c.ms(), 2);
  c.reset();
  assert.equal(c.ms(), null);
  c.stop();
  assert.ok(!Object.hasOwn(w, '_draw'));
  assert.equal(w.drawn, 3);
});

test('never more than 8 open questions, none without the extension, and disturbed times are dropped', () => {
  const gl = fakeGl();
  const w = new World(gl);
  watchChip(w);
  for (let i = 0; i < 20; i++) w._draw();
  assert.equal(gl.log.filter((l) => l.startsWith('begin')).length, 8);
  assert.equal(w.drawn, 20);
  const plain = new World(fakeGl({ timer: false }));
  assert.equal(watchChip(plain).ms(), null);
  assert.ok(!Object.hasOwn(plain, '_draw'));
  const shaky = new World(fakeGl({ broken: () => true }));
  const c = watchChip(shaky);
  shaky._draw();
  assert.equal(c.ms(), null);
});
