// V_112: what Tết looks like: the flower street, the animal of the year, the lion in three parts, a red envelope,
// leaves to sweep, peach trees by the lake. Lists of kit pieces ([shape, x, y, z, sx, sy, sz, colour, turn], see
// world3d-kit.js) in world coordinates. No lamps: light is only a bright colour.
import { around } from './world3d-kit.js?v=124';
import { LION, PEACH, TET, postAt } from './world3d-tet-logic.js?v=124';

const RED = '#d8323c';
const DEEP = '#a81f2b';
const GOLD = '#ffd84a';
const CREAM = '#fff6df';
const INK = '#26221f';
const SKIN = '#f1c9a5';
const LEAF = '#4fa34a';
const POT = ['#c8643c', '#4f7fc9', '#d8a03c'];

/** The same scatter on every visit. */
const dice = (seed) => { let s = seed * 7919 + 13; return () => { s = (s * 16807) % 2147483647; return (s % 1000) / 1000; }; };

/** A blossom tree in a pot: a trunk, a few limbs, and flowers all over. `tones`: petals, with a bud colour last. */
function blossomTree(list, at, seed, tones, size = 1) {
  const put = around(list, { x: at.x, z: at.z, yaw: seed });
  const r = dice(seed + 1);
  put('c', 0, 0.36, 0, 1.3 * size, 0.72, 1.3 * size, POT[seed % 3]);
  put('c', 0, 0.74, 0, 1.44 * size, 0.12, 1.44 * size, DEEP);
  put('b', 0, 1.35 * size, 0, 0.24, 1.5 * size, 0.24, '#6b4a30');
  const limbs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r();
    const far = (0.55 + r() * 0.5) * size;
    const y = (1.8 + r() * 1.3) * size;
    limbs.push([Math.cos(a) * far, y, Math.sin(a) * far]);
    put('b', Math.cos(a) * far * 0.5, y - 0.25 * size, Math.sin(a) * far * 0.5, 0.1, 0.9 * size, 0.1, '#6b4a30', a);
  }
  limbs.push([0, 3.2 * size, 0], [0, 2.4 * size, 0]);
  limbs.forEach(([x, y, z], i) => {
    put('b', x, y, z, 0.62 * size, 0.46 * size, 0.62 * size, tones[i % 2], i); // the cloud of a branch
    for (let k = 0; k < 9; k++) {
      const a = r() * Math.PI * 2;
      const out = (0.24 + r() * 0.36) * size;
      const s = (0.18 + r() * 0.16) * size;
      put('b', x + Math.cos(a) * out, y + (r() - 0.45) * 0.9 * size, z + Math.sin(a) * out, s, s, s, tones[k % tones.length], a);
    }
  });
}

/** A kumquat tree: a green cone full of small oranges, and a red card for luck. */
function kumquat(list, x, z, seed) {
  const put = around(list, { x, z, yaw: seed });
  const r = dice(seed + 40);
  put('c', 0, 0.28, 0, 0.86, 0.56, 0.86, POT[(seed + 1) % 3]);
  put('c', 0, 0.58, 0, 0.94, 0.08, 0.94, CREAM);
  put('b', 0, 0.75, 0, 0.14, 0.4, 0.14, '#6b4a30');
  for (const [y, w, h, tone] of [[0.98, 1.0, 0.3, '#3f8f3f'], [1.3, 1.36, 0.42, LEAF], [1.68, 1.16, 0.42, '#58b14f'], [2.0, 0.7, 0.28, LEAF]]) put('c', 0, y, 0, w, h, w, tone, y); // a round crown, or it reads as a Noel tree
  for (let k = 0; k < 22; k++) {
    const y = 0.95 + (k / 22) * 1.05;
    const a = k * 2.4;
    const out = (y < 1.1 ? 0.5 : y < 1.5 ? 0.69 : y < 1.88 ? 0.59 : 0.37) + r() * 0.02;
    put('b', Math.cos(a) * out, y, Math.sin(a) * out, 0.17, 0.17, 0.17, k % 4 ? '#ff9f2e' : '#ffc23d', a);
  }
  put('b', 0.36, 1.0, 0.42, 0.18, 0.28, 0.03, RED, 0.6);
}

