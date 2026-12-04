import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, applyHit, respawn, impactDamage, crossedMilestones,
  comboMultiplier, normalizeRewards, RULES,
} from '../js/game-logic.js';

const noCrit = () => 0.99;
const alwaysCrit = () => 0;

test('a hit lowers HP and raises score', () => {
  const { state, result } = applyHit(createState(), { base: 10, now: 0, rand: noCrit });
  assert.equal(result.damage, 10);
  assert.equal(state.hp, 90);
  assert.equal(state.score, 10);
  assert.equal(result.ko, false);
});

test('head hits do 1.5x, crits do 2x', () => {
  const head = applyHit(createState(), { base: 10, part: 'head', now: 0, rand: noCrit });
  assert.equal(head.result.damage, 15);
  const crit = applyHit(createState(), { base: 10, part: 'head', now: 0, rand: alwaysCrit });
  assert.equal(crit.result.damage, 30);
  assert.equal(crit.result.crit, true);
});

test('combo grows inside the window and resets outside it', () => {
  let s = createState({ maxHp: 1000 });
  ({ state: s } = applyHit(s, { base: 10, now: 0, rand: noCrit }));
  ({ state: s } = applyHit(s, { base: 10, now: 500, rand: noCrit }));
  assert.equal(s.combo, 2);
  assert.equal(s.score, 10 + 11); // second hit gets +10%
  ({ state: s } = applyHit(s, { base: 10, now: 500 + RULES.comboWindowMs + 1, rand: noCrit }));
  assert.equal(s.combo, 1);
});

test('combo multiplier is capped', () => {
  assert.equal(comboMultiplier(1), 1);
  assert.equal(comboMultiplier(100), 1 + RULES.comboMaxBonus);
});

test('HP never goes below 0, K.O. blocks more damage, respawn refills HP but keeps score', () => {
  let s = createState({ maxHp: 15 });
  let r;
  ({ state: s, result: r } = applyHit(s, { base: 100, now: 0, rand: noCrit }));
  assert.equal(s.hp, 0);
  assert.equal(r.ko, true);
  assert.equal(s.phase, 'ko');
  assert.equal(s.kos, 1);
  const score = s.score;
  ({ state: s, result: r } = applyHit(s, { base: 10, now: 10, rand: noCrit }));
  assert.equal(r.damage, 0);
  assert.equal(s.score, score);
  s = respawn(s);
  assert.equal(s.hp, 15);
  assert.equal(s.phase, 'alive');
  assert.equal(s.score, score);
});

test('impact damage needs real speed and is capped', () => {
  assert.equal(impactDamage(2), 0);
  assert.equal(impactDamage(RULES.impactMinSpeed), 0);
  assert.ok(impactDamage(12) > 0);
  assert.equal(impactDamage(1000), RULES.impactMaxDamage);
  assert.equal(impactDamage(NaN), 0);
});

test('one-time milestone fires exactly when crossed', () => {
  const rewards = [{ id: 'a', score: 100 }];
  assert.deepEqual(crossedMilestones(0, 99, rewards), []);
  assert.equal(crossedMilestones(90, 100, rewards).length, 1);
  assert.equal(crossedMilestones(100, 150, rewards).length, 0);
});

test('repeating milestone fires every N points, capped per hit', () => {
  const rewards = [{ id: 'b', score: 100, repeatEvery: 50 }];
  assert.deepEqual(crossedMilestones(0, 99, rewards), []);
  assert.deepEqual(crossedMilestones(90, 160, rewards).map((m) => m.at), [100, 150]);
  assert.deepEqual(crossedMilestones(150, 199, rewards), []);
  assert.deepEqual(crossedMilestones(150, 200, rewards).map((m) => m.at), [200]);
  assert.equal(crossedMilestones(0, 100000, rewards).length, RULES.maxRepeatsPerHit);
});

test('milestones from several rewards come out sorted', () => {
  const rewards = [{ id: 'x', score: 300 }, { id: 'y', score: 100 }];
  assert.deepEqual(crossedMilestones(0, 400, rewards).map((m) => m.reward.id), ['y', 'x']);
});

test('restarting the score lets milestones fire again', () => {
  const rewards = [{ id: 'a', score: 100 }];
  assert.equal(crossedMilestones(0, 120, rewards).length, 1);
  assert.equal(crossedMilestones(0, 120, rewards).length, 1); // after a reset, prev is 0 again
});

test('normalizeRewards cleans junk input', () => {
  const out = normalizeRewards([
    { id: 'ok', score: '200', title: 'Boba', style: 'boomer' },
    { id: 'bad', score: 0 },
    { id: 'neg', score: -5 },
    { score: 50.7, repeatEvery: -3, style: 'nope' },
    null,
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].score, 50);
  assert.equal(out[0].repeatEvery, 0);
  assert.equal(out[0].style, 'meme');
  assert.equal(out[0].title, 'Reward!');
  assert.equal(out[1].style, 'boomer');
  assert.deepEqual(normalizeRewards('nope'), []);
});
