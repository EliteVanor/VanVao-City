// Building interiors (V_20): pure layout data, no DOM, no three.js.
//
// Every door-enterable building gets an interior KIND picked from its sign (a hospital, a nail spa,
// a phở shop, a classroom, ...). A kind turns into a LAYOUT: furniture as merged-mesh pieces,
// glowing pieces, wall signs, a few animated parts, box colliders and the worker's job.
//
// The room shell is the shared 22 m x 18 m x 6.2 m box from buildInteriorRoom3D (V_64 expanded):
//   x in [-11, 11] (west to east), z in [-9, 9] (north wall to the door), floor at y = 0.
//   The door is on the south wall (z = +8.65); the exit mat is at z = 7.4.
//   The worker stands at (0, -2.5) behind the counter; the player walks in [-10, 10] x [-8, 8].
// Layouts keep a clear aisle from the door to the counter (|x| < AISLE_HALF, z > COUNTER_FRONT)
// and keep the back wall below the building's title banner (y < BANNER_BOTTOM).
//
// Piece format (shared with world3d-kit.js mergePieces): [shape, x, y, z, sx, sy, sz, color, rotY]
//   shape 'b' = box, 'c' = cylinder (axis up), 'cx' = cylinder lying along x, 'co' = along z.
//   (x, y, z) is the CENTER of the piece.

