// Hệ thống Đồ Chơi Bút Sáp (Toy Wheel), Nhào Lộn Cầu Nhảy (Stunt Jumps),
// Sự Kiện Đường Phố Động (Dynamic Street Events) và Bài Đăng MeoGram thuần túy.
// Hoàn toàn không phụ thuộc DOM hay Three.js để chạy unit test độc lập.

import { PLATFORMS, getGroundHeight, getDistrictAt, resolveBuildingCollisions, clampToWorld } from './world3d-logic.js?v=124';

// === 1. BÁNH XE ĐỒ CHƠI BÚT SÁP (4 MÓN ĐỒ CHƠI THÂN THIỆN) ===

export const TOY_ITEMS = [
  { id: 'confetti', icon: '🎉', name: 'Pháo Giấy', cooldown: 1.2 },
  { id: 'balloon', icon: '💧', name: 'Bóng Nước', cooldown: 1.0 },
  { id: 'boombox', icon: '📻', name: 'Loa Nhảy Phố', cooldown: 8.0, duration: 12.0 },
  { id: 'skate', icon: '🛹', name: 'Ván Turbo', cooldown: 10.0, duration: 8.0 },
];

const TOY_BY_ID = new Map(TOY_ITEMS.map((item) => [item.id, item]));

export function getToyItem(toyId) {
  return TOY_BY_ID.get(toyId) || TOY_ITEMS[0];
}

export function createToyState(initialId = 'confetti') {
  const activeId = TOY_BY_ID.has(initialId) ? initialId : 'confetti';
  const cooldowns = {};
  const lastUsedAt = {};
  const activeDurations = {};
  for (const item of TOY_ITEMS) {
    cooldowns[item.id] = 0;
    lastUsedAt[item.id] = -Infinity;
    if (item.duration) activeDurations[item.id] = 0;
  }
  return {
    activeId,
    cooldowns,
    lastUsedAt,
    activeDurations,
    skateActive: false,
    boomboxActive: false,
    speedMultiplier: 1,
    clock: 0,
    usesCount: 0,
  };
}

export function selectToy(state, toyId) {
  const base = state || createToyState();
  if (!TOY_BY_ID.has(toyId)) return { ...base };
  return {
    ...base,
    activeId: toyId,
  };
}

export function triggerToy(state, nowSec) {
  const base = state || createToyState();
  const item = getToyItem(base.activeId);
  const id = item.id;

  let remaining = Math.max(0, base.cooldowns?.[id] ?? 0);
  const last = base.lastUsedAt?.[id];
  if (
    typeof nowSec === 'number' &&
    Number.isFinite(nowSec) &&
    typeof last === 'number' &&
    Number.isFinite(last) &&
    nowSec > last
  ) {
    remaining = Math.min(remaining, Math.max(0, item.cooldown - (nowSec - last)));
  }

  if (remaining > 1e-4) {
    return {
      ok: false,
      reason: 'cooldown',
      toy: item,
      remaining: Number(remaining.toFixed(2)),
      state: base,
    };
  }

  const usedAt = typeof nowSec === 'number' && Number.isFinite(nowSec) ? nowSec : (base.clock || 0);
  const nextCooldowns = { ...(base.cooldowns || {}), [id]: item.cooldown };
  const nextLastUsedAt = { ...(base.lastUsedAt || {}), [id]: usedAt };
  const nextDurations = { ...(base.activeDurations || {}) };
  if (item.duration) {
    nextDurations[id] = item.duration;
  }

  const skateActive = (nextDurations.skate || 0) > 0;
  const boomboxActive = (nextDurations.boombox || 0) > 0;

  const nextState = {
    ...base,
    cooldowns: nextCooldowns,
    lastUsedAt: nextLastUsedAt,
    activeDurations: nextDurations,
    skateActive,
    boomboxActive,
    speedMultiplier: skateActive ? 1.45 : 1,
    usesCount: (base.usesCount || 0) + 1,
  };

  return {
    ok: true,
    reason: null,
    toy: item,
    remaining: 0,
    state: nextState,
  };
}

