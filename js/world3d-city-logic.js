import { rewardOpensCinema } from './game-logic.js?v=137';
// Mèowami city layout rules (V_16): which way each building faces, where its door is,
// its collision walls, civic stations and NPC jobs. Pure data and math: no DOM, no THREE.
//
// Frames: a building's data keeps its world footprint (w along x, d along z).
// Its LOCAL frame has the front (door side) at +z. `facing` names the world side the front looks at.
//   S → local +z = world +z (the old default)   N → world -z
//   E → world +x                                W → world -x
// The yaw of a facing uses the game's atan2(x, z) convention, so a player with that yaw faces out of the door.

export const FACING_YAW = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
export const FACINGS = ['S', 'N', 'E', 'W'];

/** Frontage width and depth of a building in its local frame. */
export function localDims(b) {
  const f = b.facing || 'S';
  return f === 'E' || f === 'W' ? { lw: b.d, ld: b.w } : { lw: b.w, ld: b.d };
}

/** Local (lx along the front, lz out of the front) → world {x, z}. */
export function localToWorld(b, lx, lz) {
  switch (b.facing || 'S') {
    case 'N': return { x: b.x - lx, z: b.z - lz };
    case 'E': return { x: b.x + lz, z: b.z - lx };
    case 'W': return { x: b.x - lz, z: b.z + lx };
    default: return { x: b.x + lx, z: b.z + lz };
  }
}

/** World → local, the inverse of localToWorld. */
export function worldToLocal(b, x, z) {
  const dx = x - b.x;
  const dz = z - b.z;
  switch (b.facing || 'S') {
    case 'N': return { lx: -dx, lz: -dz };
    case 'E': return { lx: -dz, lz: dx };
    case 'W': return { lx: dz, lz: -dx };
    default: return { lx: dx, lz: dz };
  }
}

/** A local axis-aligned box → world AABB. */
export function localBoxToWorld(b, minLx, maxLx, minLz, maxLz) {
  const a = localToWorld(b, minLx, minLz);
  const c = localToWorld(b, maxLx, maxLz);
  return {
    minX: Math.min(a.x, c.x), maxX: Math.max(a.x, c.x),
    minZ: Math.min(a.z, c.z), maxZ: Math.max(a.z, c.z),
  };
}

/** The spot in front of the door, `out` meters from the front wall. */
export function doorPoint(b, out = 1.4) {
  const { ld } = localDims(b);
  return localToWorld(b, 0, ld / 2 + out);
}

/** Where a player stands after leaving through the door, facing out. */
export function exitPose(b, out = 2.2) {
  const p = doorPoint(b, out);
  return { x: p.x, y: 0, z: p.z, yaw: FACING_YAW[b.facing || 'S'] };
}

/**
 * Solid parts of a building as world AABBs.
 * - plain building: its footprint
 * - walk-in shop (`enterable`): 4 walls with a door gap in the front wall
 * - station with open garage bays (`bays`): a back block, side walls and pillars between bays
 */
export function buildingColliders(b) {
  const { lw, ld } = localDims(b);
  const hw = lw / 2;
  const hd = ld / 2;
  if (b.enterable && !b.doorEnterable) {
    const t = 0.7;
    const halfDoor = (b.doorW || 4.2) / 2;
    return [
      localBoxToWorld(b, -hw, hw, -hd, -hd + t),
      localBoxToWorld(b, -hw, -hw + t, -hd, hd),
      localBoxToWorld(b, hw - t, hw, -hd, hd),
      localBoxToWorld(b, -hw, -halfDoor, hd - t, hd),
      localBoxToWorld(b, halfDoor, hw, hd - t, hd),
    ].filter((r) => r.maxX > r.minX && r.maxZ > r.minZ);
  }
  if (b.bays) {
    const bayD = b.bays.depth;
    const frontZ = hd - bayD;
    const out = [localBoxToWorld(b, -hw, hw, -hd, frontZ)];
    if (b.bays.posts) {
      // open canopy: slim posts at the front edge only
      for (const p of canopyPosts(b)) out.push(localBoxToWorld(b, p.lx - 0.3, p.lx + 0.3, p.lz - 0.3, p.lz + 0.3));
      return out;
    }
    for (const [a, c] of bayWallSpans(b)) out.push(localBoxToWorld(b, a, c, frontZ, hd));
    return out;
  }
  return [{ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 }];
}

