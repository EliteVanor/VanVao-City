// V_118: cờ caro, five in a row on 15 by 15. Pure rules and a computer player: no DOM, no Three.js.

export const SIDE = 15;
export const CELLS = SIDE * SIDE;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

export const newCaro = () => ({ c: new Int8Array(CELLS), turn: 0, n: 0, over: false, win: null, line: null }); // 0 empty, 1 and 2 the players

/** The five (or more) in a row through `at`, or null. */
export function caroLine(c, at) {
  const who = c[at];
  if (!who) return null;
  const x = at % SIDE; const y = (at / SIDE) | 0;
  for (const [dx, dy] of DIRS) {
    const line = [at];
    for (const s of [1, -1]) {
      for (let k = 1; k < SIDE; k++) {
        const px = x + dx * k * s; const py = y + dy * k * s;
        if (px < 0 || py < 0 || px >= SIDE || py >= SIDE || c[py * SIDE + px] !== who) break;
        line.push(py * SIDE + px);
      }
    }
    if (line.length >= 5) return line.sort((a, b) => a - b);
  }
  return null;
}

/** Play square `m` on `st` itself. False (and nothing changed) when it is not allowed. */
export function caroPlay(st, m) {
  if (st.over || !Number.isInteger(m) || m < 0 || m >= CELLS || st.c[m]) return false;
  st.c[m] = st.turn + 1;
  st.n++;
  st.line = caroLine(st.c, m);
  if (st.line) { st.over = true; st.win = st.turn; } else if (st.n === CELLS) { st.over = true; st.win = -1; }
  st.turn = 1 - st.turn;
  return true;
}
export const caroWinner = (st) => (st.over ? st.win : null);

// ---------- the computer ----------
// What `who` gets from a stone at a cell, for one line through it: how many in a row, and how many ends are open.
const WORTH = [[0, 0, 0], [0, 1, 4], [0, 12, 60], [0, 90, 900], [0, 1000, 12000], [100000, 100000, 100000]];
function lineWorth(c, x, y, dx, dy, who) {
  let run = 1; let open = 0; let gap = 0;
  for (const s of [1, -1]) {
    let k = 1;
    for (;; k++) {
      const px = x + dx * k * s; const py = y + dy * k * s;
      if (px < 0 || py < 0 || px >= SIDE || py >= SIDE) break;
      const v = c[py * SIDE + px];
      if (v === who) { run++; continue; }
      if (!v) {
        open++;
        // one hole and then more of ours: nearly as good
        for (let j = k + 1; j < k + 4; j++) {
          const qx = x + dx * j * s; const qy = y + dy * j * s;
          if (qx < 0 || qy < 0 || qx >= SIDE || qy >= SIDE || c[qy * SIDE + qx] !== who) break;
          gap++;
        }
      }
      break;
    }
  }
  if (run >= 5) return WORTH[5][0];
  const solid = WORTH[run][open];
  if (!gap) return solid;
  return Math.max(solid, WORTH[Math.min(4, run + gap)][1], run + gap <= 3 && open === 2 ? WORTH[run + gap][2] * 0.7 : 0);
}
/**
 * What every empty square is worth to both players. A stone changes only the squares on its own four lines, so putting one down
 * (or taking it back) counts those again and nothing else.
 */
class Sight {
  constructor(cells) {
    this.c = Int8Array.from(cells);
    this.v = [new Float32Array(CELLS * 4), new Float32Array(CELLS * 4)];
    this.near = new Int8Array(CELLS); // stones within two squares
    for (let at = 0; at < CELLS; at++) if (this.c[at]) this._mark(at, 1);
    for (let at = 0; at < CELLS; at++) if (!this.c[at]) for (let d = 0; d < 4; d++) this._look(at, d);
  }

  _look(at, d) {
    const x = at % SIDE; const y = (at / SIDE) | 0;
    this.v[0][at * 4 + d] = lineWorth(this.c, x, y, DIRS[d][0], DIRS[d][1], 1);
    this.v[1][at * 4 + d] = lineWorth(this.c, x, y, DIRS[d][0], DIRS[d][1], 2);
  }

  _mark(at, by) {
    const x = at % SIDE; const y = (at / SIDE) | 0;
    for (let j = Math.max(0, y - 2); j <= Math.min(SIDE - 1, y + 2); j++) for (let i = Math.max(0, x - 2); i <= Math.min(SIDE - 1, x + 2); i++) this.near[j * SIDE + i] += by;
  }