export const ROOM = {
  halfW: 11, halfD: 9, height: 6.2,
  walk: { minX: -10, maxX: 10, minZ: -8, maxZ: 8 },
  worker: { x: 0, z: -2.5 },
  exit: { x: 0, z: 7.4 },
};
export const AISLE_HALF = 1.1;
export const COUNTER_FRONT = -0.8;
export const BANNER_BOTTOM = 4.6;
export const PLAYER_RADIUS = 0.35;
/** Glow colors drawn see-through (display cases, booth glass); every other glow piece is opaque light. */
export const GLASS_COLORS = ['#dff6ff', '#bfe9ff'];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromId(id) {
  let h = 2166136261;
  for (const ch of String(id || 'room')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export const INK = '#26221f';
export const WOOD = '#c98a56';
export const WOOD_D = '#8a5a3a';
export const WHITE = '#fffdf5';
const STEEL = '#b8c2cc';
const CRAYONS = ['#ff5d73', '#ffb36b', '#ffe14d', '#7cff6b', '#4df5ff', '#4da6ff', '#b892ff', '#ff7eb6'];

// ---------------------------------------------------------------------------
// Layout builder: primitives plus a furniture library
// ---------------------------------------------------------------------------

/** V_116: exported for the player's own home (world3d-home-logic.js). */
export class Builder {
  constructor(seed) {
    this.rand = rng(seed);
    this.solid = [];
    this.glow = [];
    this.signs = [];
    this.anim = [];
    this.colliders = [];
    this.spots = [];
  }

  /**
   * V_21: a place the player can use: 'sit' or 'sleep'. (x, z) is where the body goes, `yaw` the
   * way it faces (game yaw: forward = (sin yaw, cos yaw)), `y` the seat height.
   */
  spot(type, x, z, yaw, y) {
    this.spots.push({ type, x, z, yaw, y });
  }

  pick(list) { return list[Math.floor(this.rand() * list.length) % list.length]; }

  /** Box with its BOTTOM at y0. `fine` pieces are dropped on phones. */
  box(x, y0, z, w, h, d, color, rot = 0, fine = false) {
    const p = ['b', x, y0 + h / 2, z, w, h, d, color, rot];
    if (fine) p.fine = true;
    this.solid.push(p);
    return p;
  }

  cyl(x, y0, z, r, h, color, fine = false) {
    const p = ['c', x, y0 + h / 2, z, r * 2, h, r * 2, color, 0];
    if (fine) p.fine = true;
    this.solid.push(p);
    return p;
  }

  /** Cylinder lying along x (rot 0) or z (axis 'z'). Center at (x, y, z). */
  rod(x, y, z, r, len, color, axis = 'x') {
    // mergePieces: 'cx' takes [length, diameter, diameter]; 'co' takes [diameter, length, diameter].
    const p = axis === 'x' ? ['cx', x, y, z, len, r * 2, r * 2, color, 0] : ['co', x, y, z, r * 2, len, r * 2, color, 0];
    this.solid.push(p);
    return p;
  }

  glowBox(x, y0, z, w, h, d, color, rot = 0) {
    this.glow.push(['b', x, y0 + h / 2, z, w, h, d, color, rot]);
  }

  sign(text, x, y, z, w, h, bg, fg = INK, rot = 0) {
    this.signs.push({ text, x, y, z, w, h, bg, fg, rot });
  }

  /** A part that moves. Its pieces are in the part's own frame around (x, y, z). */
  animPart(type, x, y, z, pieces, { speed = 1, amp = 1, glow = false, axis = null } = {}) {
    // spin: turn around y (or `axis`); swing: rock around z (or `axis`); bob: move up and down; pulse: glow brighter/dimmer.
    this.anim.push({ type, x, y, z, pieces, speed, amp, glow, axis });
  }

  /** Axis-aligned collider from a center and a size on the floor. */
  collide(x, z, w, d) {
    this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  // --- wall helpers ------------------------------------------------------
  /** Flat thing on the north wall (poster, board, frame). */
  northWall(x, y0, w, h, color, depth = 0.08) { return this.box(x, y0, -ROOM.halfD + depth / 2 + 0.03, w, h, depth, color); }
  /** Glowing panel on the north wall. */
  northGlow(x, y0, w, h, color, offset = 0.15, depth = 0.03) { this.glowBox(x, y0, -ROOM.halfD + offset, w, h, depth, color); }
  /** Flat thing on the west (side = -1) or east (side = 1) wall, centered at z. */
  sideWall(side, z, y0, w, h, color, depth = 0.08) {
    return this.box(side * (ROOM.halfW - depth / 2 - 0.03), y0, z, depth, h, w, color);
  }
  /** Glowing panel (mirror, window, screen) on the west (-1) or east (1) wall. */
  sideGlow(side, z, y0, w, h, color, offset = 0.14, depth = 0.04) {
    this.glowBox(side * (ROOM.halfW - offset), y0, z, depth, h, w, color);
  }
  poster(side, z, y0, w, h) {
    const frame = this.pick(CRAYONS);
    if (side === 0) {
      this.northWall(z, y0, w + 0.16, h + 0.16, INK, 0.06);
      this.northWall(z, y0 + 0.08, w, h, frame, 0.1);
      this.northWall(z - w * 0.18, y0 + h * 0.45, w * 0.3, h * 0.35, WHITE, 0.12).fine = true;
    } else {
      this.sideWall(side, z, y0, w + 0.16, h + 0.16, INK, 0.06);
      this.sideWall(side, z, y0 + 0.08, w, h, frame, 0.1);
      this.sideWall(side, z + w * 0.18, y0 + h * 0.45, w * 0.3, h * 0.35, WHITE, 0.12).fine = true;
    }
  }

  // --- furniture library -------------------------------------------------
  /** The service counter in front of the worker (always at the room's back centre). */
  counter(color, top = WHITE, w = 4.6, z = -1.4) {
    this.box(0, 0, z, w, 1.05, 0.95, color);
    this.box(0, 1.05, z, w + 0.2, 0.1, 1.1, top);
    this.box(0, 0.05, z + 0.5, w - 0.3, 0.12, 0.06, INK, 0, true);
    this.collide(0, z, w + 0.2, 1.1);
  }

  register(x, z) {
    this.box(x, 1.15, z, 0.6, 0.32, 0.45, '#4a4f57');
    this.glowBox(x, 1.48, z - 0.1, 0.45, 0.28, 0.05, '#7ce8c8');
  }

  plant(x, z, big = false) {
    const s = big ? 1.4 : 1;
    this.cyl(x, 0, z, 0.32 * s, 0.6 * s, this.pick(['#ff9ebb', '#ffb36b', '#7cc4f0', WHITE]));
    this.box(x, 0.6 * s, z, 0.75 * s, 0.75 * s, 0.75 * s, '#5bbf5a', 0.6);
    this.box(x, 1.05 * s, z, 0.5 * s, 0.6 * s, 0.5 * s, '#7ad66a', 0.2, true);
    this.collide(x, z, 0.8 * s, 0.8 * s);
  }

  rug(x, z, w, d, color) {
    this.box(x, 0, z, w, 0.03, d, color);
    this.box(x, 0.005, z, w - 0.5, 0.035, d - 0.5, WHITE, 0, true);
    this.box(x, 0.01, z, w - 0.8, 0.04, d - 0.8, color, 0, true);
  }

  /** Shelf unit against a wall. side: 0 = north wall (x = centre), -1/1 = west/east wall (z = centre). */
  shelf(side, c, w, color, items = CRAYONS, h = 2.6, rows = 4) {
    const depth = 0.6;
    const along = (a, y0, sw, sh, sd, col, fine) => {
      if (side === 0) return this.box(c + a, y0, -ROOM.halfD + depth / 2 + 0.05, sw, sh, sd, col, 0, fine);
      return this.box(side * (ROOM.halfW - depth / 2 - 0.05), y0, c + a, sd, sh, sw, col, 0, fine);
    };
    along(0, 0, w, h, depth * 0.25, color); // back panel
    along(-w / 2 + 0.05, 0, 0.1, h, depth, color);
    along(w / 2 - 0.05, 0, 0.1, h, depth, color);
    for (let r = 0; r < rows; r++) {
      const y = 0.15 + (r * (h - 0.3)) / rows;
      along(0, y, w, 0.08, depth, color);
      const n = Math.max(2, Math.floor(w / 0.42));
      for (let i = 0; i < n; i++) {
        if (this.rand() < 0.15) continue;
        const a = -w / 2 + 0.3 + (i * (w - 0.6)) / Math.max(1, n - 1);
        const ih = 0.22 + this.rand() * 0.25;
        along(a, y + 0.08, 0.28, ih, 0.34, this.pick(items), i % 2 === 1);
      }
    }
    if (side === 0) this.collide(c, -ROOM.halfD + depth / 2 + 0.05, w, depth);
    else this.collide(side * (ROOM.halfW - depth / 2 - 0.05), c, depth, w);
  }

  /** Free-standing double-sided shelf (supermarket gondola) along z. */
  gondola(x, z, len, color, items = CRAYONS) {
    this.box(x, 0, z, 0.9, 0.15, len, color);
    this.box(x, 0, z, 0.12, 1.9, len, color);
    for (let r = 0; r < 3; r++) {
      const y = 0.3 + r * 0.55;
      this.box(x, y, z, 0.9, 0.06, len, WHITE);
      for (let i = 0; i < Math.floor(len / 0.4); i++) {
        const zz = z - len / 2 + 0.25 + i * 0.4;
        this.box(x - 0.27, y + 0.06, zz, 0.3, 0.3, 0.28, this.pick(items), 0, i % 2 === 1);
        this.box(x + 0.27, y + 0.06, zz, 0.3, 0.3, 0.28, this.pick(items), 0, i % 2 === 0);
      }
    }
    this.collide(x, z, 0.95, len);
  }

  table(x, z, w, d, color = WOOD, h = 0.8, chairs = 'sides', chairColor = null) {
    this.box(x, h - 0.08, z, w, 0.08, d, color);
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      this.box(x + lx * (w / 2 - 0.1), 0, z + lz * (d / 2 - 0.1), 0.1, h - 0.08, 0.1, WOOD_D, 0, true);
    }
    const cc = chairColor || this.pick(CRAYONS);
    if (chairs === 'sides') {
      this.chair(x - w / 2 - 0.35, z, cc, Math.PI / 2);
      this.chair(x + w / 2 + 0.35, z, cc, -Math.PI / 2);
    } else if (chairs === 'ends') {
      this.chair(x, z - d / 2 - 0.35, cc, 0);
      this.chair(x, z + d / 2 + 0.35, cc, Math.PI);
    }
    this.collide(x, z, w, d);
  }

  /**
   * V_21: `rot` is the way the sitter faces, in game yaw (forward = (sin rot, cos rot)); the back
   * is behind the sitter. (V_20 drew the back on the facing side and callers mixed both meanings,
   * so table chairs had their backs against the table.) Same rule as sofa().
   */
  chair(x, z, color, rot = 0) {
    this.box(x, 0, z, 0.5, 0.45, 0.5, color, rot);
    const bx = x - Math.sin(rot) * 0.22;
    const bz = z - Math.cos(rot) * 0.22;
    this.box(bx, 0.45, bz, 0.5, 0.55, 0.1, color, rot);
    this.spot('sit', x, z, rot, 0.45);
  }

  stool(x, z, color, h = 0.7, face = null) {
    this.cyl(x, 0, z, 0.08, h - 0.08, STEEL, true);
    this.cyl(x, h - 0.08, z, 0.25, 0.1, color);
    this.cyl(x, 0, z, 0.22, 0.04, STEEL, true);
    // A stool has no back: face what it serves (a table, a basin), else the counter.
    this.spot('sit', x, z, face ?? Math.atan2(ROOM.worker.x - x, ROOM.worker.z - z), h);
  }

  /** Low Vietnamese plastic stool + table set. */
  lowSet(x, z, tableColor = '#ff5d73', stoolColor = '#4da6ff') {
    this.box(x, 0.42, z, 0.95, 0.06, 0.95, tableColor);
    this.box(x, 0, z, 0.7, 0.42, 0.7, tableColor);
    for (const [dx, dz] of [[-0.85, 0], [0.85, 0], [0, -0.85], [0, 0.85]]) {
      this.box(x + dx, 0, z + dz, 0.42, 0.3, 0.42, stoolColor);
      this.spot('sit', x + dx, z + dz, Math.atan2(-dx, -dz), 0.3);
    }
    this.box(x - 0.2, 0.48, z, 0.12, 0.2, 0.12, '#ff944d', 0, true); // chili sauce
    this.box(x + 0.2, 0.48, z, 0.12, 0.16, 0.12, '#3a2a20', 0, true); // soy sauce
    this.collide(x, z, 1.0, 1.0);
  }

  /** `rot` is the way the sitters face (game yaw); the back is behind them. */
  sofa(x, z, w, color, rot = 0) {
    const along = Math.abs(Math.sin(rot)) > 0.5;
    this.box(x, 0, z, w, 0.45, 0.9, color, rot);
    const bx = x - Math.sin(rot) * 0.35;
    const bz = z - Math.cos(rot) * 0.35;
    this.box(bx, 0.45, bz, w, 0.5, 0.2, color, rot);
    for (const s of [-1, 1]) {
      const ax = x + Math.cos(rot) * s * (w / 2 - 0.1);
      const az = z - Math.sin(rot) * s * (w / 2 - 0.1);
      this.box(ax, 0.45, az, 0.2, 0.25, 0.9, color, rot);
    }
    this.box(x, 0.45, z, w - 0.5, 0.12, 0.6, WHITE, rot, true);
    // One seat per ~1.2 m of sofa, a little forward of the back.
    const seats = Math.max(1, Math.floor(w / 1.2));
    for (let i = 0; i < seats; i++) {
      const off = (i - (seats - 1) / 2) * (w / seats);
      this.spot('sit', x + Math.cos(rot) * off + Math.sin(rot) * 0.1, z - Math.sin(rot) * off + Math.cos(rot) * 0.1, rot, 0.5);
    }
    if (along) this.collide(x, z, 0.95, w);
    else this.collide(x, z, w, 0.95);
  }

  /** V_64: Sittable bench (waiting bench, gallery bench, piano bench, locker bench). */
  bench(x, z, w, color = WOOD, rot = 0, { back = false, h = 0.45, d = 0.55 } = {}) {
    const along = Math.abs(Math.sin(rot)) > 0.5;
    this.box(x, h - 0.12, z, w, 0.12, d, color, rot);
    for (const s of [-1, 1]) {
      const lx = x + Math.cos(rot) * s * (w / 2 - 0.16);
      const lz = z - Math.sin(rot) * s * (w / 2 - 0.16);
      this.box(lx, 0, lz, 0.14, h - 0.12, d - 0.08, WOOD_D, rot, true);
    }
    if (back) {
      const bx = x - Math.sin(rot) * (d / 2 - 0.06);
      const bz = z - Math.cos(rot) * (d / 2 - 0.06);
      this.box(bx, h, bz, w, 0.48, 0.12, color, rot);
    }
    const seats = Math.max(1, Math.floor((w + 0.1) / 1.05));
    for (let i = 0; i < seats; i++) {
      const off = (i - (seats - 1) / 2) * (w / seats);
      const fwd = back ? 0.06 : 0;
      this.spot('sit', x + Math.cos(rot) * off + Math.sin(rot) * fwd, z - Math.sin(rot) * off + Math.cos(rot) * fwd, rot, h);
    }
    if (along) this.collide(x, z, d + 0.08, w);
    else this.collide(x, z, w, d + 0.08);
  }

  /** V_64: Sittable plush armchair, barber/styling swivel chair, or pedicure throne. */
  armchair(x, z, color, rot = 0, { h = 0.48, pedestal = false, cushion = WHITE } = {}) {
    if (pedestal) {
      this.cyl(x, 0, z, 0.3, 0.1, STEEL, true);
      this.cyl(x, 0.1, z, 0.08, Math.max(0.15, h - 0.24), STEEL, true);
      this.box(x, h - 0.14, z, 0.74, 0.14, 0.74, color, rot);
    } else {
      this.box(x, 0, z, 0.82, h, 0.82, color, rot);
      this.box(x, h, z, 0.62, 0.08, 0.6, cushion, rot, true);
    }
    const bx = x - Math.sin(rot) * 0.31;
    const bz = z - Math.cos(rot) * 0.31;
    this.box(bx, h, bz, 0.78, 0.62, 0.14, color, rot);
    for (const s of [-1, 1]) {
      const ax = x + Math.cos(rot) * s * 0.35;
      const az = z - Math.sin(rot) * s * 0.35;
      this.box(ax, h, az, 0.14, 0.24, 0.74, color, rot, true);
    }
    this.spot('sit', x + Math.sin(rot) * 0.05, z + Math.cos(rot) * 0.05, rot, pedestal ? h : h + 0.04);
    this.collide(x, z, 0.88, 0.88);
  }

  /** V_64: Sittable reclining lounger (beach deck chair, spa lounger, stargazing chair). */
  lounger(x, z, color, rot = 0, { h = 0.38, len = 1.75, w = 0.76 } = {}) {
    const alongX = Math.abs(Math.sin(rot)) > 0.5;
    this.box(x, 0, z, w, h, len, color, rot);
    const bx = x - Math.sin(rot) * (len / 2 - 0.22);
    const bz = z - Math.cos(rot) * (len / 2 - 0.22);
    this.box(bx, h, bz, w, 0.58, 0.38, color, rot);
    this.box(bx + Math.sin(rot) * 0.12, h + 0.32, bz + Math.cos(rot) * 0.12, w - 0.18, 0.14, 0.18, WHITE, rot, true);
    this.spot('sit', x + Math.sin(rot) * 0.12, z + Math.cos(rot) * 0.12, rot, h);
    if (alongX) this.collide(x, z, len + 0.1, w + 0.08);
    else this.collide(x, z, w + 0.08, len + 0.1);
  }

  /** V_64: Sittable tatami/floor cushion (dojo zabuton, tea floor seat, beanbag). */
  cushion(x, z, color, rot = 0) {
    this.box(x, 0.04, z, 0.72, 0.16, 0.72, color, rot);
    this.box(x, 0.2, z, 0.52, 0.05, 0.52, WHITE, rot, true);
    this.spot('sit', x, z, rot, 0.22);
  }

  /** Bed along x (rot 0, head to the west) or along z (rot PI/2, head to the north). */
  bed(x, z, sheet, frame = WHITE, alongZ = false, w = 2.2, d = 1.2, rails = false) {
    const [sx, sz] = alongZ ? [d, w] : [w, d];
    this.box(x, 0, z, sx, 0.45, sz, frame);
    this.box(x, 0.45, z, sx - 0.1, 0.2, sz - 0.1, sheet);
    const hx = alongZ ? x : x - w / 2 + 0.3;
    const hz = alongZ ? z - w / 2 + 0.3 : z;
    this.box(hx, 0.65, hz, alongZ ? d - 0.3 : 0.45, 0.16, alongZ ? 0.45 : d - 0.3, WHITE);
    const boardX = alongZ ? x : x - w / 2 + 0.05;
    const boardZ = alongZ ? z - w / 2 + 0.05 : z;
    this.box(boardX, 0, boardZ, alongZ ? d : 0.1, 1.05, alongZ ? 0.1 : d, frame);
    // Lie with the head on the pillow: feet point away from the headboard.
    this.spot('sleep', x, z, alongZ ? 0 : Math.PI / 2, 0.68);
    // Where the head rests (the pillow), so the body is laid from the head, not from the feet.
    Object.assign(this.spots[this.spots.length - 1], { hx, hz, len: w });
    if (rails) {
      for (const s of [-1, 1]) {
        if (alongZ) this.box(x + s * (d / 2), 0.7, z + 0.2, 0.06, 0.25, w * 0.6, STEEL);
        else this.box(x + 0.2, 0.7, z + s * (d / 2), w * 0.6, 0.25, 0.06, STEEL);
      }
    }
    this.collide(x, z, sx, sz);
  }

  desk(x, z, color = WOOD, rot = 0, pc = true) {
    const along = Math.abs(Math.sin(rot)) > 0.5;
    this.box(x, 0.72, z, 1.4, 0.08, 0.75, color, rot);
    this.box(x, 0, z, 1.3, 0.72, 0.6, WOOD_D, rot);
    if (pc) {
      const mx = x + Math.sin(rot) * 0.2;
      const mz = z + Math.cos(rot) * 0.2;
      this.box(mx, 0.8, mz, 0.12, 0.25, 0.12, INK, rot, true);
      this.box(mx, 1.0, mz, 0.7, 0.45, 0.06, INK, rot);
      this.glowBox(mx - Math.sin(rot) * 0.04, 1.04, mz - Math.cos(rot) * 0.04, 0.6, 0.36, 0.02, '#8fd3ff', rot);
    }
    this.chair(x - Math.sin(rot) * 0.8, z - Math.cos(rot) * 0.8, this.pick(CRAYONS), rot);
    if (along) this.collide(x, z, 0.8, 1.45);
    else this.collide(x, z, 1.45, 0.8);
  }

  cabinet(x, z, w, h, d, color, handles = true) {
    this.box(x, 0, z, w, h, d, color);
    if (handles) {
      const n = Math.max(1, Math.round(w / 0.6));
      for (let i = 0; i < n; i++) {
        const cx = x - w / 2 + (i + 0.5) * (w / n);
        this.box(cx, 0.05, z + d / 2 + 0.01, w / n - 0.08, h - 0.1, 0.03, WHITE, 0, true);
        this.box(cx + 0.15, h * 0.55, z + d / 2 + 0.03, 0.06, 0.2, 0.04, INK, 0, true);
      }
    }
    this.collide(x, z, w, d);
  }

  /** Arcade cabinet / ATM / vending machine. */
  machine(x, z, color, screen = '#4df5ff', rot = 0, h = 2.0) {
    this.box(x, 0, z, 0.9, h, 0.8, color, rot);
    const fx = x + Math.sin(rot) * 0.41;
    const fz = z + Math.cos(rot) * 0.41;
    this.glowBox(fx, h * 0.55, fz, 0.66, h * 0.28, 0.03, screen, rot);
    this.box(fx, h * 0.38, fz, 0.7, 0.12, 0.1, INK, rot, true);
    const along = Math.abs(Math.sin(rot)) > 0.5;
    if (along) this.collide(x, z, 0.85, 0.95);
    else this.collide(x, z, 0.95, 0.85);
  }

  lamp(x, z, color = '#ffe89c') {
    this.cyl(x, 0, z, 0.2, 0.05, INK, true);
    this.cyl(x, 0.05, z, 0.04, 1.5, INK, true);
    this.glowBox(x, 1.55, z, 0.45, 0.35, 0.45, color);
  }

  /** Hanging pendant lights in a row along x at depth z. */
  pendants(z, xs, color = '#fff3a1') {
    for (const x of xs) {
      this.cyl(x, ROOM.height - 1.9, z, 0.02, 1.9, INK, true);
      this.glowBox(x, ROOM.height - 2.25, z, 0.4, 0.35, 0.4, color);
    }
  }

  /** Ceiling fan (animated). */
  ceilingFan(x, z, color = WHITE) {
    this.cyl(x, ROOM.height - 0.8, z, 0.04, 0.8, INK, true);
    const blades = [['c', 0, 0, 0, 0.36, 0.18, 0.36, color, 0]];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      blades.push(['b', Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75, 1.3, 0.04, 0.26, color, -a]);
    }
    this.animPart('spin', x, ROOM.height - 0.85, z, blades, { speed: 2.4 });
  }

  /** Window on a side wall with sky glow. */
  window(side, z, y0 = 1.4, w = 2.0, h = 1.6) {
    this.sideWall(side, z, y0 - 0.1, w + 0.2, h + 0.2, WHITE, 0.08);
    const x = side * (ROOM.halfW - 0.1);
    this.glowBox(x, y0, z, 0.04, h, w, '#a8dcff');
    this.box(x - side * 0.03, y0 + h / 2 - 0.04, z, 0.05, 0.08, w, WHITE, 0, true);
    this.box(x - side * 0.03, y0, z, 0.05, h, 0.08, WHITE, 0, true);
  }

  clock(side, z, y0 = 3.2) {
    if (side === 0) {
      this.northWall(z, y0, 0.7, 0.7, WHITE, 0.08);
      this.northWall(z, y0 + 0.33, 0.06, 0.3, INK, 0.12).fine = true;
    } else {
      this.sideWall(side, z, y0, 0.7, 0.7, WHITE, 0.08);
    }
  }
}

// ---------------------------------------------------------------------------
// Kinds: what a building is, and how its room is furnished
// ---------------------------------------------------------------------------

/**
 * Each kind: `name` (Vietnamese), `palette` (one of the 14 shell themes), worker `job`
 * (an NPC_JOBS id or null), a short wall `tagline`, and `build(L)` that furnishes the room.
 */
export const INTERIOR_KINDS = {
  hospital: {
    name: 'Bệnh viện', palette: 'clinic', job: 'medic', tagline: '🏥 CẤP CỨU 24/7',
    build(L) {
      L.counter(WHITE, '#ff5d73');
      L.register(-1.3, -1.4);
      L.box(1.2, 1.15, -1.4, 0.5, 0.5, 0.06, '#ff5d73'); // red cross on the desk
      L.box(1.2, 1.28, -1.42, 0.16, 0.24, 0.08, WHITE, 0, true);
      // Ward: beds with rails, IV stands and curtains (west)
      for (const z of [-5.2, -2.0, 1.2]) {
        L.bed(-5.6, z, '#8fd3ff', WHITE, false, 2.3, 1.2, true);
        L.cyl(-4.2, 0, z - 0.75, 0.03, 2.0, STEEL, true);
        L.glowBox(-4.2, 1.7, z - 0.75, 0.22, 0.32, 0.12, '#bff7ff');
        L.box(-5.6, 2.35, z + 0.95, 2.6, 0.05, 0.05, STEEL, 0, true);
        L.box(-5.6, 0.6, z + 0.95, 2.4, 1.7, 0.05, '#bdf0e0');
      }
      // Expanded West Triage & Nurses' Wing
      L.desk(-8.6, 4.4, WHITE, Math.PI / 2);
      L.bed(-8.8, -5.8, '#a3e47d', WHITE, false, 2.2, 1.1, true);
      // Heart monitor (animated pulse) on the west wall
      L.sideWall(-1, -5.8, 1.6, 1.0, 0.7, INK, 0.1);
      L.animPart('pulse', -ROOM.halfW + 0.14, 1.95, -5.8, [['b', 0, 0, 0, 0.04, 0.12, 0.8, '#7cff6b', 0]], { speed: 3, glow: true });
      // Waiting area (east): two rows of chairs, family bench wing, and water dispenser
      for (const z of [0.0, 2.2]) for (let i = 0; i < 4; i++) L.chair(3.0 + i * 0.75, z, '#7cc4f0', 0);
      L.collide(4.1, 0.0, 3.1, 0.6);
      L.collide(4.1, 2.2, 3.1, 0.6);
      L.bench(8.4, 1.2, 3.2, '#7cc4f0', -Math.PI / 2, { back: true });
      L.armchair(8.2, 4.8, '#8fd3ff', Math.PI);
      L.box(8.8, 0, -5.4, 0.5, 1.1, 0.5, WHITE);
      L.cyl(8.8, 1.1, -5.4, 0.2, 0.5, '#8fd3ff');
      L.collide(8.8, -5.4, 0.5, 0.5);
      // Sittable wheelchair (V_64)
      L.box(5.0, 0.45, 4.8, 0.6, 0.1, 0.6, '#4da6ff');
      L.box(5.0, 0.55, 4.5, 0.6, 0.6, 0.08, '#4da6ff');
      for (const s of [-1, 1]) L.rod(5.0 + s * 0.34, 0.35, 4.8, 0.32, 0.06, INK, 'x');
      L.spot('sit', 5.0, 4.8, 0, 0.55);
      L.collide(5.0, 4.8, 0.9, 0.8);
      // Medicine cabinets on the back wall
      L.shelf(0, -5.2, 3.4, WHITE, ['#ff5d73', '#7cc4f0', '#ffe14d', WHITE], 2.4, 4);
      L.shelf(0, 5.2, 3.4, WHITE, ['#7cff6b', '#ff9ebb', '#4da6ff', WHITE], 2.4, 4);
      L.rug(0, 2.8, 1.8, 8.6, '#7ce8c8');
      L.plant(9.6, 7.0);
      L.plant(-9.6, 7.0);
      L.clock(0, 2.6);
    },
  },

  clinic: {
    name: 'Trạm y tế', palette: 'clinic', job: 'medic', tagline: '🩺 KHÁM SỨC KHỎE',
    build(L) {
      L.counter(WHITE, '#5cd6ff');
      L.register(1.4, -1.4);
      // Exam room (west): beds, privacy screen, eye chart, scale
      L.bed(-5.6, -4.8, '#ffe14d', WHITE, false, 2.2, 1.0, true);
      L.bed(-8.6, -4.8, '#8fd3ff', WHITE, false, 2.2, 1.0, true);
      for (let i = 0; i < 3; i++) L.box(-4.0, 0, -3.4 + i * 0.85, 0.06, 1.9, 0.8, '#bdf0e0', 0.25 * (i - 1));
      L.collide(-4.0, -2.55, 0.4, 2.6);
      L.sideWall(-1, -5.4, 1.2, 0.9, 1.4, WHITE, 0.08);
      for (let r = 0; r < 5; r++) L.sideWall(-1, -5.4, 2.3 - r * 0.22, 0.7 - r * 0.12, 0.12, INK, 0.12).fine = true;
      L.box(-8.4, 0, 0.6, 0.6, 0.12, 0.6, STEEL);
      L.box(-8.4, 0.12, 0.35, 0.08, 1.2, 0.08, STEEL, 0, true);
      L.collide(-8.4, 0.6, 0.6, 0.6);
      L.desk(-5.4, 3.4, WHITE, Math.PI / 2);
      L.chair(-4.1, 3.4, '#5cd6ff', -Math.PI / 2);
      // Sittable waiting bench + magazines + East checkup lounge (V_64)
      L.bench(4.8, 0.8, 3.6, '#ff9ebb', 0, { back: true });
      L.table(4.8, 2.8, 1.4, 0.8, WHITE, 0.45, 'none');
      for (let i = 0; i < 3; i++) L.box(4.5 + i * 0.3, 0.45, 2.8, 0.25, 0.04, 0.35, L.pick(CRAYONS), 0.3 * i, true);
      L.armchair(8.2, 1.2, '#7ce8c8', -Math.PI / 2);
      L.armchair(8.2, 3.4, '#ffe14d', -Math.PI / 2);
      L.cabinet(5.8, -7.8, 3.2, 1.2, 0.7, '#7ce8c8');
      L.poster(0, -5.4, 1.8, 1.4, 1.0);
      L.plant(9.6, 7.0);
      L.plant(-9.6, 7.0);
      L.ceilingFan(0, 2.5);
    },
  },

  pharmacy: {
    name: 'Nhà thuốc', palette: 'clinic', job: 'medic', tagline: '💊 NHÀ THUỐC',
    build(L) {
      L.counter('#7ce8c8', WHITE, 5.2);
      L.register(-1.6, -1.4);
      L.shelf(0, -5.2, 4.4, WHITE, ['#ff5d73', '#7cff6b', '#4da6ff', '#ffe14d', WHITE], 2.8, 5);
      L.shelf(0, 5.2, 4.4, WHITE, ['#b892ff', '#ff9ebb', '#7cc4f0', WHITE], 2.8, 5);
      L.gondola(-4.4, 1.2, 4.6, WHITE, ['#ff5d73', '#7cff6b', '#4da6ff', WHITE]);
      L.gondola(4.4, 1.2, 4.6, WHITE, ['#ffe14d', '#ff9ebb', '#7cc4f0', WHITE]);
      L.gondola(-7.6, -3.4, 3.6, WHITE, ['#ffb36b', '#7ce8c8', WHITE]);
      // Expanded consultation table & waiting bench (V_64)
      L.table(8.0, 1.2, 1.4, 1.0, WHITE, 0.78, 'sides', '#7ce8c8');
      L.bench(-8.2, 2.6, 2.8, '#7cc4f0', Math.PI / 2, { back: true });
      // Blood-pressure chair and scale by the front lounge
      L.chair(-5.6, 5.8, '#4da6ff', Math.PI / 2);
      L.box(-4.9, 0, 5.8, 0.5, 1.0, 0.4, WHITE);
      L.glowBox(-4.9, 1.0, 5.8, 0.35, 0.25, 0.3, '#7cff6b');
      L.collide(-4.9, 5.8, 0.6, 0.5);
      L.box(5.6, 0, 5.8, 0.55, 0.1, 0.55, STEEL);
      L.collide(5.6, 5.8, 0.55, 0.55);
      // Glowing green cross (animated pulse) above the counter
      L.animPart('pulse', 0, 3.7, -ROOM.halfD + 0.15, [
        ['b', 0, 0, 0, 0.9, 0.3, 0.08, '#7cff6b', 0],
        ['b', 0, 0, 0, 0.3, 0.9, 0.08, '#7cff6b', 0],
      ], { speed: 2, glow: true });
      L.rug(0, 3.0, 1.8, 8.2, '#bdf0e0');
    },
  },

  spa: {
    name: 'Spa', palette: 'clinic', job: null, tagline: '🌿 THƯ GIÃN',
    build(L) {
      L.counter('#c98a56', '#fff3db', 4.0);
      L.box(1.2, 1.15, -1.4, 0.3, 0.2, 0.3, '#7ce8c8');
      L.cyl(1.2, 1.35, -1.4, 0.03, 0.4, INK, true); // diffuser + reed
      L.animPart('bob', 1.2, 1.85, -1.4, [['c', 0, 0, 0, 0.18, 0.3, 0.18, '#fffdf5', 0]], { speed: 1.2, amp: 0.18, glow: true });
      // Massage beds behind bamboo screens (west)
      for (const z of [-5.0, -1.8, 1.4]) {
        L.bed(-5.4, z, '#fff3db', '#c98a56', false, 2.2, 0.9);
        L.box(-6.3, 0.65, z, 0.4, 0.18, 0.5, WHITE, 0, true); // rolled towel
        L.box(-5.4, 0, z + 1.05, 3.0, 2.0, 0.08, '#d9c79a');
        for (let i = 0; i < 6; i++) L.box(-6.7 + i * 0.5, 0, z + 1.1, 0.08, 2.05, 0.08, '#9db86a', 0, true);
      }
      // Expanded West Herbal Tea Loungers
      L.lounger(-8.6, 3.0, '#bdf0e0', Math.PI / 2);
      L.lounger(-8.6, 5.2, '#bdf0e0', Math.PI / 2);
      // Sittable foot-bath lounge chairs (east, V_64)
      for (const z of [-0.4, 1.8, 4.0]) {
        L.armchair(6.2, z, '#ff9ebb', -Math.PI / 2);
        L.cyl(4.6, 0, z, 0.35, 0.3, '#8fd3ff');
        L.collide(4.6, z, 0.72, 0.72);
      }
      L.bench(8.6, -2.4, 2.8, '#d9c79a', -Math.PI / 2, { back: true });
      // Stone shelf with candles and a pebble garden
      L.cabinet(5.8, -7.8, 3.2, 0.9, 0.6, '#d9c79a', false);
      for (let i = 0; i < 4; i++) L.glowBox(4.9 + i * 0.6, 0.9, -7.8, 0.14, 0.2, 0.14, '#ffe89c');
      L.box(4.6, 0, -3.6, 1.8, 0.1, 1.2, '#e8e0d0');
      for (let i = 0; i < 5; i++) L.box(4.0 + i * 0.3, 0.1, -3.6 + (i % 2) * 0.3, 0.22, 0.12, 0.2, '#8a8a8a', i, true);
      L.collide(4.6, -3.6, 1.8, 1.2);
      L.plant(-9.6, 7.0, true);
      L.plant(9.6, 7.0, true);
      L.rug(0, 2.8, 1.8, 8.2, '#bdf0e0');
    },
  },

  nail_spa: {
    name: 'Tiệm nail', palette: 'bakery', job: null, tagline: '💅 LÀM MÓNG',
    build(L) {
      L.counter('#ff9ebb', WHITE, 3.8);
      L.register(-1.1, -1.4);
      // Polish wall: big racks of tiny bottles flush on the expanded back wall
      const polish = ['#ff5d73', '#ff7eb6', '#ff4fd8', '#b892ff', '#4da6ff', '#7ce8c8', '#ffe14d', '#ffb36b', '#f06bb4', '#26221f'];
      for (const cx of [-5.2, 5.2]) {
        L.northWall(cx, 0.9, 3.6, 2.6, WHITE, 0.2);
        for (let r = 0; r < 6; r++) {
          L.northWall(cx, 1.05 + r * 0.42, 3.5, 0.05, '#ffd4e5', 0.3);
          for (let i = 0; i < 12; i++) {
            L.box(cx - 1.4 + i * 0.255, 1.1 + r * 0.42, -ROOM.halfD + 0.22, 0.12, 0.22, 0.12, polish[(i + r * 3) % polish.length], 0, (i + r) % 2 === 1);
          }
        }
        L.collide(cx, -ROOM.halfD + 0.3, 3.6, 0.45);
      }
      // Manicure tables with lamps (west — x = -4.0 chairs kept exact for E2E)
      for (const z of [-3.8, -1.2, 1.4]) {
        L.box(-5.2, 0.75, z, 1.6, 0.08, 0.8, WHITE);
        L.box(-5.2, 0, z, 1.5, 0.75, 0.7, '#ffd4e5');
        L.box(-5.6, 0.83, z, 0.4, 0.06, 0.3, '#7ce8c8', 0, true); // hand cushion
        L.cyl(-4.6, 0.83, z, 0.04, 0.55, INK, true);
        L.glowBox(-4.6, 1.38, z + 0.05, 0.3, 0.12, 0.3, '#fff3a1');
        L.glowBox(-5.0, 0.83, z - 0.25, 0.35, 0.18, 0.25, '#b892ff'); // UV dryer
        L.stool(-6.3, z, '#ff7eb6', 0.55, Math.PI / 2);
        L.chair(-4.0, z, '#ff9ebb', -Math.PI / 2);
        L.collide(-5.2, z, 1.7, 0.85);
      }
      // Sittable pedicure thrones with foot basins (east, V_64)
      for (const z of [-2.4, 0.4, 3.2]) {
        L.box(6.0, 0, z, 1.2, 0.9, 1.1, '#b892ff');
        L.box(6.0, 0.9, z, 1.2, 0.18, 1.1, '#d9c4ff');
        L.box(6.55, 0.9, z, 0.15, 1.0, 1.1, '#b892ff');
        for (const s of [-1, 1]) L.box(6.0, 0.9, z + s * 0.5, 1.1, 0.35, 0.12, '#b892ff', 0, true);
        L.spot('sit', 5.9, z, -Math.PI / 2, 1.08);
        L.box(4.9, 0, z, 0.7, 0.35, 0.8, WHITE);
        L.glowBox(4.9, 0.35, z, 0.55, 0.04, 0.6, '#8fd3ff');
        L.stool(4.0, z, '#ffe14d', 0.45, Math.PI / 2);
        L.collide(5.5, z, 2.2, 1.15);
      }
      // Expanded West Velvet Waiting Lounge & East Drying Bar
      L.sofa(-8.6, 3.8, 2.8, '#ff7eb6', Math.PI / 2);
      L.table(8.6, -4.6, 1.6, 0.9, WHITE, 0.78, 'ends', '#ffe14d');
      L.sideWall(1, 6.2, 1.2, 1.4, 2.0, '#ffe14d', 0.08);
      L.sideGlow(1, 6.2, 1.35, 1.1, 1.7, '#e8f7ff'); // mirror
      L.plant(-9.6, 7.0);
      L.rug(0, 2.8, 1.8, 8.2, '#ffd4e5');
      L.ceilingFan(0, 2.6, '#ffd4e5');
    },
  },

  salon: {
    name: 'Tiệm tóc', palette: 'shop', job: null, tagline: '✂️ CẮT TÓC',
    build(L) {
      L.counter('#26221f', '#ffe14d', 3.6);
      L.register(1.0, -1.4);
      // Styling stations: sittable swivel chairs facing freestanding vanity mirrors (V_64)
      for (const side of [-1, 1]) {
        for (const z of [-4.2, -1.4, 1.4]) {
          const vx = side * 8.6;
          L.box(vx, 0, z, 0.55, 0.85, 1.3, WHITE); // vanity shelf
          L.box(vx + side * 0.22, 0.85, z, 0.1, 1.6, 1.25, '#ffe14d');
          L.glowBox(vx + side * 0.15, 0.95, z, 0.04, 1.35, 1.05, '#e8f7ff'); // mirror glass
          L.box(vx, 0.85, z - 0.35, 0.15, 0.3, 0.15, L.pick(CRAYONS), 0, true);
          L.box(vx, 0.85, z + 0.3, 0.12, 0.22, 0.12, L.pick(CRAYONS), 0, true);
          L.collide(vx, z, 0.65, 1.3);
          L.armchair(side * 7.6, z, '#ff5d73', side * Math.PI / 2, { pedestal: true });
        }
      }
      // Sittable hair-wash shampoo station & hood dryer lounge (V_64)
      L.box(-7.9, 0, 5.2, 0.65, 0.95, 0.85, WHITE); // wash basin
      L.glowBox(-7.9, 0.95, 5.2, 0.45, 0.04, 0.6, '#8fd3ff');
      L.collide(-7.9, 5.2, 0.65, 0.85);
      L.armchair(-6.6, 5.2, INK, Math.PI / 2);
      L.chair(6.6, 5.2, '#b892ff', -Math.PI / 2);
      L.cyl(7.35, 0, 5.2, 0.04, 1.45, STEEL, true);
      L.box(6.95, 1.45, 5.2, 0.8, 0.55, 0.7, '#ffe14d');
      L.collide(6.95, 5.2, 1.1, 0.8);
      L.sofa(-4.0, 6.2, 2.4, '#ffe14d', Math.PI);
      // Barber pole (animated spin) by the counter
      L.cyl(-3.0, 0, -1.4, 0.22, 0.12, STEEL);
      L.cyl(-3.0, 2.1, -1.4, 0.22, 0.12, STEEL);
      L.animPart('spin', -3.0, 1.1, -1.4, [
        ['c', 0, 0, 0, 0.32, 1.9, 0.32, WHITE, 0],
        ['b', 0.0, 0.5, 0.15, 0.08, 0.5, 0.08, '#ff5d73', 0],
        ['b', 0.15, 0.0, 0.0, 0.08, 0.5, 0.08, '#4da6ff', 0],
        ['b', 0.0, -0.5, -0.15, 0.08, 0.5, 0.08, '#ff5d73', 0],
      ], { speed: 2.5 });
      L.collide(-3.0, -1.4, 0.45, 0.45);
      L.shelf(0, 5.2, 3.0, INK, ['#ffe14d', '#ff7eb6', '#4df5ff', WHITE], 2.2, 4);
      L.shelf(0, -5.2, 3.0, INK, ['#ffe14d', '#ff7eb6', '#4df5ff', WHITE], 2.2, 4);
      L.rug(0, 2.8, 1.8, 8.2, '#ffe14d');
    },
  },

  school: {
    name: 'Lớp học', palette: 'office', job: 'office', tagline: '📚 HỌC TẬP',
    build(L) {
      // Teacher's desk with a globe (animated spin) and wide blackboard behind
      L.counter(WOOD, '#e8c89a', 3.6);
      L.northWall(0, 1.3, 9.2, 2.6, '#8a5a3a', 0.1);
      L.northWall(0, 1.42, 8.9, 2.36, '#2e6b4f', 0.14);
      for (let i = 0; i < 6; i++) L.northWall(-3.2 + i * 1.3, 2.2 + (i % 2) * 0.6, 0.9, 0.08, WHITE, 0.16).fine = true;
      L.northWall(0, 1.3, 8.8, 0.08, '#c9b38a', 0.3);
      L.cyl(1.2, 1.15, -1.4, 0.06, 0.2, WOOD_D, true);
      L.animPart('spin', 1.2, 1.6, -1.4, [['c', 0, 0, 0, 0.5, 0.48, 0.5, '#4da6ff', 0], ['b', 0, 0.05, 0, 0.3, 0.2, 0.52, '#7cff6b', 0]], { speed: 0.8 });
      L.box(-1.2, 1.15, -1.4, 0.6, 0.12, 0.45, '#ff5d73', 0.2, true); // books
      L.box(-1.2, 1.27, -1.4, 0.55, 0.1, 0.42, '#ffe14d', -0.1, true);
      // Expanded pupil desks: 3 rows x 3 columns on each side, facing the board (18 seats!)
      for (const side of [-1, 1]) {
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const x = side * (2.6 + c * 2.4);
            const z = 0.0 + r * 1.9;
            L.box(x, 0.68, z, 1.3, 0.07, 0.6, '#e8c89a');
            L.box(x, 0, z, 1.2, 0.68, 0.06, WOOD_D, 0, true);
            L.box(x - 0.55, 0, z, 0.06, 0.68, 0.55, WOOD_D, 0, true);
            L.box(x + 0.55, 0, z, 0.06, 0.68, 0.55, WOOD_D, 0, true);
            L.chair(x, z + 0.65, L.pick(['#4da6ff', '#ff5d73', '#7cff6b', '#ffe14d']), Math.PI);
            L.box(x + 0.25, 0.75, z, 0.3, 0.04, 0.22, WHITE, 0.2, true);
            L.collide(x, z + 0.25, 1.3, 1.15);
          }
        }
      }
      // Back-of-class reading benches
      L.bench(-5.2, 6.8, 2.6, WOOD, Math.PI, { back: true });
      L.bench(5.2, 6.8, 2.6, WOOD, Math.PI, { back: true });
      L.shelf(0, -6.8, 3.0, WOOD, CRAYONS, 2.2, 3);
      L.shelf(0, 6.8, 3.0, WOOD, CRAYONS, 2.2, 3);
      L.window(-1, -5.8);
      L.window(1, -5.8);
      L.clock(0, 5.4, 3.2);
      L.ceilingFan(-4.5, 2.0);
      L.ceilingFan(4.5, 2.0);
    },
  },

  library: {
    name: 'Thư viện', palette: 'office', job: 'office', tagline: '📖 GIỮ IM LẶNG',
    build(L) {
      L.counter(WOOD_D, '#e8c89a', 4.2);
      L.box(1.4, 1.15, -1.4, 0.7, 0.3, 0.5, '#ff5d73', 0.1); // book stack
      L.lamp(-1.6, -1.4);
      const books = ['#ff5d73', '#4da6ff', '#7cff6b', '#ffe14d', '#b892ff', '#ffb36b', '#8a5a3a'];
      L.shelf(-1, -5.4, 4.4, WOOD_D, books, 3.4, 6);
      L.shelf(1, -5.4, 4.4, WOOD_D, books, 3.4, 6);
      L.shelf(0, -5.6, 3.8, WOOD_D, books, 3.4, 6);
      L.shelf(0, 5.6, 3.8, WOOD_D, books, 3.4, 6);
      L.gondola(-4.6, -4.8, 3.2, WOOD_D, books);
      L.gondola(4.6, -4.8, 3.2, WOOD_D, books);
      // Reading tables with green lamps + expanded study carrels & lounge armchairs
      for (const z of [0.6, 3.4]) {
        L.table(4.6, z, 2.4, 1.1, WOOD, 0.8, 'ends', '#8a5a3a');
        L.glowBox(4.0, 0.8, z, 0.3, 0.25, 0.3, '#7cff6b');
        L.glowBox(5.2, 0.8, z, 0.3, 0.25, 0.3, '#7cff6b');
        L.box(4.6, 0.8, z, 0.5, 0.06, 0.35, '#ffe14d', 0.4, true);
      }
      L.table(-4.6, 2.2, 2.2, 1.1, WOOD, 0.8, 'sides', '#8a5a3a');
      L.desk(-8.2, 0.2, WOOD, 0, false);
      L.desk(-8.2, 3.2, WOOD, 0, false);
      L.armchair(8.2, 1.0, '#b892ff', -Math.PI / 2);
      L.armchair(8.2, 3.2, '#ff7eb6', -Math.PI / 2);
      L.rug(0, 2.8, 1.8, 8.4, '#b892ff');
      L.sofa(5.4, 6.6, 2.6, '#ff7eb6', Math.PI);
      L.bench(-5.4, 6.6, 2.6, WOOD, Math.PI, { back: true });
      L.plant(-9.6, 7.0, true);
      L.plant(9.6, 7.0, true);
      L.pendants(-4.0, [-3.5, 3.5], '#fff3a1');
    },
  },

  police: {
    name: 'Đồn cảnh sát', palette: 'civic', job: 'police', tagline: '👮 CẢNH SÁT MEO',
    build(L) {
      L.counter('#2f6fd6', WHITE, 4.6);
      L.register(1.4, -1.4);
      // Siren light (animated spin) on the desk
      L.cyl(-1.5, 1.15, -1.4, 0.2, 0.08, INK);
      L.animPart('spin', -1.5, 1.42, -1.4, [
        ['b', 0.12, 0, 0, 0.22, 0.32, 0.3, '#ff3b3b', 0],
        ['b', -0.12, 0, 0, 0.22, 0.32, 0.3, '#3b7bff', 0],
      ], { speed: 6, glow: true });
      // Officer desks with computers & expanded detective briefing table (west)
      L.desk(-5.0, -4.6, '#dfe9f5', 0);
      L.desk(-5.0, -1.8, '#dfe9f5', 0);
      L.table(-8.0, 1.6, 2.2, 1.2, '#dfe9f5', 0.8, 'sides', '#2f6fd6');
      L.cabinet(-8.8, -5.8, 1.2, 1.4, 1.6, STEEL);
      // Holding cell with open barred doorway so the cell bench is reachable & sittable (V_64)
      L.box(6.6, 0, -6.4, 5.6, 0.06, 4.2, '#c9c9c9');
      L.bench(7.4, -7.7, 2.4, '#8a8a8a', 0);
      for (let i = 0; i < 4; i++) L.cyl(4.0 + i * 0.4, 0, -4.35, 0.04, 3.0, '#4a4f57');
      for (let i = 0; i < 7; i++) L.cyl(6.9 + i * 0.4, 0, -4.35, 0.04, 3.0, '#4a4f57');
      for (let i = 0; i < 10; i++) L.cyl(3.85, 0, -8.3 + i * 0.42, 0.04, 3.0, '#4a4f57');
      L.box(6.6, 2.95, -4.35, 5.6, 0.1, 0.1, '#4a4f57');
      L.collide(4.6, -4.35, 1.6, 0.25);
      L.collide(8.1, -4.35, 2.6, 0.25);
      L.collide(3.85, -6.4, 0.25, 4.2);
      L.collide(9.45, -6.4, 0.25, 4.2);
      // Lockers, wanted board, and waiting benches
      for (let i = 0; i < 4; i++) L.cabinet(8.8, -0.6 + i * 0.85, 0.7, 2.0, 0.75, i % 2 ? '#6ec6ff' : '#4da6ff');
      L.sideWall(1, -6.0, 1.3, 2.2, 1.4, '#c98a56', 0.08);
      for (let i = 0; i < 4; i++) L.sideWall(1, -6.8 + i * 0.55, 1.5 + (i % 2) * 0.5, 0.4, 0.5, WHITE, 0.12).fine = true;
      L.sofa(-5.2, 5.4, 2.6, '#2f6fd6', Math.PI);
      L.bench(5.6, 5.4, 2.8, '#2f6fd6', Math.PI, { back: true });
      L.plant(9.6, 7.0);
      L.clock(0, -4.0);
      L.rug(0, 2.8, 1.8, 8.2, '#4da6ff');
    },
  },

  fire: {
    name: 'Trạm cứu hỏa', palette: 'civic', job: 'firefighter', tagline: '🚒 CỨU HỎA 114',
    build(L) {
      L.counter('#e5322d', WHITE, 4.0);
      L.register(1.2, -1.4);
      // Alarm bell (animated swing) above the counter
      L.animPart('swing', 0, 3.6, -ROOM.halfD + 0.45, [['c', 0, -0.2, 0, 0.6, 0.4, 0.6, '#ffd84a', 0], ['c', 0, 0.05, 0, 0.12, 0.2, 0.12, INK, 0]], { speed: 5, amp: 0.25 });
      // Fire pole through the ceiling with a landing mat
      L.cyl(-4.2, 0, -3.8, 0.08, ROOM.height, '#ffd84a');
      L.cyl(-4.2, 0, -3.8, 0.75, 0.1, '#e5322d');
      L.collide(-4.2, -3.8, 0.4, 0.4);
      // Gear rack (north-west) + Standby Crew Bunk & Ready Bench (west wing)
      for (let i = 0; i < 5; i++) {
        const x = -8.4 + i * 0.9;
        L.box(x, 0, -8.4, 0.8, 0.12, 0.6, STEEL);
        L.box(x, 0.12, -8.3, 0.3, 0.35, 0.35, INK, 0, true);
        L.box(x, 0.8, -8.45, 0.7, 1.0, 0.4, '#3a3538');
        L.box(x, 1.1, -8.45, 0.72, 0.1, 0.42, '#ffd84a', 0, true);
        L.box(x, 2.0, -8.45, 0.6, 0.25, 0.5, '#ffd84a');
      }
      L.collide(-6.6, -8.4, 4.6, 0.7);
      L.bed(-7.8, 1.2, '#ffd84a', WHITE, false, 2.2, 1.1, true);
      L.bench(-7.8, 4.4, 2.6, '#e5322d', Math.PI / 2, { back: true });
      // Hose reel, extinguishers, dispatch map table & crew sofa (east)
      L.rod(5.2, 0.8, -5.2, 0.8, 0.7, '#e5322d', 'z');
      L.rod(5.2, 0.8, -5.2, 0.55, 0.75, '#c9c9c9', 'z');
      L.box(5.2, 0, -5.2, 1.2, 0.2, 0.9, INK);
      L.collide(5.2, -5.2, 1.7, 1.0);
      for (let i = 0; i < 3; i++) {
        L.cyl(8.6, 0, -5.8 + i * 0.7, 0.18, 0.75, '#e5322d');
        L.box(8.6, 0.75, -5.8 + i * 0.7, 0.1, 0.15, 0.1, INK, 0, true);
      }
      L.collide(8.6, -5.1, 0.5, 2.0);
      L.table(4.8, 2.4, 2.2, 1.2, '#dfe9f5', 0.85, 'ends', '#e5322d');
      L.box(4.8, 0.85, 2.4, 1.8, 0.02, 0.9, '#a3e47d', 0, true); // map
      L.sofa(8.2, 2.4, 2.8, '#e5322d', -Math.PI / 2);
      L.cabinet(5.4, 6.6, 2.4, 1.0, 0.6, '#e5322d');
      L.poster(0, 5.4, 1.9, 1.6, 1.1);
      L.rug(0, 2.8, 1.8, 8.2, '#ffd84a');
    },
  },

  post: {
    name: 'Bưu điện', palette: 'shop', job: 'postman', tagline: '✉️ GỬI THƯ',
    build(L) {
      L.counter('#2e8b57', '#ffe14d', 4.8);
      L.register(-1.5, -1.4);
      L.box(1.4, 1.15, -1.4, 0.6, 0.08, 0.5, STEEL); // parcel scale
      L.glowBox(1.4, 1.23, -1.15, 0.3, 0.1, 0.04, '#7cff6b');
      // PO box wall (north-west)
      for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) {
        L.box(-ROOM.halfW + 0.15, 0.5 + r * 0.42, -7.8 + c * 0.5, 0.12, 0.38, 0.46, (r + c) % 2 ? '#d9c79a' : '#c9b38a', 0, true);
      }
      L.sideWall(-1, -6.05, 0.4, 4.2, 2.7, '#8a5a3a', 0.08);
      // Parcel shelves (back wall) and sacks
      L.shelf(0, -5.2, 3.4, WOOD, ['#c98a56', '#e8c070', '#d9a066'], 2.6, 3);
      L.shelf(0, 5.2, 3.4, WOOD, ['#c98a56', '#e8c070', '#d9a066'], 2.6, 3);
      for (let i = 0; i < 4; i++) L.box(3.8 + i * 0.75, 0, -5.4, 0.65, 0.75, 0.55, '#d9c79a', 0.3 * i);
      L.collide(4.9, -5.4, 3.3, 0.8);
      // Writing desk WITH sittable stools, mailbox & waiting benches (V_64)
      L.box(5.6, 1.0, 1.2, 3.0, 0.08, 0.8, WOOD);
      L.box(5.6, 0, 1.2, 0.2, 1.0, 0.6, WOOD_D);
      L.collide(5.6, 1.2, 3.0, 0.8);
      L.stool(4.8, 2.05, '#ffe14d', 0.68, Math.PI);
      L.stool(6.4, 2.05, '#ffe14d', 0.68, Math.PI);
      L.box(5.6, 0, 4.8, 0.8, 1.2, 0.7, '#ffe14d');
      L.box(5.6, 1.2, 4.8, 0.8, 0.35, 0.7, '#ffd000');
      L.box(5.6, 0.95, 5.16, 0.5, 0.08, 0.04, INK, 0, true);
      L.collide(5.6, 4.8, 0.8, 0.7);
      L.chair(-4.6, 3.4, '#2e8b57', Math.PI / 2);
      L.chair(-4.6, 4.4, '#2e8b57', Math.PI / 2);
      L.bench(-8.0, 2.0, 3.0, '#2e8b57', Math.PI / 2, { back: true });
      L.table(8.4, 4.4, 1.6, 1.0, WOOD, 0.8, 'sides', '#ffe14d');
      L.poster(1, -6.0, 1.8, 1.5, 1.0);
      L.ceilingFan(0, 2.5);
      L.rug(0, 2.8, 1.8, 8.2, '#a3e47d');
    },
  },

  bank: {
    name: 'Ngân hàng', palette: 'office', job: 'office', tagline: '🏦 GỬI TIẾT KIỆM',
    build(L) {
      L.counter('#3a5a8c', '#ffe14d', 5.6);
      for (const x of [-1.8, 0, 1.8]) L.glowBox(x, 1.15, -1.0, 1.4, 1.1, 0.04, '#dff6ff'); // glass
      L.register(-1.0, -1.4);
      // Vault door with a spinning wheel (north-west)
      L.northWall(-5.4, 0, 3.2, 3.2, '#8a8a8a', 0.2);
      L.box(-5.4, 0.1, -ROOM.halfD + 0.4, 2.6, 2.6, 0.5, '#c9c9c9');
      L.animPart('spin', -5.4, 1.4, -ROOM.halfD + 0.7, [
        ['co', 0, 0, 0, 0.8, 0.12, 0.8, '#ffd84a', 0],
        ['b', 0, 0, 0.08, 1.2, 0.1, 0.1, '#ffd84a', 0],
        ['b', 0, 0, 0.08, 0.1, 1.2, 0.1, '#ffd84a', 0],
      ], { speed: 0.6, axis: 'z' });
      L.collide(-5.4, -ROOM.halfD + 0.5, 3.2, 0.8);
      // Gold bars behind the counter
      for (let i = 0; i < 6; i++) L.box(4.2 + (i % 3) * 0.5, Math.floor(i / 3) * 0.2, -ROOM.halfD + 0.8, 0.45, 0.2, 0.25, '#ffd84a');
      L.cabinet(5.2, -ROOM.halfD + 0.7, 2.6, 1.6, 0.7, '#3a5a8c');
      // ATMs, private loan officer desks (west), queue posts, VIP waiting sofas (east)
      L.machine(-8.8, -5.8, '#4a4f57', '#7cff6b', 0);
      L.machine(-7.4, -5.8, '#4a4f57', '#7cff6b', 0);
      L.desk(-7.8, 1.4, '#dfe9f5', 0);
      L.chair(-7.8, 2.25, '#ffd84a', Math.PI);
      L.desk(-7.8, 4.8, '#dfe9f5', 0);
      L.chair(-7.8, 5.65, '#ffd84a', Math.PI);
      for (let i = 0; i < 4; i++) {
        L.cyl(-3.0, 0, 0.6 + i * 1.2, 0.08, 1.0, '#ffd84a');
        L.cyl(-3.0, 0, 0.6 + i * 1.2, 0.2, 0.05, '#ffd84a', true);
      }
      L.box(-3.0, 0.85, 2.4, 0.06, 0.06, 3.6, '#ff5d73', 0, true);
      L.collide(-3.0, 2.4, 0.4, 4.0);
      L.sofa(6.0, 1.4, 2.8, '#3a5a8c', -Math.PI / 2);
      L.sofa(6.0, 4.6, 2.8, '#3a5a8c', -Math.PI / 2);
      L.armchair(8.6, 3.0, '#ffd84a', -Math.PI / 2);
      L.table(4.5, 3.0, 0.9, 0.9, WOOD_D, 0.45, 'none');
      L.plant(-9.6, 7.0, true);
      L.plant(9.6, 7.0, true);
      L.rug(0, 2.8, 1.8, 8.2, '#ff5d73');
    },
  },

  hotel: {
    name: 'Sảnh khách sạn', palette: 'rooftop_lounge', job: 'office', tagline: '🛎️ CHÀO MỪNG',
    build(L) {
      L.counter('#8a5a3a', '#ffd84a', 5.2);
      L.box(1.6, 1.15, -1.4, 0.3, 0.12, 0.3, '#ffd84a'); // bell
      L.register(-1.5, -1.4);
      // Key rack flush on the back wall
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
        L.box(-1.25 + c * 0.5, 1.6 + r * 0.45, -ROOM.halfD + 0.08, 0.35, 0.35, 0.06, WOOD, 0, true);
        L.box(-1.25 + c * 0.5, 1.65 + r * 0.45, -ROOM.halfD + 0.14, 0.06, 0.18, 0.04, '#ffd84a', 0, true);
      }
      // Elevator doors (north-west back wall so side walls stay free for grand stairs)
      for (const x of [-7.6, -5.0]) {
        L.northWall(x, 0, 2.0, 3.0, '#ffd84a', 0.12);
        L.northWall(x - 0.42, 0.1, 0.8, 2.6, STEEL, 0.16);
        L.northWall(x + 0.42, 0.1, 0.8, 2.6, STEEL, 0.16);
        L.northGlow(x, 2.8, 0.5, 0.2, '#ffe14d', 0.18);
      }
      // Lounge: sofas around coffee table (east), concierge armchairs (west), luggage cart, grand piano + sittable bench
      L.rug(5.4, 2.0, 5.2, 4.8, '#b892ff');
      L.sofa(5.4, 0.2, 3.2, '#ff7eb6', 0);
      L.sofa(5.4, 3.8, 3.2, '#ff7eb6', Math.PI);
      L.armchair(8.2, 2.0, '#ffd84a', -Math.PI / 2);
      L.table(5.4, 2.0, 1.5, 0.95, WOOD_D, 0.45, 'none');
      L.glowBox(5.4, 0.45, 2.0, 0.2, 0.3, 0.2, '#ffe89c');
      L.armchair(-7.8, 0.8, '#ff7eb6', Math.PI / 2);
      L.armchair(-7.8, 2.8, '#ff7eb6', Math.PI / 2);
      L.table(-6.4, 1.8, 0.9, 0.9, WOOD_D, 0.45, 'none');
      L.box(-4.8, 0.2, 5.2, 1.4, 0.06, 0.8, '#ffd84a');
      L.box(-5.4, 0.2, 5.2, 0.06, 1.6, 0.8, '#ffd84a');
      L.box(-4.4, 0.26, 5.1, 0.6, 0.55, 0.4, '#ff5d73');
      L.box(-4.9, 0.26, 5.3, 0.4, 0.8, 0.35, '#4da6ff');
      L.collide(-4.8, 5.2, 1.6, 0.9);
      // Grand piano + sittable piano bench (V_64)
      L.box(5.4, 0, -5.2, 2.2, 1.0, 1.2, INK);
      L.box(5.4, 1.0, -5.7, 2.2, 0.6, 0.2, INK);
      L.box(5.4, 0.95, -4.65, 1.9, 0.08, 0.25, WHITE, 0, true);
      L.collide(5.4, -5.1, 2.2, 1.4);
      L.bench(5.4, -3.85, 1.1, INK, Math.PI);
      // Chandelier (animated slow spin)
      L.cyl(0, ROOM.height - 1.1, 1.8, 0.03, 1.1, '#ffd84a', true);
      const crystals = [['c', 0, 0, 0, 1.2, 0.12, 1.2, '#ffd84a', 0]];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        crystals.push(['b', Math.cos(a) * 0.55, -0.25, Math.sin(a) * 0.55, 0.14, 0.32, 0.14, '#fff7c2', a]);
      }
      L.animPart('spin', 0, ROOM.height - 1.2, 1.8, crystals, { speed: 0.3, glow: true });
      L.plant(-9.6, 7.0, true);
      L.plant(9.6, 7.0, true);
      L.plant(-2.8, -1.4);
    },
  },

  dorm: {
    name: 'Ký túc xá', palette: 'home', job: 'student', tagline: '🛏️ PHÒNG Ở',
    build(L) {
      L.counter(WOOD, WHITE, 3.2);
      L.box(1.0, 1.15, -1.4, 0.5, 0.35, 0.05, '#ffe14d'); // notice board
      // Bunk beds in the West Dorm Wing
      for (const z of [-5.4, -2.0, 1.4]) {
        L.bed(-7.6, z, L.pick(['#8fd3ff', '#ff9ebb', '#a3e47d']), WOOD, false, 2.2, 1.1);
        for (const [dx, dz] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) L.box(-7.6 + dx, 0, z + dz, 0.1, 2.2, 0.1, WOOD_D);
        L.box(-7.6, 1.5, z, 2.2, 0.15, 1.1, WOOD);
        L.box(-7.6, 1.65, z, 2.1, 0.18, 1.0, L.pick(['#ffe14d', '#b892ff', '#7ce8c8']));
        for (let i = 0; i < 4; i++) L.box(-6.4, 0.4 + i * 0.4, z + 0.55, 0.06, 0.06, 0.4, WOOD_D, 0, true);
      }
      // Study desks with lamps (east wing) and a mini fridge
      for (const z of [-5.0, -2.2, 0.6]) {
        L.desk(7.6, z, WOOD, -Math.PI / 2, false);
        L.glowBox(8.0, 0.8, z - 0.4, 0.25, 0.3, 0.25, '#fff3a1');
        L.box(7.9, 0.8, z + 0.2, 0.4, 0.06, 0.3, L.pick(CRAYONS), 0.2, true);
      }
      // Expanded Student Common Lounge (south wings)
      L.sofa(-4.8, 5.6, 2.6, '#4da6ff', Math.PI);
      L.cushion(4.6, 5.4, '#ff7eb6', Math.PI);
      L.cushion(6.0, 5.4, '#ffe14d', Math.PI);
      L.cabinet(8.2, 3.6, 0.8, 1.0, 0.8, WHITE, false);
      L.box(7.6, 0, 5.6, 0.7, 0.6, 0.6, '#c9c9c9'); // laundry basket
      L.box(7.6, 0.55, 5.6, 0.6, 0.15, 0.5, L.pick(CRAYONS), 0, true);
      L.collide(7.6, 5.6, 0.7, 0.6);
      L.poster(0, -5.4, 1.6, 1.2, 1.0);
      L.poster(0, 5.4, 1.6, 1.2, 1.0);
      L.rug(0, 2.6, 2.4, 6.4, '#ff9ebb');
      L.window(1, -6.2);
      L.ceilingFan(0, 2.0);
    },
  },

  home: {
    name: 'Nhà ở', palette: 'home', job: 'elder', tagline: '🏡 NHÀ MÌNH',
    build(L) {
      // Kitchen counter where the host stands, fridge, stove
      L.counter('#ff9ebb', WHITE, 4.0);
      L.box(1.2, 1.15, -1.4, 0.6, 0.06, 0.5, INK); // stove top
      L.cyl(1.05, 1.21, -1.4, 0.17, 0.2, STEEL, true); // pot
      L.box(-1.2, 1.15, -1.4, 0.4, 0.3, 0.3, '#ffe14d', 0, true); // rice cooker
      L.box(3.4, 0, -ROOM.halfD + 0.6, 1.0, 2.4, 0.9, WHITE);
      L.box(3.85, 1.4, -ROOM.halfD + 1.06, 0.06, 0.5, 0.04, INK, 0, true);
      L.collide(3.4, -ROOM.halfD + 0.6, 1.0, 0.9);
      L.cabinet(-4.8, -ROOM.halfD + 0.5, 3.2, 1.0, 0.7, '#ff9ebb');
      L.cabinet(6.2, -ROOM.halfD + 0.5, 3.2, 1.0, 0.7, '#ff9ebb');
      // Living room (centre-west): sofa, armchairs, coffee table, TV
      L.rug(-4.8, 1.8, 4.6, 4.4, '#ffe14d');
      L.sofa(-4.8, 3.6, 3.0, '#4da6ff', Math.PI);
      L.armchair(-7.6, 1.8, '#ff7eb6', Math.PI / 2);
      L.table(-4.8, 1.8, 1.4, 0.8, WOOD, 0.45, 'none');
      L.box(-4.8, 0.45, 1.8, 0.4, 0.2, 0.3, '#ffb36b', 0.4, true); // fruit bowl
      L.box(-4.8, 0, -1.0, 2.4, 0.6, 0.5, WOOD_D);
      L.box(-4.8, 0.6, -1.05, 2.0, 1.15, 0.08, INK);
      L.glowBox(-4.8, 0.66, -0.99, 1.85, 1.0, 0.02, '#8fd3ff');
      L.collide(-4.8, -1.0, 2.4, 0.5);
      // Expanded West Bedroom Alcove (every home now has a bed + study!)
      L.bed(-8.0, -5.2, '#ff9ebb', WOOD, false, 2.2, 1.2);
      // Dining table with chairs (east) + Sunroom Study Desk
      L.table(4.8, 1.8, 2.2, 1.1, WOOD, 0.78, 'sides', '#ffb36b');
      L.chair(4.8, 0.9, '#ffb36b', 0);
      L.chair(4.8, 2.7, '#ffb36b', Math.PI);
      L.box(4.8, 0.78, 1.8, 0.4, 0.12, 0.4, WHITE, 0, true);
      L.desk(8.2, -3.2, WOOD, -Math.PI / 2);
      L.bench(6.0, 5.8, 2.4, WOOD, Math.PI, { back: true });
      L.window(-1, -6.2);
      L.window(1, -6.2);
      L.plant(-9.6, 7.0, true);
      L.plant(9.6, 7.0);
      L.ceilingFan(-4.8, 1.8);
      L.clock(0, -1.6, 3.4);
    },
  },

  restaurant: {
    name: 'Quán ăn', palette: 'cafe', job: 'chef', tagline: '🍜 NÓNG HỔI',
    build(L) {
      // Kitchen counter with steaming pots (animated steam)
      L.counter('#ff8a80', WHITE, 5.0);
      for (const x of [-1.6, 0.0, 1.6]) {
        L.cyl(x, 1.15, -1.55, 0.36, 0.55, STEEL);
        L.animPart('bob', x, 2.0, -1.55, [['c', 0, 0, 0, 0.4, 0.35, 0.4, WHITE, 0]], { speed: 1.4 + x * 0.1, amp: 0.25, glow: true });
      }
      L.box(-2.3, 1.15, -1.2, 0.35, 0.4, 0.3, '#7cff6b', 0, true); // herbs basket
      // Menu board on the back wall
      L.northWall(-5.2, 1.6, 3.2, 2.0, '#26221f', 0.1);
      for (let i = 0; i < 5; i++) L.northWall(-5.2, 2.0 + i * 0.3, 2.4, 0.08, i === 0 ? '#ffe14d' : WHITE, 0.14).fine = true;
      L.shelf(0, 5.2, 3.4, WOOD, ['#ffb36b', WHITE, '#ff5d73'], 2.2, 3);
      // Low tables with plastic stools + expanded family booth wings
      for (const x of [-5.6, -3.2, 3.2, 5.6]) for (const z of [-0.2, 2.6]) L.lowSet(x, z, L.pick(['#ff5d73', '#4da6ff', '#ffe14d']), L.pick(['#4da6ff', '#ff5d73', '#7cff6b']));
      L.lowSet(-4.4, 5.4, '#ffe14d', '#ff5d73');
      L.lowSet(4.4, 5.4, '#4da6ff', '#ffe14d');
      L.sofa(-8.8, 1.2, 2.8, '#ff5d73', Math.PI / 2);
      L.table(-7.0, 1.2, 0.8, 1.8, WOOD, 0.72, 'none');
      L.sofa(8.8, 1.2, 2.8, '#ff5d73', -Math.PI / 2);
      L.table(7.0, 1.2, 0.8, 1.8, WOOD, 0.72, 'none');
      // Hanging lanterns (animated swing)
      for (const [x, z] of [[-4.5, 1.1], [4.5, 1.1], [-4.5, -3.6], [4.5, -3.6]]) {
        L.cyl(x, ROOM.height - 1.5, z, 0.02, 1.5, INK, true);
        L.animPart('swing', x, ROOM.height - 1.6, z, [['c', 0, -0.35, 0, 0.6, 0.55, 0.6, '#ff5d73', 0], ['c', 0, -0.05, 0, 0.3, 0.06, 0.3, '#ffd84a', 0]], { speed: 1.2, amp: 0.12, glow: true });
      }
      L.box(7.8, 0, -6.8, 1.4, 1.0, 1.4, STEEL); // water / ice chest
      L.collide(7.8, -6.8, 1.4, 1.4);
      L.plant(-9.6, -7.2);
      L.plant(9.6, 7.0);
    },
  },

  tea: {
    name: 'Quán trà', palette: 'cafe', job: 'vendor', tagline: '🧋 TRÀ SỮA',
    build(L) {
      L.counter('#7ce8c8', '#ffd4e5', 4.6);
      L.register(1.6, -1.4);
      // Tea machines and a cup tower
      for (const x of [-1.6, -0.6]) {
        L.box(x, 1.15, -1.6, 0.55, 0.7, 0.45, STEEL);
        L.glowBox(x, 1.6, -1.36, 0.3, 0.15, 0.03, '#7cff6b');
      }
      for (let i = 0; i < 5; i++) L.cyl(0.5, 1.15 + i * 0.16, -1.5, 0.12, 0.16, i % 2 ? WHITE : '#ffd4e5', true);
      // Glowing menu board and topping jars on expanded north wall
      L.northWall(0, 2.1, 4.4, 1.5, '#ff7eb6', 0.08);
      L.northGlow(0, 2.2, 4.1, 1.3, '#fff3db');
      L.cabinet(-5.2, -ROOM.halfD + 0.5, 3.2, 1.0, 0.7, '#ffd4e5');
      for (let i = 0; i < 6; i++) L.cyl(-6.4 + i * 0.48, 1.0, -ROOM.halfD + 0.5, 0.15, 0.35, ['#3a2a20', '#ffe14d', '#7cff6b', '#ff5d73', '#b892ff', WHITE][i], true);
      L.cabinet(5.2, -ROOM.halfD + 0.5, 3.2, 1.0, 0.7, '#ffd4e5');
      // Boba bar counter (west), round tables (centre-east), plush booths (east wing)
      L.box(-8.0, 1.0, 1.6, 0.7, 0.08, 5.6, WOOD);
      L.box(-8.0, 0, 1.6, 0.3, 1.0, 5.2, WOOD_D);
      L.collide(-8.0, 1.6, 0.7, 5.6);
      for (let i = 0; i < 5; i++) L.stool(-7.1, -0.6 + i * 1.1, L.pick(['#ff7eb6', '#7ce8c8', '#ffe14d']), 0.95, -Math.PI / 2);
      for (const [x, z] of [[3.4, 0.4], [5.8, 0.4], [3.4, 3.2], [5.8, 3.2]]) {
        L.cyl(x, 0, z, 0.06, 0.75, STEEL, true);
        L.cyl(x, 0.75, z, 0.55, 0.06, WHITE);
        L.cyl(x, 0, z, 0.3, 0.04, STEEL, true);
        L.stool(x - 0.8, z, '#ff9ebb', 0.5, Math.PI / 2);
        L.stool(x + 0.8, z, '#7ce8c8', 0.5, -Math.PI / 2);
        L.cyl(x, 0.81, z, 0.08, 0.25, '#e8c070', true); // boba cup
        L.collide(x, z, 1.1, 1.1);
      }
      L.sofa(8.6, 1.8, 3.0, '#ff7eb6', -Math.PI / 2);
      L.sofa(-4.8, 6.0, 2.6, '#7ce8c8', Math.PI);
      L.pendants(1.8, [-5.6, 4.8], '#ffe89c');
      L.plant(9.6, 7.0, true);
      L.plant(-9.6, 7.0);
    },
  },

  icecream: {
    name: 'Tiệm kem', palette: 'bakery', job: 'vendor', tagline: '🍦 KEM MÁT',
    build(L) {
      // Freezer display: glass front with colorful tubs
      L.box(0, 0, -1.4, 5.0, 0.9, 1.0, WHITE);
      L.glowBox(0, 0.9, -1.1, 4.8, 0.45, 0.04, '#dff6ff');
      for (let i = 0; i < 8; i++) L.box(-2.1 + i * 0.6, 0.9, -1.5, 0.5, 0.18, 0.5, ['#ff9ebb', '#fff3db', '#7b4a2a', '#7cff6b', '#ffe14d', '#b892ff', '#ff5d73', '#8fd3ff'][i]);
      L.box(0, 1.35, -1.4, 5.2, 0.08, 1.1, '#ffd4e5');
      L.collide(0, -1.4, 5.2, 1.1);
      // Giant cone on a plinth (animated spin)
      L.cyl(-5.8, 0, -5.6, 0.5, 0.8, '#ffd4e5');
      L.collide(-5.8, -5.6, 1.0, 1.0);
      L.animPart('spin', -5.8, 1.8, -5.6, [
        ['c', 0, -0.3, 0, 0.6, 1.0, 0.6, '#e8c070', 0],
        ['c', 0, 0.35, 0, 0.75, 0.5, 0.75, '#ff9ebb', 0],
        ['c', 0, 0.7, 0, 0.55, 0.35, 0.55, '#fff3db', 0],
        ['b', 0.05, 0.95, 0, 0.12, 0.12, 0.12, '#ff5d73', 0],
      ], { speed: 0.9 });
      L.shelf(0, 5.2, 3.2, '#ffd4e5', ['#e8c070', '#ff9ebb', WHITE], 2.2, 3);
      // Pastel tables, chairs, and expanded sundae booths
      for (const [x, z] of [[-4.4, 0.8], [-4.4, 3.8], [4.4, 0.8], [4.4, 3.8]]) {
        L.table(x, z, 1.0, 1.0, L.pick(['#ff9ebb', '#8fd3ff', '#ffe14d', '#a3e47d']), 0.75, 'sides');
        L.cyl(x, 0.75, z, 0.12, 0.3, '#fff3db', true);
      }
      L.sofa(-8.4, 2.2, 3.0, '#ff9ebb', Math.PI / 2);
      L.sofa(8.4, 2.2, 3.0, '#8fd3ff', -Math.PI / 2);
      L.box(8.4, 0, -5.6, 0.8, 1.9, 0.8, '#8fd3ff'); // drinks fridge
      L.glowBox(7.98, 0.3, -5.6, 0.03, 1.4, 0.6, '#dff6ff');
      L.collide(8.4, -5.6, 0.8, 0.8);
      L.rug(0, 2.8, 1.8, 8.2, '#ffd4e5');
      L.pendants(-3.6, [-3.6, 3.6], '#fff3db');
    },
  },

  bakery: {
    name: 'Tiệm bánh', palette: 'bakery', job: 'chef', tagline: '🥐 BÁNH MỚI RA LÒ',
    build(L) {
      // Display case with breads and cakes
      L.box(0, 0, -1.4, 5.0, 1.0, 1.0, '#ffd4e5');
      L.glowBox(0, 1.0, -1.1, 4.8, 0.5, 0.04, '#fff7df');
      const bakes = ['#e8a65a', '#c97b4b', '#ff9ebb', '#fff3db', '#7b4a2a', '#ffe14d'];
      for (let i = 0; i < 8; i++) L.box(-2.1 + i * 0.6, 1.0, -1.5, 0.45, 0.2, 0.35, bakes[i % bakes.length], 0.3 * i);
      L.box(0, 1.5, -1.4, 5.2, 0.08, 1.1, WHITE);
      L.collide(0, -1.4, 5.2, 1.1);
      // Brick oven glowing on the expanded back wall
      L.northWall(-5.2, 0, 3.2, 3.2, '#c97b4b', 0.9);
      L.northGlow(-5.2, 0.8, 1.4, 0.9, '#ff944d', 0.94, 0.04);
      L.box(-5.2, 3.2, -ROOM.halfD + 0.4, 1.0, 1.0, 0.6, '#8a5a3a');
      L.collide(-5.2, -ROOM.halfD + 0.45, 3.2, 0.95);
      // Bread racks
      L.shelf(0, 5.2, 3.6, WOOD, bakes, 2.4, 4);
      L.shelf(1, -5.8, 3.0, WOOD, bakes, 2.4, 4);
      // Tiered cake stand (animated spin)
      L.cyl(-5.6, 0, -2.8, 0.5, 0.9, WHITE);
      L.collide(-5.6, -2.8, 1.0, 1.0);
      L.animPart('spin', -5.6, 1.3, -2.8, [
        ['c', 0, -0.2, 0, 1.0, 0.4, 1.0, '#ff9ebb', 0],
        ['c', 0, 0.2, 0, 0.7, 0.4, 0.7, '#fff3db', 0],
        ['c', 0, 0.55, 0, 0.4, 0.3, 0.4, '#ff7eb6', 0],
        ['b', 0, 0.8, 0, 0.1, 0.2, 0.1, '#ffe14d', 0],
      ], { speed: 0.7 });
      // Flour sacks, café tables, and expanded patisserie sofa wing
      for (let i = 0; i < 3; i++) L.box(-8.6, i * 0.45, -5.2 + (i % 2) * 0.1, 0.8, 0.45, 0.6, '#f5ecd9', 0.2 * i);
      L.collide(-8.6, -5.15, 0.9, 0.7);
      for (const [x, z] of [[-4.6, 2.8], [4.4, 1.0], [4.4, 3.8], [8.0, 2.4]]) L.table(x, z, 1.0, 1.0, WHITE, 0.75, 'sides', '#ffb36b');
      L.sofa(-8.4, 2.8, 2.8, '#ff9ebb', Math.PI / 2);
      L.bench(4.8, 6.2, 2.6, '#ffd4e5', Math.PI, { back: true });
      L.rug(0, 2.8, 1.8, 8.2, '#ffe0c8');
      L.pendants(1.8, [-4.8, 4.8], '#ffe89c');
    },
  },

  cafe: {
    name: 'Quán cà phê', palette: 'cafe', job: 'vendor', tagline: '☕ CÀ PHÊ SỮA ĐÁ',
    build(L) {
      L.counter(WOOD_D, '#e8c89a', 4.8);
      L.box(-1.4, 1.15, -1.6, 0.9, 0.6, 0.55, STEEL); // espresso machine
      L.box(-1.4, 1.75, -1.6, 0.7, 0.12, 0.45, INK, 0, true);
      L.glowBox(-1.4, 1.5, -1.32, 0.4, 0.12, 0.03, '#ff944d');
      L.register(1.4, -1.4);
      for (let i = 0; i < 3; i++) L.box(0.2 + i * 0.25, 1.15, -1.7, 0.18, 0.4, 0.18, '#3a2a20', 0, true); // bean jars
      // Chalk menu and mug shelf on the back wall
      L.northWall(-5.0, 1.6, 3.2, 1.9, INK, 0.1);
      for (let i = 0; i < 4; i++) L.northWall(-5.0, 2.1 + i * 0.32, 2.2, 0.07, WHITE, 0.14).fine = true;
      L.shelf(0, 5.0, 3.4, WOOD, ['#fffdf5', '#ff9ebb', '#8fd3ff', '#ffe14d'], 2.4, 4);
      // Sofa nook (west), tables (east), expanded book-café wing & window bar
      L.rug(-5.2, 2.4, 4.0, 4.0, '#ff9ebb');
      L.sofa(-6.6, 2.4, 3.0, '#ff7eb6', Math.PI / 2);
      L.table(-4.8, 2.4, 0.9, 1.4, WOOD, 0.45, 'none');
      L.box(-4.8, 0.45, 2.2, 0.2, 0.15, 0.2, WHITE, 0, true);
      L.chair(-3.6, 1.8, '#ffe14d', -Math.PI / 2);
      L.armchair(-8.4, -1.8, '#ffb36b', Math.PI / 2);
      L.armchair(-8.4, 5.6, '#7ce8c8', Math.PI / 2);
      for (const [x, z] of [[3.6, 0.4], [6.2, 0.4], [3.6, 3.4], [6.2, 3.4]]) L.table(x, z, 1.0, 1.0, WOOD, 0.75, 'sides');
      L.box(8.8, 1.0, 1.8, 0.65, 0.08, 4.2, WOOD);
      L.box(8.8, 0, 1.8, 0.25, 1.0, 3.8, WOOD_D);
      L.collide(8.8, 1.8, 0.65, 4.2);
      for (let i = 0; i < 3; i++) L.stool(8.0, 0.6 + i * 1.2, '#ffe14d', 0.85, Math.PI / 2);
      L.shelf(-1, -5.8, 2.8, WOOD, ['#ff5d73', '#4da6ff', '#ffe14d', '#7cff6b'], 2.6, 4);
      L.plant(9.6, 7.0, true);
      L.plant(-9.6, 7.0);
      L.pendants(-3.8, [-3.4, 3.4], '#ffe89c');
      L.pendants(1.8, [3.6, 6.2], '#ffe89c');
    },
  },

  gym: {
    name: 'Phòng gym', palette: 'gym', job: 'student', tagline: '💪 KHỎE MỖI NGÀY',
    build(L) {
      L.counter(INK, '#ffe14d', 3.6);
      for (let i = 0; i < 4; i++) L.cyl(-1.2 + i * 0.4, 1.15, -1.4, 0.1, 0.3, ['#4df5ff', '#7cff6b', '#ff5d73', '#ffe14d'][i], true); // shaker bottles
      // Mirror wall (north-west) and treadmills facing it
      L.sideWall(-1, -5.0, 0.4, 5.4, 2.6, STEEL, 0.06);
      L.sideGlow(-1, -5.0, 0.5, 5.1, 2.4, '#e8f7ff', 0.1, 0.03);
      for (const z of [-6.4, -4.4, -2.4]) {
        L.box(-5.6, 0, z, 2.0, 0.25, 0.9, INK);
        L.box(-5.6, 0.25, z, 1.7, 0.04, 0.6, '#4a4f57', 0, true);
        L.box(-6.5, 0.25, z, 0.1, 1.2, 0.8, INK);
        L.glowBox(-6.45, 1.25, z, 0.08, 0.3, 0.5, '#7cff6b');
        L.collide(-5.7, z, 2.1, 0.95);
      }
      // Sittable spin-bike stools (west wing)
      for (const z of [0.8, 2.6]) {
        L.stool(-7.8, z, '#4df5ff', 0.68, Math.PI / 2);
        L.box(-7.0, 0, z, 0.5, 1.05, 0.45, INK);
        L.collide(-7.0, z, 0.55, 0.5);
      }
      // Sittable bench press, dumbbell rack & locker rest benches (east, V_64)
      L.box(4.8, 0, -4.2, 1.8, 0.5, 0.5, '#ff5d73');
      for (const s of [-1, 1]) L.box(4.2, 0, -4.2 + s * 0.6, 0.1, 1.3, 0.1, STEEL);
      L.rod(4.2, 1.3, -4.2, 0.04, 2.2, STEEL, 'z');
      for (const s of [-1, 1]) L.rod(4.2, 1.3, -4.2 + s * 0.9, 0.3, 0.12, INK, 'z');
      L.spot('sit', 5.1, -4.2, Math.PI / 2, 0.5);
      L.collide(4.7, -4.2, 2.0, 2.2);
      L.box(8.4, 0, -4.6, 0.8, 0.9, 3.2, INK);
      for (let i = 0; i < 6; i++) {
        L.rod(8.4, 1.0, -5.8 + i * 0.48, 0.1, 0.4, ['#ff5d73', '#ffe14d', '#4df5ff'][i % 3], 'x');
      }
      L.collide(8.4, -4.6, 0.8, 3.2);
      L.bench(8.2, 1.6, 3.0, '#ffe14d', -Math.PI / 2, { back: true });
      L.bench(-5.2, 6.2, 2.6, '#7ce8c8', Math.PI, { back: true });
      // Punching bag (animated swing) and yoga mats
      L.box(4.6, ROOM.height - 0.2, 2.8, 0.3, 0.2, 0.3, INK);
      L.animPart('swing', 4.6, ROOM.height - 0.2, 2.8, [['c', 0, -1.6, 0, 0.7, 1.4, 0.7, '#ff5d73', 0], ['c', 0, -0.6, 0, 0.04, 0.9, 0.04, INK, 0]], { speed: 2.1, amp: 0.08 });
      L.collide(4.6, 2.8, 0.8, 0.8);
      for (let i = 0; i < 3; i++) L.box(-4.6 + i * 1.0, 0, 3.8, 0.8, 0.04, 1.8, ['#b892ff', '#7ce8c8', '#ff9ebb'][i]);
      L.cabinet(8.2, 5.4, 0.9, 1.6, 1.6, '#ffe14d');
      L.poster(0, -5.2, 2.0, 1.4, 1.0);
      L.poster(0, 5.2, 2.0, 1.4, 1.0);
    },
  },

  dojo: {
    name: 'Võ đường', palette: 'home', job: null, tagline: '🥋 TINH THẦN THÉP',
    build(L) {
      L.counter(WOOD_D, '#e8c89a', 3.0);
      L.box(0.8, 1.15, -1.4, 0.4, 0.4, 0.4, '#7ad66a', 0.4); // bonsai
      L.box(0.8, 1.55, -1.4, 0.6, 0.3, 0.5, '#5bbf5a', 0.2, true);
      // Expanded tatami floor across the hall
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
        L.box(-6.0 + i * 3.0, 0, 0.2 + j * 1.6, 2.9, 0.05, 1.5, (i + j) % 2 ? '#d9e3a0' : '#cfd98f');
      }
      // Weapon rack and scroll walls
      L.box(-8.4, 0, -5.4, 0.5, 0.2, 3.0, WOOD_D);
      for (let i = 0; i < 6; i++) L.box(-8.4, 0.2, -6.6 + i * 0.48, 0.06, 2.2, 0.06, i % 2 ? WOOD : '#e8c070');
      L.box(-8.5, 1.4, -5.4, 0.15, 0.08, 3.0, WOOD_D);
      L.collide(-8.4, -5.4, 0.6, 3.0);
      L.sideWall(-1, -5.8, 1.0, 0.9, 2.4, '#fff3db', 0.05);
      L.sideWall(-1, -5.8, 1.8, 0.4, 0.4, '#e5322d', 0.08);
      L.sideWall(1, -5.8, 1.0, 0.9, 2.4, '#fff3db', 0.05);
      // Wooden training dummy and a gong (animated swing)
      L.cyl(5.4, 0, -4.4, 0.3, 2.0, WOOD);
      for (const y of [1.0, 1.35, 0.6]) L.rod(5.4, y, -4.2, 0.05, 0.9, WOOD_D, 'x');
      L.collide(5.4, -4.4, 0.7, 0.7);
      L.box(-5.2, 0, -6.8, 0.15, 2.6, 0.15, WOOD_D);
      L.box(-3.4, 0, -6.8, 0.15, 2.6, 0.15, WOOD_D);
      L.box(-4.3, 2.5, -6.8, 2.0, 0.15, 0.15, WOOD_D);
      L.animPart('swing', -4.3, 2.4, -6.8, [['co', 0, -0.7, 0, 1.2, 0.1, 1.2, '#ffd84a', 0]], { speed: 1.6, amp: 0.1, axis: 'x' });
      L.collide(-4.3, -6.8, 2.0, 0.4);
      // Sittable kneeling cushions & viewing benches (V_64)
      for (let i = 0; i < 4; i++) L.cushion(3.4 + i * 1.15, 5.6, '#e5322d', Math.PI);
      L.bench(-5.6, 5.8, 3.0, WOOD_D, Math.PI, { back: true });
      L.bench(8.4, 1.6, 2.8, WOOD, -Math.PI / 2, { back: true });
      L.plant(9.6, 7.0);
      L.box(7.2, 0, -ROOM.halfD + 0.6, 1.6, 0.9, 0.6, WOOD_D); // altar with incense
      L.glowBox(7.2, 0.9, -ROOM.halfD + 0.6, 0.08, 0.4, 0.08, '#ff944d');
      L.collide(7.2, -ROOM.halfD + 0.6, 1.6, 0.6);
    },
  },

  karaoke: {
    name: 'Karaoke', palette: 'studio', job: 'student', tagline: '🎤 HÁT HẾT MÌNH',
    build(L) {
      L.counter('#b892ff', INK, 3.6);
      L.register(1.0, -1.4);
      // Big glowing screen and stage (north-west)
      L.northWall(-5.2, 1.4, 5.4, 2.8, INK, 0.12);
      L.northGlow(-5.2, 1.55, 5.0, 2.5, '#4df5ff', 0.18);
      L.box(-5.2, 0, -7.2, 5.8, 0.3, 2.4, '#ff4fd8');
      L.collide(-5.2, -7.2, 5.8, 2.4);
      L.cyl(-5.2, 0.3, -6.8, 0.03, 1.4, STEEL, true);
      L.box(-5.2, 1.7, -6.8, 0.1, 0.25, 0.1, INK);
      for (const x of [-8.3, -2.1]) {
        L.box(x, 0.3, -7.2, 0.9, 1.6, 0.8, INK);
        L.cyl(x, 1.0, -6.78, 0.28, 0.06, '#4a4f57', true);
      }
      // U-shaped sofas around a low table (east) + expanded West VIP lounge
      L.rug(5.2, 2.0, 5.4, 5.2, '#ff4fd8');
      L.sofa(5.2, -0.2, 3.6, '#4df5ff', 0);
      L.sofa(5.2, 4.2, 3.6, '#4df5ff', Math.PI);
      L.sofa(7.9, 2.0, 2.8, '#4df5ff', -Math.PI / 2);
      L.table(5.0, 2.0, 1.8, 1.2, INK, 0.45, 'none');
      for (let i = 0; i < 4; i++) L.cyl(4.4 + i * 0.4, 0.45, 2.0, 0.07, 0.3, ['#ff5d73', '#ffe14d', '#7cff6b', '#4df5ff'][i], true);
      L.box(5.0, 0.45, 2.3, 0.5, 0.06, 0.3, INK, 0, true); // remote / songbook
      L.sofa(-6.4, 2.4, 3.2, '#b892ff', Math.PI / 2);
      L.sofa(-4.8, 5.8, 2.8, '#ff4fd8', Math.PI);
      L.stool(-2.6, 0.4, '#ffe14d', 0.85, Math.PI);
      // Disco ball (animated spin) with colored spots
      L.cyl(0, ROOM.height - 0.8, 1.8, 0.02, 0.8, INK, true);
      const ball = [['c', 0, 0, 0, 0.7, 0.7, 0.7, '#e8f7ff', 0]];
      for (let i = 0; i < 6; i++) ball.push(['b', Math.cos(i) * 0.36, (i % 3 - 1) * 0.2, Math.sin(i) * 0.36, 0.14, 0.14, 0.14, CRAYONS[i], i]);
      L.animPart('spin', 0, ROOM.height - 1.2, 1.8, ball, { speed: 1.8, glow: true });
      L.plant(-9.6, 7.0);
      L.plant(9.6, 7.0);
    },
  },

  music: {
    name: 'Phòng thu', palette: 'studio', job: 'student', tagline: '🎧 ĐANG THU ÂM',
    build(L) {
      // Mixing desk at the counter
      L.counter(INK, '#4a4f57', 4.4);
      for (let i = 0; i < 10; i++) L.box(-1.8 + i * 0.4, 1.15, -1.5, 0.08, 0.1, 0.5, CRAYONS[i % 8], 0, true);
      L.glowBox(0, 1.15, -1.75, 2.0, 0.6, 0.04, '#4df5ff');
      for (const x of [-2.6, 2.6]) {
        L.box(x, 0, -1.4, 0.7, 1.4, 0.6, INK);
        L.animPart('pulse', x, 1.0, -1.08, [['co', 0, 0, 0, 0.45, 0.06, 0.45, '#4a4f57', 0]], { speed: 4 });
        L.collide(x, -1.4, 0.7, 0.6);
      }
      // Recording booth with glass (north-west)
      L.box(-5.6, 0, -4.6, 5.2, 2.8, 0.12, '#312456');
      L.glowBox(-5.6, 0.9, -4.53, 3.2, 1.4, 0.03, '#bfe9ff');
      L.cyl(-5.6, 0, -6.6, 0.03, 1.5, STEEL, true);
      L.box(-5.6, 1.5, -6.6, 0.18, 0.3, 0.18, '#c9c9c9');
      L.collide(-5.6, -4.6, 5.2, 0.3);
      L.collide(-5.6, -6.6, 0.4, 0.4);
      // Drum kit + sittable drum throne, keyboard + sittable bench, and guitars (east, V_64)
      for (const [x, z, r] of [[5.2, -5.4, 0.45], [6.2, -5.8, 0.35], [4.4, -5.8, 0.35], [5.8, -4.8, 0.3]]) {
        L.cyl(x, 0, z, 0.05, 0.6, STEEL, true);
        L.cyl(x, 0.6, z, r, 0.35, '#ff5d73');
        L.cyl(x, 0.95, z, r - 0.03, 0.02, WHITE, true);
      }
      L.rod(5.2, 0.46, -6.6, 0.45, 0.4, '#ff5d73', 'z');
      L.collide(5.3, -5.6, 2.6, 2.2);
      L.stool(5.2, -4.0, INK, 0.58, Math.PI);
      L.box(5.6, 0, 0.6, 2.2, 0.85, 0.55, INK);
      for (let i = 0; i < 12; i++) L.box(4.6 + i * 0.18, 0.85, 0.5, 0.14, 0.04, 0.3, i % 3 === 1 ? INK : WHITE, 0, true);
      L.collide(5.6, 0.6, 2.2, 0.55);
      L.bench(5.6, 1.45, 1.1, INK, Math.PI);
      for (let i = 0; i < 3; i++) {
        const z = 3.2 + i * 1.0;
        L.box(8.4, 0, z, 0.4, 0.75, 0.6, ['#ffb36b', '#4df5ff', '#ff4fd8'][i], 0.1);
        L.box(8.4, 0.75, z, 0.08, 0.9, 0.12, WOOD_D, 0.1);
      }
      L.collide(8.4, 4.2, 0.6, 3.0);
      // Acoustic foam panels & expanded producer lounge
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) L.northWall(4.2 + i * 1.3, 1.4 + j * 1.2, 1.0, 1.0, j % 2 ? '#ff4fd8' : '#4df5ff', 0.15);
      L.sofa(-5.2, 5.2, 3.2, '#ff4fd8', Math.PI);
      L.armchair(-8.0, 1.8, '#4df5ff', Math.PI / 2);
      L.rug(0, 2.8, 1.8, 8.2, '#4df5ff');
    },
  },

  art: {
    name: 'Xưởng vẽ', palette: 'studio', job: null, tagline: '🎨 TÔ MÀU THẾ GIỚI',
    build(L) {
      L.counter(WHITE, '#ffe14d', 3.6);
      for (let i = 0; i < 6; i++) L.cyl(-1.4 + i * 0.5, 1.15, -1.4, 0.12, 0.3, CRAYONS[i], true); // paint pots
      // Big mural on the expanded back wall
      for (let i = 0; i < 6; i++) L.northWall(-6.0 + (i % 3) * 1.2, 1.0 + Math.floor(i / 3) * 1.3, 1.1, 1.2, CRAYONS[i], 0.06);
      L.northWall(5.6, 1.0, 3.8, 2.5, '#ff9ebb', 0.06);
      L.northWall(6.0, 1.8, 1.2, 1.2, '#ffe14d', 0.1);
      // Easels with canvases & sittable stools
      for (const [x, z, r] of [[-5.6, -3.4, 0.4], [-3.8, -0.6, -0.2], [-5.8, 1.8, 0.3], [4.2, -3.4, -0.4], [6.2, -0.6, 0.2]]) {
        L.box(x, 0, z, 0.08, 1.9, 0.08, WOOD, r);
        L.box(x - 0.3 * Math.cos(r), 0, z + 0.3, 0.06, 1.7, 0.06, WOOD, r, true);
        L.box(x, 0.9, z - 0.05, 1.1, 0.8, 0.06, WHITE, r);
        L.box(x, 1.05, z - 0.09, 0.6, 0.4, 0.04, L.pick(CRAYONS), r);
        L.stool(x, z + 0.9, L.pick(CRAYONS), 0.6, Math.PI);
        L.collide(x, z, 1.1, 0.6);
      }
      // Expanded Pottery Studio (east wing) & Gallery Critique Bench (west wing)
      for (const z of [-3.4, 0.2]) {
        L.cyl(8.4, 0, z, 0.42, 0.65, WHITE);
        L.cyl(8.4, 0.65, z, 0.34, 0.06, STEEL);
        L.cyl(8.4, 0.71, z, 0.16, 0.24, '#c97b4b', true);
        L.collide(8.4, z, 0.88, 0.88);
        L.stool(8.4, z + 0.88, '#ff7eb6', 0.55, Math.PI);
      }
      L.bench(-8.2, 2.4, 2.8, WOOD, Math.PI / 2, { back: true });
      // Paint table, buckets, sculpture on plinth (animated spin)
      L.table(5.0, 2.8, 2.4, 1.2, WOOD, 0.85, 'sides');
      for (let i = 0; i < 5; i++) L.cyl(4.2 + i * 0.4, 0.85, 2.8, 0.13, 0.25, CRAYONS[i + 2], true);
      L.box(-5.2, 0, 5.4, 0.9, 0.9, 0.9, WHITE);
      L.collide(-5.2, 5.4, 0.9, 0.9);
      L.animPart('spin', -5.2, 1.5, 5.4, [
        ['b', 0, 0, 0, 0.5, 0.5, 0.5, '#ff4fd8', 0.6],
        ['b', 0, 0.45, 0, 0.35, 0.35, 0.35, '#4df5ff', 0.2],
        ['c', 0, -0.4, 0, 0.3, 0.3, 0.3, '#ffe14d', 0],
      ], { speed: 0.6 });
      L.rug(0, 2.8, 2.2, 7.6, '#ffe14d');
      for (let i = 0; i < 8; i++) L.box(-2.0 + L.rand() * 4, 0.02, -0.4 + L.rand() * 5, 0.4, 0.02, 0.3, L.pick(CRAYONS), L.rand() * 3, true); // paint splats
      L.window(-1, -6.0);
    },
  },

  workshop: {
    name: 'Xưởng máy', palette: 'gym', job: 'worker', tagline: '🔧 SỬA MỌI THỨ',
    build(L) {
      L.counter('#ff944d', '#4a4f57', 4.0);
      L.box(1.2, 1.15, -1.4, 0.8, 0.4, 0.45, '#e5322d'); // toolbox
      L.box(-1.2, 1.15, -1.4, 0.4, 0.3, 0.3, '#ffd84a', 0.3, true); // drill
      // Pegboard tool wall with workbench & sittable mechanic stools (north-west, V_64)
      L.northWall(-5.4, 1.2, 4.8, 2.2, '#c9b38a', 0.06);
      for (let i = 0; i < 14; i++) L.northWall(-7.4 + (i % 7) * 0.65, 1.5 + Math.floor(i / 7) * 0.9, 0.12, 0.55, ['#e5322d', '#4a4f57', '#ffd84a', '#4da6ff'][i % 4], 0.12).fine = true;
      L.box(-5.4, 0.9, -ROOM.halfD + 0.6, 4.8, 0.12, 1.0, WOOD);
      L.box(-5.4, 0, -ROOM.halfD + 0.6, 4.6, 0.9, 0.8, '#4a4f57');
      L.box(-7.0, 1.02, -ROOM.halfD + 0.7, 0.5, 0.3, 0.4, '#4da6ff', 0, true); // vice
      L.collide(-5.4, -ROOM.halfD + 0.6, 4.8, 1.0);
      L.stool(-6.2, -ROOM.halfD + 1.55, '#ff944d', 0.66, Math.PI);
      L.stool(-4.4, -ROOM.halfD + 1.55, '#ffd84a', 0.66, Math.PI);
      // Robot arm (animated spin) on a base
      L.cyl(5.2, 0, -5.6, 0.6, 0.5, '#ffd84a');
      L.collide(5.2, -5.6, 1.2, 1.2);
      L.animPart('spin', 5.2, 0.5, -5.6, [
        ['c', 0, 0.3, 0, 0.6, 0.6, 0.6, '#ff944d', 0],
        ['b', 0.5, 1.0, 0, 1.4, 0.3, 0.3, '#ff944d', 0],
        ['b', 1.15, 0.6, 0, 0.3, 0.9, 0.3, '#ff944d', 0],
        ['b', 1.15, 0.1, 0, 0.45, 0.15, 0.2, INK, 0],
      ], { speed: 0.5 });
      // Crates, oil drums, car lift with kart, expanded electronics bench & crew break bench
      for (let i = 0; i < 5; i++) L.box(-7.6 + (i % 3) * 0.9, Math.floor(i / 3) * 0.8, 2.8, 0.85, 0.8, 0.85, '#c98a56', 0.05 * i);
      L.collide(-6.7, 2.8, 2.8, 0.9);
      for (let i = 0; i < 3; i++) L.cyl(-8.4, 0, -2.6 + i * 0.8, 0.32, 0.95, ['#4da6ff', '#e5322d', '#7cff6b'][i]);
      L.collide(-8.4, -1.8, 0.7, 2.4);
      L.box(5.2, 0, 1.6, 3.4, 0.12, 2.2, '#ffd84a');
      for (const s of [-1, 1]) L.box(5.2 + s * 1.7, 0, 1.6, 0.2, 1.2, 0.2, '#4a4f57');
      L.box(5.2, 0.6, 1.6, 2.4, 0.4, 1.3, '#4df5ff');
      L.box(4.8, 1.0, 1.6, 0.9, 0.35, 1.1, '#bfe9ff');
      for (const [dx, dz] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) L.rod(5.2 + dx, 0.55, 1.6 + dz, 0.25, 0.2, INK, 'z');
      L.collide(5.2, 1.6, 3.6, 2.2);
      L.desk(8.4, -2.0, WOOD, -Math.PI / 2);
      L.bench(-5.2, 5.8, 2.8, '#ff944d', Math.PI, { back: true });
      L.box(7.4, 0, 5.8, 1.2, 1.2, 0.6, '#e5322d'); // tool chest
      L.collide(7.4, 5.8, 1.2, 0.6);
      L.rug(0, 2.8, 1.8, 8.2, '#ffd84a');
      L.pendants(-3.0, [-4.8, 5.2], '#fffbe0');
    },
  },

  observatory: {
    name: 'Đài thiên văn', palette: 'observatory', job: 'student', tagline: '🔭 NGẮM SAO',
    build(L) {
      L.counter('#191a40', '#ffe14d', 3.6);
      L.glowBox(0, 1.15, -1.6, 1.6, 0.6, 0.04, '#4df5ff'); // star chart console
      // Telescope on a mount (animated slow turn)
      L.cyl(-4.8, 0, -4.4, 1.2, 0.4, '#3a3d6e');
      L.cyl(-4.8, 0.4, -4.4, 0.2, 1.2, STEEL);
      L.collide(-4.8, -4.4, 2.4, 2.4);
      L.animPart('spin', -4.8, 1.7, -4.4, [
        ['b', 0.6, 0.4, 0, 2.6, 0.5, 0.5, WHITE, 0],
        ['b', 1.95, 0.4, 0, 0.2, 0.6, 0.6, '#ffe14d', 0],
        ['b', -0.6, 0.4, 0, 0.5, 0.2, 0.2, INK, 0],
      ], { speed: 0.15 });
      // Planet mobile (animated spin) over the floor
      L.cyl(4.4, ROOM.height - 1.2, -3.6, 0.02, 1.2, '#ffe14d', true);
      L.animPart('spin', 4.4, ROOM.height - 1.8, -3.6, [
        ['c', 0, 0, 0, 0.7, 0.7, 0.7, '#ffd84a', 0],
        ['c', 1.4, -0.3, 0, 0.3, 0.3, 0.3, '#4da6ff', 0],
        ['c', -1.0, -0.2, 0.8, 0.4, 0.4, 0.4, '#ff5d73', 0],
        ['c', 0.2, -0.4, -1.6, 0.5, 0.5, 0.5, '#b892ff', 0],
        ['b', 0.2, -0.4, -1.6, 0.9, 0.04, 0.9, '#ffe14d', 0.3],
      ], { speed: 0.4, glow: true });
      // Star map wall on expanded north wall & control consoles
      L.northWall(5.6, 1.2, 3.8, 2.4, '#121330', 0.08);
      for (let i = 0; i < 14; i++) L.northGlow(4.0 + L.rand() * 3.2, 1.4 + L.rand() * 2.0, 0.08, 0.08, '#fff7c2', 0.14);
      L.desk(5.6, 1.8, '#3a3d6e', -Math.PI / 2);
      L.desk(5.6, 4.2, '#3a3d6e', -Math.PI / 2);
      L.desk(8.4, 3.0, '#3a3d6e', -Math.PI / 2);
      // Sittable reclining stargazing loungers & dome viewing bench (V_64)
      for (let i = 0; i < 3; i++) {
        L.lounger(-5.6, 0.8 + i * 2.0, '#3a3d6e', Math.PI / 2);
      }
      L.bench(-8.4, 2.8, 2.8, '#3a3d6e', Math.PI / 2, { back: true });
      L.rug(0, 2.8, 1.8, 8.2, '#3a3d6e');
      L.shelf(0, -5.8, 2.8, '#3a3d6e', ['#ffe14d', '#4df5ff', '#b892ff'], 2.2, 3);
    },
  },

  cinema: {
    name: 'Rạp phim', palette: 'cinema', job: 'student', tagline: '🎬 SUẤT CHIẾU',
    build(L) {
      // Ticket and popcorn counter
      L.counter('#ff4d6d', '#ffe14d', 4.6);
      L.register(-1.4, -1.4);
      L.box(1.4, 1.15, -1.5, 0.9, 0.9, 0.7, '#ff4d6d');
      L.glowBox(1.4, 1.25, -1.13, 0.75, 0.7, 0.03, '#fff3a1'); // popcorn machine glass
      L.box(1.4, 1.25, -1.5, 0.7, 0.3, 0.55, '#ffe14d', 0, true);
      // Wide IMAX screen (back-west) and 16 sittable auditorium seats with walkable aisles (V_64)
      L.northWall(-5.8, 1.2, 7.0, 3.1, INK, 0.1);
      L.northGlow(-5.8, 1.35, 6.6, 2.8, '#d7e9ff', 0.16);
      for (let r = 0; r < 4; r++) {
        const z = -4.2 + r * 1.9;
        for (let i = 0; i < 4; i++) {
          const x = -8.2 + i * 1.15;
          L.box(x, 0, z, 0.82, 0.45, 0.7, '#c4243f');
          L.box(x, 0.45, z + 0.3, 0.82, 0.6, 0.12, '#c4243f');
          L.box(x, 0.45, z - 0.05, 0.75, 0.08, 0.55, '#ff4d6d', 0, true);
          L.spot('sit', x, z, Math.PI, 0.53);
        }
        L.collide(-6.48, z + 0.05, 4.35, 0.75);
      }
      // Expanded VIP Premiere Lobby (east): posters, velvet sofas, queue rope, snack bar
      for (let i = 0; i < 3; i++) L.poster(0, 4.2 + i * 2.0, 1.6, 1.2, 1.8);
      for (let i = 0; i < 3; i++) L.cyl(3.0, 0, 0.0 + i * 1.6, 0.08, 1.0, '#ffd84a');
      L.box(3.0, 0.85, 1.6, 0.05, 0.05, 3.2, '#ff4d6d', 0, true);
      L.collide(3.0, 1.6, 0.35, 3.6);
      L.table(5.4, 2.4, 1.4, 1.0, '#ff4d6d', 0.85, 'sides', '#ffe14d');
      for (let i = 0; i < 3; i++) L.box(5.0 + i * 0.4, 0.85, 2.4, 0.25, 0.38, 0.25, ['#ff4d6d', '#ffe14d', WHITE][i], 0, true);
      L.sofa(8.4, 1.2, 2.8, '#ff4d6d', -Math.PI / 2);
      L.sofa(8.4, 4.8, 2.8, '#b892ff', -Math.PI / 2);
      L.plant(9.6, 7.0);
      L.rug(0, 2.8, 1.8, 8.2, '#ff4d6d');
    },
  },

  arcade: {
    name: 'Khu trò chơi', palette: 'arcade', job: 'student', tagline: '🕹️ CHƠI THẢ GA',
    build(L) {
      L.counter('#ff4fd8', '#4df5ff', 3.8);
      L.shelf(0, -5.2, 3.4, '#392963', CRAYONS, 2.6, 4); // prize shelves
      L.shelf(0, 5.2, 3.4, '#392963', CRAYONS, 2.6, 4);
      // Cabinet aisles with sittable arcade stools (V_64 — outer walls kept clear for stairs!)
      for (let i = 0; i < 4; i++) {
        const z = -4.2 + i * 1.6;
        L.machine(-8.4, z, CRAYONS[i], CRAYONS[(i + 4) % 8], Math.PI / 2, 2.1);
        L.stool(-7.4, z, CRAYONS[(i + 1) % 8], 0.62, -Math.PI / 2);
        L.machine(8.4, z, CRAYONS[(i + 2) % 8], CRAYONS[(i + 5) % 8], -Math.PI / 2, 2.1);
        L.stool(7.4, z, CRAYONS[(i + 3) % 8], 0.62, Math.PI / 2);
      }
      // Twin sit-down racing arcade cockpits (north-east, combined collider avoids a 23 cm pinch gap)
      for (const [rx, col] of [[4.2, '#ff5d73'], [5.8, '#4df5ff']]) {
        L.machine(rx, -5.2, col, '#ffe14d', 0, 1.8);
        L.colliders.pop();
        L.armchair(rx, -4.1, col, Math.PI);
        L.colliders.pop();
        L.collide(rx, -4.65, 1.0, 2.0);
      }
      // Claw machine with glass and a moving claw (animated bob)
      L.box(-4.2, 0, 3.8, 1.4, 1.0, 1.4, '#ff4fd8');
      L.glowBox(-4.2, 1.0, 3.8, 1.3, 1.2, 1.3, '#dff6ff');
      L.box(-4.2, 2.2, 3.8, 1.4, 0.3, 1.4, '#ff4fd8');
      for (let i = 0; i < 6; i++) L.box(-4.6 + (i % 3) * 0.35, 1.0, 3.5 + Math.floor(i / 3) * 0.5, 0.3, 0.3, 0.3, CRAYONS[i], i, true);
      L.animPart('bob', -4.2, 1.85, 3.8, [['b', 0, 0, 0, 0.1, 0.3, 0.1, STEEL, 0], ['b', 0, -0.2, 0, 0.3, 0.06, 0.3, STEEL, 0]], { speed: 1.5, amp: 0.25 });
      L.collide(-4.2, 3.8, 1.4, 1.4);
      // Air hockey table, dance machine, and gamer lounge bench
      L.box(4.2, 0, 2.6, 1.4, 0.85, 2.4, '#4df5ff');
      L.glowBox(4.2, 0.85, 2.6, 1.2, 0.04, 2.2, '#e8f7ff');
      L.box(4.2, 0.89, 2.6, 0.2, 0.06, 0.2, '#ff5d73', 0, true);
      L.collide(4.2, 2.6, 1.4, 2.4);
      L.box(-4.2, 0, -1.0, 1.6, 0.15, 1.6, INK);
      for (let i = 0; i < 4; i++) L.glowBox(-4.6 + (i % 2) * 0.8, 0.15, -1.4 + Math.floor(i / 2) * 0.8, 0.6, 0.03, 0.6, CRAYONS[i * 2]);
      L.box(-4.2, 0, -2.1, 1.6, 2.4, 0.5, '#b892ff');
      L.glowBox(-4.2, 1.4, -1.84, 1.1, 0.7, 0.03, '#ff4fd8');
      L.collide(-4.2, -2.1, 1.6, 0.5);
      L.bench(5.2, 6.2, 2.8, '#b892ff', Math.PI, { back: true });
      // Neon light strip (animated pulse) along the ceiling
      L.animPart('pulse', 0, ROOM.height - 0.3, 0, [['b', 0, 0, 0, 16, 0.1, 0.1, '#ff4fd8', 0], ['b', 0, 0, 0, 0.1, 0.1, 14, '#4df5ff', 0]], { speed: 2.5, glow: true });
    },
  },

  office: {
    name: 'Văn phòng', palette: 'office', job: 'office', tagline: '💼 LÀM VIỆC',
    build(L) {
      L.counter(WHITE, '#4da6ff', 4.0);
      L.register(1.2, -1.4);
      // Expanded cubicle wing with desks and computers (west: 6 cubicles!)
      for (const z of [-4.8, -1.8]) {
        for (const x of [-8.0, -5.8, -3.6]) {
          L.desk(x, z, WHITE, 0);
          L.box(x, 0, z - 0.55, 1.6, 1.4, 0.06, '#7cc4f0');
        }
      }
      L.box(-4.7, 0, -3.3, 0.06, 1.4, 3.8, '#7cc4f0');
      L.box(-6.9, 0, -3.3, 0.06, 1.4, 3.8, '#7cc4f0');
      // Executive meeting boardroom table (east: 8 chairs!)
      L.table(5.8, -3.2, 4.0, 1.5, WOOD, 0.78, 'none');
      for (let i = 0; i < 4; i++) {
        L.chair(4.3 + i, -4.3, '#4da6ff', 0);
        L.chair(4.3 + i, -2.1, '#4da6ff', Math.PI);
      }
      L.northWall(5.8, 1.2, 3.4, 1.6, WHITE, 0.08);
      for (let i = 0; i < 4; i++) L.northWall(4.6 + i * 0.7, 1.6 + (i % 2) * 0.5, 0.5, 0.06, ['#4da6ff', '#ff5d73', '#7cff6b', INK][i], 0.12).fine = true;
      // Breakroom pantry table, water cooler, printer, lounge sofas
      L.table(5.6, 2.2, 1.6, 1.0, WHITE, 0.76, 'sides', '#7ce8c8');
      L.box(8.6, 0, 1.4, 0.5, 1.1, 0.5, WHITE);
      L.cyl(8.6, 1.1, 1.4, 0.2, 0.5, '#8fd3ff');
      L.collide(8.6, 1.4, 0.5, 0.5);
      L.box(8.6, 0, 3.2, 0.8, 0.9, 0.7, '#c9c9c9');
      L.box(8.6, 0.9, 3.2, 0.7, 0.2, 0.6, '#4a4f57');
      L.collide(8.6, 3.2, 0.8, 0.7);
      L.sofa(5.2, 5.8, 2.8, '#4da6ff', Math.PI);
      L.sofa(-5.6, 5.6, 2.6, '#7cc4f0', Math.PI);
      L.cabinet(-6.2, 2.4, 2.4, 1.2, 0.6, STEEL);
      L.window(-1, -6.0);
      L.plant(-9.6, 7.0, true);
      L.plant(2.6, -7.2, true);
      L.pendants(-3.2, [-5.8, 5.8], '#e8f7ff');
    },
  },

  lounge: {
    name: 'Sảnh lounge', palette: 'rooftop_lounge', job: 'office', tagline: '🍹 CHILL ĐÊM NAY',
    build(L) {
      // Bar with glowing bottles on expanded north wall
      L.counter('#3b3252', '#ff7eb6', 5.2);
      L.box(0, 0, -ROOM.halfD + 0.4, 6.4, 1.0, 0.7, '#3b3252');
      for (let r = 0; r < 3; r++) {
        L.box(0, 1.5 + r * 0.6, -ROOM.halfD + 0.18, 6.4, 0.06, 0.3, '#ffe14d');
        for (let i = 0; i < 10; i++) L.glowBox(-2.7 + i * 0.6, 1.56 + r * 0.6, -ROOM.halfD + 0.2, 0.14, 0.4, 0.14, CRAYONS[(i + r) % 8]);
      }
      L.collide(0, -ROOM.halfD + 0.4, 6.4, 0.7);
      for (let i = 0; i < 5; i++) L.stool(-2.0 + i, -0.4, '#ff7eb6', 0.95, Math.PI);
      // Neon sign (animated pulse)
      L.animPart('pulse', -5.8, 3.6, -ROOM.halfD + 0.15, [['b', 0, 0, 0, 2.6, 0.12, 0.06, '#ff4fd8', 0], ['b', 0, -0.4, 0, 1.8, 0.12, 0.06, '#4df5ff', 0]], { speed: 1.5, glow: true });
      // Expanded VIP sofas, cocktail high-tops, and grand piano WITH sittable bench (V_64)
      L.rug(-5.4, 2.6, 5.2, 4.8, '#ff7eb6');
      L.sofa(-7.4, 2.6, 3.2, '#2c2547', Math.PI / 2);
      L.sofa(-5.2, 4.8, 2.8, '#2c2547', Math.PI);
      L.armchair(-5.2, 0.4, '#ff7eb6', 0);
      L.table(-5.2, 2.6, 1.3, 1.3, '#ffe14d', 0.45, 'none');
      for (let i = 0; i < 3; i++) L.glowBox(-5.5 + i * 0.3, 0.45, 2.6, 0.1, 0.25, 0.1, '#ff944d');
      for (const [hx, z] of [[4.2, 0.8], [4.2, 3.6], [7.8, 2.2]]) {
        L.cyl(hx, 0, z, 0.06, 1.05, STEEL, true);
        L.cyl(hx, 1.05, z, 0.45, 0.06, '#ffe14d');
        L.stool(hx - 0.8, z, '#4df5ff', 0.95, Math.PI / 2);
        L.stool(hx + 0.8, z, '#4df5ff', 0.95, -Math.PI / 2);
        L.collide(hx, z, 0.9, 0.9);
      }
      L.box(6.4, 0, -4.6, 2.0, 1.0, 1.3, INK);
      L.box(6.4, 1.0, -5.15, 2.0, 0.5, 0.2, INK);
      L.box(6.4, 0.95, -4.05, 1.8, 0.08, 0.2, WHITE, 0, true);
      L.collide(6.4, -4.6, 2.0, 1.4);
      L.bench(6.4, -3.35, 1.1, INK, Math.PI);
      L.plant(9.6, 7.0, true);
      L.plant(-9.6, -7.2, true);
      L.pendants(1.8, [-5.2, 4.8], '#ffe14d');
    },
  },

  museum: {
    name: 'Bảo tàng', palette: 'civic', job: 'office', tagline: '🏛️ TRƯNG BÀY',
    build(L) {
      L.counter('#d8ecff', '#ffe14d', 3.6);
      L.register(1.0, -1.4);
      // Expanded 8 glass display cases on plinths across the grand gallery
      for (const [x, z] of [[-5.0, -4.4], [-5.0, 0.0], [-5.0, 4.4], [5.0, -4.4], [5.0, 0.0], [5.0, 4.4], [-8.4, 0.0], [8.4, 0.0]]) {
        L.box(x, 0, z, 1.4, 1.0, 1.4, WHITE);
        L.glowBox(x, 1.0, z, 1.3, 1.0, 1.3, '#dff6ff');
        L.box(x, 1.0, z, 0.5, 0.4, 0.4, L.pick(['#ffd84a', '#c97b4b', '#7ce8c8', '#b892ff']), 0.4);
        L.collide(x, z, 1.4, 1.4);
      }
      // Ship model on a stand (animated bob)
      L.box(-2.8, 0, -5.8, 1.8, 0.8, 0.8, WOOD_D);
      L.collide(-2.8, -5.8, 1.8, 0.8);
      L.animPart('bob', -2.8, 1.2, -5.8, [
        ['b', 0, 0, 0, 1.4, 0.3, 0.45, '#c98a56', 0],
        ['b', 0, 0.55, 0, 0.06, 0.9, 0.06, WOOD_D, 0],
        ['b', 0.1, 0.6, 0, 0.5, 0.55, 0.03, WHITE, 0],
      ], { speed: 0.8, amp: 0.06 });
      // Paintings and info boards
      for (let i = 0; i < 3; i++) {
        L.poster(0, -6.4 + i * 2.2, 1.6, 1.5, 1.2);
      }
      L.poster(0, 5.4, 1.6, 1.8, 1.2);
      L.box(2.8, 0, -5.8, 1.6, 2.2, 0.1, '#d8ecff');
      L.collide(2.8, -5.8, 1.6, 0.3);
      // Velvet rope and sittable gallery benches (V_64)
      for (let i = 0; i < 2; i++) L.cyl(-2.4 + i * 4.8, 0, 2.4, 0.08, 1.0, '#ffd84a');
      L.bench(-3.0, 1.0, 1.8, WOOD, 0);
      L.bench(3.0, 1.0, 1.8, WOOD, 0);
      L.bench(-8.2, 4.4, 2.4, WOOD, Math.PI / 2, { back: true });
      L.bench(8.2, 4.4, 2.4, WOOD, -Math.PI / 2, { back: true });
      L.rug(0, 2.8, 1.8, 8.2, '#ff5d73');
      L.pendants(-1.6, [-5.0, 5.0], '#fff7c2');
    },
  },

  beach: {
    name: 'Quầy biển', palette: 'beach', job: 'vendor', tagline: '🏄 SÓNG ĐẸP',
    build(L) {
      // Tiki bar counter with straw skirt & sittable bamboo stools
      L.counter('#c98a56', '#ffe8a3', 4.6);
      for (let i = 0; i < 14; i++) L.box(-2.2 + i * 0.33, 0, -0.85, 0.3, 0.9, 0.06, '#e8c070', 0, true);
      for (let i = 0; i < 4; i++) L.cyl(-1.5 + i, 1.15, -1.4, 0.18, 0.25, '#7ad66a', true); // coconuts
      L.stool(-1.9, -0.35, '#ffe8a3', 0.75, Math.PI);
      L.stool(1.9, -0.35, '#ffe8a3', 0.75, Math.PI);
      // Surfboard rack (north-west) and hammock (east)
      for (let i = 0; i < 5; i++) L.box(-8.6 + i * 0.85, 0.05, -7.8, 0.7, 2.6, 0.2, CRAYONS[i], 0.12);
      L.collide(-6.9, -7.8, 4.2, 0.5);
      for (const x of [4.2, 7.6]) L.cyl(x, 0, 2.6, 0.12, 2.0, WOOD_D);
      L.animPart('swing', 5.9, 1.9, 2.6, [['b', 0, -0.9, 0, 3.0, 0.1, 1.0, '#ff944d', 0]], { speed: 0.8, amp: 0.08, axis: 'x' });
      L.collide(5.9, 2.6, 3.6, 1.2);
      // Sittable beach deck loungers and umbrellas (west & south-west, V_64)
      for (const [x, z, col] of [[-4.8, 1.0, '#4df5ff'], [-4.8, 3.8, '#4df5ff'], [-8.0, 1.0, '#ff7eb6'], [-8.0, 3.8, '#ffe14d']]) {
        L.lounger(x, z, col, Math.PI / 2, { h: 0.36 });
        L.cyl(x + 1.15, 0, z - 0.55, 0.04, 2.2, WHITE, true);
        L.cyl(x + 1.15, 2.2, z - 0.55, 1.0, 0.25, L.pick(['#ff5d73', '#ffe14d', '#ff944d']));
      }
      L.bench(5.6, 5.6, 2.6, '#ffe8a3', Math.PI, { back: true });
      L.cabinet(5.4, -7.6, 3.2, 1.0, 0.7, '#7ce8c8');
      for (let i = 0; i < 4; i++) L.box(4.4 + i * 0.6, 1.0, -7.6, 0.3, 0.4, 0.3, CRAYONS[i + 3], 0, true);
      L.box(8.4, 0, 5.8, 1.0, 0.6, 0.7, '#4da6ff'); // cooler
      L.collide(8.4, 5.8, 1.0, 0.7);
      L.rug(0, 2.8, 2.4, 8.2, '#ffe8a3');
      L.ceilingFan(0, 2.0, '#e8c070');
      L.plant(-9.6, 7.0, true);
      L.plant(9.6, 7.0, true);
    },
  },

  shop: {
    name: 'Cửa hàng', palette: 'shop', job: 'vendor', tagline: '🛍️ MUA SẮM',
    build(L) {
      L.counter('#7ce8c8', WHITE, 4.0);
      L.register(1.2, -1.4);
      L.box(-1.2, 1.15, -1.4, 0.6, 0.5, 0.4, '#ffe14d', 0, true); // candy jar stand
      // Expanded aisles of supermarket gondolas (4 aisles!)
      L.gondola(-4.4, 0.6, 4.8, WHITE);
      L.gondola(4.4, 0.6, 4.8, WHITE);
      L.gondola(-7.8, 0.6, 4.8, WHITE);
      L.gondola(7.8, 0.6, 4.8, WHITE);
      // Drinks fridges on the expanded back wall
      for (const x of [-7.4, -5.8, -4.2, 4.2, 5.8, 7.4]) {
        L.box(x, 0, -ROOM.halfD + 0.55, 1.4, 2.4, 0.9, WHITE);
        L.glowBox(x, 0.3, -ROOM.halfD + 1.02, 1.2, 1.9, 0.03, '#dff6ff');
        for (let r = 0; r < 4; r++) L.box(x, 0.4 + r * 0.45, -ROOM.halfD + 0.9, 1.1, 0.25, 0.35, CRAYONS[(r * 2 + Math.round(x)) & 7], 0, true);
        L.collide(x, -ROOM.halfD + 0.55, 1.4, 0.9);
      }
      // Sittable shopper rest benches, basket stack and sale sign (V_64)
      L.bench(-5.4, 5.8, 2.6, '#7ce8c8', Math.PI, { back: true });
      L.bench(5.4, 5.8, 2.6, '#ffe14d', Math.PI, { back: true });
      for (let i = 0; i < 4; i++) L.box(2.6, i * 0.18, 5.2, 0.6, 0.3, 0.45, '#ff5d73');
      L.collide(2.6, 5.2, 0.6, 0.45);
      L.cyl(-2.6, 0, 5.2, 0.05, 1.2, STEEL, true);
      L.box(-2.6, 1.2, 5.2, 0.8, 0.6, 0.06, '#ffe14d');
      L.rug(0, 2.8, 1.8, 8.2, '#7ce8c8');
      L.pendants(0.8, [-5.4, 5.4], '#fff3a1');
    },
  },
};

