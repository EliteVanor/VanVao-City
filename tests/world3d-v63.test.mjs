import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INDOOR_CAMERA, roomViewClear } from '../js/world3d-logic.js?v=137';

const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');

// Horizontal distance from point p to the line through a and b.
const lineDist = (a, b, p) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  return Math.abs((p.x - a.x) * dz - (p.z - a.z) * dx) / Math.hypot(dx, dz);
};

test('V_63: a player on the line to the worker moves the camera aside until the worker shows', () => {
  const worker = { x: 0, z: -2.5 };
  for (const player of [{ x: 0, z: -0.6 }, { x: 0, z: 1 }, { x: 0.3, z: 0 }, { x: -0.4, z: 2 }]) {
    const cam = { x: player.x, z: player.z + 5.7 };
    const r = roomViewClear(cam, player, worker);
    assert.ok(r.shift > 0, `the camera slides for a player at ${player.x}, ${player.z}`);
    const d = lineDist(r, worker, player);
    assert.ok(d >= INDOOR_CAMERA.workerClearM - 1e-6, `the camera-to-worker line clears the player (${d.toFixed(2)} m)`);
    assert.ok(Math.abs(Math.hypot(r.x - worker.x, r.z - worker.z) - Math.hypot(cam.x - worker.x, cam.z - worker.z)) < 1e-9, 'same distance from the worker');
  }
});

test('V_63: the camera slides away from the side the player stands on, toward the centre when on the line', () => {
  const worker = { x: 0, z: -2.5 };
  assert.ok(roomViewClear({ x: 0.3, z: 5 }, { x: 0.3, z: 0 }, worker).x < 0.3, 'player right of the line: camera moves left');
  assert.ok(roomViewClear({ x: -0.3, z: 5 }, { x: -0.3, z: 0 }, worker).x > -0.3, 'player left of the line: camera moves right');
  assert.ok(roomViewClear({ x: 2, z: 5 }, { x: 1, z: 1.25 }, worker).x < 2, 'on the line: toward the room centre');
});

test('V_63: nothing moves when the player is clear, beside or behind the worker, or behind the camera', () => {
  const worker = { x: 0, z: -2.5 };
  const keep = (cam, p) => assert.deepEqual(roomViewClear(cam, p, worker), { x: cam.x, z: cam.z, shift: 0, sign: 0 });
  keep({ x: 0, z: 5 }, { x: 2, z: 0 }); // well off the line
  keep({ x: 0, z: 5 }, { x: 0, z: -3.5 }); // behind the counter
  keep({ x: 0, z: 5 }, { x: 0, z: 6 }); // behind the camera
  keep({ x: 0, z: 5 }, { x: 0.1, z: -2.4 }); // standing at the worker
  assert.deepEqual(roomViewClear({ x: 1, z: 2 }, { x: 0, z: 0 }, null), { x: 1, z: 2, shift: 0, sign: 0 }, 'no worker');
});

test('V_63: a player walking across the line keeps the camera on its side (no swing across the room)', () => {
  const worker = { x: 0, z: -2.5 };
  let prefer = 0;
  const xs = [];
  for (let px = 0.5; px >= -0.5; px -= 0.05) {
    const r = roomViewClear({ x: px, z: 5 }, { x: px, z: 0 }, worker, { prefer });
    prefer = r.sign || 0;
    xs.push(r.x);
  }
  assert.ok(xs.every((x) => x < 0) || xs.every((x) => x > 0), `one side all the way (${xs.map((x) => x.toFixed(1)).join(' ')})`);
  const steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]));
  assert.ok(Math.max(...steps) < 0.3, 'no jump between frames');
});

test('V_63: the turn is capped, so a player close to the worker never swings the camera far', () => {
  const worker = { x: 0, z: -2.5 };
  const cam = { x: 0, z: 5 };
  const r = roomViewClear(cam, { x: 0, z: -1.6 }, worker);
  const turn = Math.abs(Math.atan2(r.z - worker.z, r.x - worker.x) - Math.atan2(cam.z - worker.z, cam.x - worker.x));
  assert.ok(r.shift > 0 && turn <= INDOOR_CAMERA.maxTurn + 1e-9);
});

test('V_63: the room camera keeps the worker in view (wired before the room clamp)', () => {
  const i = world.indexOf('roomViewClear({ x: desiredX, z: desiredZ }, focus, npc, { prefer: this._roomViewSign })');
  assert.ok(i > 0, 'the room camera calls roomViewClear');
  const clamp = world.indexOf('desiredX = Math.max(-(ROOM.halfW - 1.0), Math.min(ROOM.halfW - 1.0, desiredX))', i);
  assert.ok(clamp > i && clamp - i < 300, 'right before the room clamp');
});

test('V_63: every World3D listener is tied to its life, and a failed open disposes the half-built world', () => {
  const start = world.indexOf('  _bindEvents() {');
  const end = world.indexOf('this.ro.observe(this.canvas);', start);
  assert.ok(start > 0 && end > start);
  const body = world.slice(start, end);
  const calls = body.split('addEventListener(').length - 1;
  assert.ok(calls >= 16, `listeners found (${calls})`);
  // each call ends with an options object holding the signal: count options that carry it
  const signed = (body.match(/signal \}\);/g) || []).length;
  assert.equal(signed, calls, 'every addEventListener in _bindEvents passes { signal }');
  assert.match(world, /dispose\(\) \{[\s\S]{0,200}this\._life\?\.abort\(\);[\s\S]{0,120}this\.ro\?\.disconnect\(\);[\s\S]{0,120}this\.renderer\?\.dispose\(\);/);
  assert.match(main, /if \(!started3d\) \{ try \{ \(world3d \|\| opening\)\?\.dispose\(\); \}/, 'main.js disposes a world that failed to open');
});

test('V_63: simSteps (tests only) runs several steps of the normal dt per drawn frame, capped, default one', () => {
  assert.match(world, /export const SIM_STEPS_MAX = 12;/);
  assert.match(world, /const steps = this\.simSteps > 1 \? Math\.min\(SIM_STEPS_MAX, Math\.floor\(this\.simSteps\)\) : 1;\n\s*for \(let k = 0; k < steps && !blind; k\+\+\) this\._step\(dt\);\n\s*this\._render\(\);/);
  assert.doesNotMatch(world, /this\.simSteps = /, 'the game itself never turns it on');
});

test('V_63: a retry after a failed open never wires the touch controls, phone or overlays twice', () => {
  assert.match(main, /touchCtrl \|\|= tmod\.createTouchController\(/);
  assert.match(main, /if \(!wired3d\.phone\) \{ wire3dPhone\(\); wired3d\.phone = true; \}/);
  assert.match(main, /if \(!wired3d\.overlays\) \{ wire3dInteractiveOverlays\(\); wired3d\.overlays = true; \}/);
  assert.equal((main.match(/wire3dPhone\(\);/g) || []).length, 1, 'wired from one place only');
});
