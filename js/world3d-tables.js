// V_118: the sidewalk tables at work: you sit on a plastic stool, open the board, play the computer or a friend in the room.
// Rules: world3d-tables-logic.js. The page side: table-ui.js, which draws `view()`.
import * as audio from './audio.js?v=124';
import { loadJSON, saveJSON } from './storage.js?v=124';
import { earnCash } from './world3d-logic.js?v=124';
import { doorLocked } from './world3d-police-logic.js?v=124';
import { cardsMove, moveCards } from './world3d-cards-logic.js?v=124';
import {
  GAMES, LEVELS, TABLE, TableHost, cleanTables, newSolo, packTables, replay, seatOf, tablePay, undoSolo,
} from './world3d-tables-logic.js?v=124';

const KEY = 'w3d-tables';

export class Tables {
  constructor(world) {
    this.w = world;
    this.book = cleanTables(loadJSON(KEY, null));
    this.host = new TableHost(); // used by the host of the room only
    this.room = new Map(); // table id -> what the host said last
    this.at = null; // the game in front of us: { solo } or { i, t }, with st, before, steps, end
    this.wait = 0;
    this.tellT = 0;
    this.turns = 0; // who starts against the computer: one after the other
  }

  get me() { return this.w.mp?.myId || ''; }
  get online() { return Boolean(this.w.mp?.connected && this.w.remotePlayers.size); }
  /** The table we sit at, or null. */
  get seat() { return this.w.roomSeat?.spot.table || null; }

  // ---------- to the table ----------

  /** F on a stool at a table opens the board. */
  act() {
    if (!this.seat || this.w.party.on) return false;
    this.w.cb.onTable?.('open');
    return true;
  }

  /** From the phone: sit down at the nearest table, or at the one where a friend waits. */
  go(at = null) {
    const w = this.w;
    if (this.seat && !at) return true;
    if (w._deadLock() || w.party.on) return false;
    if (doorLocked(w.wanted?.stars)) {
      w.cb.onToast?.('🚨 Cảnh sát đang truy đuổi, chưa ngồi chơi được! Cắt đuôi trước đã.');
      audio.play('bonk');
      return false;
    }
    const to = at || w.getWorldAnchorPos();
    const taken = (s) => [...w.remotePlayers.values()].some((rp) => Math.hypot((rp.tx ?? rp.x) - s.x, (rp.tz ?? rp.z) - s.z) < 0.6);
    let best = null;
    let far = Infinity;
    for (const s of w._worldSpots) {
      if (!s.table || s.prop?.down) continue;
      const d = Math.hypot(s.x - to.x, s.z - to.z);
      if (d < far && !taken(s)) { best = s; far = d; }
    }
    if (!best) return false;
    if (w.roomSeat) w.standUp();
    w.getOff();
    const out = 0.85;
    w._teleportTo({ x: best.x - Math.sin(best.yaw) * out, y: 0, z: best.z - Math.cos(best.yaw) * out });
    w._nearRoomSpot = best;
    if (!w.roomAction() || !this.seat) return false;
    w.cameraYaw = best.yaw + Math.PI - 0.8; // over the shoulder: you see the board
    w.cameraPitch = 0.5;
    return true;
  }

  // ---------- against the computer ----------

  solo(game, level) {
    const kept = this.book.solo.get(game);
    this._leaveFriend();
    const solo = level === null && kept ? kept : game === 'cards' ? newSolo(game, level ?? 0, 0, Math.floor(Math.random() * 2 ** 32)) : newSolo(game, level ?? 0, this.turns++ % 2);
    this.book.solo.set(game, solo);
    this.at = { solo, game, st: replay(game, solo.moves, solo.seed), before: null, steps: null, end: null };
    this.wait = TABLE.thinkS;
    this._draw();
  }

