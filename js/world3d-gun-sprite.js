// V_24: paints a weapon's `look` recipe into pixel art (pure: no DOM, no three.js).
// Style reverse-engineered from Pixel Gun 3D (docs/COMBAT_PLAN.md "Gun design"): chunky parts,
// saturated colours with 3-tone shading (light top edge, dark bottom edge), a black outline,
// glowing energy parts. Every design here is our own. The same sprite feeds the shop icon and
// the voxel model (each pixel becomes a column of voxels `d` deep).

export const SPRITE_W = 32;
export const SPRITE_H = 16;
export const OUTLINE = '#141218';
const FIXED = { w: '#ffffff', k: '#1d1b22', r: '#e5322d', y: '#ffe14d', o: '#ff944d', s: '#d8dde3', n: '#6b4a2b' };

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}
export function shade(hex, k) {
  const c = hexToRgb(hex);
  return rgbToHex(k >= 0 ? c.map((v) => v + (255 - v) * k) : c.map((v) => v * (1 + k)));
}

class Canvas {
  constructor(pal) {
    this.pal = { b: pal[0], a: pal[1], g: pal[2], m: pal[3], ...FIXED };
    this.cells = Array.from({ length: SPRITE_H }, () => Array(SPRITE_W).fill(null));
  }
  in(x, y) { return x >= 0 && y >= 0 && x < SPRITE_W && y < SPRITE_H; }
  get(x, y) { return this.in(x, y) ? this.cells[y][x] : null; }
  /** depth null keeps the depth already there (surface paint), or 2 on an empty cell. */
  px(x, y, slot, depth = null) {
    x = Math.round(x); y = Math.round(y);
    if (!this.in(x, y)) return;
    const old = this.cells[y][x];
    this.cells[y][x] = { slot, d: depth ?? (old ? old.d : 2) };
  }
  rect(x0, y0, x1, y1, slot, depth = null) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.px(x, y, slot, depth);
  }
  disc(cx, cy, r, slot, depth = null) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) this.px(x, y, slot, depth);
    }
  }
  line(x0, y0, x1, y1, slot, depth = null) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, slot, depth);
  }
  filled(x, y) { return Boolean(this.get(x, y)); }
  /** Topmost / bottommost filled row in a column (for decorations that sit on an edge). */
  top(x) { for (let y = 0; y < SPRITE_H; y++) if (this.cells[y][x]) return y; return -1; }
  bottom(x) { for (let y = SPRITE_H - 1; y >= 0; y--) if (this.cells[y][x]) return y; return -1; }
}

// ---- bodies: each returns the frame other parts attach to ----
// { bx0, bx1, by0, by1 } body box; { mx, my } muzzle tip; { gx } grip x; { sx } scope x0..x1.

function grip(c, x, y, slot = 'm', len = 4) {
  if (!c.hold) c.hold = { x: x + 1, y: y + 1 };
  for (let i = 0; i < len; i++) c.rect(x - Math.floor(i / 2), y + i, x + 2 - Math.floor(i / 2), y + i, slot, 3);
}

function barrel(c, x0, y, len, thick = 2, slot = 'm') {
  if (len <= 0) return { mx: x0 - 1, my: y };
  c.rect(x0, y, x0 + len - 1, y + thick - 1, slot, 2);
  c.rect(x0 + len - 1, y - (thick > 1 ? 1 : 0), Math.min(SPRITE_W - 1, x0 + len), y + thick - (thick > 1 ? 0 : 1), 'a', 2);
  return { mx: Math.min(SPRITE_W - 1, x0 + len), my: y };
}

