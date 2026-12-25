// V_119: tiến lên, the card game of the South. Pure rules and computer players: no DOM, no Three.js.
//
// A card is a number: rank times 4 plus suit. Ranks 3 4 5 ... K A 2 (0 to 12), suits ♠ ♣ ♦ ♥ (0 to 3): a higher number wins.
// Four players get 13 cards each. The one with 3♠ starts and plays it. Then everybody beats the cards on the table with more
// of the same kind, or passes and is out until the table is cleared. The last one to play leads again. Out of cards first: first.
// A move is one number: a bit for each card (52 bits fit), and 0 to pass.

export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export const SUITS = ['♠', '♣', '♦', '♥'];
export const SEATS = 4;
export const MOST_PLIES = 220;
const TWO = 12;
const rank = (c) => c >> 2;
const BIT = Array.from({ length: 52 }, (_, i) => 2 ** i);
export const cardsMove = (cards) => cards.reduce((a, c) => a + BIT[c], 0);
export function moveCards(m) {
  const out = [];
  for (let c = 0; c < 52; c++) if (Math.floor(m / BIT[c]) % 2) out.push(c);
  return out;
}

/** The same cards for the same number, on every device. */
function deal(seed) {
  let s = seed >>> 0;
  const roll = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pack = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const k = Math.floor(roll() * (i + 1)); [pack[i], pack[k]] = [pack[k], pack[i]]; }
  return [0, 1, 2, 3].map((p) => pack.slice(p * 13, p * 13 + 13).sort((a, b) => a - b));
}
export function newCards(seed = 1) {
  const h = deal(seed);
  return { h, turn: h.findIndex((q) => q.includes(0)), last: null, passed: [false, false, false, false], out: [], n: 0, over: false };
}

/** What these cards (lowest first) are together: { k: 1 to 4 of a kind, 's' a run, 'p' pairs in a row; n; top }, or null. */
export function kindOf(c) {
  const n = c.length;
  if (!n) return null;
  const top = c[n - 1];
  if (rank(c[0]) === rank(top)) return { k: n, n, top };
  if (rank(top) === TWO) return null;
  if (n >= 3) {
    let run = true;
    for (let i = 1; i < n && run; i++) run = rank(c[i]) === rank(c[i - 1]) + 1;
    if (run) return { k: 's', n, top };
  }
  if (n < 6 || n % 2) return null;
  for (let i = 0; i < n; i++) if (rank(c[i]) !== rank(c[0]) + (i >> 1)) return null;
  return { k: 'p', n, top };
}

/** Does `a` beat `b`? The same kind and a higher top card, or a bomb: on a 2, on two of them, or on a smaller bomb. */
export function beats(a, b) {
  if (a.k === b.k && a.n === b.n) return a.top > b.top;
  const long = a.k === 'p' && a.n >= 8;
  if (b.k === 1 && rank(b.top) === TWO) return a.k === 4 || a.k === 'p';
  if (b.k === 2 && rank(b.top) === TWO) return a.k === 4 || long;
  if (b.k === 'p') return (a.k === 4 && b.n === 6) || (a.k === 'p' && a.n > b.n);
  return b.k === 4 && long;
}

function passOn(st) {
  let q = st.turn;
  do q = (q + 1) % SEATS; while (q !== st.last.by && (st.passed[q] || !st.h[q].length));
  if (q === st.last.by) { // nobody else wants to: the table is cleared
    st.last = null;
    st.passed.fill(false);
    while (!st.h[q].length) q = (q + 1) % SEATS;
  }
  st.turn = q;
}

