// Pure game rules, expanded GTA 6 Leonida map (7 districts, 26 buildings, 5 enterable walk-in interiors),
// multi-modal vehicle physics (cars, bike, boats, helicopter, airplane), Crayon Cash economy,
// Day/Sunset/Night cycle math, co-op room helpers, and 3-prize logic.
// Zero DOM or Three.js dependencies so everything can be unit tested with `npm test`.

export const WORLD = {
  minX: -156,
  maxX: 93, // mainland shoreline; pier, Leonida Keys, and Port extend east
  minZ: -156,
  maxZ: 156,
  oceanMaxX: 196,
  roadWidth: 14,
  roadsX: [-112, -56, 0, 56],
  roadsZ: [-112, -56, 0, 56],
  beachStartX: 66,
  oceanStartX: 93,
  pier: { minX: 90, maxX: 118, minZ: -4.5, maxZ: 4.5 },
  keysIsland: { minX: 116, maxX: 160, minZ: -28, maxZ: 28 },
  portPier: { minX: 90, maxX: 142, minZ: 68, maxZ: 108 },
  swamp: { minX: -156, maxX: -64, minZ: 64, maxZ: 156 },
  airport: { minX: -102, maxX: 46, minZ: -152, maxZ: -120 },
};

// 26 Leonida buildings across 7 districts.
// Buildings with `enterable: true` have an open south doorway (wall-based collision) so players walk right inside!
export const BUILDINGS = [
  // NE Block (10..46, -46..-10): Vice Beach Strip & Enterable Khách Sạn Meo + Trà Sữa Vice
  { id: 'hotel-meo', x: 28, z: -41, w: 28, d: 10, h: 22, color: '#ff7eb6', accent: '#ffe14d', neon: '#ff4fd8', label: 'KHÁCH SẠN MEO', style: 'deco', enterable: true, doorW: 5.2, floorColor: '#ffe8f3' },
  { id: 'vice-boba', x: 15, z: -19, w: 12, d: 14, h: 13, color: '#7ce8c8', accent: '#ff7eb6', neon: '#4df5ff', label: 'TRÀ SỮA VICE', style: 'deco', enterable: true, doorW: 4.2, floorColor: '#e6fff7' },
  { id: 'palm-club', x: 42, z: -19, w: 8, d: 14, h: 15, color: '#ffd166', accent: '#6ec6ff', neon: '#ffe14d', label: 'CLB PALM', style: 'deco' },

  // NW Block (-46..-10, -46..-10): Wynwood Crayon-Graffiti District + Enterable Cà Phê Văn Ngu & Siêu Thị Bút Sáp
  { id: 'cafe-van', x: -34, z: -34, w: 16, d: 14, h: 18, color: '#8fd3ff', accent: '#ffe14d', neon: '#6ec6ff', label: 'CÀ PHÊ VĂN NGU', style: 'graffiti', enterable: true, doorW: 4.4, floorColor: '#fff8e6' },
  { id: 'crayon-mart', x: -16, z: -34, w: 14, d: 14, h: 11, color: '#ffb36b', accent: '#ff5d73', neon: '#ff944d', label: 'SIÊU THỊ BÚT SÁP', style: 'graffiti', enterable: true, doorW: 4.4, floorColor: '#fff2e6' },
  { id: 'cinema-6d', x: -28, z: -17, w: 24, d: 10, h: 14, color: '#b892ff', accent: '#ffe14d', neon: '#d580ff', label: 'RẠP PHIM 6D', style: 'graffiti' },

  // SW Block (-46..-10, 10..46): Kid-drawn neighborhood + Enterable Gara Độ Xe
  { id: 'pink-house', x: -35, z: 20, w: 13, d: 12, h: 9, color: '#f06bb4', accent: '#ff5d73', label: 'NHÀ HỒNG', style: 'house' },
  { id: 'purple-house', x: -18, z: 20, w: 12, d: 11, h: 9, color: '#8f6ed5', accent: '#ffe14d', label: 'NHÀ TÍM', style: 'house' },
  { id: 'sunny-house', x: -35, z: 38, w: 14, d: 11, h: 8, color: '#ffe14d', accent: '#6cc24a', label: 'TIỆM BÁNH', style: 'house' },
  { id: 'mint-garage', x: -18, z: 38, w: 15, d: 12, h: 9, color: '#6dd5b4', accent: '#ff7eb6', neon: '#4df5ff', label: 'GARA ĐỘ XE', style: 'shop', enterable: true, doorW: 6.0, floorColor: '#e4e8ec' },

  // North Downtown Skyline (Z = -82)
  { id: 'north-tower-1', x: -28, z: -82, w: 22, d: 14, h: 30, color: '#ff9ebb', accent: '#7cc4f0', neon: '#ff4fd8', label: 'VICE TOWER', style: 'tower' },
  { id: 'north-tower-2', x: 28, z: -82, w: 24, d: 14, h: 26, color: '#7cc4f0', accent: '#ffe14d', neon: '#4df5ff', label: 'LEONIDA PLAZA', style: 'tower' },
  { id: 'north-tower-3', x: -84, z: -82, w: 18, d: 14, h: 22, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'WYNWOOD ART', style: 'graffiti' },
  { id: 'north-tower-4', x: -136, z: -82, w: 16, d: 16, h: 18, color: '#b892ff', accent: '#7ce8c8', neon: '#d580ff', label: 'STUDIO 6', style: 'graffiti' },

  // VCI Airport Terminal & Control Tower (Far North, Z = -146)
  { id: 'vci-terminal', x: -30, z: -146, w: 30, d: 12, h: 12, color: '#e8f4ff', accent: '#4da6ff', neon: '#4df5ff', label: 'SÂN BAY VCI', style: 'deco' },
  { id: 'vci-tower', x: 18, z: -146, w: 9, d: 9, h: 28, color: '#ffe14d', accent: '#ff5d73', neon: '#ff5d73', label: 'THÁP KHÔNG LƯU', style: 'tower' },

  // South Commercial Strip (Z = 82)
  { id: 'south-shop-1', x: -28, z: 82, w: 20, d: 14, h: 12, color: '#ffc971', accent: '#f06bb4', neon: '#ff944d', label: 'CHỢ ĐÊM', style: 'shop' },
  { id: 'south-shop-2', x: 28, z: 82, w: 20, d: 14, h: 14, color: '#a3e47d', accent: '#ff7eb6', neon: '#7cff6b', label: 'SÂN BÓNG', style: 'deco' },
  { id: 'south-shop-3', x: -28, z: 126, w: 22, d: 14, h: 16, color: '#ff9ebb', accent: '#ffe14d', neon: '#ff4fd8', label: 'OCEAN MALL', style: 'deco' },
  { id: 'south-shop-4', x: 28, z: 126, w: 22, d: 14, h: 18, color: '#8fd3ff', accent: '#ff7eb6', neon: '#4df5ff', label: 'CẢNG VICE', style: 'tower' },

  // West Midtown Strip (X = -82, north of Grassrivers swamp)
  { id: 'west-1', x: -84, z: -28, w: 16, d: 22, h: 16, color: '#c4a1ff', accent: '#ffe14d', neon: '#d580ff', label: 'TRƯỜNG HỌC', style: 'deco' },
  { id: 'west-2', x: -84, z: 24, w: 16, d: 22, h: 11, color: '#ff8a80', accent: '#ffffff', neon: '#4da6ff', label: 'TRẠM CẢNH SÁT', style: 'shop' },

  // Far West Suburbs (X = -136)
  { id: 'far-west-1', x: -136, z: -28, w: 16, d: 16, h: 10, color: '#ff9ebb', accent: '#ffe14d', label: 'BIỆT THỰ HỒNG', style: 'house' },
  { id: 'far-west-2', x: -136, z: 24, w: 16, d: 16, h: 10, color: '#7ce8c8', accent: '#ff5d73', label: 'NHÀ VƯỜN', style: 'house' },

  // Leonida Keys Island Tiki Bar & Lighthouse
  { id: 'keys-tiki', x: 142, z: -14, w: 12, d: 10, h: 7, color: '#f4a261', accent: '#2a9d8f', neon: '#ffe14d', label: 'QUÁN TIKI KEYS', style: 'house' },
  { id: 'keys-resort', x: 144, z: 14, w: 12, d: 12, h: 10, color: '#ff9ebb', accent: '#4df5ff', neon: '#4df5ff', label: 'KEYS RESORT', style: 'deco' },
];

