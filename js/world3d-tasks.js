// Hệ thống Nhiệm Vụ Bút Sáp thuần túy cho Thành Phố Mèowami 3D.
// Không phụ thuộc DOM hay Three.js; dùng chung dữ liệu địa danh từ world3d-logic.js.

import { BUILDINGS, DISTRICTS, BUILDING_INTERACTIONS } from './world3d-logic.js?v=132';

export const TASK_TYPES = ['delivery', 'taxi', 'checkpoint', 'treasure', 'secret_drop'];

export const TASK_RANKS = [
  { at: 0, title: 'Tân Binh Mèowami', badge: '🖍️' },
  { at: 3, title: 'Tài Xế Lụa', badge: '🚕' },
  { at: 6, title: 'Thổ Địa Bút Sáp', badge: '🗺️' },
  { at: 10, title: 'Trùm Mèowami', badge: '👑' },
  { at: 15, title: 'Huyền Thoại Sáp Màu', badge: '🌟' },
];

export const TASK_MILESTONE_ACCESSORIES = [
  { at: 3, accessory: 'halo', name: '😇 Vòng Hào Quang Sáp' },
  { at: 6, accessory: 'jetpack', name: '🚀 Ba Lô Tên Lửa' },
  { at: 10, accessory: 'cat_ears', name: '🐱 Tai Mèo Neon' },
];

const DISTRICT_NAME_BY_ID = new Map(DISTRICTS.map((d) => [d.id, d.name]));
const BUILDING_BY_ID = new Map(BUILDINGS.map((b) => [b.id, b]));

// Các điểm giao nhận trước cửa tòa nhà (an toàn, trên đất liền, không nằm trong hộp tòa nhà)
const BUILDING_TASK_SPOTS = BUILDING_INTERACTIONS.map((inter) => {
  const b = BUILDING_BY_ID.get(inter.buildingId);
  const districtId = b?.district || 'trung-tam';
  return {
    x: inter.doorPos.x,
    y: 0,
    z: inter.doorPos.z,
    landmark: inter.name,
    buildingId: inter.buildingId,
    district: districtId,
    districtName: DISTRICT_NAME_BY_ID.get(districtId) || 'Trung Tâm Mèowami',
  };
});

// Các điểm thoáng ngoài trời (ngã tư lớn, quảng trường, cầu gỗ, đường băng, công viên) cho Checkpoint & Truy tìm kho báu
const OPEN_ROUTE_SPOTS = [
  { x: 0, y: 0, z: -112, landmark: 'Ngã Tư Phố Đêm Đèn Lồng' },
  { x: 112, y: 0, z: -112, landmark: 'Đại Lộ Đông Bắc Mèowami' },
  { x: 168, y: 0, z: -112, landmark: 'Cổng Bến Tàu Giải Trí' },
  { x: 245, y: 0, z: -120, landmark: 'Bến Tàu Giải Trí' },
  { x: 168, y: 0, z: 0, landmark: 'Đại Lộ Bãi Biển Mèo Vàng' },
  { x: 226, y: 0, z: 0, landmark: 'Cầu Gỗ Đảo Mèo Con' },
  { x: 300, y: 0, z: 35, landmark: 'Cầu Treo Đảo Đôi Mèo Con' },
  { x: 300, y: 0, z: 85, landmark: 'Bãi Biển Đảo Nam' },
  { x: 168, y: 0, z: 112, landmark: 'Ngã Ba Bờ Biển Nam' },
  { x: 245, y: 0, z: 180, landmark: 'Cầu Cảng Mèowami' },
  { x: 56, y: 0, z: 42, landmark: 'Công Viên Bút Sáp' },
  { x: 56, y: 0, z: 180, landmark: 'Sân Vận Động Mèowami' },
  { x: 0, y: 0, z: 112, landmark: 'Cổng Khu Đại Học' },
  { x: -112, y: 0, z: 112, landmark: 'Rìa Đầm Lầy Cá Sấu Xanh' },
  { x: -112, y: 0, z: 0, landmark: 'Ngã Tư Phố Sắc Màu' },
  { x: -224, y: 0, z: 0, landmark: 'Chân Đồi Hoàng Hôn' },
  { x: -168, y: 0, z: -168, landmark: 'Công Viên Nhào Lộn' },
  { x: -112, y: 0, z: -224, landmark: 'Cổng Sân Bay Meo Air' },
  { x: 60, y: 0, z: -272, landmark: 'Đường Băng Meo Air' },
  { x: -130, y: 0, z: -272, landmark: 'Đầu Đường Băng Meo Air' },
  { x: -144, y: 0, z: 392, landmark: 'Bờ Đông Hồ Hoàn Kiếm' },
  { x: -56, y: 0, z: 354, landmark: 'Quảng Trường Ngọ Môn Huế' },
  { x: 56, y: 0, z: 422, landmark: 'Quảng Trường Chợ Bến Thành' },
  { x: 192, y: 0, z: 400, landmark: 'Cầu Vàng Đà Nẵng' },
  { x: 302, y: 0, z: 454, landmark: 'Cầu Tàu Vịnh Hạ Long' },
];