export function stepToyState(state, dt = 0) {
  const base = state || createToyState();
  const step = Math.max(0, Number(dt) || 0);
  const nextCooldowns = {};
  for (const item of TOY_ITEMS) {
    nextCooldowns[item.id] = Math.max(0, (base.cooldowns?.[item.id] || 0) - step);
  }
  const nextDurations = {};
  for (const item of TOY_ITEMS) {
    if (item.duration) {
      nextDurations[item.id] = Math.max(0, (base.activeDurations?.[item.id] || 0) - step);
    }
  }
  const skateActive = (nextDurations.skate || 0) > 0;
  const boomboxActive = (nextDurations.boombox || 0) > 0;
  return {
    ...base,
    cooldowns: nextCooldowns,
    activeDurations: nextDurations,
    skateActive,
    boomboxActive,
    speedMultiplier: skateActive ? 1.45 : 1,
    clock: (base.clock || 0) + step,
  };
}

// === 2. PHÁT HIỆN CÚ NHẢY NHÀO LỘN (STUNT JUMP DETECTOR) ===

function isRampPlatform(p) {
  if (!p || p.isHotelStair || p.roof) return false;
  return Boolean(p.isStuntRamp === true || p.axis === 'x' || p.axis === 'z' || (typeof p.y0 === 'number' && typeof p.y1 === 'number' && p.y0 !== p.y1));
}

function findNearbyRamp(x, z, platforms, margin = 6.0) {
  for (const p of platforms) {
    if (!isRampPlatform(p)) continue;
    if (x >= p.minX - margin && x <= p.maxX + margin && z >= p.minZ - margin && z <= p.maxZ + margin) {
      return p;
    }
  }
  return null;
}

function rateStuntJump(distance, maxHeight, airTime) {
  if (distance >= 45 || maxHeight >= 11 || airTime >= 2.2) {
    return { title: '🚀 SIÊU NHÀO LỘN HUYỀN THOẠI!', reward: 160 };
  }
  if (distance >= 32 || maxHeight >= 8.5) {
    return { title: '🔥 BAY ĐỈNH MÈOWAMI!', reward: 120 };
  }
  if (distance >= 22 || maxHeight >= 6.0) {
    return { title: '⭐ CÚ NHẢY CỰC CHÁY!', reward: 85 };
  }
  if (distance >= 15 || maxHeight >= 4.0) {
    return { title: '✨ NHÀO LỘN ĐẸP MẮT!', reward: 60 };
  }
  return { title: '🎉 CÚ BẬT NHẢY XỊN!', reward: 40 };
}

export function createStuntState() {
  return {
    wasGrounded: true,
    onRampRecently: 0,
    rampId: null,
    airborne: false,
    startX: 0,
    startZ: 0,
    startY: 0,
    airTime: 0,
    maxHeight: 0,
    lastStunt: null,
    totalStunts: 0,
    bestDistance: 0,
  };
}

/**
 * Phát hiện phóng cầu nhảy (grounded -> airborne trên/gần cầu nhảy -> hạ cánh với airTime >= 0.45s & distance >= 10m).
 * Cập nhật trạng thái `stuntState` trực tiếp VÀ trả về `{ completed, distance, maxHeight, airTime, title, reward, state }`
 * để tương thích cả kiểu dùng stateful lẫn functional.
 */