const BODIES = {
  rifle(c, L) {
    c.rect(7, 5, 20, 9, 'b', 4);
    c.rect(9, 4, 18, 4, 'm', 3);
    c.rect(17, 6, 20, 8, 'a', 4);
    grip(c, 11, 10);
    const b = barrel(c, 21, 6, L.barrel || 8);
    return { bx0: 7, bx1: 20, by0: 5, by1: 9, magX: 14, ...b };
  },
  bullpup(c, L) {
    c.rect(4, 5, 21, 10, 'b', 4);
    c.rect(8, 4, 19, 4, 'm', 3);
    grip(c, 15, 11);
    const b = barrel(c, 22, 6, L.barrel || 7);
    return { bx0: 4, bx1: 21, by0: 5, by1: 10, magX: 6, ...b };
  },
  smg(c, L) {
    c.rect(8, 5, 18, 9, 'b', 4);
    c.rect(9, 4, 16, 4, 'm', 3);
    grip(c, 10, 10);
    const b = barrel(c, 19, 6, L.barrel || 5);
    return { bx0: 8, bx1: 18, by0: 5, by1: 9, magX: 14, ...b };
  },
  pump(c, L) {
    c.rect(7, 5, 17, 9, 'b', 4);
    grip(c, 9, 10, 'n');
    const len = L.barrel || 8;
    c.rect(18, 5, 18 + len, 6, 'm', 2);
    c.rect(18, 8, 18 + len - 2, 9, 'm', 2);
    c.rect(19, 7, 23, 10, 'a', 3);
    c.rect(18 + len, 4, Math.min(31, 19 + len), 7, 'a', 2);
    return { bx0: 7, bx1: 17, by0: 5, by1: 9, magX: -1, mx: 19 + len, my: 5 };
  },
  sniper(c, L) {
    c.rect(7, 6, 20, 9, 'b', 4);
    c.rect(10, 5, 18, 5, 'm', 3);
    grip(c, 11, 10);
    const b = barrel(c, 21, 7, L.barrel || 11, 1);
    c.rect(21, 6, 24, 8, 'a', 3);
    return { bx0: 7, bx1: 20, by0: 6, by1: 9, magX: 15, ...b };
  },
  rail(c, L) {
    c.rect(7, 6, 19, 10, 'b', 4);
    grip(c, 10, 11);
    const len = L.barrel || 12;
    c.rect(20, 5, 19 + len, 5, 'a', 2);
    c.rect(20, 9, 19 + len, 9, 'a', 2);
    c.rect(20, 6, 18 + len, 8, 'g', 2);
    c.rect(20 + len, 5, Math.min(31, 20 + len), 9, 'm', 2);
    return { bx0: 7, bx1: 19, by0: 6, by1: 10, magX: 14, mx: Math.min(31, 20 + len), my: 7 };
  },
  pistol(c, L) {
    c.rect(10, 5, 19, 8, 'b', 4);
    c.rect(10, 4, 19, 4, 'm', 3);
    grip(c, 11, 9, 'a', 5);
    const b = barrel(c, 20, 5, L.barrel || 3);
    return { bx0: 10, bx1: 19, by0: 5, by1: 8, magX: -1, ...b };
  },
  revolver(c, L) {
    c.rect(9, 5, 15, 8, 'b', 4);
    c.disc(13, 7, 2.2, 'a', 4);
    c.rect(13, 7, 13, 7, 'm', 4);
    grip(c, 9, 9, 'n', 5);
    const b = barrel(c, 16, 5, (L.barrel || 5) + 3, 2);
    return { bx0: 9, bx1: 15, by0: 5, by1: 8, magX: -1, ...b };
  },
  blaster(c, L) {
    c.rect(9, 4, 19, 9, 'b', 4);
    c.rect(8, 5, 8, 8, 'b', 4);
    c.rect(20, 5, 20, 8, 'b', 4);
    c.rect(11, 3, 17, 3, 'a', 3);
    grip(c, 11, 10, 'm', 4);
    const len = L.barrel || 3;
    c.rect(21, 5, 20 + len, 8, 'm', 3);
    c.rect(21 + len, 4, Math.min(31, 22 + len), 9, 'a', 3);
    c.rect(Math.min(31, 22 + len), 6, Math.min(31, 22 + len), 7, 'g', 3);
    return { bx0: 8, bx1: 20, by0: 4, by1: 9, magX: 13, mx: Math.min(31, 22 + len), my: 6 };
  },
  'hand-cannon'(c, L) {
    c.rect(9, 5, 17, 9, 'b', 4);
    grip(c, 10, 10, 'n', 5);
    const len = L.barrel || 4;
    c.rect(18, 3, 18 + len + 2, 10, 'a', 4);
    c.rect(19 + len, 5, 20 + len, 8, 'k', 4);
    return { bx0: 9, bx1: 17, by0: 5, by1: 9, magX: -1, mx: 20 + len, my: 6 };
  },
  launcher(c, L) {
    c.rect(3, 3, 26, 10, 'b', 6);
    c.rect(1, 4, 2, 9, 'm', 4);
    c.rect(26, 2, 29, 11, 'a', 6);
    c.rect(29, 4, 29, 9, 'k', 6);
    grip(c, 12, 11, 'm', 4);
    grip(c, 19, 11, 'm', 3);
    c.rect(9, 1, 15, 2, 'm', 3);
    return { bx0: 3, bx1: 26, by0: 3, by1: 10, magX: -1, mx: 30, my: 6 };
  },
  tube(c, L) {
    c.rect(5, 4, 25, 8, 'b', 4);
    c.rect(25, 3, 27, 9, 'a', 4);
    c.rect(3, 5, 4, 7, 'm', 3);
    grip(c, 12, 9, 'm', 4);
    return { bx0: 5, bx1: 25, by0: 4, by1: 8, magX: 17, mx: 28, my: 5 };
  },
  gatling(c, L) {
    c.rect(4, 3, 14, 10, 'b', 6);
    c.rect(2, 5, 3, 8, 'm', 4);
    const len = (L.barrel || 8) + 6;
    for (let y = 4; y <= 9; y++) c.rect(15, y, 15 + len, y, y % 2 ? 'm' : 'k', 4);
    c.rect(15 + Math.floor(len / 2), 3, 16 + Math.floor(len / 2), 10, 'a', 5);
    c.rect(15 + len, 3, Math.min(31, 16 + len), 10, 'a', 5);
    grip(c, 7, 11, 'm', 4);
    return { bx0: 4, bx1: 14, by0: 3, by1: 10, magX: 9, mx: Math.min(31, 16 + len), my: 6 };
  },
  cannon(c, L) {
    c.rect(4, 3, 16, 10, 'b', 6);
    c.rect(3, 4, 3, 9, 'b', 5);
    const len = L.barrel || 5;
    for (let i = 0; i <= len + 2; i++) c.rect(17 + i, 5 - Math.floor(i / 2), 17 + i, 8 + Math.floor(i / 2), i > len ? 'a' : 'm', 4);
    grip(c, 8, 11, 'm', 4);
    return { bx0: 3, bx1: 16, by0: 3, by1: 10, magX: 10, mx: Math.min(31, 20 + len), my: 6 };
  },
  pod(c, L) {
    c.rect(5, 3, 23, 10, 'b', 6);
    for (const y of [4, 7]) for (const x of [24, 24]) c.rect(x, y, x + 2, y + 2, 'a', 6);
    c.rect(26, 4, 26, 5, 'g', 6); c.rect(26, 7, 26, 8, 'g', 6);
    c.rect(3, 4, 4, 9, 'm', 4);
    grip(c, 11, 11, 'm', 4);
    return { bx0: 5, bx1: 23, by0: 3, by1: 10, magX: -1, mx: 27, my: 5 };
  },
  crossbow(c, L) {
    c.rect(3, 7, 20, 8, 'b', 3);
    c.rect(0, 6, 4, 9, 'b', 3);
    grip(c, 9, 9, 'n', 4);
    c.rect(20, 1, 21, 14, 'a', 3);
    c.line(19, 1, 13, 7, 'w', 1);
    c.line(19, 14, 13, 8, 'w', 1);
    c.rect(14, 7, 27, 7, 'm', 2);
    c.rect(27, 6, 28, 8, 'g', 2);
    return { bx0: 3, bx1: 20, by0: 6, by1: 9, magX: -1, mx: 28, my: 7 };
  },
  // ---- melee and staffs: handle on the left, the business end on the right ----
  fist(c) {
    c.rect(10, 4, 20, 11, 'a', 6);
    c.rect(20, 5, 22, 10, 'a', 6);
    for (const y of [5, 7, 9]) c.rect(22, y, 23, y + 1, 'a', 5);
    c.rect(6, 6, 9, 10, 'w', 5);
    c.rect(12, 3, 18, 3, 'w', 5);
    return { bx0: 10, bx1: 22, by0: 4, by1: 11, magX: -1, mx: 23, my: 7 };
  },
  broom(c) {
    c.rect(0, 7, 19, 8, 'n', 2);
    for (let i = 0; i < 11; i++) c.rect(20 + i, 7 - Math.floor(i / 2), 20 + i, 8 + Math.floor(i / 2), 'b', 3);
    c.rect(20, 6, 21, 9, 'a', 3);
    return { bx0: 20, bx1: 30, by0: 2, by1: 13, magX: -1, mx: 31, my: 7 };
  },
  ladle(c) {
    c.rect(0, 7, 21, 8, 'a', 2);
    c.disc(26, 8, 4, 'b', 3);
    c.rect(23, 5, 29, 6, 'm', 3);
    return { bx0: 22, bx1: 30, by0: 4, by1: 12, magX: -1, mx: 30, my: 8 };
  },
  bat(c) {
    c.rect(0, 7, 8, 8, 'a', 2);
    for (let x = 9; x <= 30; x++) { const t = Math.round((x - 9) / 9); c.rect(x, 7 - t, x, 8 + t, 'b', 3); }
    return { bx0: 9, bx1: 30, by0: 5, by1: 10, magX: -1, mx: 31, my: 7 };
  },
  sword(c) {
    c.rect(0, 7, 6, 8, 'n', 3);
    c.rect(7, 3, 8, 12, 'a', 4);
    c.rect(9, 6, 28, 9, 'b', 2);
    c.rect(29, 7, 30, 8, 'b', 2);
    c.rect(10, 7, 26, 7, 'w', 2);
    return { bx0: 9, bx1: 30, by0: 6, by1: 9, magX: -1, mx: 31, my: 7 };
  },
  katana(c) {
    c.rect(0, 7, 7, 8, 'b', 3);
    for (const x of [1, 3, 5]) c.px(x, 7, 'a', 3);
    c.rect(8, 5, 9, 10, 'm', 4);
    c.rect(10, 7, 29, 8, 'g', 2);
    c.rect(30, 7, 31, 7, 'g', 2);
    c.rect(10, 6, 28, 6, 'w', 2);
    return { bx0: 10, bx1: 31, by0: 6, by1: 8, magX: -1, mx: 31, my: 7 };
  },
  hammer(c) {
    c.rect(0, 7, 19, 8, 'm', 2);
    c.rect(20, 2, 28, 13, 'b', 6);
    c.rect(29, 4, 30, 11, 'a', 6);
    c.rect(18, 4, 19, 11, 'a', 5);
    return { bx0: 20, bx1: 30, by0: 2, by1: 13, magX: -1, mx: 31, my: 7 };
  },
  axe(c) {
    c.rect(0, 8, 24, 9, 'n', 2);
    for (let i = 0; i < 8; i++) c.rect(20 + i, 1 + Math.floor(i / 3), 20 + i, 8 - Math.floor(i / 4), 'b', 3);
    c.rect(28, 2, 29, 7, 'w', 3);
    c.rect(22, 9, 24, 11, 'a', 3);
    return { bx0: 20, bx1: 29, by0: 1, by1: 9, magX: -1, mx: 30, my: 4 };
  },
  fan(c) {
    c.rect(0, 7, 12, 8, 'a', 2);
    for (let i = 0; i < 9; i++) {
      const a = (-0.9 + (i / 8) * 1.8);
      c.line(13, 7.5, 13 + Math.cos(a) * 15, 7.5 + Math.sin(a) * 7.5, i % 2 ? 'b' : 'w', 2);
    }
    return { bx0: 14, bx1: 28, by0: 1, by1: 14, magX: -1, mx: 29, my: 7 };
  },
  staff(c) {
    c.rect(0, 7, 24, 8, 'b', 2);
    c.rect(22, 5, 23, 10, 'a', 3);
    c.disc(27.5, 7.5, 3.2, 'g', 4);
    return { bx0: 22, bx1: 31, by0: 4, by1: 11, magX: -1, mx: 31, my: 7, orb: [27.5, 7.5] };
  },
  wand(c) {
    c.rect(0, 7, 20, 8, 'b', 2);
    c.disc(25, 7.5, 4, 'a', 2);
    c.disc(25, 7.5, 2.4, null, 2);
    return { bx0: 20, bx1: 29, by0: 3, by1: 12, magX: -1, mx: 29, my: 7 };
  },
  pen(c) {
    c.rect(4, 6, 24, 9, 'b', 3);
    c.rect(2, 7, 3, 8, 'a', 3);
    c.rect(25, 7, 27, 8, 'm', 3);
    c.px(28, 7, 'g', 3); c.px(28, 8, 'g', 3);
    c.rect(8, 5, 14, 5, 'a', 3);
    return { bx0: 4, bx1: 24, by0: 6, by1: 9, magX: -1, mx: 28, my: 7 };
  },
};