const TREASURE_SPOTS = [
  { x: 226, y: 0, z: 0, landmark: 'Cầu Gỗ Đảo Mèo Con' },
  { x: 300, y: 0, z: 35, landmark: 'Cầu Treo Đảo Đôi Mèo Con' },
  { x: 300, y: 0, z: 85, landmark: 'Bãi Cát Đảo Nam' },
  { x: 245, y: 0, z: -120, landmark: 'Bến Tàu Giải Trí' },
  { x: 245, y: 0, z: 180, landmark: 'Cầu Cảng Mèowami' },
  { x: 56, y: 0, z: 42, landmark: 'Công Viên Bút Sáp' },
  { x: 56, y: 0, z: 180, landmark: 'Sân Vận Động Mèowami' },
  { x: -168, y: 0, z: -168, landmark: 'Công Viên Nhào Lộn' },
  { x: 60, y: 0, z: -272, landmark: 'Đường Băng Meo Air' },
  { x: -252, y: 0, z: 0, landmark: 'Đỉnh Đồi Hoàng Hôn' },
  { x: -145, y: 0, z: 132, landmark: 'Bến Đầm Lầy Cá Sấu Xanh' },
  { x: 192, y: 0, z: -14, landmark: 'Bãi Biển Mèo Vàng' },
  { x: -144, y: 0, z: 392, landmark: 'Cầu Thê Húc Hồ Hoàn Kiếm' },
  { x: -56, y: 0, z: 354, landmark: 'Ngọ Môn Huế' },
  { x: 56, y: 0, z: 422, landmark: 'Chợ Bến Thành' },
  { x: 192, y: 0, z: 400, landmark: 'Cầu Vàng Đà Nẵng' },
  { x: 302, y: 0, z: 454, landmark: 'Vịnh Hạ Long' },
  ...BUILDING_TASK_SPOTS.slice(0, 12),
];

function distXZ(a, b) {
  return Math.hypot((a.x || 0) - (b.x || 0), (a.z || 0) - (b.z || 0));
}

function pickRandom(list, rand) {
  if (!list.length) return null;
  const idx = Math.floor(rand() * list.length);
  return list[Math.max(0, Math.min(list.length - 1, idx))];
}

function pickSpotAtDistance(pool, origin, minDist, maxDist, rand, exclude = []) {
  const excludedIds = new Set(exclude.map((e) => e.buildingId || e.landmark));
  const clean = pool.filter((s) => !excludedIds.has(s.buildingId || s.landmark));
  const inBand = clean.filter((s) => {
    const d = distXZ(origin, s);
    return d >= minDist && d <= maxDist;
  });
  if (inBand.length) return pickRandom(inBand, rand);
  const farEnough = clean.filter((s) => distXZ(origin, s) >= minDist);
  if (farEnough.length) return pickRandom(farEnough, rand);
  // Fallback: chọn điểm xa nhất có thể
  const sorted = [...clean].sort((a, b) => distXZ(origin, b) - distXZ(origin, a));
  return sorted[0] || pool[0];
}

function savedCount(v) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1e6, Math.floor(v))) : 0;
}

export function createTaskState(saved = null) {
  return {
    unlocked: Boolean(saved?.unlocked),
    activeTask: null,
    // V_62: saved counts are whole numbers (a string made `+ 1` concatenate).
    completedCount: savedCount(saved?.completedCount),
    streak: savedCount(saved?.streak),
    bestStreak: savedCount(saved?.bestStreak),
    unlockedAccessories: Array.isArray(saved?.unlockedAccessories)
      ? saved.unlockedAccessories.filter((id) => TASK_MILESTONE_ACCESSORIES.some((m) => m.accessory === id))
      : [],
  };
}

