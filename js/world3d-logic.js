// Pure game rules, map layout, physics, and prize hint logic for the 3D Crayon Vice City world.
// Zero DOM or Three.js dependencies so everything can be unit tested with `npm test`.

export const WORLD = {
  minX: -96,
  maxX: 93, // shoreline; pier extends further east inside PIER_BOUNDS
  minZ: -96,
  maxZ: 96,
  roadWidth: 14,
  roadsX: [-56, 0, 56],
  roadsZ: [-56, 0, 56],
  beachStartX: 66,
  oceanStartX: 93,
  pier: { minX: 90, maxX: 106, minZ: -4.5, maxZ: 4.5 },
};

// Static AABB colliders (buildings & big props). Kept clear of roads, sidewalks, park center, and prize plazas.
export const BUILDINGS = [
  // NE Block (10..46, -46..-10): Khách Sạn Meo — grand hotel with zigzag rooftop climb for Quà 3!
  { id: 'hotel-meo', x: 28, z: -41, w: 28, d: 10, h: 22, color: '#ff7eb6', accent: '#ffe14d', label: 'KHÁCH SẠN MEO', style: 'deco' },
  { id: 'vice-boba', x: 15, z: -19, w: 10, d: 14, h: 13, color: '#7ce8c8', accent: '#ff7eb6', label: 'TRÀ SỮA VICE', style: 'deco' },
  { id: 'palm-club', x: 42, z: -19, w: 8, d: 14, h: 15, color: '#ffd166', accent: '#6ec6ff', label: 'CLB PALM', style: 'deco' },

  // NW Block (-46..-10, -46..-10): Downtown Crayon District
  { id: 'cafe-van', x: -34, z: -34, w: 16, d: 14, h: 18, color: '#8fd3ff', accent: '#ffe14d', label: 'CÀ PHÊ VĂN NGU', style: 'tower' },
  { id: 'crayon-mart', x: -17, z: -34, w: 12, d: 14, h: 11, color: '#ffb36b', accent: '#ff5d73', label: 'SIÊU THỊ BÚT SÁP', style: 'shop' },
  { id: 'cinema-6d', x: -28, z: -17, w: 24, d: 10, h: 14, color: '#b892ff', accent: '#ffe14d', label: 'RẠP PHIM 6D', style: 'deco' },

  // SW Block (-46..-10, 10..46): Kid-drawn crayon neighborhood (houses like the 2D reference!)
  { id: 'pink-house', x: -35, z: 20, w: 13, d: 12, h: 9, color: '#f06bb4', accent: '#ff5d73', label: 'NHÀ HỒNG', style: 'house' },
  { id: 'purple-house', x: -18, z: 20, w: 12, d: 11, h: 9, color: '#8f6ed5', accent: '#ffe14d', label: 'NHÀ TÍM', style: 'house' },
  { id: 'sunny-house', x: -35, z: 38, w: 14, d: 11, h: 8, color: '#ffe14d', accent: '#6cc24a', label: 'TIỆM BÁNH', style: 'house' },
  { id: 'mint-garage', x: -18, z: 38, w: 13, d: 12, h: 8, color: '#6dd5b4', accent: '#ff7eb6', label: 'GARA XE', style: 'shop' },

  // Outer North Strip (Z = -78)
  { id: 'north-tower-1', x: -28, z: -78, w: 22, d: 14, h: 24, color: '#ff9ebb', accent: '#7cc4f0', label: 'VICE TOWER', style: 'tower' },
  { id: 'north-tower-2', x: 28, z: -78, w: 24, d: 14, h: 20, color: '#7cc4f0', accent: '#ffe14d', label: 'LEONIDA PLAZA', style: 'tower' },

  // Outer South Strip (Z = 78)
  { id: 'south-shop-1', x: -28, z: 78, w: 20, d: 14, h: 12, color: '#ffc971', accent: '#f06bb4', label: 'CHỢ ĐÊM', style: 'shop' },
  { id: 'south-shop-2', x: 28, z: 78, w: 20, d: 14, h: 14, color: '#a3e47d', accent: '#ff7eb6', label: 'SÂN BÓNG', style: 'deco' },

  // Outer West Strip (X = -78)
  { id: 'west-1', x: -78, z: -28, w: 14, d: 22, h: 16, color: '#c4a1ff', accent: '#ffe14d', label: 'TRƯỜNG HỌC', style: 'deco' },
  { id: 'west-2', x: -78, z: 28, w: 14, d: 22, h: 11, color: '#ff8a80', accent: '#ffffff', label: 'TRẠM CẢNH SÁT', style: 'shop' },
];

