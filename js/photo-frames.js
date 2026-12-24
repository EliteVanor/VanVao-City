// V_107: the look of a picture outside the 3D view: colour filters, crayon frames, the stamp and the story strip.
// Everything is drawn once per size on its own canvas, then copied (a clip copies it 30 times a second).
import { FRAMES } from './world3d-photo-logic.js?v=116';

const INK = '#26221f';
const FONT = "Pangolin, 'Comic Sans MS', cursive";

export const CSS_FILTER = Object.freeze({
  sunset: 'saturate(1.28) contrast(1.06) sepia(0.22)',
  neon: 'saturate(1.65) contrast(1.18) brightness(1.04) hue-rotate(14deg)',
  retro: 'sepia(0.45) contrast(1.08) brightness(0.96)',
});

/** The tint over the picture that goes with a filter. */
function tint(g, w, h, filter) {
  if (filter === 'retro') { g.fillStyle = 'rgba(255,244,214,0.12)'; g.fillRect(0, 0, w, h); return; }
  if (filter !== 'sunset' && filter !== 'neon') return;
  const grd = filter === 'sunset' ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, filter === 'sunset' ? 'rgba(255,126,182,0.18)' : 'rgba(255,79,216,0.18)');
  grd.addColorStop(1, filter === 'sunset' ? 'rgba(255,190,77,0.22)' : 'rgba(77,245,255,0.2)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
}

// Every motif is drawn around (0, 0), about 100 units wide, with an ink line like the rest of the game.
function ink(g, fill, line = 5) { g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = line; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
function shape(g, pts, fill, line) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); ink(g, fill, line); }
function disc(g, x, y, r, fill, line) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); ink(g, fill, line); }