export function getTaskRank(completedCount = 0) {
  let best = TASK_RANKS[0];
  for (const rank of TASK_RANKS) {
    if ((completedCount || 0) >= rank.at) best = rank;
  }
  return best;
}

export function getStreakMultiplier(streak = 0) {
  if ((streak || 0) >= 5) return 2;
  if ((streak || 0) >= 2) return 1.5;
  return 1;
}

export function generateRandomTask(playerPos = { x: 0, z: 14 }, options = {}) {
  const rand = typeof options.rand === 'function' ? options.rand : Math.random;
  const start = { x: playerPos?.x ?? 0, y: playerPos?.y ?? 0, z: playerPos?.z ?? 14 };

  let type = TASK_TYPES.includes(options.preferredType) ? options.preferredType : null;
  if (!type) {
    const candidates = options.lastType ? TASK_TYPES.filter((t) => t !== options.lastType) : TASK_TYPES;
    type = pickRandom(candidates, rand) || 'delivery';
  }

  const id = `task-${type}-${Math.floor(rand() * 1e6).toString(36)}`;

  if (type === 'checkpoint') {
    const checkpoints = [];
    let cursor = start;
    for (let i = 0; i < 4; i++) {
      const wp = pickSpotAtDistance(OPEN_ROUTE_SPOTS, cursor, 75, 220, rand, checkpoints);
      const node = { x: wp.x, y: 0, z: wp.z, landmark: wp.landmark };
      checkpoints.push(node);
      cursor = node;
    }
    const timeLimitSec = 135;
    return {
      id,
      type: 'checkpoint',
      title: 'Đua Checkpoint Mèowami',
      emoji: '🏁',
      description: `Vượt qua 4 cổng ánh sáng bắt đầu từ ${checkpoints[0].landmark}!`,
      stage: 'race',
      checkpoints,
      currentCheckpoint: 0,
      pickup: { ...checkpoints[0] },
      dropoff: { ...checkpoints[3] },
      target: { ...checkpoints[0] },
      timeLeft: timeLimitSec,
      timeLimitSec,
      baseReward: 200,
    };
  }

  if (type === 'treasure') {
    const spot = pickSpotAtDistance(TREASURE_SPOTS, start, 80, 340, rand);
    const target = {
      x: spot.x,
      y: spot.y || 0,
      z: spot.z,
      landmark: spot.landmark,
      ...(spot.buildingId ? { buildingId: spot.buildingId } : {}),
    };
    const d = distXZ(start, target);
    const timeLimitSec = Math.max(85, Math.min(140, Math.round(70 + d / 4.5)));
    return {
      id,
      type: 'treasure',
      title: 'Truy Tìm Vali Kho Báu',
      emoji: '💼',
      description: `Lần theo radar tới ${target.landmark} để thu hồi vali Bút Sáp bí mật!`,
      stage: 'find',
      pickup: { ...target },
      dropoff: { ...target },
      target,
      timeLeft: timeLimitSec,
      timeLimitSec,
      baseReward: 180,
    };
  }

  if (type === 'taxi') {
    const taxiPool = BUILDING_TASK_SPOTS.filter((s) => s.district !== 'dam-lay');
    const pickupSpot = pickSpotAtDistance(taxiPool, start, 70, 260, rand);
    const dropoffSpot = pickSpotAtDistance(taxiPool, pickupSpot, 85, 340, rand, [pickupSpot]);
    const pickup = {
      x: pickupSpot.x,
      y: 0,
      z: pickupSpot.z,
      landmark: pickupSpot.landmark,
      buildingId: pickupSpot.buildingId,
    };
    const dropoff = {
      x: dropoffSpot.x,
      y: 0,
      z: dropoffSpot.z,
      landmark: dropoffSpot.landmark,
      buildingId: dropoffSpot.buildingId,
    };
    const totalD = distXZ(start, pickup) + distXZ(pickup, dropoff);
    const timeLimitSec = Math.max(100, Math.min(165, Math.round(75 + totalD / 5.5)));
    return {
      id,
      type: 'taxi',
      title: 'Chuyến Xe VIP Mèowami',
      emoji: '🚕',
      description: `Đón khách ở ${pickup.landmark}, đưa tới ${dropoff.landmark}.`,
      stage: 'pickup',
      pickup,
      dropoff,
      target: { ...pickup },
      requiredPassengers: 1,
      timeLeft: timeLimitSec,
      timeLimitSec,
      baseReward: 190,
    };
  }

  if (type === 'secret_drop') {
    const pickupSpot = pickSpotAtDistance(BUILDING_TASK_SPOTS, start, 70, 270, rand);
    const dropoffSpot = pickSpotAtDistance(BUILDING_TASK_SPOTS, pickupSpot, 95, 360, rand, [pickupSpot]);
    const pickup = {
      x: pickupSpot.x,
      y: 0,
      z: pickupSpot.z,
      landmark: pickupSpot.landmark,
      buildingId: pickupSpot.buildingId,
    };
    const dropoff = {
      x: dropoffSpot.x,
      y: 0,
      z: dropoffSpot.z,
      landmark: dropoffSpot.landmark,
      buildingId: dropoffSpot.buildingId,
    };
    const totalD = distXZ(start, pickup) + distXZ(pickup, dropoff);
    const timeLimitSec = Math.max(105, Math.min(170, Math.round(80 + totalD / 5.2)));
    return {
      id,
      type: 'secret_drop',
      title: 'Phi Vụ Mật Đêm Sáp',
      emoji: '🕶️',
      description: `Nhận mật thư tại ${pickup.landmark}, cắt đuôi cảnh sát và giao tới ${dropoff.landmark}!`,
      stage: 'pickup',
      pickup,
      dropoff,
      target: { ...pickup },
      wantedOnPickup: 2,
      timeLeft: timeLimitSec,
      timeLimitSec,
      baseReward: 240,
    };
  }

  // Mặc định: 'delivery'
  const pickupSpot = pickSpotAtDistance(BUILDING_TASK_SPOTS, start, 70, 260, rand);
  const dropoffSpot = pickSpotAtDistance(BUILDING_TASK_SPOTS, pickupSpot, 80, 340, rand, [pickupSpot]);
  const pickup = {
    x: pickupSpot.x,
    y: 0,
    z: pickupSpot.z,
    landmark: pickupSpot.landmark,
    buildingId: pickupSpot.buildingId,
  };
  const dropoff = {
    x: dropoffSpot.x,
    y: 0,
    z: dropoffSpot.z,
    landmark: dropoffSpot.landmark,
    buildingId: dropoffSpot.buildingId,
  };
  const totalD = distXZ(start, pickup) + distXZ(pickup, dropoff);
  const timeLimitSec = Math.max(90, Math.min(155, Math.round(70 + totalD / 5.5)));
  return {
    id,
    type: 'delivery',
    title: 'Giao Hàng Bút Sáp',
    emoji: '📦',
    description: `Nhận gói hàng tại ${pickup.landmark} rồi giao nhanh tới ${dropoff.landmark}!`,
    stage: 'pickup',
    pickup,
    dropoff,
    target: { ...pickup },
    timeLeft: timeLimitSec,
    timeLimitSec,
    baseReward: 150,
  };
}

