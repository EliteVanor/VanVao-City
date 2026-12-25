// V_118: ô ăn quan, the old Vietnamese board game. Pure rules and a computer player: no DOM, no Three.js.
//
//        6    7..   the far row (player 1): 10 9 8 7 6, seen from player 0
//   [11] 10 9 8 7 6 [5]
//   [11]  0 1 2 3 4 [5]      the near row (player 0): 0 to 4. 5 and 11 are the big squares.
//
// 50 small stones and 2 big ones (worth 10 each). A turn: take a square of your own and drop the stones one by one, either way
// round. Then look at the next square. Small with stones: take those and go on. Empty, and the one after it is not: you win
// what lies there, and so on. A big square, or two empty ones in a row: the turn is over. A big stone with fewer than five
// small ones beside it is too young to take. With an empty row you put one stone in each square, out of what you won.

export const QUAN = 10;
export const YOUNG = 5;
export const MAX_PLIES = 160; // two careful players can go round and round: then everybody keeps their own side
export const TOTAL = 70;
const BIG = (i) => i === 5 || i === 11;
const mine = (i, p) => (p ? i >= 6 && i <= 10 : i >= 0 && i <= 4);

export const newOaq = () => ({ b: [5, 5, 5, 5, 5, 0, 5, 5, 5, 5, 5, 0], q: [1, 1], s: [0, 0], turn: 0, n: 0, over: false });
const quanAt = (st, i) => (i === 5 ? st.q[0] : i === 11 ? st.q[1] : 0);
export const onBoard = (st) => st.b.reduce((a, v) => a + v, 0) + (st.q[0] + st.q[1]) * QUAN;

/** A move is a number: the square times two, plus one to go up the numbers. */
export const oaqMove = (i, up) => i * 2 + (up ? 1 : 0);
export const oaqSquare = (m) => ({ i: m >> 1, up: Boolean(m & 1) });

export function oaqMoves(st) {
  const out = [];
  if (st.over) return out;
  const from = st.turn ? 6 : 0;
  for (let i = from; i < from + 5; i++) if (st.b[i]) out.push(i * 2, i * 2 + 1);
  return out;
}

/** An empty row is filled from what that player won (it may go below zero: borrowed from the other one). */
function refill(st, steps) {
  const from = st.turn ? 6 : 0;
  for (let i = from; i < from + 5; i++) if (st.b[i]) return;
  for (let i = from; i < from + 5; i++) st.b[i] = 1;
  st.s[st.turn] -= 5;
  steps?.push({ k: 'fill', p: st.turn });
}

function finish(st, steps) {
  st.over = true;
  for (let i = 0; i < 12; i++) {
    const p = i <= 5 ? 0 : 1;
    st.s[p] += st.b[i];
    st.b[i] = 0;
  }
  for (const p of [0, 1]) { st.s[p] += st.q[p] * QUAN; st.q[p] = 0; }
  steps?.push({ k: 'end' });
}

/** Play `m` on `st` itself. False (and nothing changed) when it is not allowed. `steps` collects what to show, one by one. */
export function oaqPlay(st, m, steps = null) {
  const i = m >> 1;
  if (st.over || !Number.isInteger(m) || !mine(i, st.turn) || !st.b[i]) return false;
  const d = m & 1 ? 1 : 11;
  let at = i;
  for (;;) {
    let hand = st.b[at];
    st.b[at] = 0;
    steps?.push({ k: 'take', i: at, n: hand });
    while (hand--) {
      at = (at + d) % 12;
      st.b[at]++;
      steps?.push({ k: 'drop', i: at });
    }
    let next = (at + d) % 12;
    if (st.b[next] && !BIG(next)) { at = next; continue; }
    while (!st.b[next] && !quanAt(st, next)) {
      const prey = (next + d) % 12;
      const quan = quanAt(st, prey);
      if (!st.b[prey] && !quan) break;
      if (quan && st.b[prey] < YOUNG) break;
      st.s[st.turn] += st.b[prey] + quan * QUAN;
      steps?.push({ k: 'eat', i: prey, n: st.b[prey], quan });
      st.b[prey] = 0;
      if (quan) st.q[prey === 5 ? 0 : 1] = 0;
      next = (prey + d) % 12;
    }
    break;
  }
  st.n++;
  st.turn = 1 - st.turn;
  if ((!st.q[0] && !st.q[1] && !st.b[5] && !st.b[11]) || st.n >= MAX_PLIES) finish(st, steps);
  else refill(st, steps);
  return true;
}

export const oaqWinner = (st) => (!st.over ? null : st.s[0] === st.s[1] ? -1 : st.s[0] > st.s[1] ? 0 : 1);

// ---------- the computer ----------
const copy = (st) => ({ b: st.b.slice(), q: st.q.slice(), s: st.s.slice(), turn: st.turn, n: st.n, over: st.over });
/** How good it is for the one to move: what is won, and a little for stones still on the own side. */
function worth(st) {
  const p = st.turn;
  let v = (st.s[p] - st.s[1 - p]) * 10;
  if (st.over) return v * 2;
  for (let i = 0; i < 5; i++) v += st.b[p ? 6 + i : i] - st.b[p ? i : 6 + i];
  return v;
}
function search(st, depth, lo, hi) {
  if (!depth || st.over) return worth(st);
  const next = oaqMoves(st).map((m) => { const c = copy(st); oaqPlay(c, m); return c; });
  if (depth > 1) next.sort((a, b) => worth(a) - worth(b)); // the best for us first: worst for the other one
  for (const c of next) {
    const v = -search(c, depth - 1, -hi, -lo);
    if (v > lo) lo = v;
    if (lo >= hi) break;
  }
  return lo;
}
export const OAQ_DEPTH = [1, 3, 5];
/** The move of a computer of `level` 0, 1 or 2. The easy one looks away now and then. */
export function oaqThink(st, level, roll = Math.random) {
  const all = oaqMoves(st);
  if (level === 0 && roll() < 0.35) return all[Math.floor(roll() * all.length)];
  let best = -Infinity;
  let pick = [];
  for (const m of all) {
    const c = copy(st);
    oaqPlay(c, m);
    const v = -search(c, OAQ_DEPTH[level] - 1, -Infinity, -best + 1);
    if (v > best) { best = v; pick = [m]; } else if (v === best) pick.push(m);
  }
  return pick[Math.floor(roll() * pick.length)];
}
