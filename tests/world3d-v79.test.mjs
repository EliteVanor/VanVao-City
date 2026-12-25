// V_79: the storm, captions for sounds, map markers by shape. Pure rules, plus the wiring that a pure test cannot see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../js/world3d-storm-logic.js?v=120';
import * as W from '../js/world3d-weather-logic.js?v=120';
import { SOUNDS, CAPTION, soundArrow, addCaption } from '../js/captions-logic.js?v=120';
import { packWeather, cleanWeather } from '../js/world3d-worldsync-logic.js?v=120';
import { rainPace, talkTopics } from '../js/world3d-talk-logic.js?v=120';
import { albumMatches } from '../js/world3d-album-logic.js?v=120';
import { resolveAcMood } from '../js/bgm-ac.js?v=120';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('auto weather: the second rain turns into a storm, then every third, and it clears with a rainbow', () => {
  let s = W.createWeatherState('auto');
  const seen = [];
  let last = '';
  for (let t = 0; t < 3000; t++) {
    s = W.stepWeatherState(s, 1);
    if (s.active === last) continue;
    if (last === 'storm') assert.ok(s.active === 'sunny' && s.rainbowTimer > 40, 'a rainbow after the storm');
    last = s.active;
    seen.push(last);
  }
  const rainsBefore = [];
  let n = 0;
  for (const a of seen) { if (a === 'rain') n += 1; if (a === 'storm') rainsBefore.push(n); }
  assert.deepEqual(rainsBefore.slice(0, 3), [2, 5, 8]);
});

test('a storm outlasts nightfall, lasts at most its time, and can be chosen by hand', () => {
  let s = { ...W.createWeatherState('auto'), active: 'storm', timer: 600 };
  let t = 0;
  while (s.active === 'storm') { s = W.stepWeatherState(s, 1, { timeMode: t % 2 ? 'night' : 'day' }); t += 1; assert.ok(t < 200); }
  assert.ok(t <= W.STORM_CYCLE.lastS + 1, `${t} s`);
  assert.equal(W.setWeatherMode(null, 'storm').active, 'storm');
  assert.equal(W.setWeatherMode({ mode: 'auto', active: 'storm', timer: 30 }, 'auto').active, 'storm', 'pressing Auto does not end it');
});

test('co-op: the storm travels, and old kinds keep their index', () => {
  const back = cleanWeather(JSON.parse(JSON.stringify(packWeather({ mode: 'auto', active: 'storm', timer: 40, rainbowTimer: 0 }))));
  assert.equal(back.active, 'storm');
  assert.equal(cleanWeather([0, 2, 1, 0]).active, 'rain');
  assert.equal(cleanWeather([0, 5, 1, 0]), null);
});

test('lightning: one soft swell, never a strobe, never next to the player', () => {
  let ups = 0;
  let prev = 0;
  let rising = false;
  for (let t = 0; t <= 1; t += 0.01) {
    const f = S.flashLevel(t);
    assert.ok(f >= 0 && f <= 1);
    if (f > prev && !rising) { ups += 1; rising = true; }
    if (f < prev) rising = false;
    prev = f;
  }
  assert.equal(ups, 1);
  assert.equal(prev, 0);
  assert.ok(S.STORM.photoS[0] >= 1, 'far below three flashes a second');
  for (let i = 0; i < 500; i++) {
    const at = { x: (i % 20) * 40 - 400, z: (i % 13) * 60 - 250 };
    const s = S.pickStrike(at, i);
    assert.ok(Math.hypot(s.x - at.x, s.z - at.z) >= S.STORM.safeM);
  }
  assert.equal(S.STRIKE_SPOTS.length, 7);
  assert.ok(S.STRIKE_SPOTS.every((s) => s.y > 0));
});

test('thunder comes later and softer from far away', () => {
  assert.ok(S.thunder(60).delay < S.thunder(400).delay);
  assert.ok(S.thunder(60).vol > S.thunder(400).vol && S.thunder(1e6).vol > 0);
  assert.ok(S.thunder(1e6).delay <= S.STORM.thunderMaxS);
});

test('storm: everybody runs, talks about it, and the music and the album know it', () => {
  const walker = { index: 1, role: 'walker', job: null };
  assert.ok(rainPace(walker, true, true) > rainPace(walker, true) && rainPace({ ...walker, role: 'guard' }, true, true) === 1);
  assert.ok(talkTopics({ stars: 0, weather: 'storm', time: 'day' }).some((l) => /Sét/.test(l)));
  assert.equal(resolveAcMood({ timeMode: 'night', weather: 'storm' }), 'rain');
  const shot = { indoors: false, see: () => ({ dist: 200 }), bolt: [{ x: 0, y: 90, z: 0 }], people: [], cats: [], police: [], fires: [], friends: [] };
  assert.ok(albumMatches(shot).some((e) => e.id === 'tia-set'));
  assert.ok(!albumMatches({ ...shot, bolt: [] }).some((e) => e.id === 'tia-set'));
});

test('captions: arrows follow the camera, the same sound keeps one line, the pressing ones win', () => {
  assert.equal(soundArrow(0, 50, 0), '⬆');
  assert.equal(soundArrow(-50, 0, 0), '➡', 'looking along +z, the right hand is -x');
  assert.equal(soundArrow(50, 0, 0), '⬅');
  assert.equal(soundArrow(0, -50, 0), '⬇');
  assert.equal(soundArrow(50, 0, Math.PI / 2), '⬆');
  assert.equal(soundArrow(1, 1, 0), '', 'right here');
  let l = addCaption([], 'thunder', '⬆', 0);
  l = addCaption(l, 'siren', '⬅', 1);
  l = addCaption(l, 'siren', '➡', 1.5);
  assert.deepEqual(l.map((c) => [c.kind, c.arrow]), [['siren', '➡'], ['thunder', '⬆']]);
  l = addCaption(l, 'shot', '', 2);
  assert.deepEqual(l.map((c) => c.kind), ['shot', 'siren']);
  assert.equal(addCaption(l, 'constructor', '', 2), l);
  assert.deepEqual(addCaption(l, 'event', '', 99).map((c) => c.kind), ['event'], 'old lines go');
  assert.ok(CAPTION.repeatS < CAPTION.keepS);
});

test('wiring: every sound kind the world reports has a caption', () => {
  const files = ['js/world3d.js', 'js/world3d-combat.js', 'js/world3d-wreck.js', 'js/world3d-storm.js', 'js/world3d-street-events.js'];
  const used = new Set(files.flatMap((f) => [...src(f).matchAll(/\.hear\('([a-z]+)'/g)].map((m) => m[1])));
  assert.deepEqual([...used].sort(), [...SOUNDS.keys()].sort());
});
