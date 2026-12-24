// V_104: the stories: every path of every story from an empty save, saves, and the places the endings leave.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/world3d-story-logic.js?v=116';
import { STORY_PROPS } from '../js/world3d-story-props.js?v=116';
import * as N from '../js/world3d-neighbours-logic.js?v=116';
import * as L from '../js/world3d-logic.js?v=116';
import { albumEntry } from '../js/world3d-album-logic.js?v=116';
import { doorPoint } from '../js/world3d-city-logic.js?v=116';
import { nearestRoadPoint } from '../js/world3d-gps-logic.js?v=116';
import { PLACES, menuOf } from '../js/world3d-kitchen-logic.js?v=116';
import { SONGS } from '../js/world3d-karaoke-logic.js?v=116';
import { GOALS } from '../js/world3d-progress-logic.js?v=116';

const { STORIES, STORY, ENDINGS } = T;
const whatOf = (step) => (step.do === 'photo' ? ['landmark', step.place] : step.do === 'cook' ? step.place : null);
/** Save and load after every single thing: a reload in the middle goes on there. */
const reload = (b) => T.cleanStoryBook(JSON.parse(JSON.stringify(T.packStoryBook(b))));

/** Plays on from `book` with the choices in `picks`; where they run out it returns how many options there are. */
function play(id, picks) {
  let book = T.createStoryBook();
  assert.ok(T.begin(book, id));
  const left = [...picks];
  const seen = [];
  for (let guard = 0; guard < 60; guard++) {
    book = reload(book);
    const a = T.activeStep(book);
    if (!a) return { book, seen };
    const { step } = a;
    if (step.do !== 'talk') {
      assert.equal(T.answer(book, 0), null, 'a job is not a talk');
      assert.equal(T.tell(book, 'nothing'), null);
      const r = T.tell(book, step.do, whatOf(step));
      assert.ok(r, `${id}: ${step.do} counts`);
      assert.equal(r.done, r.n === r.of);
      if (r.done) assert.ok(r.words.length > 10);
      continue;
    }
    const lines = T.linesOf(step, book.sets.get(id));
    assert.ok(lines.length >= 1 && lines.length <= STORY.maxLines, `${id}: ${lines.length} lines before you do something`);
    for (const l of lines) assert.ok(l.length <= STORY.lineMax, `${l.length}: ${l}`);
    if (!step.choice) { assert.deepEqual(T.answer(book), { reply: '', end: null, first: false, fresh: false }); continue; }
    if (!left.length) return { options: step.choice.length };
    assert.equal(T.answer(book, -1), null, 'a question wants an answer');
    assert.equal(T.answer(book, 9), null);
    const r = T.answer(book, left.shift());
    assert.ok(r.reply.length > 5 && r.reply.length <= STORY.lineMax);
    seen.push(r);
  }
  assert.fail(`${id} never ends`);
}

test('v104: every path of every story ends, both ways, with a reload after every step', () => {
  for (const s of STORIES) {
    const ends = new Set();
    const queue = [[]];
    let paths = 0;
    while (queue.length) {
      const picks = queue.shift();
      const r = play(s.id, picks);
      if (r.options) { for (let i = 0; i < r.options; i++) queue.push([...picks, i]); continue; }
      paths += 1;
      const last = r.seen.at(-1);
      ends.add(last.end);
      assert.ok(T.hasEnding(r.book, last.end) && last.first && last.fresh);
      assert.equal(r.book.runs.size, 0);
      assert.equal(T.lastTalk(r.book, s.id).lines.at(-1), last.reply);
    }
    assert.ok(paths >= 2, s.id);
    assert.deepEqual([...ends].sort(), [`${s.id}-a`, `${s.id}-b`]);
  }
});