  undo() {
    const { solo } = this.at || {};
    if (!solo || !undoSolo(solo)) return false;
    Object.assign(this.at, { st: replay(solo.game, solo.moves, solo.seed), before: null, steps: null });
    this._forget();
    this.wait = TABLE.thinkS;
    this._keep();
    audio.play('pop');
    this._draw();
    return true;
  }

  // ---------- with a friend: the host of the room keeps the tables ----------

  invite(game) {
    if (!this.online || !this.seat) return;
    this.at = null;
    this._ask({ k: 'o', g: game, at: [this.seat.x, this.seat.z] });
  }

  join(i) {
    const t = this.room.get(i);
    if (!t || t.p[1] || !this.go({ x: t.at[0], z: t.at[1] })) return false;
    this.at = null;
    this._ask({ k: 'j', i });
    this.w.cb.onTable?.('open');
    return true;
  }

  _ask(m) {
    if (!this.w.mp?.connected) return;
    if (this.w.mp.isHost) this._tell(this.host.hear(this.me, this.w.mp.myName, m));
    else this.w.mp.sendTable(m);
  }

  _tell(tables) {
    for (const t of tables) {
      const m = { ...t, m: [...t.m], p: t.p.map((q) => q && [...q]) };
      this.w.mp?.sendTable(m);
      this._heard(m);
    }
  }

  hear(pid, m) {
    if (this.w.mp.isHost) { if (m.k !== 's') this._tell(this.host.hear(pid, this.w.remotePlayers.get(pid)?.name || 'Bạn chơi', m)); } else if (m.k === 's' && pid === this.w.mp.hostId) this._heard(m);
  }

  _heard(t) {
    const known = this.room.get(t.i);
    const mine = t.p.some((q) => q?.[0] === this.me);
    if (t.x >= 0) this.room.delete(t.i); else this.room.set(t.i, t);
    if (!mine) {
      if (known && t.x < 0 && known.m.length === t.m.length && Boolean(known.p[1]) === Boolean(t.p[1])) return; // told again
      if (!known && t.x < 0 && !t.p[1]) {
        this.w.cb.onToast?.(`${GAMES.get(t.g).icon} ${t.p[0][1]} rủ chơi ${GAMES.get(t.g).name}! Điện thoại > Bản đồ > 🎲 Bàn cờ là vào chung bàn.`);
        audio.play('ding');
      }
      this._draw();
      return;
    }
    if (t.x >= 0) {
      if (this.at?.i !== t.i) return;
      if (t.p[t.x][0] === this.me) this.at = null;
      else if (!this.at.st.over) { this.at.left = true; audio.play('boing'); this._nudge('🪑 Bạn chơi đã rời bàn.'); }
      this.at &&= { ...this.at, closed: true };
      this._draw();
      return;
    }
    const was = this.at?.i === t.i ? this.at : null;
    if (was && t.m.length === was.t.m.length && Boolean(t.p[1]) === Boolean(was.t.p[1])) return; // told again for somebody new
    const at = { i: t.i, t, game: t.g, st: replay(t.g, t.m), before: null, steps: null, end: null };
    if (was && t.m.length === was.t.m.length + 1) { // one more move: show it stone by stone
      at.before = was.st;
      at.steps = [];
      at.st = structuredClone(was.st);
      GAMES.get(t.g).play(at.st, t.m.at(-1), at.steps);
    }
    this.at = at;
    if (t.p[1] && !was?.t.p[1]) { audio.play('ding'); this._nudge(`🎲 ${this._names()[1]} vào bàn rồi!`); }
    if (at.steps) this._after();
    else this._draw();
  }

  /** Words for somebody whose window is shut. */
  _nudge(text) { if (!this.w.cb.onTable?.('shown')) this.w.cb.onToast?.(text); }

  _leaveFriend() {
    if (this.at?.i && !this.at.closed) this._ask({ k: 'x', i: this.at.i });
    if (this.at?.i) this.at = null;
  }

  /** Back to the list of games. A game against the computer is kept. */
  leave() {
    this._leaveFriend();
    this.at = null;
    this._draw();
  }

