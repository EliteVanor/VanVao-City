import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TASK_TYPES, TASK_RANKS, TASK_MILESTONE_ACCESSORIES,
  createTaskState, getTaskRank, getStreakMultiplier,
  generateRandomTask, stepActiveTask, applyTaskResult,
} from '../js/world3d-tasks.js?v=106';
import { BUILDINGS } from '../js/world3d-logic.js?v=106';

const BUILDING_BY_ID = new Map(BUILDINGS.map((b) => [b.id, b]));

test('TASK_TYPES exposes all 5 Mèowami mission types', () => {
  assert.deepEqual(TASK_TYPES, ['delivery', 'taxi', 'checkpoint', 'treasure', 'secret_drop']);
  assert.equal(TASK_RANKS.length, 5);
  assert.deepEqual(
    TASK_MILESTONE_ACCESSORIES.map((m) => [m.at, m.accessory]),
    [[3, 'halo'], [6, 'jetpack'], [10, 'cat_ears']],
  );
});

test('createTaskState initializes defaults and clones saved unlockedAccessories', () => {
  const empty = createTaskState();
  assert.deepEqual(empty, {
    unlocked: false,
    activeTask: null,
    completedCount: 0,
    streak: 0,
    bestStreak: 0,
    unlockedAccessories: [],
  });

  const saved = { unlocked: true, completedCount: 4, streak: 2, bestStreak: 3, unlockedAccessories: ['halo'] };
  const restored = createTaskState(saved);
  assert.equal(restored.unlocked, true);
  assert.equal(restored.completedCount, 4);
  assert.equal(restored.streak, 2);
  assert.equal(restored.bestStreak, 3);
  assert.deepEqual(restored.unlockedAccessories, ['halo']);
  restored.unlockedAccessories.push('jetpack');
  assert.deepEqual(saved.unlockedAccessories, ['halo']);
});

test('generateRandomTask creates valid missions with distance, landmark, timeLimitSec, and baseReward for all 5 types', () => {
  const origin = { x: 0, z: 14 };
  for (const type of TASK_TYPES) {
    const task = generateRandomTask(origin, { preferredType: type, rand: () => 0.37 });
    assert.equal(task.type, type);
    assert.ok(task.id.startsWith(`task-${type}-`));
    assert.ok(task.title && task.description && task.emoji);
    assert.ok(task.target && typeof task.target.x === 'number' && typeof task.target.z === 'number');
    assert.ok(typeof task.target.landmark === 'string' && task.target.landmark.length > 0);
    assert.ok(task.timeLimitSec >= 85 && task.timeLeft === task.timeLimitSec);
    assert.ok(task.baseReward >= 150);

    const startDist = Math.hypot(task.target.x - origin.x, task.target.z - origin.z);
    assert.ok(startDist >= 65, `${type} target should be meaningfully distant from player (${startDist.toFixed(1)}m)`);
  }
});

test('generateRandomTask avoids repeating lastType and applies per-type mission rules', () => {
  for (const lastType of TASK_TYPES) {
    const task = generateRandomTask({ x: 0, z: 14 }, { lastType, rand: () => 0.5 });
    assert.notEqual(task.type, lastType);
  }

  const taxi = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'taxi', rand: () => 0.42 });
  assert.equal(taxi.stage, 'pickup');
  assert.equal(taxi.requiredPassengers, 1);
  assert.notEqual(taxi.pickup.buildingId, taxi.dropoff.buildingId);
  assert.notEqual(BUILDING_BY_ID.get(taxi.pickup.buildingId)?.district, 'dam-lay');
  assert.notEqual(BUILDING_BY_ID.get(taxi.dropoff.buildingId)?.district, 'dam-lay');

  const secret = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'secret_drop', rand: () => 0.61 });
  assert.equal(secret.stage, 'pickup');
  assert.equal(secret.wantedOnPickup, 2);
  assert.notEqual(secret.pickup.buildingId, secret.dropoff.buildingId);

  const race = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'checkpoint', rand: () => 0.23 });
  assert.equal(race.stage, 'race');
  assert.equal(race.currentCheckpoint, 0);
  assert.equal(race.checkpoints.length, 4);
  const landmarks = new Set(race.checkpoints.map((c) => c.landmark));
  assert.equal(landmarks.size, 4, 'all 4 checkpoints must be distinct landmarks');
});

test('stepActiveTask progresses delivery from pickup to dropoff to completed', () => {
  let task = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'delivery', rand: () => 0.25 });
  assert.equal(task.stage, 'pickup');

  // Far away: only ticks down timeLeft
  const far = stepActiveTask(task, { px: 0, py: 0, pz: 14 }, 2);
  assert.equal(far.event, null);
  assert.equal(far.task.stage, 'pickup');
  assert.equal(far.task.timeLeft, task.timeLimitSec - 2);
  task = far.task;

  // Reach pickup -> transitions to dropoff
  const picked = stepActiveTask(task, { px: task.pickup.x, py: 0, pz: task.pickup.z }, 1);
  assert.equal(picked.event, 'picked_up');
  assert.equal(picked.wantedStars, 0);
  assert.equal(picked.task.stage, 'dropoff');
  assert.equal(picked.task.target.x, task.dropoff.x);
  assert.equal(picked.task.target.z, task.dropoff.z);
  task = picked.task;

  // Reach dropoff -> completed
  const done = stepActiveTask(task, { px: task.dropoff.x, py: 0, pz: task.dropoff.z }, 1);
  assert.equal(done.event, 'completed');
  assert.equal(done.task, null);
  assert.equal(done.rewardCash, task.baseReward);
});

