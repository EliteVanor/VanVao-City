// V_74: the fight with a fish, rods, the fish buyer's order, more night fish.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FISH_SPECIES, FISHING_SPOTS, reelFishing, stepFishing, castFishingLine, createFishingState } from '../js/world3d-activities-logic.js?v=122';
import {
  FIGHT, FISHMONGER, RODS, buyRod, cleanAngler, createFight, dailyOrder, deliver, fishHint, pullFight, rodOf, stepFight,
} from '../js/world3d-fishing-logic.js?v=122';

const byRarity = (r) => FISH_SPECIES.find((f) => f.rarity === r);
function seeded(n) {
  let a = n;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
}
/** Play a fight; `pullNow(fight, sinceLastPull, seenSurgeFor)` decides. Returns how it ended. */
function play(fish, rod, pullNow, rand) {
  let f = createFight(fish, 50, rand);
  let since = 0;
  let seen = 0;
  while (!f.end && f.t < 90) {
    f = stepFight(f, 1 / 30, rand);
    since += 1 / 30;
    seen = f.surging ? seen + 1 / 30 : 0;
    if (!f.end && pullNow(f, since, seen)) { since = 0; f = pullFight(f, rod); }
  }
  return f;
}
const careful = (f, since, seen) => since >= 0.28 && seen < 0.25 && f.tension < 0.62;
const masher = (f, since) => since >= 0.14;
const wins = (fish, rod, how) => { let n = 0; for (let i = 0; i < 60; i++) if (play(fish, rod, how, seeded(i + 1)).end === 'landed') n += 1; return n / 60; };

test('fight: a common fish comes up at once, the others fight', () => {
  assert.equal(createFight(byRarity('common'), 30), null);
  for (const r of ['uncommon', 'rare', 'legendary']) assert.ok(createFight(byRarity(r), 30).strength > 0, r);
});

test('fight: watching the fish wins with any rod, hammering the button never does', () => {
  for (const r of ['uncommon', 'rare', 'legendary']) {
    assert.ok(wins(byRarity(r), RODS[0], careful) >= 0.9, `careful, ${r}`);
    for (const rod of RODS) assert.equal(wins(byRarity(r), rod, masher), 0, `masher, ${r}, ${rod.id}`);
  }
});

test('fight: a better rod forgives, and doing nothing loses the fish', () => {
  const steady = (f, since) => since >= 0.4;
  const rate = RODS.map((rod) => wins(byRarity('rare'), rod, steady));
  assert.ok(rate[0] < rate[1] && rate[1] <= rate[2], String(rate));
  const lost = play(byRarity('uncommon'), RODS[2], () => false, seeded(3));
  assert.equal(lost.end, 'escaped');
  assert.ok(lost.t > FIGHT.hook);
});

test('fight: it is over once, and a bad dt changes nothing', () => {
  const f = createFight(byRarity('rare'), 40, () => 0.5);
  assert.deepEqual(stepFight(f, NaN), { ...f, end: null });
  assert.equal(stepFight(f, -5).t, 0);
  const done = { ...f, end: 'landed' };
  assert.equal(pullFight(done), done);
  assert.equal(stepFight(done, 1), done);
});

test('rods: luck brings more rare fish, and a longer bite', () => {
  const spot = FISHING_SPOTS[0];
  const rare = (luck) => {
    const rand = seeded(9);
    let n = 0;
    for (let i = 0; i < 3000; i++) {
      const res = reelFishing({ ...createFishingState(), phase: 'bite', biteTimer: 1, spot }, 'night', rand, { luck });
      if (res.fish.rarity === 'rare' || res.fish.rarity === 'legendary') n += 1;
    }
    return n / 3000;
  };
  const rates = RODS.map((r) => rare(r.luck));
  assert.ok(rates[0] < rates[1] && rates[1] < rates[2] && rates[2] < 0.7, String(rates));
  const bite = (biteS) => stepFishing({ ...castFishingLine(createFishingState(), spot), waitTimer: 0 }, 0.01, Math.random, { biteS }).biteTimer;
  assert.ok(bite(RODS[2].biteS) > bite(0));
});

test('order: three different fish a day, the same for everyone, new ones the next day', () => {
  const seen = new Set();
  for (let d = 1; d <= 28; d++) {
    const day = `2026-12-${String(d).padStart(2, '0')}`;
    const o = dailyOrder(day);
    assert.equal(new Set(o).size, 3);
    assert.deepEqual(o, dailyOrder(day));
    assert.ok(o.every((id) => FISH_SPECIES.some((f) => f.id === id && f.rarity !== 'legendary')));
    seen.add(o.join());
  }
  assert.ok(seen.size > 15, `${seen.size} different orders in 28 days`);
});

test('order: each fish pays once, the third brings the bonus, a new day starts over', () => {
  const day = '2026-12-21';
  const order = dailyOrder(day);
  let st = cleanAngler(null, day);
  assert.equal(deliver(st, 'ca-map-meowami', 320).bonus, 0);
  const paid = [];
  for (const id of order) { const r = deliver(st, id, 50); st = r.state; paid.push(r.bonus); }
  assert.deepEqual(paid, [100, 100, 100 + FISHMONGER.all]);
  assert.equal(deliver(st, order[0], 50).bonus, 0);
  assert.deepEqual(cleanAngler(st, day).done, order);
  assert.deepEqual(cleanAngler(st, '2026-12-22').done, []);
});

test('rods: buy once, switch for free, and a hand-made save gets nothing', () => {
  let st = cleanAngler(null, '2026-12-21');
  assert.equal(buyRod(st, 'carbon', 899).ok, false);
  assert.equal(buyRod(st, 'constructor', 1e9).ok, false);
  assert.equal(buyRod(st, 'carbon', NaN).ok, false);
  const bought = buyRod(st, 'carbon', 900);
  assert.equal(bought.cost, 900);
  st = bought.state;
  assert.equal(buyRod(st, 'tre', 0).state.rod, 'tre');
  assert.equal(buyRod(st, 'carbon', 0).cost, 0);
  for (const bad of [5, 'x', [], { rods: 'rong', rod: 'rong', done: 'x', day: '2026-12-21' }, { rods: ['__proto__'], rod: '__proto__' }]) {
    const c = cleanAngler(bad, '2026-12-21');
    assert.deepEqual([c.rods, c.rod, c.done], [['tre'], 'tre', []]);
  }
  assert.equal(rodOf('constructor').id, 'tre');
});

test('fish: every water has something of its own at night, and a hint says where and when', () => {
  for (const zone of ['ocean', 'park', 'swamp']) {
    assert.ok(FISH_SPECIES.some((f) => f.zones.includes(zone) && f.times.length === 1 && f.times[0] === 'night'), zone);
    assert.ok(FISH_SPECIES.some((f) => f.zones.includes(zone) && f.rarity === 'legendary'), zone);
  }
  assert.equal(fishHint({ zones: ['park'], times: ['night'] }), 'hồ · đêm');
  assert.equal(fishHint({ zones: ['ocean', 'park'], times: ['day', 'sunset', 'night'] }), 'biển, hồ · lúc nào cũng có');
});
