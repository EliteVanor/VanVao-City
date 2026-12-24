// V_19: phones render sharper and lighter (MSAA, pixel-ratio floor, tight shadow box, far ink culled).
import { VIEWS, inRange, pixelRatios } from '../js/world3d-view-logic.js?v=103';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createAdaptiveRes, stepAdaptiveRes, ADAPTIVE_RES,
} from '../js/world3d-logic.js?v=103';

test('V_19 render profile: phones get MSAA, a 1.0 pixel-ratio floor and at most 1.5x (V_21: smooth first)', () => {
  assert.deepEqual(pixelRatios('phone', { dpr: 3, w: 932, h: 430 }), { max: 1.5, min: 1 });
  assert.deepEqual(pixelRatios('phone', { dpr: 1 }), { max: 1, min: 1 });
  assert.equal(pixelRatios('smooth', { dpr: 1, w: 1280, h: 720 }).min, 0.75);
  assert.match(readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8'), /antialias: true/);
});

test('V_19 render profile: the phone shadow box is tight and every profile has a shadow bias', () => {
  assert.ok(VIEWS.phone.half <= 60, `phone shadow half-size ${VIEWS.phone.half}`);
  assert.ok(VIEWS.phone.half < VIEWS.nice.half);
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.match(src, /shadow\.bias = -0\.0006/, 'negative depth bias against acne');
  assert.match(src, /shadow\.normalBias = 0\.05/, 'normal bias against acne');
  assert.match(src, /mapSize\.set\(1024, 1024\)/);
  // texel size stays under 12 cm so shadows are not blocky
  for (const id of ['phone', 'light', 'smooth']) assert.ok((VIEWS[id].half * 2) / 1024 < 0.12, id);
});

test('V_19 adaptive res never drops below the profile floor', () => {
  let s = createAdaptiveRes(2, 1);
  for (let i = 0; i < 2000; i++) s = stepAdaptiveRes(s, 60); // very slow frames for 2 minutes
  assert.equal(s.ratio, 1);
  let d = createAdaptiveRes(2);
  for (let i = 0; i < 2000; i++) d = stepAdaptiveRes(d, 60);
  assert.equal(d.ratio, ADAPTIVE_RES.minRatio);
  assert.equal(createAdaptiveRes(0.8, 1).minRatio, 0.8, 'floor never above the max');
});

test('V_19 ink outlines: phones cull them sooner than desktops', () => {
  assert.ok(VIEWS.phone.ink < VIEWS.smooth.ink && VIEWS.smooth.ink < VIEWS.nice.ink);
  assert.equal(inRange((VIEWS.phone.ink - 1) ** 2, VIEWS.phone.ink), true);
  assert.equal(inRange((VIEWS.phone.ink + 1) ** 2, VIEWS.phone.ink), false);
});

test('V_19 HUD: task, street event and hints sit in one dock that starts closed', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const body = html.slice(html.indexOf('id="w3d-dock-body"'));
  const end = body.indexOf('<!-- Stunt Jump');
  const dock = body.slice(0, end);
  assert.match(html, /id="w3d-dock-panel" class="w3d-dock-panel" hidden/);
  assert.match(html, /id="w3d-dock-retract"[^>]*aria-label="Thu gọn/, 'the open panel has a retract tab');
  assert.match(html, /id="w3d-dock-toggle"[^>]*aria-expanded="false"/);
  for (const id of ['w3d-task-card', 'w3d-event-banner', 'w3d-hints']) assert.ok(dock.includes(`id="${id}"`), `${id} is in the dock`);
  assert.ok(!html.includes('w3d-btn-hints'), 'the separate hints button is gone');
});