// Walkable elevated ramps, balconies, and rooftop of Khách Sạn Meo for reaching Quà 3!
export const HOTEL_PLATFORMS = [
  // Ramp 1: ground (x=15, y=0) -> balcony 1 (x=29, y=6.5)
  { id: 'hotel-ramp-1', minX: 15, maxX: 29, minZ: -36, maxZ: -32.2, y0: 0, y1: 6.5, axis: 'x', color: '#ffe14d' },
  // Balcony 1 (east landing)
  { id: 'hotel-balc-1', minX: 29, maxX: 36, minZ: -36, maxZ: -29, y: 6.5, color: '#ff9ebb' },
  // Ramp 2: balcony 1 (x=35, y=6.5) -> balcony 2 (x=21, y=13.5)
  { id: 'hotel-ramp-2', minX: 21, maxX: 35, minZ: -32.2, maxZ: -29, y0: 13.5, y1: 6.5, axis: 'x', color: '#7ce8c8' },
  // Balcony 2 (west landing)
  { id: 'hotel-balc-2', minX: 15, maxX: 21, minZ: -36, maxZ: -29, y: 13.5, color: '#ff9ebb' },
  // Ramp 3: balcony 2 (x=21, y=13.5) -> rooftop (x=36, y=22)
  { id: 'hotel-ramp-3', minX: 21, maxX: 36, minZ: -36, maxZ: -32.2, y0: 13.5, y1: 22, axis: 'x', color: '#ffe14d' },
  // Bridge onto the rooftop edge
  { id: 'hotel-roof-bridge', minX: 35, maxX: 41, minZ: -36.5, maxZ: -32.2, y: 22, color: '#ff9ebb' },
  // Khách Sạn Meo Rooftop Terrace
  { id: 'hotel-rooftop', minX: 14, maxX: 42, minZ: -46, maxZ: -36, y: 22, color: '#ffe14d' },
];

