// V_100: laptop controls. The key table, the player's own keys, mouse and touchpad, and what a shot does to the view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEYS, PLACES, ARROWS, rawKey, typingTool, isShortcut, canBind, cleanKeys, rebind, makeBinds, keyName } from '../js/keys-logic.js?v=114';
import { lookSpeed, scopeLook, lockStart, lockMove, wheelStart, stepWheel, isNotched, WHEEL, addKick, stepKick, kickOpen, KICK, padHelp } from '../js/world3d-look-logic.js?v=114';
import { applyLookDelta, stepCameraZoom, CAMERA_ZOOM, LOOK_SENSITIVITY, smoothSteer } from '../js/world3d-logic.js?v=114';
import { cleanSettings } from '../js/settings-logic.js?v=114';
import { STEER_CLASS } from '../js/world3d-feel-logic.js?v=114';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const ev = (key, code = '', more = {}) => ({ key, code, ...more });

test('no key does two things in one place', () => {
  assert.equal(new Set(KEYS.map((x) => x.key)).size, KEYS.length, 'one action, one key');
  assert.equal(new Set(KEYS.map((x) => x.id)).size, KEYS.length);
  for (const x of KEYS) for (const p of Object.keys(x.uses)) assert.ok(PLACES.includes(p), `${x.id}: ${p}`);
  assert.ok(![...ARROWS.keys()].some(canBind), 'the arrow keys stay arrows');
});

