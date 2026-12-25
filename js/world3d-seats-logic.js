// Pure seat, outdoor chair, and walk-in interior furnishing planners for Mèowami City (V_64).
// Zero DOM, zero THREE: every builder returns plain geometry specs and world-space spots so
// world3d-art.js draws them via static batched boxes/cylinders and unit tests verify reachability.
import { FACING_YAW, localDims, localToWorld } from './world3d-city-logic.js?v=119';
import { interiorKindFor } from './world3d-interior-logic.js?v=119';
import { findNearestWorldSpot } from './world3d-room-actions-logic.js?v=119';

const WALK_IN_PALETTES = Object.assign(Object.create(null), {
  hotel: { seat: '#ff7eb6', accent: '#ffd84a', table: '#8a5a3a', trim: '#b892ff', stair: '#ffd84a' },
  cafe: { seat: '#ff9ebb', accent: '#7ce8c8', table: '#c98a5b', trim: '#ffe14d', stair: '#d49a6a' },
  tea: { seat: '#7ce8c8', accent: '#ff7eb6', table: '#fffdf5', trim: '#ffe14d', stair: '#d49a6a' },
  restaurant: { seat: '#ff5d73', accent: '#ffe14d', table: '#c98a5b', trim: '#ff944d', stair: '#d49a6a' },
  bank: { seat: '#4da6ff', accent: '#ffd84a', table: '#dceeff', trim: '#26221f', stair: '#dcd8cf' },
  civic: { seat: '#4da6ff', accent: '#ffe14d', table: '#dceeff', trim: '#26221f', stair: '#dcd8cf' },
  police: { seat: '#4da6ff', accent: '#ffe14d', table: '#dceeff', trim: '#26221f', stair: '#dcd8cf' },
  cinema: { seat: '#e5322d', accent: '#ffe14d', table: '#2b182e', trim: '#ff4d6d', stair: '#392963' },
  arcade: { seat: '#ff4fd8', accent: '#4df5ff', table: '#392963', trim: '#ffe14d', stair: '#4df5ff' },
  garage: { seat: '#ff944d', accent: '#ffe14d', table: '#504e54', trim: '#4df5ff', stair: '#dcd8cf' },
  airport: { seat: '#4da6ff', accent: '#7ce8c8', table: '#ece6d8', trim: '#ffe14d', stair: '#dcd8cf' },
  mart: { seat: '#ffe14d', accent: '#7ce8c8', table: '#fffdf5', trim: '#ff7eb6', stair: '#d49a6a' },
});

function walkInPalette(b) {
  const id = String(b?.id || '');
  if (id.includes('hotel')) return WALK_IN_PALETTES.hotel;
  if (id.includes('boba')) return WALK_IN_PALETTES.tea;
  if (id.includes('cafe')) return WALK_IN_PALETTES.cafe;
  if (id.includes('pho')) return WALK_IN_PALETTES.restaurant;
  if (id.includes('bank')) return WALK_IN_PALETTES.bank;
  if (id.includes('police')) return WALK_IN_PALETTES.police;
  if (id.includes('cinema')) return WALK_IN_PALETTES.cinema;
  if (id.includes('arcade')) return WALK_IN_PALETTES.arcade;
  if (id.includes('garage')) return WALK_IN_PALETTES.garage;
  if (id.includes('airport')) return WALK_IN_PALETTES.airport;
  if (id.includes('mart')) return WALK_IN_PALETTES.mart;
  const kind = interiorKindFor(b);
  return Object.hasOwn(WALK_IN_PALETTES, kind) ? WALK_IN_PALETTES[kind] : WALK_IN_PALETTES.mart;
}

function worldSeat(b, lx, ly, lz, localYaw, extra = {}) {
  const p = localToWorld(b, lx, lz);
  const baseYaw = FACING_YAW[b.facing || 'S'] || 0;
  return {
    type: 'sit',
    x: p.x,
    y: ly,
    z: p.z,
    yaw: baseYaw + localYaw,
    groundY: extra.groundY ?? 0,
    ...extra,
  };
}