// 5 Enterable Shops & NPC Workers!
export const SHOPS = [
  {
    id: 'vice-boba',
    name: '🧋 Trà Sữa Vice',
    workerName: 'Chị Mèo Pha Chế',
    workerQuote: 'Trà sữa full trân châu chạy siêu nhanh đê!',
    x: 15, z: -21,
    workerPos: { x: 15, z: -23.5 },
    items: [
      { id: 'boba-speed', name: '🧋 Trà Sữa Siêu Tốc (25s)', price: 50, effect: 'speed' },
    ],
    helpLabel: '💼 Phụ pha trà sữa (+💵 50)',
    helpReward: 50,
  },
  {
    id: 'cafe-van',
    name: '☕ Cà Phê Văn Ngu',
    workerName: 'Anh Đạt Barista',
    workerQuote: 'Làm ly cà phê nhảy cao tới nóc nhà luôn!',
    x: -34, z: -36,
    workerPos: { x: -34, z: -38.5 },
    items: [
      { id: 'coffee-jump', name: '☕ Cà Phê Nhảy Cao (25s)', price: 50, effect: 'jump' },
    ],
    helpLabel: '💼 Bưng bê cà phê (+💵 50)',
    helpReward: 50,
  },
  {
    id: 'mint-garage',
    name: '🔧 Gara Độ Xe Vice',
    workerName: 'Chú Bảy Thợ Máy',
    workerQuote: 'Sơn xe neon cháy phố không Văn ngu?',
    x: -18, z: 36,
    workerPos: { x: -18, z: 33.8 },
    items: [
      { id: 'paint-pink', name: '🎨 Sơn Neon Hồng', price: 80, effect: 'paint', color: '#ff4fd8' },
      { id: 'paint-cyan', name: '🎨 Sơn Neon Xanh Băng', price: 80, effect: 'paint', color: '#4df5ff' },
      { id: 'paint-gold', name: '🎨 Sơn Vàng Hoàng Kim', price: 80, effect: 'paint', color: '#ffd84a' },
      { id: 'paint-lime', name: '🎨 Sơn Xanh Chuối Neon', price: 80, effect: 'paint', color: '#7cff6b' },
    ],
    helpLabel: '💼 Bơm lốp phụ gara (+💵 50)',
    helpReward: 50,
  },
  {
    id: 'crayon-mart',
    name: '🛍️ Siêu Thị Bút Sáp',
    workerName: 'Bé Na Thu Ngân',
    workerQuote: 'Đội mũ cá mập hay kính râm cho ngầu đi!',
    x: -16, z: -36,
    workerPos: { x: -16, z: -38.5 },
    items: [
      { id: 'acc-shades', name: '🕶️ Kính Râm Vice', price: 100, effect: 'accessory', accessory: 'shades' },
      { id: 'acc-crown', name: '👑 Vương Miện Vàng', price: 120, effect: 'accessory', accessory: 'crown' },
      { id: 'acc-cowboy', name: '🤠 Mũ Cao Bồi Leonida', price: 100, effect: 'accessory', accessory: 'cowboy' },
      { id: 'acc-shark', name: '🦈 Mũ Cá Mập Béo', price: 120, effect: 'accessory', accessory: 'shark' },
      { id: 'acc-none', name: '❌ Tháo phụ kiện', price: 0, effect: 'accessory', accessory: 'none' },
    ],
    helpLabel: '💼 Xếp hàng lên kệ (+💵 50)',
    helpReward: 50,
  },
  {
    id: 'hotel-meo',
    name: '🏨 Sảnh Khách Sạn Meo',
    workerName: 'Lễ Tân Meo VIP',
    workerQuote: 'Gom đủ Quà 1 & Quà 2 rồi leo cầu thang lên sân thượng nhé!',
    x: 28, z: -41,
    workerPos: { x: 28, z: -44.2 },
    items: [
      { id: 'vip-boost', name: '✨ Combo VIP (Chạy + Nhảy 30s)', price: 120, effect: 'vip' },
    ],
    helpLabel: '💼 Xách vali khách VIP (+💵 60)',
    helpReward: 60,
  },
];