/** A bed of flowers from one end to the other: a low red border, green, and rows of heads. */
function bed(list, x, z, w, d, tones) {
  list.push(['b', x, 0.22, z, w, 0.36, d, '#b5462f'], ['b', x, 0.42, z, w - 0.2, 0.12, d - 0.2, LEAF]);
  const [nx, nz] = [Math.max(1, Math.round((w - 0.3) / 0.46)), Math.max(1, Math.round((d - 0.3) / 0.46))];
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) {
      const h = 0.18 + ((i * 7 + k * 3) % 4) * 0.05;
      const px = x - w / 2 + 0.36 + (i * (w - 0.72)) / Math.max(1, nx - 1);
      const pz = z - d / 2 + 0.36 + (k * (d - 0.72)) / Math.max(1, nz - 1);
      const tone = tones[Math.floor((nx > nz ? i / nx : k / nz) * tones.length)];
      list.push(['b', px, 0.46 + h / 2, pz, 0.3, h, 0.3, tone, (i + k) * 0.5], ['b', px, 0.5 + h, pz, 0.12, 0.08, 0.12, '#ffb52e']);
    }
  }
}

/** Someone in áo dài, face to +z of the spot. `sit`: on a low stool. */
export function person(put, { robe, trousers = CREAM, hat, sit = 0 }) {
  if (!sit) for (const x of [-0.16, 0.16]) put('b', x, 0.36, 0, 0.26, 0.72, 0.28, trousers);
  else put('b', 0, 0.3, 0.1, 0.7, 0.3, 0.8, trousers);
  const y = sit ? 0.42 : 0.72;
  put('b', 0, y + 0.4, 0, 0.66, 0.84, 0.42, robe);
  put('b', 0, y - 0.16, 0.2, 0.44, 0.5, 0.06, robe); // the front flap
  put('b', 0, y + 0.8, 0, 0.36, 0.08, 0.36, CREAM);
  for (const x of [-0.43, 0.43]) { put('b', x, y + 0.42, 0.14, 0.2, 0.6, 0.24, robe); put('b', x, y + 0.1, 0.26, 0.17, 0.17, 0.17, SKIN); }
  put('b', 0, y + 1.16, 0, 0.62, 0.6, 0.56, SKIN);
  for (const x of [-0.15, 0.15]) put('b', x, y + 1.2, 0.29, 0.07, 0.11, 0.03, INK);
  put('b', 0, y + 1.02, 0.29, 0.2, 0.04, 0.03, '#a8442f');
  if (hat === 'non') put('k', 0, y + 1.62, 0, 1.15, 0.46, 1.15, '#f0d9a0');
  else {
    put('c', 0, y + 1.5, 0, 0.74, 0.18, 0.7, hat);
    put('c', 0, y + 1.6, 0, 0.62, 0.12, 0.58, hat);
  }
}

