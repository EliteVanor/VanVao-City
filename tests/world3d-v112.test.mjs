// V_112: Tết. The days by the Vietnamese calendar, the season, the drums, the lion, the words between two dancers, the wishes,
// the customs, midnight, the save, and that the street stands clear of itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../js/world3d-tet-logic.js?v=113';
import * as K from '../js/world3d-karaoke-logic.js?v=113';
import * as C from '../js/world3d-kitchen-logic.js?v=113';
import { festivalOn } from '../js/world3d-festival-logic.js?v=113';
import { NEIGHBOURS } from '../js/world3d-neighbours-logic.js?v=113';
import { TET_BOX, TET_POOLS, envelopePieces, leafPieces, lionCloth, lionHead, lionTail, peachPieces, tetPieces } from '../js/world3d-tet-build.js?v=113';
import { GOALS, STATS } from '../js/world3d-progress-logic.js?v=113';
import { RADIO_STATIONS } from '../js/songs.js?v=113';

const day = (y, m, d) => new Date(y, m - 1, d, 12);

/** The moment of new moon number `k` in ms (UTC). Meeus, Astronomical Algorithms, chapter 49: good to a few minutes. */
function newMoon(k) {
  const t = k / 1236.85;
  const rad = (deg) => (deg * Math.PI) / 180;
  const jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * t * t;
  const e = 1 - 0.002516 * t;
  const m = rad(2.5534 + 29.1053567 * k);
  const mm = rad(201.5643 + 385.81693528 * k + 0.0107582 * t * t);
  const f = rad(160.7108 + 390.67050284 * k - 0.0016118 * t * t);
  const om = rad(124.7746 - 1.56375588 * k);
  const { sin } = Math;
  const add = -0.4072 * sin(mm) + 0.17241 * e * sin(m) + 0.01608 * sin(2 * mm) + 0.01039 * sin(2 * f) + 0.00739 * e * sin(mm - m) - 0.00514 * e * sin(mm + m)
    + 0.00208 * e * e * sin(2 * m) - 0.00111 * sin(mm - 2 * f) - 0.00057 * sin(mm + 2 * f) + 0.00056 * e * sin(2 * mm + m) - 0.00042 * sin(3 * mm)
    + 0.00042 * e * sin(m + 2 * f) + 0.00038 * e * sin(m - 2 * f) - 0.00024 * e * sin(2 * mm - m) - 0.00017 * sin(om);
  return (jde + add - 2440587.5) * 864e5 - 72e3; // from dynamical time to the clock
}
/** Tết is the day, on this clock, of the new moon nearest to 4 February (lập xuân). */
function tetBySky(year, hours) {
  const spring = Date.UTC(year, 1, 4);
  const k0 = Math.round((year + 0.09 - 2000) * 12.3685);
  const near = [k0 - 1, k0, k0 + 1].map(newMoon).sort((a, b) => Math.abs(a - spring) - Math.abs(b - spring))[0];
  const d = new Date(near + hours * 36e5);
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
}

test('V_112: the days of Tết are the new moons on the clock of Hà Nội, not on the clock of Beijing', () => {
  assert.deepEqual(tetBySky(2026, 7), [2026, 2, 17], 'the sky agrees with a Tết that has already been');
  for (const r of T.TET_DAYS) assert.deepEqual([r.year, r.month, r.day], tetBySky(r.year, 7));
  assert.deepEqual(tetBySky(2030, 8), [2030, 2, 3], 'why the browser calendar is not used');
});

