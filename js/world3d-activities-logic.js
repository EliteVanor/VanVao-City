// Quy tắc thuần túy cho các hoạt động thư giãn tại Thành Phố Mèowami 3D:
// Câu cá, bắt bướm & đom đóm, bóng bay quà tặng, tham quan 4 công trình ngắm cảnh,
// thú cưng sáp màu đi theo, dịch chuyển nhanh 8 khu vực, và Sổ Tay Sinh Vật (Critterpedia).
// Không phụ thuộc DOM hay Three.js để chạy unit test độc lập.

import { WORLD, clampToWorld, isWaterPoint } from './world3d-logic.js?v=124';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  return ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}

function lerpYaw(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
}

function pickWeighted(items, weightFn, rand) {
  let total = 0;
  for (let i = 0; i < items.length; i++) total += Math.max(0.01, weightFn(items[i]));
  let r = clamp(rand(), 0, 0.999999) * total;
  for (let i = 0; i < items.length; i++) {
    r -= Math.max(0.01, weightFn(items[i]));
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

// === 1. CÂU CÁ THƯ GIÃN MÈOWAMI (8 ĐIỂM CÂU & 20 LOÀI THỦY SINH BÚT SÁP) ===

export const FISHING_SPOTS = [
  {
    id: 'pier-east',
    x: 234,
    y: 0,
    z: 4.5,
    castX: 234,
    castZ: 14,
    zone: 'ocean',
    name: 'Cầu Gỗ Đảo Mèo Con',
  },
  {
    id: 'beach-north',
    x: 202,
    y: 0,
    z: -86,
    castX: 214,
    castZ: -86,
    zone: 'ocean',
    name: 'Bờ Biển Giải Trí',
  },
  {
    id: 'island-south',
    x: 344,
    y: 0,
    z: 86,
    castX: 358,
    castZ: 86,
    zone: 'ocean',
    name: 'Mũi Đảo Nam Mèo Con',
  },
  {
    id: 'port-dock',
    x: 288,
    y: 0,
    z: 162,
    castX: 302,
    castZ: 162,
    zone: 'ocean',
    name: 'Cầu Cảng Mèowami',
  },
  {
    id: 'park-fountain',
    x: 56,
    y: 0,
    z: 46.5,
    castX: 56,
    castZ: 54,
    zone: 'park',
    name: 'Hồ Đài Phun Nước',
  },
  {
    id: 'swamp-dock',
    x: -136,
    y: 0,
    z: 135,
    castX: -126,
    castZ: 148,
    zone: 'swamp',
    name: 'Bến Gỗ Đầm Lầy',
  },
  {
    id: 'hoan-kiem-shore',
    x: -144,
    y: 0,
    z: 404,
    castX: -158,
    castZ: 404,
    zone: 'park',
    name: 'Bờ Đông Hồ Hoàn Kiếm',
  },
  {
    id: 'ha-long-dock',
    x: 302,
    y: 0,
    z: 454,
    castX: 302,
    castZ: 474,
    zone: 'ocean',
    name: 'Cầu Tàu Vịnh Hạ Long',
  },
];

export const FISH_SPECIES = [
  {
    id: 'ca-duoi-but-sap',
    name: 'Cá Đuối Bút Sáp',
    emoji: '🐟',
    zones: ['ocean'],
    times: ['day', 'sunset', 'night'],
    rarity: 'common',
    minCm: 26,
    maxCm: 58,
    reward: 42,
    quip: 'Vây lấp lánh như nét tô bút sáp xanh dương!',
  },
  {
    id: 'cua-cam-bien',
    name: 'Cua Cam Bãi Biển',
    emoji: '🦀',
    zones: ['ocean'],
    times: ['day', 'sunset'],
    rarity: 'common',
    minCm: 14,
    maxCm: 28,
    reward: 38,
    quip: 'Càng kẹp vui tính hay bò ngang trên cát vàng!',
  },
  {
    id: 'tom-hong-meo',
    name: 'Tôm Hồng Mèo Vàng',
    emoji: '🦐',
    zones: ['ocean', 'park'],
    times: ['day', 'sunset', 'night'],
    rarity: 'common',
    minCm: 12,
    maxCm: 25,
    reward: 40,
    quip: 'Râu cong tít, nhảy tanh tách cực dễ thương!',
  },
  {
    id: 'ca-noc-phong',
    name: 'Cá Nóc Phồng Má',
    emoji: '🐡',
    zones: ['ocean'],
    times: ['day', 'sunset'],
    rarity: 'uncommon',
    minCm: 22,
    maxCm: 44,
    reward: 78,
    quip: 'Giật mình là phồng tròn xoe như quả bóng sáp!',
  },
  {
    id: 'ca-he-san-ho',
    name: 'Cá Hề San Hô',
    emoji: '🐠',
    zones: ['ocean', 'park'],
    times: ['day', 'sunset', 'night'],
    rarity: 'uncommon',
    minCm: 16,
    maxCm: 34,
    reward: 74,
    quip: 'Áo sọc cam trắng nổi bật nhất vịnh Mèowami!',
  },
  {
    id: 'bach-tuoc-tim',
    name: 'Bạch Tuộc Tím Pastel',
    emoji: '🐙',
    zones: ['ocean'],
    times: ['sunset', 'night'],
    rarity: 'uncommon',
    minCm: 45,
    maxCm: 92,
    reward: 90,
    quip: 'Tám chiếc xúc tu mềm mại thích nghe nhạc chill!',
  },
  {
    id: 'muc-den-neon',
    name: 'Mực Đèn Neon',
    emoji: '🦑',
    zones: ['ocean'],
    times: ['night'],
    rarity: 'rare',
    minCm: 50,
    maxCm: 112,
    reward: 150,
    quip: 'Phát sáng rực rỡ dưới làn nước đêm Đảo Đôi!',
  },
  {
    id: 'ca-heo-cau-vong',
    name: 'Cá Heo Cầu Vồng',
    emoji: '🐬',
    zones: ['ocean'],
    times: ['day', 'sunset'],
    rarity: 'rare',
    minCm: 140,
    maxCm: 225,
    reward: 180,
    quip: 'Nhảy vòng qua cầu gỗ rồi vẫy đuôi chào bạn!',
  },
  {
    id: 'ca-map-meowami',
    name: 'Cá Mập Sáp Mèowami',
    emoji: '🦈',
    zones: ['ocean'],
    times: ['day', 'sunset', 'night'],
    rarity: 'legendary',
    minCm: 210,
    maxCm: 345,
    reward: 320,
    quip: 'Huyền thoại đại dương với vây lưng bút sáp khổng lồ!',
  },
  {
    id: 'ca-chep-dai-phun',
    name: 'Cá Chép Đài Phun',
    emoji: '🎏',
    zones: ['park'],
    times: ['day', 'sunset', 'night'],
    rarity: 'common',
    minCm: 20,
    maxCm: 48,
    reward: 44,
    quip: 'Bơi tung tăng giữa làn nước mát Công Viên Bút Sáp!',
  },
  {
    id: 'rua-xanh-cong-vien',
    name: 'Rùa Xanh Mai Hoa',
    emoji: '🐢',
    zones: ['park', 'swamp'],
    times: ['day', 'sunset', 'night'],
    rarity: 'uncommon',
    minCm: 26,
    maxCm: 54,
    reward: 84,
    quip: 'Chậm rãi phơi nắng nhưng kéo cần cực chắc tay!',
  },
  {
    id: 'ca-tre-dam-lay',
    name: 'Cá Trê Râu Xanh',
    emoji: '🐟',
    zones: ['swamp'],
    times: ['day', 'sunset', 'night'],
    rarity: 'common',
    minCm: 36,
    maxCm: 76,
    reward: 48,
    quip: 'Râu dài ngoáy tít trong làn nước rêu xanh đầm lầy!',
  },
  {
    id: 'tom-hum-reu',
    name: 'Tôm Hùm Rêu Xanh',
    emoji: '🦞',
    zones: ['swamp', 'park', 'ocean'],
    times: ['day', 'sunset', 'night'],
    rarity: 'rare',
    minCm: 30,
    maxCm: 64,
    reward: 145,
    quip: 'Vỏ bóng loáng màu ngọc bích, càng to như cái kẹp giấy!',
  },
  {
    id: 'ca-sau-ti-hon',
    name: 'Bé Cá Sấu Sáp Vàng',
    emoji: '🐊',
    zones: ['swamp'],
    times: ['day', 'sunset', 'night'],
    rarity: 'legendary',
    minCm: 95,
    maxCm: 165,
    reward: 295,
    quip: 'Thủ lĩnh tí hon đáng yêu nhất Đầm Lầy Cá Sấu Xanh!',
  },
  // V_74: six more, most of them at night
  {
    id: 'sua-dom-dom', name: 'Sứa Đom Đóm', emoji: '🪼', zones: ['ocean'], times: ['sunset', 'night'], rarity: 'uncommon',
    minCm: 18, maxCm: 60, reward: 86, quip: 'Trong veo, bật đèn là biết đường về!',
  },
  {
    id: 'ca-long-den', name: 'Cá Lồng Đèn', emoji: '🏮', zones: ['ocean'], times: ['night'], rarity: 'rare',
    minCm: 24, maxCm: 70, reward: 165, quip: 'Tự mang đèn đi chơi, khỏi sợ tối!',
  },
  {
    id: 'oc-tien', name: 'Ốc Tiên Hoàng Hôn', emoji: '🐚', zones: ['ocean'], times: ['sunset'], rarity: 'rare',
    minCm: 10, maxCm: 26, reward: 155, quip: 'Áp tai vào nghe được cả tiếng còi xe!',
  },
  {
    id: 'ech-anh-trang', name: 'Ếch Ánh Trăng', emoji: '🐸', zones: ['swamp', 'park'], times: ['night'], rarity: 'uncommon',
    minCm: 12, maxCm: 30, reward: 82, quip: 'Kêu to hơn cả loa kẹo kéo!',
  },
  {
    id: 'luon-dien', name: 'Lươn Điện Đầm Lầy', emoji: '⚡', zones: ['swamp'], times: ['night'], rarity: 'rare',
    minCm: 60, maxCm: 140, reward: 170, quip: 'Sạc được điện thoại, nhưng đừng thử!',
  },
  {
    id: 'rong-nuoc', name: 'Rồng Nước Hồ Gươm', emoji: '🐉', zones: ['park'], times: ['night'], rarity: 'legendary',
    minCm: 180, maxCm: 320, reward: 340, quip: 'Lên mượn thanh gươm rồi quên trả!',
  },
];

const RARITY_WEIGHTS = {
  common: 55,
  uncommon: 28,
  rare: 13,
  legendary: 4,
};

const FISHING_BITE_WINDOW_SEC = 2.3;
const FISHING_WAIT_MIN_SEC = 1.6;
const FISHING_WAIT_MAX_SEC = 3.8;

function withStateAlias(obj) {
  const snapshot = { ...obj };
  Object.defineProperty(obj, 'state', {
    value: snapshot,
    enumerable: false,
    configurable: true,
  });
  return obj;
}

export function createFishingState() {
  return {
    phase: 'idle',
    spot: null,
    waitTimer: 0,
    biteTimer: 0,
    timeMode: 'day',
    lastCatch: null,
    catchesCount: 0,
    event: null,
  };
}

export function findNearestFishingSpot(px, pz, py = 0, maxDist = 5.5) {
  let best = null;
  let bestD = maxDist;
  for (const spot of FISHING_SPOTS) {
    if (Math.abs((py || 0) - (spot.y || 0)) > 4.0) continue;
    const d = Math.hypot((spot.x || 0) - px, (spot.z || 0) - pz);
    if (d <= bestD) {
      bestD = d;
      best = spot;
    }
  }
  return best;
}

export function castFishingLine(state, spot, timeMode = 'day', rand = Math.random) {
  const cur = state?.phase ? state : (state?.state || createFishingState());
  if (!spot || cur.phase !== 'idle') return cur;
  const r = clamp(typeof rand === 'function' ? rand() : Math.random(), 0, 1);
  const waitTimer = Number(
    (FISHING_WAIT_MIN_SEC + r * (FISHING_WAIT_MAX_SEC - FISHING_WAIT_MIN_SEC)).toFixed(3),
  );
  return {
    ...cur,
    phase: 'waiting',
    spot,
    waitTimer,
    biteTimer: 0,
    timeMode: timeMode || 'day',
    event: 'cast',
  };
}

export function stepFishing(state, dt = 0.016, rand = Math.random, { biteS = 0 } = {}) {
  const cur = state?.phase ? state : (state?.state || createFishingState());
  const step = Math.max(0, Number(dt) || 0);
  if (cur.phase === 'waiting') {
    const nextWait = cur.waitTimer - step;
    if (nextWait <= 0) {
      return withStateAlias({
        ...cur,
        phase: 'bite',
        waitTimer: 0,
        biteTimer: FISHING_BITE_WINDOW_SEC + biteS,
        event: 'bite',
      });
    }
    return withStateAlias({
      ...cur,
      waitTimer: nextWait,
      event: null,
    });
  }

  if (cur.phase === 'bite') {
    const nextBite = cur.biteTimer - step;
    if (nextBite <= 0) {
      return withStateAlias({
        ...cur,
        phase: 'idle',
        spot: null,
        waitTimer: 0,
        biteTimer: 0,
        event: 'escaped',
      });
    }
    return withStateAlias({
      ...cur,
      biteTimer: nextBite,
      event: null,
    });
  }

  return withStateAlias({
    ...cur,
    event: null,
  });
}

/** `luck` (V_74, from the rod) multiplies the chance of rare and legendary fish. */
function pickFishForSpot(spot, timeMode = 'day', rand = Math.random, luck = 1) {
  const zone = spot?.zone || 'ocean';
  const mode = timeMode || 'day';
  let pool = FISH_SPECIES.filter((f) => f.zones.includes(zone) && f.times.includes(mode));
  if (!pool.length) {
    pool = FISH_SPECIES.filter((f) => f.zones.includes(zone));
  }
  if (!pool.length) pool = FISH_SPECIES;
  return pickWeighted(pool, (f) => (RARITY_WEIGHTS[f.rarity] || 20) * (f.rarity === 'rare' || f.rarity === 'legendary' ? luck : 1), rand);
}

export function reelFishing(state, timeMode = 'day', rand = Math.random, { luck = 1 } = {}) {
  const cur = state?.phase ? state : (state?.state || createFishingState());
  const rFn = typeof rand === 'function' ? rand : Math.random;

  if (cur.phase === 'waiting') {
    const idleState = {
      ...cur,
      phase: 'idle',
      spot: null,
      waitTimer: 0,
      biteTimer: 0,
      event: 'early',
    };
    return {
      ok: false,
      event: 'early',
      fish: null,
      sizeCm: 0,
      reward: 0,
      state: idleState,
    };
  }

  if (cur.phase === 'bite' && cur.biteTimer > 0) {
    const fish = pickFishForSpot(cur.spot, timeMode || cur.timeMode || 'day', rFn, luck);
    const span = Math.max(1, fish.maxCm - fish.minCm);
    const sizeCm = Math.round(fish.minCm + clamp(rFn(), 0, 1) * span);
    const reward = fish.reward;
    const nextIdle = {
      ...cur,
      phase: 'idle',
      spot: null,
      waitTimer: 0,
      biteTimer: 0,
      lastCatch: { fish, sizeCm, reward },
      catchesCount: (cur.catchesCount || 0) + 1,
      event: 'caught',
    };
    return {
      ok: true,
      event: 'caught',
      fish,
      sizeCm,
      reward,
      state: nextIdle,
    };
  }

  const idleState = {
    ...cur,
    phase: 'idle',
    spot: null,
    waitTimer: 0,
    biteTimer: 0,
    event: 'escaped',
  };
  return {
    ok: false,
    event: 'escaped',
    fish: null,
    sizeCm: 0,
    reward: 0,
    state: idleState,
  };
}

export function cancelFishing(state) {
  const cur = state?.phase ? state : (state?.state || createFishingState());
  return {
    ...cur,
    phase: 'idle',
    spot: null,
    waitTimer: 0,
    biteTimer: 0,
    fight: null,
    event: null,
  };
}

// === 2. BẮT BƯỚM & ĐOM ĐÓM (10 LOÀI & 18 CÁ THỂ TẠI 6 VÙNG SINH THÁI) ===

export const CRITTER_SPECIES = [
  {
    id: 'buom-vang-nang',
    name: 'Bướm Vàng Nắng',
    emoji: '🦋',
    times: ['day', 'sunset'],
    color: '#ffe14d',
    reward: 36,
    isNight: false,
  },
  {
    id: 'buom-hong-dao',
    name: 'Bướm Hồng Hoa Đào',
    emoji: '🦋',
    times: ['day', 'sunset'],
    color: '#ff7eb6',
    reward: 42,
    isNight: false,
  },
  {
    id: 'buom-xanh-bien',
    name: 'Bướm Xanh Biển Vàng',
    emoji: '🦋',
    times: ['day', 'sunset'],
    color: '#4df5ff',
    reward: 48,
    isNight: false,
  },
  {
    id: 'buom-tim-pastel',
    name: 'Bướm Tím Oải Hương',
    emoji: '🦋',
    times: ['day', 'sunset'],
    color: '#b892ff',
    reward: 52,
    isNight: false,
  },
  {
    id: 'buom-cam-hoang-hon',
    name: 'Bướm Cam Hoàng Hôn',
    emoji: '🦋',
    times: ['day', 'sunset'],
    color: '#ff944d',
    reward: 62,
    isNight: false,
  },
  {
    id: 'buom-cau-vong',
    name: 'Bướm Cầu Vồng Mèowami',
    emoji: '🦋',
    times: ['day', 'sunset'],
    color: '#7cff6b',
    reward: 85,
    isNight: false,
  },
  {
    id: 'dom-dom-vang',
    name: 'Đom Đóm Vàng Đêm',
    emoji: '✨',
    times: ['sunset', 'night'],
    color: '#ffe866',
    reward: 58,
    isNight: true,
  },
  {
    id: 'dom-dom-bac-ha',
    name: 'Đom Đóm Bạc Hà',
    emoji: '✨',
    times: ['night'],
    color: '#7ce8c8',
    reward: 68,
    isNight: true,
  },
  {
    id: 'ngai-trang-neon',
    name: 'Ngài Trăng Neon',
    emoji: '🌙',
    times: ['night'],
    color: '#d580ff',
    reward: 92,
    isNight: true,
  },
  {
    id: 'ngai-sao-bang',
    name: 'Ngài Sao Băng Hoàng Gia',
    emoji: '🌟',
    times: ['night'],
    color: '#4df5ff',
    reward: 125,
    isNight: true,
  },
];

// 18 vị trí an toàn tuyệt đối (không nước, không va chạm 180 tòa nhà) trải khắp Công Viên, Bãi Biển, Đảo Đôi, Đồi Hoàng Hôn, Phố Sắc Màu & Đầm Lầy
const CRITTER_SPAWN_POINTS = [
  // Công Viên Bút Sáp (3)
  { x: 40, z: 44, region: 'park', speciesId: 'buom-vang-nang' },
  { x: 72, z: 44, region: 'park', speciesId: 'buom-hong-dao' },
  { x: 44, z: 68, region: 'park', speciesId: 'dom-dom-vang' },
  // Bãi Biển Mèo Vàng (3)
  { x: 188, z: -68, region: 'beach', speciesId: 'buom-xanh-bien' },
  { x: 190, z: 12, region: 'beach', speciesId: 'buom-cau-vong' },
  { x: 188, z: 54, region: 'beach', speciesId: 'dom-dom-bac-ha' },
  // Đảo Đôi Mèo Con (3)
  { x: 284, z: -18, region: 'islands', speciesId: 'buom-vang-nang' },
  { x: 312, z: -16, region: 'islands', speciesId: 'buom-tim-pastel' },
  { x: 296, z: 94, region: 'islands', speciesId: 'ngai-sao-bang' },
  // Đồi Hoàng Hôn (3)
  { x: -256, z: -4, region: 'sunset-hills', speciesId: 'buom-cam-hoang-hon' },
  { x: -238, z: 10, region: 'sunset-hills', speciesId: 'buom-hong-dao' },
  { x: -264, z: 50, region: 'sunset-hills', speciesId: 'ngai-trang-neon' },
  // Phố Sắc Màu Bút Sáp (3)
  { x: -56, z: -56, region: 'colorful-street', speciesId: 'buom-tim-pastel' },
  { x: -56, z: 36, region: 'colorful-street', speciesId: 'buom-xanh-bien' },
  { x: -168, z: -4, region: 'colorful-street', speciesId: 'dom-dom-vang' },
  // Đầm Lầy Cá Sấu Xanh (3)
  { x: -146, z: 131, region: 'swamp', speciesId: 'buom-cau-vong' },
  { x: -116, z: 145, region: 'swamp', speciesId: 'dom-dom-bac-ha' },
  { x: -116, z: 185, region: 'swamp', speciesId: 'buom-cam-hoang-hon' },
];

const CRITTER_BY_ID = new Map(CRITTER_SPECIES.map((s) => [s.id, s]));

export function spawnCritters(timeMode = 'day') {
  const mode = timeMode || 'day';
  return CRITTER_SPAWN_POINTS.map((pt, idx) => {
    const sp = CRITTER_BY_ID.get(pt.speciesId) || CRITTER_SPECIES[idx % CRITTER_SPECIES.length];
    const phase = idx * 0.93;
    const baseY = 1.35 + (idx % 3) * 0.28;
    return {
      id: `critter-${idx + 1}`,
      speciesId: sp.id,
      name: sp.name,
      emoji: sp.emoji,
      color: sp.color,
      reward: sp.reward,
      times: sp.times,
      isNight: sp.isNight,
      region: pt.region,
      homeX: pt.x,
      homeY: baseY,
      homeZ: pt.z,
      x: pt.x,
      y: baseY,
      z: pt.z,
      yaw: (idx * 1.1) % (Math.PI * 2),
      phase,
      wingPhase: idx * 0.7,
      caught: false,
      respawnTimer: 0,
      active: sp.times.includes(mode),
    };
  });
}

export function stepCritters(critters = [], dt = 0.016, elapsed = 0, timeMode = 'day') {
  const step = Math.max(0, Number(dt) || 0);
  const t = Number(elapsed) || 0;
  const mode = timeMode || 'day';
  const next = new Array(critters.length);

  for (let i = 0; i < critters.length; i++) {
    const c = critters[i];
    let caught = Boolean(c.caught);
    let respawnTimer = Math.max(0, (c.respawnTimer || 0) - step);
    if (caught && respawnTimer <= 0) {
      caught = false;
      respawnTimer = 0;
    }

    const active = !caught && Array.isArray(c.times) && c.times.includes(mode);
    const orbitA = t * (c.isNight ? 0.9 : 1.15) + (c.phase || 0);
    const rad = c.isNight ? 1.1 : 1.45;
    const nx = c.homeX + Math.cos(orbitA) * rad;
    const nz = c.homeZ + Math.sin(orbitA * 1.4) * (rad * 0.75);
    const ny = (c.homeY || 1.4) + Math.sin(t * 2.6 + (c.phase || 0)) * 0.32;
    const vx = -Math.sin(orbitA) * rad;
    const vz = Math.cos(orbitA * 1.4) * rad * 1.4 * 0.75;
    const yaw = Math.atan2(vx, vz);

    next[i] = {
      ...c,
      x: nx,
      y: ny,
      z: nz,
      yaw,
      wingPhase: (c.wingPhase || 0) + step * (c.isNight ? 10 : 18),
      caught,
      respawnTimer,
      active,
    };
  }
  return next;
}

export function findNearestCritter(px, pz, py = 0, critters = [], maxDist = 3.8) {
  let best = null;
  let bestD = maxDist;
  for (const c of critters) {
    if (!c || c.caught || c.active === false) continue;
    if (Math.abs((py || 0) - (c.y || 0)) > 4.2) continue;
    const d = Math.hypot((c.x || 0) - px, (c.z || 0) - pz);
    if (d <= bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

export function catchCritter(critters = [], id, timeMode = 'day', rand = Math.random) {
  const mode = timeMode || 'day';
  const rFn = typeof rand === 'function' ? rand : Math.random;
  const idx = critters.findIndex((c) => c && c.id === id);
  if (idx === -1) {
    return { ok: false, critter: null, species: null, reward: 0, critters };
  }
  const target = critters[idx];
  if (target.caught || (Array.isArray(target.times) && !target.times.includes(mode))) {
    return { ok: false, critter: null, species: null, reward: 0, critters };
  }

  // Khi hồi sinh sau 18s vẫn giữ đúng nhóm ngày/đêm hoặc chọn ngẫu nhiên loài cùng thời gian
  const matchingPool = CRITTER_SPECIES.filter((s) => s.times.includes(mode));
  const nextSp = matchingPool.length
    ? matchingPool[Math.floor(clamp(rFn(), 0, 0.999999) * matchingPool.length)]
    : (CRITTER_BY_ID.get(target.speciesId) || CRITTER_SPECIES[0]);

  const caughtCopy = { ...target };
  const species = CRITTER_BY_ID.get(target.speciesId) || nextSp;
  const nextCritters = critters.map((c, i) => (
    i === idx
      ? {
          ...c,
          caught: true,
          active: false,
          respawnTimer: 18,
        }
      : c
  ));

  return {
    ok: true,
    critter: caughtCopy,
    species,
    reward: target.reward || species.reward,
    critters: nextCritters,
  };
}

// === 3. BÓNG BAY QUÀ TẶNG TRÊN KHÔNG ===

const BALLOON_COLORS = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b', '#ff944d', '#b892ff'];

export function createPresentBalloonState() {
  return {
    active: false,
    balloon: null,
    spawnCooldown: 20,
    poppedCount: 0,
    totalRewards: 0,
  };
}

export function spawnPresentBalloon(anchorPos = { x: 0, y: 0, z: 14 }, rand = Math.random, prevState = null) {
  const rFn = typeof rand === 'function' ? rand : Math.random;
  const ax = anchorPos?.x ?? 0;
  const az = anchorPos?.z ?? 14;
  const angle = rFn() * Math.PI * 2;
  const spawnDist = 18 + rFn() * 14;
  const rawX = ax + Math.cos(angle) * spawnDist;
  const rawZ = az + Math.sin(angle) * spawnDist;
  const clamped = clampToWorld(rawX, rawZ, 2.0, { allowWater: true });

  // Bay ngang qua gần vị trí người chơi ở tầm cao vừa đủ để nhảy hoặc ném bóng nước đập vỡ
  const crossAngle = angle + Math.PI + (rFn() - 0.5) * 0.45;
  const speed = 2.6 + rFn() * 1.4;
  const baseY = 4.6 + rFn() * 1.8;
  const colorIdx = Math.floor(clamp(rFn(), 0, 0.999999) * BALLOON_COLORS.length);
  const giftColor = BALLOON_COLORS[(colorIdx + 2) % BALLOON_COLORS.length];
  const reward = 80 + Math.floor(clamp(rFn(), 0, 0.999999) * 5) * 30;

  return {
    active: true,
    balloon: {
      id: `pballoon-${Math.floor(rFn() * 1e6).toString(36)}`,
      x: clamped.x,
      y: baseY,
      baseY,
      z: clamped.z,
      vx: Math.cos(crossAngle) * speed,
      vz: Math.sin(crossAngle) * speed,
      bobPhase: rFn() * Math.PI * 2,
      color: BALLOON_COLORS[colorIdx],
      giftColor,
      reward,
      life: 45,
      maxLife: 45,
    },
    spawnCooldown: 0,
    poppedCount: prevState?.poppedCount || 0,
    totalRewards: prevState?.totalRewards || 0,
  };
}

export function stepPresentBalloon(state, dt = 0.016) {
  const cur = state || createPresentBalloonState();
  const step = Math.max(0, Number(dt) || 0);
  if (!cur.active || !cur.balloon) {
    return {
      ...cur,
      active: false,
      balloon: null,
      spawnCooldown: Math.max(0, (cur.spawnCooldown || 0) - step),
    };
  }

  const b = cur.balloon;
  // V_21: while someone stands in its ground ring, the balloon hovers almost still.
  const drift = (b.hold || 0) > 0 ? BALLOON_GROUND_POP.slowFactor : 1;
  const nx = b.x + b.vx * step * drift;
  const nz = b.z + b.vz * step * drift;
  const nextLife = b.life - step;
  const bobPhase = (b.bobPhase || 0) + step * 2.4;
  const ny = b.baseY + Math.sin(bobPhase) * 0.45;

  const outOfBounds =
    nx < WORLD.minX - 24 ||
    nx > WORLD.oceanMaxX + 24 ||
    nz < WORLD.minZ - 24 ||
    nz > WORLD.maxZ + 24;

  if (nextLife <= 0 || outOfBounds) {
    return {
      ...cur,
      active: false,
      balloon: null,
      spawnCooldown: 24,
    };
  }

  return {
    ...cur,
    balloon: {
      ...b,
      x: nx,
      y: ny,
      z: nz,
      bobPhase,
      life: nextLife,
    },
  };
}

/**
 * V_21: pop the gift balloon on foot. Stand inside the pink ring under it for `holdS` seconds
 * (it drifts slowly while you do). Stepping out drains the progress again. A plain jump can't
 * reach the balloon (it flies at 4.6–6.4 m, a jump peaks near 2 m), so this is the on-foot way.
 */
export const BALLOON_GROUND_POP = { radius: 2.6, holdS: 1.0, drainPerS: 1.6, maxFeetY: 1.6, slowFactor: 0.2 };

/** Advance the stand-in-the-ring timer. Returns the new state, the progress 0..1 and whether it popped. */
export function stepBalloonGroundHold(state, player, dt = 0.016, rules = BALLOON_GROUND_POP) {
  const cur = state || createPresentBalloonState();
  if (!cur.active || !cur.balloon || !player) return { state: cur, progress: 0, popped: false, reward: 0 };
  const b = cur.balloon;
  const step = Math.max(0, Number(dt) || 0);
  const onFoot = !player.inVehicle && (player.y || 0) <= rules.maxFeetY;
  const inside = onFoot && Math.hypot((player.x ?? 0) - b.x, (player.z ?? 0) - b.z) <= rules.radius;
  const hold = inside ? (b.hold || 0) + step : Math.max(0, (b.hold || 0) - step * rules.drainPerS);
  if (hold >= rules.holdS) {
    const res = tryPopPresentBalloon(cur, { x: b.x, y: b.y, z: b.z }, 1);
    return { state: res.state, progress: 1, popped: res.popped, reward: res.reward };
  }
  return { state: { ...cur, balloon: { ...b, hold } }, progress: hold / rules.holdS, popped: false, reward: 0 };
}

export function tryPopPresentBalloon(state, hitPos, radius = 4.8) {
  const cur = state || createPresentBalloonState();
  if (!cur.active || !cur.balloon || !hitPos) {
    return { popped: false, reward: 0, state: cur };
  }
  const b = cur.balloon;
  const dx = (hitPos.x ?? 0) - b.x;
  const dz = (hitPos.z ?? 0) - b.z;
  const dist = typeof hitPos.y === 'number'
    ? Math.hypot(dx, hitPos.y - b.y, dz)
    : Math.hypot(dx, dz);

  if (dist > radius) {
    return { popped: false, reward: 0, state: cur };
  }

  const reward = b.reward || 100;
  return {
    popped: true,
    reward,
    balloon: b,
    state: {
      ...cur,
      active: false,
      balloon: null,
      spawnCooldown: 28,
      poppedCount: (cur.poppedCount || 0) + 1,
      totalRewards: (cur.totalRewards || 0) + reward,
    },
  };
}

// === 4. CÔNG TRÌNH NGẮM CẢNH CÓ THỂ LÊN NGỒI (4 TRẢI NGHIỆM 360°) ===

export const SCENIC_RIDES = [
  {
    id: 'ferris',
    name: '🎡 Vòng Đu Quay Biển Vàng',
    emoji: '🎡',
    boardPos: { x: 265, y: 0, z: -112 },
    fov: 58,
  },
  {
    id: 'coaster',
    name: '🎢 Tàu Lượn Sáp Màu',
    emoji: '🎢',
    boardPos: { x: 218, y: 0, z: -112 },
    fov: 64,
  },
  {
    id: 'observatory',
    name: '🔭 Kính Thiên Văn Đồi Hoàng Hôn',
    emoji: '🔭',
    boardPos: { x: -252, y: 2.4, z: -77 },
    fov: 36,
  },
  {
    id: 'hot_balloon',
    name: '🎈 Khinh Khí Cầu Mèowami',
    emoji: '🎈',
    boardPos: { x: -238, y: 0, z: 28 },
    fov: 62,
  },
];

// Đường ray Tàu Lượn Sáp Màu khớp 100% với buildRollerCoaster3D() tại world3d.js:572 (232, 0.45, -112)
const COASTER_ORIGIN = { x: 232, y: 0.45, z: -112 };
const COASTER_CONTROL_PTS = [
  [-14, 2.2, 9.0],
  [0, 2.2, 9.0],
  [14, 2.8, 8.6],
  [19.5, 8.2, 2.5],
  [17.5, 15.2, -5.5],
  [10.5, 16.5, -9.0],
  [4.5, 4.2, -9.0],
  [0, 2.4, -9.0],
  [-4.6, 7.2, -8.5],
  [0, 12.2, -7.8],
  [4.6, 7.2, -7.2],
  [0, 2.5, -6.8],
  [-9.5, 3.8, -6.8],
  [-17.0, 6.8, -6.5],
  [-20.5, 3.6, 0.5],
  [-17.5, 2.4, 7.6],
];

function catmullRom1D(p0, p1, p2, p3, t, tension = 0.5) {
  const v0 = tension * (p2 - p0);
  const v1 = tension * (p3 - p1);
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * p1 - 2 * p2 + v0 + v1) * t3 +
    (-3 * p1 + 3 * p2 - 2 * v0 - v1) * t2 +
    v0 * t +
    p1
  );
}

function evalCoasterRaw(tNorm) {
  const pts = COASTER_CONTROL_PTS;
  const l = pts.length;
  const p = ((tNorm % 1) + 1) % 1 * l;
  let intPoint = Math.floor(p);
  let weight = p - intPoint;
  if (weight === 0 && intPoint === l) {
    intPoint = l - 1;
    weight = 1;
  }
  const p0 = pts[((intPoint - 1) % l + l) % l];
  const p1 = pts[intPoint % l];
  const p2 = pts[(intPoint + 1) % l];
  const p3 = pts[(intPoint + 2) % l];
  return {
    x: catmullRom1D(p0[0], p1[0], p2[0], p3[0], weight, 0.5),
    y: catmullRom1D(p0[1], p1[1], p2[1], p3[1], weight, 0.5),
    z: catmullRom1D(p0[2], p1[2], p2[2], p3[2], weight, 0.5),
  };
}

const COASTER_ARC_DIVS = 200;
const COASTER_ARC_LENGTHS = (() => {
  const lengths = new Float64Array(COASTER_ARC_DIVS + 1);
  let prev = evalCoasterRaw(0);
  let sum = 0;
  lengths[0] = 0;
  for (let i = 1; i <= COASTER_ARC_DIVS; i++) {
    const cur = evalCoasterRaw(i / COASTER_ARC_DIVS);
    sum += Math.hypot(cur.x - prev.x, cur.y - prev.y, cur.z - prev.z);
    lengths[i] = sum;
    prev = cur;
  }
  return lengths;
})();

function coasterUtoT(u) {
  const targetLen = (((u % 1) + 1) % 1) * COASTER_ARC_LENGTHS[COASTER_ARC_DIVS];
  let lo = 0;
  let hi = COASTER_ARC_DIVS;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const d = COASTER_ARC_LENGTHS[mid] - targetLen;
    if (d < 0) lo = mid + 1;
    else if (d > 0) hi = mid - 1;
    else {
      hi = mid;
      break;
    }
  }
  const idx = clamp(hi, 0, COASTER_ARC_DIVS - 1);
  const lenBefore = COASTER_ARC_LENGTHS[idx];
  const segLen = COASTER_ARC_LENGTHS[idx + 1] - lenBefore;
  const frac = segLen > 0 ? (targetLen - lenBefore) / segLen : 0;
  return (idx + frac) / COASTER_ARC_DIVS;
}

export function getCoasterTrackPoint(u) {
  const pt = evalCoasterRaw(coasterUtoT(u));
  return {
    x: COASTER_ORIGIN.x + pt.x,
    y: COASTER_ORIGIN.y + pt.y,
    z: COASTER_ORIGIN.z + pt.z,
  };
}

export function getCoasterTrackTangent(u) {
  const t = coasterUtoT(u);
  const delta = 0.0001;
  const a = evalCoasterRaw(t - delta);
  const b = evalCoasterRaw(t + delta);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  return { x: dx / len, y: dy / len, z: dz / len };
}

export function findNearestScenicRide(px, pz, py = 0, maxDist = 5.5) {
  let best = null;
  let bestD = maxDist;
  for (const ride of SCENIC_RIDES) {
    const bp = ride.boardPos;
    if (Math.abs((py || 0) - (bp.y || 0)) > 4.5) continue;
    const d = Math.hypot(bp.x - px, bp.z - pz);
    if (d <= bestD) {
      bestD = d;
      best = ride;
    }
  }
  return best;
}

function makeLookAt(camPos, yaw, pitch, dist = 36) {
  const cp = clamp(pitch, -1.25, 1.25);
  return {
    x: camPos.x + Math.sin(yaw) * Math.cos(cp) * dist,
    y: camPos.y + Math.sin(cp) * dist,
    z: camPos.z + Math.cos(yaw) * Math.cos(cp) * dist,
  };
}

export function computeRidePose(rideId, elapsed = 0, viewYaw = 0, viewPitch = 0) {
  const t = Number(elapsed) || 0;
  const vYaw = Number(viewYaw) || 0;
  const vPitch = Number(viewPitch) || 0;

  if (rideId === 'ferris') {
    // world3d.js:576 -> ferris.group tại (274, 0.45, -112), rotation.y = PI/2, wheel.position.y = 22 -> hub y = 22.45, radius = 15, tốc độ 0.22 rad/s
    // Pod #9 khởi đầu ở đáy vòng quay (a = -PI/2) và quay mượt lên đỉnh y = 37.45m
    const theta = t * 0.22 - Math.PI / 2;
    const seatPos = {
      x: 274,
      y: 22.45 + 15 * Math.sin(theta),
      z: -112 - 15 * Math.cos(theta),
    };
    const camPos = { x: seatPos.x, y: seatPos.y + 0.55, z: seatPos.z };
    const lookAt = makeLookAt(camPos, -Math.PI / 2 + vYaw, -0.14 + vPitch, 36);
    return { camPos, lookAt, seatPos, fov: 58 };
  }

  if (rideId === 'coaster') {
    const u = ((t * 0.085) % 1 + 1) % 1;
    const seatPos = getCoasterTrackPoint(u);
    const tan = getCoasterTrackTangent(u);
    const camPos = { x: seatPos.x, y: seatPos.y + 1.5, z: seatPos.z };
    const baseYaw = Math.atan2(tan.x, tan.z);
    const basePitch = Math.asin(clamp(tan.y, -0.92, 0.92));
    const lookAt = makeLookAt(camPos, baseYaw + vYaw, basePitch + vPitch, 26);
    return { camPos, lookAt, seatPos, fov: 64 };
  }

  if (rideId === 'observatory') {
    const seatPos = { x: -252, y: 16.5, z: -88 };
    const camPos = { x: -252, y: 16.5, z: -88 };
    const lookAt = makeLookAt(camPos, Math.PI * 0.46 + vYaw, -0.05 + vPitch, 80);
    return { camPos, lookAt, seatPos, fov: 36 };
  }

  // 'hot_balloon' (mặc định): cất cánh từ (-238, 2, 28) vươn lên 54m rồi bay vòng qua Đồi Hoàng Hôn & Thành Phố Mèowami
  const safeT = Math.max(0, t);
  const s = clamp(safeT / 12, 0, 1);
  const rise = s * s * (3 - 2 * s);
  const bob = s > 0.9 ? Math.sin((safeT - 10.8) * 0.6) * 0.55 * ((s - 0.9) / 0.1) : 0;
  const ang = safeT * 0.12;
  const seatPos = {
    x: -238 + (1 - Math.cos(ang)) * 105,
    y: 2 + 52 * rise + bob,
    z: 28 + Math.sin(ang) * 95,
  };
  const camPos = { x: seatPos.x, y: seatPos.y + 0.95, z: seatPos.z };
  const lookAt = makeLookAt(camPos, Math.PI * 0.5 + vYaw, -0.2 + vPitch, 60);
  return { camPos, lookAt, seatPos, fov: 62 };
}

// === 5. THÚ CƯNG BÚT SÁP ĐỒNG HÀNH ===

export const PET_CATALOG = [
  { id: 'none', name: 'Không có thú cưng', emoji: '🐾', color: '#cccccc' },
  { id: 'cat', name: '🐱 Mèo Cam', emoji: '🐱', color: '#ff9f43' },
  { id: 'dog', name: '🐶 Cún Nâu', emoji: '🐶', color: '#b57b45' },
  { id: 'duck', name: '🦆 Vịt Vàng', emoji: '🦆', color: '#ffe14d' },
  { id: 'frog', name: '🐸 Ếch Xanh', emoji: '🐸', color: '#6dd56b' },
  { id: 'pig', name: '🐷 Heo Hồng', emoji: '🐷', color: '#ff9ebb' },
];

const PET_BY_ID = new Map(PET_CATALOG.map((p) => [p.id, p]));

export function getPetSpec(petId) {
  return PET_BY_ID.get(petId) || PET_CATALOG[0];
}

/** Where a carried pet sits on the player: on the back while gliding, on the head while swimming. */
export const PET_CARRY_OFFSET = {
  chute: { back: 0.42, up: 1.25 },
  swim: { back: 0.1, up: 0.75 },
};

/**
 * Pet trails behind-right of the player.
 * opts.carry: 'chute' | 'swim' -> the pet holds on to the player instead of walking on air or water.
 * opts.groundAt(x, z): floor height under a point; when the trailing spot is a drop (a roof edge),
 * the pet tucks in right behind the player so it never stands on air.
 */
export function stepPetFollow(petPos, playerPos, playerYaw = 0, dt = 0.016, inVehicle = false, opts = {}) {
  const step = Math.max(0, Number(dt) || 0);
  const px = playerPos?.x ?? 0;
  const py = playerPos?.y ?? 0;
  const pz = playerPos?.z ?? 0;
  const yaw = Number(playerYaw) || 0;

  const carry = !inVehicle && PET_CARRY_OFFSET[opts.carry];
  if (carry) {
    return {
      x: px - Math.sin(yaw) * carry.back,
      y: py + carry.up,
      z: pz - Math.cos(yaw) * carry.back,
      yaw,
      hopPhase: petPos?.hopPhase ?? 0,
      hopY: 0,
      moving: false,
      visible: true,
      carried: opts.carry,
    };
  }

  // Đuổi theo nhẹ phía sau bên phải người chơi (khớp hệ tọa độ getSeatWorldPos)
  let targetX = px - Math.sin(yaw) * 1.65 + Math.cos(yaw) * 1.05;
  let targetZ = pz - Math.cos(yaw) * 1.65 - Math.sin(yaw) * 1.05;
  if (typeof opts.groundAt === 'function' && opts.groundAt(targetX, targetZ) < py - 0.6) {
    targetX = px - Math.sin(yaw) * 0.55;
    targetZ = pz - Math.cos(yaw) * 0.55;
  }
  const targetY = py;

  const curX = petPos?.x ?? targetX;
  const curY = petPos?.y ?? targetY;
  const curZ = petPos?.z ?? targetZ;
  const curYaw = petPos?.yaw ?? yaw;
  const curHop = petPos?.hopPhase ?? 0;

  if (inVehicle) {
    return {
      x: targetX,
      y: targetY,
      z: targetZ,
      yaw,
      hopPhase: curHop,
      hopY: 0,
      moving: false,
      visible: false,
    };
  }

  const dx = targetX - curX;
  const dz = targetZ - curZ;
  const dist = Math.hypot(dx, dz);

  let nextX = curX;
  let nextZ = curZ;
  let nextYaw = curYaw;
  let moving = false;

  if (dist > 28) {
    nextX = targetX;
    nextZ = targetZ;
    nextYaw = yaw;
  } else if (dist > 0.12) {
    const rate = Math.min(1, step * 6.5);
    nextX = curX + dx * rate;
    nextZ = curZ + dz * rate;
    const faceYaw = Math.atan2(dx, dz);
    nextYaw = lerpYaw(curYaw, faceYaw, Math.min(1, step * 10));
    moving = dist > 0.24;
  } else {
    nextYaw = lerpYaw(curYaw, yaw, Math.min(1, step * 6));
  }

  const nextY = petPos?.carried ? targetY : curY + (targetY - curY) * Math.min(1, step * 8.5);
  const hopPhase = wrapAngle(curHop + step * (moving ? 11.5 : 3.4));
  const hopY = moving ? Math.abs(Math.sin(hopPhase)) * 0.28 : Math.abs(Math.sin(hopPhase)) * 0.04;

  return {
    x: nextX,
    y: nextY,
    z: nextZ,
    yaw: nextYaw,
    hopPhase,
    hopY,
    moving,
    visible: true,
  };
}

// === 6. DỊCH CHUYỂN NHANH 8 ĐỊA DANH ĐẸP NHẤT MÈOWAMI ===

export const FAST_TRAVEL_SPOTS = [
  {
    id: 'trung-tam',
    name: '🏙️ Trung Tâm Mèowami',
    district: 'trung-tam',
    x: 0,
    y: 0,
    z: 14,
  },
  {
    id: 'bai-bien',
    name: '🏖️ Bãi Biển Mèo Vàng',
    district: 'bai-bien',
    x: 186,
    y: 0,
    z: -4,
  },
  {
    id: 'ben-giai-tri',
    name: '🎢 Bến Tàu Giải Trí',
    district: 'ben-giai-tri',
    x: 245,
    y: 0,
    z: -124,
  },
  {
    id: 'dao-doi',
    name: '🏝️ Đảo Đôi Mèo Con',
    district: 'dao-doi',
    x: 298,
    y: 0,
    z: -6,
  },
  {
    id: 'doi-hoang-hon',
    name: '🌅 Đồi Hoàng Hôn',
    district: 'doi-hoang-hon',
    x: -242,
    y: 0,
    z: -64,
  },
  {
    id: 'pho-dem',
    name: '🏮 Phố Đêm Đèn Lồng',
    district: 'pho-dem',
    x: 56,
    y: 0,
    z: -152,
  },
  {
    id: 'san-bay',
    name: '✈️ Sân Bay Meo Air',
    district: 'san-bay',
    x: -30,
    y: 0,
    z: -260,
  },
  {
    id: 'dam-lay',
    name: '🐊 Đầm Lầy Cá Sấu Xanh',
    district: 'dam-lay',
    x: -142,
    y: 0,
    z: 132,
  },
  {
    id: 'ha-noi',
    name: '🐢 Hồ Gươm & Phố Cổ Hà Nội',
    district: 'ha-noi',
    x: -144,
    y: 0,
    z: 392,
  },
  {
    id: 'hue-hoi-an',
    name: '🏯 Ngọ Môn Huế & Hội An',
    district: 'hue-hoi-an',
    x: -56,
    y: 0,
    z: 354,
  },
  {
    id: 'sai-gon',
    name: '🏙️ Chợ Bến Thành Sài Gòn',
    district: 'sai-gon',
    x: 56,
    y: 0,
    z: 422,
  },
  {
    id: 'ha-long',
    name: '🐉 Cầu Vàng & Vịnh Hạ Long',
    district: 'ha-long',
    x: 192,
    y: 0,
    z: 400,
  },
];

export const FIREWORK_STAND_POS = {
  x: 198,
  y: 0,
  z: -64,
  name: '🎆 Trạm Pháo Hoa Bãi Biển',
};

// === 7. SỔ TAY SINH VẬT (CRITTERPEDIA) & CỘT MỐC PHỤ KIỆN ===

export const COLLECTION_ACCESSORIES = [
  { at: 4, accessory: 'butterfly_crown', name: '🦋 Vương Miện Bướm' },
  { at: 10, accessory: 'star_wings', name: '✨ Cánh Sao Sáp' },
];

/** V_62: a saved count: a finite whole number of 0 or more (1e999 parses as Infinity). */
function savedTally(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1e6, Math.floor(n))) : 0;
}

