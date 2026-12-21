// V_72: the city book (stats, goals, rewards, saves).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as B from '../js/world3d-progress-logic.js?v=72';
import { REGION_BEACONS } from '../js/world3d-regions-logic.js?v=72';
import { FISH_SPECIES, CRITTER_SPECIES, FAST_TRAVEL_SPOTS } from '../js/world3d-activities-logic.js?v=72';
import { LUCKY_CAT_RULES } from '../js/world3d-luckycat-logic.js?v=72';
import { DISTRICTS, BUILDINGS, VEHICLE_SPECS, WORLD } from '../js/world3d-logic.js?v=72';
import { WEATHER_MODES } from '../js/world3d-weather-logic.js?v=72';
import { ROOM_RULES } from '../js/world3d-mp-logic.js?v=72';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('goals: well formed, unique, steps climb and pay, about 40 of them', () => {
  const ids = new Set();
  const titles = new Set();
  const groups = new Set(B.GOAL_GROUPS.map((g) => g.id));
  for (const g of B.GOALS) {
    assert.ok(!ids.has(g.id), g.id); ids.add(g.id);
    assert.ok(B.STATS.has(g.stat), `${g.id}: stat ${g.stat}`);
    assert.ok(groups.has(g.group), `${g.id}: group`);
    assert.equal(g.steps.length, g.cash.length, `${g.id}: one reward per step`);
    g.steps.forEach((s, i) => { assert.ok(s > (g.steps[i - 1] ?? 0), `${g.id} steps climb`); assert.ok(g.cash[i] > 0); });
    if (g.title) { assert.ok(!titles.has(g.title), g.title); titles.add(g.title); }
    if (g.secret) assert.ok(g.hint, `${g.id}: a secret needs a hint`);
    assert.equal(B.STATS.get(g.stat).kind === 'set' && g.steps.at(-1) > B.SET_CAP, false, `${g.id}: over the set cap`);
  }
  assert.ok(B.GOALS.length >= 40, `${B.GOALS.length} goals`);
  assert.ok(titles.size >= 10);
});

test('goals: every last step can be reached with what the city has', () => {
  const last = (id) => B.goalById(id).steps.at(-1);
  assert.equal(last('districts'), DISTRICTS.length);
  assert.equal(last('beacons'), REGION_BEACONS.length);
  assert.equal(last('landmarks'), FAST_TRAVEL_SPOTS.length);
  assert.equal(last('cats'), LUCKY_CAT_RULES.total);
  assert.equal(last('fish-kinds'), FISH_SPECIES.length);
  assert.equal(last('critters'), CRITTER_SPECIES.length);
  assert.ok(last('garage') <= VEHICLE_SPECS.filter((c) => c.kind !== 'train').length);
  assert.ok(last('rooms') <= BUILDINGS.filter((b) => b.doorEnterable).length);
  assert.equal(last('weather'), WEATHER_MODES.filter((m) => m !== 'auto').length);
  assert.ok(last('big-fish') <= Math.max(...FISH_SPECIES.map((f) => f.maxCm)));
  assert.ok(last('friends') <= ROOM_RULES.maxPlayers - 1);
});

test('noteStat: sums, best values and sets; a step is won once', () => {
  let p = B.createProgress();
  let out = B.noteStat(p, 'stunts');
  assert.deepEqual(out.won.map((w) => [w.goal.id, w.step, w.cash]), [['stunt', 0, 50]]);
  p = out.p;
  out = B.noteStat(p, 'stunts', 60); // jumps over two steps at once
  assert.deepEqual(out.won.map((w) => w.step), [1, 2]);
  assert.equal(out.won.at(-1).last, true);
  assert.deepEqual(B.noteStat(out.p, 'stunts', 100).won, []);
  // best value
  p = B.noteStat(p, 'jumpBest', 20).p;
  assert.equal(B.noteStat(p, 'jumpBest', 12).p, p, 'a shorter jump changes nothing');
  // sets
  p = B.noteStat(p, 'districts', 'san-dua').p;
  assert.equal(B.noteStat(p, 'districts', 'san-dua').p, p);
  assert.equal(B.statValue(p, 'districts'), 1);
  // junk
  for (const [s, v] of [['nope', 1], ['constructor', 1], ['drive', NaN], ['drive', -5], ['drive', Infinity], ['districts', 'a b<c>'], ['districts', {}]]) {
    assert.equal(B.noteStat(p, s, v).p, p, `${s} ${String(v)}`);
  }
});