export function stepStuntJump(stuntState, playerOrCar, dt = 0.016, platforms = PLATFORMS) {
  const st = stuntState || createStuntState();
  const step = Math.max(0, Math.min(Number(dt) || 0, 0.5));
  const empty = {
    completed: false,
    distance: 0,
    maxHeight: 0,
    airTime: 0,
    title: '',
    reward: 0,
    state: st,
  };

  if (!playerOrCar || playerOrCar.kind === 'heli' || playerOrCar.kind === 'plane') {
    st.airborne = false;
    st.airTime = 0;
    st.maxHeight = 0;
    return empty;
  }

  const x = playerOrCar.x || 0;
  const y = playerOrCar.y || 0;
  const z = playerOrCar.z || 0;
  const vy = playerOrCar.vy ?? 0;

  const groundY = getGroundHeight(x, y, z, platforms);
  const grounded = typeof playerOrCar.grounded === 'boolean'
    ? playerOrCar.grounded
    : (y <= groundY + 0.28 && vy <= 0.2);

  const nearbyRamp = findNearbyRamp(x, z, platforms, 6.0);

  if (grounded) {
    if (st.airborne) {
      const distance = Math.hypot(x - st.startX, z - st.startZ);
      const airTime = st.airTime;
      const maxHeight = Math.max(st.maxHeight, y);
      st.airborne = false;
      st.airTime = 0;
      st.maxHeight = 0;
      st.wasGrounded = true;
      st.onRampRecently = nearbyRamp ? 0.5 : 0;
      st.rampId = nearbyRamp ? nearbyRamp.id : null;

      if (airTime >= 0.45 && distance >= 10) {
        const rating = rateStuntJump(distance, maxHeight, airTime);
        const distRounded = Number(distance.toFixed(1));
        const heightRounded = Number(maxHeight.toFixed(1));
        const airRounded = Number(airTime.toFixed(2));
        st.totalStunts = (st.totalStunts || 0) + 1;
        st.bestDistance = Math.max(st.bestDistance || 0, distRounded);
        st.lastStunt = {
          distance: distRounded,
          maxHeight: heightRounded,
          airTime: airRounded,
          title: rating.title,
          reward: rating.reward,
        };
        return {
          completed: true,
          distance: distRounded,
          maxHeight: heightRounded,
          airTime: airRounded,
          title: rating.title,
          reward: rating.reward,
          state: st,
        };
      }
      return empty;
    }

    st.wasGrounded = true;
    if (nearbyRamp) {
      st.onRampRecently = 0.5;
      st.rampId = nearbyRamp.id;
    } else {
      st.onRampRecently = Math.max(0, (st.onRampRecently || 0) - step);
      if (st.onRampRecently <= 0) st.rampId = null;
    }
    return empty;
  }

  // Đang trên không (`!grounded`)
  if (!st.airborne) {
    const launchedFromRamp = st.wasGrounded && (Boolean(nearbyRamp) || (st.onRampRecently || 0) > 0);
    if (launchedFromRamp) {
      st.airborne = true;
      st.startX = x;
      st.startZ = z;
      st.startY = y;
      st.airTime = step;
      st.maxHeight = y;
      st.rampId = nearbyRamp?.id || st.rampId;
    }
    st.wasGrounded = false;
  } else {
    st.airTime = (st.airTime || 0) + step;
    st.maxHeight = Math.max(st.maxHeight || 0, y);
    st.wasGrounded = false;
  }

  return empty;
}

// === 3. SỰ KIỆN ĐƯỜNG PHỐ ĐỘNG (DYNAMIC STREET EVENTS) ===

export const STREET_EVENT_TYPES = ['food_truck', 'golden_cat', 'dance_flashmob'];

