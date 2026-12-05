// Pure game rules, expanded GTA 6 Leonida map layout, multi-modal vehicle physics (cars, bikes, boats, helicopter),
// Day/Sunset/Night cycle math, co-op room helpers, and 3-prize logic.
// Zero DOM or Three.js dependencies so everything can be unit tested with `npm test`.

export const WORLD = {
  minX: -116,
  maxX: 93, // mainland shoreline; pier + Leonida Keys island extend further east
  minZ: -116,
  maxZ: 116,
  oceanMaxX: 178,
  roadWidth: 14,
  roadsX: [-56, 0, 56],
  roadsZ: [-56, 0, 56],
  beachStartX: 66,
  oceanStartX: 93,
  pier: { minX: 90, maxX: 118, minZ: -4.5, maxZ: 4.5 },
  keysIsland: { minX: 116, maxX: 148, minZ: -24, maxZ: 24 },
  swamp: { minX: -116, maxX: -64, minZ: 62, maxZ: 116 },
};

// Static AABB colliders (buildings across all Leonida districts).
// Kept clear of roads, sidewalks, park center, hotel climb stairs, and prize spots.
export const BUILDINGS = [
  // NE Block (10..46, -46..-10): Vice Beach Strip & Khách Sạn Meo (Quà 3 rooftop finale!)
  { id: 'hotel-meo', x: 28, z: -41, w: 28, d: 10, h: 22, color: '#ff7eb6', accent: '#ffe14d', neon: '#ff4fd8', label: 'KHÁCH SẠN MEO', style: 'deco' },
  { id: 'vice-boba', x: 15, z: -19, w: 10, d: 14, h: 13, color: '#7ce8c8', accent: '#ff7eb6', neon: '#4df5ff', label: 'TRÀ SỮA VICE', style: 'deco' },
  { id: 'palm-club', x: 42, z: -19, w: 8, d: 14, h: 15, color: '#ffd166', accent: '#6ec6ff', neon: '#ffe14d', label: 'CLB PALM', style: 'deco' },

  // NW Block (-46..-10, -46..-10): Wynwood Crayon-Graffiti District
  { id: 'cafe-van', x: -34, z: -34, w: 16, d: 14, h: 18, color: '#8fd3ff', accent: '#ffe14d', neon: '#6ec6ff', label: 'CÀ PHÊ VĂN NGU', style: 'graffiti' },
  { id: 'crayon-mart', x: -17, z: -34, w: 12, d: 14, h: 11, color: '#ffb36b', accent: '#ff5d73', neon: '#ff944d', label: 'SIÊU THỊ BÚT SÁP', style: 'graffiti' },
  { id: 'cinema-6d', x: -28, z: -17, w: 24, d: 10, h: 14, color: '#b892ff', accent: '#ffe14d', neon: '#d580ff', label: 'RẠP PHIM 6D', style: 'graffiti' },

  // SW Block (-46..-10, 10..46): Kid-drawn crayon neighborhood (houses like the 2D reference!)
  { id: 'pink-house', x: -35, z: 20, w: 13, d: 12, h: 9, color: '#f06bb4', accent: '#ff5d73', label: 'NHÀ HỒNG', style: 'house' },
  { id: 'purple-house', x: -18, z: 20, w: 12, d: 11, h: 9, color: '#8f6ed5', accent: '#ffe14d', label: 'NHÀ TÍM', style: 'house' },
  { id: 'sunny-house', x: -35, z: 38, w: 14, d: 11, h: 8, color: '#ffe14d', accent: '#6cc24a', label: 'TIỆM BÁNH', style: 'house' },
  { id: 'mint-garage', x: -18, z: 38, w: 13, d: 12, h: 8, color: '#6dd5b4', accent: '#ff7eb6', neon: '#4df5ff', label: 'GARA XE', style: 'shop' },

  // Outer North Skyline (Z = -80): Vice City Downtown Towers
  { id: 'north-tower-1', x: -28, z: -80, w: 22, d: 14, h: 28, color: '#ff9ebb', accent: '#7cc4f0', neon: '#ff4fd8', label: 'VICE TOWER', style: 'tower' },
  { id: 'north-tower-2', x: 28, z: -80, w: 24, d: 14, h: 24, color: '#7cc4f0', accent: '#ffe14d', neon: '#4df5ff', label: 'LEONIDA PLAZA', style: 'tower' },
  { id: 'north-tower-3', x: -84, z: -80, w: 18, d: 14, h: 20, color: '#ffd166', accent: '#ff7eb6', neon: '#ffe14d', label: 'WYNWOOD ART', style: 'graffiti' },

  // Outer South Strip (Z = 80)
  { id: 'south-shop-1', x: -28, z: 80, w: 20, d: 14, h: 12, color: '#ffc971', accent: '#f06bb4', neon: '#ff944d', label: 'CHỢ ĐÊM', style: 'shop' },
  { id: 'south-shop-2', x: 28, z: 80, w: 20, d: 14, h: 14, color: '#a3e47d', accent: '#ff7eb6', neon: '#7cff6b', label: 'SÂN BÓNG', style: 'deco' },

  // Outer West Strip (X = -82, north of Grassrivers swamp)
  { id: 'west-1', x: -82, z: -28, w: 14, d: 22, h: 16, color: '#c4a1ff', accent: '#ffe14d', neon: '#d580ff', label: 'TRƯỜNG HỌC', style: 'deco' },
  { id: 'west-2', x: -82, z: 24, w: 14, d: 22, h: 11, color: '#ff8a80', accent: '#ffffff', neon: '#4da6ff', label: 'TRẠM CẢNH SÁT', style: 'shop' },

  // Leonida Keys Island Tiki Bar (East island across the wooden pier!)
  { id: 'keys-tiki', x: 136, z: -12, w: 11, d: 10, h: 7, color: '#f4a261', accent: '#2a9d8f', neon: '#ffe14d', label: 'QUÁN TIKI KEYS', style: 'house' },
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

// 3 iconic landmark locations for the 3 prizes from the 2D game.
// Quà 3 is locked until Quà 1 & 2 are found, and sits on top of Khách Sạn Meo (hardest & last)!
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

// Expanded GTA 6 Vehicle Roster: Sports Cars, Police, Taxi, Ice-Cream Van, Motorcycle, Speedboat, Swamp Airboat, Helicopter!
export const VEHICLE_SPECS = [
  { id: 'pink-sports', kind: 'car', name: 'Siêu xe Hồng', color: '#ff6fb5', accent: '#ffe14d', maxSpeed: 31, accel: 26, turnSpeed: 2.6, convertible: true, x: 7, z: 8, yaw: 0, parked: true },
  { id: 'taxi', kind: 'car', name: 'Taxi Vàng', color: '#ffd84a', accent: '#26221f', maxSpeed: 24, accel: 20, turnSpeed: 2.4, taxi: true, x: -3.5, z: -30, yaw: Math.PI, loop: 'innerCW' },
  { id: 'police', kind: 'car', name: 'Xe Cảnh Sát', color: '#4da6ff', accent: '#ffffff', maxSpeed: 29, accel: 24, turnSpeed: 2.5, police: true, x: 52.5, z: -20, yaw: 0, loop: 'outerCCW' },
  { id: 'icecream', kind: 'car', name: 'Xe Kem Bạc Hà', color: '#7ce8c8', accent: '#ff7eb6', maxSpeed: 21, accel: 17, turnSpeed: 2.2, van: true, x: 3.5, z: 36, yaw: 0, loop: 'outerCW' },
  { id: 'red-coupe', kind: 'car', name: 'Xe Đỏ Thể Thao', color: '#ff5252', accent: '#ffe14d', maxSpeed: 30, accel: 25, turnSpeed: 2.55, x: -52.5, z: 20, yaw: Math.PI, loop: 'outerCCW' },
  { id: 'purple-buggy', kind: 'car', name: 'Xe Bãi Biển Tím', color: '#b892ff', accent: '#ffe14d', maxSpeed: 26, accel: 22, turnSpeed: 2.7, convertible: true, x: 59.5, z: 16, yaw: Math.PI, parked: true },
  { id: 'neon-bike', kind: 'bike', name: 'Mô tô Neon', color: '#4df5ff', accent: '#ff4fd8', maxSpeed: 35, accel: 32, turnSpeed: 3.1, x: -9, z: 9, yaw: 0.4, parked: true },
  { id: 'ocean-boat', kind: 'boat', name: 'Ca nô Biển', color: '#ff5d73', accent: '#ffffff', maxSpeed: 28, accel: 20, turnSpeed: 2.4, x: 99, z: 16, yaw: 0, parked: true },
  { id: 'swamp-airboat', kind: 'boat', name: 'Thuyền Quạt Đầm Lầy', color: '#f4a261', accent: '#26221f', maxSpeed: 24, accel: 22, turnSpeed: 2.8, airboat: true, x: -74, z: 74, yaw: -Math.PI / 2, parked: true },
  { id: 'vice-heli', kind: 'heli', name: 'Trực Thăng Vice', color: '#ffe14d', accent: '#ff5d8f', maxSpeed: 32, accel: 22, turnSpeed: 2.2, x: 76, z: 52, yaw: -Math.PI / 2, parked: true },
];

export const PLAYER_RULES = {
  walkSpeed: 10.5,
  sprintSpeed: 16.5,
  jumpVel: 10.5,
  gravity: 28,
  radius: 0.75,
  enterCarRadius: 5.2,
  prizePickupRadius: 3.8,
  wantedDecaySec: 12,
};

export function isWaterPoint(x, z) {
  const onPier = x >= WORLD.pier.minX && x <= WORLD.pier.maxX && z >= WORLD.pier.minZ && z <= WORLD.pier.maxZ;
  const onKeys = x >= WORLD.keysIsland.minX && x <= WORLD.keysIsland.maxX && z >= WORLD.keysIsland.minZ && z <= WORLD.keysIsland.maxZ;
  if (x > WORLD.oceanStartX && !onPier && !onKeys) return true;
  if (x >= WORLD.swamp.minX && x <= WORLD.swamp.maxX && z >= WORLD.swamp.minZ && z <= WORLD.swamp.maxZ) return true;
  return false;
}

/** Clamp a land position to the mainland + wooden pier + Leonida Keys island. */
export function clampToWorld(x, z, radius = 0.75, { allowWater = false } = {}) {
  if (allowWater) {
    return {
      x: Math.max(WORLD.minX + radius, Math.min(WORLD.oceanMaxX - radius, x)),
      z: Math.max(WORLD.minZ + radius, Math.min(WORLD.maxZ - radius, z)),
    };
  }
  const inPierZ = z >= WORLD.pier.minZ + radius * 0.4 && z <= WORLD.pier.maxZ - radius * 0.4;
  const inKeysX = x >= WORLD.keysIsland.minX - 2;
  let maxX = WORLD.maxX - radius;
  if (inKeysX || inPierZ) maxX = WORLD.keysIsland.maxX - radius;

  let nx = Math.max(WORLD.minX + radius, Math.min(maxX, x));
  let nz = Math.max(WORLD.minZ + radius, Math.min(WORLD.maxZ - radius, z));

  if (nx > WORLD.maxX - radius && nx < WORLD.keysIsland.minX + radius) {
    nz = Math.max(WORLD.pier.minZ + radius * 0.5, Math.min(WORLD.pier.maxZ - radius * 0.5, nz));
  } else if (nx >= WORLD.keysIsland.minX + radius) {
    nz = Math.max(WORLD.keysIsland.minZ + radius, Math.min(WORLD.keysIsland.maxZ - radius, nz));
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
    if (py <= y + 1.6 && py > best) {
      best = py;
    }
  }
  return best;
}

/** Resolve circle-vs-AABB collisions against all buildings. Returns { x, z, hit }. */
export function resolveBuildingCollisions(x, z, radius, buildings = BUILDINGS, y = 0, { allowWater = false } = {}) {
  let rx = x;
  let rz = z;
  let hit = false;
  for (const b of buildings) {
    if (b.h && y >= b.h - 1.2) continue;
    const halfW = b.w / 2;
    const halfD = b.d / 2;
    const cx = Math.max(b.x - halfW, Math.min(rx, b.x + halfW));
    const cz = Math.max(b.z - halfD, Math.min(rz, b.z + halfD));
    const dx = rx - cx;
    const dz = rz - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      hit = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        const penL = Math.abs(rx - (b.x - halfW));
        const penR = Math.abs((b.x + halfW) - rx);
        const penT = Math.abs(rz - (b.z - halfD));
        const penB = Math.abs((b.z + halfD) - rz);
        const m = Math.min(penL, penR, penT, penB);
        if (m === penL) rx = b.x - halfW - radius;
        else if (m === penR) rx = b.x + halfW + radius;
        else if (m === penT) rz = b.z - halfD - radius;
        else rz = b.z + halfD + radius;
      }
    }
  }
  const clamped = clampToWorld(rx, rz, radius, { allowWater });
  return { x: clamped.x, z: clamped.z, hit };
}