// Walkable elevated ramps, balconies, and rooftop of Khách Sạn Meo for reaching Quà 3!
export const HOTEL_PLATFORMS = [
  { id: 'hotel-ramp-1', minX: 15, maxX: 29, minZ: -36, maxZ: -32.2, y0: 0, y1: 6.5, axis: 'x', color: '#ffe14d' },
  { id: 'hotel-balc-1', minX: 29, maxX: 36, minZ: -36, maxZ: -29, y: 6.5, color: '#ff9ebb' },
  { id: 'hotel-ramp-2', minX: 21, maxX: 35, minZ: -32.2, maxZ: -29, y0: 13.5, y1: 6.5, axis: 'x', color: '#7ce8c8' },
  { id: 'hotel-balc-2', minX: 15, maxX: 21, minZ: -36, maxZ: -29, y: 13.5, color: '#ff9ebb' },
  { id: 'hotel-ramp-3', minX: 21, maxX: 36, minZ: -36, maxZ: -32.2, y0: 13.5, y1: 22, axis: 'x', color: '#ffe14d' },
  { id: 'hotel-roof-bridge', minX: 35, maxX: 41, minZ: -36.5, maxZ: -32.2, y: 22, color: '#ff9ebb' },
  { id: 'hotel-rooftop', minX: 14, maxX: 42, minZ: -46, maxZ: -36, y: 22, color: '#ffe14d' },
];