test('v104: four stories by four neighbours, 5 to 9 steps, every step can be done by anyone', () => {
  assert.equal(STORIES.length, 4);
  assert.equal(new Set(STORIES.map((s) => s.resident)).size, 4);
  for (const s of STORIES) {
    assert.ok(s.steps.length >= 5 && s.steps.length <= 9, `${s.id}: ${s.steps.length}`);
    assert.equal(s.steps[0].do, 'talk');
    assert.equal(s.steps[0].who, s.resident, 'the one who asks tells the start');
    assert.ok(!s.steps[0].choice, 'yes and later are the same for all');
    assert.equal(s.steps.at(-1).who, s.resident);
    assert.deepEqual(s.steps.at(-1).choice.map((c) => c.end), ['a', 'b']);
    s.steps.forEach((p, i) => {
      if (i) assert.ok(p.goal && p.goal.length <= 44, `${s.id} ${i}: ${p.goal}`);
      if (p.who) assert.ok(N.neighbourById(p.who), p.who);
      if (p.do !== 'talk') assert.ok(p.done, `${s.id} ${i} says what happened`);
      if (p.do === 'dish') assert.ok(doorPoint(L.BUILDINGS.find((b) => b.id === p.from)));
      if (p.do === 'photo') assert.equal(albumEntry(p.place).kind, 'place');
      if (p.do === 'cook') assert.ok(PLACES.some((k) => k.id === p.place) && menuOf(p.place, false).length);
      if (p.do === 'find') assert.ok(!L.isWaterPoint(...p.at) && !L.resolveBuildingCollisions(...p.at, 1, L.BUILDINGS, 0, { solidEnterable: true }).hit);
      if (p.do === 'ride') {
        const to = typeof p.to === 'string' ? doorPoint(L.BUILDINGS.find((b) => b.id === p.to)) : { x: p.to[0], z: p.to[1] };
        const stop = nearestRoadPoint(to.x, to.z);
        assert.ok(Math.hypot(stop.x - to.x, stop.z - to.z) < 25);
        const k = Math.min(1, STORY.kerbM / Math.hypot(stop.x - to.x, stop.z - to.z));
        const kerb = [stop.x + (to.x - stop.x) * k, stop.z + (to.z - stop.z) * k];
        assert.equal(L.resolveBuildingCollisions(...kerb, 0.5, L.BUILDINGS, 0, { solidEnterable: true }).hit, false, `${s.id}: they wait outside`);
        assert.ok(Math.hypot(nearestRoadPoint(...kerb).x - kerb[0], nearestRoadPoint(...kerb).z - kerb[1]) > 9, `${s.id}: and off the road`);
        for (const [x, z] of N.neighbourById(p.who).at) assert.ok(Math.hypot(stop.x - x, stop.z - z) >= 45, `${s.id}: a real ride from ${x},${z}`);
        assert.ok(s.steps[i + 1].stay && s.steps[i + 1].who === p.who, 'they wait for you where you stopped');
      }
      // A line that asks for a flag needs an option before it that sets it, and there is always one to say.
      const flags = s.steps.slice(0, i).flatMap((q) => (q.choice || []).map((c) => c.set).filter(Boolean));
      const asked = (p.say || []).filter((l) => l.if).map((l) => l.if);
      if (asked.length) assert.deepEqual([...asked].sort(), [...flags].sort());
    });
  }
});

test('v104: only the story you are in moves, and the right picture or kitchen counts', () => {
  const b = T.createStoryBook();
  assert.equal(T.tell(b, 'fish'), null);
  T.begin(b, 'nha');
  assert.equal(T.tell(b, 'photo', ['landmark']), null);
  assert.ok(T.tell(b, 'photo', ['ben-thanh']).done);
  T.begin(b, 'pho');
  assert.equal(b.on, 'pho');
  assert.equal(b.runs.get('nha').step, 2, 'the other one waits');
  for (let i = 0; i < 3; i++) T.answer(b, 0);
  assert.equal(T.tell(b, 'cook', 'cafe'), null);
  assert.deepEqual([1, 2, 3].map(() => T.tell(b, 'cook', 'pho').done), [false, false, true]);
  assert.ok(T.begin(b, 'nha'));
  assert.equal(T.activeStep(b).run.step, 2, 'and goes on where it was');
  assert.equal(T.begin(b, 'nothing'), false);
});

