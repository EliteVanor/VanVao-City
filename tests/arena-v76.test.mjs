// V_76: how the 2D arena feels: slaps, wind-ups, hits in the air, hit stop and records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARGE, RULES, SLAP, TOOLS, applyHit, chargeLevel, chargeMultiplier, cleanBest, createState, hitStopS, isTap, updateBest,
} from '../js/game-logic.js?v=114';

const noCrit = () => 0.99;

test('hand: a quick still press is a slap, a long or moving one is a grab', () => {
  assert.ok(isTap(90, 3));
  assert.ok(!isTap(400, 3));
  assert.ok(!isTap(90, 60));
  assert.ok(SLAP.damage > 0 && SLAP.damage < TOOLS.punch.damage, 'the free slap is the weakest hit');
  assert.equal(TOOLS.slap, undefined, 'the toolbar keeps five tools');
});

test('wind-up: nothing for a click, full before the combo window closes, never past full', () => {
  assert.equal(chargeLevel(0), 0);
  assert.equal(chargeLevel(CHARGE.startMs), 0);
  assert.equal(chargeLevel(NaN), 0);
  assert.equal(chargeLevel(CHARGE.fullMs), 1);
  assert.equal(chargeLevel(60000), 1);
  assert.ok(CHARGE.fullMs < RULES.comboWindowMs, 'a well-timed release keeps the combo');
  assert.equal(chargeMultiplier(0), 1);
  assert.equal(chargeMultiplier(1), CHARGE.maxMul);
  assert.ok(chargeMultiplier(0.01) >= CHARGE.minMul);
});

test('wind-up: tapping fast and winding up are both worth it', () => {
  const play = (everyMs, mul) => {
    let s = createState({ maxHp: 1e6 });
    for (let t = 0; t < 10000; t += everyMs) s = applyHit(s, { base: TOOLS.punch.damage * mul, now: t, rand: noCrit }).state;
    return s.score;
  };
  const taps = play(180, 1);
  const wound = play(CHARGE.fullMs + 40, 1) + play(CHARGE.fullMs + 40, CHARGE.maxMul); // the press hits, the release hits again
  assert.ok(wound > taps * 0.7 && wound < taps * 1.5, `${taps} against ${wound}`);
});

test('air: half more points, the same damage', () => {
  const ground = applyHit(createState(), { base: 10, now: 0, rand: noCrit });
  const air = applyHit(createState(), { base: 10, now: 0, rand: noCrit, air: true });
  assert.equal(air.result.damage, ground.result.damage);
  assert.equal(air.result.points, 15);
});

test('hit stop: short, longer for a harder hit, never a freeze', () => {
  assert.equal(hitStopS(0), 0);
  assert.ok(hitStopS(8) < 0.04);
  assert.ok(hitStopS(48) > hitStopS(8));
  assert.ok(hitStopS(1e9) <= 0.13);
});

test('records: only ever go up, and a broken save starts from zero', () => {
  const a = updateBest({ combo: 5, score: 100 }, { combo: 7, score: 90 });
  assert.deepEqual(a, { best: { combo: 7, score: 100 }, newCombo: true, newScore: false });
  assert.deepEqual(cleanBest(null), { combo: 0, score: 0 });
  assert.deepEqual(cleanBest({ combo: '9', score: -4 }), { combo: 0, score: 0 });
  assert.deepEqual(cleanBest({ combo: 12, score: 900, extra: 1 }), { combo: 12, score: 900 });
});