export const INTERIOR_KIND_IDS = Object.keys(INTERIOR_KINDS);

// ---------------------------------------------------------------------------
// Which kind is a building?
// ---------------------------------------------------------------------------

/** Ordered rules: the first pattern that matches the building's sign wins. */
const KIND_RULES = [
  [/NAIL/, 'nail_spa'],
  [/SALON|TÓC/, 'salon'],
  [/BỆNH VIỆN|CẤP CỨU/, 'hospital'],
  [/THUỐC/, 'pharmacy'],
  [/SPA|DƯỠNG SINH|KHỎE/, 'spa'],
  [/Y TẾ|Y KHOA/, 'clinic'],
  [/CẢNH SÁT/, 'police'],
  [/CỨU HỎA/, 'fire'],
  [/BƯU ĐIỆN/, 'post'],
  [/NGÂN HÀNG/, 'bank'],
  [/THƯ VIỆN/, 'library'],
  [/^TRƯỜNG|TIỂU HỌC|THCS|^ĐẠI HỌC/, 'school'],
  [/HẢI QUAN/, 'office'],
  [/SÂN VẬN ĐỘNG/, 'shop'],
  [/NHÀ GA/, 'lounge'],
  [/VIỆN KHOA HỌC/, 'museum'],
  [/KÝ TÚC/, 'dorm'],
  [/KARAOKE/, 'karaoke'],
  [/VÕ ĐƯỜNG/, 'dojo'],
  [/GYM|THỂ HÌNH|THI ĐẤU|NHÀO LỘN MEO$/, 'gym'],
  [/RẠP/, 'cinema'],
  [/ARCADE|GAME|GIẢI TRÍ/, 'arcade'],
  [/ĐÀI THIÊN VĂN|ĐÀI NGẮM|ĐÀI QUAN SÁT/, 'observatory'],
  [/XƯỞNG VẼ|PHÒNG TRANH|KHUNG VẼ/, 'art'],
  [/XƯỞNG ROBOT|XƯỞNG SƠN|XƯỞNG MÁY BAY|KỸ THUẬT|GARA|NHÀ CHỨA PHI CƠ|CONTAINER|KHO HÀNG/, 'workshop'],
  [/STUDIO|NHẠC|NHỊP ĐIỆU/, 'music'],
  [/VIỆN HÀNG HẢI|BẢO TÀNG/, 'museum'],
  [/KEM|KẸO BÔNG/, 'icecream'],
  [/BÁNH/, 'bakery'],
  [/CÀ PHÊ|CAFE/, 'cafe'],
  [/TRÀ/, 'tea'],
  [/PHỞ|MÌ|HẢI SẢN|HÁ CẢO|BISTRO|QUÁN ĂN|TIKI|DỪA/, 'restaurant'],
  [/KHÁCH SẠN|RESORT/, 'hotel'],
  [/SẢNH|LẦU|PHÒNG CHỜ|CUNG ĐIỆN|CAO ỐC|PHÒNG CÚP|CLB/, 'lounge'],
  [/BIỆT THỰ|NHÀ |CĂN HỘ|DINH THỰ/, 'home'],
  [/THÁP/, 'office'],
];