test('V_112: two weeks before and after, by itself or by choice, and never when switched off', () => {
  assert.equal(festivalOn(day(2027, 1, 22)), null);
  assert.equal(festivalOn(day(2027, 1, 23)).id, 'tet');
  assert.equal(festivalOn(day(2027, 2, 20)).id, 'tet');
  assert.equal(festivalOn(day(2027, 2, 21)), null);
  assert.equal(festivalOn(day(2028, 1, 26)).id, 'tet');
  assert.equal(festivalOn(day(2029, 2, 13)).id, 'tet');
  assert.equal(festivalOn(day(2027, 2, 6), 'off'), null);
  assert.equal(festivalOn(day(2027, 7, 1), 'tet').id, 'tet');
  assert.equal(festivalOn(day(2027, 2, 6), 'noel').id, 'noel');
  assert.equal(T.tetFor(day(2026, 12, 24)).year, 2027);
  assert.equal(T.tetFor(day(2027, 2, 21)).year, 2028);
  assert.equal(T.tetFor(day(2040, 1, 1)).year, 2030, 'after the table: the last one we know');
  assert.equal(T.tetCount(day(2027, 2, 5)), 'Còn 1 ngày nữa là Tết Đinh Mùi');
  assert.equal(T.tetCount(day(2027, 2, 6)), 'Hôm nay mùng 1 Tết Đinh Mùi');
});

test('V_112: each drum is 8 bars with a word line each, and all three posts get their share', () => {
  const [low, mid] = [55, 62];
  for (const { id, words } of T.DANCES) {
    const s = RADIO_STATIONS[id];
    assert.deepEqual([s.melody.length, s.bass.length, s.chords.length, words.length], [64, 64, 8, 8], id);
    for (const level of Object.keys(K.LEVELS)) {
      const notes = K.chartOf(id, level);
      const by = [0, 1, 2].map((l) => notes.filter((n) => n.lane === l).length);
      assert.ok(Math.min(...by) >= 4, `${id} ${level}: ${by}`);
    }
    // the hard chart plays every drum beat: a low skin is always the left post, a high one the right
    const hard = K.chartOf(id, 'hard');
    const beats = s.melody.filter(Boolean);
    hard.slice(0, beats.length).forEach((n, i) => assert.equal(n.lane, beats[i] === low ? 0 : beats[i] === mid ? 1 : 2, `${id} note ${i}`));
  }
});

test('V_112: a hop lands on the post of the lane, a wrong beat stays, less motion jumps no arc', () => {
  for (const row of [0, 1]) for (const lane of [0, 1, 2]) {
    const { x, y, z } = T.hopAt(1, lane, row, 5);
    const post = T.postAt(lane, row);
    assert.ok(Math.hypot(x - post.x, y - post.y, z - post.z) < 1e-9);
  }
  assert.ok(T.postAt(0, 0).x > T.postAt(2, 0).x, 'left on the screen is +x when you look to +z');
  assert.ok(T.hopAt(0, 2, 0, T.LION.hopS / 2).y > T.postAt(0, 0).y + 0.5, 'over the middle post');
  assert.equal(T.hopAt(0, 2, 0, 0.01, { calm: true }).x, T.postAt(2, 0).x);
  assert.equal(T.hopAt(1, 1, 0, 0.1, { stray: true }).y, T.postAt(1, 0).y);
  assert.ok(Math.abs(T.hopAt(1, 1, 0, 0.1, { stray: true }).x - T.postAt(1, 0).x) < 0.13);
});

test('V_112: only four small messages pass between two dancers', () => {
  for (const m of [{ k: 'in', on: 1 }, { k: 'go', s: 'lan-xom', v: 'hard' }, { k: 'tap', l: 2, h: 0, g: 1 }, { k: 'end', r: 3 }]) assert.deepEqual(T.cleanTetMsg({ ...m, extra: 'x' }), m);
  for (const m of [null, 'in', [], {}, { k: 'go', s: 'noel-chuong', v: 'hard' }, { k: 'go', s: 'lan-xom', v: '__proto__' }, { k: 'tap', l: 3, h: 0 }, { k: 'tap', l: '1', h: 0 }, { k: 'end', r: 99 }, { k: 'end', r: NaN }]) {
    assert.equal(T.cleanTetMsg(m), null, JSON.stringify(m));
  }
});