// ---- stocks, magazines, scopes ----

function stock(c, kind, f) {
  if (!kind || kind === 'none') return;
  const x1 = f.bx0 - 1;
  if (kind === 'solid') {
    c.rect(2, f.by0, x1, f.by1, 'b', 3);
    c.rect(0, f.by0 - 1, 1, f.by1 + 1, 'm', 3);
  } else if (kind === 'skeleton') {
    c.rect(1, f.by0, x1, f.by0, 'm', 2);
    c.rect(1, f.by1, x1, f.by1, 'm', 2);
    c.rect(0, f.by0, 1, f.by1, 'm', 2);
  }
}

function magazine(c, kind, f) {
  if (!kind || f.magX < 0) {
    if (kind === 'tank') c.rect(f.bx0 + 2, f.by0 - 3, f.bx0 + 7, f.by0 - 1, 'g', 3);
    return;
  }
  const x = f.magX;
  const y = f.by1 + 1;
  if (kind === 'box') c.rect(x, y, x + 2, y + 3, 'm', 3);
  else if (kind === 'curved') for (let i = 0; i < 5; i++) c.rect(x + Math.floor(i / 2), y + i, x + 2 + Math.floor(i / 2), y + i, 'a', 3);
  else if (kind === 'drum') c.disc(x + 1, y + 2.5, 2.8, 'a', 4);
  else if (kind === 'tank') {
    c.rect(x - 2, f.by0 - 3, x + 4, f.by0 - 1, 'm', 3);
    c.rect(x - 1, f.by0 - 3, x + 3, f.by0 - 2, 'g', 3);
  } else if (kind === 'tube') c.rect(f.bx1 + 1, f.by1 - 1, f.bx1 + 6, f.by1, 'm', 2);
  else if (kind === 'globe') { c.disc(x + 1, f.by0 - 3, 2.6, 'g', 3); c.rect(x, f.by0 - 1, x + 2, f.by0 - 1, 'm', 3); }
  else if (kind === 'pot') { c.rect(x - 1, y, x + 4, y + 3, 'w', 4); c.rect(x - 1, y, x + 4, y, 'a', 4); }
  // 'grip': the magazine sits in the grip (pistols): nothing extra
}

