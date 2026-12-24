// V_96: what a festival looks like. Each builder gives lists of kit pieces ([shape, x, y, z, sx, sy, sz, colour, turn],
// see world3d-kit.js), so a whole square is a few draws. World coordinates, no lamps: light is only a bright colour.
import { CHOIR } from './world3d-choir-logic.js?v=110';
import { NOEL } from './world3d-festival-logic.js?v=110';

const RED = '#d8323c';
const GOLD = '#ffd84a';
const SNOW = '#fbf9f2';
const PINE = ['#2f8f4e', '#38a55b'];
const BULBS = ['#ffe14d', '#ff5d73', '#4df5ff', '#8cf29a', '#ff9ed8'];

/** Puts pieces around a spot that is turned by `yaw`. */
const around = (list, spot) => {
  const c = Math.cos(spot.yaw || 0);
  const s = Math.sin(spot.yaw || 0);
  return (shape, x, y, z, sx, sy, sz, color, turn = 0) => list.push([shape, spot.x + x * c + z * s, y, spot.z - x * s + z * c, sx, sy, sz, color, (spot.yaw || 0) + turn]);
};
const present = (put, x, y, z, size, color, ribbon, turn = 0) => {
  put('b', x, y + size * 0.4, z, size, size * 0.8, size, color, turn);
  put('b', x, y + size * 0.4, z, size * 0.2, size * 0.82, size * 1.02, ribbon, turn);
  put('b', x, y + size * 0.4, z, size * 1.02, size * 0.82, size * 0.2, ribbon, turn);
  put('b', x, y + size * 0.88, z, size * 0.5, size * 0.14, size * 0.18, ribbon, turn + 0.6);
  put('b', x, y + size * 0.88, z, size * 0.5, size * 0.14, size * 0.18, ribbon, turn - 0.6);
};

