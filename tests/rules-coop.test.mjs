// What a friend's machine may tell ours, and how a friend is drawn. V_128: what nothing noticed when it broke (tools/mutate.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/world3d-mp-logic.js?v=128';
import * as Cars from '../js/world3d-carsync-logic.js?v=128';
import * as Npc from '../js/world3d-npcsync-logic.js?v=128';
import * as World from '../js/world3d-worldsync-logic.js?v=128';
import { WEATHER_MODES } from '../js/world3d-weather-logic.js?v=128';
import { STREET_EVENT_TYPES, EVENT_CONFIG } from '../js/world3d-events.js?v=128';

const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
const JUNK = [null, undefined, 0, 7, '', 'text', true, NaN];
const BAD = ['5', NaN, Infinity, null, undefined, {}, []];

test('a friend at the cap of the room: the one silent longest makes room, once it has been silent long enough', () => {
  const n = M.ROOM_RULES.maxPlayers - 1; const seen = new Map(Array.from({ length: n }, (_, i) => [`p${i}`, 100 + ((i * 7) % n)]));
  const oldest = [...seen].sort((a, b) => a[1] - b[1])[0]; const late = oldest[1] + M.ROOM_RULES.staleS;
  assert.deepEqual(M.guestAdmitPeer(seen, 'new', late), { ok: true, evict: oldest[0] }); assert.deepEqual(M.guestAdmitPeer(seen, 'new', late - 0.1), { ok: false, evict: null }); assert.deepEqual(M.guestAdmitPeer(seen, 'p1', late), { ok: true, evict: null });
});

test('a friend changes name at most once in a while; the same name is no change', () => {
  const a = M.nextPeerName(null, 'An', 50); assert.deepEqual(a, { name: 'An', at: 50 }); const g = M.RATE_RULES.name.minGapS;
  assert.equal(M.nextPeerName(a, 'An', 50 + 10 * g), a); assert.equal(M.nextPeerName(a, 'Bo', 50 + g - 0.1), a); assert.deepEqual(M.nextPeerName(a, 'Bo', 50 + g), { name: 'Bo', at: 50 + g });
});

test('a friend picks up a prize where they are: beside the car they left means nothing, the car they sit in counts', () => {
  const R = M.RATE_RULES.prize; const prize = { x: 100, y: 1, z: 50 }; const ok = (peer, more = {}) => M.remotePrizeAllowed({ peer, prize, nowS: 100, ...more });
  const reach = 3.8 + 1.5 + R.slackM; assert.equal(ok({ x: 100 + reach - 0.1, y: 1, z: 50 }), true); assert.equal(ok({ x: 100 + reach + 0.1, y: 1, z: 50 }), false); assert.equal(ok({ x: 100, y: 1, z: 50 - reach - 0.1 }), false);
  const far = { x: 0, y: 1, z: 0 }; const car = { inCarId: 'taxi', carX: 100, carY: 1, carZ: 51 };
  assert.equal(ok({ ...far, ...car }), true); assert.equal(ok({ x: 100, y: 1, z: 50, ...car, carX: 0 }), false); assert.equal(ok({ ...far, ...car, inCarId: null }), false); assert.equal(ok({ x: 100, y: 1, z: 50, inCarId: 'taxi' }), true, 'its place is not known yet');
  assert.equal(ok({ x: 100, y: 1 + R.heightM + 0.1, z: 50 }), false); assert.equal(ok({ x: 100, y: 1 + R.heightM - 0.1, z: 50 }), true); assert.equal(M.remotePrizeAllowed({ peer: { x: 1, y: 0, z: 1 }, prize: { x: 1, z: 1 }, nowS: 9 }), true, 'a prize without a height lies on the street');
  assert.equal(ok({ x: NaN, y: 1, z: 50 }), false); assert.equal(ok({ x: 100, y: 1, z: 50, interiorId: 'shop' }), false); assert.equal(ok({ x: 100, y: 1, z: 50 }, { lastAt: 100 - R.cooldownS + 0.1 }), false); assert.equal(ok(null), false);
});

