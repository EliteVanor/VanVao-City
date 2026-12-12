// V_19: phones render sharper and lighter (MSAA, pixel-ratio floor, tight shadow box, far ink culled).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  renderProfile, isInkInRange, DETAIL_CULL, createAdaptiveRes, stepAdaptiveRes, ADAPTIVE_RES,
} from '../js/world3d-logic.js?v=50';

test('V_19 render profile: phones get MSAA, a 1.0 pixel-ratio floor and at most 1.5x (V_21: smooth first)', () => {
  const phone = renderProfile(true, 3);
  assert.equal(phone.antialias, true);
  assert.equal(phone.maxRatio, 1.5);
  assert.equal(renderProfile(false, 3).maxRatio, 2, 'desktops keep 2x');
  assert.equal(phone.minRatio, 1);
  const lowDpr = renderProfile(true, 1);
  assert.equal(lowDpr.maxRatio, 1);
  assert.equal(lowDpr.minRatio, 1);
  const desk = renderProfile(false, 1);
  assert.equal(desk.minRatio, Math.min(1, ADAPTIVE_RES.minRatio));
});

test('V_19 render profile: the phone shadow box is tight and every profile has a shadow bias', () => {
  const phone = renderProfile(true, 3);
  const desk = renderProfile(false, 2);
  assert.ok(phone.shadowHalf <= 60, `phone shadow half-size ${phone.shadowHalf}`);
  assert.ok(phone.shadowHalf < desk.shadowHalf);
  for (const p of [phone, desk]) {
    assert.ok(p.shadowBias < 0, 'negative depth bias against acne');
    assert.ok(p.shadowNormalBias > 0, 'normal bias against acne');
    // texel size stays under 12 cm on phones so shadows are not blocky
  }
  assert.ok((phone.shadowHalf * 2) / phone.shadowMap < 0.12);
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
  assert.ok(DETAIL_CULL.mobileInkDist < DETAIL_CULL.desktopInkDist);
  assert.equal(isInkInRange((DETAIL_CULL.mobileInkDist - 1) ** 2, true), true);
  assert.equal(isInkInRange((DETAIL_CULL.mobileInkDist + 1) ** 2, true), false);
  assert.equal(isInkInRange(130 * 130, false), true);
  assert.equal(isInkInRange(150 * 150, false), false);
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
