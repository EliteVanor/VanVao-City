// V_40: the touch finger router (owner: "it does not feel my finger", above all with the joystick held).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worldSource } from './world-source.mjs';
import {
  createFingerRouter, fingerLand, fingerMove, fingerLift, fingerClear, lookOwner, isLookFinger, lookFingerCount,
  classifyTouchTarget, inStickArea, cleanLookSens, TOUCH_RULES, TOUCH_PLAY_SURFACE,
} from '../js/world3d-touch-logic.js?v=130';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');

test('V_40 a finger on the view turns the camera from its first move', () => {
  const r = createFingerRouter();
  assert.deepEqual(fingerLand(r, { id: 1, x: 500, y: 100, role: 'canvas' }), { look: true });
  assert.deepEqual(fingerMove(r, { id: 1, x: 495, y: 102 }), { dx: -5, dy: 2, zoom: 0, adopted: false });
});

test('V_40 a drag that starts on the attack or jump button turns the view, and the button keeps holding', () => {
  // Repro (iPhone 15 Pro Max emulation, V_39): drags from attack/jump turned nothing, joystick held or not.
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 120, y: 300, role: 'stick' });
  fingerLand(r, { id: 2, x: 760, y: 328, role: 'hold' });
  assert.equal(fingerMove(r, { id: 2, x: 755, y: 328 }).dx, 0, 'inside the slop: still only a hold');
  const adopt = fingerMove(r, { id: 2, x: 760 - TOUCH_RULES.adoptPx, y: 328 });
  assert.equal(adopt.adopted, true);
  assert.equal(adopt.dx, 0, 'the adopting move does not jump the view by the slop');
  assert.deepEqual(fingerMove(r, { id: 2, x: 740, y: 330 }), { dx: -10, dy: 2, zoom: 0, adopted: false });
  assert.deepEqual(fingerLift(r, 2), { wasLook: true, wasTap: false });
});

test('V_40 a tap button finger that slides becomes a look and loses its tap; an unmoved one taps', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 700, y: 200, role: 'tap' });
  assert.deepEqual(fingerLift(r, 1), { wasLook: false, wasTap: true });
  fingerLand(r, { id: 2, x: 700, y: 200, role: 'tap' });
  fingerMove(r, { id: 2, x: 680, y: 200 });
  assert.equal(isLookFinger(r, 2), true);
  assert.deepEqual(fingerLift(r, 2), { wasLook: true, wasTap: false });
});

test('V_40 the newest look finger owns the camera; an older one takes over on lift without a jump', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 500, y: 100, role: 'canvas' });
  fingerLand(r, { id: 2, x: 600, y: 200, role: 'surface' });
  fingerMove(r, { id: 2, x: 580, y: 200 }); // adopted: now the newest look finger
  assert.equal(lookOwner(r).id, 2);
  assert.equal(fingerMove(r, { id: 1, x: 450, y: 100 }).dx, 0, 'the older finger does not fight the owner');
  assert.equal(fingerMove(r, { id: 2, x: 570, y: 200 }).dx, -10);
  fingerLift(r, 2);
  assert.equal(lookOwner(r).id, 1);
  assert.equal(fingerMove(r, { id: 1, x: 445, y: 100 }).dx, -5, 'resumes from where it is now, not from its old point');
});

test('V_40 a stale finger (its lift never arrived) can never block the look', () => {
  // V_39 kept one look slot: a lost pointerup left dragPointerId set and every later drag was ignored.
  const r = createFingerRouter();
  fingerLand(r, { id: 7, x: 500, y: 100, role: 'canvas' }); // never lifted
  fingerLand(r, { id: 8, x: 700, y: 120, role: 'surface' });
  fingerMove(r, { id: 8, x: 680, y: 120 });
  assert.equal(fingerMove(r, { id: 8, x: 660, y: 120 }).dx, -20);
  fingerClear(r);
  assert.equal(r.fingers.size, 0);
  assert.equal(lookFingerCount(r), 0);
});

test('V_40 pinch needs two fingers on the view and no stick finger', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 400, y: 150, role: 'canvas' });
  fingerLand(r, { id: 2, x: 500, y: 150, role: 'canvas' });
  assert.equal(fingerMove(r, { id: 2, x: 500 + TOUCH_RULES.pinchStepPx, y: 150 }).zoom, -1, 'spread zooms in');
  assert.equal(fingerMove(r, { id: 2, x: 480, y: 150 }).zoom, 1, 'pinch zooms out');
  const s = createFingerRouter();
  fingerLand(s, { id: 1, x: 120, y: 300, role: 'stick' });
  fingerLand(s, { id: 2, x: 400, y: 150, role: 'canvas' });
  fingerLand(s, { id: 3, x: 500, y: 150, role: 'canvas' });
  const m = fingerMove(s, { id: 3, x: 540, y: 150 });
  assert.equal(m.zoom, 0);
  assert.equal(m.dx, 40, 'with a thumb on the stick, two view fingers look (newest owns)');
});