test('a friend in a car is drawn where the car is now, not where its last message was', () => {
  const yaw = 0.6; const v = 20; let tr = null; let cur = { x: 10, z: 20 }; let t = 5; const real = (s) => ({ x: 10 + Math.sin(yaw) * v * (s - 5), z: 20 + Math.cos(yaw) * v * (s - 5) });
  for (let i = 0; i < 180; i++) { if (i % 3 === 0) tr = M.trackRemote(tr, { ...real(t), y: 0, yaw, speed: v }, t); cur = M.stepRemote(cur, tr, t, 1 / 60); t += 1 / 60; }
  near(cur.x, real(t).x, 0.35); near(cur.z, real(t).z, 0.35);
  for (let i = 0; i < 300; i++) { cur = M.stepRemote(cur, tr, t, 1 / 60); t += 1 / 60; } // the messages stop
  near(cur.x, tr.x + tr.vx * M.REMOTE_SMOOTH.maxLead, 0.01); near(cur.z, tr.z + tr.vz * M.REMOTE_SMOOTH.maxLead, 0.01);
});

test('the speed of a friend on foot comes from their last two places; a jump or a gap has none', () => {
  const a = { x: 10, z: 20, vx: 2, vz: -4, at: 50 };
  const b = M.trackRemote(a, { x: 10.5, y: 3, z: 19 }, 50.1); near(b.vx, (5 + 2) / 2); near(b.vz, (-10 - 4) / 2); assert.deepEqual([b.x, b.y, b.z, b.at], [10.5, 3, 19, 50.1]);
  near(M.trackRemote({ x: 10, z: 20, at: 50 }, { x: 10.5, z: 19 }, 50.1).vx, 2.5);
  for (const [to, at] of [[{ x: 40, z: 20 }, 50.1], [{ x: 11, z: 20 }, 51.5], [{ x: 11, z: 20 }, 50.004]]) { const c = M.trackRemote(a, to, at); assert.deepEqual([c.vx, c.vz], [0, 0]); }
  const fast = M.trackRemote(null, { x: 0, z: 0, yaw: Math.PI / 2, speed: 500 }, 1); near(fast.vx, M.REMOTE_SMOOTH.maxSpeed); near(fast.vz, 0, 1e-6); const half = M.trackRemote(null, { x: 0, z: 0, yaw: 1 }, 1); assert.deepEqual([half.vx, half.vz], [0, 0], 'a heading without a speed');
  near(M.predictRemote(b, 50.2).x, 10.5 + 3.5 * 0.1); near(M.predictRemote(b, 60).z, 19 - 7 * 0.2); near(M.predictRemote(b, 40).x, 10.5); assert.equal(M.predictRemote(null, 1), null); assert.deepEqual(M.stepRemote({ x: 1, z: 2 }, null, 1, 1), { x: 1, z: 2 });
  assert.deepEqual(M.stepRemote({ x: 10.5, z: 19 }, b, 50.1, 0), { x: 10.5, z: 19 });
});

test('you land beside your friend, on the first side that is free', () => {
  const g = M.WARP_RULES.gapM; const f = { x: 100, z: 50, yaw: 0 }; const at = (more, p = f) => M.warpSpotNear(p, more);
  const a = at({ ground: (x) => x / 100 }); near(a.x, 100); near(a.z, 50 + g); near(a.y, a.x / 100); assert.equal(a.yaw, 0);
  const b = at({ isBlocked: (x, z) => z > 51 }); near(b.x, 100 - g); near(b.z, 50); const c = at({ isBlocked: (x, z) => z > 51 || x < 99 }); near(c.x, 100 + g); const d = at({ isBlocked: (x, z) => z > 49 }); near(d.z, 50 - g); const e = at({ isBlocked: () => true }); assert.deepEqual([e.x, e.z], [100, 50]);
  const turned = at({}, { ...f, yaw: Math.PI / 2 }); near(turned.x, 100 + g); assert.equal(turned.yaw, Math.PI / 2); assert.equal(at({}, { x: 1, z: 2 }).yaw, 0); assert.equal(at({}, { x: 1 }), null); assert.equal(at({}, null), null);
  assert.deepEqual(at({ exit: { x: 7, z: 8, yaw: 1 } }), { x: 7, y: 0, z: 8, yaw: 1 });
});

