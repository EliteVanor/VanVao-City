import test from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_GIFT, localDayKey, dayGap, dailyGiftReward, claimDailyGift } from '../js/world3d-logic.js?v=109';

test('V_46 day keys use the local calendar and count calendar days', () => {
  assert.equal(localDayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(localDayKey(new Date(2026, 0, 6, 0, 1)), '2026-01-06');
  assert.equal(dayGap('2026-01-05', '2026-01-06'), 1);
  assert.equal(dayGap('2026-02-28', '2026-03-01'), 1);
  assert.equal(dayGap('2026-12-31', '2027-01-01'), 1);
  assert.equal(dayGap('2026-03-07', '2026-03-09'), 2, 'across a DST change in some zones');
  assert.ok(Number.isNaN(dayGap('junk', '2026-01-01')));
});

test('V_46 the gift grows with the streak and caps', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 40].map((d) => dailyGiftReward(d)), [100, 150, 200, 250, 300, 300, 300]);
  assert.equal(dailyGiftReward(0), DAILY_GIFT.base);
});

test('V_46 claim once a day; next day continues; a missed day restarts', () => {
  const first = claimDailyGift(null, '2026-01-05');
  assert.deepEqual(first, { state: { day: '2026-01-05', streak: 1 }, reward: 100, streak: 1 });
  const again = claimDailyGift(first.state, '2026-01-05');
  assert.equal(again.reward, 0, 'already claimed today');
  const next = claimDailyGift(first.state, '2026-01-06');
  assert.equal(next.streak, 2);
  assert.equal(next.reward, 150);
  const missed = claimDailyGift(next.state, '2026-01-08');
  assert.equal(missed.streak, 1);
  const back = claimDailyGift(next.state, '2026-01-04');
  assert.equal(back.streak, 1, 'a clock moved back restarts, never pays twice for one day');
  assert.equal(claimDailyGift({ day: 5, streak: 'x' }, '2026-01-05').streak, 1, 'broken save');
});
