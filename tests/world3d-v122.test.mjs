// V_122: polish and balance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { laneAim, LANE_LOOK } from '../js/world3d-city-logic.js?v=122';
import { BADGE, badgeShrink } from '../js/world3d-talk-logic.js?v=122';

test('a bubble in front of the camera never fills the view, one down the street keeps its size', () => {
  const p5 = 1 / Math.tan((60 * Math.PI) / 360);
  for (const aspect of [360 / 740, 844 / 390, 1.6]) {
    const p0 = p5 / aspect;
    for (const d of [0.3, 1, 2, 4, 8, 15, 30, 80]) {
      const k = badgeShrink(3, 1.5, d, p0, p5);
      assert.ok(k > 0 && k <= 1);
      assert.ok((3 * k * p0) / (2 * d) <= BADGE.mostW + 1e-9 && (1.5 * k * p5) / (2 * d) <= BADGE.mostH + 1e-9, `${aspect.toFixed(2)} at ${d} m`);
    }
    assert.equal(badgeShrink(3, 1.5, 30, p0, p5), 1, 'far away nothing changes');
  }
  assert.equal(badgeShrink(3, 1.5, -2, p5, p5), 1, 'behind the camera');
});

test('a driver comes onto its own lane line soon after a corner, and stays on it', () => {
  // out of the corner 4 m beside its line, on the long east road
  const a = [108, -108]; const b = [108, 108]; const out = { x: 0, z: 0 };
  let x = 104; let z = -104; let yaw = 0;
  let onLine = null;
  for (let t = 0; t < 20; t += 1 / 30) {
    laneAim(out, x, z, a, b);
    yaw += Math.atan2(Math.sin(Math.atan2(out.x - x, out.z - z) - yaw), Math.cos(Math.atan2(out.x - x, out.z - z) - yaw)) * 4.2 / 30;
    x += Math.sin(yaw) * 11.2 / 30; z += Math.cos(yaw) * 11.2 / 30;
    if (onLine === null && Math.abs(x - 108) < 0.4) onLine = z + 104;
    if (z > 90) break;
    if (onLine !== null) assert.ok(Math.abs(x - 108) < 0.5, `stays on it (${x.toFixed(2)} at ${z.toFixed(0)})`);
  }
  assert.ok(onLine !== null && onLine < 60, `on its line after ${onLine?.toFixed(0)} m`);
  laneAim(out, 108, 105, a, b);
  assert.deepEqual([out.x, out.z], b, 'never aims past the corner');
  laneAim(out, 100, -130, a, b);
  assert.deepEqual([out.x, out.z], [108, -108 + LANE_LOOK], 'nor back behind the last one');
});

test('what needs skill pays: a good shift, a won party game and a hard board game are worth the time', () => {
  const text = execFileSync(process.execPath, ['tools/income.mjs'], { encoding: 'utf8' });
  const of = (name) => Number(text.match(new RegExp(`${name}\\s+(\\d+)`))[1]);
  const taxi = of('taxi, first fare, 4 stars');
  assert.ok(of('kitchen, three stars and more') >= taxi * 0.8);
  assert.ok(of('rescue call, two stars') >= taxi * 0.5);
  assert.ok(of('party game, first place') >= taxi * 0.4);
  assert.ok(of('party game, first place') > of('party game, last place') * 2);
  assert.ok(of('board game won, Cụ Phước') > of('board game won, Bé Tí') * 3, 'a hard game pays more than a quick easy one');
});

test('nothing blurs the 3D picture behind it: the browser would read the whole screen back every frame', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(/backdrop-filter\s*:/.test(css), false);
});