/** Local x spans of the solid walls and pillars between the open bays of a station. */
export function bayWallSpans(b) {
  const { lw } = localDims(b);
  const { count, width, wall = 0.8 } = b.bays;
  const spans = [];
  const total = count * width + (count + 1) * wall;
  const start = -total / 2;
  // outer side walls fill out to the building edge
  spans.push([-lw / 2, start + wall]);
  for (let i = 1; i < count; i++) {
    const x = start + i * (width + wall);
    spans.push([x, x + wall]);
  }
  spans.push([start + total - wall, lw / 2]);
  return spans.filter(([a, c]) => c - a > 0.05);
}

/** Local positions of the slim posts holding up an open canopy (gas station). */
export function canopyPosts(b) {
  const { lw, ld } = localDims(b);
  const z = ld / 2 - 0.6;
  return [-lw / 2 + 0.6, 0, lw / 2 - 0.6].map((lx) => ({ lx, lz: z }));
}

/** Center (world) and yaw of each open bay, for parking vehicles inside it. */
export function bayParkingSpots(b) {
  if (!b.bays) return [];
  const { count, width, wall = 0.8, depth } = b.bays;
  const { ld } = localDims(b);
  const total = count * width + (count + 1) * wall;
  const start = -total / 2;
  const spots = [];
  for (let i = 0; i < count; i++) {
    const lx = start + wall + i * (width + wall) + width / 2;
    const lz = ld / 2 - depth / 2;
    spots.push({ ...localToWorld(b, lx, lz), yaw: FACING_YAW[b.facing || 'S'] });
  }
  return spots;
}

/**
 * Road segments: center line, axis and span. `axis: 'x'` roads run north-south at a fixed x.
 * Built from the same numbers the renderer uses.
 */
export function roadSegments(world) {
  const segs = [];
  for (const rx of world.roadsX) {
    const zMin = rx === 168 ? -276 : -232;
    const zMax = rx === -224 ? 120 : 784;
    segs.push({ axis: 'x', at: rx, min: zMin, max: zMax });
  }
  for (const rz of world.roadsZ) {
    const xMin = rz === 224 ? -120 : -300;
    segs.push({ axis: 'z', at: rz, min: xMin, max: 176 });
  }
  return segs;
}

/** Gap from one face of a building to the nearest road edge in front of it, or Infinity. */
export function faceRoadGap(b, facing, segs, halfRoad = 8) {
  const minX = b.x - b.w / 2;
  const maxX = b.x + b.w / 2;
  const minZ = b.z - b.d / 2;
  const maxZ = b.z + b.d / 2;
  let best = Infinity;
  for (const s of segs) {
    if (facing === 'S' || facing === 'N') {
      if (s.axis !== 'z' || b.x < s.min || b.x > s.max) continue;
      const gap = facing === 'S' ? (s.at - halfRoad) - maxZ : minZ - (s.at + halfRoad);
      if (gap >= 0 && gap < best) best = gap;
    } else {
      if (s.axis !== 'x' || b.z < s.min || b.z > s.max) continue;
      const gap = facing === 'E' ? (s.at - halfRoad) - maxX : minX - (s.at + halfRoad);
      if (gap >= 0 && gap < best) best = gap;
    }
  }
  return best;
}

function pointInBox(x, z, b, pad) {
  return x >= b.x - b.w / 2 - pad && x <= b.x + b.w / 2 + pad
    && z >= b.z - b.d / 2 - pad && z <= b.z + b.d / 2 + pad;
}