test('stepActiveTask completes delivery when standing inside target doorEnterable building', () => {
  let task = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'delivery', rand: () => 0.35 });
  const picked = stepActiveTask(task, { activeDoorBuildingId: task.pickup.buildingId, px: 0, pz: 0 }, 0.5);
  assert.equal(picked.event, 'picked_up');
  const done = stepActiveTask(picked.task, { nearBuildingId: task.dropoff.buildingId, px: 0, pz: 0 }, 0.5);
  assert.equal(done.event, 'completed');
});

test('stepActiveTask requires a >=2-seat vehicle for taxi pickup and dropoff', () => {
  let task = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'taxi', rand: () => 0.45 });

  // On foot at pickup: should NOT pick up VIP
  const onFoot = stepActiveTask(task, { px: task.pickup.x, py: 0, pz: task.pickup.z, inCar: null }, 1);
  assert.equal(onFoot.event, null);
  assert.equal(onFoot.task.stage, 'pickup');
  task = onFoot.task;

  // Single-seat vehicle: should NOT pick up VIP
  const oneSeat = stepActiveTask(task, { px: task.pickup.x, py: 0, pz: task.pickup.z, inCar: { seatCount: 1 } }, 1);
  assert.equal(oneSeat.event, null);
  assert.equal(oneSeat.task.stage, 'pickup');
  task = oneSeat.task;

  // Multi-seat vehicle at pickup -> picks up VIP
  const picked = stepActiveTask(task, { px: task.pickup.x, py: 0, pz: task.pickup.z, inCar: { seatCount: 4 } }, 1);
  assert.equal(picked.event, 'picked_up');
  assert.equal(picked.task.stage, 'dropoff');

  // Dropoff while driving multi-seat vehicle -> completes
  const done = stepActiveTask(picked.task, { px: task.dropoff.x, py: 0, pz: task.dropoff.z, inCar: { seatCount: 4 } }, 1);
  assert.equal(done.event, 'completed');
  assert.equal(done.rewardCash, task.baseReward);
});

test('stepActiveTask triggers wantedOnPickup for secret_drop and completes on dropoff', () => {
  let task = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'secret_drop', rand: () => 0.72 });
  const picked = stepActiveTask(task, { px: task.pickup.x, py: 0, pz: task.pickup.z }, 1);
  assert.equal(picked.event, 'picked_up');
  assert.equal(picked.wantedStars, 2);
  assert.equal(picked.task.stage, 'dropoff');

  const done = stepActiveTask(picked.task, { px: task.dropoff.x, py: 0, pz: task.dropoff.z }, 1);
  assert.equal(done.event, 'completed');
  assert.equal(done.rewardCash, 240);
});

test('stepActiveTask advances all 4 checkpoints sequentially and completes on final gate', () => {
  let task = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'checkpoint', rand: () => 0.15 });
  assert.equal(task.checkpoints.length, 4);

  for (let i = 0; i < 3; i++) {
    const wp = task.checkpoints[i];
    const res = stepActiveTask(task, { px: wp.x, py: 0, pz: wp.z }, 1);
    assert.equal(res.event, 'checkpoint');
    assert.equal(res.checkpointIndex, i + 1);
    assert.equal(res.task.currentCheckpoint, i + 1);
    assert.deepEqual(res.task.target, task.checkpoints[i + 1]);
    task = res.task;
  }

  const last = task.checkpoints[3];
  const finalRes = stepActiveTask(task, { px: last.x, py: 0, pz: last.z }, 1);
  assert.equal(finalRes.event, 'completed');
  assert.equal(finalRes.task, null);
  assert.equal(finalRes.rewardCash, 200);
});

test('stepActiveTask completes treasure mission when finding briefcase within 4.5m', () => {
  const task = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'treasure', rand: () => 0.55 });
  const tooFar = stepActiveTask(task, { px: task.target.x + 5.5, py: 0, pz: task.target.z }, 1);
  assert.equal(tooFar.event, null);
  assert.ok(tooFar.task);

  const found = stepActiveTask(tooFar.task, { px: task.target.x + 2, py: 0, pz: task.target.z + 2 }, 1);
  assert.equal(found.event, 'completed');
  assert.equal(found.task, null);
  assert.equal(found.rewardCash, 180);
});

test('stepActiveTask fails mission when timeLeft reaches <= 0', () => {
  const task = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'delivery', rand: () => 0.2 });
  const expiring = { ...task, timeLeft: 1.5 };
  const failed = stepActiveTask(expiring, { px: 999, py: 0, pz: 999 }, 1.5);
  assert.deepEqual(failed, { task: null, event: 'failed', rewardCash: 0 });
});