function hasVehicleWithSeatCapacity(inCar) {
  if (!inCar) return false;
  if (typeof inCar === 'object' && typeof inCar.seatCount === 'number') {
    return inCar.seatCount >= 2;
  }
  return true;
}

/** V_132: goods or a passenger on board, or the first checkpoint behind: something the player is really doing. */
export const taskBegun = (task) => Boolean(task && (task.stage === 'dropoff' || task.currentCheckpoint > 0));

export function stepActiveTask(task, ctx = {}, dt = 0) {
  if (!task) return { task: null, event: null, rewardCash: 0 };

  const nextTime = (task.timeLeft ?? task.timeLimitSec ?? 60) - Math.max(0, dt || 0);
  if (nextTime <= 0) {
    return { task: null, event: 'failed', rewardCash: 0 };
  }

  const target = task.target || task.dropoff || task.pickup;
  const px = ctx.px || 0;
  const py = ctx.py || 0;
  const pz = ctx.pz || 0;
  const dist = target ? Math.hypot(px - target.x, pz - target.z) : Infinity;
  const dy = target ? Math.abs(py - (target.y || 0)) : Infinity;
  const insideTargetBuilding = Boolean(
    target?.buildingId && (ctx.activeDoorBuildingId === target.buildingId || ctx.nearBuildingId === target.buildingId),
  );

  if (task.type === 'checkpoint') {
    const reached = dist <= 8.0 && dy <= 10;
    if (reached) {
      const nextIdx = (task.currentCheckpoint || 0) + 1;
      const list = Array.isArray(task.checkpoints) ? task.checkpoints : [];
      if (nextIdx < list.length) {
        return {
          task: {
            ...task,
            timeLeft: nextTime,
            currentCheckpoint: nextIdx,
            target: { ...list[nextIdx] },
          },
          event: 'checkpoint',
          checkpointIndex: nextIdx,
          rewardCash: 0,
        };
      }
      return { task: null, event: 'completed', rewardCash: task.baseReward || 200 };
    }
    return { task: { ...task, timeLeft: nextTime }, event: null, rewardCash: 0 };
  }

  if (task.type === 'treasure') {
    const reached = (dist <= 4.5 && dy <= 5) || insideTargetBuilding;
    if (reached) {
      return { task: null, event: 'completed', rewardCash: task.baseReward || 180 };
    }
    return { task: { ...task, timeLeft: nextTime }, event: null, rewardCash: 0 };
  }

  if (task.type === 'taxi') {
    const canCarryVip = hasVehicleWithSeatCapacity(ctx.inCar);
    const atTarget = (dist <= 6.5 && dy <= 5) || insideTargetBuilding;
    if (canCarryVip && atTarget) {
      if (task.stage === 'pickup') {
        const hasOpenSeat =
          typeof ctx.passengerCount !== 'number' ||
          typeof ctx.inCar?.seatCount !== 'number' ||
          ctx.passengerCount < ctx.inCar.seatCount - 1;
        if (!hasOpenSeat) {
          return { task: { ...task, timeLeft: nextTime }, event: 'taxi_full', rewardCash: 0 };
        }
        return {
          task: {
            ...task,
            stage: 'dropoff',
            target: { ...task.dropoff },
            timeLeft: nextTime,
          },
          event: 'picked_up',
          rewardCash: 0,
        };
      }
      if (typeof ctx.hasTaxiVip === 'boolean' && !ctx.hasTaxiVip) {
        return { task: { ...task, timeLeft: nextTime }, event: 'taxi_missing_vip', rewardCash: 0 };
      }
      return { task: null, event: 'completed', rewardCash: task.baseReward || 190 };
    }
    return { task: { ...task, timeLeft: nextTime }, event: null, rewardCash: 0 };
  }

  // 'delivery' hoặc 'secret_drop'
  const atTarget = (dist <= 6.5 && dy <= 5) || insideTargetBuilding;
  if (atTarget) {
    if (task.stage === 'pickup') {
      return {
        task: {
          ...task,
          stage: 'dropoff',
          target: { ...task.dropoff },
          timeLeft: nextTime,
        },
        event: 'picked_up',
        wantedStars: task.type === 'secret_drop' ? (task.wantedOnPickup || 2) : 0,
        rewardCash: 0,
      };
    }
    return { task: null, event: 'completed', rewardCash: task.baseReward || 150 };
  }

  return { task: { ...task, timeLeft: nextTime }, event: null, rewardCash: 0 };
}