export function createCollectionState(saved = null) {
  // V_62: only real species ids count (junk keys unlocked the milestone accessories).
  const fishIds = new Set(FISH_SPECIES.map((s) => s.id));
  const critterIds = new Set(CRITTER_SPECIES.map((s) => s.id));
  const accIds = new Set(COLLECTION_ACCESSORIES.map((m) => m.accessory));
  const fish = {};
  if (saved?.fish && typeof saved.fish === 'object') {
    for (const [id, entry] of Object.entries(saved.fish)) {
      if (!entry || !fishIds.has(id)) continue;
      fish[id] = {
        count: savedTally(entry.count),
        bestCm: Math.max(0, Math.min(1000, Number(entry.bestCm) || 0)),
      };
    }
  }
  const critters = {};
  if (saved?.critters && typeof saved.critters === 'object') {
    for (const [id, entry] of Object.entries(saved.critters)) {
      if (!entry || !critterIds.has(id)) continue;
      critters[id] = { count: savedTally(entry.count) };
    }
  }
  return {
    fish,
    critters,
    landmarks: Array.isArray(saved?.landmarks) ? [...new Set(saved.landmarks.filter((id) => typeof id === 'string'))] : [],
    balloonsPopped: savedTally(saved?.balloonsPopped),
    fireworksLaunched: savedTally(saved?.fireworksLaunched),
    unlockedAccessories: Array.isArray(saved?.unlockedAccessories)
      ? [...new Set(saved.unlockedAccessories.filter((id) => accIds.has(id)))]
      : [],
  };
}