test('V_40 a second finger in the stick zone or area while the stick is held can still look', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 100, y: 300, role: 'stick' });
  fingerLand(r, { id: 2, x: 300, y: 250, role: 'stick', fallback: 'surface', stickFree: false });
  fingerMove(r, { id: 2, x: 280, y: 250 });
  assert.equal(lookOwner(r)?.id, 2, 'zone finger adopted as a look');
  fingerLand(r, { id: 3, x: 200, y: 100, role: 'stick', fallback: 'canvas', stickFree: false });
  assert.equal(isLookFinger(r, 3), true, 'view finger looks at once');
});

test('V_40 a stick finger never looks, however far it moves', () => {
  const r = createFingerRouter();
  fingerLand(r, { id: 1, x: 100, y: 300, role: 'stick' });
  assert.deepEqual(fingerMove(r, { id: 1, x: 200, y: 200 }), { dx: 0, dy: 0, zoom: 0, adopted: false });
  assert.equal(lookOwner(r), null);
});

test('V_40 a thumb that lands on the view left of the joystick zone runs the stick', () => {
  // Repro (V_39): a thumb just above or right of the drawn zone took the look slot and made the right
  // thumb a "pinch": the right thumb turned nothing.
  assert.equal(inStickArea({ x: 330, zoneRight: 342 }), true);
  assert.equal(inStickArea({ x: 407, zoneRight: 342, viewW: 814 }), false, 'the centre line belongs to the look side');
  assert.equal(inStickArea({ x: 360, zoneRight: 342 }), false);
  assert.equal(inStickArea({ x: 362, zoneRight: 342, viewW: 814 }), true, 'the whole left half (repro: thumb right of the zone)');
  assert.equal(inStickArea({ x: 420, zoneRight: 342, viewW: 814 }), false);
  assert.equal(inStickArea({ x: 10, zoneRight: 0 }), false, 'no joystick on screen: no stick area');
  assert.equal(classifyTouchTarget({ canvas: true, stick: true }), 'stick');
  assert.equal(classifyTouchTarget({ canvas: true }), 'canvas');
});