test('getStreakMultiplier and getTaskRank scale cleanly across streaks and completed counts', () => {
  assert.equal(getStreakMultiplier(0), 1);
  assert.equal(getStreakMultiplier(1), 1);
  assert.equal(getStreakMultiplier(2), 1.5);
  assert.equal(getStreakMultiplier(4), 1.5);
  assert.equal(getStreakMultiplier(5), 2);
  assert.equal(getStreakMultiplier(12), 2);

  assert.equal(getTaskRank(0).title, 'Tân Binh Mèowami');
  assert.equal(getTaskRank(3).title, 'Tài Xế Lụa');
  assert.equal(getTaskRank(6).title, 'Thổ Địa Bút Sáp');
  assert.equal(getTaskRank(10).title, 'Trùm Mèowami');
  assert.equal(getTaskRank(15).title, 'Huyền Thoại Sáp Màu');
});

test('applyTaskResult tracks streaks, bestStreak, multipliers, and unlocks halo/jetpack/cat_ears without duplicates', () => {
  let state = createTaskState({ unlocked: true });
  const rewards = [];
  const unlockedAt = {};

  for (let i = 1; i <= 10; i++) {
    const res = applyTaskResult(state, 'completed', 100);
    state = res.state;
    rewards.push(res.finalReward);
    if (res.newlyUnlockedAccessory) {
      unlockedAt[i] = res.newlyUnlockedAccessory.accessory;
    }
    assert.equal(state.completedCount, i);
    assert.equal(state.streak, i);
    assert.equal(state.bestStreak, i);
  }

  // Streaks: 1->1x, 2..4->1.5x, 5+->2x
  assert.deepEqual(rewards, [100, 150, 150, 150, 200, 200, 200, 200, 200, 200]);
  assert.deepEqual(unlockedAt, { 3: 'halo', 6: 'jetpack', 10: 'cat_ears' });
  assert.deepEqual(state.unlockedAccessories, ['halo', 'jetpack', 'cat_ears']);

  // Failure resets current streak, keeps bestStreak and completedCount
  const failed = applyTaskResult(state, 'failed', 200);
  state = failed.state;
  assert.equal(failed.finalReward, 0);
  assert.equal(failed.newlyUnlockedAccessory, null);
  assert.equal(state.streak, 0);
  assert.equal(state.bestStreak, 10);
  assert.equal(state.completedCount, 10);

  // Completing additional tasks never duplicates already-unlocked accessories
  const extra = applyTaskResult(state, 'completed', 200);
  assert.equal(extra.newlyUnlockedAccessory, null);
  assert.deepEqual(extra.state.unlockedAccessories, ['halo', 'jetpack', 'cat_ears']);
  assert.equal(extra.finalReward, 200); // streak is 1 -> 1x
  assert.equal(extra.state.bestStreak, 10);
});

test('skipped and cancelled task events reset streak without awarding cash', () => {
  const initial = createTaskState({ unlocked: true, completedCount: 4, streak: 3, bestStreak: 4 });
  const skipped = applyTaskResult(initial, 'skipped', 180);
  assert.equal(skipped.finalReward, 0);
  assert.equal(skipped.state.streak, 0);
  assert.equal(skipped.state.bestStreak, 4);
  assert.equal(skipped.state.completedCount, 4);

  const cancelled = applyTaskResult(initial, 'cancelled', 180);
  assert.equal(cancelled.finalReward, 0);
  assert.equal(cancelled.state.streak, 0);
});

test('taxi task returns taxi_full when vehicle lacks open passenger seats and taxi_missing_vip without passenger', () => {
  const taxiTask = generateRandomTask({ x: 0, z: 14 }, { preferredType: 'taxi' });
  const fullCarRes = stepActiveTask(
    taxiTask,
    {
      px: taxiTask.pickup.x,
      py: taxiTask.pickup.y || 0,
      pz: taxiTask.pickup.z,
      inCar: { id: 'mini-convertible', seatCount: 2 },
      passengerCount: 1,
    },
    0.05,
  );
  assert.equal(fullCarRes.event, 'taxi_full');
  assert.equal(fullCarRes.task?.stage, 'pickup');

  const picked = stepActiveTask(
    taxiTask,
    {
      px: taxiTask.pickup.x,
      py: taxiTask.pickup.y || 0,
      pz: taxiTask.pickup.z,
      inCar: { id: 'mini-convertible', seatCount: 2 },
      passengerCount: 0,
    },
    0.05,
  );
  assert.equal(picked.event, 'picked_up');
  assert.equal(picked.task?.stage, 'dropoff');

  const missingVip = stepActiveTask(
    picked.task,
    {
      px: taxiTask.dropoff.x,
      py: taxiTask.dropoff.y || 0,
      pz: taxiTask.dropoff.z,
      inCar: { id: 'mini-convertible', seatCount: 2 },
      hasTaxiVip: false,
    },
    0.05,
  );
  assert.equal(missingVip.event, 'taxi_missing_vip');
  assert.equal(missingVip.task?.stage, 'dropoff');
});