/** { solid, lit, glow: [a, b] }: `lit` needs no sun (it stands under the lights), `a` and `b` take turns to be bright. */
export function noelPieces() {
  const solid = [];
  const lit = [];
  const glow = [[], []];
  // The tree: seven skirts of branches, a chain of lights that climbs around them, balls, a star.
  const t = NOEL.tree;
  const tree = around(solid, t);
  const hung = around(lit, t);
  tree('c', 0, 0.9, 0, 1.1, 1.8, 1.1, '#7c5234');
  tree('c', 0, 0.2, 0, 3.4, 0.4, 3.4, RED);
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const u = i / tiers;
    tree('k', 0, 2.7 + i * 1.72, 0, 6.6 * (1 - u * 0.82), 3.1, 6.6 * (1 - u * 0.82), PINE[i % 2], i * 0.3);
  }
  const radiusAt = (y) => 3.1 * (1 - (y - 1.6) / (t.h - 0.9));
  for (let k = 0; k < 76; k++) {
    const y = 1.9 + (k / 76) * 11.3;
    const a = k * 0.62;
    const r = radiusAt(y) + 0.06;
    glow[k % 2].push(['b', t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r, 0.24, 0.24, 0.24, BULBS[k % BULBS.length], a]);
  }
  for (let k = 0; k < 20; k++) {
    const y = 2.2 + (k / 20) * 9.4;
    const a = 1.1 + k * 2.4;
    const r = radiusAt(y) + 0.02;
    hung('c', Math.cos(a) * r, y, Math.sin(a) * r, 0.46, 0.46, 0.46, k % 2 ? RED : GOLD);
  }
  for (const turn of [0, Math.PI / 2]) glow[0].push(['s', t.x, t.h, t.z, 2.1, 2.1, 0.34, '#fff08a', turn]);
  [[-2.5, 0.9, 0.95, '#4da6ff', SNOW], [-1.7, 2.3, 0.7, GOLD, RED], [-2.9, -0.7, 0.75, RED, GOLD], [0.5, 2.7, 1.05, '#8cd98f', RED], [1.9, 2.2, 0.7, '#ff9ed8', SNOW]]
    .forEach(([x, z, size, color, ribbon], i) => present(hung, x, 0, z, size, color, ribbon, i * 0.5));

  // The cave ("hang đá"): crumpled grey paper around a lit room, as in every parish. It looks at the middle of the square.
  const cave = around(solid, { ...NOEL.cave, yaw: Math.PI / 2 });
  const room = around(lit, { ...NOEL.cave, yaw: Math.PI / 2 });
  const lamp = (x, y, z, size, color, i) => around(glow[i % 2], { ...NOEL.cave, yaw: Math.PI / 2 })('b', x, y, z, size, size, size, color);
  const rock = ['#8a8f98', '#9aa0a8', '#777c86', '#a7a49c'];
  for (let k = 0; k <= 12; k++) {
    const a = (k / 12) * Math.PI;
    const wide = 0.95 + ((k * 7) % 5) * 0.09;
    cave('b', Math.cos(a) * 2.15, 0.35 + Math.sin(a) * 2.35, -0.1, wide, wide, 2.5, rock[k % 4], ((k * 5) % 7) * 0.06 - 0.18);
  }
  room('b', 0, 1.3, -1.15, 4.0, 2.6, 0.3, '#6b5f86');
  room('b', 0, 0.09, 0.3, 4.1, 0.18, 2.9, '#e2c26b'); // straw
  room('b', 0, 0.42, 0.35, 0.8, 0.28, 0.5, '#8f5d38'); // the manger
  room('b', 0, 0.62, 0.35, 0.5, 0.2, 0.3, SNOW);
  room('c', 0, 0.76, 0.35, 0.2, 0.2, 0.2, '#f1c9a5');
  for (const [x, robe, veil, h] of [[-0.85, '#5b8fe0', '#dfeaff', 0.95], [0.85, '#a9713f', '#7c5234', 1.1]]) {
    room('k', x, 0.18 + h / 2, 0.1, 0.75, h, 0.62, robe);
    room('c', x, 0.2 + h, 0.12, 0.34, 0.36, 0.34, veil);
    room('c', x, 0.2 + h, 0.2, 0.26, 0.28, 0.26, '#f1c9a5');
  }
  for (const [x, z] of [[-1.35, 1.0], [1.4, 1.05]]) { // two lambs
    room('b', x, 0.42, z, 0.55, 0.32, 0.32, SNOW, 0.4);
    room('b', x + (x < 0 ? 0.3 : -0.3), 0.58, z, 0.22, 0.22, 0.2, '#4a4038', 0.4);
  }
  for (let k = 0; k <= 10; k++) lamp(Math.cos((k / 10) * Math.PI) * 1.75, 0.45 + Math.sin((k / 10) * Math.PI) * 1.75, 1.18, 0.15, BULBS[k % 5], k);
  around(glow[1], { ...NOEL.cave, yaw: Math.PI / 2 })('s', 0, 3.75, 0.9, 1.2, 1.2, 0.2, '#fff08a');

  // Stalls: hot chocolate, stars to hang at home, scarves, sticky rice cake.
  const goods = [['#7c4a2d', '#fff3e0'], ['#ffe14d', '#ff5d73'], ['#4da6ff', '#d8323c'], ['#59a65c', '#f4ecd2']];
  NOEL.stalls.forEach((s, i) => {
    const put = around(solid, s);
    put('b', 0, 0.5, 0.35, 2.7, 0.95, 0.85, '#8f5d38');
    put('b', 0, 1.0, 0.35, 2.8, 0.08, 1.0, SNOW);
    for (const x of [-1.3, 1.3]) for (const z of [-0.8, 0.8]) put('b', x, 1.45, z, 0.1, 2.9, 0.1, '#6b4a30');
    for (let k = 0; k < 6; k++) put('b', -1.25 + k * 0.5, 2.95, 0, 0.5, 0.12, 2.2, k % 2 ? SNOW : i % 2 ? '#2f8f4e' : RED);
    put('b', 0, 3.05, 0, 3.0, 0.12, 0.7, SNOW);
    for (let k = 0; k < 6; k++) put(i === 1 ? 's' : 'c', -1.0 + k * 0.4, i === 1 ? 1.3 : 1.18, 0.35, 0.3, 0.3, i === 1 ? 0.12 : 0.3, goods[i][k % 2]);
    for (let k = 0; k < 7; k++) around(glow[k % 2], s)('b', -1.3 + k * 0.434, 2.75, 1.12, 0.14, 0.16, 0.14, BULBS[(k + i) % 5]);
  });

  // Star lanterns ("đèn ông sao") on lines across the square. Nothing hangs in the tree.
  [409.5, 414.5, 419.5, 424.5, 429].forEach((z, row) => {
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      const x = 125 + u * 30;
      if (Math.hypot(x - t.x, z - t.z) < 3.4) continue;
      const y = 8.4 - Math.sin(u * Math.PI) * 1.5;
      if (k % 3 === 1) glow[(k + row) % 2].push(['s', x, y - 0.55, z, 1.25, 1.25, 0.16, BULBS[(k + row) % 5], k * 0.9 + row * 0.7]);
      else glow[(k + row) % 2].push(['b', x, y, z, 0.2, 0.24, 0.2, '#ffe9a8']);
    }
  });
  // The gate and the towers behind it get a chain of lights too.
  for (let k = 0; k <= 16; k++) glow[k % 2].push(['b', 134.2 + (k / 16) * 11.6, 5.75 + Math.sin((k / 16) * Math.PI) * 0.5, 431.9, 0.22, 0.22, 0.22, BULBS[k % 5]]);
  for (const x of [133.2, 146.8]) for (let k = 0; k < 9; k++) glow[k % 2].push(['b', x, 8 + k * 1.9, 408, 0.3, 0.3, 0.2, k % 2 ? '#ffe9a8' : '#ff9e6b']);
  for (const x of [126.2, 153.8]) { // the foam machines that make the snow
    solid.push(['b', x, 0.45, 430, 0.9, 0.9, 0.9, '#a9b4bd'], ['c', x, 1.1, 430, 0.5, 0.5, 0.5, '#4da6ff'], ['k', x, 1.55, 430, 0.7, 0.5, 0.7, SNOW]);
  }

  // Santa and his sack.
  const san = around(lit, NOEL.santa);
  for (const x of [-0.2, 0.2]) { san('b', x, 0.2, 0.04, 0.3, 0.4, 0.42, '#26221f'); san('b', x, 0.55, 0, 0.3, 0.4, 0.32, RED); }
  san('c', 0, 1.12, 0, 1.0, 0.95, 0.86, RED);
  san('c', 0, 0.72, 0, 1.06, 0.16, 0.92, SNOW);
  san('c', 0, 0.98, 0, 1.03, 0.14, 0.9, '#26221f');
  san('b', 0, 0.98, 0.45, 0.24, 0.2, 0.06, GOLD);
  for (const x of [-0.6, 0.6]) { san('b', x, 1.18, 0.12, 0.26, 0.66, 0.3, RED); san('b', x, 0.84, 0.16, 0.3, 0.14, 0.34, SNOW); san('b', x, 0.7, 0.18, 0.22, 0.2, 0.24, '#26221f'); }
  san('b', 0, 1.95, 0, 0.76, 0.74, 0.7, '#f1c9a5');
  san('b', 0, 1.72, 0.3, 0.8, 0.46, 0.22, SNOW); // beard
  san('b', 0, 1.9, 0.42, 0.44, 0.1, 0.06, SNOW);
  san('b', 0, 2.0, 0.4, 0.14, 0.14, 0.1, '#ff9a8a');
  for (const x of [-0.19, 0.19]) san('b', x, 2.12, 0.36, 0.09, 0.13, 0.03, '#26221f');
  san('c', 0, 2.36, 0, 0.9, 0.18, 0.86, SNOW);
  san('k', 0, 2.8, 0, 0.8, 0.8, 0.76, RED);
  san('c', 0, 3.2, 0, 0.22, 0.22, 0.22, SNOW);
  san('c', 1.15, 0.5, -0.25, 1.0, 1.0, 0.95, '#a9713f');
  san('c', 1.15, 1.06, -0.25, 0.66, 0.2, 0.62, '#8f5d38');
  present(san, 1.0, 1.05, -0.15, 0.42, '#4da6ff', GOLD, 0.4);
  return { solid, lit, glow };
}