  /** Somebody new in the room hears of the tables (called for every state of a friend). */
  saw(rp) {
    if (rp.tablesMet) return;
    rp.tablesMet = true;
    if (this.w.mp?.isHost) for (const t of this.host.tables.values()) this.w.mp.sendTable(t);
  }

  gone(pid) {
    if (this.w.mp?.isHost) this._tell(this.host.gone(pid));
  }

  // ---------- moves ----------

  get seatNo() { return this.at?.solo ? this.at.solo.me : this.at?.t ? seatOf(this.at.t, this.me) : -1; }

  /** The player's move. False when it is not allowed (or not their turn). */
  move(v) {
    const at = this.at;
    if (!at || at.closed || at.st.over || at.st.turn !== this.seatNo || (at.t && !at.t.p[1])) return false;
    const next = structuredClone(at.st);
    if (!GAMES.get(at.game).play(next, v)) return false;
    if (at.t) { this._ask({ k: 'm', i: at.i, n: at.t.m.length, v }); return true; }
    this._play(v);
    return true;
  }

  /** V_119: may these cards go on the table now? */
  fits(cards) { return Boolean(this.at) && this.at.st.turn === this.seatNo && GAMES.get(this.at.game).play(structuredClone(this.at.st), cardsMove(cards)); }

  /** V_119: put these cards down, none to pass. */
  put(cards) { return this.move(cardsMove(cards)); }

  /** V_119: what a decent player would do: the cards, or none to pass. */
  hint() { return moveCards(GAMES.get('cards').think(this.at.st, 1)); }

  /** The thought was about the board as it was. */
  _forget() { Object.assign(this.at, { job: null, next: null, done: false }); }

  _play(v) {
    const at = this.at;
    const bomb = at.game === 'cards' && v && at.st.turn === at.solo.me && at.st.last?.top >= 48 && moveCards(v).length > 3;
    at.before = structuredClone(at.st);
    at.steps = [];
    GAMES.get(at.game).play(at.st, v, at.steps);
    at.solo.moves.push(v);
    this._forget();
    if (bomb) { this.w.note('cardsBombs'); audio.play('boom'); }
    this._after();
  }

  /** A move is on the board: wait for the stones, save, and pay when it is over. */
  _after() {
    const at = this.at;
    this.wait = at.st.out?.includes(this.seatNo) ? 0.15 : TABLE.thinkS + at.steps.length * TABLE.stepS; // V_119: out of cards: the others are quick
    if (at.st.over) this._end();
    if (at.solo) this._keep();
    else if (!at.st.over && at.st.turn === this.seatNo) this._nudge(`🎲 Tới lượt bạn ở bàn ${GAMES.get(at.game).name}!`);
    this._draw();
  }

  _end() {
    const { w, at } = this;
    const me = this.seatNo;
    const win = GAMES.get(at.game).winner(at.st);
    const won = win === -1 ? null : win === me;
    const place = at.st.out ? at.st.out.indexOf(me) : null;
    const cash = tablePay({ won, level: at.solo ? at.solo.level : null, plies: at.st.n, place });
    at.end = { won, cash, place };
    if (at.solo) {
      at.solo.moves = [...at.solo.moves];
      this.book.solo.delete(at.game);
      if (won) this.book.won.get(at.game)[at.solo.level]++;
    }
    if (cash) { w.cash = earnCash(w.cash, cash); saveJSON('w3d-cash', w.cash); }
    if (at.st.n < TABLE.minPlies) return;
    w.note('tableGames');
    if (won && at.game === 'oaq') w.note('oaqWins');
    if (won && at.game === 'caro') w.note('caroWins');
    if (won && at.game === 'cards') w.note('cardsWins');
    if (won && at.solo?.level === 2) w.note('tableHard');
    if (at.game === 'oaq') w.note('oaqBest', at.st.s[me]);
    if (at.t) w.note('tableFriends');
    w._emitHud();
  }

