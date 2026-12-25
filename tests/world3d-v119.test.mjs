// V_119: tiến lên: the rules, the computer players, saves; and the numbers in both READMEs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOST_PLIES, RANKS, SEATS, SUITS, beats, cardsMove, cardsPlay, cardsPlays, cardsThink, groups, kindOf, moveCards, newCards } from '../js/world3d-cards-logic.js?v=121';
import { GAMES, LEVELS, TABLE, cleanTableMsg, cleanTables, newSolo, packTables, replay, tablePay, undoSolo } from '../js/world3d-tables-logic.js?v=121';
import { GOALS } from '../js/world3d-progress-logic.js?v=121';

const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const c = (text) => text.split(' ').map((w) => RANKS.indexOf(w.slice(0, -1)) * 4 + SUITS.indexOf(w.at(-1))).sort((a, b) => a - b);
const kind = (text) => kindOf(c(text));
/** A whole game. `levels`: one for each seat. */
function whole(seed, levels, roll) {
  const st = newCards(seed);
  const moves = [];
  while (!st.over) {
    const m = cardsThink(st, levels[st.turn], roll, moves);
    assert.ok(cardsPlay(st, m), `seed ${seed}, ply ${st.n}: ${moveCards(m)}`);
    moves.push(m);
    assert.equal(st.h.flat().length + moves.flatMap(moveCards).length, 52);
  }
  return { st, moves };
}

test('V_119: tiến lên: 52 cards, 13 each, the same for the same number; 3♠ starts and is played', () => {
  const st = newCards(42);
  assert.deepEqual(st.h.flat().sort((a, b) => a - b), Array.from({ length: 52 }, (_, i) => i));
  assert.deepEqual(st, newCards(42));
  assert.notDeepEqual(st.h, newCards(43).h);
  assert.ok(st.h[st.turn].includes(0));
  assert.equal(cardsPlay(st, 0), false, 'the first one cannot pass');
  assert.equal(cardsPlay(st, cardsMove([st.h[st.turn].at(-1)])), false, 'not without 3♠');
  assert.ok(cardsPlay(st, cardsMove([0])));
});

test('V_119: tiến lên: what cards are together', () => {
  assert.deepEqual([kind('7♠').k, kind('7♠ 7♥').k, kind('7♠ 7♣ 7♥').k, kind('2♠ 2♣ 2♦ 2♥').k], [1, 2, 3, 4]);
  assert.equal(kind('10♠ J♥ Q♦ K♣ A♠').k, 's');
  assert.equal(kind('5♠ 5♥ 6♠ 6♣ 7♦ 7♥').k, 'p');
  for (const no of ['3♠ 4♠', 'K♠ A♥ 2♦', '3♠ 3♥ 4♠ 4♥', '3♠ 4♠ 6♠', '3♠ 3♥ 4♠', '5♠ 5♥ 6♠ 6♣ 8♦ 8♥', 'K♠ K♥ A♠ A♣ 2♦ 2♥']) assert.equal(kind(no), null, no);
});

test('V_119: tiến lên: higher of the same kind wins, and bombs chop a 2', () => {
  const yes = [['7♠', '7♣'], ['3♥', '4♠'], ['7♠ 7♥', '9♠ 9♣'], ['4♠ 5♠ 6♠', '4♣ 5♣ 6♥'], ['2♥', '5♠ 5♥ 6♠ 6♣ 7♦ 7♥'], ['2♠', '3♠ 3♣ 3♦ 3♥'], ['2♠ 2♥', '3♠ 3♣ 3♦ 3♥'], ['2♠ 2♥', '5♠ 5♥ 6♠ 6♣ 7♦ 7♥ 8♠ 8♣'], ['5♠ 5♥ 6♠ 6♣ 7♦ 7♥', '3♠ 3♣ 3♦ 3♥'], ['4♠ 4♣ 4♦ 4♥', '5♠ 5♥ 6♠ 6♣ 7♦ 7♥ 8♠ 8♣']];
  for (const [a, b] of yes) { assert.ok(beats(kind(b), kind(a)), `${b} beats ${a}`); assert.ok(!beats(kind(a), kind(b)), `${a} does not beat ${b}`); }
  for (const [a, b] of [['7♠', '9♠ 9♣'], ['7♠ 7♥', '9♠ 9♣ 9♥'], ['4♠ 5♠ 6♠', '7♠ 8♠ 9♠ 10♠'], ['A♥', '3♠ 3♣ 3♦ 3♥'], ['2♠ 2♥', '5♠ 5♥ 6♠ 6♣ 7♦ 7♥']]) assert.ok(!beats(kind(b), kind(a)), `${b} not on ${a}`);
});

test('V_119: tiến lên: who passed waits for the next round, and the last one to play leads', () => {
  const st = newCards(1);
  st.h = [c('3♠ 8♠ K♠'), c('4♠ 5♠'), c('9♠ 6♠ 6♥'), c('7♠ 10♠')];
  st.turn = 0;
  const go = (text) => cardsPlay(st, text ? cardsMove(c(text)) : 0);
  assert.ok(go('3♠') && go('') && go('9♠') && go('10♠') && go('K♠'));
  assert.equal(st.turn, 2, 'player 1 passed and is skipped');
  assert.ok(go('') && go(''));
  assert.deepEqual([st.turn, st.last, st.passed.some(Boolean)], [0, null, false]);
  assert.ok(go('8♠'));
  assert.deepEqual(st.out, [0]);
  assert.ok(go('') && go('') && go(''));
  assert.equal(st.turn, 1, 'the one who is out gives the lead to the next');
});