/**
 * Step on-foot player movement in XZ + jump Y (with elevated ramps/balconies/rooftops).
 */
export function stepPlayer(player, input, dt, buildings = BUILDINGS, platforms = HOTEL_PLATFORMS) {
  const step = Math.min(dt, 0.05);
  const speed = input.sprint ? PLAYER_RULES.sprintSpeed : PLAYER_RULES.walkSpeed;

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
    const targetYaw = Math.atan2(mx, mz);
    yaw = lerpAngle(yaw, targetYaw, Math.min(1, step * 12));
  } else {
    mx = 0;
    mz = 0;
  }

  let vx = mx * speed;
  let vz = mz * speed;
  let vy = player.vy || 0;
  let y = player.y || 0;

  const col = resolveBuildingCollisions(player.x + vx * step, player.z + vz * step, PLAYER_RULES.radius, buildings, y);
  const floorY = getGroundHeight(col.x, y, col.z, platforms);
  const grounded = y <= floorY + 0.15 && vy <= 0.01;
  let jumped = false;
  if (input.jump && grounded) {
    vy = PLAYER_RULES.jumpVel;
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
 * Step multi-modal GTA vehicle physics:
 * - car / bike: road & land driving
 * - boat / airboat: glides over Ocean & Grassrivers swamp water
 * - heli: 3D vertical flight with climb (-1..1), flies over skyline up to 48m!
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
    const drag = Math.min(Math.abs(speed), (kind === 'boat' ? 8 : 14) * step);
    speed -= Math.sign(speed) * drag;
  }

  if (input.handbrake && kind !== 'heli') {
    const brake = Math.min(Math.abs(speed), 34 * step);
    speed -= Math.sign(speed) * brake;
  }

  speed = Math.max(-maxSpd * 0.45, Math.min(maxSpd, speed));

  let yaw = car.yaw || 0;
  if (kind === 'heli') {
    // Helicopter can rotate in place and climb/descend!
    yaw += (input.steer || 0) * (car.turnSpeed || 2.2) * step;
    const climb = input.climb || 0;
    y = Math.max(0, Math.min(48, y + climb * 16 * step));
    if (y < 0.4 && Math.abs(speed) > 2) speed *= 0.85; // slow taxi on ground
  } else if (Math.abs(speed) > 0.4) {
    const dir = speed >= 0 ? 1 : -1;
    const speedFactor = Math.min(1, Math.abs(speed) / 6);
    const driftBoost = input.handbrake ? 1.35 : 1;
    yaw += (input.steer || 0) * (car.turnSpeed || 2.4) * speedFactor * driftBoost * dir * step;
  }

  const nx = car.x + Math.sin(yaw) * speed * step;
  const nz = car.z + Math.cos(yaw) * speed * step;
  const allowWater = kind === 'boat' || kind === 'heli';
  const radius = kind === 'bike' ? 1.1 : 1.9;
  const col = resolveBuildingCollisions(nx, nz, radius, buildings, y, { allowWater });

  // Keep regular ocean boat mostly in water/shoreline (airboat can ride swamp + nearby shore)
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

