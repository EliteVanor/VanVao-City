// V_98: a QR code for the room link, so a friend across the table points a phone at the screen. Pure: no DOM, no network.
// Only what a link needs: byte mode, error level L, versions 1 to 5 (one block each, up to 106 bytes).
const VERSIONS = [null, [19, 7], [34, 10], [55, 15], [80, 20], [108, 26]]; // [data codewords, error codewords]

// GF(256) with x^8 + x^4 + x^3 + x^2 + 1.
const EXP = new Uint8Array(510);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function errorWords(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(gen.length + 1).fill(0);
    gen.forEach((g, k) => { next[k] ^= g; next[k + 1] ^= mul(g, EXP[i]); });
    gen = next;
  }
  const rest = [...data, ...new Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = rest[i]; if (f) gen.forEach((g, k) => { rest[i + k] ^= mul(g, f); }); }
  return rest.slice(data.length);
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** How hard a pattern is to read: long runs, 2 x 2 blocks, finder look-alikes, too dark or too light. */
function penalty(m) {
  const n = m.length;
  let p = 0; let dark = 0;
  const look = (get) => {
    for (let a = 0; a < n; a++) {
      let run = 0; let last = -1; let bits = 0;
      for (let b = 0; b < n; b++) {
        const v = get(a, b);
        if (v === last) { run += 1; if (run === 5) p += 3; else if (run > 5) p += 1; } else { run = 1; last = v; }
        bits = ((bits << 1) | v) & 0x7ff;
        if (b >= 10 && (bits === 0x5d0 || bits === 0x05d)) p += 40;
      }
    }
  };
  look((a, b) => m[a][b]); look((a, b) => m[b][a]);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    dark += m[r][c];
    if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) p += 3;
  }
  return p + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
}

/** The code as rows of 0 and 1 (1 is dark), without the white border. Null when the text is too long. */
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const version = VERSIONS.findIndex((v) => v && bytes.length <= v[0] - 2);
  if (version < 0) return null;
  const [room, ec] = VERSIONS[version];
  // Mode 0100, the length, the bytes, then the end mark: everything sits half a byte off.
  const words = [0x40 | (bytes.length >> 4)];
  bytes.reduce((carry, b, i) => { words.push((carry << 4) | (b >> 4)); if (i === bytes.length - 1) words.push((b & 15) << 4); return b & 15; }, bytes.length & 15);
  if (!bytes.length) words.push(0);
  for (let i = 0; words.length < room; i++) words.push(i % 2 ? 0x11 : 0xec);
  const all = [...words, ...errorWords(words, ec)];

  const n = 17 + version * 4;
  const grid = Array.from({ length: n }, () => new Array(n).fill(0));
  const fixed = Array.from({ length: n }, () => new Array(n).fill(false));
  const put = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) { grid[r][c] = v ? 1 : 0; fixed[r][c] = true; } };
  for (let i = 0; i < n; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }
  for (const [y, x] of [[3, 3], [3, n - 4], [n - 4, 3]]) for (let r = -4; r <= 4; r++) for (let c = -4; c <= 4; c++) { const d = Math.max(Math.abs(r), Math.abs(c)); put(y + r, x + c, d !== 2 && d !== 4); }
  if (version > 1) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) put(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  const format = (mask) => {
    const data = 8 | mask; // level L is 01
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const v = (bits >> i) & 1;
      if (i < 6) put(i, 8, v); else if (i < 8) put(i + 1, 8, v); else if (i === 8) put(8, 7, v); else put(8, 14 - i, v);
      if (i < 8) put(8, n - 1 - i, v); else put(n - 15 + i, 8, v);
    }
    put(n - 8, 8, 1);
  };
  format(0);
  let bit = 0;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const c = right - j;
      const r = (((right + 1) & 2) === 0) ? n - 1 - k : k;
      if (fixed[r][c]) continue;
      if (bit < all.length * 8) grid[r][c] = (all[bit >> 3] >> (7 - (bit & 7))) & 1;
      bit += 1;
    }
  }
  let best = null; let least = Infinity;
  const flip = (m) => { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!fixed[r][c] && MASKS[m](r, c)) grid[r][c] ^= 1; };
  for (let m = 0; m < 8; m++) {
    flip(m); format(m);
    const p = penalty(grid);
    if (p < least) { least = p; best = grid.map((row) => [...row]); }
    flip(m);
  }
  return best;
}

/** Draw it with the white border scanners need. False when the text is too long. */
export function drawQr(canvas, text, dot = 6) {
  const m = qrMatrix(text);
  if (!m) return false;
  const side = (m.length + 8) * dot;
  canvas.width = canvas.height = side;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, side, side);
  g.fillStyle = '#000000';
  m.forEach((row, r) => row.forEach((v, c) => { if (v) g.fillRect((c + 4) * dot, (r + 4) * dot, dot, dot); }));
  return true;
}