test('a hit from a friend: from a gun we know, no harder than it can be, from no further than it shoots', () => {
  const gun = { dmg: 10, pellets: 2, radius: 1 }; const cap = Math.ceil(10 * 2 * 1.15 * 1.5) + 1; assert.equal(M.pvpMaxHit(gun), cap); assert.equal(M.pvpMaxHit({}), 1); assert.equal(M.pvpMaxHit(null), 0);
  const base = { fx: { to: 'me', n: 5 }, myId: 'me', me: { x: 100, y: 10, z: 50 }, shooter: { x: 130, y: 10, z: 50 }, pvpOn: true, weapon: gun, reach: 20 }; const hit = (o = {}) => M.pvpHit({ ...base, ...o });
  assert.deepEqual(hit(), { ok: true, dmg: 5 }); assert.equal(hit({ fx: { to: 'me', n: 1e9 } }).dmg, cap); const far = 20 + 1 + M.PVP_RULES.rangeSlackM; assert.equal(hit({ shooter: { x: 100 + far - 0.1, y: 10, z: 50 } }).ok, true);
  const why = (o) => hit(o).why; assert.equal(why({ shooter: { x: 100 + far + 0.1, y: 10, z: 50 } }), 'range'); assert.equal(why({ shooter: { x: 100, y: 10, z: 50 - far - 0.1 } }), 'range'); assert.equal(why({ shooter: { x: 100, y: 10 + far + 0.1, z: 50 } }), 'range');
  assert.equal(why({ pvpOn: false }), 'off'); assert.equal(why({ fx: { to: 'you', n: 5 } }), 'not-me'); assert.equal(why({ fx: null }), 'not-me'); assert.equal(why({ weapon: null }), 'weapon');
  for (const o of [{ dead: true }, { indoors: true }]) { assert.equal(why({ me: { ...base.me, ...o } }), 'safe'); assert.equal(why({ shooter: { ...base.shooter, ...o } }), 'shooter'); } assert.equal(why({ shooter: null }), 'shooter'); assert.equal(why({ me: null }), 'safe');
  for (const n of [0, -5, NaN, 'x', undefined]) assert.equal(why({ fx: { to: 'me', n } }), 'dmg'); assert.equal(M.pvpHit({ ...base, me: { x: 100, z: 50 }, shooter: { x: 101, z: 50 } }).ok, true);
  assert.equal(M.pvpKiller({ by: 'an', at: 50 }, 50 + M.PVP_RULES.killCreditS - 1), 'an'); assert.equal(M.pvpKiller({ by: 'an', at: 50 }, 50 + M.PVP_RULES.killCreditS + 1), null); assert.equal(M.pvpKiller(null, 1), null);
});

// ---- cars ----
test('a car goes over the wire and comes back the same; anything that is not one does not', () => {
  const car = { id: 'taxi', x: 12.345, y: 1, z: -20, yaw: 1.5, speed: 9, npcDriver: {}, wk: { hp: 80, state: 'burning', fuse: 2.5 } };
  assert.deepEqual(Cars.cleanCarRow(Cars.packCar(car)), { id: 'taxi', x: 12.35, y: 1, z: -20, yaw: 1.5, speed: 9, hp: 80, state: 'burning', fuse: 2.5, npc: true });
  assert.deepEqual(Cars.packCar({ id: 'a', x: 1, z: 2 }), ['a', 1, 0, 2, 0, 0, 0, 0, 0, 0]); assert.equal(Cars.cleanCarRow(Cars.packCar({ ...car, npcDriver: null })).npc, false);
  const row = Cars.packCar(car); for (const j of [...JUNK, {}, [], row.slice(0, 9)]) assert.equal(Cars.cleanCarRow(j), null);
  for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) for (const v of BAD) assert.equal(Cars.cleanCarRow(row.map((x, k) => (k === i ? v : x))), null, `${i}: ${String(v)}`); for (const v of [3, -1, 0.5, 'length']) assert.equal(Cars.cleanCarRow(row.map((x, k) => (k === 7 ? v : x))), null);
  assert.equal(Cars.cleanCarRow(row.map((x, k) => (k === 0 ? '  ' : x))), null);
});

test('who owns a car: its driver, else the host, and alone it is yours', () => {
  const o = (car, more) => Cars.carOwner(car, { connected: true, myId: 'me', hostId: 'host1', ...more });
  assert.equal(o({ remoteDriverId: 'an' }), 'an'); assert.equal(o({ remoteDriverId: 'me' }), 'me'); assert.equal(o({}), 'host1'); assert.equal(o({}, { isHost: true }), 'me'); assert.equal(o({ remoteDriverId: 'an' }, { iDrive: true }), 'me'); assert.equal(o({ remoteDriverId: 'an' }, { connected: false }), 'me');
});

