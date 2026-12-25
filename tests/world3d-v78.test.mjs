// V_78: easy start. Comfort settings, controllers, and the guide for a first visit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COMFORT, cleanSettings, shakeMul, autoGas, wantsAwake, BUZZ } from '../js/settings-logic.js?v=121';
import { stick, readPad, pickPad, padInput, nextFocus } from '../js/gamepad-logic.js?v=121';
import { GUIDE_STEPS, GUIDE, guideWanted, createGuide, stepGuide, guidePlaces } from '../js/world3d-guide-logic.js?v=121';
import { inStickArea } from '../js/world3d-touch-logic.js?v=121';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('comfort settings: anything odd falls back to the default', () => {
  const def = { text: 100, buttons: 100, side: 'right', shake: 'full', calm: false, autoGas: false, buzz: true, captions: false, festival: 'auto', mouse: 'normal', arrows: 'walk', quality: 'auto' };
  for (const bad of [null, undefined, 7, 'x', [], { text: 999, buttons: '115', side: 'up', shake: true, calm: 1, autoGas: 'yes', buzz: 0 }, JSON.parse('{"__proto__":{"calm":true},"constructor":1}')]) {
    assert.deepEqual(cleanSettings(bad), def);
  }
  const mine = { text: 130, buttons: 115, side: 'left', shake: 'low', calm: true, autoGas: true, buzz: false, captions: true, festival: 'off', mouse: 'fast', arrows: 'look', quality: 'nice' };
  assert.deepEqual(cleanSettings(JSON.parse(JSON.stringify(mine))), mine, 'a save survives');
  assert.deepEqual(Object.keys(cleanSettings({ ...mine, extra: 1 })), [...COMFORT.keys()], 'nothing unknown gets in');
});

test('shake: off by default with reduced motion, but a choice made by hand wins', () => {
  assert.equal(cleanSettings(null, { reducedMotion: true }).shake, 'off');
  assert.equal(cleanSettings({ shake: 'full' }, { reducedMotion: true }).shake, 'full');
  assert.deepEqual(['full', 'low', 'off'].map((shake) => shakeMul({ shake })), [1, 0.35, 0]);
  assert.equal(shakeMul(null), 1);
});

test('auto gas: only steering drives, the brake wins, a parked car stays parked', () => {
  assert.deepEqual(autoGas(false, { on: false, throttle: 0 }), { throttle: 0, held: false });
  assert.equal(autoGas(false, { on: true }).throttle, 1);
  let g = autoGas(false, { on: true, throttle: -1, speed: 10 });
  assert.deepEqual(g, { throttle: -1, held: true });
  g = autoGas(g.held, { on: true, speed: 0.2 });
  assert.deepEqual(g, { throttle: 0, held: true }, 'let go of the brake: it stands');
  g = autoGas(g.held, { on: true, speed: 0, steer: 1 });
  assert.deepEqual(g, { throttle: 1, held: false }, 'steer and it goes again');
  assert.equal(autoGas(true, { on: true, speed: 25 }).throttle, 1, 'a dab of the brake at speed only slows down');
});

test('the screen stays on only while someone plays', () => {
  assert.equal(wantsAwake({ playing: true, idleS: 5 }), true);
  assert.equal(wantsAwake({ playing: true, idleS: 61 }), false);
  assert.equal(wantsAwake({ playing: true, menuOpen: true }), false);
  assert.equal(wantsAwake({}), false);
  for (const ms of BUZZ.values()) assert.ok(ms > 0 && ms <= 40);
});

const pad = (axes = [0, 0, 0, 0], down = {}) => ({
  connected: true, mapping: 'standard', axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (down[i] || 0) > 0, value: down[i] || 0 })),
});

test('controller: dead zone, analogue triggers, one press per push', () => {
  assert.deepEqual(stick(0.1, 0.1), { x: 0, y: 0, mag: 0 });
  assert.ok(stick(0.16, 0).x < 0.02, 'no jump at the edge of the dead zone');
  assert.equal(stick(1, 1).mag, 1);
  assert.deepEqual(stick(NaN, undefined), { x: 0, y: 0, mag: 0 });
  const a = readPad(pad([0, -1, 0.5, 0], { 0: 1, 7: 0.5 }));
  assert.ok(a.active && a.pressed.has('a') && a.held.has('rt'));
  assert.equal(a.gas, 0.5);
  const b = readPad(pad([0, -1, 0, 0], { 0: 1 }), a);
  assert.ok(b.held.has('a') && !b.pressed.has('a'), 'held is not pressed again');
  assert.equal(readPad(pad()).active, false);
  assert.equal(readPad(null).active, false);
});