test('V_112: every neighbour with a name has one wish made for them, among three', () => {
  for (const { id } of NEIGHBOURS) {
    const list = T.wishesFor(id);
    assert.equal(list.length, 3, id);
    assert.equal(new Set(list.map((w) => w.id)).size, 3, id);
    assert.equal(list.filter((w) => w.fit).length, 1, id);
    assert.deepEqual(T.wishesFor(id), list, 'the same every time');
  }
  assert.ok(new Set(NEIGHBOURS.map(({ id }) => T.wishesFor(id).findIndex((w) => w.fit))).size > 1, 'the right one is not always at the same place');
  assert.deepEqual(T.wishesFor('nobody'), []);
});

test('V_112: envelopes, words and customs: once each, and the years do not mix', () => {
  assert.equal(new Set(T.ENVELOPES.map((e) => e.id)).size, 12);
  const [e] = T.ENVELOPES;
  assert.equal(T.envelopeAt(new Set(), e), e);
  assert.equal(T.envelopeAt(new Set([e.id]), e), null);
  assert.equal(T.nextEnvelope(new Set(T.ENVELOPES.map((q) => q.id)), e), null);
  assert.deepEqual(T.wordsFor(new Set(['phuc', 'loc'])).map((w) => w.id), ['tho', 'an', 'tam']);
  assert.equal(T.wordsFor(new Set(T.WORDS.map((w) => w.id))).length, 3);
  const save = T.cleanTet({ year: 2027, found: ['rua', 'rua', 'x', 3], wished: ['tan-loc'], swept: T.LEAVES.map((l) => l.id), words: ['an'], asked: true, wrapped: true, photo: 1, cake: 9, paid: ['quet'] }, 2027);
  assert.deepEqual([[...save.found], save.photo, save.cake], [['rua'], false, 3]);
  assert.deepEqual(T.customsDone(save), ['quet', 'goi', 'chu']);
  const again = T.cleanTet(JSON.parse(JSON.stringify(T.packTet(save))), 2027);
  assert.deepEqual(again, save);
  const next = T.cleanTet(T.packTet(save), 2028);
  assert.deepEqual([[...next.words], next.cake, next.found.size, T.customsDone(next)], [['an'], 3, 0, []]);
  for (const junk of [null, 5, 'x', [], { year: 2027, found: 'rua', words: {} }]) assert.equal(T.cleanTet(junk, 2027).found.size, 0);
  assert.ok(T.CUSTOMS.every((c) => c.how && c.why), 'each custom says how and what for');
});

test('V_112: ten seconds to midnight', () => {
  assert.equal(T.countdown(0.84 - 10.5 / 150, 0.84, 150), 0);
  assert.equal(T.countdown(0.84 - 9.5 / 150, 0.84, 150), 10);
  assert.equal(T.countdown(0.84 - 0.2 / 150, 0.84, 150), 1);
  assert.equal(T.countdown(0.85, 0.84, 150), 0);
});

test('V_112: the cake table: three cakes in the order they are wrapped, stars a real player can reach', () => {
  const [feast] = C.FEASTS;
  assert.deepEqual(C.menuOf('banhchung').find((d) => d.id === 'banh-chung').steps, ['dong', 'nep', 'dau', 'thit', 'dau', 'nep']);
  for (const d of feast.dishes) for (const part of d.steps) assert.ok(feast.tray.includes(part) && C.PARTS.has(part), `${d.id}: ${part}`);
  const seeded = (n) => () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
  const play = ({ tap, look, err, pour }, rand) => {
    const run = C.startShift('banhchung');
    let [wait, cur] = [0, 0];
    while (C.stepShift(run, 1 / 30, rand) !== 'end') {
      wait -= 1 / 30;
      const o = C.orderFor(run, 'me');
      if (!o) continue;
      if (cur !== o.id) { cur = o.id; wait = look; }
      if (wait > 0) continue;
      const want = o.steps[o.at];
      if (want === C.POUR) { C.stepOrder(run, o.id, C.POUR, 'me', rand() < pour ? C.SHIFT.middle : 0); continue; }
      C.stepOrder(run, o.id, rand() < err ? feast.tray.find((p) => p !== want) : want, 'me');
      wait = o.steps[o.at] === C.POUR ? 0.9 : tap;
    }
    return run.points;
  };
  const mean = (hands) => { let sum = 0; for (let i = 1; i <= 20; i++) sum += C.shiftStars(play(hands, seeded(i * 77)), 'banhchung'); return sum / 20; };
  assert.equal(mean({ tap: 0.3, look: 0.4, err: 0, pour: 1 }), 3, 'a perfect cook');
  const most = mean({ tap: 0.85, look: 1.1, err: 0.06, pour: 0.5 });
  assert.ok(most >= 2.2, `most players get there: ${most}`);
  const first = mean({ tap: 2.4, look: 3, err: 0.2, pour: 0.2 });
  assert.ok(first > 0.3 && first < 2, `a slow first try: ${first}`);
});