/**
 * Pure furnishing + staircase + sittable seat plan for a walk-in (`enterable`) ground floor.
 * All geometry (`boxes`, `cyls`, `stairs`) is in the building's local frame (front = +z).
 * All `spots` are returned in world coordinates so they drop straight into `_worldSpotGrid`.
 */
export function walkInInteriorPlan(b) {
  if (!b || !b.enterable || b.doorEnterable) return null;
  const { lw, ld } = localDims(b);
  const pal = walkInPalette(b);
  const boxes = [];
  const cyls = [];
  const spots = [];
  const floorY = 0.17; // matches buildBuilding3D walk-in floor height

  const addBox = (lx, ly, lz, w, h, d, color, seed = 1) => {
    boxes.push({ lx, ly, lz, w, h, d, color, seed });
  };
  const addCyl = (lx, ly, lz, rt, rb, h, color, seed = 1, segs = 8) => {
    cyls.push({ lx, ly, lz, rt, rb, h, color, seed, segs });
  };
  const addChair = (lx, lz, localYaw, color, { label = 'Ngồi ghế' } = {}) => {
    const s = Math.sin(localYaw);
    const c = Math.cos(localYaw);
    addBox(lx, floorY + 0.24, lz, 0.56, 0.48, 0.56, '#3a3538', 1);
    addBox(lx, floorY + 0.5, lz, 0.68, 0.14, 0.68, color, 2);
    addBox(lx - s * 0.28, floorY + 0.88, lz - c * 0.28, 0.68, 0.64, 0.16, color, 2);
    spots.push(worldSeat(b, lx, floorY + 0.56, lz, localYaw, { groundY: floorY, label }));
  };
  const addBench = (lx, lz, len, localYaw, color, { back = true, label = 'Ngồi ghế dài' } = {}) => {
    const acrossX = Math.abs(Math.cos(localYaw)) > 0.5;
    const bw = acrossX ? len : 0.72;
    const bd = acrossX ? 0.72 : len;
    addBox(lx, floorY + 0.22, lz, bw, 0.44, bd, '#3a3538', 1);
    addBox(lx, floorY + 0.48, lz, bw + 0.06, 0.16, bd + 0.06, color, 2);
    if (back) {
      const s = Math.sin(localYaw);
      const c = Math.cos(localYaw);
      addBox(lx - s * 0.3, floorY + 0.84, lz - c * 0.3, acrossX ? len + 0.06 : 0.16, 0.6, acrossX ? 0.16 : len + 0.06, color, 3);
    }
    const offs = len >= 2.0 ? [-len * 0.26, len * 0.26] : [0];
    for (const o of offs) {
      const sx = acrossX ? lx + o : lx;
      const sz = acrossX ? lz : lz + o;
      spots.push(worldSeat(b, sx, floorY + 0.56, sz, localYaw, { groundY: floorY, label }));
    }
  };
  const addStool = (lx, lz, color, h = 0.62, localYaw = Math.PI) => {
    addCyl(lx, floorY + h / 2, lz, 0.08, 0.12, h, '#3a3538', 1, 6);
    addCyl(lx, floorY + h, lz, 0.32, 0.32, 0.12, color, 2, 8);
    spots.push(worldSeat(b, lx, floorY + h + 0.06, lz, localYaw, { groundY: floorY, label: 'Ngồi ghế đẩu' }));
  };
  const addPlant = (lx, lz) => {
    addCyl(lx, floorY + 0.3, lz, 0.32, 0.24, 0.6, '#d49a6a', 1, 7);
    addCyl(lx, floorY + 0.95, lz, 0.08, 0.12, 0.8, '#6a4a35', 2, 6);
    addBox(lx, floorY + 1.45, lz, 0.85, 0.6, 0.85, '#59c959', 3);
  };

  // Left wing: cozy waiting/lounge bench + coffee table (clear of doorway & central counter)
  const leftX = -lw / 2 + 1.6;
  const benchLen = ld >= 12 ? 2.6 : 1.9;
  addBench(leftX, 0.6, benchLen, Math.PI / 2, pal.seat, { back: true });
  addBox(leftX + 1.25, floorY + 0.32, 0.6, 0.72, 0.64, Math.min(1.5, benchLen - 0.3), pal.table, 3);
  addCyl(leftX + 1.25, floorY + 0.74, 0.45, 0.1, 0.08, 0.22, pal.accent, 2, 7);

  // Front-left wing corner: extra sittable armchair facing into the room (clear of doorway)
  if (lw >= 16) {
    addChair(leftX + 0.3, ld / 2 - 2.1, Math.PI * 0.75, pal.accent);
  }
  addPlant(-lw / 2 + 1.1, ld / 2 - 1.35);

  // Front-right wing: 2 themed stools at a side counter + welcome mat rug
  const rightX = lw / 2 - 1.6;
  if (ld >= 12) {
    addStool(rightX - 0.25, ld / 2 - 2.4, pal.seat, 0.6, -Math.PI / 2);
    if (lw >= 18) addStool(rightX - 0.25, ld / 2 - 3.7, pal.accent, 0.6, -Math.PI / 2);
  } else {
    addChair(rightX - 0.15, ld / 2 - 2.2, -Math.PI * 0.75, pal.seat);
  }

  // Central welcome rug inside the doorway
  addBox(0, floorY + 0.02, Math.min(ld * 0.26, ld / 2 - 1.8), Math.min(lw * 0.36, 4.4), 0.04, 1.8, pal.trim, 4);

  // Back-right corner staircase ascending to Floor 2 (enters the building's multi-floor room system!)
  const stX = lw / 2 - 1.9;
  const stZ = -ld / 2 + 2.2;
  const stepCount = 5;
  for (let i = 0; i < stepCount; i++) {
    const sh = 0.38 * (i + 1);
    const sz = stZ + (stepCount - 1) * 0.26 - i * 0.52;
    addBox(stX, floorY + sh / 2, sz, 1.75, sh, 0.52, i % 2 ? pal.stair : '#fff7ec', i + 1);
  }
  // Stair side handrail + top landing post
  addBox(stX - 0.92, floorY + 1.15, stZ, 0.14, 1.9, 2.55, '#3a3538', 1);
  addBox(stX + 0.92, floorY + 1.15, stZ, 0.14, 1.9, 2.55, '#3a3538', 1);

  const stairsSpotZ = Math.min(ld / 2 - 1.9, stZ + 2.2);
  const stairsWorld = localToWorld(b, stX - 0.25, stairsSpotZ);
  spots.push({
    type: 'stairs',
    dir: 'up',
    toFloor: 2,
    buildingId: b.id,
    x: stairsWorld.x,
    y: floorY,
    z: stairsWorld.z,
    yaw: (FACING_YAW[b.facing || 'S'] || 0) + Math.PI,
    groundY: floorY,
    label: 'Lên tầng 2',
    verb: 'Lên cầu thang',
  });

  // Back wall accent banner behind the counter
  addBox(0, 3.1, -ld / 2 + 0.72, Math.min(lw * 0.48, 6.2), 0.75, 0.16, pal.accent, 2);

  return {
    boxes,
    cyls,
    stairs: { lx: stX, ly: floorY + 2.75, lz: stZ + 1.15, label: '⬆ TẦNG 2', color: pal.stair },
    spots,
  };
}