test('controller: walking, driving and flying ask for the right things', () => {
  const p = readPad(pad([0.4, -1, 0, 0], { 0: 1, 5: 1, 6: 0.3, 7: 1 }));
  const foot = padInput(p);
  assert.ok(foot.forward > 0.9 && foot.right > 0.2 && foot.jump && foot.sprint && !foot.nitro);
  const car = padInput(p, 'car');
  assert.ok(Math.abs(car.forward - 0.7) < 1e-9 && car.drift && car.nitro && !car.jump && car.climb === 0);
  const heli = padInput(p, 'heli');
  assert.ok(heli.climb === 1 && heli.nitro && !heli.drift);
  assert.equal(padInput(null).forward, 0);
});

test('controller: picks a real pad and moves focus in menus', () => {
  const odd = { connected: true, mapping: '', axes: [0, 0], buttons: new Array(12).fill({}) };
  assert.equal(pickPad([null, { connected: true, axes: [], buttons: [] }]), null);
  assert.equal(pickPad([null, odd]), odd);
  const std = pad();
  assert.equal(pickPad([odd, std]), std);
  const box = (left, top) => ({ left, top, width: 40, height: 20 });
  const grid = [box(0, 0), box(50, 0), box(0, 30), box(50, 30)];
  assert.equal(nextFocus(grid, -1, 'down'), 0);
  assert.equal(nextFocus(grid, 0, 'right'), 1);
  assert.equal(nextFocus(grid, 0, 'down'), 2);
  assert.equal(nextFocus(grid, 3, 'up'), 1);
  assert.equal(nextFocus(grid, 0, 'up'), -1, 'nothing there: stay');
  assert.equal(nextFocus([], 0, 'up'), -1);
});

test('guide: only for an empty save, five paid steps in order', () => {
  assert.equal(guideWanted({}), true);
  assert.equal(guideWanted({ seen: true }), false);
  assert.equal(guideWanted({ driveM: 1001 }), false);
  assert.equal(guideWanted({ prizes: 1 }), false);
  let s = createGuide();
  const events = [];
  const facts = [{ walked: 5 }, { driving: true }, { driving: true, atRing: true }, { snacked: true }, { phoneOpen: true }];
  for (const f of facts) { const r = stepGuide(s, f, 0.1); s = r.state; events.push(r.event); }
  assert.deepEqual(events, ['step', 'step', 'step', 'step', 'end']);
  assert.equal(stepGuide(s, { walked: 9 }, 1).event, null, 'over is over');
  assert.equal(GUIDE_STEPS.reduce((a, g) => a + g.cash, 0), 180);
  for (const g of GUIDE_STEPS) assert.ok(g.touch.length <= 34 && g.keys.length <= 34 && g.pad.length <= 34, `${g.id}: short words`);
});

test('guide: leaves a busy player alone, waits for one who put the phone down', () => {
  const run = (facts, seconds) => {
    let s = createGuide();
    for (let t = 0; t < seconds; t++) { const r = stepGuide(s, facts(t), 1); s = r.state; if (r.event) return [r.event, t]; }
    return [null, seconds];
  };
  assert.deepEqual(run(() => ({ busy: true }), 200), ['quit', GUIDE.patienceS - 1]);
  assert.deepEqual(run(() => ({ busy: false }), 2000), [null, 2000]);
  assert.deepEqual(run((t) => ({ busy: true, dist: 2000 - t * 5 }), 300), [null, 300], 'coming closer is progress');
});

test('guide: the ring is on the road ahead of the car, beside a stall', () => {
  const road = (x, z) => ({ x: 0, z });
  const car = { x: 7, z: 8, yaw: 0 };
  const g = guidePlaces(car, [{ x: 13, z: 20 }, { x: 13, z: -46 }, { x: 13, z: 90 }, { x: -13, z: 60 }, { x: 13, z: 400 }], road);
  assert.deepEqual(g, { ring: { x: 0, z: 60 }, stall: { x: -13, z: 60 } });
  assert.equal(guidePlaces(car, [], road), null);
});

test('left-handed: the stick area is the right half', () => {
  const zone = { zoneRight: 342, viewW: 814 };
  assert.equal(inStickArea({ x: 700, ...zone, side: 'left' }), true);
  assert.equal(inStickArea({ x: 330, ...zone, side: 'left' }), false);
  assert.equal(inStickArea({ x: 330, ...zone, side: 'right' }), true);
});

test('V_78 wiring: manifest is served, settings are saved, words grow', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  for (const i of m.icons) assert.ok(fs.existsSync(new URL(`../${i.src}`, import.meta.url)), i.src);
  assert.match(read('tools/cf-build.sh'), /manifest\.webmanifest/);
  assert.match(read('index.html'), /rel="manifest"/);
  assert.match(read('js/world3d.js'), /saveJSON\('comfort'/);
  // Every word size in the 3D part of the sheet follows --ui-text and is 12 px or more at 100%.
  const css = read('css/style.css');
  for (const [, px] of css.matchAll(/font-size: calc\(([\d.]+)px \* var\(--ui-text\)\)/g)) assert.ok(Number(px) >= 12, `${px} px`);
});