export const PRIZE_SPOTS = [
  {
    spotId: 'beach-pier',
    x: 104,
    y: 0,
    z: 0,
    beaconColor: '#ffd84a',
    landmark: 'Cầu Gỗ Leonida Keys',
    hint: 'Đi thẳng ra bãi biển phía Đông, quà nằm trên cầu gỗ ra đảo Keys! 🏖️',
  },
  {
    spotId: 'park-fountain',
    x: 28,
    y: 0,
    z: 28,
    beaconColor: '#7ce8ff',
    landmark: 'Đài Phun Nước Công Viên',
    hint: 'Ngay giữa công viên xanh phía Đông Nam (cạnh đài phun nước) ⛲',
  },
  {
    spotId: 'hotel-rooftop',
    x: 28,
    y: 22,
    z: -41,
    requiresOthers: true,
    beaconColor: '#ff7eb6',
    landmark: 'Sân Thượng Khách Sạn Meo',
    lockedHint: 'Tìm đủ 2 quà trước để mở khóa Khách Sạn Meo! 🏨',
    hint: 'Leo cầu thang zic-zac lên sân thượng Khách Sạn Meo phía Đông Bắc! 🏨⬆️',
  },
];

// 12 GTA 6 Vehicles: Cars, Motorcycle, Speedboat, Swamp Airboat, Helicopter, and VCI Airport Airplane!
export const VEHICLE_SPECS = [
  { id: 'pink-sports', kind: 'car', name: 'Siêu xe Hồng', color: '#ff6fb5', accent: '#ffe14d', maxSpeed: 32, accel: 27, turnSpeed: 2.6, convertible: true, x: 7, z: 8, yaw: 0, parked: true },
  { id: 'taxi', kind: 'car', name: 'Taxi Vàng', color: '#ffd84a', accent: '#26221f', maxSpeed: 24, accel: 20, turnSpeed: 2.4, taxi: true, x: -3.5, z: -30, yaw: Math.PI, loop: 'innerCW' },
  { id: 'police', kind: 'car', name: 'Xe Cảnh Sát', color: '#4da6ff', accent: '#ffffff', maxSpeed: 29, accel: 24, turnSpeed: 2.5, police: true, x: 52.5, z: -20, yaw: 0, loop: 'outerCCW' },
  { id: 'icecream', kind: 'car', name: 'Xe Kem Bạc Hà', color: '#7ce8c8', accent: '#ff7eb6', maxSpeed: 21, accel: 17, turnSpeed: 2.2, van: true, x: 3.5, z: 36, yaw: 0, loop: 'outerCW' },
  { id: 'red-coupe', kind: 'car', name: 'Xe Đỏ Thể Thao', color: '#ff5252', accent: '#ffe14d', maxSpeed: 30, accel: 25, turnSpeed: 2.55, x: -52.5, z: 20, yaw: Math.PI, loop: 'outerCCW' },
  { id: 'purple-buggy', kind: 'car', name: 'Xe Bãi Biển Tím', color: '#b892ff', accent: '#ffe14d', maxSpeed: 26, accel: 22, turnSpeed: 2.7, convertible: true, x: 59.5, z: 16, yaw: Math.PI, parked: true },
  { id: 'garage-gt', kind: 'car', name: 'Siêu xe Gara', color: '#4df5ff', accent: '#ff4fd8', maxSpeed: 33, accel: 28, turnSpeed: 2.65, convertible: true, x: -18, z: 48, yaw: Math.PI / 2, parked: true },
  { id: 'neon-bike', kind: 'bike', name: 'Mô tô Neon', color: '#4df5ff', accent: '#ff4fd8', maxSpeed: 36, accel: 33, turnSpeed: 3.1, x: -9, z: 9, yaw: 0.4, parked: true },
  { id: 'ocean-boat', kind: 'boat', name: 'Ca nô Biển', color: '#ff5d73', accent: '#ffffff', maxSpeed: 28, accel: 20, turnSpeed: 2.4, x: 99, z: 16, yaw: 0, parked: true },
  { id: 'swamp-airboat', kind: 'boat', name: 'Thuyền Quạt Đầm Lầy', color: '#f4a261', accent: '#26221f', maxSpeed: 24, accel: 22, turnSpeed: 2.8, airboat: true, x: -74, z: 74, yaw: -Math.PI / 2, parked: true },
  { id: 'vice-heli', kind: 'heli', name: 'Trực Thăng Vice', color: '#ffe14d', accent: '#ff5d8f', maxSpeed: 34, accel: 24, turnSpeed: 2.2, x: 76, z: 52, yaw: -Math.PI / 2, parked: true },
  { id: 'vci-plane', kind: 'plane', name: 'Máy Bay Leonida', color: '#ffffff', accent: '#ff5d8f', maxSpeed: 46, accel: 24, turnSpeed: 1.75, x: -64, z: -132, yaw: Math.PI / 2, parked: true },
];

