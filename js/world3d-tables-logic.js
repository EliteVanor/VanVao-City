// V_118: games at a sidewalk table. One game is the list of its moves: saving it, taking a move back and checking what a friend
// sent are all "play the list again". The rules of each game: world3d-oanquan-logic.js, world3d-caro-logic.js. Pure: no DOM.
import { MAX_PLIES, newOaq, oaqPlay, oaqThink, oaqWinner } from './world3d-oanquan-logic.js?v=124';
import { MOST_PLIES, cardsPlay, cardsPonder, cardsThink, cardsWinner, newCards } from './world3d-cards-logic.js?v=124';
import { CELLS, caroPlay, caroThink, caroWinner, newCaro } from './world3d-caro-logic.js?v=124';

export const TABLE = { thinkS: 0.7, workMs: 8, lateS: 1.5, stepS: 0.17, nearM: 1.2, tellS: 4, friendCash: 80, playedCash: 20, minPlies: 6, nameMax: 24 };
/** Every `think` takes (board, level, roll, moves so far). `ponder` is the same as a generator, for a player who needs longer. */
export const GAMES = new Map([
  ['oaq', { icon: '🪨', name: 'Ô ăn quan', how: 'Rải sỏi, ăn quan', friends: true, start: newOaq, play: oaqPlay, winner: oaqWinner, think: oaqThink, top: 24, most: MAX_PLIES }],
  ['caro', { icon: '❌', name: 'Cờ caro', how: 'Năm quân một hàng là thắng', friends: true, start: newCaro, play: caroPlay, winner: caroWinner, think: caroThink, top: CELLS, most: CELLS }],
  // V_119: four at the table, three of them computers. No friends: the host would see everybody's cards.
  ['cards', { icon: '🃏', name: 'Tiến lên', how: 'Bài miền Nam, bốn người, hết bài trước là nhất', friends: false, start: newCards, play: cardsPlay, winner: cardsWinner, think: cardsThink, ponder: cardsPonder, top: 2 ** 52, most: MOST_PLIES }],
]);
/** Who sits across from you. Real winnings are small: this is a game to rest with. */
export const LEVELS = [
  { name: 'Dễ', icon: '🐣', who: 'Bé Tí', cash: 30 },
  { name: 'Vừa', icon: '🙂', who: 'Cô Bảy', cash: 80 },
  { name: 'Khó', icon: '🧓', who: 'Cụ Phước', cash: 180 },
];

const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/** The board after these moves, or null when one of them is not allowed. `seed`: how the cards were dealt. */
export function replay(game, moves, seed = 1) {
  const g = GAMES.get(game);
  if (!g || !Array.isArray(moves) || moves.length > g.most) return null;
  const st = g.start(seed);
  for (const m of moves) if (int(m, 0, g.top - 1) === null || !g.play(st, m)) return null;
  return st;
}

/** Against the computer: { game, level, me (which player you are, 0 starts a board game), seed, moves }. */
export const newSolo = (game, level, me, seed = 1) => ({ game, level, me, seed, moves: [] });

/** Take back your last move and the answer to it. False when there is none, or the game is over. */
export function undoSolo(solo) {
  const g = GAMES.get(solo.game);
  const st = g.start(solo.seed);
  let mine = -1; // where your last move is in the list
  solo.moves.forEach((m, i) => { if (st.turn === solo.me) mine = i; g.play(st, m); });
  if (mine < 0 || st.over) return false;
  solo.moves.length = mine;
  return true;
}

/** The saved tables, checked by type: a game that is not finished waits for you. */
export function cleanTables(raw) {
  const out = { solo: new Map(), won: new Map() };
  for (const id of GAMES.keys()) {
    const s = Array.isArray(raw?.solo) ? raw.solo.find((q) => q && q.game === id) : null;
    const level = int(s?.level, 0, LEVELS.length - 1);
    const me = int(s?.me, 0, 1);
    const seed = int(s?.seed, 0, 0xffffffff) ?? 1;
    const st = s && level !== null && me !== null ? replay(id, s.moves, seed) : null;
    if (st && !st.over && st.n) out.solo.set(id, { ...newSolo(id, level, me, seed), moves: [...s.moves] });
    const w = Array.isArray(raw?.won) ? raw.won.find((q) => Array.isArray(q) && q[0] === id) : null;
    out.won.set(id, LEVELS.map((_, i) => int(w?.[1]?.[i], 0, 1e6) ?? 0));
  }
  return out;
}
export const packTables = (book) => ({ solo: [...book.solo.values()].filter((s) => s.moves.length).map(({ game, level, me, seed, moves }) => ({ game, level, me, seed, moves })), won: [...book.won] });