// 3 iconic landmark locations for the 3 prizes from the 2D game.
// Quà 3 is locked until Quà 1 & 2 are found, and sits on top of Khách Sạn Meo (hardest & last)!
export const PRIZE_SPOTS = [
  {
    spotId: 'beach-pier',
    x: 100,
    y: 0,
    z: 0,
    beaconColor: '#ffd84a',
    landmark: 'Cầu Gỗ Bãi Biển',
    hint: 'Đi thẳng ra bãi biển phía Đông, quà nằm cuối cầu gỗ! 🏖️',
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

export const VEHICLE_SPECS = [
  { id: 'pink-sports', name: 'Siêu xe Hồng', color: '#ff6fb5', accent: '#ffe14d', maxSpeed: 30, accel: 26, turnSpeed: 2.6, convertible: true, x: 7, z: 8, yaw: 0, parked: true },
  { id: 'taxi', name: 'Taxi Vàng', color: '#ffd84a', accent: '#26221f', maxSpeed: 24, accel: 20, turnSpeed: 2.4, taxi: true, x: -3.5, z: -30, yaw: Math.PI, loop: 'innerCW' },
  { id: 'police', name: 'Xe Cảnh Sát', color: '#4da6ff', accent: '#ffffff', maxSpeed: 28, accel: 24, turnSpeed: 2.5, police: true, x: 52.5, z: -20, yaw: 0, loop: 'outerCCW' },
  { id: 'icecream', name: 'Xe Kem Bạc Hà', color: '#7ce8c8', accent: '#ff7eb6', maxSpeed: 21, accel: 17, turnSpeed: 2.2, van: true, x: 3.5, z: 36, yaw: 0, loop: 'outerCW' },
  { id: 'red-coupe', name: 'Xe Đỏ Thể Thao', color: '#ff5252', accent: '#ffe14d', maxSpeed: 29, accel: 25, turnSpeed: 2.55, x: -52.5, z: 20, yaw: Math.PI, loop: 'outerCCW' },
  { id: 'purple-buggy', name: 'Xe Bãi Biển Tím', color: '#b892ff', accent: '#ffe14d', maxSpeed: 25, accel: 22, turnSpeed: 2.7, convertible: true, x: 59.5, z: 16, yaw: Math.PI, parked: true },
];

export const PLAYER_RULES = {
  walkSpeed: 10.5,
  sprintSpeed: 16.5,
  jumpVel: 10.5,
  gravity: 28,
  radius: 0.75,
  enterCarRadius: 4.5,
  prizePickupRadius: 3.6,
  wantedDecaySec: 12,
};

/** Clamp a position to the playable island + wooden pier. */
export function clampToWorld(x, z, radius = 0.75) {
  const inPierZ = z >= WORLD.pier.minZ + radius * 0.4 && z <= WORLD.pier.maxZ - radius * 0.4;
  const maxX = inPierZ ? WORLD.pier.maxX - radius : WORLD.maxX - radius;
  let nx = Math.max(WORLD.minX + radius, Math.min(maxX, x));
  let nz = Math.max(WORLD.minZ + radius, Math.min(WORLD.maxZ - radius, z));
  // If on the pier past the shoreline, keep Z inside the pier railings.
  if (nx > WORLD.maxX - radius) {
    nz = Math.max(WORLD.pier.minZ + radius * 0.5, Math.min(WORLD.pier.maxZ - radius * 0.5, nz));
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
    // Step up onto ramps/ledges smoothly when feet are near or above the surface
    if (py <= y + 1.6 && py > best) {
      best = py;
    }
  }
  return best;
}

/** Resolve circle-vs-AABB collisions against all buildings. Returns { x, z, hit }. */
export function resolveBuildingCollisions(x, z, radius, buildings = BUILDINGS, y = 0) {
  let rx = x;
  let rz = z;
  let hit = false;
  for (const b of buildings) {
    // Allow walking freely on top of a building's rooftop!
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
        // Inside the box: push out along shallowest axis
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
  const clamped = clampToWorld(rx, rz, radius);
  return { x: clamped.x, z: clamped.z, hit };
}

/**
 * Step on-foot player movement in XZ + jump Y (with elevated ramps/balconies/rooftops).
 * input: { forward (-1..1), right (-1..1), sprint (bool), jump (bool), cameraYaw (rad) }
 */
export function stepPlayer(player, input, dt, buildings = BUILDINGS, platforms = HOTEL_PLATFORMS) {
  const step = Math.min(dt, 0.05);
  const speed = input.sprint ? PLAYER_RULES.sprintSpeed : PLAYER_RULES.walkSpeed;

  // Forward direction in XZ from cameraYaw (0 = -Z, PI/2 = -X, standard Three.js Y-up yaw)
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
 * Step arcade GTA vehicle driving physics.
 * input: { throttle (-1..1), steer (-1..1, +1 = left), handbrake (bool), boost (bool) }
 */
export function stepVehicle(car, input, dt, buildings = BUILDINGS) {
  const step = Math.min(dt, 0.05);
  const maxSpd = (car.maxSpeed || 26) * (input.boost ? 1.28 : 1);
  const accel = (car.accel || 22) * (input.boost ? 1.35 : 1);
  let speed = car.speed || 0;

  if (input.throttle > 0.05) {
    speed += accel * input.throttle * step;
  } else if (input.throttle < -0.05) {
    speed += accel * 0.85 * input.throttle * step;
  } else {
    // Natural rolling friction
    const drag = Math.min(Math.abs(speed), 14 * step);
    speed -= Math.sign(speed) * drag;
  }

  if (input.handbrake) {
    const brake = Math.min(Math.abs(speed), 34 * step);
    speed -= Math.sign(speed) * brake;
  }

  speed = Math.max(-maxSpd * 0.45, Math.min(maxSpd, speed));

  let yaw = car.yaw || 0;
  if (Math.abs(speed) > 0.4) {
    const dir = speed >= 0 ? 1 : -1;
    const speedFactor = Math.min(1, Math.abs(speed) / 6);
    const driftBoost = input.handbrake ? 1.35 : 1;
    yaw += (input.steer || 0) * (car.turnSpeed || 2.4) * speedFactor * driftBoost * dir * step;
  }

  const nx = car.x + Math.sin(yaw) * speed * step;
  const nz = car.z + Math.cos(yaw) * speed * step;
  const col = resolveBuildingCollisions(nx, nz, 1.9, buildings);
  if (col.hit) {
    speed *= -0.25;
  }

  return {
    ...car,
    x: col.x,
    z: col.z,
    yaw,
    speed,
    hitWall: col.hit,
  };
}

/** Shortest-angle interpolation. */
export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Find the closest drivable car within PLAYER_RULES.enterCarRadius. */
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

/**
 * Bind the 2D game's 3 rewards onto the 3 landmark spots in the 3D world.
 */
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

/**
 * Check if the player at (px, pz, py) collected any unlocked, uncollected prize.
 * Returns the newly collected prize object or null.
 */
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

/**
 * Build live Vietnamese hints with distance (meters), lock state, and compass arrow for the HUD.
 */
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
  // angle 0 = East (+X), PI/2 = South (+Z), -PI/2 = North (-Z)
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