/** Shortest-angle interpolation. */
export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Find the closest drivable vehicle within PLAYER_RULES.enterCarRadius. */
export function findNearestCar(px, pz, cars, maxDist = PLAYER_RULES.enterCarRadius) {
  let best = null;
  let bestD = maxDist;
  for (const car of cars) {
    const d = Math.hypot(car.x - px, car.z - pz);
    if (d < bestD) {
      bestD = d;
      best = car;
    }
  }
  return best;
}

/** Bind the 2D game's 3 rewards onto the 3 landmark spots in the 3D world. */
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

/** Returns true if a prize is unlocked (Quà 3 unlocks after all other prizes are collected). */
export function isPrizeUnlocked(prize, prizes) {
  if (!prize.requiresOthers) return true;
  return prizes.every((other) => other === prize || other.collected);
}

/** Check if the player at (px, pz, py) collected any unlocked, uncollected prize. */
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

/** Build live Vietnamese hints with distance (meters), lock state, and compass arrow for the HUD. */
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

/** 8-way compass arrow in world space (+X = East/→, -Z = North/↑). */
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

/** Playful GTA wanted level state update. */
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

/**
 * Day / Golden Vice Sunset / Neon Vice Night lighting palette for phase ∈ [0, 1).
 * 0.00..0.45 = Sunny Crayon Day
 * 0.45..0.68 = Golden Pink Vice Sunset
 * 0.68..1.00 = Neon Vice Night
 */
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

/** Clean 4-character co-op room code (no ambiguous 0/O/1/I). */
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function generateRoomCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CHARS[Math.floor(rand() * ROOM_CHARS.length)];
  }
  return code;
}