/** Play `m` on `st` itself. False (and nothing changed) when it is not allowed. */
export function cardsPlay(st, m) {
  if (st.over || !Number.isSafeInteger(m) || m < 0 || m >= 2 ** 52) return false;
  if (!m) {
    if (!st.last) return false; // the one who leads plays something
    st.passed[st.turn] = true;
  } else {
    const c = moveCards(m);
    const hand = st.h[st.turn];
    if (!c.every((x) => hand.includes(x))) return false;
    const what = kindOf(c);
    if (!what || (!st.n && c[0] !== 0) || (st.last && !beats(what, st.last))) return false;
    st.h[st.turn] = hand.filter((x) => !c.includes(x));
    st.last = { c, by: st.turn, ...what };
    if (!st.h[st.turn].length) {
      st.out.push(st.turn);
      if (st.out.length === SEATS - 1) { st.out.push([0, 1, 2, 3].find((p) => !st.out.includes(p))); st.over = true; }
    }
  }
  st.n++;
  if (!st.over) passOn(st);
  return true;
}
export const cardsWinner = (st) => (st.over ? st.out[0] : null);

// ---------- what a hand can do ----------

const byRank = (hand) => { const r = Array.from({ length: 13 }, () => []); for (const c of hand) r[rank(c)].push(c); return r; };

/** The plays worth a thought: every kind and height, with the cheapest cards. `last`: what must be beaten, or null. */
export function cardsPlays(hand, last = null, first = false) {
  const r = byRank(hand);
  const out = [];
  const add = (c) => { const what = kindOf(c); if ((!last || beats(what, last)) && (!first || c[0] === 0)) out.push({ c, ...what }); };
  for (let i = 0; i < 13; i++) {
    const q = r[i];
    for (let k = 0; k < q.length; k++) { add([q[k]]); if (k) add([q[0], q[k]]); }
    if (q.length >= 3) add([q[0], q[1], q.at(-1)]);
    if (q.length === 4) add([...q]);
  }
  if (last && typeof last.k === 'number' && rank(last.top) !== TWO && last.k !== 4) return out; // only the same kind helps
  for (let a = 0; a < 10; a++) {
    for (let b = a; b < TWO && r[b].length; b++) {
      if (b - a < 2) continue;
      if (last?.k === 's' && last.n !== b - a + 1) continue;
      const run = r.slice(a, b).map((q) => q[0]);
      for (const c of new Set([r[b][0], r[b].at(-1)])) add([...run, c]);
    }
    for (let b = a; b < TWO && r[b].length >= 2; b++) if (b - a >= 2) add([...r.slice(a, b).flatMap((q) => [q[0], q[1]]), r[b][0], r[b].at(-1)]);
  }
  return out;
}

const known = new WeakMap(); // a hand is never changed in place, so its plays are found once
/** A hand in as few plays as it can: runs first or sets first, whichever leaves fewer. */
export function groups(hand) {
  let g = known.get(hand);
  if (!g) known.set(hand, g = split(hand));
  return g;
}
function split(hand) {
  const cut = (runsFirst) => {
    const r = byRank(hand);
    const out = [];
    const take = (c) => { out.push({ c, ...kindOf(c) }); for (const x of c) r[rank(x)].splice(r[rank(x)].indexOf(x), 1); };
    for (let i = 0; i < 13; i++) if (r[i].length === 4) take([...r[i]]);
    for (let a = 0; a < 10; a++) { let b = a; while (b < TWO && r[b].length >= 2) b++; if (b - a >= 3) take(r.slice(a, b).flatMap((q) => [q[0], q[1]])); }
    const runs = () => {
      for (let a = 0; a < 10; a++) {
        for (;;) {
          let b = a;
          while (b < TWO && r[b].length && (runsFirst || r[b].length === 1)) b++;
          if (b - a < 3) break;
          take(r.slice(a, b).map((q) => q[0]));
        }
      }
    };
    runs();
    for (let i = 0; i < 13; i++) if (r[i].length) take([...r[i]]);
    return out;
  };
  const a = cut(true);
  const b = cut(false);
  return a.length < b.length ? a : b;
}

// ---------- the computer ----------

const fewest = (st) => { let n = 13; for (let p = 0; p < SEATS; p++) if (p !== st.turn && st.h[p].length) n = Math.min(n, st.h[p].length); return n; };

