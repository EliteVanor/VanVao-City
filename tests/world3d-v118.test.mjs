// V_118: the sidewalk tables: the rules of ô ăn quan and caro, the computer players, saves, undo and two friends at one table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOTAL, YOUNG, newOaq, oaqMove, oaqMoves, oaqPlay, oaqWinner, onBoard } from '../js/world3d-oanquan-logic.js?v=120';
import { CARO_LOOK, SIDE, caroPlay, caroThink, caroWinner, newCaro } from '../js/world3d-caro-logic.js?v=120';
import { GAMES, LEVELS, TABLE, TableHost, cleanTableMsg, cleanTables, newSolo, packTables, replay, seatOf, tablePay, undoSolo } from '../js/world3d-tables-logic.js?v=120';

/** The same luck every run. */
const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const at = (x, y) => y * SIDE + x;

test('V_118: ô ăn quan: five stones in a square, sown one by one, taken from behind an empty square', () => {
  const st = newOaq();
  assert.equal(onBoard(st), TOTAL);
  assert.deepEqual(oaqMoves(st).length, 10, 'five squares, two ways');
  const steps = [];
  assert.ok(oaqPlay(st, oaqMove(2, true), steps));
  assert.equal(steps[0].k, 'take');
  assert.equal(steps[0].n, 5);
  assert.equal(steps.filter((s) => s.k === 'drop').length % 5, 0);
  assert.equal(st.turn, 1);
  assert.equal(onBoard(st) + st.s[0] + st.s[1], TOTAL);
  assert.equal(oaqPlay(st, oaqMove(2, true)), false, 'not your row');
});

test('V_118: ô ăn quan: a young big stone (under five small ones) is not taken yet', () => {
  for (const [small, takes] of [[YOUNG - 1, false], [YOUNG, true]]) {
    const st = newOaq();
    st.b = [0, 0, 1, 0, 0, small, 1, 1, 1, 1, 1, 0]; // one stone from 2 to 3, then 4 is empty and the big 5 is behind it
    oaqPlay(st, oaqMove(2, true));
    assert.equal(st.q[0] === 0, takes, `${small} small ones`);
  }
});

test('V_118: ô ăn quan: 1,000 games of the computer end within the rules and never lose a stone', () => {
  const roll = dice(5);
  const g = GAMES.get('oaq');
  for (let n = 0; n < 1000; n++) {
    const st = newOaq();
    const moves = [];
    while (!st.over) {
      const m = n % 20 ? oaqMoves(st)[Math.floor(roll() * oaqMoves(st).length)] : g.think(st, moves.length % 2, roll);
      assert.ok(g.play(st, m), 'a move from the list is allowed');
      moves.push(m);
      assert.equal(onBoard(st) + st.s[0] + st.s[1], TOTAL);
      assert.ok(st.b.every((v) => v >= 0));
    }
    assert.ok([-1, 0, 1].includes(oaqWinner(st)));
    if (n % 100 === 0) assert.deepEqual(replay('oaq', moves), st, 'the list of moves is the whole game');
  }
});

test('V_118: caro: five in a row wins, across, down and on both slants', () => {
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const st = newCaro();
    for (let k = 0; k < 5; k++) {
      assert.equal(st.over, false);
      assert.ok(caroPlay(st, at(5 + dx * k, 7 + dy * k)));
      if (k < 4) assert.ok(caroPlay(st, at(k * 2, 0)));
    }
    assert.equal(st.over, true);
    assert.equal(caroWinner(st), 0);
    assert.equal(st.line.length, 5);
    assert.equal(caroPlay(st, at(14, 14)), false, 'over is over');
  }
  const st = newCaro();
  caroPlay(st, 0);
  assert.equal(caroPlay(st, 0), false, 'the square is taken');
});