test('v104: play again for the other ending: both stay, only a new one is fresh', () => {
  const b = T.createStoryBook();
  const run = (end) => { T.begin(b, 'hat'); T.tell(b, 'dish'); T.answer(b, 0); T.tell(b, 'sing'); T.tell(b, 'ride'); return T.answer(b, end); };
  assert.deepEqual([run(0), run(0), run(1), run(0)].map((r) => [r.end, r.first, r.fresh]), [['hat-a', true, true], ['hat-a', false, false], ['hat-b', false, true], ['hat-a', false, false]]);
  assert.equal(T.endCount(b), 2);
  assert.equal(T.canOffer(b, 'diem-quynh'), false);
  assert.equal(T.canOffer(b, 'thao-my'), true);
  assert.equal(T.canOffer(b, 'kim-chi'), false);
  assert.deepEqual(reload(b).ends.get('hat'), ['b', 'a'], 'the last one seen stays last');
});

test('v104: a broken save never breaks a story', () => {
  for (const bad of [null, 5, 'x', [], { on: '__proto__', runs: { __proto__: { step: 3 }, pho: { step: 99, n: -4 }, nha: 7, hat: { step: '2' }, meo: { step: 0 } }, ends: { pho: ['z', 'a', 'a'], nha: 'ab', constructor: ['a'] }, sets: { pho: ['ban', 'mat', 3], hat: {} } }]) {
    const b = T.cleanStoryBook(bad);
    assert.equal(b.on, null);
    for (const [id, r] of b.runs) { const s = T.storyById(id); assert.ok(s.steps[r.step] && r.step >= 1 && r.n >= 0); }
  }
  const b = T.cleanStoryBook({ on: 'pho', runs: { pho: { step: 99, n: 2.5 } }, ends: { pho: ['z', 'a', 'a'] }, sets: { pho: ['ban', 'mat', 3] } });
  assert.deepEqual([T.activeStep(b).run, b.ends.get('pho'), b.sets.get('pho')], [{ step: 5, n: 0 }, ['a'], ['ban']]);
});

test('v104: what the endings leave stands on free ground, apart from doors, and has its things', () => {
  assert.deepEqual(ENDINGS.map((e) => e.id).sort(), STORIES.flatMap((s) => [`${s.id}-a`, `${s.id}-b`]).sort());
  const at = [...ENDINGS.map((e) => [...e.at, e.r, e.id]), [...T.TREE.at, T.TREE.r, 'tree']];
  for (const [x, z, r, id] of at) {
    assert.ok(STORY_PROPS[id].length > 8 && STORY_PROPS[id].length < 140, id);
    assert.ok(!L.isWaterPoint(x, z), id);
    assert.equal(L.resolveBuildingCollisions(x, z, 1.2, L.BUILDINGS, 0, { solidEnterable: true }).hit, false, `${id} is not in a wall`);
    for (const [x2, z2, r2, id2] of at) if (id !== id2) assert.ok(Math.hypot(x - x2, z - z2) >= r + r2, `${id} and ${id2}`);
  }
  for (const e of ENDINGS) {
    assert.ok(e.say.length && e.told && e.verb, e.id);
    assert.equal(L.findNearestDoorBuilding(...e.at, 0)?.id, undefined, `${e.id} is at a door`);
    assert.equal(L.findNearestShop(...e.at, 0)?.id, undefined, `${e.id} is at a shop`);
    if (e.act === 'song') {
      const [x, z] = N.neighbourById('diem-quynh').at[e.part];
      assert.ok(Math.hypot(x - e.at[0], z - e.at[1]) < 5, 'the singer stands in front of it');
      assert.ok(SONGS.some((s) => s.id === e.song));
    }
  }
});

test('v104: points from a story and the two goals', () => {
  const b = N.createNeighbourBook();
  N.befriend(b, 'thao-my', STORY.points);
  N.befriend(b, 'nobody', 5);
  assert.equal(N.pointsOf(b, 'thao-my'), 5);
  assert.equal(b.pts.size, 1);
  for (const id of ['stories', 'endings']) assert.ok(GOALS.find((g) => g.id === id));
  assert.equal(GOALS.find((g) => g.id === 'endings').steps.at(-1), ENDINGS.length);
});