/**
 * Pick each building's facing: the face closest to a road, as in a real street.
 * A face only counts when its door spot leaves room for a sidewalk (`minGap`) and is not
 * blocked by a neighbour. Buildings far from any road (beach, islands, piers) keep facing south.
 * An explicit `facing` in the data wins.
 */
export function assignFacings(buildings, world, { minGap = 2.4, maxGap = 34, isBlocked = null } = {}) {
  const segs = roadSegments(world);
  for (const b of buildings) {
    if (b.facing) continue;
    const ranked = FACINGS
      .map((f, order) => ({ f, order, gap: faceRoadGap(b, f, segs) }))
      .filter((c) => c.gap >= minGap && c.gap <= maxGap)
      .sort((a, c) => (a.gap - c.gap) || (a.order - c.order));
    let pick = 'S';
    for (const c of ranked) {
      const probe = { ...b, facing: c.f };
      const door = doorPoint(probe, 1.6);
      const far = doorPoint(probe, 3.2);
      const blocked = buildings.some((o) => o !== b && (pointInBox(door.x, door.z, o, 1.0) || pointInBox(far.x, far.z, o, 0.2)))
        || (isBlocked && (isBlocked(door.x, door.z) || isBlocked(far.x, far.z)));
      if (!blocked) { pick = c.f; break; }
    }
    b.facing = pick;
  }
  return buildings;
}

// ---------------------------------------------------------------------------
// Civic stations (V_16). Each replaces a duplicate generic building in place.
// ---------------------------------------------------------------------------

/** Station kinds with garage bays and the vehicles parked inside them. */
export const STATION_KINDS = {
  fire: { bays: { count: 2, width: 5.6, depth: 8.2, wall: 0.9 }, vehicle: 'firetruck' },
  police: { bays: { count: 2, width: 4.6, depth: 7.0, wall: 0.8 }, vehicle: 'police' },
  ambulance: { bays: { count: 2, width: 4.6, depth: 7.2, wall: 0.8 }, vehicle: 'ambulance' },
  gas: { bays: { count: 2, width: 6.0, depth: 7.6, wall: 0.6, posts: true }, vehicle: null },
};

// ---------------------------------------------------------------------------
// NPC jobs (V_16)
// ---------------------------------------------------------------------------