function unwrapCollectionState(state) {
  if (state && typeof state === 'object' && state.fish && state.critters) return state;
  if (state && typeof state === 'object' && state.state) return unwrapCollectionState(state.state);
  return createCollectionState();
}

function checkCollectionMilestones(nextState) {
  const totalUnique = Object.keys(nextState.fish).length + Object.keys(nextState.critters).length;
  const unlocked = [...nextState.unlockedAccessories];
  let newlyUnlocked = null;
  for (const m of COLLECTION_ACCESSORIES) {
    if (totalUnique >= m.at && !unlocked.includes(m.accessory)) {
      unlocked.push(m.accessory);
      newlyUnlocked = m;
    }
  }
  return {
    state: { ...nextState, unlockedAccessories: unlocked },
    newlyUnlockedAccessory: newlyUnlocked,
    totalUniqueSpecies: totalUnique,
  };
}

export function recordFishCatch(state, fishId, sizeCm = 0) {
  const base = unwrapCollectionState(state);
  if (!fishId) {
    return {
      state: base,
      isNewSpecies: false,
      isNewBest: false,
      newlyUnlockedAccessory: null,
      totalUniqueSpecies: Object.keys(base.fish).length + Object.keys(base.critters).length,
    };
  }
  const prev = base.fish[fishId];
  const cm = Math.max(0, Math.round(Number(sizeCm) || 0));
  const isNewSpecies = !prev;
  const isNewBest = !prev || cm > (prev.bestCm || 0);
  const nextBase = {
    ...base,
    fish: {
      ...base.fish,
      [fishId]: {
        count: (prev?.count || 0) + 1,
        bestCm: Math.max(prev?.bestCm || 0, cm),
      },
    },
  };
  const checked = checkCollectionMilestones(nextBase);
  return {
    ...checked,
    isNewSpecies,
    isNewBest,
  };
}