/** Fallback when no rule matches the sign. */
const THEME_KIND = {
  cafe: 'cafe', shop: 'shop', home: 'home', office: 'office', arcade: 'arcade', civic: 'museum',
  beach: 'beach', observatory: 'observatory', bakery: 'bakery', gym: 'gym', cinema: 'cinema',
  studio: 'music', rooftop_lounge: 'lounge', clinic: 'clinic',
};

/** The interior kind for a building (from its sign, then its room theme). */
export function interiorKindFor(b) {
  if (b?.interiorKind && INTERIOR_KINDS[b.interiorKind]) return b.interiorKind;
  const label = String(b?.label || '').toUpperCase();
  for (const [re, kind] of KIND_RULES) if (re.test(label)) return kind;
  return THEME_KIND[b?.roomTheme] || 'shop';
}

// ---------------------------------------------------------------------------
// Layout & Multi-Floor System (V_20, V_21, V_64: 1–4 floors across all buildings)
// ---------------------------------------------------------------------------

/**
 * Furnish a room. Same building id → same layout on every co-op screen.
 * `lite` drops the `fine` pieces (phones).
 * `stairs` may be `'up'`, `'down'`, or an array of `{ dir: 'up'|'down', toFloor }`.
 */
export function interiorLayout(kind, seed = 1, { lite = false, stairs = null, floor = 1, totalFloors = 1 } = {}) {
  const def = INTERIOR_KINDS[kind] || INTERIOR_KINDS.shop;
  const L = new Builder(seed);
  def.build(L);
  const stairsList = placeAllStairs(L, stairs, floor);
  if (floor >= 2) addUpperFloorDetails(L, floor, totalFloors);
  const keep = (p) => !(lite && p.fine);
  return {
    kind: INTERIOR_KINDS[kind] ? kind : 'shop',
    name: def.name,
    palette: def.palette,
    job: def.job,
    tagline: def.tagline,
    solid: L.solid.filter(keep),
    glow: L.glow,
    signs: L.signs,
    anim: L.anim,
    colliders: L.colliders,
    spots: L.spots,
    stairs: stairsList[0] || null,
    stairsList,
  };
}