/** Each job: outfit colors, a hat shape, extras, and short Vietnamese lines for the speech bubble. */
export const NPC_JOBS = {
  police: {
    name: 'Cảnh sát', shirt: '#2f6fd6', pants: '#1f2f5c', hat: '#1f2f5c', hatShape: 'cap', extras: ['badge', 'belt', 'radio'],
    lines: ['Đi đường cẩn thận nha!', 'Khu này an toàn rồi 👮', 'Đội mũ khi lái xe nhé!', 'Tuần tra xong vòng này!'],
  },
  firefighter: {
    name: 'Lính cứu hỏa', shirt: '#e5322d', pants: '#3a3538', hat: '#ffd84a', hatShape: 'helmet', extras: ['stripes', 'belt'],
    lines: ['Phòng cháy hơn chữa cháy!', 'Gọi 114 khi có cháy nhé 🚒', 'Vòi rồng sẵn sàng!'],
  },
  medic: {
    name: 'Nhân viên y tế', shirt: '#fbf7ec', pants: '#7cc4f0', hat: '#fbf7ec', hatShape: 'none', extras: ['coat', 'cross', 'stethoscope'],
    lines: ['Uống đủ nước nha!', 'Cấp cứu gọi 115 🚑', 'Nhớ ngủ sớm đó!'],
  },
  worker: {
    name: 'Công nhân', shirt: '#ff944d', pants: '#3a5a8c', hat: '#ffd84a', hatShape: 'hardhat', extras: ['vest', 'belt'],
    lines: ['Công trình đang thi công!', 'Cẩn thận vật rơi nha 🚧', 'Xong ca rồi đi ăn phở!'],
  },
  student: {
    name: 'Học sinh', shirt: '#ffffff', pants: '#2f4f9c', hat: '#26221f', hatShape: 'none', extras: ['backpack', 'scarf'],
    lines: ['Sắp trễ học rồi! 🎒', 'Mai kiểm tra toán…', 'Ra chơi đá cầu không?'],
  },
  postman: {
    name: 'Bưu tá', shirt: '#2e8b57', pants: '#26221f', hat: '#2e8b57', hatShape: 'cap', extras: ['satchel'],
    lines: ['Thư của bạn đây! ✉️', 'Hôm nay giao 50 thư!', 'Bưu điện mở tới 6 giờ!'],
  },
  chef: {
    name: 'Đầu bếp', shirt: '#fbf7ec', pants: '#26221f', hat: '#fbf7ec', hatShape: 'chef', extras: ['apron'],
    lines: ['Phở nóng đây! 🍜', 'Nêm nếm vừa ăn chưa?', 'Quán mở tới khuya nha!'],
  },
  office: {
    name: 'Nhân viên văn phòng', shirt: '#dfe9f5', pants: '#3a3538', hat: '#3a3538', hatShape: 'none', extras: ['tie', 'briefcase'],
    lines: ['Họp lúc 9 giờ…', 'Cà phê sữa đá thôi ☕', 'Deadline dí quá!'],
  },
  vendor: {
    name: 'Người bán hàng', shirt: '#ff7eb6', pants: '#6b4f9c', hat: '#e8c070', hatShape: 'conical', extras: ['apron'],
    lines: ['Bánh mì nóng giòn đây!', 'Mua giùm ủng hộ nha!', 'Trà đá miễn phí!'],
  },
  elder: {
    name: 'Cư dân lớn tuổi', shirt: '#c9b38a', pants: '#6b5a4a', hat: '#b9b2a6', hatShape: 'none', extras: ['cane'],
    lines: ['Ngày xưa phố này toàn ruộng…', 'Đi chậm thôi con!', 'Tập dưỡng sinh không?'],
  },
  imperial_guard: {
    name: 'Cấm vệ quân', shirt: '#b82924', pants: '#3a2420', hat: '#e6b83a', hatShape: 'imperial', extras: ['gold_sash', 'belt', 'halberd'],
    lines: ['Hoàng Thành nghiêm trang, giữ trật tự nhé!', 'Đi ngay cổng chính để vào sân Ngọ Môn!', 'Cấm vệ canh gác ngày đêm!'],
  },
  scholar: {
    name: 'Nhà nho', shirt: '#2b5876', pants: '#f5ecd7', hat: '#26221f', hatShape: 'turban', extras: ['robe', 'scroll'],
    lines: ['Hiền tài là nguyên khí của quốc gia!', 'Bia tiến sĩ lưu danh ngàn đời!', 'Khuê Văn Các soi bóng giếng Thiên Quang!'],
  },
  heritage_keeper: {
    name: 'Người giữ phố cổ', shirt: '#d98a2b', pants: '#4a3728', hat: '#e8c070', hatShape: 'conical', extras: ['gold_sash', 'hand_lantern'],
    lines: ['Giữ gìn mái ngói rêu phong nhé bạn!', 'Chiều tối đèn lồng lung linh cả con phố!', 'Mời ghé tham quan di tích cổ!'],
  },
  security_guard: {
    name: 'Bảo vệ khu vực', shirt: '#eef5fc', pants: '#1c2b4a', hat: '#1c2b4a', hatShape: 'cap', extras: ['badge', 'belt', 'radio'],
    lines: ['Chào mừng quý khách tới tham quan!', 'Cần chỉ đường cứ hỏi mình nha!', 'Khu vực luôn an toàn và sạch đẹp!'],
  },
};

export const NPC_JOB_IDS = Object.keys(NPC_JOBS);