const MOTIF = {
  blossom(g, fill) {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; disc(g, Math.cos(a) * 24, Math.sin(a) * 24, 20, fill); }
    disc(g, 0, 0, 12, '#ff9f43', 4);
  },
  lantern(g) {
    g.beginPath(); g.moveTo(0, -70); g.lineTo(0, -38); g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
    g.beginPath(); g.ellipse(0, 0, 40, 34, 0, 0, Math.PI * 2); ink(g, '#ff5d5d');
    g.beginPath(); g.ellipse(0, 0, 16, 34, 0, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,225,77,0.95)'; g.lineWidth = 4; g.stroke();
    shape(g, [[-18, -40], [18, -40], [16, -30], [-16, -30]], '#ffe14d', 4);
    shape(g, [[-16, 32], [16, 32], [10, 60], [0, 48], [-10, 60]], '#ffe14d', 4);
  },
  envelope(g) {
    shape(g, [[-28, -40], [28, -38], [30, 40], [-30, 38]], '#ff5d5d');
    shape(g, [[-28, -40], [28, -38], [0, -10]], '#ff8a7a', 4);
    disc(g, 0, 8, 12, '#ffe14d', 4);
  },
  tree(g) {
    shape(g, [[-9, 44], [9, 44], [9, 62], [-9, 62]], '#a8703f');
    for (const [y, w] of [[44, 48], [14, 38], [-14, 28]]) shape(g, [[-w, y], [w, y], [0, y - 52]], '#58b368');
    disc(g, -16, 28, 6, '#ff5d5d', 3); disc(g, 14, 8, 6, '#ffe14d', 3); disc(g, 2, 34, 6, '#6ec6ff', 3);
    const s = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 7 : 16; s.push([Math.cos(a) * r, -70 + Math.sin(a) * r]); }
    shape(g, s, '#ffe14d', 4);
  },
  bulbs(g) {
    g.beginPath(); g.moveTo(-60, -8); g.quadraticCurveTo(0, 26, 60, -8); g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
    [[-42, 6, '#ff5d5d'], [-14, 16, '#ffe14d'], [14, 16, '#6ec6ff'], [42, 6, '#a3e47d']].forEach(([x, y, c]) => { g.beginPath(); g.ellipse(x, y + 10, 9, 13, 0, 0, Math.PI * 2); ink(g, c, 4); });
  },
  flake(g) {
    for (const [lw, c] of [[13, INK], [6, '#ffffff']]) {
      g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * -26, Math.sin(a) * -26); g.lineTo(Math.cos(a) * 26, Math.sin(a) * 26); g.stroke(); }
    }
  },
  towers(g) { // Bến Thành's clock, Bitexco with its helipad, Landmark 81
    shape(g, [[-150, 60], [-150, 8], [-128, 8], [-128, -26], [-116, -40], [-104, -26], [-104, 8], [-82, 8], [-82, 60]], '#ffd98a');
    disc(g, -116, -10, 9, '#fffdf5', 4);
    g.beginPath(); g.moveTo(-60, 60); g.quadraticCurveTo(-66, -60, -34, -96); g.quadraticCurveTo(-6, -50, -14, 60); g.closePath(); ink(g, '#8fd3ff');
    g.beginPath(); g.ellipse(-8, -34, 22, 7, 0, 0, Math.PI * 2); ink(g, '#fffdf5', 4);
    [[14, 60, 26, -20], [40, 60, 26, -70], [66, 60, 26, -116], [92, 60, 26, -56], [118, 60, 22, -8]].forEach(([x, y, w, top]) => shape(g, [[x, y], [x, top], [x + w, top], [x + w, y]], '#b9a7f0'));
  },
  scooter(g) {
    shape(g, [[-34, 10], [-30, -14], [2, -14], [8, 8], [26, 8], [22, -34], [30, -36], [40, 12], [30, 20], [-30, 20]], '#ff7eb6');
    disc(g, -24, 26, 15, '#5b534e'); disc(g, 34, 26, 15, '#5b534e'); disc(g, -24, 26, 5, '#fffdf5', 3); disc(g, 34, 26, 5, '#fffdf5', 3);
    shape(g, [[-36, -20], [4, -22], [4, -14], [-36, -12]], INK, 3);
  },
  turtle(g) { // Tháp Rùa on its island
    shape(g, [[-60, 60], [-44, 42], [44, 42], [60, 60]], '#7fc96b');
    shape(g, [[-36, 42], [-36, 8], [36, 8], [36, 42]], '#e9d3a5'); shape(g, [[-26, 8], [-26, -20], [26, -20], [26, 8]], '#e9d3a5');
    shape(g, [[-34, -20], [-26, -32], [26, -32], [34, -20]], '#c98f5a', 4); shape(g, [[-14, -32], [-14, -48], [14, -48], [14, -32]], '#e9d3a5', 4); shape(g, [[-20, -48], [0, -66], [20, -48]], '#c98f5a', 4);
    for (const x of [-22, 0, 22]) { g.beginPath(); g.arc(x, 30, 7, Math.PI, 0); g.lineTo(x + 7, 42); g.lineTo(x - 7, 42); g.closePath(); g.fillStyle = INK; g.fill(); }
  },
  lotus(g) {
    for (const a of [-1.15, 1.15, -0.62, 0.62, 0]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 20); g.quadraticCurveTo(-24, -14, 0, -50); g.quadraticCurveTo(24, -14, 0, 20); ink(g, a ? '#ffb3d1' : '#ff8dbb'); g.restore(); }
    g.beginPath(); g.ellipse(0, 26, 44, 10, 0, 0, Math.PI * 2); ink(g, '#7fc96b');
  },
  palm(g) {
    g.beginPath(); g.moveTo(-8, 64); g.quadraticCurveTo(-2, 10, 14, -28); g.lineTo(24, -26); g.quadraticCurveTo(12, 14, 10, 64); g.closePath(); ink(g, '#c98f5a');
    for (const [a, l] of [[-2.9, 58], [-2.3, 52], [-0.9, 52], [-0.2, 58], [-1.6, 44]]) { g.save(); g.translate(18, -28); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -20, l, 4); g.quadraticCurveTo(l * 0.5, 4, 0, 0); ink(g, '#58b368', 4); g.restore(); }
  },
  sun(g) {
    for (let i = 0; i < 10; i++) { g.save(); g.rotate((i / 10) * Math.PI * 2); shape(g, [[-7, -38], [7, -38], [0, -58]], '#ffb03a', 4); g.restore(); }
    disc(g, 0, 0, 34, '#ffe14d');
  },
};

function put(g, name, x, y, size, turn = 0, arg = undefined) { g.save(); g.translate(x, y); g.rotate(turn); g.scale(size / 100, size / 100); MOTIF[name](g, arg); g.restore(); }