test('V_118: caro: 1,000 random games and 60 of the computer end within the rules', () => {
  const roll = dice(9);
  for (let n = 0; n < 1060; n++) {
    const st = newCaro();
    while (!st.over) {
      let m;
      if (n < 1000) do m = Math.floor(roll() * SIDE * SIDE); while (st.c[m]);
      else m = caroThink(st, n % 2, roll);
      assert.ok(caroPlay(st, m));
    }
    assert.ok([-1, 0, 1].includes(caroWinner(st)));
  }
});

test('V_118: caro: every level but the first stops four in a row and takes a win', () => {
  for (const level of [1, 2]) {
    const st = newCaro();
    for (const m of [at(5, 7), at(4, 7), at(6, 7), at(6, 8), at(7, 7), at(10, 10), at(8, 7)]) caroPlay(st, m);
    assert.equal(caroThink(st, level, dice(1)), at(9, 7), `level ${level} blocks`);
    caroPlay(st, at(0, 0));
    assert.equal(caroThink(st, level, dice(1)), at(9, 7), `level ${level} wins`);
  }
});

test('V_118: the hard player beats the easy one in four of five games, and never looks at too many boards', () => {
  for (const [id, games] of [['oaq', 20], ['caro', 10]]) {
    const g = GAMES.get(id);
    const roll = dice(77);
    let won = 0;
    for (let n = 0; n < games; n++) {
      const st = g.start();
      const hard = n % 2;
      while (!st.over) g.play(st, g.think(st, st.turn === hard ? 2 : 0, roll));
      if (g.winner(st) === hard) won++;
    }
    assert.ok(won >= games * 0.8, `${id}: ${won} of ${games}`);
  }
  assert.ok(CARO_LOOK.boards <= 1000);
});

test('V_118: undo takes back your move and the answer to it', () => {
  const solo = newSolo('caro', 1, 0);
  assert.equal(undoSolo(solo), false);
  solo.moves.push(at(7, 7), at(8, 8), at(6, 6));
  assert.equal(undoSolo(solo), true, 'the computer is still thinking: only yours');
  assert.deepEqual(solo.moves, [at(7, 7), at(8, 8)]);
  undoSolo(solo);
  assert.deepEqual(solo.moves, []);
  const second = { ...newSolo('caro', 1, 1), moves: [at(7, 7)] };
  assert.equal(undoSolo(second), false, 'the first stone of the computer stays');
});

test('V_118: a saved game comes back, a broken one does not', () => {
  const book = cleanTables(null);
  assert.deepEqual(book.won.get('oaq'), [0, 0, 0]);
  book.solo.set('caro', { ...newSolo('caro', 2, 1), moves: [at(7, 7), at(8, 8)] });
  book.won.get('oaq')[2] = 3;
  const back = cleanTables(JSON.parse(JSON.stringify(packTables(book))));
  assert.deepEqual(back.solo.get('caro').moves, [at(7, 7), at(8, 8)]);
  assert.equal(back.won.get('oaq')[2], 3);
  for (const moves of [[at(7, 7), at(7, 7)], [-1], ['7'], null, Array(400).fill(1)]) {
    assert.equal(cleanTables({ solo: [{ game: 'caro', level: 0, me: 0, moves }] }).solo.size, 0);
  }
  for (const raw of [[], 5, 'x', { solo: 3, won: { oaq: 1 } }, { won: [['oaq', [-3, 'a', 1.5]]] }]) assert.deepEqual(cleanTables(raw).won.get('oaq'), [0, 0, 0]);
});