test('a guest gets the cars near them, the nearest first, not their own; now and then every wreck in town', () => {
  const car = (id, x, z, wk) => ({ id, x, z, wk: wk || { hp: 100, max: 100, state: 'ok' } }); const peer = { x: 300, z: 200, inCarId: 'mine', seatIndex: 0 };
  const cars = [car('c', 300, 260), car('mine', 300, 200), car('far', -300, -200), car('a', 305, 200), car('wreck', -300, 0, { hp: 0, max: 100, state: 'wreck' }), car('b', 300, 180), car('dent', 310, 200, { hp: 50, max: 100, state: 'ok' })]; const ids = (r) => r.map((x) => x[0]);
  assert.deepEqual(ids(Cars.rowsForPeer(cars, peer)), ['a', 'dent', 'b', 'c']); assert.deepEqual(ids(Cars.rowsForPeer(cars, peer, { full: true })), ['wreck', 'dent', 'a', 'b', 'c']); assert.deepEqual(ids(Cars.rowsForPeer(cars, peer, { full: true, maxRows: 3 })), ['wreck', 'dent', 'a']); assert.deepEqual(ids(Cars.rowsForPeer(cars, { ...peer, seatIndex: 1 }))[0], 'mine');
  for (const p of [null, { x: 1 }, { z: 1 }, { x: NaN, z: 1 }]) assert.deepEqual(Cars.rowsForPeer(cars, p), []);
  assert.deepEqual(Cars.staleDamaged(cars, ['dent']).map((c) => c.id), ['wreck']); assert.deepEqual(Cars.staleDamaged(cars, new Set(['wreck'])).map((c) => c.id), ['dent']); assert.deepEqual(Cars.staleDamaged(cars, [], { ownsCar: (c) => c.id === 'dent' }).map((c) => c.id), ['wreck']);
});

test('what a new state of a car means here, and damage a friend asks for', () => {
  const w = Cars.wreckChange; assert.deepEqual([w('ok', 'ok'), w('ok', 'burning'), w('wreck', 'burning'), w('burning', 'wreck'), w('ok', 'wreck'), w('wreck', 'ok'), w('burning', 'ok'), w('ok', 'junk')], [null, 'ignite', null, 'explode', 'wreck', 'respawn', 'respawn', null]);
  for (const j of [...JUNK, {}, { car: 'a' }, { car: 'a', n: -1 }, { car: 'a', n: '9' }, { car: ' ', n: 9 }, { n: 9 }]) assert.equal(Cars.cleanCarDmg(j), null); assert.deepEqual(Cars.cleanCarDmg({ car: 'a', n: 1e9, to: 'an' }), { car: 'a', n: Cars.CARDMG_MAX, to: 'an' });
  assert.deepEqual(Cars.cleanDriverWreck({ carSt: 'ok', carHp: 5 }), { hp: 5, state: 'ok', fuse: 0 }); for (const v of BAD) assert.equal(Cars.cleanDriverWreck({ carSt: 'ok', carHp: v }), null); assert.equal(Cars.cleanDriverWreck({ carSt: 'x', carHp: 5 }), null);
  assert.equal(Cars.seatTaken(['an'], 'bo'), true); assert.equal(Cars.seatTaken(['an'], 'an'), false); assert.equal(Cars.seatTaken([null], 'bo'), false); assert.equal(Cars.seatTaken(null, 'bo'), false); assert.equal(Cars.seatTaken({ 0: 'an' }, 'bo'), false);
});

test('the lights are the same colour on both screens, whoever started first', () => {
  for (const [host, mine] of [[3, 100], [100, 3], [16, 16], [7.5, 23.5]]) { const off = Cars.lightOffset(host, mine); assert.ok(off >= 0 && off < Cars.LIGHT_CYCLE_S); assert.deepEqual(Cars.lightsAt(mine + off), Cars.lightsAt(host)); near(((mine + off - host) % 16 + 16) % 16, 0); } assert.equal(Cars.lightOffset(NaN, 1), 0);
});

