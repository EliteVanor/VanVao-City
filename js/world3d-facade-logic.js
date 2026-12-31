// Facade detail layout (V_16). Pure: returns a list of simple pieces in the building's LOCAL frame
// (front = +z, width lw along x, depth ld along z, ground at y = 0). The art layer merges them
// into one mesh per building, so hundreds of windows cost one draw call.
//
// Piece: [shape, x, y, z, sx, sy, sz, color, rotY]
//   'b'  box of size sx × sy × sz
//   'c'  upright cylinder, diameter sx (x) / sz (z), height sy
//   'co' cylinder whose axis points out of the wall it sits on (arched window heads, dish, portholes)
//   'cx' cylinder lying along local x (water tanks, pipes)
// `glow` pieces are drawn with the night-glow material (lit windows, lamps, signs).

import { localDims } from './world3d-city-logic.js?v=137';

/** Small stable hash → 0..1, so every player sees the same details. */
export function hash01(...n) {
  let h = 2166136261;
  for (const v of n) {
    h ^= Math.floor(v * 1000) | 0;
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Mix a #rrggbb color toward black (f < 1) or white (f > 1). */
export function shade(hex, f) {
  const n = parseInt(String(hex).slice(1, 7), 16);
  if (!Number.isFinite(n)) return hex;
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = f <= 1 ? c * f : c + (255 - c) * (f - 1);
    return Math.max(0, Math.min(255, Math.round(v)));
  });
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function idSeed(id = '') {
  let s = 0;
  for (const ch of String(id)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return s % 100000;
}

const GLASS = '#bfe3f5';
const GLASS_DARK = '#7fb7d8';
const LIT = '#ffe9a8';
const INK = '#26221f';
const METAL = '#d8dde3';
const DARK_METAL = '#4c494d';

/** Ground floor height: shops get a tall ground floor. */
export function groundFloorHeight(b) {
  if (b.enterable) return 5.4;
  if (b.bays) return 5.2;
  if (b.arch === 'shophouse' || b.arch === 'kiosk' || b.arch === 'industrial') return 4.2;
  return 3.6;
}

export const FLOOR_H = 3.3;

/** Number of full upper floors that fit under the roof. */
export function upperFloors(b) {
  return Math.max(0, Math.floor((b.h - groundFloorHeight(b) - 0.5) / FLOOR_H));
}

const SPACING = {
  shophouse: 2.9, art_deco: 3.2, villa: 3.4, loft: 3.0, civic: 3.1, industrial: 4.2, kiosk: 3.0, glass_tower: 1.6,
};

/**
 * Lay out the detail pieces for one building. `b` is the data record (world footprint);
 * the local frame follows `b.facing`.
 */
export function facadePieces(b) {
  const { lw, ld } = localDims(b);
  const h = b.h;
  const arch = b.arch || 'art_deco';
  const color = b.color || '#ffd166';
  const accent = b.accent || '#ffe14d';
  const trim = shade(color, 1.45);
  const base = shade(color, 0.72);
  const seed = idSeed(b.id);
  const solid = [];
  const glow = [];
  const isHotel = b.id === 'hotel-meo';
  const g0 = groundFloorHeight(b);
  const floors = upperFloors(b);

  // Faces of the box: u runs along the face (left → right seen from outside), `out` is meters off the wall.
  const faces = {
    F: { len: lw, put: (u, out) => [u, ld / 2 + out], rot: 0 },
    B: { len: lw, put: (u, out) => [-u, -ld / 2 - out], rot: Math.PI },
    R: { len: ld, put: (u, out) => [lw / 2 + out, -u], rot: Math.PI / 2 },
    L: { len: ld, put: (u, out) => [-lw / 2 - out, u], rot: -Math.PI / 2 },
  };
  const onFace = (list, shape, f, u, y, out, w, hh, dep, c) => {
    const face = faces[f];
    const [x, z] = face.put(u, out);
    // Sizes stay in the face's own frame (w along the wall, dep out of it): face.rot turns them.
    // Swapping them as well turned side-wall pieces twice, so they stuck out past the corners.
    list.push([shape, x, y, z, w, hh, dep, c, face.rot]);
  };
  const boxOn = (f, u, y, out, w, hh, dep, c) => onFace(solid, 'b', f, u, y, out, w, hh, dep, c);
  const glowOn = (f, u, y, out, w, hh, dep, c) => onFace(glow, 'b', f, u, y, out, w, hh, dep, c);
  const put = (shape, x, y, z, sx, sy, sz, c, r = 0) => solid.push([shape, x, y, z, sx, sy, sz, c, r]);

  // ---- 1. Base plinth and floor bands -------------------------------------------------
  const bandFaces = b.bays ? ['B', 'L', 'R'] : ['F', 'B', 'L', 'R'];
  for (const f of bandFaces) {
    const len = faces[f].len;
    if (!(f === 'F' && (b.enterable || b.doorEnterable))) boxOn(f, 0, 0.3, 0.06, len + 0.24, 0.6, 0.12, base);
    else {
      // leave the doorway clear
      const gap = b.enterable ? (b.doorW || 4.4) / 2 + 0.2 : 1.6;
      const side = (len / 2 - gap);
      if (side > 0.2) {
        boxOn(f, -(gap + side / 2), 0.3, 0.06, side + 0.12, 0.6, 0.12, base);
        boxOn(f, gap + side / 2, 0.3, 0.06, side + 0.12, 0.6, 0.12, base);
      }
    }
  }
  if (arch !== 'glass_tower') {
    for (let i = 0; i <= floors; i++) {
      const y = g0 + i * FLOOR_H - 0.12;
      if (y > h - 0.8) break;
      for (const f of ['F', 'B', 'L', 'R']) boxOn(f, 0, y, 0.07, faces[f].len + 0.2, 0.2, 0.14, i === 0 ? accent : trim);
    }
    // corner pilasters (quoins on lofts and villas, smooth on the rest)
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = cx * (lw / 2 + 0.02);
      const z = cz * (ld / 2 + 0.02);
      if (arch === 'loft' || arch === 'villa') {
        for (let y = 0.9; y < h - 0.4; y += 1.1) put('b', x, y, z, 0.62, 0.5, 0.62, (Math.round(y) % 2) ? trim : base);
      } else if (!(cz === 1 && b.bays)) {
        put('b', x, h / 2, z, 0.48, h, 0.48, trim);
      }
    }
  }

  // ---- 2. Windows --------------------------------------------------------------------
  const spacing = SPACING[arch] || 3.0;
  const winRows = [];
  for (let i = 0; i < floors; i++) winRows.push({ y: g0 + i * FLOOR_H + FLOOR_H * 0.52, upper: true, floor: i + 1 });
  winRows.unshift({ y: Math.min(g0 * 0.55, 2.3), upper: false, floor: 0 });

  const doorClear = b.enterable ? (b.doorW || 4.4) / 2 + 0.9 : 2.3;
  const winW = Math.min(spacing * 0.56, arch === 'civic' ? 1.5 : 1.8);
  const winH = arch === 'civic' ? FLOOR_H * 0.7 : FLOOR_H * 0.55;

  const windowAt = (f, u, row, idx) => {
    const y = row.y;
    const lit = hash01(seed, idx, row.floor, f.charCodeAt(0)) < 0.38;
    if (arch === 'glass_tower') return; // curtain wall drawn below
    // frame, glass, sill
    boxOn(f, u, y, 0.05, winW + 0.32, winH + 0.32, 0.1, arch === 'loft' ? '#f3e6d0' : trim);
    boxOn(f, u, y, 0.1, winW, winH, 0.06, lit ? shade(GLASS, 1.1) : GLASS);
    if (lit) glowOn(f, u, y, 0.14, winW * 0.86, winH * 0.82, 0.02, LIT);
    // mullion cross on front and sides
    if (f !== 'B') {
      boxOn(f, u, y, 0.15, 0.08, winH, 0.04, trim);
      if (arch !== 'art_deco') boxOn(f, u, y + winH * 0.12, 0.15, winW, 0.07, 0.04, trim);
    }
    boxOn(f, u, y - winH / 2 - 0.2, 0.16, winW + 0.5, 0.14, 0.32, shade(trim, 0.92));
    // style accents
    if (arch === 'art_deco' && f !== 'B') {
      // Miami-style "eyebrow" sunshade
      boxOn(f, u, y + winH / 2 + 0.3, 0.32, winW + 0.7, 0.12, 0.64, accent);
    } else if (arch === 'villa' || arch === 'shophouse') {
      if (f === 'F' || (f !== 'B' && hash01(seed, idx, 7) < 0.5)) {
        const sc = b.vnTheme === 'hanoi' || b.vnTheme === 'saigon_colonial'
          ? '#2d6b45'
          : (b.vnTheme === 'hue' || b.vnTheme === 'hoian')
            ? '#7d3d28'
            : (b.vnTheme === 'sapa' || b.vnTheme === 'mekong')
              ? '#4a3022'
              : b.vnTheme === 'dalat'
                ? '#4d8870'
                : b.vnTheme === 'phuquoc'
                  ? '#c85d3e'
                  : (arch === 'villa' ? (seed % 2 ? '#3fa34d' : '#4da6ff') : accent);
        for (const s of [-1, 1]) {
          boxOn(f, u + s * (winW / 2 + 0.36), y, 0.14, 0.62, winH + 0.2, 0.08, sc);
          for (let k = -2; k <= 2; k++) boxOn(f, u + s * (winW / 2 + 0.36), y + k * winH * 0.18, 0.19, 0.5, 0.05, 0.03, shade(sc, 0.75));
        }
      }
      if (arch === 'villa' && row.upper) onFace(solid, 'co', f, u, y + winH / 2 + 0.05, 0.05, winW + 0.32, 0.1, winW + 0.32, trim);
    } else if (arch === 'loft') {
      boxOn(f, u, y + winH / 2 + 0.32, 0.12, winW + 0.6, 0.36, 0.2, '#b5603a');
    } else if (arch === 'civic' && row.upper) {
      // triangular-ish pediment cap: two stacked slabs
      boxOn(f, u, y + winH / 2 + 0.3, 0.14, winW + 0.6, 0.18, 0.26, trim);
      boxOn(f, u, y + winH / 2 + 0.5, 0.14, winW * 0.5, 0.18, 0.24, trim);
    }
    // AC unit hanging under some windows (skip on Huế/Hội An/Sa Pa/Đà Lạt heritage buildings)
    const noAc = b.vnTheme === 'hue' || b.vnTheme === 'hoian' || b.vnTheme === 'sapa' || b.vnTheme === 'dalat';
    if (!noAc && row.upper && f !== 'F' && arch !== 'civic' && hash01(seed, idx, row.floor, 3) < 0.28) {
      boxOn(f, u + winW * 0.55, y - winH / 2 - 0.62, 0.38, 0.95, 0.62, 0.48, '#efeee8');
      boxOn(f, u + winW * 0.55, y - winH / 2 - 0.62, 0.63, 0.6, 0.4, 0.03, DARK_METAL);
      boxOn(f, u + winW * 0.55, y - winH / 2 - 0.98, 0.3, 0.9, 0.06, 0.5, DARK_METAL);
    }
  };

  let widx = 0;
  for (const f of ['F', 'B', 'L', 'R']) {
    const len = faces[f].len;
    const count = Math.max(1, Math.floor((len - 1.2) / spacing));
    const step = len / count;
    for (const row of winRows) {
      if (row.y + winH / 2 > h - 0.4) continue;
      if (!row.upper) {
        if (f === 'F' && (b.enterable || b.bays || arch === 'shophouse' || arch === 'kiosk')) continue;
        if (arch === 'kiosk' || arch === 'industrial') continue;
      }
      for (let k = 0; k < count; k++) {
        const u = -len / 2 + step * (k + 0.5);
        if (f === 'F' && !row.upper && Math.abs(u) < doorClear) continue;
        if (f === 'F' && b.verticalSign && u > len / 2 - 1.4) continue;
        windowAt(f, u, row, widx++);
      }
    }
  }

  // ---- 3. Glass tower curtain wall -------------------------------------------------------
  if (arch === 'glass_tower') {
    const top = h;
    for (const f of ['F', 'B', 'L', 'R']) {
      const len = faces[f].len;
      const n = Math.max(2, Math.round(len / 1.6));
      for (let k = 0; k <= n; k++) {
        const u = -len / 2 + (len / n) * k;
        boxOn(f, u, (g0 + top) / 2, 0.08, 0.14, top - g0, 0.16, '#eef5fa');
      }
      for (let y = g0; y < top - 0.5; y += FLOOR_H) {
        boxOn(f, 0, y, 0.09, len + 0.1, 0.34, 0.18, shade(color, 0.85));
        // lit office bays at night, in vertical blocks so towers read as busy floors
        for (let k = 0; k < n; k++) {
          if (hash01(seed, k, y, f.charCodeAt(0)) < 0.3) {
            const u = -len / 2 + (len / n) * (k + 0.5);
            glowOn(f, u, y + FLOOR_H * 0.55, 0.1, (len / n) * 0.8, FLOOR_H * 0.6, 0.02, LIT);
          }
        }
      }
      if (!b.enterable && !(f === 'F' && b.doorEnterable)) {
        // lobby glass on the ground floor
        boxOn(f, 0, g0 / 2, 0.06, len * 0.9, g0 * 0.75, 0.06, GLASS_DARK);
      }
    }
    // rooftop mast and window-washing gantry
    if (!isHotel) {
      put('c', lw * 0.3, h + 3.6 + (h >= 12 ? 2.2 : 0), -ld * 0.25, 0.22, 7, 0.22, '#eef5fa');
      glow.push(['b', lw * 0.3, h + 7.2 + (h >= 12 ? 2.2 : 0), -ld * 0.25, 0.4, 0.4, 0.4, '#ff5d73', 0]);
      put('b', 0, h + (h >= 12 ? 2.2 : 0) + 0.9, ld / 2 - 0.6, lw * 0.7, 0.24, 0.4, DARK_METAL);
      for (const s of [-1, 1]) put('b', s * lw * 0.33, h + (h >= 12 ? 2.2 : 0) + 0.45, ld / 2 - 0.6, 0.2, 0.9, 0.2, DARK_METAL);
    }
  }

  // ---- 4. Style extras ---------------------------------------------------------------
  if (arch === 'art_deco' && !isHotel) {
    // vertical fins framing the window columns on the front
    const count = Math.max(1, Math.floor((lw - 1.2) / spacing));
    const step = lw / count;
    for (let k = 1; k < count; k++) {
      const u = -lw / 2 + step * k;
      if (Math.abs(u) < 1.6) continue;
      boxOn('F', u, (g0 + h) / 2 + 0.3, 0.22, 0.3, h - g0 + 0.6, 0.44, accent);
    }
    // round porthole windows on the sides of the ground floor
    for (const f of ['L', 'R']) {
      onFace(solid, 'co', f, 0, g0 * 0.55, 0.06, 1.2, 0.12, 1.2, trim);
      onFace(solid, 'co', f, 0, g0 * 0.55, 0.12, 0.85, 0.06, 0.85, GLASS);
    }
  }

  if (arch === 'shophouse' && !isHotel) {
    // a balcony on every upper floor, with railings and potted plants
    for (let i = 0; i < floors; i++) {
      const y = g0 + i * FLOOR_H + 0.05;
      if (y + 1.2 > h) break;
      const bw = lw * 0.86;
      boxOn('F', 0, y, 0.45, bw, 0.2, 0.9, trim);
      boxOn('F', 0, y + 0.95, 0.88, bw, 0.08, 0.08, INK);
      for (let k = 0; k <= 8; k++) boxOn('F', -bw / 2 + (bw / 8) * k, y + 0.5, 0.88, 0.06, 0.9, 0.06, INK);
      for (let k = 0; k < 3; k++) {
        if (hash01(seed, i, k, 11) < 0.55) {
          const u = -bw / 2 + 0.6 + k * (bw - 1.2) / 2;
          boxOn('F', u, y + 0.32, 0.55, 0.42, 0.42, 0.42, '#d49a6a');
          boxOn('F', u, y + 0.75, 0.55, 0.6, 0.5, 0.6, k % 2 ? '#59c959' : '#3fa34d');
        }
      }
    }
    // roll-up shutter box over the shop front, and a printed shop board
    boxOn('F', 0, g0 - 0.4, 0.2, lw * 0.9, 0.5, 0.4, shade(accent, 0.85));
    // stainless rooftop water tank on stands (every Vietnamese roof has one)
    put('cx', -lw * 0.18, h + 1.25, -ld * 0.28, 2.2, 1.0, 1.0, METAL);
    for (const s of [-0.7, 0.7]) put('b', -lw * 0.18 + s, h + 0.55, -ld * 0.28, 0.12, 1.1, 0.9, DARK_METAL);
  }

  if (arch === 'villa') {
    // chimney, porch steps and two lanterns by the door
    put('b', lw * 0.3, h + 2.2, -ld * 0.15, 0.9, 3.4, 0.9, '#b5603a');
    put('b', lw * 0.3, h + 3.95, -ld * 0.15, 1.1, 0.2, 1.1, INK);
    boxOn('F', 0, 0.12, 1.1, 3.4, 0.24, 1.1, '#e8e2d4');
    boxOn('F', 0, 0.34, 0.6, 3.0, 0.2, 0.6, '#e8e2d4');
    // low garden hedge along the front
    for (const s of [-1, 1]) boxOn('F', s * (lw / 4 + 1), 0.45, 1.0, lw / 2 - 2.4, 0.9, 0.7, '#3fa34d');
  }

  if (arch === 'loft' && h > 7) {
    // black iron fire escape zig-zagging up one side
    const f = seed % 2 ? 'L' : 'R';
    for (let i = 0; i < floors; i++) {
      const y = g0 + i * FLOOR_H + 0.05;
      if (y + 1 > h) break;
      boxOn(f, 0, y, 0.6, 3.4, 0.12, 1.2, INK);
      boxOn(f, 0, y + 0.9, 1.15, 3.4, 0.06, 0.06, INK);
      for (const s of [-1.7, 1.7]) boxOn(f, s, y + 0.45, 1.15, 0.06, 0.9, 0.06, INK);
      // ladder down to the floor below
      const lu = i % 2 ? -1.1 : 1.1;
      for (const s of [-0.25, 0.25]) boxOn(f, lu + s, y - FLOOR_H / 2, 0.95, 0.05, FLOOR_H, 0.05, INK);
      for (let r = 0; r < 5; r++) boxOn(f, lu, y - FLOOR_H + 0.4 + r * 0.6, 0.95, 0.5, 0.05, 0.05, INK);
    }
  }

  if (arch === 'civic' && !b.bays) {
    // entrance steps and a flagpole
    for (let i = 0; i < 3; i++) boxOn('F', 0, 0.12 + i * 0.2, 1.6 - i * 0.45, Math.min(lw * 0.6, 8) - i * 0.6, 0.24, 0.9, '#f3efe6');
    const fx = -lw / 2 - 1.2;
    put('c', fx, 5, ld / 2 + 1.2, 0.16, 10, 0.16, '#eef5fa');
    put('b', fx + 1.05, 9.1, ld / 2 + 1.2, 2.0, 1.3, 0.06, '#e5322d');
    put('b', fx + 1.05, 9.1, ld / 2 + 1.24, 0.5, 0.5, 0.04, '#ffd84a');
  }

  if (arch === 'industrial') {
    // clerestory strip, wall pipes and roof vents
    for (const f of ['F', 'B', 'L', 'R']) boxOn(f, 0, h - 1.1, 0.06, faces[f].len * 0.8, 0.7, 0.08, GLASS);
    const f = seed % 2 ? 'B' : 'L';
    for (const s of [-1, 1]) onFace(solid, 'c', f, s * 1.4, h / 2, 0.35, 0.36, h, 0.36, METAL);
    onFace(solid, 'b', f, 0, h * 0.7, 0.35, 3.2, 0.32, 0.32, METAL);
    for (let k = 0; k < 3; k++) {
      put('c', -lw * 0.3 + k * lw * 0.3, h + 1.1, ld * 0.2, 0.7, 1.4, 0.7, METAL);
      put('c', -lw * 0.3 + k * lw * 0.3, h + 1.9, ld * 0.2, 1.0, 0.25, 1.0, DARK_METAL);
    }
  }

  if (arch === 'kiosk') {
    // menu board, cooler and two stools out front
    boxOn('L', 0, 1.9, 0.12, 1.6, 1.2, 0.1, INK);
    boxOn('L', 0, 1.9, 0.18, 1.4, 1.0, 0.03, '#fbf7ec');
    for (let r = 0; r < 4; r++) boxOn('L', -0.2, 2.2 - r * 0.22, 0.2, 0.9, 0.06, 0.02, accent);
    boxOn('R', -0.8, 0.6, 0.4, 0.9, 1.2, 0.7, '#4da6ff');
    boxOn('R', -0.8, 0.9, 0.76, 0.7, 0.5, 0.02, GLASS);
  }

  // ---- 5. Shared street-level details ------------------------------------------------
  if (!b.bays) {
    // wall lamps beside the door
    const lampU = b.enterable ? (b.doorW || 4.4) / 2 + 0.5 : 1.75;
    for (const s of [-1, 1]) {
      boxOn('F', s * lampU, 2.75, 0.18, 0.3, 0.42, 0.3, INK);
      glowOn('F', s * lampU, 2.7, 0.34, 0.2, 0.28, 0.04, '#ffd84a');
    }
  }
  // house-number plate and electric meter box
  boxOn('F', -(b.enterable ? (b.doorW || 4.4) / 2 + 1.2 : 2.6), 2.2, 0.08, 0.6, 0.4, 0.06, '#2f6fd6');
  boxOn('L', faces.L.len / 2 - 1.2, 1.4, 0.15, 0.7, 0.9, 0.3, '#c8c4bb');
  // back door with a step
  if (lw >= 6) {
    boxOn('B', lw * 0.25, 1.15, 0.05, 1.3, 2.3, 0.1, '#8b5e3c');
    boxOn('B', lw * 0.25, 0.1, 0.45, 1.8, 0.2, 0.9, '#d5cfc2');
  }
  // drainpipes down the back corners
  if (h >= 6) {
    for (const s of [-1, 1]) put('c', s * (lw / 2 - 0.35), h / 2, -ld / 2 - 0.2, 0.26, h, 0.26, shade(trim, 0.85));
  }

  // ---- 6. Roof clutter (flat roofs only) -----------------------------------------------
  const flatRoof = !(arch === 'villa' || b.style === 'house' || arch === 'kiosk' || arch === 'industrial' || isHotel);
  if (flatRoof) {
    // parapet coping around the roof edge
    if (arch !== 'shophouse' && arch !== 'loft') {
      for (const f of ['F', 'B', 'L', 'R']) boxOn(f, 0, h + 0.3, -0.18, faces[f].len, 0.6, 0.36, trim);
    }
    const rx = lw / 2 - 1.4;
    const rz = ld / 2 - 1.4;
    // stair bulkhead with a little door, at a back corner
    if (lw >= 9 && ld >= 9) {
      put('b', -rx + 0.6, h + 1.2, -rz + 0.6, 2.2, 2.4, 2.2, shade(color, 0.9));
      put('b', -rx + 0.6, h + 1.0, -rz + 1.72, 0.9, 1.9, 0.06, '#8b5e3c');
      put('b', -rx + 0.6, h + 2.5, -rz + 0.6, 2.5, 0.2, 2.5, trim);
    }
    // satellite dish or antenna
    if (hash01(seed, 5) < 0.6) {
      put('c', rx - 0.3, h + 0.6, -rz + 0.3, 0.12, 1.2, 0.12, DARK_METAL);
      solid.push(['co', rx - 0.3, h + 1.35, -rz + 0.45, 1.3, 0.12, 1.3, '#f3efe6', 0]);
    } else {
      put('c', rx - 0.4, h + 2.2, -rz + 0.4, 0.1, 4.4, 0.1, DARK_METAL);
      put('b', rx - 0.4, h + 3.6, -rz + 0.4, 1.6, 0.08, 0.08, DARK_METAL);
      put('b', rx - 0.4, h + 3.0, -rz + 0.4, 1.1, 0.08, 0.08, DARK_METAL);
    }
    // stainless water tank on most low buildings
    if (h < 20 && arch !== 'shophouse' && hash01(seed, 9) < 0.7) {
      put('c', rx - 0.4, h + 1.4, rz - 1.2, 1.1, 1.6, 1.1, METAL);
      put('b', rx - 0.4, h + 0.3, rz - 1.2, 1.2, 0.6, 1.2, DARK_METAL);
    }
    // solar panels on roofs without a feature
    if (!b.roofFeature && lw >= 10 && ld >= 9) {
      for (let k = 0; k < 3; k++) {
        put('b', -lw * 0.15 + k * 1.9, h + 0.55, 0.2, 1.6, 0.1, 2.6, '#2f4f9c');
        put('b', -lw * 0.15 + k * 1.9, h + 0.3, 0.2, 0.1, 0.5, 0.1, DARK_METAL);
      }
    }
  }

  // ---- 7. Civic markings ----------------------------------------------------------------
  if (b.civic === 'hospital' || b.civic === 'ambulance') {
    // big red cross on the front and on the roof
    const cy = Math.min(h - 2, g0 + 2.2);
    boxOn('F', lw * 0.3, cy, 0.2, 2.4, 0.8, 0.1, '#e5322d');
    boxOn('F', lw * 0.3, cy, 0.2, 0.8, 2.4, 0.1, '#e5322d');
    glowOn('F', lw * 0.3, cy, 0.27, 0.5, 2.0, 0.02, '#ff5d73');
  }
  if (b.civic === 'post') {
    // yellow post box on a green post by the door
    boxOn('F', 2.8, 0.55, 1.6, 0.3, 1.1, 0.3, '#2e8b57');
    boxOn('F', 2.8, 1.45, 1.6, 0.8, 0.9, 0.6, '#ffd84a');
    boxOn('F', 2.8, 1.65, 1.92, 0.5, 0.06, 0.02, INK);
    // a round clock above the entrance
    onFace(solid, 'co', 'F', 0, Math.min(h - 1.6, g0 + 1.4), 0.12, 1.4, 0.14, 1.4, '#fbf7ec');
    onFace(solid, 'co', 'F', 0, Math.min(h - 1.6, g0 + 1.4), 0.2, 0.2, 0.06, 0.2, INK);
  }
  if (b.civic === 'school') {
    // school gate, a bell and a front yard fence
    for (const s of [-1, 1]) boxOn('F', s * 2.4, 1.4, 2.4, 0.5, 2.8, 0.5, accent);
    boxOn('F', 0, 2.95, 2.4, 5.4, 0.5, 0.4, accent);
    boxOn('F', 0, 3.5, 2.4, 3.0, 0.6, 0.12, '#fbf7ec');
    for (const s of [-1, 1]) {
      const fl = lw / 2 - 2.9;
      if (fl > 0.6) {
        boxOn('F', s * (2.6 + fl / 2), 0.9, 2.4, fl, 0.08, 0.08, INK);
        for (let k = 0; k <= Math.floor(fl / 0.6); k++) boxOn('F', s * (2.7 + k * 0.6), 0.55, 2.4, 0.06, 1.1, 0.06, INK);
      }
    }
    put('b', 0, h + 1.2, 0, 1.4, 2.4, 1.4, accent);
    put('c', 0, h + 2.9, 0, 1.0, 1.0, 1.0, '#ffd84a');
  }

  return {
    solid: solid.filter((p) => p[4] > 0 && p[5] > 0 && p[6] > 0),
    glow,
  };
}