/** Layout for a building (kind from its sign, seed from its id). */
export function buildingInteriorLayout(b, opts = {}) {
  return interiorLayout(interiorKindFor(b), seedFromId(b?.id), opts);
}

/**
 * Curated floor-2 overrides (V_21), preserved so named landmarks keep their signature second floor.
 */
export const UPPER_FLOORS = {
  'coral-hotel': { kind: 'home', name: 'Phòng suite tầng 2' },
  'meo-hospital': { kind: 'clinic', name: 'Phòng khám tầng 2' },
  'meo-library': { kind: 'museum', name: 'Phòng trưng bày tầng 2' },
  'harbor-cafe': { kind: 'lounge', name: 'Sân thượng chill' },
  'hilltop-mansion': { kind: 'karaoke', name: 'Phòng karaoke gia đình' },
  'meowami-plaza': { kind: 'gym', name: 'Phòng gym tầng 2' },
};

/** Thematic upper-floor stacks (floors 2, 3, 4) for every ground-floor interior kind. */
const FLOOR_STACKS = {
  hotel: [['home', 'Phòng suite tầng 2'], ['spa', 'Spa nghỉ dưỡng tầng 3'], ['lounge', 'Sảnh thượng đỉnh mây tầng 4']],
  hospital: [['clinic', 'Phòng khám chuyên khoa tầng 2'], ['hospital', 'Khu nội trú tầng 3'], ['observatory', 'Đài nghiên cứu tầng 4']],
  clinic: [['pharmacy', 'Kho dược & tư vấn tầng 2'], ['spa', 'Khu phục hồi tầng 3'], ['office', 'Phòng điều hành tầng 4']],
  pharmacy: [['clinic', 'Phòng tư vấn sức khỏe tầng 2'], ['office', 'Văn phòng dược tầng 3'], ['lounge', 'Sảnh nghỉ tầng 4']],
  spa: [['nail_spa', 'Phòng chăm sóc sắc đẹp tầng 2'], ['lounge', 'Sân thượng thảo mộc tầng 3'], ['observatory', 'Vòm ngắm sao tầng 4']],
  nail_spa: [['salon', 'Phòng tạo mẫu tóc tầng 2'], ['spa', 'Phòng thư giãn tầng 3'], ['lounge', 'Sảnh VIP tầng 4']],
  salon: [['nail_spa', 'Phòng làm móng tầng 2'], ['spa', 'Spa dưỡng sinh tầng 3'], ['lounge', 'Sảnh chill tầng 4']],
  school: [['library', 'Thư viện trường tầng 2'], ['art', 'Phòng mỹ thuật tầng 3'], ['observatory', 'Đài thiên văn học đường tầng 4']],
  library: [['museum', 'Phòng trưng bày tầng 2'], ['office', 'Phòng đọc nghiên cứu tầng 3'], ['lounge', 'Gác sách sân thượng tầng 4']],
  police: [['office', 'Phòng chỉ huy tầng 2'], ['gym', 'Phòng rèn luyện thể lực tầng 3'], ['observatory', 'Trạm quan sát tầng 4']],
  fire: [['dorm', 'Phòng trực chiến sĩ tầng 2'], ['gym', 'Phòng thể lực cứu hỏa tầng 3'], ['office', 'Trung tâm điều độ tầng 4']],
  post: [['office', 'Phòng điều vận bưu kiện tầng 2'], ['workshop', 'Xưởng phân loại tầng 3'], ['lounge', 'Phòng nghỉ nhân viên tầng 4']],
  bank: [['office', 'Văn phòng tín dụng tầng 2'], ['bank', 'Phòng giao dịch VIP tầng 3'], ['lounge', 'Sảnh sky lounge tầng 4']],
  dorm: [['dorm', 'Khu phòng ở tầng 2'], ['library', 'Phòng tự học tầng 3'], ['karaoke', 'Phòng sinh hoạt chung tầng 4']],
  home: [['dorm', 'Phòng ngủ gia đình tầng 2'], ['karaoke', 'Phòng giải trí tầng 3'], ['lounge', 'Sân thượng gia đình tầng 4']],
  restaurant: [['restaurant', 'Phòng ăn VIP tầng 2'], ['karaoke', 'Phòng tiệc karaoke tầng 3'], ['lounge', 'Sân thượng ẩm thực tầng 4']],
  tea: [['cafe', 'Gác lửng trà & bánh tầng 2'], ['lounge', 'Sân thượng chill tầng 3'], ['arcade', 'Góc trò chơi tầng 4']],
  icecream: [['bakery', 'Tiệm bánh ngọt tầng 2'], ['arcade', 'Khu vui chơi tầng 3'], ['lounge', 'Sân thượng kem mây tầng 4']],
  bakery: [['cafe', 'Gác cà phê bánh ngọt tầng 2'], ['restaurant', 'Bếp bánh sân thượng tầng 3'], ['lounge', 'Sảnh trà chiều tầng 4']],
  cafe: [['lounge', 'Gác lửng ngắm phố tầng 2'], ['library', 'Không gian cà phê sách tầng 3'], ['observatory', 'Sân thượng ngắm cảnh tầng 4']],
  gym: [['dojo', 'Sàn võ & yoga tầng 2'], ['spa', 'Khu hồi phục tầng 3'], ['lounge', 'Quầy sinh tố sân thượng tầng 4']],
  dojo: [['gym', 'Phòng thể lực tầng 2'], ['spa', 'Phòng thiền tĩnh tâm tầng 3'], ['lounge', 'Gác trà đạo tầng 4']],
  karaoke: [['lounge', 'Phòng VIP neon tầng 2'], ['music', 'Phòng thu âm tầng 3'], ['lounge', 'Sân thượng party tầng 4']],
  music: [['karaoke', 'Phòng tập biểu diễn tầng 2'], ['art', 'Xưởng thiết kế tầng 3'], ['lounge', 'Sảnh nghệ sĩ tầng 4']],
  art: [['museum', 'Phòng triển lãm tranh tầng 2'], ['music', 'Studio sáng tác tầng 3'], ['lounge', 'Sân thượng nghệ sĩ tầng 4']],
  workshop: [['office', 'Phòng thiết kế kỹ thuật tầng 2'], ['arcade', 'Phòng thử nghiệm robot tầng 3'], ['lounge', 'Phòng nghỉ kỹ sư tầng 4']],
  observatory: [['museum', 'Phòng trưng bày vũ trụ tầng 2'], ['observatory', 'Đài kính viễn vọng tầng 3'], ['observatory', 'Vòm ngắm sao đỉnh tháp tầng 4']],
  cinema: [['cinema', 'Phòng chiếu VIP tầng 2'], ['arcade', 'Khu game điện ảnh tầng 3'], ['lounge', 'Sảnh ngôi sao tầng 4']],
  arcade: [['karaoke', 'Phòng karaoke game thủ tầng 2'], ['cinema', 'Phòng chiếu eSports tầng 3'], ['lounge', 'Sảnh cyber sân thượng tầng 4']],
  office: [['office', 'Phòng điều hành tầng 2'], ['library', 'Phòng họp lớn tầng 3'], ['lounge', 'Sảnh sky lounge tầng 4']],
  lounge: [['karaoke', 'Phòng tiệc VIP tầng 2'], ['restaurant', 'Nhà hàng tầng cao tầng 3'], ['observatory', 'Đài ngắm toàn cảnh tầng 4']],
  museum: [['art', 'Phòng nghệ thuật tầng 2'], ['library', 'Kho tư liệu cổ tầng 3'], ['observatory', 'Đài quan sát tầng 4']],
  beach: [['lounge', 'Gác biển ngắm sóng tầng 2'], ['restaurant', 'Nhà hàng hải sản tầng 3'], ['observatory', 'Đài ngắm biển tầng 4']],
  shop: [['bakery', 'Khu ẩm thực tầng 2'], ['arcade', 'Khu giải trí tầng 3'], ['lounge', 'Sân thượng mua sắm tầng 4']],
};

