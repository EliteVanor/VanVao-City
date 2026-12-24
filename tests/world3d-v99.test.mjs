// V_99: the cat choir: carols you can play, stars kept apart from karaoke, and a choir that stands clear of everything else.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../js/world3d-karaoke-logic.js?v=112';
import { CAROLS, CHOIR, CHOIR_SOLIDS, choirPose, choirView } from '../js/world3d-choir-logic.js?v=112';
import { NOEL, NOEL_SOLIDS } from '../js/world3d-festival-logic.js?v=112';
import { choirPieces } from '../js/world3d-festival-build.js?v=112';
import { RADIO_STATIONS } from '../js/songs.js?v=112';
import { getNowPlayingLabel, setRadioStation } from '../js/audio.js?v=112';

test('every carol is 8 full bars, with a chord and a line of words for each, and all three groups sing', () => {
  for (const { id, words } of CAROLS) {
    const s = RADIO_STATIONS[id];
    assert.deepEqual([s.melody.length, s.bass.length, s.chords.length, words.length], [64, 64, 8, 8], id);
    for (const level of Object.keys(K.LEVELS)) {
      const notes = K.chartOf(id, level);
      assert.ok(notes.length >= 24, `${id} ${level}: ${notes.length} notes`);
      const by = [0, 1, 2].map((l) => notes.filter((n) => n.lane === l).length);
      assert.ok(Math.min(...by) >= 4, `${id} ${level}: ${by}`);
    }
    assert.ok(K.songLength(id) < 40);
    assert.equal(K.wordsAt(CAROLS.find((c) => c.id === id), K.KARAOKE.lead + 0.01).text, words[0]);
  }
});

test('a carol sung in time pays its stars once; the choir and the karaoke room count their own stars', () => {
  const run = K.startRun('noel-chuong', 'hard');
  for (const n of run.notes) assert.equal(K.sing(run, n.lane, n.t).mark, 'perfect');
  assert.deepEqual(K.settleSong(run, 0), { ratio: 1, stars: 3, gained: 3, best: 3, cash: 555 });
  assert.equal(K.settleSong(run, 3).cash, 30);
  const { stars } = K.cleanKaraoke({ stars: { 'noel-chuong:hard': 3, 'pop:easy': 2, 'noel-x:easy': 3, 'noel-den:easy': 9 } });
  assert.deepEqual([...stars], [['pop:easy', 2], ['noel-chuong:hard', 3]]);
  assert.deepEqual([K.starsIn('karaoke', stars), K.starsIn('choir', stars), K.starsMax('choir')], [2, 3, 18]);
});

test('the radio never plays a carol by itself', () => {
  setRadioStation('noel-chuong');
  const label = getNowPlayingLabel();
  setRadioStation('pop');
  assert.ok(!/undefined/.test(String(label)));
});

test('the choir stands clear of the rest of the square, and its conductor is not inside anything', () => {
  const others = NOEL_SOLIDS.filter((s) => !CHOIR_SOLIDS.includes(s));
  for (const c of CHOIR_SOLIDS) for (const o of others) assert.ok(Math.hypot(c.x - o.x, c.z - o.z) > c.r + o.r + 0.8, JSON.stringify([c, o]));
  for (const s of NOEL_SOLIDS) assert.ok(Math.hypot(s.x - CHOIR.stand.x, s.z - CHOIR.stand.z) > s.r + 1);
  assert.ok(Math.hypot(CHOIR.stand.x - NOEL.santa.x, CHOIR.stand.z - NOEL.santa.z) > CHOIR.stand.reach + NOEL.santa.reach, 'one word at a time');
});

test('a group jumps for its note, flinches at a wrong one, and is calm for who asked for calm', () => {
  assert.ok(choirPose(0.2, false, false).up > 0.2);
  assert.deepEqual(choirPose(0.2, false, true), { up: 0, tall: 1 });
  assert.deepEqual(choirPose(Infinity, false, false), { up: 0, tall: 1 });
  assert.deepEqual(choirPose(-0.1, false, false), { up: 0, tall: 1 });
  const flinch = choirPose(0.2, true, false);
  assert.ok(flinch.up === 0 && flinch.tall < 1);
  for (const i of [0, 1, 2]) for (const p of choirPieces(i)) assert.ok(p.slice(1, 7).every(Number.isFinite) && Math.hypot(p[1], p[3]) < 1.6, `${p}`);
});

test('the cats show above the panel on a laptop and on a narrow phone, over the conductor and the paper cave', () => {
  for (const [aspect, fov, free] of [[1.6, 58, 0.43], [0.46, 68, 0.41], [2.16, 58, 0.05]]) {
    const { away, ...rest } = choirView({ aspect, fov, free });
    const v = { ...rest, z: CHOIR.z + away };
    const half = Math.tan((fov * Math.PI) / 360);
    /** Where a point lands: x and y from -1 to 1. */
    const see = (x, y, z) => {
      const [dy, dz] = [y - v.y, v.z - z];
      const depth = dz * Math.cos(v.down) - dy * Math.sin(v.down);
      return [x / (depth * half * aspect), (dy * Math.cos(v.down) + dz * Math.sin(v.down)) / (depth * half)];
    };
    const top = see(0, 2.4, CHOIR.z - 0.8)[1];
    const feet = see(0, 0, CHOIR.z + 0.8)[1];
    assert.ok(top < 1, `heads in the picture: ${top}`);
    if (free > 0.3) assert.ok(feet > 1 - 2 * free - 0.06, `feet above the panel: ${feet}, ${aspect}`);
    assert.ok(Math.abs(see(CHOIR.apart + 1.2, 1, CHOIR.z)[0]) <= 1, 'all three groups');
    const head = v.y - ((v.y - 1.2) * (v.z - CHOIR.stand.z)) / (v.z - CHOIR.z);
    assert.ok(head > 2.6, `the line of sight goes over the conductor: ${head}`);
    if (v.z > NOEL.cave.z - 3) assert.ok(v.y > 5, 'over the cave');
  }
});