export function recordCritterCatch(state, critterId) {
  const base = unwrapCollectionState(state);
  if (!critterId) {
    return {
      state: base,
      isNewSpecies: false,
      newlyUnlockedAccessory: null,
      totalUniqueSpecies: Object.keys(base.fish).length + Object.keys(base.critters).length,
    };
  }
  const prev = base.critters[critterId];
  const isNewSpecies = !prev;
  const nextBase = {
    ...base,
    critters: {
      ...base.critters,
      [critterId]: {
        count: (prev?.count || 0) + 1,
      },
    },
  };
  const checked = checkCollectionMilestones(nextBase);
  return {
    ...checked,
    isNewSpecies,
  };
}

export function recordBalloonPop(state) {
  const base = unwrapCollectionState(state);
  const nextState = {
    ...base,
    balloonsPopped: (base.balloonsPopped || 0) + 1,
  };
  return {
    state: nextState,
    balloonsPopped: nextState.balloonsPopped,
  };
}

export function recordFirework(state) {
  const base = unwrapCollectionState(state);
  const nextState = {
    ...base,
    fireworksLaunched: (base.fireworksLaunched || 0) + 1,
  };
  return {
    state: nextState,
    fireworksLaunched: nextState.fireworksLaunched,
  };
}

export function recordLandmarkVisit(state, id) {
  const base = unwrapCollectionState(state);
  if (!id) return { state: base, isNew: false, landmarksVisited: base.landmarks.length };
  const isNew = !base.landmarks.includes(id);
  const landmarks = isNew ? [...base.landmarks, id] : base.landmarks;
  const nextState = {
    ...base,
    landmarks,
  };
  return {
    state: nextState,
    isNew,
    landmarksVisited: landmarks.length,
  };
}

