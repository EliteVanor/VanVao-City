// V_115: the first guest of the year: who asks, how long it counts, once a year.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/world3d-tet-logic.js?v=125';
import { NEIGHBOUR, NEIGHBOURS } from '../js/world3d-neighbours-logic.js?v=125';
import { MIDNIGHT } from '../js/world3d-festival-logic.js?v=125';

test('V_115: every year has a host who lives here and has wishes, and twelve years have twelve hosts', () => {
  const hosts = Array.from({ length: 12 }, (_, i) => T.firstHost(2027 + i));
  assert.equal(new Set(hosts).size, NEIGHBOURS.length);
  for (const id of hosts) assert.ok(NEIGHBOURS.some((r) => r.id === id) && T.wishesFor(id).length === 3, id);
});

test('V_115: it counts from midnight to the evening, over the end of the clock, and not on any other day', () => {
  const [at, evening] = [MIDNIGHT.at, NEIGHBOUR.parts[2]];
  let fresh = false;
  let secs = 0;
  const dt = 1 / 30;
  let before = 0.7;
  for (let t = 0; t < 2 * NEIGHBOUR.dayS; t += dt) {
    const phase = (0.7 + t / NEIGHBOUR.dayS) % 1;
    const struck = t < NEIGHBOUR.dayS && before < at && phase >= at; // the first midnight only
    before = phase;
    fresh = T.firstDay(fresh, struck, phase, at, evening);
    if (fresh) secs += dt;
  }
  assert.ok(Math.abs(secs - (1 - at + evening) * NEIGHBOUR.dayS) < 0.2, `${secs} s`);
  assert.ok(secs > 60, 'time to drive there');
});

test('V_115: the save keeps it for this year only', () => {
  const s = T.cleanTet({ year: 2027, first: true }, 2027);
  assert.deepEqual([s.first, T.customsDone(s)], [true, ['xong']]);
  assert.equal(T.cleanTet(T.packTet(s), 2028).first, false);
  assert.equal(T.cleanTet({ year: 2027, first: 1 }, 2027).first, false);
});

test('V_115: no loop waits for a police star, because calm mode and party games give none', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /while \([^\n]*\) this\._triggerWanted\(\)/);
});