test('V_118: two friends: the host seats them, checks each move and closes the table', () => {
  const host = new TableHost();
  const [t] = host.hear('a', 'An', cleanTableMsg({ k: 'o', g: 'caro', at: [3.14159, 2] }));
  assert.deepEqual(host.hear('a', 'An', { k: 'm', i: t.i, n: 0, v: 5 }), [], 'nobody sits across yet');
  assert.deepEqual(host.hear('a', 'An', { k: 'j', i: t.i }), [], 'not against yourself');
  assert.equal(host.hear('b', 'Bi', { k: 'j', i: t.i }).length, 1);
  assert.deepEqual(host.hear('c', 'Cu', { k: 'j', i: t.i }), [], 'the table is full');
  assert.equal(seatOf(t, 'a'), 0);
  assert.equal(seatOf(t, 'b'), 1);
  assert.deepEqual(host.hear('b', 'Bi', { k: 'm', i: t.i, n: 0, v: 5 }), [], 'not your turn');
  assert.equal(host.hear('a', 'An', { k: 'm', i: t.i, n: 0, v: at(7, 7) }).length, 1);
  assert.deepEqual(host.hear('b', 'Bi', { k: 'm', i: t.i, n: 1, v: at(7, 7) }), [], 'taken');
  assert.deepEqual(host.hear('b', 'Bi', { k: 'm', i: t.i, n: 0, v: at(8, 8) }), [], 'an old word');
  assert.deepEqual(host.hear('c', 'Cu', { k: 'x', i: t.i }), [], 'somebody else cannot close it');
  assert.deepEqual(host.hear('a', 'An', { k: 'r', i: t.i }), [], 'not over yet');
  for (let k = 1; k < 5; k++) { host.hear('b', 'Bi', { k: 'm', i: t.i, n: k * 2 - 1, v: at(k, 0) }); host.hear('a', 'An', { k: 'm', i: t.i, n: k * 2, v: at(7 + k, 7) }); }
  assert.equal(replay('caro', t.m).over, true);
  assert.equal(host.hear('b', 'Bi', { k: 'r', i: t.i }).length, 1);
  assert.equal(seatOf(t, 'b'), 0, 'the other one starts the next game');
  assert.deepEqual(cleanTableMsg(JSON.parse(JSON.stringify(t))), t, 'what the host says passes the check');
  assert.equal(host.gone('a')[0].x, 0);
  assert.equal(host.tables.size, 0);
});

test('V_118: opening or joining a table gets you up from the last one', () => {
  const host = new TableHost();
  host.hear('a', 'An', { k: 'o', g: 'oaq', at: [0, 0] });
  const out = host.hear('a', 'An', { k: 'o', g: 'caro', at: [0, 0] });
  assert.deepEqual(out.map((t) => t.x), [0, -1]);
  assert.equal(host.tables.size, 1);
});

test('V_118: words that are not in order are dropped', () => {
  const good = { k: 's', i: 1, at: [0, 0], g: 'oaq', f: 0, p: [['a', 'An'], null], m: [], x: -1 };
  assert.ok(cleanTableMsg(good));
  for (const bad of [null, 5, {}, { k: 'o', at: [0], g: 'oaq' }, { k: 'o', at: [0, 1e9], g: 'oaq' }, { k: 'o', at: [0, 0], g: '__proto__' }, { k: 'j' }, { k: 'm', i: 1, n: 0, v: 900 },
    { ...good, m: [99] }, { ...good, m: [0, 0, 0] }, { ...good, p: [null, null] }, { ...good, p: [['a'], null] }, { ...good, f: 2 }, { ...good, x: 7 }, { ...good, g: 'poker' }]) assert.equal(cleanTableMsg(bad), null, JSON.stringify(bad));
  assert.equal(cleanTableMsg({ ...good, p: [['a', 'x'.repeat(200)], null] }).p[0][1].length, TABLE.nameMax);
});

test('V_118: what a game pays: more for a harder one, nothing for one given away', () => {
  assert.equal(tablePay({ won: true, level: 0, plies: 3 }), 0);
  const [a, b, c] = LEVELS.map((_, level) => tablePay({ won: true, level, plies: 30 }));
  assert.ok(a < b && b < c && c <= 100);
  assert.equal(tablePay({ won: null, level: 2, plies: 30 }), TABLE.playedCash);
  assert.ok(tablePay({ won: false, plies: 30 }) > 0);
});