/**
 * V_64: how many playable floors a building has (1 to 4), derived from its exterior height.
 * Single-story kiosks/cabins (h <= 9.5 m) stay 1 floor; shophouses/villas get 2; mid-rises 3; towers 4.
 */
export function buildingFloorCount(b) {
  if (!b) return 1;
  const h = Number(b.h) || 0;
  if (h >= 24) return 4;
  if (h >= 17) return 3;
  if (h >= 10 || UPPER_FLOORS[b.id]) return 2;
  return 1;
}

/**
 * V_64: ordered list of `{ floor, kind, name }` descriptors (1..buildingFloorCount(b)) for any building.
 */
export function buildingFloorsFor(b) {
  const baseKind = interiorKindFor(b);
  const baseDef = INTERIOR_KINDS[baseKind] || INTERIOR_KINDS.shop;
  const total = buildingFloorCount(b);
  const out = [{ floor: 1, kind: baseKind, name: b?.label || baseDef.name }];
  const stack = FLOOR_STACKS[baseKind] || FLOOR_STACKS.shop;
  for (let f = 2; f <= total; f++) {
    if (f === 2 && b?.id && UPPER_FLOORS[b.id]) {
      out.push({ floor: 2, kind: UPPER_FLOORS[b.id].kind, name: UPPER_FLOORS[b.id].name });
    } else {
      const [k, name] = stack[f - 2] || ['lounge', `Sảnh tầng ${f}`];
      out.push({ floor: f, kind: k, name });
    }
  }
  return out;
}