/** A sensible move, quick to find: keep what belongs together, and the 2s for later. */
function plain(st) {
  const hand = st.h[st.turn];
  const g = groups(hand);
  const danger = fewest(st);
  if (!st.last) {
    let lead = null;
    for (const q of g) {
      if (!st.n && q.c[0] !== 0) continue;
      const cost = q.top - q.n * 5 + (rank(q.top) === TWO || q.k === 4 || q.k === 'p' ? 80 : 0) + (danger === 1 && q.n === 1 ? 40 - q.top : 0);
      if (!lead || cost < lead.cost) lead = { cost, c: q.c };
    }
    return lead.c;
  }
  let best = null;
  for (const q of g) if (beats(q, st.last) && (!best || q.top < best.top)) best = q;
  const late = danger <= 4 || hand.length <= 5 || g.length <= 3;
  if (best && (late || rank(best.top) !== TWO || rank(st.last.top) >= 11)) return best.c;
  if (late || (st.last.n === 1 && rank(st.last.top) >= 9)) { // break something up for it
    const all = cardsPlays(hand, st.last);
    if (all.length && (danger <= 3 || all[0].n === 1)) return all.at(danger <= 2 ? -1 : 0).c;
  }
  return best && late ? best.c : [];
}

/** Hands the others could have: everything we have not seen, dealt again. */
function guess(st, seen, roll) {
  const mine = st.h[st.turn];
  const rest = [];
  for (let c = 0; c < 52; c++) if (!seen.has(c) && !mine.includes(c)) rest.push(c);
  for (let i = rest.length - 1; i > 0; i--) { const k = Math.floor(roll() * (i + 1)); const t = rest[i]; rest[i] = rest[k]; rest[k] = t; }
  let at = 0;
  return st.h.map((h, p) => (p === st.turn ? mine : rest.slice(at, (at += h.length)).sort((a, b) => a - b)));
}

export const CARDS_LOOK = { tries: 9, deals: 30 };
/**
 * A computer of `level` 0, 1 or 2 thinks, a little at a time: it hands over its best move so far after every small step, so the
 * caller can spread the work over frames. It never looks into the others' hands. `moves`: the game so far, for the cards gone.
 */
export function* cardsPonder(st, level, roll = Math.random, moves = []) {
  const hand = st.h[st.turn];
  if (level === 0) {
    const all = cardsPlays(hand, st.last, !st.n);
    if (!all.length || (st.last && roll() < 0.3)) return st.last ? 0 : cardsMove([hand[0]]);
    return cardsMove(all[Math.floor(roll() * roll() * all.length)].c);
  }
  const easy = plain(st);
  if (level === 1) return cardsMove(easy);
  const me = st.turn;
  const tries = [easy];
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  if (st.last && easy.length) tries.push([]);
  const all = cardsPlays(hand, st.last, !st.n).sort((a, b) => b.n * 6 - b.top - (a.n * 6 - a.top));
  const own = groups(hand).map((q) => q.c);
  for (const c of [...all.filter((q) => own.some((o) => same(o, q.c))), ...all].map((q) => q.c)) if (tries.length < CARDS_LOOK.tries && !tries.some((t) => same(t, c))) tries.push(c);
  if (tries.length === 1) return cardsMove(easy);
  const score = tries.map(() => 0);
  const seen = new Set(moves.flatMap(moveCards));
  let best = cardsMove(easy);
  for (let d = 0; d < CARDS_LOOK.deals; d++) {
    const h = guess(st, seen, roll);
    for (let i = 0; i < tries.length; i++) {
      const g = { h: [...h], turn: me, last: st.last, passed: [...st.passed], out: [...st.out], n: st.n, over: false };
      cardsPlay(g, cardsMove(tries[i]));
      for (let k = 0; k < 90 && !g.over && g.h[me].length; k++) cardsPlay(g, cardsMove(plain(g)));
      const place = g.out.indexOf(me);
      score[i] += place === 0 ? 5 : place === 1 ? 2.5 : place === 2 ? 1 : 0;
      yield best;
    }
    best = cardsMove(tries[score.indexOf(Math.max(...score))]); // only after a whole deal: every try had the same cards
  }
  return best;
}
/** The same in one go. */
export function cardsThink(...what) {
  const job = cardsPonder(...what);
  for (;;) { const r = job.next(); if (r.done) return r.value; }
}