const DRESS = {
  tet(g, w, h, u) {
    [[0.05, 0.07, 1.1, '#ffd23f'], [0.13, 0.045, 0.8, '#ff9ec4'], [0.045, 0.17, 0.75, '#ff9ec4'], [0.2, 0.06, 0.6, '#ffd23f']].forEach(([x, y, s, c], i) => put(g, 'blossom', x * w, y * h, s * u, i, c));
    put(g, 'lantern', w - 0.9 * u, 0.78 * u, 1.05 * u); put(g, 'lantern', w - 1.9 * u, 0.55 * u, 0.75 * u);
    put(g, 'envelope', 0.65 * u, h - 1.35 * u, 0.95 * u, -0.2); put(g, 'blossom', w - 0.6 * u, h - 1.3 * u, 0.9 * u, 0.4, '#ff9ec4');
  },
  noel(g, w, h, u) {
    const n = Math.ceil(w / (1.15 * u)); for (let i = 0; i < n; i++) put(g, 'bulbs', (i + 0.5) * (w / n), 0.22 * u, (w / n) * 0.84);
    g.beginPath(); g.moveTo(0, h); g.lineTo(0, h - 0.5 * u); for (let i = 0; i <= 8; i++) g.quadraticCurveTo(((i - 0.5) / 8) * w, h - (i % 2 ? 0.95 : 0.7) * u, (i / 8) * w, h - 0.5 * u); g.lineTo(w, h); g.closePath(); ink(g, '#fffdf5', 0.05 * u);
    put(g, 'tree', 0.75 * u, h - 1.15 * u, 1.25 * u); put(g, 'flake', w - 0.7 * u, 1.2 * u, 0.7 * u); put(g, 'flake', 0.6 * u, 1.3 * u, 0.5 * u); put(g, 'flake', w - 0.7 * u, h - 1.5 * u, 0.6 * u);
  },
  saigon(g, w, h, u) { put(g, 'towers', w - 1.75 * u, h - 1.0 * u, 1.05 * u); put(g, 'scooter', 0.85 * u, h - 0.95 * u, 1.15 * u); put(g, 'sun', 0.75 * u, 0.75 * u, 0.85 * u); },
  hanoi(g, w, h, u) { put(g, 'turtle', w - 0.95 * u, h - 1.15 * u, 1.35 * u); put(g, 'lotus', 0.75 * u, h - 1.05 * u, 1.15 * u); put(g, 'lotus', 0.6 * u, 0.7 * u, 0.7 * u, -0.3); },
  beach(g, w, h, u) {
    for (const [d, c] of [[0.72, '#8fd3ff'], [0.42, '#4fb3f0']]) { g.beginPath(); g.moveTo(0, h); g.lineTo(0, h - d * u); for (let i = 0; i < 9; i++) g.quadraticCurveTo(((i + 0.5) / 9) * w, h - (d + 0.28) * u, ((i + 1) / 9) * w, h - d * u); g.lineTo(w, h); g.closePath(); ink(g, c, 0.05 * u); }
    put(g, 'palm', w - 0.85 * u, h - 1.35 * u, 1.45 * u); put(g, 'sun', 0.75 * u, 0.75 * u, 0.95 * u);
  },
};

function label(g, text, x, y, size, fill, maxW) {
  g.font = `bold ${Math.round(size)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = Math.min(maxW, g.measureText(text).width + size * 1.4);
  const h = size * 1.8;
  g.fillStyle = fill;
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(2, size * 0.17);
  g.strokeRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = INK;
  g.fillText(text, x, y, w - size * 0.6);
  return w;
}

const dressed = new Map();
/** Everything that lies over the picture, on its own canvas. A few of them are kept. */
export function overlayOf({ w, h, tall, frame = 'none', filter = 'none', title = '', site = '' }) {
  const key = [w, h, frame, filter, title, site].join('|');
  const have = dressed.get(key);
  if (have) return have;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const u = Math.min(w, h) / 5; // the size of one motif
  const px = Math.min(w, h) / 360; // the old picture was 640 × 360
  tint(g, w, h, filter);
  DRESS[frame]?.(g, w, h, u);
  g.strokeStyle = INK;
  g.lineWidth = 8 * px;
  g.strokeRect(4 * px, 4 * px, w - 8 * px, h - 8 * px);
  const say = FRAMES.find((f) => f.id === frame)?.say;
  if (tall) {
    if (say) label(g, say, w / 2, 0.5 * u + 10 * px, 20 * px, 'rgba(255,225,77,0.95)', w * 0.6);
    label(g, title ? `🎖️ ${title}` : '📸 Thành Phố Mèowami', w / 2, h - 50 * px, 15 * px, 'rgba(255,253,245,0.92)', w * 0.7);
    if (site) label(g, site, w / 2, h - 22 * px, 11 * px, 'rgba(255,253,245,0.92)', w * 0.86);
  } else {
    if (say) label(g, say, w / 2, 26 * px, 18 * px, 'rgba(255,225,77,0.95)', w * 0.5);
    label(g, '📸 MÈOWAMI 3D ★', w - 95 * px, h - 25 * px, 14 * px, 'rgba(255,253,245,0.88)', 170 * px);
    // V_72: the title you wear in the city book signs the photo.
    if (title) label(g, `🎖️ ${title}`, 160 * px, h - 25 * px, 14 * px, 'rgba(255,225,77,0.92)', 290 * px);
  }
  if (dressed.size >= 6) dressed.delete(dressed.keys().next().value);
  dressed.set(key, c);
  return c;
}

/** One picture: the middle of the view, its colours, and what lies over it. */
export function paintShot(g, view, crop, { w, h, filter = 'none' }, overlay) {
  g.filter = CSS_FILTER[filter] || 'none';
  g.drawImage(view, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
  g.filter = 'none';
  g.drawImage(overlay, 0, 0);
}