// The animal of the year sits on a bed of flowers, face to -z (the gate). One body, and a head of its own.
const COAT = { goat: [CREAM, '#f3dfc0'], monkey: ['#b9713f', '#f1c9a5'], rooster: ['#ff8a3d', '#ffd84a'], dog: ['#e9b067', CREAM] };
function mascot(list, animal) {
  const [fur, light] = COAT[animal];
  const put = around(list, { ...TET.mascot, yaw: Math.PI });
  put('c', 0, 0.3, 0, 3.6, 0.6, 3.6, RED);
  put('c', 0, 0.62, 0, 3.3, 0.1, 3.3, GOLD);
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; put('b', Math.cos(a) * 1.5, 0.78, Math.sin(a) * 1.5, 0.32, 0.26, 0.32, k % 2 ? '#ffd23f' : '#ff7eb6', a); }
  put('c', 0, 1.6, 0, 1.75, 1.9, 1.6, fur);
  put('c', 0, 1.45, 0.24, 1.3, 1.4, 1.24, light);
  put('c', 0, 2.42, 0, 1.5, 0.26, 1.4, RED);          // the scarf
  put('b', 0.34, 2.12, 0.72, 0.3, 0.7, 0.1, RED, 0.2);
  for (const x of [-0.95, 0.95]) put('b', x, 1.95, 0.4, 0.42, 0.95, 0.46, fur);
  for (const x of [-0.48, 0.48]) put('b', x, 0.85, 0.75, 0.52, 0.42, 0.7, fur);
  put('b', 0, 1.62, 1.0, 0.95, 0.34, 0.42, GOLD);     // a gold ingot
  put('b', 0, 1.8, 1.0, 0.5, 0.24, 0.36, '#ffe98a');
  put('b', 0, 3.3, 0, 1.6, 1.4, 1.35, fur);
  for (const x of [-0.4, 0.4]) { put('b', x, 3.48, 0.69, 0.22, 0.32, 0.05, INK); put('b', x + 0.05, 3.56, 0.72, 0.08, 0.1, 0.03, '#ffffff'); put('b', x * 1.5, 3.1, 0.69, 0.24, 0.14, 0.04, '#ff9aa8'); }
  if (animal === 'goat') {
    put('b', 0, 3.02, 0.78, 0.85, 0.56, 0.4, light);
    put('b', 0, 3.14, 1.0, 0.26, 0.14, 0.04, '#7c5234');
    put('b', 0, 2.62, 0.88, 0.3, 0.46, 0.22, CREAM);    // the beard
    for (const s of [-1, 1]) {
      put('b', s * 1.02, 3.4, 0, 0.62, 0.28, 0.24, light);
      for (let k = 0; k < 5; k++) put('c', s * (0.42 + k * 0.17), 4.1 + Math.sin(k * 0.8) * 0.36, -0.1 - k * 0.1, 0.4 - k * 0.045, 0.34, 0.4 - k * 0.045, k % 2 ? '#d8a03c' : '#f0c766');
    }
    put('c', 0, 4.06, 0.3, 0.7, 0.3, 0.6, CREAM);
  } else if (animal === 'monkey') {
    put('b', 0, 3.2, 0.72, 1.1, 0.95, 0.12, light);
    for (const x of [-0.3, 0.3]) put('b', x, 3.42, 0.8, 0.18, 0.26, 0.04, INK);
    put('b', 0, 3.0, 0.84, 0.5, 0.3, 0.2, light);
    for (const x of [-0.95, 0.95]) { put('b', x, 3.4, 0, 0.36, 0.6, 0.4, fur); put('b', x, 3.4, 0.16, 0.24, 0.4, 0.14, light); }
    put('b', 0, 4.1, 0, 0.6, 0.3, 0.6, fur);
  } else if (animal === 'rooster') {
    put('k', 0, 3.16, 1.02, 0.42, 0.7, 0.42, '#ffb52e');
    for (let k = 0; k < 4; k++) put('b', 0, 4.15 + (k === 1 || k === 2 ? 0.16 : 0), 0.45 - k * 0.3, 0.2, 0.5, 0.3, RED);
    put('b', 0, 2.75, 0.82, 0.3, 0.46, 0.14, RED);
    for (let k = -2; k <= 2; k++) put('b', k * 0.3, 2.3 + (2 - Math.abs(k)) * 0.35, -1.1, 0.26, 1.5, 0.24, ['#2f8f4e', '#4f7fc9', RED, '#4f7fc9', '#2f8f4e'][k + 2]);
  } else {
    put('b', 0, 3.02, 0.82, 0.8, 0.5, 0.44, light);
    put('b', 0, 3.2, 1.06, 0.3, 0.2, 0.06, INK);
    put('b', 0, 2.78, 1.05, 0.24, 0.22, 0.05, '#ff6b8a');
    for (const x of [-0.86, 0.86]) put('b', x, 3.6, 0, 0.3, 0.95, 0.5, '#a8703f');
  }
}