// 20 quảng trường & điểm thoáng sạch trên đất liền (đã kiểm tra cách xa toàn bộ 180 tòa nhà)
export const STREET_EVENT_SPOTS = [
  { x: 56, z: 56, landmark: 'Quảng Trường Công Viên Bút Sáp' },
  { x: 0, z: 0, landmark: 'Ngã Tư Trung Tâm Mèowami' },
  { x: 56, z: -28, landmark: 'Đại Lộ Khách Sạn Meo' },
  { x: 112, z: 0, landmark: 'Đại Lộ Ven Biển Đông' },
  { x: 168, z: -48, landmark: 'Phố Dạo Biển Mèo Vàng Bắc' },
  { x: 168, z: 48, landmark: 'Phố Dạo Biển Mèo Vàng Nam' },
  { x: 186, z: -12, landmark: 'Bờ Cát Bãi Biển Mèo Vàng' },
  { x: 226, z: 0, landmark: 'Cầu Gỗ Đảo Mèo Con' },
  { x: 298, z: 4, landmark: 'Quảng Trường Đảo Bắc' },
  { x: 300, z: 85, landmark: 'Bãi Cát Đảo Nam' },
  { x: 245, z: -126, landmark: 'Lối Dạo Bến Tàu Giải Trí' },
  { x: 245, z: 180, landmark: 'Quảng Trường Cảng Mèowami' },
  { x: 0, z: -112, landmark: 'Cổng Phố Đêm Đèn Lồng' },
  { x: -56, z: -168, landmark: 'Ngã Tư Đèn Lồng Tây' },
  { x: 56, z: -152, landmark: 'Quảng Trường Chợ Đêm' },
  { x: -112, z: 0, landmark: 'Ngã Tư Phố Sắc Màu' },
  { x: -224, z: 0, landmark: 'Chân Đồi Hoàng Hôn' },
  { x: -168, z: -150, landmark: 'Sân Trung Tâm Nhào Lộn' },
  { x: 0, z: 112, landmark: 'Cổng Khu Đại Học' },
  { x: 112, z: 112, landmark: 'Đại Lộ Khu Đông Nam' },
  { x: -144, z: 392, landmark: 'Bờ Đông Hồ Hoàn Kiếm' },
  { x: -56, z: 354, landmark: 'Quảng Trường Ngọ Môn Huế' },
  { x: 56, z: 422, landmark: 'Quảng Trường Chợ Bến Thành' },
  { x: 192, z: 400, landmark: 'Chân Cầu Vàng Đà Nẵng' },
];

export const EVENT_CONFIG = {
  food_truck: {
    emoji: '🚚',
    title: 'Xe Đồ Ăn Sáp Màu!',
    description: 'Ghé Xe Đồ Ăn Mèowami thưởng thức món nóng hổi để nhận thưởng ngay!',
    radius: 7.5,
    timeLimitSec: 75,
    targetProgress: 1,
    rewardCash: 100,
  },
  golden_cat: {
    emoji: '🐱',
    title: 'Mèo Vàng Xuất Hiện!',
    description: 'Chạm tới chú Mèo Vàng lấp lánh trước khi chú chạy mất nhé!',
    radius: 5.5,
    timeLimitSec: 65,
    targetProgress: 1,
    rewardCash: 150,
  },
  dance_flashmob: {
    emoji: '🪩',
    title: 'Sàn Nhảy Đường Phố!',
    description: 'Đứng trong vòng đèn neon 4 giây (hoặc bật Loa Nhảy Phố) để quẩy cùng cư dân!',
    radius: 8.5,
    timeLimitSec: 80,
    targetProgress: 4.0,
    rewardCash: 120,
  },
};

export function createStreetEventState() {
  return {
    activeEvent: null,
    cooldown: 10,
    completedCount: 0,
    lastType: null,
  };
}

