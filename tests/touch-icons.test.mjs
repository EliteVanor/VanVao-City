import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLYPHS, glyphSvg, setGlyph, roomSpotGlyph } from '../js/touch-icons.js?v=108';

test('every data-glyph in index.html has a glyph', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const names = [...html.matchAll(/data-glyph="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(names.length >= 20);
  for (const n of names) assert.ok(GLYPHS[n], `missing glyph ${n}`);
});

test('glyphs that main.js sets at runtime exist', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const calls = [...main.matchAll(/setGlyph\(([^;]*?)\);/g)].map((m) => m[1]);
  assert.ok(calls.length >= 8);
  const names = calls.flatMap((c) => [...c.matchAll(/'([a-zA-Z]+)'/g)].map((m) => m[1]));
  for (const n of [...names, 'arrows', 'wheel', 'stick']) assert.ok(GLYPHS[n], `missing glyph ${n}`);
});

test('glyph svg is decorative and drawn in currentColor', () => {
  const svg = glyphSvg('jump');
  assert.match(svg, /aria-hidden="true"/);
  assert.match(svg, /currentColor/);
  assert.doesNotMatch(svg, /#[0-9a-f]{3,6}/i, 'no fixed colors: the CSS sets white');
  assert.equal(glyphSvg('nope'), glyphSvg('hand'), 'unknown names fall back to the hand');
});

test('setGlyph only writes when the glyph changes', () => {
  let writes = 0;
  const el = { dataset: {}, set innerHTML(v) { writes++; this._h = v; }, get innerHTML() { return this._h; } };
  setGlyph(el, 'car'); setGlyph(el, 'car'); setGlyph(el, 'car');
  assert.equal(writes, 1);
  setGlyph(el, 'exit');
  assert.equal(writes, 2);
});

test('room spots map to glyphs', () => {
  assert.equal(roomSpotGlyph({ type: 'sleep' }), 'bed');
  assert.equal(roomSpotGlyph({ type: 'sit' }), 'seat');
  assert.equal(roomSpotGlyph({ type: 'stairs', label: 'Lên tầng 2' }), 'stairsUp');
  assert.equal(roomSpotGlyph({ type: 'stairs', label: 'Xuống tầng 1' }), 'stairsDown');
  assert.equal(roomSpotGlyph({ type: 'fun' }), 'star');
});
