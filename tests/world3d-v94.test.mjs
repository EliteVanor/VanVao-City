// V_94: a pixel in full sun or full shade reads the shadow map 5 times, not 17.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderChunk } from '../vendor/three.module.min.js';
import { quickShadows, patchShadows } from '../js/world3d-shade.js?v=120';

const part = (text) => text.slice(text.indexOf('defined( SHADOWMAP_TYPE_PCF )'), text.indexOf('defined( SHADOWMAP_TYPE_PCF_SOFT )'));
const reads = (text) => text.match(/texture2DCompare\(/g).length;

test('the shader text of this three.js gets the short way in, before the 17 reads', () => {
  const own = ShaderChunk.shadowmap_pars_fragment;
  const now = quickShadows(own);
  assert.equal(reads(part(own)), 17);
  assert.equal(reads(part(now)), 22);
  const [before, after] = part(now).split('shadow = (');
  assert.equal(reads(before), 5);
  assert.equal(reads(after), 17);
  // its answer keeps the strength of the shadow, like three's own last line
  assert.match(own, /return mix\( 1\.0, shadow, shadowIntensity \);/);
  assert.match(before, /return mix\( 1\.0, middle, shadowIntensity \);/);
  assert.equal(now.replace(part(now), ''), own.replace(part(own), ''), 'nothing else changes');
});

test('twice is once, and unknown text stays as it is', () => {
  const chunks = { shadowmap_pars_fragment: ShaderChunk.shadowmap_pars_fragment };
  patchShadows(chunks);
  const once = chunks.shadowmap_pars_fragment;
  patchShadows(chunks);
  assert.equal(chunks.shadowmap_pars_fragment, once);
  assert.equal(quickShadows('something else'), 'something else');
});

test('lone shadows as thin as one step of the map are still seen by the five reads', () => {
  const five = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const line of [(x) => x === 0, (x) => x === 1, (x) => x === -1, (x, y) => y === 0, (x, y) => y === 1, (x, y) => y === -1, (x, y) => x === y, (x, y) => x === -y]) {
    const hits = five.filter(([x, y]) => line(x, y)).length;
    assert.ok(hits > 0 && hits < 5);
  }
});