export function upperFloorFor(buildingOrId) {
  if (!buildingOrId) return null;
  if (typeof buildingOrId === 'string') return UPPER_FLOORS[buildingOrId] || null;
  const floors = buildingFloorsFor(buildingOrId);
  return floors.length >= 2 ? floors[1] : null;
}

/** Room id for co-op and cooldowns: the building id on floor 1, `${id}#${floor}` upstairs. */
export function floorRoomId(id, floor = 1) {
  return id ? (floor >= 2 ? `${id}#${floor}` : id) : null;
}

/** Layout of any floor (1..4) of a building, placing up and/or down stairs to adjacent floors. */
export function buildingFloorLayout(b, floor = 1, opts = {}) {
  const floors = buildingFloorsFor(b);
  const total = floors.length;
  const f = Math.max(1, Math.min(total, Math.floor(Number(floor) || 1)));
  const info = floors[f - 1];
  const stairs = [];
  if (f > 1) stairs.push({ dir: 'down', toFloor: f - 1 });
  if (f < total) stairs.push({ dir: 'up', toFloor: f + 1 });
  const seed = (seedFromId(b?.id) + (f - 1) * 7) >>> 0;
  const L = interiorLayout(info.kind, seed, {
    ...opts,
    stairs: stairs.length ? stairs : null,
    floor: f,
    totalFloors: total,
  });
  return {
    ...L,
    floor: f,
    totalFloors: total,
    floorName: f >= 2 ? info.name : (b?.label || L.name),
  };
}

