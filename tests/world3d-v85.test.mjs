// V_85: three goals a week.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as W from '../js/world3d-week-logic.js?v=121';
import { STATS, GOALS, goalView } from '../js/world3d-progress-logic.js?v=121';

const all = W.POOL.flatMap((r) => r.goals);
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h);

test('a week runs from Monday to Sunday, and the year end changes nothing', () => {
  const mon = W.weekNumber(at(2026, 12, 21, 0));
  assert.equal(W.weekNumber(at(2026, 12, 27, 23)), mon, 'Sunday night');
  assert.equal(W.weekNumber(at(2026, 12, 28, 0)), mon + 1, 'Monday');
  assert.equal(W.weekNumber(at(2027, 1, 3)), mon + 1, 'over New Year');
  assert.deepEqual([W.daysLeft(at(2026, 12, 21)), W.daysLeft(at(2026, 12, 27))], [7, 1]);
});

test('three goals, one of each row, no row repeats before its list is through', () => {
  const first = W.weekNumber(at(2026, 12, 21));
  W.POOL.forEach((row, i) => {
    const seen = [];
    for (let w = first; w < first + row.goals.length; w++) seen.push(W.goalsOf(w)[i].stat);
    assert.equal(new Set(seen).size, row.goals.length, `${row.id}: ${seen}`);
  });
  assert.deepEqual(W.goalsOf(first), W.goalsOf(first), 'the same for everyone');
  for (let w = first; w < first + 300; w++) assert.equal(new Set(W.goalsOf(w).map((g) => g.stat)).size, 3);
});

test('every weekly goal counts something the game really reports, and the book can draw it', () => {
  const code = readdirSync('js').filter((f) => f.endsWith('.js')).map((f) => readFileSync(`js/${f}`, 'utf8')).join('\n');
  const travel = new Set(['walk', 'glide', 'swim']); // reported by travelStat
  for (const g of all) {
    assert.ok(STATS.has(g.stat) && STATS.get(g.stat).kind !== 'set', g.stat);
    assert.ok(travel.has(g.stat) || code.includes(`note('${g.stat}'`) || new RegExp(`const BOOK = .*'${g.stat}'`).test(code), `${g.stat} is never reported`);
    const steps = GOALS.filter((x) => x.stat === g.stat).flatMap((x) => x.steps);
    if (steps.length) assert.ok(g.target <= Math.max(...steps), `${g.stat}: harder than the whole book`);
  }
  const [g] = W.goalsOf(W.weekNumber());
  assert.equal(goalView({ ...W.cleanWeek(null, W.weekNumber()), sets: {} }, g).ratio, 0);
});

test('each goal pays once, the third one ends the week, and sums and bests count their own way', () => {
  let week = 0;
  while (W.goalsOf(week)[0].stat !== 'trapBest') week++;
  let st = W.cleanWeek(null, week);
  const say = (stat, v) => { const out = W.noteWeek(st, stat, v); st = out.st; return out; };
  assert.equal(say('trapBest', 100).won.length, 0);
  assert.equal(say('trapBest', 100).won.length, 0, 'a best does not add up');
  assert.equal(say('trapBest', 150).won.length, 1);
  assert.equal(say('trapBest', 160).won.length, 0, 'paid once');
  const [, b, c] = W.goalsOf(week);
  for (let i = 1; i < b.steps[0]; i++) assert.equal(say(b.stat, 1).won.length, 0);
  assert.equal(say(b.stat, 1).all, false);
  assert.equal(say(c.stat, c.steps[0]).all, true);
  assert.equal(say(c.stat, c.steps[0]).all, false);
  for (const bad of [NaN, -5, Infinity, 'x']) assert.equal(W.noteWeek(st, c.stat, bad).st, st);
  assert.equal(W.noteWeek(st, 'nope', 5).st, st);
});

test('last week, junk and a paid flag from a hand-made save start clean', () => {
  const week = W.weekNumber();
  const [g] = W.goalsOf(week);
  const save = { week, nums: { [g.stat]: 3 }, steps: { [g.id]: 1 } };
  assert.deepEqual(W.cleanWeek(save, week), save);
  assert.deepEqual(W.cleanWeek(save, week + 1), { week: week + 1, nums: {}, steps: {} });
  for (const junk of [null, 4, 'a', { week, nums: { [g.stat]: '9' }, steps: { [g.id]: 7 } }, { week, nums: 3, steps: null }]) {
    assert.deepEqual(W.cleanWeek(junk, week), { week, nums: {}, steps: {} });
  }
});
