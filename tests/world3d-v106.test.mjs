// V_106: traffic goes around a car that stands in its lane with nobody at the wheel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lineFree, passAim, passSpeed, standsInWay, stepPass } from '../js/world3d-pass-logic.js?v=107';
import { carAhead } from '../js/world3d-city-logic.js?v=107';

/** A small street: `cars` drive with the same steering as _stepTraffic, `rest` stand still. */
function drive(cars, rest, seconds, dt = 1 / 30, each = () => {}) {
  const all = [...cars, ...rest];
  const at = { x: 0, z: 0 };
  for (let t = 0; t < seconds; t += dt) {
    for (const c of cars) {
      const fx = Math.sin(c.yaw); const fz = Math.cos(c.yaw);
      const round = c.pass && c.pass.phase !== 'wait' ? c.pass : null;
      const aim = round ? passAim(round, c, at) : { x: c.goal[0], z: c.goal[1] };
      const want = Math.atan2(aim.x - c.x, aim.z - c.z);
      const other = carAhead(c, all, fx, fz, round?.o);
      if (other || c.pass) c.pass = stepPass(c.pass, c, other, all, dt);
      const brake = Boolean(other) && !(c.pass?.phase === 'out' && c.pass.o === other);
      c.yaw += Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw)) * Math.min(1, dt * 4.2);
      c.speed += ((brake ? 0 : round ? passSpeed(round, c) : 11.2) - c.speed) * Math.min(1, dt * (brake ? 7 : 3.8));
      c.x += Math.sin(c.yaw) * c.speed * dt; c.z += Math.cos(c.yaw) * c.speed * dt;
      each(c, t, all);
    }
  }
}
const ai = (id, x, z, yaw, goal) => ({ id, kind: 'car', ai: true, x, z, yaw, goal, speed: 11, wk: { state: 'ok' } });
const left = (id, x, z, more = {}) => ({ id, kind: 'car', ai: false, x, z, yaw: 0, speed: 0, wk: { state: 'ok' }, ...more });
const HEADINGS = [['north', 4, 0, 0, -1], ['south', -4, 0, 0, 1], ['east', 0, 4, 1, 0], ['west', 0, -4, -1, 0]];

test('V_106: only a standing car without a driver counts', () => {
  assert.equal(standsInWay(left('a', 0, 0)), true);
  assert.equal(standsInWay({ ...left('a', 0, 0), speed: 3 }), false, 'you drive on');
  assert.equal(standsInWay({ ...ai('b', 0, 0, 0, [0, 0]), speed: 0 }), false, 'its driver waits for the light');
  assert.equal(standsInWay({ ...ai('b', 0, 0, 0, [0, 0]), speed: 0, wk: { state: 'wreck' } }), true);
  assert.equal(standsInWay(null), false);
});

for (const [name, sx, sz, hx, hz] of HEADINGS) test(`V_106: a queue going ${name} passes a car left in the lane, without touching it, and comes back`, () => {
  const p = (a) => [sx + hx * a, sz + hz * a];
  const yaw = Math.atan2(hx, hz);
  const cars = [0, 9, 18, 27].map((b, i) => ai(`q${i}`, ...p(-b), yaw, p(200)));
  const stop = left('mine', ...p(40));
  let near = Infinity; let wide = 0;
  drive(cars, [stop], 45, 1 / 30, (c) => {
    near = Math.min(near, Math.hypot(c.x - stop.x, c.z - stop.z));
    wide = Math.max(wide, (c.x - sx) * hz - (c.z - sz) * hx);
  });
  for (const c of cars) assert.ok((c.x - stop.x) * hx + (c.z - stop.z) * hz > 60, `${c.id} got past (${c.x.toFixed(0)}, ${c.z.toFixed(0)})`);
  assert.ok(near > 2.6, `never closer than a car width (${near.toFixed(2)} m)`);
  assert.ok(wide < 4.2, `stays on its own half of the road or the middle (${wide.toFixed(1)} m out)`);
  for (const c of cars) assert.equal(c.pass || null, null, 'back to normal driving');
});

test('V_106: somebody already in the middle of the road: it waits, then goes', () => {
  const me = ai('me', 4, 20, Math.PI, [4, -200]);
  const mine = left('mine', 4, 0);
  const blocker = left('blocker', 0.8, 4);
  drive([me], [mine, blocker], 12);
  assert.ok(me.z > 5, 'still behind it');
  blocker.x = 40;
  drive([me], [mine, blocker], 10);
  assert.ok(me.z < -20, `then it goes around (${me.z.toFixed(0)})`);
});

test('V_106: two cars left one behind the other are passed in one go', () => {
  const me = ai('me', 4, 40, Math.PI, [4, -200]);
  drive([me], [left('a', 4, 10), left('b', 4, 2)], 20);
  assert.ok(me.z < -20, `past both (${me.z.toFixed(0)})`);
});

test('V_106: traffic from both sides gets past two cars left side by side', () => {
  const north = ai('n', 4, 40, Math.PI, [4, -200]);
  const south = ai('s', -4, -40, 0, [-4, 200]);
  let near = Infinity;
  drive([north, south], [left('a', 4, 0), left('b', -4, 0)], 40, 1 / 30, () => { near = Math.min(near, Math.hypot(north.x - south.x, north.z - south.z)); });
  assert.ok(north.z < -20 && south.z > 20, `both are through (${north.z.toFixed(0)}, ${south.z.toFixed(0)})`);
  assert.ok(near > 2, `without driving through each other (${near.toFixed(1)} m)`);
});

test('V_106: a driver bumper to bumper behind it swings out without clipping it', () => {
  for (const gap of [4.2, 4.6, 5, 5.6, 6.4]) {
    const me = { ...ai('me', 4, gap, Math.PI, [4, -200]), speed: 0 };
    const stop = left('mine', 4, 0);
    let near = Infinity;
    drive([me], [stop], 20, 1 / 30, () => { near = Math.min(near, Math.hypot(me.x - stop.x, me.z - stop.z)); });
    assert.ok(me.z < -20, `from ${gap} m it gets past (${me.z.toFixed(1)})`);
    assert.ok(near > 2.4, `from ${gap} m it stays clear (${near.toFixed(2)} m)`);
  }
});

test('V_106: you drive on while they wait: no swing', () => {
  const me = ai('me', 4, 12, Math.PI, [4, -200]);
  const mine = left('mine', 4, 0);
  drive([me], [mine], 2);
  assert.equal(me.pass?.phase, 'wait');
  mine.speed = 9;
  drive([me], [mine], 0.2);
  assert.equal(me.pass || null, null);
  assert.equal(lineFree({ hx: 0, hz: -1, line: 0, o: mine }, me, [me, mine]), true);
});