/**
 * World-space seats (and walk-in stairs) attached to a building:
 * - Walk-in interior chairs/benches/stools + stairs to Floor 2
 * - Building-front café patio bistro chairs (`b.hasPatio`)
 * - Rooftop pool loungers (`b.roofFeature === 'pool'`) and garden bench (`b.roofFeature === 'garden'`)
 */
export function buildingExteriorSeats(b, roofInfo = null) {
  const out = [];
  if (!b) return out;
  const { lw, ld } = localDims(b);
  const isHotel = b.id === 'hotel-meo';

  // 1. Walk-in interior furnishings & stairs
  if (b.enterable && !b.doorEnterable) {
    const plan = walkInInteriorPlan(b);
    if (plan) out.push(...plan.spots);
  }

  // 2. Building-front café patio chairs (matches buildBuilding3D lines 3114-3131)
  if (b.hasPatio && !isHotel) {
    const patioZ = ld / 2 + 1.38;
    const minDoorClear = b.enterable ? ((b.doorW || 4.4) / 2 + 0.95) : 2.35;
    const addPatio = (px, sc) => {
      for (const sx of [-1.1, 1.1]) {
        out.push(worldSeat(b, px + sx * sc, 0.60 * sc, patioZ, sx < 0 ? Math.PI / 2 : -Math.PI / 2, {
          groundY: 0,
          label: 'Ngồi ghế cà phê',
        }));
      }
    };
    if (lw >= minDoorClear * 2 + 1.8) {
      const px = Math.min(lw / 2 - 0.85, Math.max(minDoorClear, lw * 0.36));
      addPatio(-px, 0.66);
      addPatio(px, 0.66);
    } else if (lw >= 5.6) {
      addPatio(-(lw * 0.36), 0.6);
    }
  }

  // 3. Rooftop pool loungers & garden bench (matches buildBuilding3D lines 3174-3225)
  if (!isHotel && (b.roofFeature === 'pool' || b.roofFeature === 'garden')) {
    const roofBaseY = roofInfo?.roofBaseY ?? b.h;
    const rMaxW = Math.max(3.0, (roofInfo?.roofW ?? lw) - 1.4);
    const rMaxD = Math.max(3.0, (roofInfo?.roofD ?? ld) - 1.4);
    if (b.roofFeature === 'pool') {
      const pW = Math.min(rMaxW * 0.72, 6.4);
      const pD = Math.min(rMaxD * 0.56, 4.6);
      for (const lx of [-pW * 0.3, pW * 0.3]) {
        out.push(worldSeat(b, lx, roofBaseY + 0.34, pD / 2 + 0.75, Math.PI, {
          groundY: roofBaseY,
          recline: true,
          label: 'Nằm ghế hồ bơi',
        }));
      }
    } else {
      for (const lx of [-0.55, 0.55]) {
        out.push(worldSeat(b, lx, roofBaseY + 0.56, rMaxD * 0.2, Math.PI, {
          groundY: roofBaseY,
          label: 'Ngồi ghế vườn mái',
        }));
      }
    }
  }

  return out;
}

