import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  WORLD_SYNC, packWeather, cleanWeather, packEvent, cleanEvent, cleanEventDone, sharesEventReward,
  nearestPlayer, packBall, cleanBall, friendKicker, cleanPropKnock, cleanStars, wantedTarget,
} from '../js/world3d-worldsync-logic.js?v=108';
import { EVENT_CONFIG, STREET_EVENT_TYPES, SOCCER_GOAL_REWARD, stepSoccerBall, createSoccerState } from '../js/world3d-events.js?v=108';
import { knockProp } from '../js/world3d-wreck-logic.js?v=108';

const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
const wreck = readFileSync(new URL('../js/world3d-wreck.js', import.meta.url), 'utf8');
const mp = readFileSync(new URL('../js/world3d-mp.js', import.meta.url), 'utf8');

test('V_58 weather packs and cleans back to the same state, junk is dropped', () => {
  const ws = { mode: 'auto', active: 'rain', timer: 42.345, rainbowTimer: 3.21, extra: 1 };
  const back = cleanWeather(JSON.parse(JSON.stringify(packWeather(ws))));
  assert.deepEqual(back, { mode: 'auto', active: 'rain', timer: 42.3, rainbowTimer: 3.2 });
  assert.equal(cleanWeather([9, 0, 1, 1]), null);
  assert.equal(cleanWeather([0, 'rain', 1, 1]), null);
  assert.equal(cleanWeather('x'), null);
  assert.equal(cleanWeather([0, 2, 1e9, -5]).timer, 600);
});

test('V_58 an event round-trips with its config rebuilt; null means none, junk is undefined', () => {
  for (const type of STREET_EVENT_TYPES) {
    const ev = { id: 'evt-12-ab', type, x: 10.04, z: -33.3, yaw: 1.234, timeLeft: 20.55, progress: 0.4 };
    const back = cleanEvent(JSON.parse(JSON.stringify(packEvent(ev))));
    assert.equal(back.type, type);
    assert.equal(back.title, EVENT_CONFIG[type].title);
    assert.equal(back.radius, EVENT_CONFIG[type].radius);
    assert.equal(back.rewardCash, EVENT_CONFIG[type].rewardCash);
    assert.ok(Math.abs(back.x - 10) < 0.11 && Math.abs(back.z + 33.3) < 0.11);
  }
  assert.equal(packEvent(null), null);
  assert.equal(cleanEvent(null), null);
  assert.equal(cleanEvent(['<script>', 'food_truck', 0, 0, 0, 1, 0]), undefined);
  assert.equal(cleanEvent(['ok', 'bank_heist', 0, 0, 0, 1, 0]), undefined);
  assert.equal(cleanEvent([1, 2]), undefined);
});

test('V_58 a finished event pays only players at its ring, the reward comes from the config', () => {
  const type = STREET_EVENT_TYPES[0];
  const d = cleanEventDone({ id: 'e1', type, x: 0, z: 0, reward: 1e9 });
  assert.equal(d.reward, EVENT_CONFIG[type].rewardCash, 'a sent reward is ignored');
  assert.ok(sharesEventReward({ x: d.r + WORLD_SYNC.rewardPadM - 0.1, z: 0 }, d));
  assert.ok(!sharesEventReward({ x: d.r + WORLD_SYNC.rewardPadM + 0.5, z: 0 }, d));
  assert.equal(cleanEventDone({ id: 'e1', type: 'nope' }), null);
});