  /** Another one, the other side starts. */
  again() {
    const at = this.at;
    if (!at?.st.over) return;
    if (at.solo) { this.turns = 1 - at.solo.me; this.solo(at.game, at.solo.level); } else if (!at.closed) this._ask({ k: 'r', i: at.i });
  }

  _keep() { saveJSON(KEY, packTables({ solo: new Map([...this.book.solo].filter(([, s]) => s.moves.length)), won: this.book.won })); }
  _draw() { this.w.cb.onTable?.('draw'); }

  step(dt) {
    const at = this.at;
    const { mp } = this.w;
    if (mp?.connected && mp.isHost) {
      // V_121: a word said once can get lost, and then a friend waits for a table or a move that never comes.
      this.tellT -= dt;
      if (this.tellT <= 0) { this.tellT = TABLE.tellS; for (const t of this.host.tables.values()) mp.sendTable(t); }
    } else if (!mp?.connected && !at && (this.room.size || this.host.tables.size)) { this.room.clear(); this.host = new TableHost(); }
    if (!at) return;
    if (at.t) {
      if (at.closed) return;
      if (!this.w.mp?.connected) { this.room.clear(); this.host = new TableHost(); Object.assign(at, { left: !at.st.over, closed: true }); this._draw(); } else if (!this.seat) this.leave(); // got up
      return;
    }
    if (at.st.over || at.st.turn === at.solo.me) return;
    this.wait -= dt;
    const g = GAMES.get(at.game);
    // V_120: a long thought is spread over the frames of the wait. Still not done 1.5 s later: the best so far.
    if (g.ponder && !at.done) {
      at.job ||= g.ponder(at.st, at.solo.level, Math.random, at.solo.moves);
      const until = performance.now() + TABLE.workMs;
      do { const r = at.job.next(); at.next = r.value; at.done = r.done; } while (!at.done && performance.now() < until);
      if (!at.done && this.wait > -TABLE.lateS) return;
    }
    if (this.wait > 0) return;
    this._play(at.next ?? g.think(at.st, at.solo.level, Math.random, at.solo.moves));
  }

  // ---------- what the page draws ----------

  _names() {
    const { at } = this;
    if (at.game === 'cards') return ['Bạn', ...LEVELS.map((l) => `${l.icon} ${l.who}`)];
    if (at.solo) return ['Bạn', `${LEVELS[at.solo.level].icon} ${LEVELS[at.solo.level].who}`];
    const other = at.t.p.find((q) => q && q[0] !== this.me);
    return ['Bạn', other ? other[1] : null];
  }

  view() {
    const { at } = this;
    return {
      games: [...GAMES].map(([id, g]) => ({ id, icon: g.icon, name: g.name, how: g.how, friends: g.friends, kept: !this.book.solo.get(id)?.moves.length ? null : id === 'cards' ? 'cả bàn' : LEVELS[this.book.solo.get(id).level].who, won: this.book.won.get(id) })),
      levels: LEVELS,
      friends: this.online,
      waiting: [...this.room.values()].filter((t) => !t.p[1] && t.p[0][0] !== this.me).map((t) => ({ i: t.i, icon: GAMES.get(t.g).icon, text: `${t.p[0][1]} đang chờ: ${GAMES.get(t.g).name}` })),
      stepMs: TABLE.stepS * 1000,
      now: at && {
        game: at.game, name: GAMES.get(at.game).name, icon: GAMES.get(at.game).icon, st: at.st, before: at.before, steps: at.steps, me: this.seatNo, names: this._names(),
        friend: Boolean(at.t), empty: Boolean(at.t && !at.t.p[1]), left: Boolean(at.left), closed: Boolean(at.closed), end: at.end,
        last: (at.solo ? at.solo.moves : at.t.m).at(-1) ?? null, undo: Boolean(at.solo && undoSolo({ ...at.solo, moves: [...at.solo.moves] })), n: at.st.n,
      },
    };
  }
}