// ---- people ----
test('a passer-by goes over the wire with what they do, and nothing else', () => {
  const F = Npc.NPC_FLAG; const f = (o) => Npc.npcFlags(o); assert.equal(f({}), 0); assert.equal(f({ dead: true }), F.dead); assert.equal(f({ netMoving: true }), F.moving); assert.equal(f({ crossing: true }), F.crossing); assert.equal(f({ cs: { punchT: 0.1 } }), F.punch);
  for (const [intent, flag] of [['flee', F.flee], ['shoot', F.armed], ['shoot-back', F.armed], ['chase', 0], ['calm', 0]]) assert.equal(f({ cs: { intent } }), flag);
  const row = Npc.packNpc({ index: 4, x: 10.26, z: -5, yaw: 1, cs: { f: { hp: 33 } } }); assert.deepEqual(Npc.cleanNpcRow(row), { i: 4, x: 10.3, z: -5, yaw: 1, flags: 0, hp: 33 });
  for (const j of [...JUNK, {}, row.slice(0, 5)]) assert.equal(Npc.cleanNpcRow(j), null); for (const i of [1, 2, 3, 4, 5]) for (const v of BAD) assert.equal(Npc.cleanNpcRow(row.map((x, k) => (k === i ? v : x))), null); for (const i of [-1, 10, 1.5, '1']) assert.equal(Npc.cleanNpcRow([i, ...row.slice(1)], 10), null);
  const all = [[0, 100], [1, 20], [2, 400], [3, 50]].map(([index, x]) => ({ index, x: 100 + x, z: 200, dead: index > 1 })); const got = Npc.npcRowsForPeer([...all, { index: 9, x: 100, z: 200, seatedCarId: 'taxi' }], { x: 100, z: 200 }, { full: true }); assert.deepEqual(got.r.map((r) => r[0]), [1, 3, 0]); assert.deepEqual(got.dead, [2, 3]);
  assert.equal(Npc.npcRowsForPeer(all, { x: 100, z: 200 }).dead, null); for (const p of [null, { x: 1 }, { z: 1 }]) assert.deepEqual(Npc.npcRowsForPeer(all, p), { r: [], dead: null });
});

test('a hit on a passer-by and a hit by one, checked', () => {
  for (const j of [...JUNK, {}, { i: -1, n: 5 }, { i: 10, n: 5 }, { i: 1.5, n: 5 }, { i: '1', n: 5 }, { i: 1, n: 0 }, { i: 1, n: '5' }]) assert.equal(Npc.cleanNpcDmg(j, 10), null); assert.deepEqual(Npc.cleanNpcDmg({ i: 1, n: 1e9, w: 'rod', head: 1 }, 10), { i: 1, n: Npc.NPCDMG_MAX, w: 'rod', head: false }); assert.equal(Npc.cleanNpcDmg({ i: 1, n: 5, w: '../x' }, 10).w, null);
  for (const j of [...JUNK, {}, { i: -1, kind: 'shot' }, { i: 10, kind: 'shot' }, { i: '1', kind: 'shot' }, { i: 1, kind: 'kiss' }]) assert.equal(Npc.cleanNpcAtk(j, 10), null); assert.deepEqual(Npc.cleanNpcAtk({ i: 1, n: 99, kind: 'punch', hit: true }, 10), { i: 1, n: Npc.NPCATK_MAX, kind: 'punch', hit: true }); assert.equal(Npc.cleanNpcAtk({ i: 1, kind: 'shot' }, 10).kind, 'shot');
  const foes = new Map([['an', { x: 150, z: 200 }], ['bo', { x: 0, z: 0, dead: true }], ['cu', { x: 0, z: 0, inCar: true }], ['du', { x: 0, z: 0, indoors: true }]]); const foe = (id, from) => Npc.npcFoe(id, foes, { from });
  assert.equal(foe('an'), 'an'); assert.equal(foe('an', { x: 100, z: 200 }), 'an'); assert.equal(foe('an', { x: 85, z: 200 }), null); assert.equal(foe('an', { x: 150, z: 265 }), null); for (const id of ['bo', 'cu', 'du', 'nobody', null]) assert.equal(foe(id), null); assert.equal(Npc.npcFoe('an', {}), null);
});

