// V_91: the street kitchen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DROP, PARTS, PLACES, POUR, SHIFT, TOOLS, cleanKitchen, cleanKitchenMsg, menuOf, orderFor, packKitchen, packShift, planDrops,
  pourHits, pourMark, rateOrder, settleDrop, settleShift, shiftStars, startShift, stepOrder, stepShift, stepsOf,
} from '../js/world3d-kitchen-logic.js?v=118';
import { BUILDINGS, SHOPS } from '../js/world3d-logic.js?v=118';
import { BOWL_MOOD, RIDER_MOODS, createFare, fareStars, stepFare, TIP_BY_STARS } from '../js/world3d-ride-logic.js?v=118';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=118';
import { partPicture } from '../js/kitchen-icons.js?v=118';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** A cook with these hands plays one shift. */
function play(place, { tap, look, err, pour }, rand, tools = []) {
  const run = startShift(place, { tools });
  let wait = 0;
  let cur = 0;
  let idle = 0;
  let longest = 0;
  while (stepShift(run, 1 / 30, rand) !== 'end') {
    wait -= 1 / 30;
    const o = orderFor(run, 'me');
    if (!o) { idle += 1 / 30; longest = Math.max(longest, idle); continue; }
    idle = 0;
    if (cur !== o.id) { cur = o.id; wait = look; }
    if (wait > 0) continue;
    const want = o.steps[o.at];
    if (want === POUR) { stepOrder(run, o.id, POUR, 'me', rand() < pour ? SHIFT.middle : 0); continue; }
    const wrong = rand() < err ? PLACES.find((p) => p.id === place).tray.find((p) => p !== want) : null;
    stepOrder(run, o.id, wrong || want, 'me');
    wait = o.steps[o.at] === POUR ? 0.9 : tap;
  }
  return { run, longest };
}

test('v91: every dish can be made in its own kitchen, in a building that has a shop', () => {
  assert.equal(PLACES.length, 3);
  for (const p of PLACES) {
    assert.ok(BUILDINGS.some((b) => b.id === p.building) && (SHOPS.some((s) => s.id === p.building) || p.building === 'sunny-bakery'), p.building);
    assert.ok(p.tray.length <= 8, 'a tray fits two rows of four');
    assert.equal(menuOf(p.id).length, 3);
    for (const d of p.dishes) {
      for (const part of [...d.steps, ...d.plus]) assert.ok(p.tray.includes(part) && PARTS.has(part), `${d.id}: ${part}`);
      for (const part of d.no) assert.ok(d.steps.includes(part), `${d.id} no ${part}`);
      for (const part of d.plus) assert.ok(!d.steps.includes(part), `${d.id} plus ${part}`);
      assert.equal(new Set(d.steps).size, d.steps.length);
      assert.ok(!d.no.includes(d.steps[0]), 'the first step is always there: the tray tool does it');
    }
  }
  for (const [id, p] of PARTS) { assert.ok(p.name, id); if (p.svg) assert.match(partPicture(p.svg), /<path|<circle/, id); }
});

test('v91: 200 guests in each kitchen ask only for what the tray holds', () => {
  for (const p of PLACES) for (const fish of [false, true]) {
    const rand = seeded(7);
    let seen = 0;
    let last = null;
    while (seen < 200) {
      const run = startShift(p.id, { fish });
      while (stepShift(run, 0.25, rand) !== 'end') for (const o of [...run.orders]) {
        seen += 1;
        assert.ok(o.steps.at(-1) === POUR && o.steps.slice(0, -1).every((s) => p.tray.includes(s)), o.dish);
        assert.ok(fish || o.dish !== 'bun-ca', 'no fish caught, no fish on the menu');
        assert.notEqual(o.dish === last && o.id > 1, true, 'never the same dish twice in a row');
        last = o.dish;
        while (run.orders.includes(o)) stepOrder(run, o.id, o.steps[o.at], 'me', SHIFT.middle);
      }
      last = null;
    }
  }
});

test('v91: the stars follow the cook, and nobody waits for a guest', () => {
  for (const p of PLACES) {
    const mean = (hands) => { let sum = 0; for (let i = 1; i <= 20; i++) { const r = play(p.id, hands, seeded(i * 77)); sum += shiftStars(r.run.points); assert.ok(r.longest < 1.5, `${r.longest} s with nobody there`); } return sum / 20; };
    assert.equal(mean({ tap: 0.3, look: 0.4, err: 0, pour: 1 }), 3, 'a perfect cook');
    assert.ok(mean({ tap: 0.85, look: 1.1, err: 0.06, pour: 0.5 }) >= 2.4, 'most players get there');
    const beginner = mean({ tap: 2.4, look: 3, err: 0.2, pour: 0.2 });
    assert.ok(beginner > 0.3 && beginner < 2, `a slow first try ${beginner}`);
  }
});

