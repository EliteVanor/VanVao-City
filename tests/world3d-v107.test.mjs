// V_107: the camera studio (js/world3d-photo-logic.js) and the pose a friend sees.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/world3d-photo-logic.js?v=124';
import { readFileSync } from 'node:fs';
import { GOALS } from '../js/world3d-progress-logic.js?v=124';
import { inPicture, ALBUM_RULES } from '../js/world3d-album-logic.js?v=124';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('V_107: eight poses, each its own, that bend every bone within reason at any time', () => {
  assert.equal(S.POSES.length, 8);
  assert.equal(new Set(S.POSES.map((p) => p.id)).size, 8);
  const shapes = new Set();
  for (const p of S.POSES) {
    for (let t = 0; t < 12; t += 0.13) {
      const at = p.at(t);
      for (const [bone, v] of Object.entries(at)) {
        assert.ok(['armL', 'armR', 'legL', 'legR', 'head', 'body'].includes(bone), bone);
        assert.equal(v.length, 3);
        assert.ok(v.every((n) => Number.isFinite(n) && Math.abs(n) <= Math.PI), `${p.id} ${bone}`);
      }
      assert.ok((at.body?.[0] || 0) > -0.7 && (at.body?.[0] || 0) < 1, 'never under the street');
    }
    shapes.add(JSON.stringify(p.at(0.4)));
  }
  assert.equal(shapes.size, 8);
});

test('V_107: a pose or a frame from a save or a friend is a known one or nothing', () => {
  for (const bad of ['', 'nope', 'constructor', '__proto__', 7, null, undefined, {}, ['dab']]) {
    assert.equal(S.cleanPose(bad), null);
    assert.equal(S.cleanFrame(bad), 'none');
  }
  assert.equal(S.cleanPose('dab'), 'dab');
  assert.equal(S.cleanFrame('tet'), 'tet');
  assert.match(read('js/world3d-mp.js'), /shot: hasSeat \? null : cleanPose\(msg\.shot\)/);
});