export const PLAYER_RULES = {
  walkSpeed: 10.5,
  sprintSpeed: 16.5,
  jumpVel: 10.5,
  gravity: 28,
  radius: 0.72,
  enterCarRadius: 5.2,
  prizePickupRadius: 3.8,
  shopRadius: 6.0,
  wantedDecaySec: 12,
  startingCash: 500,
};

export function isWaterPoint(x, z) {
  const onPier = x >= WORLD.pier.minX && x <= WORLD.pier.maxX && z >= WORLD.pier.minZ && z <= WORLD.pier.maxZ;
  const onKeys = x >= WORLD.keysIsland.minX && x <= WORLD.keysIsland.maxX && z >= WORLD.keysIsland.minZ && z <= WORLD.keysIsland.maxZ;
  const onPort = x >= WORLD.portPier.minX && x <= WORLD.portPier.maxX && z >= WORLD.portPier.minZ && z <= WORLD.portPier.maxZ;
  if (x > WORLD.oceanStartX && !onPier && !onKeys && !onPort) return true;
  if (x >= WORLD.swamp.minX && x <= WORLD.swamp.maxX && z >= WORLD.swamp.minZ && z <= WORLD.swamp.maxZ) return true;
  return false;
}

/** Clamp a land position to mainland + wooden pier + Leonida Keys island + Vice City Port pier. */
export function clampToWorld(x, z, radius = 0.72, { allowWater = false } = {}) {
  if (allowWater) {
    return {
      x: Math.max(WORLD.minX + radius, Math.min(WORLD.oceanMaxX - radius, x)),
      z: Math.max(WORLD.minZ + radius, Math.min(WORLD.maxZ - radius, z)),
    };
  }
  const inPierZ = z >= WORLD.pier.minZ + radius * 0.4 && z <= WORLD.pier.maxZ - radius * 0.4;
  const inKeys = x >= WORLD.keysIsland.minX - 2 && z >= WORLD.keysIsland.minZ - 2 && z <= WORLD.keysIsland.maxZ + 2;
  const inPort = z >= WORLD.portPier.minZ + radius * 0.4 && z <= WORLD.portPier.maxZ - radius * 0.4;

  let maxX = WORLD.maxX - radius;
  if (inKeys || inPierZ) maxX = WORLD.keysIsland.maxX - radius;
  else if (inPort) maxX = WORLD.portPier.maxX - radius;

  let nx = Math.max(WORLD.minX + radius, Math.min(maxX, x));
  let nz = Math.max(WORLD.minZ + radius, Math.min(WORLD.maxZ - radius, z));

  if (nx > WORLD.maxX - radius) {
    if (inPort && !inPierZ && !inKeys) {
      nz = Math.max(WORLD.portPier.minZ + radius, Math.min(WORLD.portPier.maxZ - radius, nz));
    } else if (nx < WORLD.keysIsland.minX + radius) {
      nz = Math.max(WORLD.pier.minZ + radius * 0.5, Math.min(WORLD.pier.maxZ - radius * 0.5, nz));
    } else {
      nz = Math.max(WORLD.keysIsland.minZ + radius, Math.min(WORLD.keysIsland.maxZ - radius, nz));
    }
  }
  return { x: nx, z: nz };
}

/** Compute walkable floor height under (x, y, z) across ground and hotel ramps/balconies/rooftop. */
export function getGroundHeight(x, y, z, platforms = HOTEL_PLATFORMS) {
  let best = 0;
  for (const p of platforms) {
    if (x < p.minX - 0.35 || x > p.maxX + 0.35 || z < p.minZ - 0.35 || z > p.maxZ + 0.35) continue;
    let py = p.y ?? 0;
    if (p.axis === 'x') {
      const t = Math.max(0, Math.min(1, (x - p.minX) / (p.maxX - p.minX)));
      py = p.y0 + (p.y1 - p.y0) * t;
    } else if (p.axis === 'z') {
      const t = Math.max(0, Math.min(1, (z - p.minZ) / (p.maxZ - p.minZ)));
      py = p.y0 + (p.y1 - p.y0) * t;
    }
    if (py <= y + 1.6 && py > best) best = py;
  }
  return best;
}