export function spawnStreetEvent(playerPos = { x: 0, z: 14 }, options = {}) {
  const rand = typeof options.rand === 'function' ? options.rand : Math.random;
  const px = playerPos?.x ?? 0;
  const pz = playerPos?.z ?? 14;

  let type = STREET_EVENT_TYPES.includes(options.preferredType) ? options.preferredType : null;
  if (!type) {
    const pool = options.lastType ? STREET_EVENT_TYPES.filter((t) => t !== options.lastType) : STREET_EVENT_TYPES;
    type = pool[Math.floor(rand() * pool.length) % pool.length] || 'food_truck';
  }

  const inBand = STREET_EVENT_SPOTS.filter((s) => {
    const d = Math.hypot(s.x - px, s.z - pz);
    return d >= 35 && d <= 180;
  });
  const candidates = inBand.length
    ? inBand
    : STREET_EVENT_SPOTS.filter((s) => Math.hypot(s.x - px, s.z - pz) >= 20);
  const spotList = candidates.length ? candidates : STREET_EVENT_SPOTS;
  const spot = spotList[Math.floor(rand() * spotList.length) % spotList.length];

  const cfg = EVENT_CONFIG[type];
  const district = getDistrictAt(spot.x, spot.z);
  const id = `evt-${type}-${Math.floor(rand() * 1e6).toString(36)}`;

  return {
    id,
    type,
    emoji: cfg.emoji,
    title: cfg.title,
    description: cfg.description,
    x: spot.x,
    y: 0,
    z: spot.z,
    landmark: spot.landmark,
    district: district.id,
    districtName: district.name,
    radius: cfg.radius,
    timeLeft: cfg.timeLimitSec,
    timeLimitSec: cfg.timeLimitSec,
    progress: 0,
    targetProgress: cfg.targetProgress,
    rewardCash: cfg.rewardCash,
  };
}

export function stepStreetEvent(event, ctx = {}, dt = 0) {
  if (!event) {
    return {
      event: null,
      status: 'idle',
      completed: false,
      expired: false,
      progress: 0,
      distance: Infinity,
      rewardCash: 0,
      fleeing: false,
      message: '',
    };
  }

  const step = Math.max(0, Number(dt) || 0);
  const nextTime = (event.timeLeft ?? event.timeLimitSec ?? 60) - step;
  const px = ctx.px ?? 0;
  const pz = ctx.pz ?? 0;
  let evX = event.x;
  let evZ = event.z;
  let evYaw = event.yaw || 0;
  let dist = Math.hypot(px - evX, pz - evZ);
  const radius = event.radius || 7;
  const targetProgress = event.targetProgress || 1;
  let progress = event.progress || 0;
  let fleeing = false;

  if (dist <= radius) {
    if (event.type === 'dance_flashmob') {
      const rate = (ctx.boomboxActive || ctx.confetti) ? 2.0 : 1.0;
      progress = Math.min(targetProgress, progress + step * rate);
    } else {
      progress = targetProgress;
    }

    if (progress >= targetProgress - 1e-6) {
      return {
        event: null,
        status: 'completed',
        completed: true,
        expired: false,
        progress: 1,
        distance: Math.round(dist),
        rewardCash: event.rewardCash || 100,
        fleeing: false,
        title: event.title,
        type: event.type,
        message: `🎉 Hoàn thành ${event.title} (+💵 ${event.rewardCash || 100})!`,
      };
    }
  } else if (event.type === 'golden_cat' && dist < 18 && step > 0) {
    // Mèo Vàng tinh nghịch chạy trốn khi bạn lại gần (vẫn có thể rượt bắt bằng Ván Turbo hoặc xe!)
    const awayX = evX - px;
    const awayZ = evZ - pz;
    const len = Math.hypot(awayX, awayZ) || 1;
    const ux = awayX / len;
    const uz = awayZ / len;
    const wobble = Math.sin(nextTime * 4.2) * 0.4;
    const moveX = ux - uz * wobble;
    const moveZ = uz + ux * wobble;
    const mLen = Math.hypot(moveX, moveZ) || 1;
    const speed = 6.8 * Math.min(step, 0.05);
    const col = resolveBuildingCollisions(evX + (moveX / mLen) * speed, evZ + (moveZ / mLen) * speed, 0.7, undefined, 0);
    const landed = clampToWorld(col.x, col.z, 1.0, { allowWater: false });
    const dx = landed.x - evX;
    const dz = landed.z - evZ;
    if (Math.hypot(dx, dz) > 0.001) {
      evYaw = Math.atan2(dx, dz);
    }
    evX = landed.x;
    evZ = landed.z;
    dist = Math.hypot(px - evX, pz - evZ);
    fleeing = true;
  }

  if (nextTime <= 0) {
    return {
      event: null,
      status: 'expired',
      completed: false,
      expired: true,
      progress: Math.min(1, progress / targetProgress),
      distance: Math.round(dist),
      rewardCash: 0,
      fleeing: false,
      title: event.title,
      type: event.type,
      message: `⏰ Sự kiện ${event.title} đã kết thúc!`,
    };
  }

  return {
    event: {
      ...event,
      x: evX,
      z: evZ,
      yaw: evYaw,
      timeLeft: nextTime,
      progress,
    },
    status: 'active',
    completed: false,
    expired: false,
    progress: Math.min(1, progress / targetProgress),
    distance: Math.round(dist),
    rewardCash: 0,
    fleeing,
    title: event.title,
    type: event.type,
    message: '',
  };
}