// Which jobs show up near which kind of building. Weights, not exact shares.
const NEAR_STATION_JOB = { fire: 'firefighter', police: 'police', ambulance: 'medic', school: 'student', post: 'postman' };
const THEME_JOBS = {
  cafe: ['chef', 'vendor', 'office'], bakery: ['chef', 'vendor'], office: ['office', 'office', 'worker'],
  clinic: ['medic', 'elder'], shop: ['vendor', 'office'], home: ['elder', 'student'], gym: ['student', 'office'],
  cinema: ['student', 'office'], arcade: ['student'], studio: ['student', 'office'], beach: ['vendor', 'elder'],
  civic: ['office', 'police'], observatory: ['student', 'elder'], rooftop_lounge: ['office'],
};
const DISTRICT_JOBS = {
  'dai-hoc': ['student', 'student', 'student'], 'cang-meowami': ['worker', 'worker'], 'san-bay': ['worker', 'office'],
  'pho-dem': ['vendor', 'chef'], 'trung-tam': ['office', 'office'], 'bai-bien': ['vendor'],
  'ha-noi': ['vendor', 'chef', 'scholar', 'heritage_keeper'], 'hue-hoi-an': ['vendor', 'heritage_keeper', 'imperial_guard', 'elder'],
  'sai-gon': ['office', 'vendor', 'security_guard', 'chef'], 'ha-long': ['vendor', 'security_guard', 'heritage_keeper'],
  'sa-pa': ['heritage_keeper', 'vendor', 'elder'], 'da-lat': ['vendor', 'chef', 'student', 'elder'],
  'mekong': ['vendor', 'chef', 'heritage_keeper'], 'phu-quoc': ['vendor', 'security_guard', 'chef'],
};

/**
 * Pick a job for an NPC from where it stands: the station or building next to it, then the district.
 * `rand` is 0..1 (pass a seeded value so every co-op player gets the same city).
 * Returns null for about a third of the crowd so plain townsfolk stay.
 */
export function pickNpcJob({ nearBuilding = null, district = null, rand = 0 } = {}) {
  if (nearBuilding?.civic && NEAR_STATION_JOB[nearBuilding.civic] && rand < 0.85) {
    return NEAR_STATION_JOB[nearBuilding.civic];
  }
  if (rand < 0.3) return null;
  const pool = [
    ...(THEME_JOBS[nearBuilding?.roomTheme] || []),
    ...(DISTRICT_JOBS[district] || []),
    'office', 'student', 'worker', 'vendor', 'elder',
  ];
  const t = (rand - 0.3) / 0.7;
  return pool[Math.min(pool.length - 1, Math.floor(t * pool.length))];
}

// ---------------------------------------------------------------------------
// Police foot patrols (V_16): pairs of officers walking a loop of sidewalk corners.
// ---------------------------------------------------------------------------

/** Sidewalk loop around the block whose corner intersections are (x0,z0)-(x1,z1). */
export function blockPatrolRoute(x0, z0, x1, z1, inset = 10.8) {
  const ax = Math.min(x0, x1) + inset;
  const bx = Math.max(x0, x1) - inset;
  const az = Math.min(z0, z1) + inset;
  const bz = Math.max(z0, z1) - inset;
  return [[ax, az], [bx, az], [bx, bz], [ax, bz]];
}

/** Move a walker along a closed route at `speed`. Returns the new state with yaw facing the way it walks. */
export function stepPatrol(state, route, speed, dt) {
  let { leg = 0, x, z } = state;
  let left = speed * (Number.isFinite(dt) && dt > 0 ? dt : 0); // V_62: never backwards
  let yaw = state.yaw || 0;
  for (let guard = 0; guard < 8 && left > 0; guard++) {
    const [tx, tz] = route[(leg + 1) % route.length];
    const dx = tx - x;
    const dz = tz - z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-6) { leg = (leg + 1) % route.length; continue; }
    yaw = Math.atan2(dx, dz);
    if (dist <= left) {
      x = tx; z = tz; left -= dist;
      leg = (leg + 1) % route.length;
    } else {
      x += (dx / dist) * left;
      z += (dz / dist) * left;
      left = 0;
    }
  }
  return { leg, x, z, yaw };
}

