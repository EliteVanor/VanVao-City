// V_73: the photo album (js/world3d-album-logic.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALBUM, albumEntry, albumMatches, cleanAlbum, inPicture, RAINBOW_ARC } from '../js/world3d-album-logic.js?v=109';
import { GOALS } from '../js/world3d-progress-logic.js?v=109';
import { DISTRICTS, WORLD } from '../js/world3d-logic.js?v=109';
import { NPC_JOBS } from '../js/world3d-city-logic.js?v=109';
import {
  TALK, ownsUmbrella, pickLine, rainPace, remember, stepUmbrella, talkTopics, wrapBubble,
} from '../js/world3d-talk-logic.js?v=109';

/** A shot that sees exactly the given points, each `dist` away. */
const shot = (points = [], extra = {}) => ({
  see: (p) => { const hit = points.find((q) => q.x === p.x && q.z === p.z); return hit ? { dist: hit.dist ?? 20 } : null; },
  indoors: false, time: 'day', weather: 'sunny', rainbow: false, stars: 0, aboveM: 0,
  people: [], friends: [], cats: [], police: [], fires: [], ...extra,
});
const ids = (s) => albumMatches(s).map((e) => e.id);

test('album: 26 pictures, unique ids, every place inside the world', () => {
  assert.equal(ALBUM.length, 26);
  assert.equal(new Set(ALBUM.map((e) => e.id)).size, 26);
  for (const e of ALBUM) {
    assert.ok(e.name && e.hint && e.icon && e.cash > 0, e.id);
    if (e.kind !== 'place') continue;
    assert.ok(e.at.x > WORLD.minX - 60 && e.at.x < WORLD.maxX + 250 && e.at.z > WORLD.minZ && e.at.z < WORLD.maxZ, `${e.id} is in the world`);
    assert.ok(e.far > e.r, `${e.id} can be taken from outside its own walls`);
  }
  assert.equal(GOALS.find((g) => g.stat === 'album').steps.at(-1), ALBUM.length, 'the last goal is the full album');
});

test('album: a place counts in the picture and close enough, never from a room', () => {
  const rua = albumEntry('rua').at;
  assert.deepEqual(ids(shot([rua])), ['rua']);
  assert.deepEqual(ids(shot([{ ...rua, dist: 400 }])), []);
  assert.deepEqual(ids(shot([])), []);
  assert.deepEqual(ids(shot([rua], { indoors: true, aboveM: 99 })), []);
});

test('album: moments need their time, weather or company', () => {
  const tower = albumEntry('landmark').at;
  assert.deepEqual(ids(shot([tower], { time: 'night' })), ['landmark', 'dem-sai-gon']);
  assert.deepEqual(ids(shot([albumEntry('rua').at], { weather: 'petals' })), ['rua', 'hoa-roi']);
  assert.deepEqual(ids(shot([], { aboveM: 45 })), ['tren-troi']);
  assert.deepEqual(ids(shot([], { rainbow: true })), [], 'the rainbow must be in the picture');
  assert.deepEqual(ids(shot(RAINBOW_ARC.slice(3, 5), { rainbow: true })), ['cau-vong']);
  const crowd = Array.from({ length: 6 }, (_, i) => ({ x: i, z: 1 }));
  assert.deepEqual(ids(shot(crowd, { people: crowd })), ['dong-vui']);
  assert.deepEqual(ids(shot(crowd.slice(1), { people: crowd })), [], 'five in the picture is not enough');
  const one = [{ x: 1, z: 2, dist: 9 }];
  assert.deepEqual(ids(shot(one, { police: one, stars: 3 })), ['truy-na']);
  assert.deepEqual(ids(shot(one, { police: one, stars: 2 })), []);
  assert.deepEqual(ids(shot(one, { cats: one, fires: one, friends: one })), ['than-tai', 'chay-no', 'ban-than']);
});

test('inPicture: the saved 16:9 cut, not the whole view, and never behind the camera', () => {
  assert.ok(inPicture({ x: 0.8, y: -0.8, z: 0.5 }, 16 / 9));
  assert.equal(inPicture({ x: 0, y: 0, z: 1.2 }, 16 / 9), null);
  assert.equal(inPicture({ x: 0, y: 0.5, z: 0.5 }, 390 / 844), null, 'a portrait phone keeps only the middle band');
  assert.ok(inPicture({ x: 0.8, y: 0.2, z: 0.5 }, 390 / 844));
  assert.equal(inPicture({ x: 0.8, y: 0, z: 0.5 }, 844 / 390), null, 'a wide view loses its sides');
  assert.equal(inPicture({ x: 0, y: 0, z: NaN }, 1), null);
});