test('V_40 classifyTouchTarget: controls that own a finger and menus stay out of the look', () => {
  assert.equal(classifyTouchTarget({ surface: true, stick: true }), 'stick');
  assert.equal(classifyTouchTarget({ surface: true, owned: true }), 'ignore');
  assert.equal(classifyTouchTarget({ surface: true, hold: true, button: true }), 'hold');
  assert.equal(classifyTouchTarget({ surface: true, button: true }), 'tap');
  assert.equal(classifyTouchTarget({ surface: true }), 'surface');
  assert.equal(classifyTouchTarget({ button: true }), 'ignore', 'a button in a menu or the phone is not the play HUD');
  assert.match(TOUCH_PLAY_SURFACE, /#w3d-touch/);
  assert.match(TOUCH_PLAY_SURFACE, /#w3d-hotbar-wrap/);
});

test('V_40 look sensitivity is clamped to the slider range', () => {
  assert.equal(cleanLookSens('abc'), TOUCH_RULES.sensDefault);
  assert.equal(cleanLookSens(0), TOUCH_RULES.sensDefault);
  assert.equal(cleanLookSens(9), TOUCH_RULES.sensMax);
  assert.equal(cleanLookSens(0.1), TOUCH_RULES.sensMin);
  assert.equal(cleanLookSens(1.3), 1.3);
  const html = read('index.html');
  const m = html.match(/id="w3d-look-sens" type="range" min="(\d+)" max="(\d+)"/);
  assert.ok(m, 'settings has the sensitivity slider');
  assert.equal(Number(m[1]) / 100, TOUCH_RULES.sensMin);
  assert.equal(Number(m[2]) / 100, TOUCH_RULES.sensMax);
});

test('V_40 the world routes every touch finger through the router (capture phase) and drops all when none are left', () => {
  const src = read('js/world3d.js');
  assert.match(src, /window\.addEventListener\('pointerdown', \(e\) => \{\n      if \(e\.pointerType !== 'touch'\) return;\n      const role = this\._touchRole\(e\);/);
  // V_63: capture phase, now with the world's life signal.
  assert.match(src, /window\.addEventListener\('pointerup', liftFinger, \{ capture: true, signal \}\);/);
  assert.match(src, /window\.addEventListener\('pointercancel', liftFinger, \{ capture: true, signal \}\);/);
  assert.match(src, /e\.touches && e\.touches\.length === 0 && this\._fingers\.fingers\.size/);
  assert.doesNotMatch(src, /this\._pinch\b/, 'no second pinch tracker beside the router');
  assert.doesNotMatch(src, /_lookCandidates/, 'the V_39 single-slot adoption is gone');
  // main.js reads isLookPointer after the router lifted the finger: the lifted id is kept for that event.
  assert.match(src, /isLookFinger\(this\._fingers, id\) \|\| this\._liftedLook\.has\(id\)/);
  const main = read('js/main.js');
  assert.match(main, /if \(world3d\?\.isLookPointer\?\.\(e\.pointerId\)\) \{ tapDone = tapWindow\(b, e\); return; \}/);
});

test('V_40 the joystick reads its finger on window and starts where the thumb lands', () => {
  const src = read('js/world3d-touch.js');
  assert.match(src, /window\.addEventListener\('pointermove', \(e\) => \{\n    if \(joyPtrId !== null && e\.pointerId === joyPtrId\) updateJoy\(e\);/);
  assert.match(src, /originX = e\.clientX;\n    originY = e\.clientY;/);
  assert.match(src, /inStickArea\(\{ x: e\.clientX, zoneRight: stickZoneRight\(\), viewW: window\.innerWidth, side: getSide\(\) \}\)/);
});

test('V_40 no browser gesture can start from the play HUD (iOS pinch/pan cancel every finger)', () => {
  const css = read('css/style.css');
  assert.match(css, /html\.in-world, html\.in-world body,/);
  assert.doesNotMatch(css, /:has\(/, 'no :has() selectors: on the root they re-check style on every HUD change');
  assert.match(read('js/main.js'), /document\.documentElement\.classList\.toggle\('in-world', name === '3d'\);/);
  for (const sel of ['#world3d-canvas', '#w3d-hotbar-wrap', '.w3d-bottom-center', '.w3d-top-left', '.w3d-corner']) {
    assert.ok(css.includes(`${sel}, ${sel} *`) || css.includes(`${sel},`), `${sel} takes no browser gesture`);
  }
  const src = read('js/world3d.js');
  assert.match(src, /window\.addEventListener\('touchmove', \(e\) => \{[\s\S]{0,260}e\.preventDefault\(\);\n    \}, \{ capture: true, passive: false, signal \}\);/);
});

test('V_40 the foot follow camera on touch is a setting, off by default', () => {
  const src = read('js/world3d.js');
  assert.match(src, /this\.footFollow = loadJSON\('w3d-foot-follow', false\) === true;/);
  assert.match(src, /if \(next\.moving && this\.footFollow && !this\._followPaused\(\)/);
  assert.match(read('index.html'), /id="w3d-foot-follow"/);
});

test('V_40 only the attack and jump holds pass a drag to the camera; pedals keep their finger', () => {
  const html = read('index.html');
  assert.match(html, /id="w3d-touch-attack"[^>]*data-look/);
  assert.match(html, /id="w3d-touch-jump"[^>]*data-look/);
  for (const id of ['w3d-touch-gas', 'w3d-touch-brake', 'w3d-touch-nitro', 'w3d-touch-drift', 'w3d-touch-up', 'w3d-touch-down']) {
    const tag = html.match(new RegExp(`<button id="${id}"[^>]*>`));
    if (tag) assert.doesNotMatch(tag[0], /data-look/, `${id} keeps its finger`);
  }
  assert.match(read('js/world3d.js'), /owned: Boolean\(el\?\.closest\('\.w3d-steer-wheel, \.w3d-steer-stick, \.w3d-scope-slider, \[data-hold\]:not\(\[data-look\]\)'\)\)/);
});

test('V_40 e2e waits: UI waits get at most 20 s, anything longer is game progress and gets 180 s', () => {
  // CI e2e timed out at 90 s waiting for a car to burn out (runners drop below 1 fps); CLAUDE.md sets the budgets.
  const src = read('tests/e2e.cjs');
  const bad = [...src.matchAll(/timeout: (\d+)/g)].map((m) => Number(m[1])).filter((t) => t > 20000 && t !== 180000);
  assert.deepEqual(bad, []);
});

test('V_40 every mesh the world builds mid-play has a hidden warm copy (no shader links on first sight)', () => {
  // e2e caught confetti (from a task finished during the map sweep) linking a new program mid-play.
  const src = worldSource();
  const byMethod = {};
  let method = '(top)';
  for (const line of src.split('\n')) {
    const h = line.match(/^  (?:async |\* )?(?:get |set )?([A-Za-z_]\w*)\([^)]*\) \{\s*$/);
    if (h) method = h[1];
    for (const b of line.matchAll(/(build\w+3D)\(/g)) (byMethod[method] ||= new Set()).add(b[1]);
  }
  // Methods that build the world before prepare() warms the shaders (rooms build behind the door fade).
  const SETUP = ['_initScene', '_buildSky', '_buildTraffic', '_attachNpcDrivers', '_buildNpcs', 'setup', '_rebuildPlayerMesh', '_buildRoom'];
  const atSetup = new Set(SETUP.flatMap((m) => [...(byMethod[m] || [])]));
  for (const b of read('js/world3d-city-build.js').matchAll(/(build\w+3D)\(/g)) atSetup.add(b[1]); // V_121: was _buildCity
  const warmed = byMethod['(top)'] || new Set(); // WARM_STAND_INS sits at module level
  const missing = [];
  for (const [m, builders] of Object.entries(byMethod)) {
    if (m === '(top)' || SETUP.includes(m)) continue;
    for (const b of builders) if (!warmed.has(b) && !atSetup.has(b)) missing.push(`${b} in ${m}`);
  }
  assert.deepEqual(missing, [], 'add these builders to WARM_STAND_INS');
  assert.ok(warmed.has('buildConfettiBurst3D'));
  assert.match(src, /this\._addWarmStandIns\(\);\n    await nextTask\(\);\n    try \{ await warmShaders\(/);
});