// ---------------------------------------------------------------------------
// Prize cinema (V_16): the third prize plays its video full screen for everyone.
// ---------------------------------------------------------------------------

/** True when collecting this prize should open the full-screen cinema (it has a video). */
export function prizeOpensCinema(prize) {
  return rewardOpensCinema(prize?.reward); // V_33: any video prize, the same rule as the 2D arena
}

// ---------------------------------------------------------------------------------------------
// V_18 roofs you can land on. One walkable surface per building, matching what the renderer
// draws (js/world3d-art.js): flat roofs at the roof slab, villas with a pitched (pyramid) roof.
// Rooftop props (crowns, billboards, tanks) are not solid: only the roof surface is.
// ---------------------------------------------------------------------------------------------

const FLAT_ROOF_FEATURES = new Set(['pool', 'helipad', 'garden', 'billboard', 'ac_units', 'water_tower', 'neon_crown']);

/** Height of the roof slab above b.h for each archetype (the rim the renderer puts on top). */
export function roofSlabOffset(b) {
  const flat = Boolean(b.roofFeature && FLAT_ROOF_FEATURES.has(b.roofFeature));
  switch (b.arch) {
    case 'shophouse': return 0.48;
    case 'villa': return flat ? 0.55 : 0;
    case 'loft': return 0.5;
    case 'civic': return b.bays ? 0 : 0.22;
    case 'kiosk': return 0.56;
    case 'industrial': return flat ? 0 : 0.85;
    default: return 0;
  }
}

/** The villa's pitched roof: a 4-sided cone turned 45°, i.e. a square pyramid (world3d-art.js). */
export function villaPitch(b) {
  const flat = Boolean(b.roofFeature && FLAT_ROOF_FEATURES.has(b.roofFeature));
  if (b.arch !== 'villa' || flat) return null;
  const pitchH = Math.min(4.6, Math.max(2.6, Math.min(b.w, b.d) * 0.42));
  const half = (Math.max(b.w, b.d) * 0.75) / Math.SQRT2;
  return { pitchH, half };
}

/** Walkable roof platform for one building (world frame), or null for the hotel (it has its own). */
export function roofPlatform(b) {
  if (!b || !b.h || b.id === 'hotel-meo') return null;
  const pitch = villaPitch(b);
  if (pitch) {
    return {
      id: `roof-${b.id}`, roof: true, axis: 'pyramid', cx: b.x, cz: b.z,
      minX: b.x - pitch.half, maxX: b.x + pitch.half, minZ: b.z - pitch.half, maxZ: b.z + pitch.half,
      y0: b.h, y1: b.h + pitch.pitchH, half: pitch.half,
    };
  }
  return {
    id: `roof-${b.id}`, roof: true,
    minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2,
    y: b.h + roofSlabOffset(b),
  };
}

// === V_21: traffic keeps right, the Vietnamese way ===
// Each route is a loop of road-centre corners plus its direction of travel. The lane points are
// the corners pushed to the RIGHT of the travel direction, so every segment drives on the right
// half of its road, whatever way the loop turns. Cars use the middle of the right half,
// motorbikes ride the right edge of the road (where scooters ride in Vietnam).
// Right of heading (hx, hz) in the game's frame (x right, z toward the camera, atan2(x, z) yaw) is (-hz, hx).