test('V_119: tiến lên: 1,000 games of the computer end within the rules', () => {
  const roll = dice(4);
  let longest = 0;
  for (let n = 0; n < 1000; n++) {
    const { st, moves } = whole(n, n % 50 ? [0, 1, 1, 0] : [2, 1, 0, 2], roll);
    longest = Math.max(longest, moves.length);
    assert.deepEqual([...st.out].sort(), [0, 1, 2, 3]);
    if (n % 100 === 0) assert.deepEqual(replay('cards', moves, n), st);
  }
  assert.ok(longest <= MOST_PLIES, `${longest}`);
});

test('V_119: tiến lên: the hard player comes first far more often than luck, and sees nobody\'s cards', () => {
  const roll = dice(8);
  let first = 0;
  for (let n = 0; n < 40; n++) {
    const seat = n % SEATS;
    if (whole(500 + n, [0, 1, 2, 3].map((p) => (p === seat ? 2 : 0)), roll).st.out[0] === seat) first++;
  }
  assert.ok(first >= 26, `${first} of 40, luck gives 10`);
  // the others' cards swapped among themselves: the same thought
  const a = newCards(9);
  const b = structuredClone(a);
  const [p, q] = [0, 1, 2, 3].filter((x) => x !== a.turn);
  [b.h[p], b.h[q]] = [b.h[q], b.h[p]];
  assert.equal(cardsThink(a, 2, dice(3), []), cardsThink(b, 2, dice(3), []));
});

test('V_119: tiến lên: a hand splits into plays without losing a card, and every play listed is allowed', () => {
  for (let n = 0; n < 60; n++) {
    const hand = newCards(n).h[0];
    assert.deepEqual(groups(hand).flatMap((g) => g.c).sort((x, y) => x - y), hand);
    for (const last of [null, kind('5♠'), kind('6♠ 6♥'), kind('4♠ 5♠ 6♠'), kind('2♠')]) for (const g of cardsPlays(hand, last)) assert.ok(kindOf(g.c) && (!last || beats(g, last)));
  }
});

test('V_119: undo in a game of four goes back to your last turn; the cards stay the same after a reload', () => {
  const { moves } = whole(7, [1, 1, 1, 1], dice(2));
  const st = GAMES.get('cards').start(7);
  let mine = 0;
  const solo = { ...newSolo('cards', 1, 0, 7), moves: [] };
  for (const m of moves) { if (st.h.some((h) => h.length < 5)) break; if (st.turn === 0) mine = solo.moves.length; GAMES.get('cards').play(st, m); solo.moves.push(m); }
  const back = cleanTables(JSON.parse(JSON.stringify(packTables({ solo: new Map([['cards', solo]]), won: new Map() })))).solo.get('cards');
  assert.deepEqual(back, solo);
  assert.ok(undoSolo(back));
  assert.equal(back.moves.length, mine);
  assert.equal(replay('cards', back.moves, 7).turn, 0);
  assert.equal(cleanTables({ solo: [{ ...solo, seed: 8 }] }).solo.size, 0, 'other cards: the moves do not fit');
});

test('V_119: cards are not a game for two over the network, and second place pays half', () => {
  assert.equal(cleanTableMsg({ k: 'o', g: 'cards', at: [0, 0] }), null);
  assert.equal(cleanTableMsg({ k: 's', i: 1, at: [0, 0], g: 'cards', f: 0, p: [['a', 'An'], null], m: [], x: -1 }), null);
  assert.equal(tablePay({ won: false, level: 2, plies: 40, place: 1 }), LEVELS[2].cash / 2);
  assert.equal(tablePay({ won: false, level: 0, plies: 40, place: 3 }), TABLE.playedCash);
});

test('V_120: every computer player takes the same four things: the moves so far change no thought about a board game', () => {
  for (const id of ['oaq', 'caro']) {
    const g = GAMES.get(id);
    const st = g.start();
    const moves = [];
    for (let k = 0; k < 9 && !st.over; k++) {
      const m = g.think(st, 2, dice(k), moves);
      assert.equal(m, g.think(st, 2, dice(k)), `${id}, move ${k}`);
      g.play(st, m);
      moves.push(m);
    }
    assert.ok(g.think.length <= 3, `${id}: no private setting in the place of the moves`);
  }
});

test('V_120: the hard card player thinks in small steps and always has a move ready', () => {
  const st = Array.from({ length: 200 }, (_, i) => newCards(i)).find((q) => cardsPlays(q.h[q.turn], null, true).length > 5); // 3♠ goes with something
  const job = GAMES.get('cards').ponder(st, 2, dice(1), []);
  let steps = 0;
  for (let r = job.next(); ; r = job.next(), steps++) {
    assert.ok(cardsPlay(structuredClone(st), r.value), 'the best so far is allowed');
    if (r.done) { assert.equal(r.value, cardsThink(st, 2, dice(1), [])); break; }
  }
  assert.ok(steps > 50, `${steps} steps`);
});

test('V_119: both READMEs name the number of goals and steps the book has', () => {
  const goals = GOALS.length;
  const steps = GOALS.reduce((a, g) => a + g.steps.length, 0);
  assert.ok(readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes(`${goals} mục tiêu (${steps} nấc)`));
  assert.ok(readFileSync(new URL('../docs/README.en.md', import.meta.url), 'utf8').includes(`${goals} goals in ${steps} steps`));
});