test('cleanAlbum: keeps known ids with a real time', () => {
  assert.deepEqual(cleanAlbum({ rua: 5, nope: 5, landmark: 'x', bitexco: -1, 'duc-ba': Infinity }), { rua: 5 });
  assert.deepEqual(cleanAlbum(JSON.parse('{"__proto__":{"rua":5}}')), {});
  assert.deepEqual(cleanAlbum(null), {});
});

// ---------- street talk and umbrellas ----------

const now = (x = {}) => ({ stars: 0, fire: false, weather: 'sunny', time: 'day', district: null, inCar: false, ...x });
/** A `rand` that gives these numbers, then repeats the last one. */
const seq = (...n) => () => (n.length > 1 ? n.shift() : n[0]);

test('talk: trouble comes before small talk, and before the own line', () => {
  const wanted = talkTopics(now({ stars: 2 }));
  assert.notDeepEqual(wanted, talkTopics(now({ fire: true })));
  assert.deepEqual(talkTopics(now({ stars: 3, fire: true, weather: 'rain' })), wanted);
  assert.ok(wanted.includes(pickLine(now({ stars: 2 }), 'của tui', [], () => 0)));
  assert.equal(pickLine(now(), 'của tui', [], () => 0), 'của tui');
  assert.notEqual(pickLine(now(), 'của tui', [], seq(0.9, 0)), 'của tui');
  assert.notEqual(pickLine(now(), 'của tui', ['của tui'], () => 0), 'của tui', 'not twice in a row');
});

test('talk: weather, hour, district and car each add their lines, and every district has some', () => {
  const base = new Set(talkTopics(now()));
  for (const x of [{ weather: 'rain' }, { weather: 'petals' }, { time: 'night' }, { time: 'sunset' }, { inCar: true }]) {
    assert.ok(talkTopics(now(x)).some((l) => !base.has(l)), JSON.stringify(x));
  }
  for (const d of DISTRICTS) assert.ok(talkTopics(now({ district: d.id })).length > base.size, d.id);
  assert.equal(talkTopics(now({ district: 'constructor' })).length, base.size);
});

test('talk: a line does not come back at once, and a bubble holds every line in two rows', () => {
  let recent = [];
  for (let i = 0; i < 60; i++) {
    const l = pickLine(now({ weather: 'rain', district: 'ha-noi' }), null, recent, () => ((i * 7) % 11) / 11);
    assert.ok(!recent.includes(l), l);
    recent = remember(recent, l);
  }
  assert.equal(recent.length, TALK.remember);
  assert.deepEqual(wrapBubble('bậy'), ['bậy']);
  assert.deepEqual(wrapBubble('Đường trơn, chạy từ từ nha!'), ['Đường trơn,', 'chạy từ từ nha!']);
  assert.equal(wrapBubble('a'.repeat(40)).length, 1);
  for (const x of [{ stars: 2 }, { fire: true }, ...DISTRICTS.map((d) => ({ district: d.id, weather: 'rain', inCar: true }))]) {
    for (const l of talkTopics(now(x))) assert.ok(wrapBubble(l).every((r) => r.length <= 22), l);
  }
});

test('umbrellas: two of three walkers, the rest hurry in the rain only', () => {
  const people = Array.from({ length: 90 }, (_, index) => ({ index, role: 'walker' }));
  assert.equal(people.filter(ownsUmbrella).length, 60);
  assert.equal(rainPace(people[0], true), TALK.hurry);
  assert.equal(rainPace(people[1], true), 1);
  assert.equal(rainPace(people[0], false), 1);
  assert.equal(rainPace({ index: 0, role: 'patrol' }, true), 1);
  const vendor = { index: 1, role: 'walker', job: Object.keys(NPC_JOBS).find((j) => NPC_JOBS[j].hatShape === 'conical') };
  assert.ok(vendor.job && !ownsUmbrella(vendor) && rainPace(vendor, true) === 1, 'a nón lá is enough');
  let open = 0;
  for (let i = 0; i < 100; i++) open = stepUmbrella(open, true, 0.05);
  assert.equal(open, 1);
  for (let i = 0; i < 100; i++) open = stepUmbrella(open, false, 0.05);
  assert.equal(open, 0);
});