export function getCollectionSummary(state) {
  const base = unwrapCollectionState(state);
  const fishEntries = FISH_SPECIES.map((sp) => {
    const rec = base.fish[sp.id];
    return {
      ...sp,
      caught: Boolean(rec && rec.count > 0),
      count: rec?.count || 0,
      bestCm: rec?.bestCm || 0,
    };
  });
  const critterEntries = CRITTER_SPECIES.map((sp) => {
    const rec = base.critters[sp.id];
    return {
      ...sp,
      caught: Boolean(rec && rec.count > 0),
      count: rec?.count || 0,
    };
  });

  const fishCaughtSpecies = Object.keys(base.fish).length;
  const crittersCaughtSpecies = Object.keys(base.critters).length;
  const totalUniqueSpecies = fishCaughtSpecies + crittersCaughtSpecies;
  const fishTotalCount = Object.values(base.fish).reduce((acc, e) => acc + (e.count || 0), 0);
  const crittersTotalCount = Object.values(base.critters).reduce((acc, e) => acc + (e.count || 0), 0);

  let nextAccessory = null;
  for (const m of COLLECTION_ACCESSORIES) {
    if (!base.unlockedAccessories.includes(m.accessory)) {
      nextAccessory = { ...m, remaining: Math.max(0, m.at - totalUniqueSpecies) };
      break;
    }
  }

  return {
    fishCaughtSpecies,
    fishTotalSpecies: FISH_SPECIES.length,
    fishTotalCount,
    crittersCaughtSpecies,
    crittersTotalSpecies: CRITTER_SPECIES.length,
    crittersTotalCount,
    totalUniqueSpecies,
    totalSpeciesGoal: FISH_SPECIES.length + CRITTER_SPECIES.length,
    landmarksVisited: base.landmarks.length,
    landmarksTotal: FAST_TRAVEL_SPOTS.length,
    balloonsPopped: base.balloonsPopped || 0,
    fireworksLaunched: base.fireworksLaunched || 0,
    unlockedAccessories: [...base.unlockedAccessories],
    nextAccessory,
    fishEntries,
    critterEntries,
  };
}

export function isSpotWalkableOnLand(x, z) {
  const c = clampToWorld(x, z, 0.72, { allowWater: false });
  return !isWaterPoint(x, z) && Math.abs(c.x - x) < 0.01 && Math.abs(c.z - z) < 0.01;
}
