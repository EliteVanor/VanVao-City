// V_55: rifles get a 2x-4x scope, snipers zoom between a low min (4x at most) and twice their old zoom,
// and the wheel or the touch slider steps the zoom 1x at a time while scoped.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/world3d-combat-logic.js?v=104';
import { ARSENAL } from '../js/world3d-arsenal-logic.js?v=104';
import { createRequire } from 'node:module';
const require_ = createRequire(import.meta.url);

const RIFLE_BODIES = new Set(['rifle', 'bullpup']);

test('every primary rifle scopes 2x-4x; shotguns and the SMG do not', () => {
  for (const w of ARSENAL.filter((x) => x.cat === 'primary')) {
    if (RIFLE_BODIES.has(w.look.body)) assert.deepEqual(C.scopeRange(w), [2, 4], w.id);
    else assert.equal(C.scopeRange(w), null, w.id);
  }
});

test('sniper range: min is the old zoom capped at 4x, max twice the old zoom capped at 12x', () => {
  const want = {
    'hawk-eye': [4, 8], 'full-charge': [4, 8], 'bamboo-sniper': [3, 6], 'owl-scope': [4, 10], 'jungle-crossbow': [3, 6],
    'frost-lance': [4, 8], 'rail-catcher': [4, 12], 'lotus-longshot': [4, 12], 'storm-eye': [4, 10], 'dragon-sniper': [4, 12],
  };
  for (const w of ARSENAL.filter((x) => x.cat === 'sniper')) assert.deepEqual(C.scopeRange(w), want[w.id], w.id);
  const snipers = ARSENAL.filter((x) => x.cat === 'sniper');
  assert.ok(snipers.filter((w) => C.scopeRange(w)[0] === 4).length > snipers.length / 2, 'most snipers start at 4x');
});

test('every scoped weapon has a range with min below max, and no-scope weapons have none', () => {
  for (const w of ARSENAL) {
    const r = C.scopeRange(w);
    if (!C.scopeZoom(w)) { assert.equal(r, null, w.id); continue; }
    assert.ok(r[0] >= 2 && r[0] < r[1] && r[1] <= C.SCOPE_RULES.maxZoom, `${w.id} ${r}`);
  }
});

test('scopeStep moves 1x a notch and stops at the ends', () => {
  const r = [4, 8];
  assert.equal(C.scopeStep(4, 1, r), 5);
  assert.equal(C.scopeStep(8, 1, r), 8);
  assert.equal(C.scopeStep(4, -1, r), 4);
  assert.equal(C.scopeStep(6, -1, r), 5);
  assert.equal(C.scopeStep(5.4, 0, r), 5, 'snaps to whole steps');
  assert.equal(C.scopeStep(99, 0, r), 8);
  assert.equal(C.scopeStep(NaN, 1, r), 4, 'a bad value starts from the min');
});

test('scopeFromSlider maps a 0-1 slider (1 = top) to whole steps', () => {
  const r = [2, 4];
  assert.equal(C.scopeFromSlider(0, r), 2);
  assert.equal(C.scopeFromSlider(0.5, r), 3);
  assert.equal(C.scopeFromSlider(1, r), 4);
  assert.equal(C.scopeFromSlider(-3, r), 2);
  assert.equal(C.scopeFromSlider(7, r), 4);
  assert.equal(C.sliderFromScope(3, r), 0.5);
});

test('the lock ring is gone; the aimed body glows red instead', () => {
  const fs = require_('node:fs');
  const html = fs.readFileSync('index.html', 'utf8');
  const css = fs.readFileSync('css/style.css', 'utf8');
  const js = fs.readFileSync('js/world3d-combat.js', 'utf8');
  assert.doesNotMatch(html, /w3d-reticle/);
  assert.doesNotMatch(css, /\.w3d-reticle/);
  assert.doesNotMatch(js, /reticle/);
  assert.match(js, /_setGlow\(root\)/);
  assert.ok(C.glowLevel(0.1) > C.glowLevel(0), 'a hit glows brighter');
});

test('the scope slider is a finger-owned touch control', () => {
  const fs = require_('node:fs');
  assert.match(fs.readFileSync('js/world3d.js', 'utf8'), /owned: Boolean\(el\?\.closest\('[^']*\.w3d-scope-slider/);
  assert.match(fs.readFileSync('index.html', 'utf8'), /id="w3d-scope-slider"[^>]*role="slider"[^>]*aria-orientation="vertical"/);
});