export function applyTaskResult(state, event, rewardCash = 0) {
  const prev = state || createTaskState();
  const next = {
    ...prev,
    unlockedAccessories: Array.isArray(prev.unlockedAccessories) ? [...prev.unlockedAccessories] : [],
  };

  if (event === 'completed') {
    next.streak = (prev.streak || 0) + 1;
    next.bestStreak = Math.max(prev.bestStreak || 0, next.streak);
    next.completedCount = (prev.completedCount || 0) + 1;
    next.activeTask = null;

    const finalReward = Math.round((Number(rewardCash) || 0) * getStreakMultiplier(next.streak));
    let newlyUnlockedAccessory = null;
    for (const milestone of TASK_MILESTONE_ACCESSORIES) {
      if (next.completedCount >= milestone.at && !next.unlockedAccessories.includes(milestone.accessory)) {
        next.unlockedAccessories.push(milestone.accessory);
        if (!newlyUnlockedAccessory) newlyUnlockedAccessory = milestone;
      }
    }
    return { state: next, finalReward, newlyUnlockedAccessory };
  }

  if (event === 'failed' || event === 'cancelled' || event === 'skipped') {
    next.streak = 0;
    next.activeTask = null;
    return { state: next, finalReward: 0, newlyUnlockedAccessory: null };
  }

  return { state: next, finalReward: 0, newlyUnlockedAccessory: null };
}