function rotateXZ(lx, lz, yaw) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return { x: lx * c + lz * s, z: -lx * s + lz * c };
}

/** Seats attached to an outdoor street prop (`bench`, `patio`, `kiosk`, `umbrella`). */
export function propSeatsFor(kind, x, z, yaw = 0, propRef = null) {
  const put = (lx, ly, lz, localYaw, extra = {}) => {
    const d = rotateXZ(lx, lz, yaw);
    return { type: 'sit', x: x + d.x, y: ly, z: z + d.z, yaw: yaw + localYaw, groundY: 0, prop: propRef, ...extra };
  };
  if (kind === 'bench') {
    return [
      put(-0.62, 0.72, 0.05, 0, { label: 'Ngồi ghế công viên' }),
      put(0.62, 0.72, 0.05, 0, { label: 'Ngồi ghế công viên' }),
    ];
  }
  if (kind === 'patio') {
    return [
      put(-1.1, 0.60, 0, Math.PI / 2, { label: 'Ngồi ghế cà phê' }),
      put(1.1, 0.60, 0, -Math.PI / 2, { label: 'Ngồi ghế cà phê' }),
    ];
  }
  if (kind === 'kiosk') {
    return [
      put(-0.78, 0.65, 1.48, Math.PI, { label: 'Ngồi ghế đẩu quầy ăn' }),
      put(0.78, 0.65, 1.48, Math.PI, { label: 'Ngồi ghế đẩu quầy ăn' }),
    ];
  }
  if (kind === 'umbrella') {
    return [
      put(-1.35, 0.38, 0.4, 0, { recline: true, label: 'Nằm ghế bãi biển' }),
      put(1.35, 0.38, 0.4, 0, { recline: true, label: 'Nằm ghế bãi biển' }),
    ];
  }
  return [];
}