const FUR = ['#f2a65a', '#8d8f98', '#f4ecd8', '#4a4550', '#c98b5a', '#e9d3ae', '#a7a9b2', '#f7f2e6', '#d8894a'];
/** V_99: one group of the choir: two cats in front, one on a box behind them. Robes in the colour of their lane of notes. */
export function choirPieces(group) {
  const robe = ['#5db7ff', '#ffd23f', '#ff7a8a'][group];
  const list = [];
  const step = group === 1 ? 0.55 : 0; // the middle ones stand higher, or the conductor's head would hide them
  if (step) list.push(['b', 0, step / 2, -0.1, 2.3, step, 1.9, '#7c5234']);
  list.push(['b', 0, step + 0.24, -0.8, 1.5, 0.48, 0.9, '#8f5d38']);
  [[-0.62, step, 0.3], [0.62, step, 0.3], [0, step + 0.48, -0.75]].forEach(([x, y, z], i) => {
    const fur = FUR[group * 3 + i];
    const put = (shape, dx, dy, dz, ...rest) => list.push([shape, x + dx, y + dy, z + dz, ...rest]);
    put('k', 0, 0.62, 0, 1.0, 1.24, 0.9, robe);
    put('c', 0, 1.02, 0, 0.6, 0.12, 0.56, SNOW);           // the white collar
    put('b', 0, 1.36, 0, 0.62, 0.54, 0.54, fur);
    for (const s of [-1, 1]) {
      put('k', s * 0.2, 1.72, 0, 0.2, 0.24, 0.16, fur);
      put('b', s * 0.15, 1.45, 0.28, 0.08, 0.11, 0.03, '#26221f');
      put('b', s * 0.2, 0.86, 0.42, 0.12, 0.12, 0.2, fur); // paws
    }
    put('c', 0, 1.24, 0.27, 0.17, 0.15, 0.06, '#8a2f3c');  // wide open: meo!
    put('b', 0, 0.9, 0.54, 0.46, 0.05, 0.3, RED);          // the song book
    put('b', 0, 0.93, 0.54, 0.4, 0.03, 0.26, SNOW);
  });
  return list;
}

/** A present on a roof, 1.7 m wide, its middle at its feet. */
export function giftPieces() {
  const list = [];
  present(around(list, { x: 0, z: 0 }), 0, 0.1, 0, 1.7, RED, GOLD);
  return list;
}

/** A Santa hat for a street person's head. */
export function hatPieces() {
  return [['c', 0, 2.28, 0, 0.98, 0.2, 0.94, SNOW], ['k', 0, 2.72, 0, 0.86, 0.72, 0.82, RED], ['c', 0, 3.08, 0, 0.22, 0.22, 0.22, SNOW]];
}

/** Where warm light lies on the ground: [x, z, metres]. */
export const NOEL_POOLS = [[NOEL.tree.x, NOEL.tree.z, 9], [NOEL.cave.x + 1.4, NOEL.cave.z, 6], [NOEL.santa.x, NOEL.santa.z, 4], [CHOIR.x, CHOIR.z + 1.6, 7], ...NOEL.stalls.map((s) => [s.x + Math.sin(s.yaw) * 1.2, s.z, 4])];

export const FESTIVAL_BUILDERS = new Map([['noel', { pieces: noelPieces, pools: NOEL_POOLS }]]);