// ---------- two friends ----------
// The host of the room keeps every table and checks every move. The others ask ('o' open, 'j' join, 'm' move, 'r' again, 'x' leave)
// and draw what the host says ('s'). A table: { i, at: [x, z], g, f, p: [[id, name], [id, name] or null], m: moves, x }.
// `f`: which of the two starts. `x`: -1, or which of the two left.

const str = (v) => (typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : null);
const place = (at) => (Array.isArray(at) && at.length === 2 && at.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 2000) ? [Math.round(at[0] * 10) / 10, Math.round(at[1] * 10) / 10] : null);

/** Check a word from another player. Null when anything in it is off. */
export function cleanTableMsg(m) {
  if (!m || typeof m !== 'object') return null;
  if (m.k === 'o') { const at = place(m.at); return at && GAMES.get(m.g)?.friends ? { k: 'o', at, g: m.g } : null; }
  const i = int(m.i, 1, 1e6);
  if (i === null) return null;
  if (m.k === 'j' || m.k === 'r' || m.k === 'x') return { k: m.k, i };
  if (m.k === 'm') { const n = int(m.n, 0, CELLS); const v = int(m.v, 0, CELLS - 1); return n === null || v === null ? null : { k: 'm', i, n, v }; }
  if (m.k !== 's' || !GAMES.get(m.g)?.friends || !Array.isArray(m.p) || m.p.length !== 2) return null;
  const at = place(m.at); const f = int(m.f, 0, 1); const x = int(m.x, -1, 1);
  const p = m.p.map((q) => (Array.isArray(q) && str(q[0]) && typeof q[1] === 'string' ? [q[0], q[1].slice(0, TABLE.nameMax)] : null));
  if (!at || f === null || x === null || !p[0] || (m.p[1] !== null && !p[1]) || !replay(m.g, m.m)) return null;
  return { k: 's', i, at, g: m.g, f, p, m: [...m.m], x };
}

/** Which player of the rules (0 starts) somebody is at this table, or -1. */
export const seatOf = (t, id) => { const s = t.p.findIndex((q) => q?.[0] === id); return s < 0 ? -1 : s ^ t.f; };

export class TableHost {
  constructor() { this.tables = new Map(); this.last = 0; }

  of(id) { for (const t of this.tables.values()) if (t.x < 0 && t.p.some((q) => q?.[0] === id)) return t; return null; }

  /** One word of `id`. Returns the tables that changed, to tell everybody. */
  hear(id, name, m) {
    if (m.k === 'o') {
      const out = this.gone(id);
      const t = { k: 's', i: ++this.last, at: m.at, g: m.g, f: 0, p: [[id, String(name).slice(0, TABLE.nameMax)], null], m: [], x: -1 };
      this.tables.set(t.i, t);
      return [...out, t];
    }
    const t = this.tables.get(m.i);
    if (!t || t.x >= 0) return [];
    if (m.k === 'j') {
      if (t.p[1] || t.p[0][0] === id) return [];
      const out = this.gone(id);
      t.p[1] = [id, String(name).slice(0, TABLE.nameMax)];
      return [...out, t];
    }
    const seat = seatOf(t, id);
    if (seat < 0) return [];
    if (m.k === 'x') return this.gone(id);
    if (!t.p[1]) return [];
    const st = replay(t.g, t.m);
    if (m.k === 'r') {
      if (!st.over) return [];
      t.m = [];
      t.f = 1 - t.f;
      return [t];
    }
    if (m.k !== 'm' || st.over || st.turn !== seat || m.n !== t.m.length || !GAMES.get(t.g).play(st, m.v)) return [];
    t.m.push(m.v);
    return [t];
  }

  /** Somebody got up or left the room: their table closes. */
  gone(id) {
    const t = this.of(id);
    if (!t) return [];
    t.x = t.p[0][0] === id ? 0 : 1;
    this.tables.delete(t.i);
    return [t];
  }
}

/** What a finished game pays: `won` true, false or null (a draw). `place` 1 (second of four) pays half. A game given away after a few moves pays nothing. */
export function tablePay({ won, level = null, plies, place = null }) {
  if (plies < TABLE.minPlies) return 0;
  if (won) return level === null ? TABLE.friendCash : LEVELS[level].cash;
  return place === 1 ? Math.max(TABLE.playedCash, Math.round(LEVELS[level].cash / 2)) : TABLE.playedCash;
}
