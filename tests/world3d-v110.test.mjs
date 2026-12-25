// V_110: one photo theme a week.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/world3d-theme-logic.js?v=120';
import { weekNumber } from '../js/world3d-week-logic.js?v=120';
import { FESTIVALS } from '../js/world3d-festival-logic.js?v=120';
import { FRAMES, cleanPose } from '../js/world3d-photo-logic.js?v=120';
import { WEATHER_MODES } from '../js/world3d-weather-logic.js?v=120';
import { albumEntry } from '../js/world3d-album-logic.js?v=120';
import { GOALS, STATS } from '../js/world3d-progress-logic.js?v=120';

const theme = (id) => T.THEMES.find((t) => t.id === id);
const week = (y, m, d) => weekNumber(new Date(y, m - 1, d, 12));
/** A shot that sees every point, 10 m away, and nothing else is right. */
const shot = (extra = {}) => ({ see: () => ({ dist: 10 }), indoors: false, time: 'day', weather: 'sunny', pose: null, frame: 'none', tall: false, driving: false, ...extra });

test('V_110: every theme asks only for things the game has, and never a pose in a car', () => {
  assert.equal(new Set(T.THEMES.map((t) => t.id)).size, T.THEMES.length);
  for (const t of T.THEMES) {
    assert.ok(albumEntry(t.place)?.at, t.id);
    assert.ok(!t.pose || cleanPose(t.pose) === t.pose, t.id);
    assert.ok(!t.frame || FRAMES.some((f) => f.id === t.frame && f.id !== 'none'), t.id);
    assert.ok(!t.weather || WEATHER_MODES.includes(t.weather), t.id);
    assert.ok(!t.season || FESTIVALS.some((f) => f.id === t.season), t.id);
    assert.ok(!(t.driving && t.pose), `${t.id}: a driver has no pose`);
    const parts = T.partsOf(t);
    assert.ok(parts.length >= 2 && parts.length <= 4, `${t.id}: ${parts.length} parts`);
    assert.ok(parts.every((p) => typeof p.text === 'string' && p.text && !p.text.includes('undefined')), T.themeText(t));
  }
});

test('V_110: a shot counts when all parts are there, and the look says what is missing', () => {
  const t = theme('san-nhay');
  assert.deepEqual(T.themeLook(t, shot()), { ok: false, atPlace: true, missing: ['dáng Dab', 'ban đêm'] });
  assert.equal(T.themeLook(t, shot({ pose: 'dab', time: 'night' })).ok, true);
  assert.equal(T.themeLook(t, shot({ pose: 'dab', time: 'night', indoors: true })).ok, false);
  assert.equal(T.themeLook(t, shot({ pose: 'dab', time: 'night', see: () => null })).atPlace, false);
  assert.equal(T.themeLook(theme('hoi-cho'), shot({ pose: 'wave', frame: 'saigon' })).ok, true);
  assert.deepEqual(T.themeLook(theme('mua-pho'), shot()).missing, ['trời đang mưa']);
  assert.equal(T.themeLook(theme('dan-choi'), shot({ driving: true })).ok, true);
  assert.equal(T.themeLook(theme('buu-thiep'), shot({ frame: 'hanoi', tall: true })).ok, true);
});

test('V_110: the same theme for everyone, no repeat before the list is through, Noel at Noel', () => {
  assert.equal(T.themeOf(week(2026, 12, 24)).season, 'noel');
  assert.equal(T.themeOf(week(2026, 12, 21)).id, T.themeOf(week(2026, 12, 27)).id, 'Monday to Sunday');
  const noel = [week(2026, 12, 17), week(2026, 12, 24)].map((w) => T.themeOf(w).id);
  assert.notEqual(noel[0], noel[1]);
  const rest = T.THEMES.filter((t) => !t.season).length;
  assert.equal(T.themeOf(week(2027, 2, 6)).season, 'tet');
  const first = week(2027, 3, 1);
  const ids = Array.from({ length: rest }, (_, i) => T.themeOf(first + i));
  assert.equal(new Set(ids.map((t) => t.id)).size, rest);
  assert.ok(ids.every((t) => !t.season), 'no Noel and no Tết in March');
  for (let i = 0; i < 60; i++) {
    assert.ok(T.themeOf(first + i), `week ${i}`);
    assert.equal(weekNumber(T.thursdayOf(first + i)), first + i, 'the Thursday is in its week');
    assert.equal(T.thursdayOf(first + i).getDay(), 4);
  }
});

test('V_110: the save is of this week and checked by type; the book counts themes', () => {
  assert.deepEqual(T.cleanTheme({ week: 7, at: 5 }, 7), { week: 7, at: 5 });
  for (const bad of [null, 1, 'x', [], { week: 6, at: 5 }, { week: 7, at: '5' }, { week: 7, at: NaN }, { week: 7, at: -1 }, { week: 7 }]) {
    assert.deepEqual(T.cleanTheme(bad, 7), { week: 7, at: 0 });
  }
  assert.equal(STATS.get('themes').kind, 'sum');
  assert.ok(GOALS.some((g) => g.stat === 'themes'));
});