// ---- the shared world ----
test('weather, event, ball and props: through and back, and junk is junk', () => {
  const W = World; const ws = { mode: WEATHER_MODES[0], active: 'rain', timer: 12.34, rainbowTimer: 5 }; assert.deepEqual(W.cleanWeather(W.packWeather(ws)), { ...ws, timer: 12.3 }); assert.equal(W.packWeather(null), null);
  for (const j of [...JUNK, {}, [0, 0, 1], ['length', 0, 1, 1], [99, 0, 1, 1], [0, 99, 1, 1]]) assert.equal(W.cleanWeather(j), null); for (const v of BAD) assert.equal(W.cleanWeather([0, 0, v, v]).timer, 0);
  const type = STREET_EVENT_TYPES[0]; const cfg = EVENT_CONFIG[type]; const ev = { id: 'e-1', type, x: 12.34, z: -20, yaw: 1, timeLeft: 9, progress: 0.5 }; const back = W.cleanEvent(W.packEvent(ev)); assert.deepEqual([back.id, back.x, back.z, back.yaw, back.timeLeft, back.progress, back.rewardCash], ['e-1', 12.3, -20, 1, 9, 0.5, cfg.rewardCash]);
  assert.equal(W.cleanEvent(null), null); assert.equal(W.packEvent(null), null); assert.deepEqual(W.packEvent({ id: 'a', type, x: 1, z: 2 }).slice(4), [0, 0, 0]); for (const j of [undefined, 0, 'text', {}, W.packEvent(ev).slice(0, 6), ['../', ...W.packEvent(ev).slice(1)], ['a', 'nothing', 1, 1, 1, 1, 1]]) assert.equal(W.cleanEvent(j), undefined);
  for (const j of [...JUNK, {}, { id: 5, type }, { id: '../', type }, { id: 'a', type: 'nothing' }]) assert.equal(W.cleanEventDone(j), null); const done = W.cleanEventDone({ id: 'a', type, x: 100, z: 50, reward: 1e9, r: 1e9 }); assert.deepEqual([done.reward, done.r], [cfg.rewardCash, cfg.radius]);
  const pad = done.r + W.WORLD_SYNC.rewardPadM; assert.equal(W.sharesEventReward({ x: 100 + pad - 0.1, z: 50 }, done), true); assert.equal(W.sharesEventReward({ x: 100 + pad + 0.1, z: 50 }, done), false); assert.equal(W.sharesEventReward({ x: 100, z: 50 - pad - 0.1 }, done), false); assert.equal(W.sharesEventReward(null, done), false); assert.equal(W.sharesEventReward({ x: 0, z: 0 }, null), false);
  assert.equal(W.packBall(null), null); assert.deepEqual(W.cleanBall(W.packBall({ x: 1, z: 2, goals: 3 })), { x: 1, z: 2, vx: 0, vz: 0, goals: 3, celebrateTimer: 0 }); for (const j of [...JUNK, {}, [1, 2, 3, 4, 5]]) assert.equal(W.cleanBall(j), null); for (const v of BAD) assert.equal(W.cleanBall([1, 2, 3, 4, 5, v]), null);
  assert.equal(W.friendKicker({ x: 1, z: 2 }, { inCar: true }).radius, 1.55); assert.deepEqual(W.friendKicker({ x: 1, z: 2, vx: 99, vz: NaN }), { x: 1, z: 2, vx: 30, vz: 0, radius: 0.78 });
  const k = { i: 1, cx: 5, cz: 6, cyaw: 1, spd: 7 }; assert.deepEqual(W.cleanPropKnock(k, 10), { i: 1, carX: 5, carZ: 6, carYaw: 1, speed: 7 }); for (const j of [...JUNK, {}, { ...k, i: 10 }, { ...k, i: -1 }, { ...k, i: '1' }]) assert.equal(W.cleanPropKnock(j, 10), null); for (const key of ['cx', 'cz', 'cyaw', 'spd']) for (const v of BAD) assert.equal(W.cleanPropKnock({ ...k, [key]: v }, 10), null);
});

test('the police go for the nearest wanted player on foot, else the nearest in a car', () => {
  const at = { x: 100, z: 200 }; const p = (id, x, z, more = {}) => ({ id, x, z, stars: 1, ...more }); const who = (...l) => World.wantedTarget(l, at)?.id;
  assert.equal(who(p('a', 150, 200), p('b', 100, 230), p('c', 100, 280)), 'b'); assert.equal(who(p('a', 100, 230, { inCar: true }), p('b', 100, 290)), 'b'); assert.equal(who(p('a', 100, 290, { inCar: true }), p('b', 100, 230, { inCar: true })), 'b');
  assert.equal(who(p('a', 100, 210, { dead: true }), p('b', 100, 211, { indoors: true }), p('c', 100, 212, { stars: 0 }), null), undefined); assert.equal(World.nearestPlayer([{ id: 'x', x: NaN, z: 1 }, null], at), null);
});