// === 4. MEOGRAM PHOTO POST FACTORY ===

export const PHOTO_FILTERS = ['none', 'sunset', 'neon', 'retro'];

const PHOTO_FILTER_LABELS = {
  none: '✨ Gốc',
  sunset: '🌅 Hoàng hôn',
  neon: '🌈 Neon',
  retro: '🎞️ Cổ điển',
};

const PHOTO_FILTER_CAPTIONS = {
  none: 'Dạo phố rực nắng tại',
  sunset: 'Bắt trọn hoàng hôn pastel tại',
  neon: 'Săn ánh đèn neon lung linh ở',
  retro: 'Góc ảnh hoài niệm sáp màu tại',
};

const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpeg|webp);base64,/i;

export function createPhotoPost({
  districtName = 'Trung Tâm Mèowami',
  filter = 'none',
  imageDataUrl = '',
  timeLabel = '☀️ Ngày',
  caption = '',
  id = '',
  nowMs,
} = {}) {
  const safeFilter = PHOTO_FILTERS.includes(filter) ? filter : 'none';
  const cleanDistrict = String(districtName || 'Trung Tâm Mèowami').trim() || 'Trung Tâm Mèowami';
  const cleanTime = String(timeLabel || '☀️ Ngày').trim() || '☀️ Ngày';
  const createdAt = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  const safeId = id || `photo-${createdAt.toString(36)}-${Math.floor(Math.random() * 1000).toString(36)}`;
  const finalCaption = String(caption || '').trim() || `${PHOTO_FILTER_CAPTIONS[safeFilter]} ${cleanDistrict}! 📸`;
  const cleanImage = typeof imageDataUrl === 'string' && SAFE_IMAGE_DATA_URL_RE.test(imageDataUrl) ? imageDataUrl : '';

  return {
    id: safeId,
    districtName: cleanDistrict,
    filter: safeFilter,
    filterLabel: PHOTO_FILTER_LABELS[safeFilter],
    imageDataUrl: cleanImage,
    timeLabel: cleanTime,
    caption: finalCaption,
    likes: 18 + (cleanDistrict.length * 3) % 45,
    tags: ['#Meowami', '#ButSap3D', `#${safeFilter === 'none' ? 'CheckIn' : safeFilter}`],
    createdAt,
  };
}

// === 5. BÓNG ĐÁ SÂN VẬN ĐỘNG MÈOWAMI (STADIUM SOCCER MINI-GAME) ===

/** V_58: cash for one goal (a guest by the pitch gets it too). */
export const SOCCER_GOAL_REWARD = 50;

export const SOCCER_PITCH = {
  cx: 56,
  cz: 180,
  minX: 40,
  maxX: 72,
  minZ: 170,
  maxZ: 190,
  goalHalfZ: 2.9,
  radius: 0.65,
};

export function createSoccerState() {
  return {
    x: SOCCER_PITCH.cx,
    y: SOCCER_PITCH.radius,
    z: SOCCER_PITCH.cz,
    vx: 0,
    vz: 0,
    goals: 0,
    celebrateTimer: 0,
  };
}