function scope(c, kind, f) {
  if (!kind) return;
  const y = f.by0 - 3;
  if (kind === 'short') { c.rect(f.bx0 + 4, y, f.bx0 + 9, y + 1, 'k', 2); c.px(f.bx0 + 9, y, 'g', 2); c.rect(f.bx0 + 6, y + 2, f.bx0 + 7, y + 2, 'm', 2); }
  else if (kind === 'long') { c.rect(f.bx0 + 3, y - 1, f.bx0 + 13, y + 1, 'k', 3); c.rect(f.bx0 + 13, y - 2, f.bx0 + 14, y + 2, 'm', 3); c.px(f.bx0 + 14, y, 'g', 3); c.rect(f.bx0 + 6, y + 2, f.bx0 + 9, y + 2, 'm', 2); }
  else if (kind === 'owl') { c.disc(f.bx0 + 6, y - 0.5, 2, 'a', 3); c.disc(f.bx0 + 10, y - 0.5, 2, 'a', 3); c.px(f.bx0 + 6, y - 0.5, 'g', 3); c.px(f.bx0 + 10, y - 0.5, 'g', 3); }
}

// ---- decorations ----

const DECOS = {
  ears(c, f) { for (const x of [f.bx0 + 1, f.bx0 + 4]) { c.rect(x, f.by0 - 2, x + 2, f.by0 - 1, 'b', 2); c.px(x + 1, f.by0 - 3, 'b', 2); c.px(x + 1, f.by0 - 1, 'a', 2); } },
  bolt(c, f) { const y = f.by0 + 1; for (let i = 0; i < 6; i++) c.px(f.bx0 + 2 + i, y + (i % 3 === 1 ? 1 : i % 3 === 2 ? 2 : 0), 'g'); },
  flower(c, f) { const x = Math.max(2, f.bx0 - 3); const y = f.by0 + 2; for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) c.px(x + dx, y + dy, 'a'); c.px(x, y, 'g'); },
  bubbles(c, f) { for (const [dx, dy] of [[3, -1], [6, -2], [9, -1]]) c.px(f.bx0 + dx, f.by0 + dy, 'k', 2); c.px(f.mx + 1, f.my - 2, 'g', 1); c.px(f.mx, f.my - 4, 'g', 1); },
  straw(c, f) { c.line(f.magX + 2, f.by0 - 4, f.magX + 4, f.by0 - 7, 'a', 1); },
  spikes(c, f) { for (let x = f.bx0 + 1; x <= f.bx1 - 1; x += 3) c.px(x, c.top(x) - 1, 'a', 2); },
  gems(c, f) { for (const k of [0.3, 0.6]) c.px(Math.round(f.bx0 + (f.bx1 - f.bx0) * k), f.by0 + 1, 'g'); c.px(f.bx0 + 1, f.by1 - 1, 'g'); },
  stripes(c, f) { for (let x = f.bx0 + 1; x <= f.bx1; x += 3) for (let y = f.by0; y <= f.by1; y++) if (c.filled(x, y)) c.px(x, y, 'a'); },
  fangs(c, f) { c.px(f.mx - 1, f.my + 2, 'w', 2); c.px(f.mx - 3, f.my + 2, 'w', 2); c.px(f.mx - 1, f.my + 3, 'w', 2); },
  steam(c, f) { for (let i = 0; i < 3; i++) c.px(f.mx - 4 + i * 2, f.my - 3 - (i % 2), 's', 1); },
  chopsticks(c, f) { c.line(f.bx0 + 2, f.by0 - 3, f.bx1, f.by0 - 1, 'n', 1); c.line(f.bx0 + 2, f.by0 - 2, f.bx1, f.by0 - 1, 'y', 1); },
  lantern(c, f) { const x = f.mx - 4; c.rect(x, f.my + 3, x + 2, f.my + 5, 'r', 2); c.rect(x, f.my + 3, x + 2, f.my + 3, 'y', 2); c.px(x + 1, f.my + 2, 'y', 1); },
  tassel(c, f) { c.line(f.bx0, f.by1 + 1, f.bx0 - 1, f.by1 + 4, 'r', 1); },
  paw(c, f) { const x = Math.max(2, f.bx0 - 4); const y = f.by0 + 2; c.px(x, y + 1, 'a'); c.px(x + 1, y + 1, 'a'); c.px(x - 1, y, 'a'); c.px(x + 2, y, 'a'); c.px(x, y - 1, 'a'); c.px(x + 1, y - 1, 'a'); },
  coins(c, f) { c.disc(f.bx1 - 2, f.by1 + 3, 1.2, 'y', 2); },
  candy(c, f) { for (let x = f.bx0; x <= f.bx1; x++) for (let y = f.by0; y <= f.by1; y++) if ((x + y) % 4 === 0 && c.filled(x, y)) c.px(x, y, 'w'); },
  double(c, f) { c.rect(f.bx1 + 1, f.my + 2, f.mx, f.my + 3, 'm', 2); },
  leaf(c, f) { c.rect(f.bx0 + 2, f.by0 - 2, f.bx0 + 4, f.by0 - 1, 'a', 2); c.px(f.bx0 + 5, f.by0 - 2, 'a', 2); },
  eyes(c, f) { for (const x of [f.bx0 + 2, f.bx0 + 6]) { c.rect(x, f.by0 - 2, x + 2, f.by0 - 1, 'w', 3); c.px(x + 1, f.by0 - 2, 'k', 3); } },
  goo(c, f) { for (const x of [f.bx0 + 2, f.bx0 + 5, f.bx1 - 2]) { const y = c.bottom(x) + 1; c.px(x, y, 'g', 2); c.px(x, y + 1, 'g', 1); } },
  sparks(c, f) { for (const [dx, dy] of [[1, -2], [2, 0], [1, 2], [3, -1]]) c.px(f.mx + dx, f.my + dy, 'y', 1); },
  stars(c, f) { for (const [x, y] of [[f.bx0 + 3, f.by0 + 1], [f.bx1 - 3, f.by1 - 1]]) { c.px(x, y, 'g'); c.px(x - 1, y, 'g'); c.px(x + 1, y, 'g'); c.px(x, y - 1, 'g'); c.px(x, y + 1, 'g'); } },
  palm(c, f) { c.line(f.bx0 + 3, f.by0 - 1, f.bx0 + 1, f.by0 - 3, 'a', 1); c.line(f.bx0 + 3, f.by0 - 1, f.bx0 + 5, f.by0 - 3, 'a', 1); },
  wobble(c, f) { for (let x = f.bx0 + 1; x < f.bx1; x += 2) c.px(x, f.by0, 'w'); },
  wings(c, f) { for (let i = 0; i < 4; i++) c.rect(f.bx0 + i, f.by0 - 1 - i, f.bx0 + 4 + i, f.by0 - 1 - i, i % 2 ? 'a' : 'g', 1); },
  flames(c, f) { for (let x = f.bx0 + 1; x <= f.bx1 - 2; x += 2) { c.px(x, f.by1, 'o'); c.px(x, f.by1 - 1, x % 4 ? 'y' : 'o'); } },
  moon(c, f) { c.disc(f.bx0 + 4, f.by0 + 2, 1.6, 'w'); c.px(f.bx0 + 5, f.by0 + 1, 'b'); },
  nodes(c, f) { for (let x = f.bx0 + 3; x < f.bx1; x += 5) for (let y = 0; y < SPRITE_H; y++) if (c.filled(x, y) && c.get(x, y).slot === 'b') c.px(x, y, 'm'); },
  fish(c, f) { const x = f.bx0 + 4; const y = f.by0 + 1; c.rect(x, y, x + 3, y + 1, 'a'); c.px(x - 1, y - 1, 'a'); c.px(x - 1, y + 2, 'a'); c.px(x + 3, y, 'k'); },
  glowblade() {},
  snow(c, f) { for (const [dx, dy] of [[2, 0], [5, 2], [8, 1]]) c.px(f.bx0 + dx, f.by0 + dy, 'w'); },
  orb(c, f) { if (f.orb) { c.px(f.orb[0] - 1, f.orb[1] - 1, 'w', 4); } },
  drops(c, f) { c.px(f.mx + 1, f.my + 2, 'g', 1); c.px(f.mx + 2, f.my + 4, 'g', 1); },
  coils(c, f) { for (let x = f.bx1 + 2; x < f.mx - 1; x += 3) { const t = c.top(x); const b = c.bottom(x); if (t >= 0) { c.px(x, t - 1, 'g', 3); c.px(x, b + 1, 'g', 3); } } },
  crystal(c, f) { c.px(f.mx, f.my - 1, 'w', 2); c.px(f.mx + 1, f.my, 'w', 2); c.px(f.mx, f.my + 1, 'w', 2); },
  feather(c, f) { c.line(1, f.by1 + 1, 4, f.by1 + 4, 'a', 1); },
  scales(c, f) { for (let x = f.bx0 + 1; x < f.bx1; x += 2) for (let y = f.by0 + (x % 4 ? 1 : 2); y < f.by1; y += 2) c.px(x, y, 'a'); },
  teeth(c, f) { for (let y = f.by0 + 1; y < f.by1; y += 2) { c.px(f.mx - 2, y, 'w', 6); c.px(f.mx - 3, y + 1, 'w', 6); } c.px(f.bx1 - 6, f.by0 + 2, 'k'); c.px(f.bx1 - 6, f.by0 + 3, 'w'); },
  fin(c, f) { for (let i = 0; i < 4; i++) c.rect(f.bx0 + 9 + i, f.by0 - 1 - Math.floor((3 - i) / 1.5), f.bx0 + 9 + i, f.by0 - 1, 'b', 2); },
  blades(c, f) { c.line(f.bx0 - 1, f.by0 - 2, f.bx0 + 3, f.by1 + 2, 'a', 1); c.line(f.bx0 + 3, f.by0 - 2, f.bx0 - 1, f.by1 + 2, 'a', 1); },
  cone(c, f) { for (let x = f.bx0; x <= f.bx0 + 4; x++) for (let y = f.by0; y <= f.by1; y++) if ((x + y) % 2 && c.filled(x, y)) c.px(x, y, 'o'); },
  lava(c, f) { for (let x = f.bx0 + 2; x < f.bx1; x += 3) { c.px(x, f.by0 + 2, 'g'); c.px(x + 1, f.by0 + 3, 'g'); } },
  rainbow(c, f) { const bands = ['r', 'o', 'y', 'g', 'a']; for (let i = 0; i < bands.length; i++) { const y = f.by0 + i; if (y > f.by1) break; for (let x = f.bx0 + 2; x <= f.bx0 + 6; x++) if (c.filled(x, y)) c.px(x, y, bands[i]); } },
  flowerDeco() {},
};