test('every key the game listens to is in the table, and every key in the table is listened to', () => {
  const world = read('js/world3d.js');
  const main = read('js/main.js');
  const party = read('js/world3d-party.js');
  const heard = new Set();
  for (const m of world.matchAll(/keys\.has\('([^']+)'\)/g)) heard.add(m[1]);
  const down = world.slice(world.indexOf('this._onKeyDown = '), world.indexOf('this._onKeyUp = '));
  for (const m of down.matchAll(/k === '([^']+)'/g)) heard.add(m[1]);
  const router = main.slice(main.indexOf('Unified 3D Keyboard Router'), main.indexOf('// ---------- buttons + dialogs'));
  for (const m of router.matchAll(/key === '([^']+)'/g)) heard.add(m[1]);
  const answer = party.slice(party.indexOf('  key(k) {'), party.indexOf('  pad(b)'));
  for (const m of answer.matchAll(/k [!=]== '([^']+)'/g)) heard.add(m[1]);
  for (const k of ['enter', 'escape', ...ARROWS.keys()]) heard.delete(k);
  for (const k of '123456') heard.add(k); // a range in the code
  assert.deepEqual([...heard].sort(), KEYS.map((x) => x.key).sort());
});

test('a key is the same key with Shift, Caps Lock, another layout or a typing tool', () => {
  assert.equal(rawKey(ev('W', 'KeyW')), 'w');
  assert.equal(rawKey(ev('!', 'Digit1')), '1', 'an item slot while running with Shift');
  assert.equal(rawKey(ev('&', 'Digit1')), '1', 'a French keyboard');
  assert.equal(rawKey(ev('Process', 'KeyW')), 'w', 'an input method on Windows');
  assert.equal(rawKey(ev('ArrowUp', 'Numpad8')), 'arrowup', 'the number pad without Num Lock');
  assert.equal(rawKey(ev(' ', 'Space')), ' ');
  assert.equal(rawKey(ev('Shift', 'ShiftLeft')), 'shift');
  assert.equal(rawKey(ev('ư')), 'w');
  assert.equal(typingTool(ev('ư')), true);
  assert.equal(typingTool(ev('w', 'KeyW')), false);
  assert.equal(rawKey({}), '');
  assert.ok(isShortcut(ev('r', 'KeyR', { ctrlKey: true })) && isShortcut(ev('c', 'KeyC', { metaKey: true })) && !isShortcut(ev('c')));
});

test('own keys: they swap, survive a reload, and nonsense falls back', () => {
  const one = rebind({}, 'act', 'x');
  assert.deepEqual(one, { act: 'x' });
  const b = makeBinds(JSON.parse(JSON.stringify(one)));
  assert.equal(b.of(ev('x', 'KeyX')), 'f');
  assert.equal(b.of(ev('f', 'KeyF')), '', 'the old key does nothing now');
  assert.equal(b.of(ev('w', 'KeyW')), 'w');
  assert.equal(b.of(ev('Escape', 'Escape')), 'escape');
  const two = rebind(one, 'horn', 'x');
  assert.deepEqual(two, { act: 'h', horn: 'x' }, 'the horn takes X and the action gets H');
  assert.deepEqual(rebind(two, 'act', 'f'), { horn: 'x' });
  assert.equal(rebind({}, 'act', '1'), null, 'item slots stay');
  assert.equal(rebind({}, 'slot1', 'x'), null);
  assert.equal(rebind({}, 'act', 'tab'), null);
  assert.equal(rebind({}, 'act', 'arrowup'), null);
  for (const bad of [null, 7, [], { act: 'g' }, { act: 5 }, { act: 'zz' }, { __proto__: { act: 'x' } }]) assert.deepEqual(cleanKeys(bad), {});
  let s = {};
  for (let i = 0; i < 400; i++) { // any order of changes keeps one key for one action
    const id = KEYS[(i * 7) % KEYS.length].id;
    s = rebind(s, id, 'qwertyuiopasdfghjklzxcvbnm7890 '[(i * 13) % 31]) || s;
    const now = makeBinds(s);
    assert.equal(new Set(KEYS.map((x) => now.keyFor(x.key))).size, KEYS.length);
  }
});

test('sentences name the player’s own key', () => {
  const b = makeBinds({ act: 'x', up: 'z', run: ' ', jump: 'shift' });
  assert.equal(b.words('🚗 Bấm F để lái Xe F1'), '🚗 Bấm X để lái Xe F1');
  assert.equal(b.words('Bấm W A S D để đi'), 'Bấm Z A S D để đi');
  assert.equal(b.words('WASD: Đi • Shift: Chạy • Space: Nhảy'), 'Z A S D: Đi • Space: Chạy • Shift: Nhảy');
  const same = 'Bấm F';
  assert.equal(makeBinds({}).words(same), same);
  assert.equal(keyName('shift'), 'Shift');
});

// The yaw after `steps` moves of `px` each, through the same path as the game.
const turnBy = (total, px, locked) => {
  let yaw = 0;
  const lock = lockStart();
  lockMove(lock, 0, 0);
  for (let left = total; left > 1e-9; left -= px) {
    const m = locked ? lockMove(lock, Math.min(px, left), 0) : { dx: Math.min(px, left), dy: 0 };
    ({ yaw } = applyLookDelta({ yaw, pitch: 0, dx: m.dx, dy: m.dy, mode: locked ? 'firstperson' : 'normal', locked, checked: true }));
  }
  return (Math.abs(yaw) * 180) / Math.PI;
};
test('half a turn is half a turn: slow, fast, mouse or touchpad steps', () => {
  const locked = Math.PI / LOOK_SENSITIVITY.lockYaw;
  const drag = Math.PI / LOOK_SENSITIVITY.dragYaw;
  for (const px of [1, 3, 17, 90, 240]) {
    assert.ok(Math.abs(turnBy(locked, px, true) - 180) < 2, `locked, ${px} px a move`);
    assert.ok(Math.abs(turnBy(drag, px, false) - 180) < 2, `drag, ${px} px a move`);
  }
});

test('the pointer lock does not jump, and a quick turn on a slow laptop is not thrown away', () => {
  const st = lockStart();
  assert.equal(lockMove(st, 220, 40).dx, 0, 'the first move after the lock');
  assert.equal(lockMove(st, 12, 0).dx, 12);
  assert.equal(lockMove(st, -640, -360).dx, 0, 'one wild move');
  const quick = lockStart();
  lockMove(quick, 0, 0);
  let sum = 0;
  for (const d of [80, 210, 380, 420, 390, 160]) sum += lockMove(quick, d, 0).dx;
  assert.equal(sum, 80 + 210 + 380 + 420 + 390 + 160);
  assert.equal(lockMove(quick, NaN, undefined).dx, 0);
});

test('look speed and scope', () => {
  assert.ok(lookSpeed({ mouse: 'slow' }) < 1 && lookSpeed({ mouse: 'fast' }) > 1);
  assert.equal(lookSpeed(cleanSettings({ mouse: 'warp' })), 1);
  assert.equal(scopeLook(58, 58), 1);
  assert.ok(Math.abs(scopeLook(58 / 4, 58) - 0.25) < 1e-9, 'four times the picture, a quarter of the turn');
  assert.ok(scopeLook(0, 58) === 1);
});

const pad = (deltaY, deltaX = 0, more = {}) => ({ deltaX, deltaY, deltaMode: 0, wheelDeltaY: -3 * deltaY, ...more });
test('a wheel with notches and fingers on glass are told apart', () => {
  assert.equal(isNotched({ deltaY: 100, wheelDeltaY: -120 }), true, 'Windows');
  assert.equal(isNotched({ deltaY: 80, wheelDeltaY: -120 }), true, 'Windows at 125 %');
  assert.equal(isNotched({ deltaY: 3, deltaMode: 1 }), true, 'Firefox');
  assert.equal(isNotched({ deltaY: 4.000244140625, wheelDeltaY: -12 }), true, 'a mouse on a Mac');
  for (const d of [1, 2, 7, 40, 80, 120, 333]) assert.equal(isNotched(pad(d)), false, `touchpad ${d}`);
});

test('two fingers zoom without racing, and a flick stops at the closest third person', () => {
  const st = wheelStart();
  let zoom = 1;
  let t = 5;
  // A hard flick: 1600 px that dies out over about a second.
  let px = 120;
  let mode = 'normal';
  const flick = (sign) => {
    for (px = 120; px >= 1; px *= 0.92) {
      stepWheel(st, pad(sign * Math.round(px)), t, WHEEL);
      t += 1 / 60;
      if (!st.zoom) continue;
      const r = stepCameraZoom(zoom, st.zoom, mode, Math.abs(st.zoom));
      if (r.mode !== mode || r.zoom <= CAMERA_ZOOM.min) st.held = true;
      ({ zoom, mode } = r);
    }
  };
  flick(1);
  assert.ok(zoom > 1.3 && zoom < 2, `one flick out: ${zoom}`);
  flick(-1); t += 0.5; flick(-1); t += 0.5; flick(-1);
  assert.equal(mode, 'normal');
  while (zoom > CAMERA_ZOOM.min) { t += 0.5; flick(-1); }
  assert.equal(mode, 'normal', 'the flick that arrives stops there');
  t += 0.5; flick(-1);
  assert.equal(mode, 'firstperson');
});

test('one gesture, one direction; a scope moves in whole steps', () => {
  const st = wheelStart();
  let turn = 0;
  for (let i = 0; i < 30; i++) { stepWheel(st, pad(i % 3, 20), 1 + i / 60); turn += st.turn; assert.equal(st.zoom, 0); }
  assert.ok(turn > 150 && turn < 250, String(turn));
  let steps = 0;
  for (let i = 0; i < 30; i++) { stepWheel(st, pad(25), 3 + i / 60); steps += st.step; assert.equal(st.turn, 0); }
  assert.ok(steps >= 4 && steps <= 8, `750 px: ${steps} steps`);
  stepWheel(st, pad(6, 0, { ctrlKey: true }), 9);
  assert.equal(st.kind, 'pinch');
  assert.ok(st.zoom > 0);
  stepWheel(st, { deltaY: -100, wheelDeltaY: 120, deltaMode: 0 }, 9.01);
  assert.deepEqual([st.kind, st.step, st.zoom], ['wheel', -1, -1], 'a notch is one step, as before');
});

test('keys steer like a stick: no full lock in one frame', () => {
  for (const [name, rules] of Object.entries(STEER_CLASS)) {
    let s = 0;
    let frames = 0;
    while (s < 1 && frames < 100) { s = smoothSteer(s, 1, 1 / 60, rules); frames++; }
    assert.ok(frames >= 5 && frames <= 40, `${name}: ${frames} frames to full lock`);
  }
});

test('a shot opens the crosshair and settles; the pad alone gets help', () => {
  let k = addKick(0, 0.34);
  assert.ok(k > 0.01 && kickOpen(k) >= 8, 'a sniper');
  for (let i = 0; i < 50; i++) k = addKick(k, 0.34);
  assert.ok(k <= KICK.max);
  for (let i = 0; i < 45; i++) k = stepKick(k, 1 / 60);
  assert.equal(k, 0, 'gone in under a second');
  let auto = 0;
  for (let i = 0; i < 600; i++) { if (i % 6 === 0) auto = addKick(auto, 0.08); auto = stepKick(auto, 1 / 60); }
  assert.ok(auto < 0.01, 'an automatic never climbs away');
  assert.ok(padHelp(true) < 1 && padHelp(false) === 1);
  assert.match(read('js/world3d-pad.js'), /padHelp\(/);
  assert.doesNotMatch(read('js/world3d.js'), /padHelp/);
});