/** Resolve circle-vs-AABB against a single solid box. */
function pushCircleOutBox(rx, rz, radius, minX, maxX, minZ, maxZ) {
  const cx = Math.max(minX, Math.min(rx, maxX));
  const cz = Math.max(minZ, Math.min(rz, maxZ));
  const dx = rx - cx;
  const dz = rz - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return { x: rx, z: rz, hit: false };
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: rx + (dx / dist) * push, z: rz + (dz / dist) * push, hit: true };
  }
  const penL = Math.abs(rx - minX);
  const penR = Math.abs(maxX - rx);
  const penT = Math.abs(rz - minZ);
  const penB = Math.abs(maxZ - rz);
  const m = Math.min(penL, penR, penT, penB);
  if (m === penL) return { x: minX - radius, z: rz, hit: true };
  if (m === penR) return { x: maxX + radius, z: rz, hit: true };
  if (m === penT) return { x: rx, z: minZ - radius, hit: true };
  return { x: rx, z: maxZ + radius, hit: true };
}

/**
 * Resolve circle-vs-building collisions.
 * Solid buildings use 1 AABB. Enterable buildings use 4 thin wall segments with an open south doorway
 * so players can walk straight inside!
 */
export function resolveBuildingCollisions(x, z, radius, buildings = BUILDINGS, y = 0, { allowWater = false, solidEnterable = false } = {}) {
  let rx = x;
  let rz = z;
  let hit = false;
  for (const b of buildings) {
    if (b.h && y >= b.h - 1.2) continue;
    const minX = b.x - b.w / 2;
    const maxX = b.x + b.w / 2;
    const minZ = b.z - b.d / 2;
    const maxZ = b.z + b.d / 2;

    if (b.enterable && !solidEnterable) {
      const t = 0.7; // wall thickness
      const halfDoor = (b.doorW || 4.2) / 2;
      const walls = [
        [minX, maxX, minZ, minZ + t], // North back wall
        [minX, minX + t, minZ, maxZ], // West wall
        [maxX - t, maxX, minZ, maxZ], // East wall
        [minX, b.x - halfDoor, maxZ - t, maxZ], // South-left wall
        [b.x + halfDoor, maxX, maxZ - t, maxZ], // South-right wall
      ];
      for (const [wMinX, wMaxX, wMinZ, wMaxZ] of walls) {
        if (wMaxX <= wMinX) continue;
        const r = pushCircleOutBox(rx, rz, radius, wMinX, wMaxX, wMinZ, wMaxZ);
        if (r.hit) { rx = r.x; rz = r.z; hit = true; }
      }
    } else {
      const r = pushCircleOutBox(rx, rz, radius, minX, maxX, minZ, maxZ);
      if (r.hit) { rx = r.x; rz = r.z; hit = true; }
    }
  }
  const clamped = clampToWorld(rx, rz, radius, { allowWater });
  return { x: clamped.x, z: clamped.z, hit };
}

/** Returns the enterable building the player is currently standing inside, or null. */
export function findInteriorBuilding(x, z, y = 0, buildings = BUILDINGS) {
  if (y > 6) return null;
  for (const b of buildings) {
    if (!b.enterable) continue;
    if (x >= b.x - b.w / 2 && x <= b.x + b.w / 2 && z >= b.z - b.d / 2 && z <= b.z + b.d / 2) {
      return b;
    }
  }
  return null;
}