/** Plastic-stool seats for Vietnamese sidewalk cafés (`Cà phê vỉa hè` from streetLifePlan.cafes). */
export function streetCafeSeats(cafe, propRef = null) {
  if (!cafe || !cafe.stools) return [];
  const C = 1.4; // matches world3d-streetlife.js scale constant
  const out = [];
  for (let k = 0; k < cafe.stools; k++) {
    const a = (k / cafe.stools) * Math.PI * 2 + 0.3;
    const lx = Math.cos(a) * 0.78 * C;
    const lz = Math.sin(a) * 0.78 * C;
    const d = rotateXZ(lx, lz, cafe.yaw || 0);
    // Face inward toward the low table center.
    const yaw = Math.atan2(-d.x, -d.z);
    out.push({
      type: 'sit',
      x: cafe.x + d.x,
      y: 0.50,
      z: cafe.z + d.z,
      yaw,
      groundY: 0,
      prop: propRef,
      label: 'Ngồi bàn cờ vỉa hè',
      table: { x: cafe.x, z: cafe.z }, // V_118: a board lies on it
    });
  }
  return out;
}

/** Fixed outdoor landmark seats: boardwalk beach gym bench + stadium stepped bleachers. */
export function landmarkWorldSeats() {
  const out = [];
  // Outdoor Beach Gym bench: boardwalk group at (112, 0, -6) + local bench at (74, 0.45, 16), top at y = 0.80
  out.push({
    type: 'sit',
    x: 112 + 74,
    y: 0.80,
    z: -6 + 16,
    yaw: Math.PI,
    groundY: 0,
    label: 'Ngồi ghế tập gym biển',
  });
  // Stadium bleachers: stadium group at (56, 0, 180), North & South sidelines, 3 stepped tiers
  const sx = 56;
  const sz = 180;
  for (const side of [-1, 1]) {
    const faceYaw = side < 0 ? 0 : Math.PI;
    for (let t = 0; t < 3; t++) {
      const seatY = 0.9 + t * 0.9;
      const groundY = t > 0 ? 0.9 + (t - 1) * 0.9 : 0;
      const tz = sz + side * (12.2 + t * 1.65);
      for (const ox of [-12, -6, 0, 6, 12]) {
        out.push({
          type: 'sit',
          x: sx + ox,
          y: seatY,
          z: tz,
          yaw: faceYaw,
          groundY,
          label: `Ngồi khán đài hàng ${t + 1}`,
        });
      }
    }
  }
  return out;
}

/** O(1) spatial hash grid over world seats & walk-in stairs. */
export function createWorldSpotGrid(spots, cellSize = 16) {
  const cells = new Map();
  for (const s of spots || []) {
    const cx = Math.floor(s.x / cellSize);
    const cz = Math.floor(s.z / cellSize);
    const key = `${cx},${cz}`;
    let list = cells.get(key);
    if (!list) {
      list = [];
      cells.set(key, list);
    }
    list.push(s);
  }
  return { cellSize, cells, count: (spots || []).length };
}

/** Query the nearest valid outdoor/walk-in spot within `reach` horizontally and `maxDy` vertically. */
export function queryWorldSpotGrid(grid, x, y, z, reach = 2.3, maxDy = 1.4) {
  if (!grid || !grid.cells) return null;
  const cs = grid.cellSize;
  const cx = Math.floor(x / cs);
  const cz = Math.floor(z / cs);
  const rCells = Math.ceil(reach / cs);
  const near = [];
  for (let dx = -rCells; dx <= rCells; dx++) {
    for (let dz = -rCells; dz <= rCells; dz++) {
      const list = grid.cells.get(`${cx + dx},${cz + dz}`);
      if (list) for (const s of list) near.push(s);
    }
  }
  if (!near.length) return null;
  return findNearestWorldSpot(near, x, y, z, reach, maxDy);
}