export function stepSoccerBall(state, kickers = [], dt = 0.016) {
  const base = state || createSoccerState();
  const step = Math.max(0, Math.min(Number(dt) || 0, 0.05));
  let x = base.x ?? SOCCER_PITCH.cx;
  let z = base.z ?? SOCCER_PITCH.cz;
  let vx = base.vx || 0;
  let vz = base.vz || 0;
  let goals = base.goals || 0;
  let celebrateTimer = Math.max(0, (base.celebrateTimer || 0) - step);
  let kicked = false;

  if (celebrateTimer <= 0 && Array.isArray(kickers)) {
    for (const k of kickers) {
      if (!k) continue;
      const kx = k.x || 0;
      const kz = k.z || 0;
      const kRad = k.radius || 0.72;
      const minD = kRad + SOCCER_PITCH.radius;
      const dx = x - kx;
      const dz = z - kz;
      const d = Math.hypot(dx, dz);
      if (d < minD) {
        const nx = d > 1e-4 ? dx / d : 1;
        const nz = d > 1e-4 ? dz / d : 0;
        const kSpeed = Math.hypot(k.vx || 0, k.vz || 0);
        const kickPower = Math.max(10.5, Math.min(26, kSpeed * 1.35 + 8.5));
        vx = nx * kickPower + (k.vx || 0) * 0.35;
        vz = nz * kickPower + (k.vz || 0) * 0.35;
        x = kx + nx * (minD + 0.08);
        z = kz + nz * (minD + 0.08);
        kicked = true;
      }
    }
  }

  x += vx * step;
  z += vz * step;
  const drag = Math.pow(0.96, step * 60);
  vx *= drag;
  vz *= drag;
  if (Math.hypot(vx, vz) < 0.05) {
    vx = 0;
    vz = 0;
  }

  // Giữ bóng bật lại ở hai biên dọc Z
  if (z < SOCCER_PITCH.minZ + SOCCER_PITCH.radius) {
    z = SOCCER_PITCH.minZ + SOCCER_PITCH.radius;
    vz = Math.abs(vz) * 0.75;
  } else if (z > SOCCER_PITCH.maxZ - SOCCER_PITCH.radius) {
    z = SOCCER_PITCH.maxZ - SOCCER_PITCH.radius;
    vz = -Math.abs(vz) * 0.75;
  }

  const inGoalMouth = Math.abs(z - SOCCER_PITCH.cz) <= SOCCER_PITCH.goalHalfZ;
  if (inGoalMouth && celebrateTimer <= 0 && (x <= SOCCER_PITCH.minX + 0.4 || x >= SOCCER_PITCH.maxX - 0.4)) {
    const side = x < SOCCER_PITCH.cx ? 'west' : 'east';
    goals += 1;
    const next = {
      x: SOCCER_PITCH.cx,
      y: SOCCER_PITCH.radius,
      z: SOCCER_PITCH.cz,
      vx: 0,
      vz: 0,
      goals,
      celebrateTimer: 1.6,
    };
    return { state: next, kicked, scored: true, side, goals, rewardCash: SOCCER_GOAL_REWARD };
  }

  // Bật lại ở đường biên ngang ngoài khung thành
  if (x < SOCCER_PITCH.minX + SOCCER_PITCH.radius) {
    x = SOCCER_PITCH.minX + SOCCER_PITCH.radius;
    vx = Math.abs(vx) * 0.75;
  } else if (x > SOCCER_PITCH.maxX - SOCCER_PITCH.radius) {
    x = SOCCER_PITCH.maxX - SOCCER_PITCH.radius;
    vx = -Math.abs(vx) * 0.75;
  }

  return {
    state: {
      x,
      y: SOCCER_PITCH.radius,
      z,
      vx,
      vz,
      goals,
      celebrateTimer,
    },
    kicked,
    scored: false,
    side: null,
    goals,
    rewardCash: 0,
  };
}