test('v91: a wrong tap costs time, never the shift, and a late dish still pays', () => {
  const run = startShift('pho');
  while (!run.orders.length) stepShift(run, 0.1, () => 0);
  const o = run.orders[0];
  const t = run.t;
  const bad = stepOrder(run, o.id, 'chili');
  assert.ok(bad.wrong && Math.abs(t - run.t - SHIFT.wrongS) < 1e-9 && run.orders.length === 1);
  assert.equal(stepOrder(run, o.id, POUR).wrong, undefined, 'the pour button is not a mistake, it is not there');
  o.left = 0;
  while (run.orders.length) stepOrder(run, o.id, o.steps[o.at], 'me', 0);
  assert.ok(run.points >= SHIFT.points.least && run.served === 1 && run.clean === 0);
  assert.ok(rateOrder({ left: 30, patience: 30, wrong: 0 }, true) > rateOrder({ left: 0, patience: 30, wrong: 0 }, true));
  const knife = startShift('pho', { tools: ['knife', 'tray', 'nope'] });
  assert.deepEqual(knife.tools, ['knife', 'tray']);
  while (!knife.orders.length) stepShift(knife, 0.1, () => 0);
  assert.equal(knife.orders[0].at, 1, 'the tray tool did the first step');
  const k = knife.t;
  stepOrder(knife, 1, 'chili');
  assert.ok(Math.abs(k - knife.t - SHIFT.wrongKnifeS) < 1e-9);
});

test('v91: wishes, the pour and the pay', () => {
  const tai = menuOf('pho')[0];
  assert.deepEqual(stepsOf(tai), ['noodle', 'beef', 'onion', POUR]);
  assert.deepEqual(stepsOf(tai, { no: 'onion' }), ['noodle', 'beef', POUR]);
  assert.deepEqual(stepsOf(tai, { plus: 'chili' }), ['noodle', 'beef', 'onion', 'chili', POUR]);
  assert.deepEqual(stepsOf(tai, { no: 'noodle' }), stepsOf(tai), 'a wish the dish does not know changes nothing');
  assert.ok(pourMark(0) === 0 && Math.abs(pourMark(SHIFT.sweepS) - 1) < 1e-9 && pourMark(SHIFT.sweepS * 2) < 1e-9);
  assert.ok(pourHits(SHIFT.middle, []) && !pourHits(0.4, []) && !pourHits(0.9, []) && pourHits(0.45, ['ladle']));
  assert.ok(SHIFT.middle + SHIFT.zoneLadle / 2 < 1);
  const top = SHIFT.stars[2];
  assert.equal(settleShift(top, 0).cash - settleShift(top, 3).cash, 3 * SHIFT.starCash, 'stars pay once');
  assert.deepEqual(settleShift(NaN), { stars: 0, gained: 0, cash: 0 });
  assert.ok(settleShift(9e9, 3).cash <= 2000, 'a made-up score from a friend is capped');
});

test('v91: the save is cleaned on the way in', () => {
  const k = cleanKitchen({ stars: { pho: 9, cafe: -2, evil: 3 }, tools: { pho: ['knife', 'x', 'knife'], cafe: 'tray' } });
  assert.deepEqual(packKitchen(k), { stars: { pho: 3, banhmi: 0, cafe: 0 }, tools: { pho: ['knife'], banhmi: [], cafe: [] } });
  for (const bad of [null, 5, [], { stars: null, tools: null }]) assert.equal([...cleanKitchen(bad).stars.values()].join(), '0,0,0');
  assert.deepEqual(TOOLS.map((t) => t.id), ['tray', 'ladle', 'knife']);
});