export const TRAFFIC_LOOP_CENTERS = {
  outerCW: [[112, 112], [0, 112], [0, -112], [112, -112]],
  outerCCW: [[-112, -112], [112, -112], [112, 112], [-112, 112]],
  innerCW: [[0, -112], [112, -112], [112, 0], [0, 0]],
  beachLoop: [[168, -112], [112, -112], [112, 112], [168, 112]],
  westLoop: [[-224, 0], [-112, 0], [-112, -112], [-224, -112]],
  southLoop: [[0, 112], [-112, 112], [-112, 0], [0, 0]],
  hotelLoop: [[112, 0], [112, -112], [0, -112], [0, 0]],
  saigonLoop: [[0, 336], [112, 336], [112, 448], [0, 448]],
  heritageLoop: [[-112, 224], [0, 224], [0, 448], [-112, 448]],
  coastalSouthLoop: [[112, 224], [168, 224], [168, 448], [112, 448]],
  busLoop: [[112, 448], [0, 448], [0, -112], [112, -112]], // V_80: the bus line, from Sài Gòn to the night market and back
  highlandSouthLoop: [[-112, 560], [0, 560], [0, 672], [-112, 672]], // V_137: Tây Bắc & Đà Lạt loop
  mekongLoop: [[0, 560], [112, 560], [112, 672], [0, 672]], // V_137: Miền Tây sông nước loop
};

/** How far right of the road centre each kind of vehicle drives (roads are 16 m wide). */
export const LANE_OFFSETS = { car: 4, bike: 6.2 };

/** Unit right-hand vector of the segment a → b. */
export function rightOf(a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  return [-dz / len, dx / len];
}

/** Lane points of a loop of road-centre corners, offset `offset` metres to the right of travel. */
export function laneLoop(centers, offset = LANE_OFFSETS.car) {
  const n = centers.length;
  return centers.map((c, i) => {
    const prev = centers[(i - 1 + n) % n];
    const next = centers[(i + 1) % n];
    const rIn = rightOf(prev, c);
    const rOut = rightOf(c, next);
    // Corners are right angles, so the two offsets just add up.
    return [c[0] + (rIn[0] + rOut[0]) * offset, c[1] + (rIn[1] + rOut[1]) * offset];
  });
}

const LANE_CACHE = { bike: new Map(), car: new Map() };
/** Lane points for a named loop and vehicle kind ('bike' rides the edge, everything else the lane middle). */
export function trafficLane(loopName, kind = 'car') {
  const side = kind === 'bike' ? 'bike' : 'car';
  let lane = LANE_CACHE[side].get(loopName);
  if (!lane) {
    const centers = TRAFFIC_LOOP_CENTERS[loopName];
    if (!centers) return null;
    lane = laneLoop(centers, LANE_OFFSETS[side]);
    LANE_CACHE[side].set(loopName, lane);
  }
  return lane;
}

/** How far ahead on its own lane line a driver aims (m). */
export const LANE_LOOK = 14;
/**
 * V_122: where to steer on the way from corner `a` to corner `b`: a point on the lane line a little ahead, written into
 * `out`. Aiming at the far corner itself left a car 1.5 m off its line for a whole street, against the scooters beside it.
 */
export function laneAim(out, x, z, a, b, look = LANE_LOOK) {
  const lx = b[0] - a[0]; const lz = b[1] - a[1];
  const len = Math.hypot(lx, lz) || 1;
  const at = Math.min(len, Math.max(0, ((x - a[0]) * lx + (z - a[1]) * lz) / len) + look);
  out.x = a[0] + (lx / len) * at; out.z = a[1] + (lz / len) * at;
  return out;
}

/** V_92 (out of _stepTraffic): the vehicle this one must brake for, in its lane within 9.5 m, or null. Runs for every pair of cars, so it leaves early and makes nothing. */
export function carAhead(car, cars, fx, fz, skip = null) {
  const { x, z } = car;
  for (let i = 0; i < cars.length; i++) {
    const other = cars[i];
    const dx = other.x - x;
    if (dx > 9.5 || dx < -9.5) continue;
    const dz = other.z - z;
    if (dz > 9.5 || dz < -9.5 || other === car || other === skip) continue; // V_106: `skip` is the one it goes around
    // V_21: only for a vehicle in this lane (scooters on the edge do not hold cars up).
    if (dx * fx + dz * fz <= 2.2 || Math.abs(dx * fz - dz * fx) >= 1.7 || dx * dx + dz * dz >= 90.25) continue;
    if (other.kind === 'heli' || other.kind === 'plane' || other.kind === 'boat') continue;
    return other;
  }
  return null;
}