export const STAIRS = { w: 1.3, len: 2.6, steps: 8, rise: 0.28, landing: 1.0 };

/** Floor area a piece covers (rotation ignored: the bigger side both ways). */
function pieceRect(p) {
  const [, x, , z, w, , d] = p;
  const r = Math.max(w, d) / 2;
  return { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r };
}

const rectsOverlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

function normalizeStairSpecs(stairs, floor = 1) {
  if (!stairs) return [];
  const raw = Array.isArray(stairs) ? stairs : [stairs];
  return raw.map((item) => {
    if (typeof item === 'string') {
      return { dir: item, toFloor: item === 'up' ? floor + 1 : Math.max(1, floor - 1) };
    }
    const dir = item.dir === 'down' ? 'down' : 'up';
    const toFloor = Number.isInteger(item.toFloor) ? item.toFloor : (dir === 'up' ? floor + 1 : Math.max(1, floor - 1));
    return { dir, toFloor };
  });
}

export function placeAllStairs(L, stairs, floor = 1) {
  const specs = normalizeStairSpecs(stairs, floor);
  const placed = [];
  let preferSide = 1;
  for (const spec of specs) {
    const at = placeStairs(L, spec.dir, spec.toFloor, preferSide);
    if (at) {
      placed.push(at);
      preferSide = -at.side;
    }
  }
  return placed;
}

/**
 * Find a free stretch of side wall for one staircase (plus a landing in front, where the spot is),
 * clear of every collider, piece, sign and moving part, then add it. Returns where, or null.
 */
function placeStairs(L, dir, toFloor = dir === 'up' ? 2 : 1, preferSide = 1) {
  const S = STAIRS;
  // The floor opening (down) stays below 1 m, so things hung high on the wall do not block it.
  const blocks = (p) => (p[5] > 0.06 || p[2] > 0.1) && (dir === 'up' || p[2] - p[5] / 2 < 1.0);
  const taken = [
    ...L.colliders,
    ...L.solid.filter(blocks).map(pieceRect),
    ...L.glow.filter(blocks).map(pieceRect),
    ...L.signs.map((g) => ({ minX: g.x - g.w / 2 - 0.2, maxX: g.x + g.w / 2 + 0.2, minZ: g.z - g.w / 2 - 0.2, maxZ: g.z + g.w / 2 + 0.2 })),
    ...L.anim.map((a) => ({ minX: a.x - 1, maxX: a.x + 1, minZ: a.z - 1, maxZ: a.z + 1 })),
    ...L.spots.map((sp) => ({ minX: sp.x - 0.5, maxX: sp.x + 0.5, minZ: sp.z - 0.5, maxZ: sp.z + 0.5 })),
  ];
  const sides = preferSide === -1 ? [-1, 1] : [1, -1];
  for (const side of sides) {
    for (let zc = 5.2; zc >= -5.6; zc -= 0.2) {
      const x0 = side > 0 ? ROOM.halfW - S.w - 0.05 : -ROOM.halfW;
      const area = {
        minX: Math.min(x0, x0 + S.w) - 0.6, maxX: Math.max(x0, x0 + S.w),
        minZ: zc - S.len / 2, maxZ: zc + S.len / 2 + S.landing,
      };
      if (area.maxZ > ROOM.walk.maxZ) continue;
      if (taken.some((t) => rectsOverlap(t, area))) continue;
      const cx = x0 + S.w / 2;
      addStairs(L, side, cx, zc, dir, toFloor);
      return { side, x: cx, z: zc, dir, toFloor };
    }
  }
  return null;
}

function addStairs(L, side, cx, zc, dir, toFloor) {
  const S = STAIRS;
  const south = zc + S.len / 2;
  const spotX = cx - side * 0.15;
  const spotZ = south + 0.55;
  const depth = S.len / S.steps;
  if (dir === 'up') {
    // Steps climb north to a doorway in the side wall.
    for (let i = 0; i < S.steps; i++) {
      L.box(cx, 0, south - depth * (i + 0.5), S.w, S.rise * (i + 1), depth, i % 2 ? WOOD : '#d9a06b');
    }
    const top = S.rise * S.steps;
    for (let i = 0; i <= 2; i++) L.box(cx - side * (S.w / 2 - 0.05), 0, south - i * (S.len / 2) - 0.05, 0.08, top * (i / 2) + 0.95, 0.08, WOOD_D, 0, i === 1);
    L.box(cx - side * (S.w / 2 - 0.05), top + 0.9, zc, 0.08, 0.08, S.len, WOOD_D);
    L.sideWall(side, zc - S.len / 2 + 0.55, top, 1.0, 2.0, INK, 0.12);
    L.sideWall(side, zc - S.len / 2 + 0.55, top - 0.05, 1.2, 0.12, WOOD_D, 0.16);
    L.sign(`⬆ TẦNG ${toFloor}`, side * (ROOM.halfW - 0.2), top + 2.3, zc - S.len / 2 + 0.55, 1.45, 0.4, '#ffe14d', INK, -side * Math.PI / 2);
  } else {
    // An opening in the floor with a rail round it and the top steps showing.
    L.box(cx, 0, zc, S.w, 0.03, S.len, INK);
    for (let i = 0; i < 3; i++) L.box(cx, 0.03, south - depth * (i + 0.5), S.w - 0.1, 0.02, depth - 0.06, i % 2 ? WOOD : '#d9a06b');
    L.box(cx - side * (S.w / 2 + 0.05), 0, zc, 0.08, 0.95, S.len, WOOD_D);
    L.box(cx, 0, zc - S.len / 2 - 0.05, S.w + 0.1, 0.95, 0.08, WOOD_D);
    L.sign(`⬇ TẦNG ${toFloor}`, side * (ROOM.halfW - 0.2), 2.4, zc, 1.45, 0.4, '#7ce8c8', INK, -side * Math.PI / 2);
  }
  L.collide(cx, zc, S.w + 0.1, S.len + 0.1);
  L.spot('stairs', spotX, spotZ, Math.PI, 0);
  Object.assign(L.spots[L.spots.length - 1], { dir, toFloor });
}

/**
 * V_64: upper floors get extra panoramic city-view windows on free wall stretches, and top floors
 * of 3+ story towers get a glowing skylight frame overhead.
 */
function addUpperFloorDetails(L, floor, totalFloors) {
  const taken = [
    ...L.colliders,
    ...L.solid.filter((p) => p[2] + p[5] / 2 > 1.2).map(pieceRect),
    ...L.glow.filter((p) => p[2] + p[5] / 2 > 1.2).map(pieceRect),
    ...L.signs.map((g) => ({ minX: g.x - 1, maxX: g.x + 1, minZ: g.z - 1, maxZ: g.z + 1 })),
  ];
  for (const side of [-1, 1]) {
    for (const zc of [-2.4, 5.4]) {
      const xEdge = side * ROOM.halfW;
      const box = {
        minX: Math.min(xEdge, xEdge - side * 0.45),
        maxX: Math.max(xEdge, xEdge - side * 0.45),
        minZ: zc - 1.3,
        maxZ: zc + 1.3,
      };
      if (!taken.some((t) => rectsOverlap(t, box))) {
        L.window(side, zc, 1.4, 2.2, 1.8);
      }
    }
  }
  if (floor === totalFloors && totalFloors >= 3) {
    L.box(0, ROOM.height - 0.1, -3.2, 4.6, 0.08, 2.8, WHITE);
    L.glowBox(0, ROOM.height - 0.13, -3.2, 4.1, 0.04, 2.3, '#bfe9ff');
  }
}

// ---------------------------------------------------------------------------
// Collision: the player (a circle) against furniture boxes
// ---------------------------------------------------------------------------

/**
 * Push a circle at (x, z) out of every box it overlaps, then clamp it to the walk bounds.
 * Returns the new { x, z }.
 */
export function resolveInteriorMove(x, z, colliders = [], r = PLAYER_RADIUS, bounds = ROOM.walk) {
  const inBounds = (ax, az) => ax >= bounds.minX && ax <= bounds.maxX && az >= bounds.minZ && az <= bounds.maxZ;
  let px = Math.max(bounds.minX, Math.min(bounds.maxX, x));
  let pz = Math.max(bounds.minZ, Math.min(bounds.maxZ, z));
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      const nx = Math.max(c.minX, Math.min(c.maxX, px));
      const nz = Math.max(c.minZ, Math.min(c.maxZ, pz));
      const dx = px - nx;
      const dz = pz - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        px = nx + (dx / d) * r;
        pz = nz + (dz / d) * r;
      } else {
        // Centre inside the box: leave by the nearest side.
        const exits = [
          [c.minX - r - px, 0], [c.maxX + r - px, 0], [0, c.minZ - r - pz], [0, c.maxZ + r - pz],
        ];
        // Never leave through a wall: furniture against a wall must be left on the room side.
        const open = exits.filter(([ex, ez]) => inBounds(px + ex, pz + ez));
        const pool = open.length ? open : exits;
        pool.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
        px += pool[0][0];
        pz += pool[0][1];
      }
    }
  }
  px = Math.max(bounds.minX, Math.min(bounds.maxX, px));
  pz = Math.max(bounds.minZ, Math.min(bounds.maxZ, pz));
  return { x: px, z: pz };
}