test('v91: a second cook takes one order, the message survives the trip, junk does not', () => {
  const run = startShift('banhmi', { tools: ['ladle'] });
  const rand = seeded(3);
  while (run.orders.length < 2) stepShift(run, 0.25, rand);
  const [a, b] = run.orders;
  stepOrder(run, a.id, a.steps[0], 'me');
  assert.equal(stepOrder(run, a.id, a.steps[1], 'friend').ok, false, 'an order has one cook');
  assert.equal(stepOrder(run, b.id, b.steps[0], 'friend').ok, true);
  const got = cleanKitchenMsg(JSON.parse(JSON.stringify(packShift(run))));
  assert.deepEqual(got.run.orders.map((o) => [o.id, o.dish, o.at, o.by, o.steps]), run.orders.map((o) => [o.id, o.dish, o.at, o.by, o.steps]));
  assert.deepEqual([got.run.place, got.run.points, got.run.tools], ['banhmi', run.points, ['ladle']]);
  const s = packShift(run);
  const row = s.o[0];
  for (const bad of [null, 7, {}, { k: 'x' }, { k: 's' }, { ...s, p: '__proto__' }, { ...s, pt: 1e9 }, { ...s, s: 'x' }, { ...s, o: [row, row, row, row] }, { ...s, o: [[1]] },
    { ...s, o: [[...row.slice(0, 5), 99, ...row.slice(6)]] }, { k: 't', o: 1, p: 'constructor' }, { k: 't', o: 1.5, p: 'ham' }, { k: 'e', p: 'pho', pt: -1 }]) assert.equal(cleanKitchenMsg(bad), null, JSON.stringify(bad));
  assert.deepEqual(cleanKitchenMsg({ k: 't', to: 'h', o: 2, p: POUR, m: 7, x: 1 }), { k: 't', to: 'h', o: 2, p: POUR, m: 1 });
});

test('v91: the kitchen message is checked, limited and passed on by the host', () => {
  const heard = [];
  let now = 100;
  const mp = new WorldMultiplayer({ onKitchen: (id, m) => heard.push([id, m.k]) }, { now: () => now });
  const sent = [];
  mp.isHost = true;
  mp.myId = 'host';
  mp._broadcast = (m, except) => sent.push([m.t, m.id, except]);
  mp._handleMessage('g1', { t: 'kitchen', id: 'liar', m: { k: 't', to: 'g2', o: 1, p: 'ham' } });
  mp._handleMessage('g1', { t: 'kitchen', m: { k: 't', o: 1, p: 'rm -rf' } });
  assert.deepEqual(heard, [['g1', 't']]);
  assert.deepEqual(sent, [['kitchen', 'g1', 'g1']]);
  for (let i = 0; i < 100; i++) mp._handleMessage('g1', { t: 'kitchen', m: { k: 'q' } });
  assert.ok(heard.length < 20, 'a flood is dropped');
  now += 5;
  mp._handleMessage('g1', { t: 'kitchen', m: { k: 'q' } });
  assert.equal(heard.at(-1)[1], 'q');
});

test('v91: three doors to deliver to, near first, and a calm drive keeps the soup in', () => {
  for (const p of PLACES) {
    const from = BUILDINGS.find((b) => b.id === p.building);
    for (let i = 1; i < 30; i++) {
      const route = planDrops(from, BUILDINGS, (b) => ({ x: b.x, z: b.z + b.d }), seeded(i * 31));
      assert.equal(route.length, DROP.stops, `${p.id} ${i}`);
      assert.equal(new Set(route.map((s) => s.building)).size, 3);
      assert.equal(new Set(route.map((s) => s.who)).size, 3);
      for (const s of route) assert.ok(s.m > 20 && s.hotS > DROP.spareS);
    }
    assert.equal(planDrops(from, BUILDINGS, () => null).length, 0);
  }
  assert.ok(!RIDER_MOODS.some((m) => m.id === BOWL_MOOD.id), 'a bowl never hails a taxi');
  const drive = (ride) => { let f = createFare(BOWL_MOOD); for (let i = 0; i < 600; i++) f = stepFare(f, ride(i), 1 / 30); return fareStars(f.score); };
  assert.equal(drive(() => ({ speed: 9 })), 5);
  assert.ok(drive((i) => ({ speed: 9, crashed: i % 200 === 0 })) <= 3);
  const stop = { m: 100, hotS: 30 };
  const good = settleDrop(stop, 5, 20, TIP_BY_STARS);
  assert.deepEqual([good.stars, good.cash, good.cold], [5, 41 + 33, false]);
  assert.deepEqual(settleDrop(stop, 5, 31, TIP_BY_STARS).stars, 4);
  assert.equal(settleDrop(stop, 1, 99, TIP_BY_STARS).cash, 41, 'a spilled, cold bowl still pays the base');
});

test('v91: the panel owns its keys and the 2D game is not in it', () => {
  const src = readFileSync(new URL('../js/world3d-kitchen.js', import.meta.url), 'utf8');
  assert.match(src, /stopImmediatePropagation/);
  assert.doesNotMatch(src, /^import .*from '\.\/(game|main|render)[-.]/m);
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(css, /#screen-3d\.kitchen-on \.w3d-touch \{ visibility: hidden/);
});