test('V_112: every animal of the table is built, all pieces are real numbers, one street stays small', () => {
  const shapes = new Set();
  for (const row of T.TET_DAYS) {
    const p = tetPieces(row);
    const all = [...p.solid, ...p.lit, ...p.glow.flat()];
    for (const q of all) assert.ok(q.slice(1, 7).every(Number.isFinite) && q.slice(4, 7).every((n) => n > 0), JSON.stringify(q));
    assert.ok(all.length < 1500, `${all.length} pieces`);
    shapes.add(JSON.stringify(p));
  }
  assert.equal(shapes.size, T.TET_DAYS.length, 'no two years look the same');
  for (const list of [lionHead(), lionTail(), lionCloth(), envelopePieces(), leafPieces(), peachPieces().solid]) {
    assert.ok(list.length);
    for (const q of list) assert.ok(q.slice(1, 7).every(Number.isFinite), JSON.stringify(q));
  }
  for (const [x, z] of TET_POOLS.map((q) => [q[0] ?? q.x, q[1] ?? q.z])) assert.ok(x > TET_BOX[0] && x < TET_BOX[1] && z > TET_BOX[2] && z < TET_BOX[3]);
});

test('V_112: you can walk to the lion, the cakes, the word master and every heap of leaves', () => {
  const free = (p, name) => { for (const s of T.TET_SOLIDS) assert.ok(Math.hypot(s.x - p.x, s.z - p.z) > s.r + 0.45, `${name} stands in ${JSON.stringify(s)}`); };
  free(T.LION.stand, 'dancer');
  free(T.TET.wrapStand, 'cook');
  free(T.TET.masterStand, 'reader');
  const stands = [T.LION.stand, T.TET.wrapStand, T.TET.masterStand];
  for (const a of stands) for (const b of stands) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > a.reach + b.reach, 'F means one thing at each place');
  for (const l of T.LEAVES) assert.ok(T.TET_SOLIDS.every((s) => Math.hypot(s.x - l.x, s.z - l.z) > s.r - T.SWEEP.nearM + 0.8), `leaf ${l.id}`);
});

test('V_112: the book knows Tết, and the street has no motor: it is off for everyone who does not come', () => {
  for (const s of ['tetDances', 'tetStars', 'tetDuos', 'tetCakes', 'tetWishes', 'tetEnvelopes', 'tetWords', 'tetCustoms', 'tetNights']) assert.ok(STATS.has(s), s);
  const goals = GOALS.filter((g) => g.stat.startsWith('tet'));
  assert.equal(goals.length, 8);
  assert.equal(goals.find((g) => g.stat === 'tetEnvelopes').steps.at(-1), T.ENVELOPES.length);
  assert.equal(goals.find((g) => g.stat === 'tetStars').steps.at(-1), K.starsMax('lan'));
  assert.equal(goals.find((g) => g.stat === 'tetCustoms').steps.at(-1), T.CUSTOMS.length);
  assert.equal(goals.find((g) => g.stat === 'tetWords').steps.at(-1), T.WORDS.length);
  assert.equal(goals.find((g) => g.stat === 'tetWishes').steps.at(-1), NEIGHBOURS.length);
  const src = fs.readFileSync(new URL('../js/world3d-tet.js', import.meta.url), 'utf8');
  assert.ok(!/new THREE\.(Point|Spot|Directional)Light/.test(src), 'no real light');
});