test('V_58 the event and the police pick the nearest player outdoors', () => {
  const players = [
    { id: 'host', x: 50, z: 0, me: true, stars: 0 },
    { id: 'a', x: 5, z: 0, indoors: true, stars: 3 },
    { id: 'b', x: 20, z: 0, stars: 2 },
    { id: 'c', x: 8, z: 0, stars: 1, dead: true },
  ];
  assert.equal(nearestPlayer(players, { x: 0, z: 0 }).id, 'b');
  assert.equal(wantedTarget(players, { x: 0, z: 0 }).id, 'b');
  assert.equal(wantedTarget(players.map((p) => ({ ...p, stars: 0 })), { x: 0, z: 0 }), null);
  // Someone on foot is preferred over someone in a car.
  assert.equal(wantedTarget([{ id: 'car', x: 1, z: 0, stars: 2, inCar: true }, { id: 'foot', x: 30, z: 0, stars: 1 }], { x: 0, z: 0 }).id, 'foot');
  assert.equal(cleanStars(9), WORLD_SYNC.starsMax);
  assert.equal(cleanStars('3'), 0);
});

test('V_58 the ball round-trips and a friend kicks it through the host', () => {
  const b = cleanBall(JSON.parse(JSON.stringify(packBall({ x: 56.123, z: 180.5, vx: 3, vz: -2, goals: 4, celebrateTimer: 1.25 }))));
  assert.deepEqual(b, { x: 56.12, z: 180.5, vx: 3, vz: -2, goals: 4, celebrateTimer: 1.3 });
  assert.equal(cleanBall([1, 2, 3, NaN, 0, 0]), null);
  const s = createSoccerState();
  const k = friendKicker({ x: s.x - 0.5, z: s.z, vx: 8, vz: 0 });
  const r = stepSoccerBall(s, [k], 0.05);
  assert.ok(r.kicked && r.state.vx > 0, 'a friend running into the ball kicks it');
  assert.equal(SOCCER_GOAL_REWARD, 50);
});

test('V_58 a knocked prop replays the same fall on every screen', () => {
  const msg = { i: 12, cx: 3, cz: 4, cyaw: 0.5, spd: 14 };
  const d = cleanPropKnock(msg);
  assert.deepEqual(d, { i: 12, carX: 3, carZ: 4, carYaw: 0.5, speed: 14 });
  assert.equal(cleanPropKnock({ ...msg, i: -1 }), null);
  assert.equal(cleanPropKnock({ ...msg, i: 1.5 }), null);
  assert.equal(cleanPropKnock({ ...msg, spd: 'fast' }), null);
  assert.equal(cleanPropKnock({ ...msg, i: 10 }, 10), null);
  // The seed is the prop's own index, so two screens with different knock counts agree.
  const p = { x: 4, z: 6, y: 0, yaw: 0, down: false };
  const a = knockProp(p, { ...d, seed: d.i * 13 + 7 });
  const b2 = knockProp(p, { ...d, seed: d.i * 13 + 7 });
  assert.deepEqual(a, b2);
  assert.match(wreck, /seed: pr\.idx \* 13 \+ 7/);
  assert.doesNotMatch(wreck, /seed: this\.stats\.knocked/);
  assert.match(wreck, /if \(!remote\) this\.w\.mp\?\.sendPropKnock/);
});

test('V_58 guests mirror the host: no own weather, events or ball physics', () => {
  assert.match(world, /if \(!this\._isGuest\(\)\) this\.weatherState = stepWeatherState/);
  assert.match(world, /setWeatherMode\(mode\) \{\s*if \(this\._isGuest\(\)\)/);
  const ev = world.slice(world.indexOf('_stepStreetEvents(dt) {'), world.indexOf('_stepStreetEvents(dt) {') + 1200);
  assert.match(ev, /if \(this\._isGuest\(\)\) \{[\s\S]*?return;/, 'a guest never spawns or finishes an event');
  assert.match(world, /this\.mp\?\.sendEventDone\(curEv\)/);
  assert.match(world, /wantedTarget\(this\._worldPlayers\(\), car\)/, 'police cars chase friends too');
  for (const t of ["'evdone'", "'prop'"]) assert.ok(mp.includes(`msg.t === ${t}`), `mp handles ${t}`);
  assert.match(mp, /stars: cleanStars\(msg\.stars\)/);
});