/**
 * Paint a weapon into pixels. Returns { w, h, cells } where each cell is null or
 * { c: '#rrggbb', glow: bool, d: voxel depth, outline: bool }.
 */
export function gunSprite(weapon) {
  const L = weapon.look;
  const c = new Canvas(L.pal);
  const body = BODIES[L.body] || BODIES.rifle;
  const f = body(c, L);
  stock(c, L.stock, f);
  magazine(c, L.mag, f);
  scope(c, L.scope, f);
  for (const d of L.deco || []) (DECOS[d] || (() => {}))(c, f);
  // House style: every gun (and every melee weapon above Common) has a glowing part.
  // Guns without one get a glowing muzzle; melee gets a glowing tip.
  const glows = c.cells.some((row) => row.some((p) => p && p.slot === 'g'));
  if (!glows && (weapon.mag > 0 || weapon.rarity !== 'common') && f.mx >= 0) {
    c.px(f.mx, f.my, 'g', 2);
    if (weapon.mag > 0) c.px(f.mx, f.my + 1, 'g', 2);
  }
  // shading + outline
  const out = Array.from({ length: SPRITE_H }, () => Array(SPRITE_W).fill(null));
  for (let y = 0; y < SPRITE_H; y++) for (let x = 0; x < SPRITE_W; x++) {
    const cell = c.cells[y][x];
    if (!cell || !cell.slot) continue;
    const base = c.pal[cell.slot];
    const glow = cell.slot === 'g';
    let col = base;
    if (!glow) {
      const up = c.cells[y - 1]?.[x];
      const down = c.cells[y + 1]?.[x];
      if (!up || !up.slot) col = shade(base, 0.32);
      else if (!down || !down.slot) col = shade(base, -0.32);
    }
    out[y][x] = { c: col, glow, d: cell.d, outline: false };
  }
  // the outline grows the sprite by one pixel where there is room
  const ol = [];
  for (let y = 0; y < SPRITE_H; y++) for (let x = 0; x < SPRITE_W; x++) {
    if (out[y][x]) continue;
    let d = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = out[y + dy]?.[x + dx]; if (n && !n.outline) d = Math.max(d, n.d); }
    if (d) ol.push([x, y, d]);
  }
  for (const [x, y, d] of ol) out[y][x] = { c: OUTLINE, glow: false, d, outline: true };
  return { w: SPRITE_W, h: SPRITE_H, cells: out, hold: c.hold || { x: 3, y: 7.5 } };
}

/** Pixel counts, for tests: every gun must have a body, a silhouette and (most) a glow. */
export function spriteStats(sprite) {
  let filled = 0; let glow = 0; let outline = 0; const colors = new Set();
  let minX = SPRITE_W; let maxX = -1;
  for (let y = 0; y < sprite.h; y++) for (let x = 0; x < sprite.w; x++) {
    const p = sprite.cells[y][x];
    if (!p) continue;
    filled++;
    if (p.glow) glow++;
    if (p.outline) outline++;
    colors.add(p.c);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
  }
  return { filled, glow, outline, colors: colors.size, span: maxX - minX + 1 };
}

export const DECO_NAMES = Object.keys(DECOS);
export const BODY_NAMES = Object.keys(BODIES);