/** A green cake tied with strings. */
const cake = (put, x, y, z, turn = 0) => {
  put('b', x, y, z, 0.46, 0.18, 0.46, '#3f8f3f', turn);
  put('b', x, y, z, 0.05, 0.2, 0.48, '#e9dca8', turn);
  put('b', x, y, z, 0.48, 0.2, 0.05, '#e9dca8', turn);
};

/** { solid, lit, glow: [a, b] } for one Tết (a row of TET_DAYS). */
export function tetPieces(row) {
  const solid = [];
  const lit = [];
  const glow = [[], []];
  mascot(lit, row.animal);
  TET.mai.forEach((t, i) => blossomTree(solid, t, i, ['#ffd23f', '#ffe14d', '#ffc21a', '#fff08a'], i > 2 ? 0.95 : 1.15));
  TET.tubs.forEach(([x, z], i) => kumquat(solid, x, z, i));
  bed(solid, 125.7, 479.4, 1.1, 3.4, ['#ff7eb6', '#ffffff', '#b18cff']);
  bed(solid, 154.3, 485.6, 1.1, 3.4, ['#ffd23f', '#ff9f2e', RED]);
  bed(solid, 137.2, 470.9, 1.9, 1.1, ['#ffd23f', '#ff9f2e']);
  bed(solid, 142.8, 470.9, 1.9, 1.1, ['#ff9f2e', '#ffd23f']);
  bed(solid, 136.6, 490.6, 4.6, 0.9, ['#ff7eb6', '#ffd23f', '#ff7eb6']);
  bed(solid, 143.4, 490.6, 4.6, 0.9, ['#ff7eb6', '#ffd23f', '#ff7eb6']);

  // Cây nêu: a tall bamboo at each corner with a lantern, a red ribbon and couplets.
  TET.poles.forEach((p, i) => {
    const put = around(solid, p);
    const inward = p.x < 140 ? 1 : -1;
    put('c', 0, 4.4, 0, 0.17, 8.8, 0.17, '#9fbf52');
    for (let k = 0; k < 6; k++) put('c', 0, 1.1 + k * 1.4, 0, 0.22, 0.08, 0.22, '#7d9a3c');
    for (let k = 0; k < 5; k++) put('b', Math.cos(k * 1.3) * 0.4, 8.5 + (k % 2) * 0.4, Math.sin(k * 1.3) * 0.4, 0.75, 0.05, 0.16, LEAF, -k * 1.3);
    put('b', inward * 0.62, 4.1, 0, 0.72, 3.1, 0.05, RED);
    put('b', inward * 0.62, 5.7, 0, 0.92, 0.12, 0.12, GOLD);
    put('b', inward * 0.62, 2.5, 0, 0.92, 0.12, 0.12, GOLD);
    for (const face of [-0.035, 0.035]) for (let k = 0; k < 4; k++) lit.push(['b', p.x + inward * 0.62, 5.25 - k * 0.72, p.z + face, 0.36, 0.4, 0.02, GOLD, 0], ['b', p.x + inward * 0.62, 5.25 - k * 0.72, p.z + face * 1.2, 0.18, 0.2, 0.02, RED, (i + k) * 0.8]);
  });
  // Red lanterns on lines from pole to pole.
  [467.4, 474.8, 482.2, 489.6].forEach((z, line) => {
    for (let k = 1; k < 13; k++) {
      const u = k / 13;
      const x = 126 + u * 28;
      if (z < 468 && Math.abs(x - 140) < 2.6) continue; // not in the animal's horns
      const y = 8.5 - Math.sin(u * Math.PI) * 1.1;
      const to = glow[(k + line) % 2];
      if (k % 2) to.push(['b', x, y, z, 0.16, 0.2, 0.16, '#ffe9a8']);
      else to.push(['c', x, y - 0.5, z, 0.78, 0.66, 0.78, '#ff4d3d'], ['c', x, y - 0.12, z, 0.44, 0.12, 0.44, GOLD], ['c', x, y - 0.88, z, 0.44, 0.12, 0.44, GOLD], ['b', x, y - 1.15, z, 0.1, 0.42, 0.1, GOLD]);
    }
  });

  // Ông đồ: a mat, a low table, red paper, ink. Finished words hang behind him.
  const desk = around(solid, TET.master);
  desk('b', 0, 0.18, 0, 3.0, 0.08, 2.4, '#d9b36a');
  desk('b', 0, 0.46, 0.62, 1.7, 0.1, 0.74, '#7c4a2d');
  for (const x of [-0.72, 0.72]) desk('b', x, 0.25, 0.62, 0.12, 0.36, 0.6, '#5a3520');
  desk('b', 0.1, 0.53, 0.62, 0.62, 0.03, 0.62, RED);
  desk('b', 0.1, 0.56, 0.62, 0.26, 0.02, 0.3, INK, 0.4);
  desk('c', -0.62, 0.58, 0.62, 0.26, 0.12, 0.26, INK);
  desk('b', 0.62, 0.55, 0.62, 0.05, 0.05, 0.5, '#e9d3ae', 0.5);
  person(around(solid, { x: TET.master.x - 0.25, z: TET.master.z, yaw: TET.master.yaw }), { robe: '#2f4f9c', hat: INK, sit: 1 });
  desk('b', 0, 1.02, 0.1, 0.34, 0.34, 0.08, '#f4f4f0'); // the beard, over the robe
  for (const x of [-1.5, 1.5]) desk('c', x, 1.35, -1.0, 0.1, 2.7, 0.1, '#7d9a3c');
  desk('cx', 0, 2.6, -1.0, 3.2, 0.08, 0.08, '#7d9a3c');
  for (let k = 0; k < 4; k++) { desk('b', -1.08 + k * 0.72, 1.85, -1.0, 0.54, 1.36, 0.04, RED); desk('b', -1.08 + k * 0.72, 2.1, -0.97, 0.3, 0.34, 0.02, INK, 0.3); desk('b', -1.08 + k * 0.72, 1.6, -0.97, 0.26, 0.3, 0.02, INK, -0.5); }

  // The cake table under its canopy, and the pot that boils all night.
  const wrap = around(solid, TET.wrap);
  wrap('b', 0, 0.52, 0.5, 2.7, 0.1, 1.1, '#c99a5b');
  for (const x of [-1.2, 1.2]) for (const z of [0.1, 0.9]) wrap('b', x, 0.25, z, 0.12, 0.5, 0.12, '#8f5d38');
  for (const [x, c] of [[-1.0, LEAF], [-0.72, '#3f8f3f']]) for (let k = 0; k < 4; k++) wrap('b', x, 0.6 + k * 0.04, 0.5 + (k % 2) * 0.08, 0.5, 0.03, 0.9, c, k * 0.12);
  for (const [x, c] of [[-0.1, '#fffdf5'], [0.4, '#ffd23f']]) { wrap('c', x, 0.66, 0.72, 0.46, 0.18, 0.46, '#4f7fc9'); wrap('c', x, 0.77, 0.72, 0.38, 0.1, 0.38, c); }
  [[0.95, 0.66, 0.35], [0.95, 0.66, 0.85], [0.95, 0.85, 0.6], [0.3, 0.66, 0.25]].forEach(([x, y, z], i) => cake(wrap, x, y, z, i * 0.3));
  person(around(solid, { x: TET.wrap.x + 0.5, z: TET.wrap.z, yaw: TET.wrap.yaw }), { robe: '#b0355e', trousers: '#fbf7ec', hat: 'non' });
  for (const x of [-1.5, 1.5]) for (const z of [-1.0, 1.1]) wrap('c', x, 1.45, z, 0.1, 2.9, 0.1, '#7d9a3c');
  for (let k = 0; k < 7; k++) wrap('b', -1.5 + k * 0.5, 2.95, 0.05, 0.5, 0.1, 2.6, k % 2 ? CREAM : RED);
  const pot = around(solid, TET.pot);
  for (let k = 0; k < 3; k++) pot('b', Math.cos(k * 2.1) * 0.62, 0.22, Math.sin(k * 2.1) * 0.62, 0.34, 0.44, 0.34, '#8a8f98', k);
  pot('c', 0, 0.92, 0, 1.5, 1.0, 1.5, '#5b6068');
  pot('c', 0, 1.46, 0, 1.6, 0.12, 1.6, '#777c86');
  pot('c', 0, 1.6, 0, 0.3, 0.18, 0.3, INK);
  for (const x of [-0.84, 0.84]) pot('b', x, 1.15, 0, 0.16, 0.12, 0.4, '#777c86');
  for (let k = 0; k < 6; k++) glow[k % 2].push(['k', TET.pot.x + Math.cos(k * 1.05) * 0.42, 0.28, TET.pot.z + Math.sin(k * 1.05) * 0.42, 0.26, 0.44, 0.26, k % 2 ? '#ffd84a' : '#ff7a2e']);

  // The lion's posts on a red carpet, a drum with its drummer.
  solid.push(['b', LION.x, 0.17, LION.z + 0.75, 6.2, 0.06, 4.2, GOLD], ['b', LION.x, 0.18, LION.z + 0.75, 5.8, 0.07, 3.8, RED]); // on the paving, which lies at 0.17
  for (const row of [0, 1]) for (const lane of [0, 1, 2]) {
    const p = postAt(lane, row);
    solid.push(['c', p.x, p.y / 2, p.z, 0.42, p.y, 0.42, '#c98b5a'], ['c', p.x, p.y - 0.04, p.z, 0.94, 0.1, 0.94, ['#5db7ff', GOLD, '#ff7a8a'][lane]]);
    for (let k = 0; k < 2; k++) solid.push(['c', p.x, 0.22 + k * 0.3, p.z, 0.47, 0.08, 0.47, RED]);
  }
  const drum = around(solid, { x: 135.6, z: 488.2, yaw: Math.PI - 0.5 });
  drum('c', 0, 0.72, 0.9, 1.15, 0.8, 1.15, RED);
  drum('c', 0, 1.14, 0.9, 1.2, 0.08, 1.2, CREAM);
  for (let k = 0; k < 8; k++) drum('b', Math.cos(k * 0.785) * 0.57, 0.98, 0.9 + Math.sin(k * 0.785) * 0.57, 0.1, 0.1, 0.1, GOLD);
  for (const x of [-0.4, 0.4]) drum('b', x, 0.2, 0.9, 0.12, 0.4, 0.8, '#7c4a2d');
  person(drum, { robe: GOLD, trousers: RED, hat: RED });
  return { solid, lit, glow };
}