  put(at, who) {
    this.c[at] = who;
    this._mark(at, who ? 1 : -1);
    const x = at % SIDE; const y = (at / SIDE) | 0;
    for (let d = 0; d < 4; d++) for (let k = -REACH; k <= REACH; k++) {
      const px = x + DIRS[d][0] * k; const py = y + DIRS[d][1] * k;
      if (px >= 0 && py >= 0 && px < SIDE && py < SIDE && !this.c[py * SIDE + px]) this._look(py * SIDE + px, d);
    }
  }

  /** Two threats at once are worth much more than their sum: only one can be stopped. */
  worth(at, who) {
    const v = this.v[who - 1];
    let sum = 0; let threats = 0;
    for (let k = at * 4; k < at * 4 + 4; k++) { sum += v[k]; if (v[k] >= 630) threats++; }
    return threats > 1 ? sum + 9000 : sum;
  }

  /** The empty squares worth a thought (near a stone), best first: [at, worth, ours, theirs]. */
  best(who, most) {
    const out = [];
    for (let at = 0; at < CELLS; at++) {
      if (this.c[at] || !this.near[at]) continue;
      const ours = this.worth(at, who);
      const theirs = this.worth(at, 3 - who);
      const all = ours * 1.15 + theirs;
      if (out.length < most) out.push([at, all, ours, theirs]);
      else if (all > out[most - 1][1]) out[most - 1] = [at, all, ours, theirs];
      else continue;
      for (let k = out.length - 1; k > 0 && out[k][1] > out[k - 1][1]; k--) { const t = out[k]; out[k] = out[k - 1]; out[k - 1] = t; }
    }
    return out;
  }
}
const REACH = 8; // a run of four, a hole and three more: no line looks further
const WIN = 1e6;
const FIVE = 100000;

/** Look ahead along the best few moves. The score is for `who`, the one to move. `left.n`: how many boards may still be looked at. */
function search(b, who, depth, lo, hi, left) {
  left.n--;
  const list = b.best(who, 7);
  if (!list.length) return 0;
  let ours = 0; let theirs = 0;
  for (const q of list) { ours = Math.max(ours, q[2]); theirs = Math.max(theirs, q[3]); }
  if (ours >= FIVE) return WIN + depth;
  if (theirs >= FIVE) depth++; // forced: it costs nothing to look one further
  else if (ours >= 9000) return WIN / 2 + depth; // an open four, or two threats at once, and nobody stops us
  if (depth <= 0 || left.n <= 0) return ours - theirs * 0.6;
  for (const [at, , , t] of list) {
    if (theirs >= FIVE && t < FIVE) continue; // the other one is about to win: stop that first
    b.put(at, who);
    const v = -search(b, 3 - who, depth - 1, -hi, -lo, left);
    b.put(at, 0);
    if (v > lo) lo = v;
    if (lo >= hi) break;
  }
  return lo;
}
export const CARO_LOOK = { depth: 5, wide: 10, boards: 700 };
/** The move of a computer of `level` 0, 1 or 2. */
export function caroThink(st, level, roll = Math.random) {
  const look = CARO_LOOK;
  if (!st.n) return (CELLS - 1) / 2;
  const who = st.turn + 1;
  const b = new Sight(st.c);
  const list = b.best(who, 12);
  if (!list.length) return st.c.indexOf(0); // everything near is taken
  const top = list[0][1];
  if (level === 0) { // sees a win, and most losses one move away, and else plays somewhere sensible
    if (list[0][2] >= FIVE || (top >= FIVE && roll() < 0.75)) return list[0][0];
    return list[Math.floor(roll() * roll() * list.length)][0];
  }
  if (level === 1) {
    const good = list.filter((q) => q[1] >= top * 0.97);
    return good[Math.floor(roll() * good.length)][0];
  }
  const win = list.find((q) => q[2] >= FIVE);
  if (win) return win[0];
  const must = list.filter((q) => q[3] >= FIVE);
  const tries = must.length ? must : list.slice(0, look.wide);
  let pick = tries[0][0];
  const left = { n: look.boards };
  for (let depth = 1; depth <= look.depth && left.n > 0; depth += 2) { // the best move of a shorter look goes first in a longer one
    let best = -Infinity; let at = pick;
    for (const [cell] of [[pick], ...tries.filter((q) => q[0] !== pick)]) {
      b.put(cell, who);
      const v = -search(b, 3 - who, depth, -Infinity, -best, left);
      b.put(cell, 0);
      if (left.n <= 0 && best > -Infinity) break;
      if (v > best) { best = v; at = cell; }
    }
    pick = at;
    if (best >= WIN / 2 || best <= -WIN / 2) break;
  }
  return pick;
}