const halfWide = (c) => (c.kind === 'bike' ? 0.45 : 1.05);

/**
 * V_108: two that turn into one lane side by side. carAhead sees nobody (neither is in front), so they drove on one
 * inside the other for minutes. The one that is behind, even by a hand, eases off until there is a gap.
 */
export function givesWay(car, cars, fx, fz, skip = null) {
  for (let i = 0; i < cars.length; i++) {
    const other = cars[i];
    const dx = other.x - car.x;
    if (dx > 4.6 || dx < -4.6) continue;
    const dz = other.z - car.z;
    if (dz > 4.6 || dz < -4.6 || other === car || other === skip) continue;
    if (other.kind === 'heli' || other.kind === 'plane' || other.kind === 'boat' || Math.abs(other.speed || 0) < 0.5) continue;
    const ahead = dx * fx + dz * fz;
    if (ahead < -0.05 || ahead > 4.4 || Math.abs(dx * fz - dz * fx) > halfWide(car) + halfWide(other)) continue;
    if (Math.sin(other.yaw) * fx + Math.cos(other.yaw) * fz < 0.5) continue; // not the same way
    if (ahead > 0.05 || car.id > other.id) return true;
  }
  return false;
}

/** V_92 (out of _stepTraffic): is a crossing [x, z] just ahead? V_57: stop before the zebra, bumper included. */
export function crossingAhead(car, crossings, fx, fz) {
  for (let i = 0; i < crossings.length; i++) {
    const dx = crossings[i][0] - car.x;
    const dz = crossings[i][1] - car.z;
    const ahead = dx * fx + dz * fz;
    if (ahead > 14.5 && ahead < 24 && Math.abs(dx * fz - dz * fx) < 7) return true;
  }
  return false;
}

/** All lanes of one vehicle kind, keyed by loop name. */
export function trafficLanes(kind = 'car') {
  const out = {};
  for (const name of Object.keys(TRAFFIC_LOOP_CENTERS)) out[name] = trafficLane(name, kind);
  return out;
}

/**
 * Closest point on any lane to (x, z): where a car joins traffic (spawn, NPC takeover).
 * Returns the loop, the point, the yaw along the lane and the index of the next corner.
 */
export function nearestLaneEntry(lanes, x, z) {
  let best = null;
  for (const [loop, pts] of Object.entries(lanes || {})) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len2 = dx * dx + dz * dz || 1;
      // Keep a little away from the corners so the car is clearly on one segment.
      const t = Math.max(0.04, Math.min(0.96, ((x - a[0]) * dx + (z - a[1]) * dz) / len2));
      const px = a[0] + dx * t;
      const pz = a[1] + dz * t;
      const d = Math.hypot(px - x, pz - z);
      if (!best || d < best.d) {
        best = { loop, pt: [px, pz], yaw: Math.atan2(dx, dz), waypointIdx: (i + 1) % n, d };
      }
    }
  }
  return best;
}

/** V_21: did a statically culled object move away from where it was collected? (metres) */
export function detailItemMoved(item, x, z, tolerance = 0.5) {
  return Math.hypot(x - item.mx, z - item.mz) > tolerance;
}

/** The crossings with traffic lights. */
export const INTERSECTIONS = [
  [0, 0], [112, 0], [-112, 0], [0, -112], [0, 112],
  [112, -112], [112, 112], [-112, -112], [168, 0], [-224, 0],
  [168, -112], [168, 112], [0, 224], [112, 224],
  [0, 336], [112, 336], [-112, 336], [0, 448], [112, 448],
  [-112, 560], [0, 560], [112, 560], [168, 560],
  [-112, 672], [0, 672], [112, 672], [168, 672],
];