/** Where warm light lies on the ground: [x, z, metres]. */
export const TET_POOLS = [[TET.mascot.x, TET.mascot.z, 7], [TET.master.x + 0.6, TET.master.z, 4.5], [TET.pot.x, TET.pot.z, 5], [TET.wrap.x, TET.wrap.z, 5], [LION.x, LION.z, 6], [140, 488, 8]];
export const TET_BOX = [124, 156, 462, 494];

// ---------- the lion: head, tail, cloth ----------
/** Its face looks to -z, its feet stand at y 0. Big eyes, a mirror on the forehead, a mouth you can see from the back row. */
export function lionHead() {
  const out = [];
  const put = around(out, { x: 0, z: 0, yaw: Math.PI });
  for (const x of [-0.24, 0.24]) { put('b', x, 0.42, 0, 0.3, 0.84, 0.34, RED); put('b', x, 0.12, 0.06, 0.4, 0.24, 0.5, GOLD); }
  put('b', 0, 1.62, 0, 1.5, 1.15, 1.2, RED);
  put('b', 0, 2.22, -0.1, 1.2, 0.34, 0.9, '#ff7a2e');
  put('b', 0, 1.2, 0.72, 1.24, 0.24, 0.6, CREAM);           // the upper lip
  put('b', 0, 1.02, 0.7, 1.0, 0.14, 0.5, DEEP);
  put('b', 0, 0.86, 0.66, 1.14, 0.2, 0.6, CREAM);           // the lower jaw
  put('b', 0, 1.44, 0.72, 0.42, 0.3, 0.3, GOLD);            // the nose
  for (const x of [-0.42, 0.42]) {
    put('c', x, 1.86, 0.56, 0.5, 0.5, 0.34, '#ffffff');
    put('b', x, 1.86, 0.75, 0.2, 0.26, 0.05, INK);
    put('b', x, 2.2, 0.6, 0.56, 0.14, 0.24, '#2f8f4e', x * 0.6); // brows
    put('k', x * 1.9, 2.34, 0, 0.34, 0.62, 0.3, GOLD);           // ears
    put('b', x * 1.5, 1.35, 0.62, 0.22, 0.22, 0.12, '#ff9aa8');
  }
  put('k', 0, 2.72, -0.05, 0.36, 0.74, 0.36, '#ffb52e');    // the horn
  put('b', 0, 2.24, 0.42, 0.3, 0.3, 0.08, '#bfeaff');       // the mirror
  for (let k = 0; k < 9; k++) { const a = (k / 8) * Math.PI; put('b', Math.cos(a) * 0.82, 1.5 + Math.sin(a) * 0.72, -0.5, 0.36, 0.36, 0.5, k % 2 ? CREAM : GOLD, k * 0.2); } // the mane
  put('b', 0, 0.66, 0.72, 0.8, 0.26, 0.1, '#f4f4f0');       // the beard
  return out;
}
export function lionTail() {
  const out = [];
  const put = around(out, { x: 0, z: 0, yaw: Math.PI });
  for (const x of [-0.24, 0.24]) { put('b', x, 0.42, 0, 0.3, 0.84, 0.34, RED); put('b', x, 0.12, 0.06, 0.4, 0.24, 0.5, GOLD); }
  put('b', 0, 1.18, 0, 1.12, 0.84, 0.95, RED);
  put('b', 0, 1.18, 0, 1.18, 0.24, 1.0, GOLD);
  put('b', 0, 0.8, 0, 1.2, 0.14, 1.02, CREAM);
  put('b', 0, 1.7, -0.5, 0.24, 0.6, 0.24, '#ff7a2e');
  put('k', 0, 2.2, -0.56, 0.46, 0.66, 0.4, GOLD);
  return out;
}
/** One metre of the back, along z: stretched between the two halves. */
export function lionCloth() {
  const out = [];
  for (let k = 0; k < 6; k++) {
    const z = (k + 0.5) / 6 - 0.5;
    out.push(['b', 0, 0, z, 1.06 + (k % 2) * 0.08, 0.72, 1 / 6, [RED, GOLD, '#ff7a2e'][k % 3]], ['b', 0, -0.4, z, 1.16, 0.12, 1 / 6, CREAM]);
  }
  return out;
}