test('cleanProgress: a save comes back the same, junk is dropped', () => {
  let p = B.createProgress();
  p = B.noteStat(p, 'props', 300).p;
  p = B.noteStat(p, 'cars', 'taxi-1').p;
  p = B.wearTitle(p, 'Ác Mộng Ghế Đá');
  assert.deepEqual(B.cleanProgress(JSON.parse(JSON.stringify(p))), p);
  for (const bad of [null, 1, 'x', [], { nums: null, sets: 3, steps: 'a' }, { nums: { drive: '900', walk: -1, fly: null }, sets: { cars: [1, {}, '<b>'] }, steps: { road: 1.5, stunt: '2' }, title: 'Vua' }]) {
    assert.deepEqual(B.cleanProgress(bad), B.createProgress());
  }
  assert.equal(B.cleanProgress({ steps: { road: 99 } }).steps.road, B.goalById('road').steps.length);
  assert.equal(B.cleanProgress({ sets: { rooms: Array.from({ length: 500 }, (_, i) => `r${i}`) } }).sets.rooms.length, B.SET_CAP);
  assert.equal(B.cleanProgress({ title: 'Đại Gia Bút Sáp' }).title, null, 'an unearned title is not worn');
});

test('views: secrets stay hidden, closest goals are close and started', () => {
  let p = B.createProgress();
  const nap = B.goalView(p, B.goalById('nap'));
  assert.equal(nap.name, '???');
  assert.ok(!nap.note.includes('/'));
  p = B.noteStat(p, 'sleeps').p;
  assert.equal(B.goalView(p, B.goalById('nap')).name, 'Ngủ nhờ');
  assert.equal(B.closestGoals(B.createProgress()).length, 0);
  p = B.noteStat(p, 'drive', 900).p;
  p = B.noteStat(p, 'walk', 100).p;
  assert.equal(B.closestGoals(p)[0].id, 'road');
  assert.equal(B.goalView(p, B.goalById('road')).note, '900 m / 1 km');
  assert.ok(B.closestGoals(p, 2).length <= 2);
  const all = B.bookScore(p);
  assert.ok(all.done >= 1 && all.total > 100);
});

test('titles: only earned ones can be worn, wearing twice takes it off', () => {
  let p = B.createProgress();
  assert.equal(B.wearTitle(p, 'Vua Phá Lưới'), p);
  p = B.noteStat(p, 'goals', 50).p;
  p = B.wearTitle(p, 'Vua Phá Lưới');
  assert.equal(p.title, 'Vua Phá Lưới');
  assert.equal(B.wearTitle(p, 'Vua Phá Lưới').title, null);
});

test('travelStat: how the player moves picks the distance stat', () => {
  assert.equal(B.travelStat({}), 'walk');
  assert.equal(B.travelStat({ carKind: 'heli' }), 'fly');
  assert.equal(B.travelStat({ carKind: 'boat' }), 'sail');
  assert.equal(B.travelStat({ carKind: 'bike' }), 'drive');
  assert.equal(B.travelStat({ parachute: true }), 'glide');
  assert.equal(B.travelStat({ swimming: true }), 'swim');
  assert.equal(B.travelStat({ carKind: 'car', passenger: true }), null);
  assert.equal(B.travelStat({ indoor: true }), null);
  assert.equal(B.travelStat({ riding: true }), null);
});

test('wiring: every goal stat is reported somewhere', () => {
  const src = ['js/world3d.js', 'js/world3d-progress.js', 'js/world3d-wreck.js'].map(read).join('\n') + B.travelStat.toString();
  for (const stat of new Set(B.GOALS.map((g) => g.stat))) assert.ok(src.includes(`'${stat}'`), `nothing reports ${stat}`);
  void WORLD;
});