test('V_107: only calm people near you join, the nearest first, nobody from a zebra', () => {
  const n = (id, x, more = {}) => ({ id, x, z: 0, ...more });
  const all = [n('far', 40), n('c', 6), n('a', 2), n('zebra', 3, { crossing: true }), n('down', 3, { dead: true }), n('car', 3, { seatedCarId: 'k' }),
    n('angry', 4, { cs: { intent: 'chase' } }), n('b', 4, { cs: { intent: 'calm' } }), n('d', 7), n('e', 8), n('on you', 0.2)];
  assert.deepEqual(S.pickCrowd(all, { x: 0, z: 0 }).map((o) => o.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(S.pickCrowd([], { x: 0, z: 0 }), []);
});

test('V_107: the picture is the middle of the view, wide or tall, never outside it', () => {
  for (const [w, h] of [[1440, 900], [390, 844], [844, 390], [360, 740], [2560, 1080]]) for (const tall of [false, true]) {
    const c = S.cropOf(w, h, tall);
    assert.ok(Math.abs(c.w / c.h - (tall ? 9 / 16 : 16 / 9)) < 1e-9);
    assert.ok(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= w + 1e-6 && c.y + c.h <= h + 1e-6);
    assert.ok(Math.abs(c.w - w) < 1e-6 || Math.abs(c.h - h) < 1e-6, 'as large as it can be');
    // the album finds things with the same rule
    const edge = (c.w / w) * 0.99;
    const rules = { ...ALBUM_RULES, frame: 1, aspect: tall ? 9 / 16 : 16 / 9 };
    assert.equal(Boolean(inPicture({ x: edge, y: 0, z: 0 }, w / h, rules)), true);
    if (c.w < w - 1) assert.equal(inPicture({ x: (c.w / w) * 1.02, y: 0, z: 0 }, w / h, rules), null);
  }
  assert.deepEqual(S.shotSize(false, 1280), { w: 1280, h: 720 });
  assert.deepEqual(S.shotSize(true, 1280), { w: 720, h: 1280 });
});

test('V_107: sliders go there and back, and hold what is typed into them', () => {
  for (let s = 0; s <= 100; s++) assert.equal(S.sliderOfDist(S.distOfSlider(s)), s);
  assert.equal(S.distOfSlider(0), S.STUDIO.minDist);
  assert.ok(Math.abs(S.distOfSlider(100) - S.STUDIO.maxDist) < 1e-9);
  assert.equal(S.cleanDist(NaN), 8.8);
  assert.equal(S.cleanHigh('x'), 0);
  assert.equal(S.cleanHigh(99), S.STUDIO.maxHigh);
});

test('V_107: the self timer beeps once a second and fires once', () => {
  let left = 3; let beeps = 0; let fires = 0; let t = 0;
  while (t < 5) { const r = S.stepTimer(left, 1 / 60); left = r.left; beeps += r.beep; fires += r.fire; t += 1 / 60; }
  assert.equal(beeps, 2);
  assert.equal(fires, 1);
  assert.equal(S.stepTimer(0, 1).fire, false);
});

test('V_107: a clip: mp4 where the browser can, 30 pictures a second, half on a slow device', () => {
  assert.match(S.pickClipType(() => true), /^video\/mp4/);
  assert.match(S.pickClipType((t) => t.startsWith('video/webm')), /^video\/webm/);
  assert.equal(S.pickClipType(() => false), '');
  assert.equal(S.pickClipType(() => { throw new Error('no'); }), '');
  assert.equal(S.pickClipType(undefined), '');
  assert.equal(S.pickClipType(() => true, true), 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'V_124: with sound: AAC, every phone plays it');
  assert.equal(S.pickClipType((t) => !t.includes('mp4a'), true), 'video/mp4');
  assert.match(S.pickClipType((t) => t.startsWith('video/webm'), true), /opus/);
  assert.equal(S.clipExt('video/mp4;codecs=avc1'), 'mp4');
  assert.equal(S.clipExt('video/webm;codecs=vp9'), 'webm');
  const count = (hz, ms) => { let last = 0; let n = 0; for (let i = 1; i <= hz; i++) { const now = (i * 1000) / hz; if (S.clipDue(last, now, ms)) { last = now; n++; } } return n; };
  for (const hz of [60, 120, 144]) { assert.ok(count(hz, 1) >= 28 && count(hz, 1) <= 36, `${hz} Hz: ${count(hz, 1)}`); assert.ok(count(hz, 9) <= 17, `slow at ${hz} Hz: ${count(hz, 9)}`); }
  assert.ok((S.STUDIO.clipBps * S.STUDIO.clipS) / 8 < 12e6, 'under 12 MB');
});

test('V_107: a file name says the city and the time, nothing about you', () => {
  assert.equal(S.fileName('anh', 'jpg', new Date(2026, 11, 24, 9, 5, 7)), 'meowami-anh-20261224-090507.jpg');
});

test('V_107: every photo goal counts something the studio notes', () => {
  const code = read('js/world3d-photo.js') + read('js/world3d-clip.js');
  for (const stat of ['poses', 'frames', 'crowdPics', 'friendPics', 'timerPics', 'clips']) {
    assert.ok(GOALS.some((g) => g.stat === stat), stat);
    assert.ok(code.includes(`note('${stat}'`), stat);
  }
  assert.equal(GOALS.find((g) => g.stat === 'poses').steps.at(-1), S.POSES.length);
  assert.equal(GOALS.find((g) => g.stat === 'frames').steps.at(-1), S.FRAMES.length - 1);
});

test('V_107: recording touches nothing until you record, and the buttons load no world file', () => {
  const clip = read('js/world3d-clip.js');
  assert.match(clip, /frame\(\) \{\s*const on = this\.on;\s*if \(!on \|\| on\.phase === 'end'\) return;/);
  assert.doesNotMatch(read('js/photo-ui.js'), /from '\.\/(world3d|photo-frames)/);
});