/** A red envelope that stands on its corner, 0.9 m tall, its middle at y 0. */
export function envelopePieces() {
  return [['b', 0, 0, 0, 0.62, 0.92, 0.08, RED], ['b', 0, 0.3, 0, 0.64, 0.05, 0.1, GOLD], ['c', 0, 0, 0, 0.3, 0.3, 0.12, GOLD], ['b', 0, 0, 0, 0.12, 0.12, 0.16, RED, 0.78], ['b', 0, -0.36, 0, 0.44, 0.05, 0.1, GOLD]];
}

/** A small heap of dry leaves. */
export function leafPieces() {
  const r = dice(5);
  return Array.from({ length: 14 }, (_, i) => ['b', (r() - 0.5) * 1.1, 0.2 + (i % 4) * 0.05, (r() - 0.5) * 1.1, 0.34, 0.05, 0.22, ['#d98a3a', '#e8b84a', '#b5652f', '#c9a23c'][i % 4], i * 1.3]);
}

/** Peach blossom, for the north. */
export function peachPieces() {
  const solid = [];
  PEACH.trees.forEach((t, i) => blossomTree(solid, t, i + 5, ['#ff8fb8', '#ffb3cf', '#ff6fa3', '#ffd9e6'], i < 2 ? 1.35 : 1.05));
  return { solid };
}