/** Find the closest shop NPC worker within PLAYER_RULES.shopRadius. */
export function findNearestShop(px, pz, py = 0, shops = SHOPS) {
  if (py > 4) return null;
  let best = null;
  let bestD = PLAYER_RULES.shopRadius;
  for (const s of shops) {
    const d = Math.hypot(s.x - px, s.z - pz);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/** Step on-foot player movement in XZ + jump Y (with speed/jump buffs and walk-in interiors!). */
export function stepPlayer(player, input, dt, buildings = BUILDINGS, platforms = HOTEL_PLATFORMS) {
  const step = Math.min(dt, 0.05);
  const speedMul = input.speedMul || 1;
  const jumpMul = input.jumpMul || 1;
  const speed = (input.sprint ? PLAYER_RULES.sprintSpeed : PLAYER_RULES.walkSpeed) * speedMul;

  const sinY = Math.sin(input.cameraYaw || 0);
  const cosY = Math.cos(input.cameraYaw || 0);
  let mx = -sinY * (input.forward || 0) + cosY * (input.right || 0);
  let mz = -cosY * (input.forward || 0) - sinY * (input.right || 0);
  const mag = Math.hypot(mx, mz);

  let moving = false;
  let yaw = player.yaw;
  if (mag > 0.05) {
    mx /= mag;
    mz /= mag;
    moving = true;
    yaw = lerpAngle(yaw, Math.atan2(mx, mz), Math.min(1, step * 12));
  } else {
    mx = 0;
    mz = 0;
  }

  let vy = player.vy || 0;
  let y = player.y || 0;

  const col = resolveBuildingCollisions(player.x + mx * speed * step, player.z + mz * speed * step, PLAYER_RULES.radius, buildings, y);
  const floorY = getGroundHeight(col.x, y, col.z, platforms);
  const grounded = y <= floorY + 0.15 && vy <= 0.01;
  let jumped = false;
  if (input.jump && grounded) {
    vy = PLAYER_RULES.jumpVel * jumpMul;
    jumped = true;
  }
  vy -= PLAYER_RULES.gravity * step;
  y += vy * step;
  if (y <= floorY) {
    y = floorY;
    vy = 0;
  }

  return {
    ...player,
    x: col.x,
    y,
    z: col.z,
    vy,
    yaw,
    moving,
    speed: moving ? speed : 0,
    jumped,
  };
}

/**
 * Step multi-modal GTA 6 vehicle physics: car, bike, boat/airboat, helicopter, and airplane!
 */
export function stepVehicle(car, input, dt, buildings = BUILDINGS) {
  const step = Math.min(dt, 0.05);
  const kind = car.kind || 'car';
  const maxSpd = (car.maxSpeed || 26) * (input.boost ? 1.28 : 1);
  const accel = (car.accel || 22) * (input.boost ? 1.35 : 1);
  let speed = car.speed || 0;
  let y = car.y || 0;

  if (input.throttle > 0.05) {
    speed += accel * input.throttle * step;
  } else if (input.throttle < -0.05) {
    speed += accel * 0.85 * input.throttle * step;
  } else {
    const drag = Math.min(Math.abs(speed), (kind === 'boat' ? 8 : kind === 'plane' ? 5 : 14) * step);
    speed -= Math.sign(speed) * drag;
  }

  if (input.handbrake && kind !== 'heli' && kind !== 'plane') {
    const brake = Math.min(Math.abs(speed), 34 * step);
    speed -= Math.sign(speed) * brake;
  }

  speed = Math.max(-maxSpd * 0.45, Math.min(maxSpd, speed));

  let yaw = car.yaw || 0;
  if (kind === 'heli') {
    yaw += (input.steer || 0) * (car.turnSpeed || 2.2) * step;
    const climb = input.climb || 0;
    y = Math.max(0, Math.min(54, y + climb * 16 * step));
    if (y < 0.4 && Math.abs(speed) > 2) speed *= 0.85;
  } else if (kind === 'plane') {
    if (Math.abs(speed) > 2) {
      yaw += (input.steer || 0) * (car.turnSpeed || 1.75) * Math.min(1, Math.abs(speed) / 14) * step;
    }
    const climb = input.climb || 0;
    if (Math.abs(speed) > 12 || y > 0.5) {
      y = Math.max(0, Math.min(62, y + climb * 18 * step));
    }
  } else if (Math.abs(speed) > 0.4) {
    const dir = speed >= 0 ? 1 : -1;
    const speedFactor = Math.min(1, Math.abs(speed) / 6);
    const driftBoost = input.handbrake ? 1.35 : 1;
    yaw += (input.steer || 0) * (car.turnSpeed || 2.4) * speedFactor * driftBoost * dir * step;
  }

  const nx = car.x + Math.sin(yaw) * speed * step;
  const nz = car.z + Math.cos(yaw) * speed * step;
  const allowWater = kind === 'boat' || kind === 'heli' || kind === 'plane';
  const radius = kind === 'bike' ? 1.1 : 1.9;
  const col = resolveBuildingCollisions(nx, nz, radius, buildings, y, { allowWater, solidEnterable: true });

  let fx = col.x;
  let fz = col.z;
  let hitWall = col.hit;
  if (kind === 'boat' && !car.airboat && fx < WORLD.oceanStartX - 2) {
    fx = WORLD.oceanStartX - 2;
    hitWall = true;
  }
  if (hitWall) speed *= -0.25;

  return {
    ...car,
    x: fx,
    y,
    z: fz,
    yaw,
    speed,
    hitWall,
  };
}

export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function findNearestCar(px, pz, cars, maxDist = PLAYER_RULES.enterCarRadius) {
  let best = null;
  let bestD = maxDist;
  for (const car of cars) {
    if (car.remoteDriverId) continue; // Don't steal a car currently driven by a co-op friend (ride as passenger instead!)
    const d = Math.hypot(car.x - px, car.z - pz);
    if (d < bestD) { bestD = d; best = car; }
  }
  return best;
}

export function createWorldPrizes(rewards = []) {
  return PRIZE_SPOTS.map((spot, i) => ({
    ...spot,
    index: i,
    reward: rewards[i] || {
      id: `prize-${i + 1}`,
      title: `Phần thưởng ${i + 1}`,
      message: '',
      emoji: ['✨', '💡', '🎬'][i] || '🎁',
      style: i === 1 ? 'night' : 'day',
    },
    collected: false,
  }));
}

export function isPrizeUnlocked(prize, prizes) {
  if (!prize.requiresOthers) return true;
  return prizes.every((other) => other === prize || other.collected);
}

export function checkPrizePickup(px, pz, prizes, radius = PLAYER_RULES.prizePickupRadius, py = 0) {
  for (const p of prizes) {
    if (p.collected) continue;
    if (!isPrizeUnlocked(p, prizes)) continue;
    const heightDiff = Math.abs((p.y || 0) - py);
    if (heightDiff <= 3.8 && Math.hypot(p.x - px, p.z - pz) <= radius) {
      p.collected = true;
      return p;
    }
  }
  return null;
}

export function getPrizeHints(px, pz, prizes) {
  return prizes.map((p) => {
    const dx = p.x - px;
    const dz = p.z - pz;
    const dist = Math.round(Math.hypot(dx, dz));
    const arrow = compassArrow(dx, dz);
    const unlocked = isPrizeUnlocked(p, prizes);
    return {
      spotId: p.spotId,
      index: p.index,
      title: p.reward.title,
      emoji: unlocked ? (p.reward.emoji || '🎁') : '🔒',
      landmark: p.landmark,
      hint: unlocked ? p.hint : (p.lockedHint || p.hint),
      collected: p.collected,
      locked: !unlocked,
      dist,
      arrow,
    };
  });
}

export function compassArrow(dx, dz) {
  if (Math.hypot(dx, dz) < 2) return '🎯';
  const deg = (Math.atan2(dz, dx) * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return '➡️';
  if (deg >= 22.5 && deg < 67.5) return '↘️';
  if (deg >= 67.5 && deg < 112.5) return '⬇️';
  if (deg >= 112.5 && deg < 157.5) return '↙️';
  if (deg >= 157.5 || deg < -157.5) return '⬅️';
  if (deg >= -157.5 && deg < -112.5) return '↖️';
  if (deg >= -112.5 && deg < -67.5) return '⬆️';
  return '↗️';
}

export function stepWanted(wanted, dt) {
  if (wanted.stars <= 0) return { stars: 0, timer: 0 };
  const timer = wanted.timer - dt;
  if (timer <= 0) {
    const nextStars = wanted.stars - 1;
    return { stars: nextStars, timer: nextStars > 0 ? PLAYER_RULES.wantedDecaySec * 0.6 : 0 };
  }
  return { stars: wanted.stars, timer };
}

export function addWantedStar(wanted, maxStars = 3) {
  const stars = Math.min(maxStars, (wanted.stars || 0) + 1);
  return { stars, timer: PLAYER_RULES.wantedDecaySec };
}

export function getTimeOfDayPalette(phase) {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.45) {
    return {
      mode: 'day',
      label: '☀️ Ngày',
      skyTop: '#6bb8f5',
      skyHorizon: '#c9ecff',
      fog: '#c8e8ff',
      sunColor: '#fff6d6',
      sunIntensity: 1.3,
      hemiSky: '#fffdf5',
      hemiGround: '#7cc96b',
      hemiIntensity: 1.15,
      nightFactor: 0,
    };
  }
  if (p < 0.68) {
    const t = (p - 0.45) / 0.23;
    return {
      mode: 'sunset',
      label: '🌅 Hoàng hôn',
      skyTop: t < 0.5 ? '#7b68ee' : '#4a3580',
      skyHorizon: '#ff8da1',
      fog: '#ffb0b8',
      sunColor: '#ff9a52',
      sunIntensity: 1.05,
      hemiSky: '#ffc4b8',
      hemiGround: '#6b4c7a',
      hemiIntensity: 0.95,
      nightFactor: 0.4 + t * 0.35,
    };
  }
  return {
    mode: 'night',
    label: '🌃 Đêm Neon',
    skyTop: '#161436',
    skyHorizon: '#3a2468',
    fog: '#2d1e54',
    sunColor: '#b8d4ff',
    sunIntensity: 0.55,
    hemiSky: '#7c66c4',
    hemiGround: '#24223a',
    hemiIntensity: 0.68,
    nightFactor: 1,
  };
}

/** Pure Crayon Cash wallet helpers. */
export function spendCash(balance, price) {
  const p = Math.max(0, Number(price) || 0);
  if (balance < p) return { ok: false, balance };
  return { ok: true, balance: balance - p };
}

export function earnCash(balance, amount) {
  return Math.max(0, balance + Math.max(0, Number(amount) || 0));
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function generateRoomCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < 4; i++) code += ROOM_CHARS[Math.floor(rand() * ROOM_CHARS.length)];
  return code;
}
