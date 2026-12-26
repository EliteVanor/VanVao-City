// V_84: karaoke.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../js/world3d-karaoke-logic.js?v=125';
import { BGM_STEP_SEC, RADIO_STATIONS } from '../js/songs.js?v=125';

const LEVELS = Object.keys(K.LEVELS);
const each = (fn) => { for (const s of K.SONGS) for (const l of LEVELS) fn(s, l); };
/** Play a whole song: `tap(run, t)` is asked 60 times a second. */
function play(id, level, tap, offset = 0) {
  const run = K.startRun(id, level, offset);
  for (let f = 0; f < K.songLength(id) * 60; f++) { K.passNotes(run, f / 60); tap(run, f / 60, f); }
  return run;
}
/** A singer who is `late` seconds behind, give or take `spread`. */
function singer(late, spread = 0) {
  const done = new Set();
  return (run, t) => run.notes.forEach((n, i) => {
    if (done.has(i) || t < n.t + late + spread * Math.sin(i * 7.3)) return;
    done.add(i);
    K.sing(run, n.lane, t);
  });
}

test('every note on the screen is a note of the song, in its time, on three used lanes', () => {
  each((s, l) => {
    const { melody } = RADIO_STATIONS[s.id];
    const notes = K.chartOf(s.id, l);
    const count = [0, 0, 0];
    for (const n of notes) {
      const step = (n.t - K.KARAOKE.lead) / BGM_STEP_SEC;
      assert.ok(Math.abs(step - Math.round(step)) < 1e-6);
      assert.equal(melody[Math.round(step) % melody.length], n.note);
      count[n.lane]++;
    }
    assert.ok(Math.min(...count) >= notes.length * 0.12, `${s.id} ${l}: ${count}`);
    const rate = notes.length / (K.songLength(s.id) - K.KARAOKE.lead);
    assert.ok(l === 'easy' ? rate < 2.2 : rate < 4.3, `${s.id} ${l}: ${rate.toFixed(1)} notes a second`);
    if (l === 'hard') assert.ok(notes.length > K.chartOf(s.id, 'easy').length, s.id);
  });
});

test('one line of words per bar, and a song lasts about half a minute', () => {
  for (const s of K.SONGS) {
    assert.equal(s.words.length, RADIO_STATIONS[s.id].melody.length / 8);
    assert.ok(K.songLength(s.id) > 25 && K.songLength(s.id) < 40);
    assert.equal(K.wordsAt(s, 0).text, s.words[0]);
    assert.equal(K.wordsAt(s, 0).k, 0);
    assert.equal(K.wordsAt(s, K.KARAOKE.lead + 8.5 * 8 * BGM_STEP_SEC).text, s.words[0], 'second time round');
    assert.equal(K.wordsAt(s, K.songLength(s.id)).text, '');
  }
});

test('stars: in time gives three, a bit off gives some, nothing or drumming gives none', () => {
  each((s, l) => {
    const stars = (tap) => K.starsOf(K.accuracy(play(s.id, l, tap)));
    assert.equal(stars(singer(0)), 3, `${s.id} ${l} in time`);
    const off = K.LEVELS[l].perfect + 0.03;
    assert.equal(stars(singer(off)), 1, `${s.id} ${l} always a bit late`);
    assert.equal(stars(() => {}), 0, 'silence');
    assert.equal(stars((run, t, f) => { if (f % 6 === 0) for (const lane of [0, 1, 2]) K.sing(run, lane, t); }), 0, 'drumming on everything');
    const beat = Math.round(BGM_STEP_SEC * 60);
    assert.ok(stars((run, t, f) => { if (f % beat === 0) for (const lane of [0, 1, 2]) K.sing(run, lane, t); }) <= 1, 'all lanes on every beat');
  });
});

test('a missed note breaks the chain, and a note counts once', () => {
  const run = K.startRun('pop', 'easy');
  const [a, b] = run.notes;
  assert.equal(K.sing(run, a.lane, a.t).mark, 'perfect');
  assert.equal(K.sing(run, a.lane, a.t + 0.01).mark, 'stray', 'the same note again');
  assert.equal(run.combo, 0);
  assert.equal(K.passNotes(run, b.t + 0.3), 1);
  assert.equal(run.marks[1], 'miss');
});

test('a phone with a slow speaker: after a few songs the game fits the player', () => {
  let offset = 0;
  const first = play('meo', 'hard', singer(0.12, 0.01));
  for (let i = 0; i < 4; i++) offset = K.nextOffset(play('meo', 'hard', singer(0.12, 0.01), offset));
  assert.ok(Math.abs(offset - 0.12) < 0.03, `offset ${offset}`);
  assert.ok(K.accuracy(first) < 0.75);
  assert.equal(K.starsOf(K.accuracy(play('meo', 'hard', singer(0.12, 0.01), offset))), 3);
  assert.equal(K.nextOffset(K.startRun('meo', 'hard', 0.05)), 0.05, 'silence teaches nothing');
});

test('each star pays once, and junk in a save is dropped', () => {
  const run = play('pop', 'hard', singer(0));
  assert.deepEqual([K.settleSong(run, 0).cash, K.settleSong(run, 2).cash, K.settleSong(run, 3).cash], [615, 265, 90]);
  assert.equal(K.settleSong(play('pop', 'hard', () => {}), 0).cash, 0);
  assert.equal(K.settleSong(play('pop', 'hard', () => {}), 2).best, 2, 'a bad go takes nothing away');
  for (const junk of [null, 3, 'x', [], { stars: 5 }, { stars: { 'pop:easy': 9, 'pop:hard': '3', __proto__: { 'meo:easy': 3 } }, offset: 'x' }]) {
    const c = K.cleanKaraoke(junk);
    assert.equal(c.stars.size, 0);
    assert.equal(c.offset, 0);
  }
  assert.equal(K.cleanKaraoke({ stars: { 'pop:easy': 2 }, offset: 9 }).offset, K.KARAOKE.offset.max);
  assert.equal(K.starsMax('karaoke'), 18);
});
