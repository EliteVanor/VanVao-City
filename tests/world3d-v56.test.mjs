// V_56: co-op vehicles: the driver or else the host owns each car; the host sends rows; wrecks,
// fires and respawns follow the owner; damage goes to the owner; lights follow the host's clock;
// twice the moving traffic.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/world3d-carsync-logic.js?v=124';
import { VEHICLE_SPECS } from '../js/world3d-logic.js?v=124';
import { trafficLane, TRAFFIC_LOOP_CENTERS } from '../js/world3d-city-logic.js?v=124';
import { newWreck } from '../js/world3d-wreck-logic.js?v=124';

const car = (o = {}) => ({ id: 'taxi', x: 10, y: 0, z: 20, yaw: 1.2345, speed: 8.888, wk: newWreck({ kind: 'car' }), ...o });

test('ownership: offline I own everything; online the driver owns, else the host', () => {
  assert.equal(S.carOwner(car(), {}), 'me');
  assert.equal(S.carOwner(car(), { connected: true, isHost: true, myId: 'h' }), 'me');
  assert.equal(S.carOwner(car(), { connected: true, isHost: false, myId: 'g', hostId: 'h' }), 'h');
  assert.equal(S.carOwner(car({ remoteDriverId: 'g2' }), { connected: true, isHost: true, myId: 'h' }), 'g2');
  assert.equal(S.carOwner(car({ remoteDriverId: 'g2' }), { connected: true, isHost: false, myId: 'g', hostId: 'h' }), 'g2');
  assert.equal(S.carOwner(car(), { connected: true, isHost: false, myId: 'g', hostId: 'h', iDrive: true }), 'me');
});

test('a car row packs and cleans back, rounded; junk rows are dropped', () => {
  const c = car({ npcDriver: {} });
  c.wk = { ...c.wk, hp: 42.4, state: 'burning', fuse: 2.345 };
  const row = S.packCar(c);
  const back = S.cleanCarRow(JSON.parse(JSON.stringify(row)));
  assert.deepEqual(back, { id: 'taxi', x: 10, y: 0, z: 20, yaw: 1.23, speed: 8.89, hp: 42, state: 'burning', fuse: 2.35, npc: true });
  assert.equal(S.cleanCarRow(null), null);
  assert.equal(S.cleanCarRow(['taxi', 1, 2]), null);
  assert.equal(S.cleanCarRow(['', 0, 0, 0, 0, 0, 100, 0, 0, 0]), null);
  assert.equal(S.cleanCarRow(['x', 0, 0, 0, 0, 0, 100, 7, 0, 0]), null, 'unknown state');
  assert.equal(S.cleanCarRow(['x', 'a', 0, 0, 0, 0, 100, 0, 0, 0]), null);
  assert.equal(S.cleanCarRow(['x', 1e9, 0, 0, 0, 0, 1e9, 0, 99, 0]).x, 500, 'clamped into the map');
});

test('rows for a guest: near cars every packet, far damage only on full packets, never their own car', () => {
  const near = car({ id: 'near', x: 0, z: 0 });
  const far = car({ id: 'far', x: 300, z: 0 });
  const farWreck = car({ id: 'farwreck', x: 300, z: 10 });
  farWreck.wk = { ...farWreck.wk, state: 'wreck', hp: 0 };
  const mine = car({ id: 'mine', x: 1, z: 1 });
  const peer = { x: 0, z: 0, inCarId: 'mine', seatIndex: 0 };
  const ids = (rows) => rows.map((r) => r[0]).sort();
  assert.deepEqual(ids(S.rowsForPeer([near, far, farWreck, mine], peer)), ['near']);
  assert.deepEqual(ids(S.rowsForPeer([near, far, farWreck, mine], peer, { full: true })), ['farwreck', 'near']);
  assert.deepEqual(ids(S.rowsForPeer([near, mine], { ...peer, seatIndex: 1 })), ['mine', 'near'], 'a passenger still gets the car');
  assert.deepEqual(S.rowsForPeer([near], null), []);
  const many = Array.from({ length: 80 }, (_, i) => car({ id: `c${i}`, x: i, z: 0 }));
  const capped = S.rowsForPeer(many, { x: 0, z: 0 });
  assert.equal(capped.length, S.CAR_SYNC.maxRows);
  assert.equal(capped[0][0], 'c0', 'nearest first');
});

test('wreck changes from the owner', () => {
  assert.equal(S.wreckChange('ok', 'ok'), null);
  assert.equal(S.wreckChange('ok', 'burning'), 'ignite');
  assert.equal(S.wreckChange('burning', 'wreck'), 'explode');
  assert.equal(S.wreckChange('ok', 'wreck'), 'wreck', 'missed the fire: a quiet wreck');
  assert.equal(S.wreckChange('wreck', 'ok'), 'respawn');
  assert.equal(S.wreckChange('burning', 'ok'), 'respawn');
  assert.equal(S.wreckChange('wreck', 'burning'), null);
});

test('damage requests and driver engine states are checked', () => {
  assert.deepEqual(S.cleanCarDmg({ car: 'taxi', n: 12.34, to: 'g2' }), { car: 'taxi', n: 12.3, to: 'g2' });
  assert.equal(S.cleanCarDmg({ car: 'taxi', n: 0 }), null);
  assert.equal(S.cleanCarDmg({ car: 'taxi', n: -5 }), null);
  assert.equal(S.cleanCarDmg({ n: 5 }), null);
  assert.equal(S.cleanCarDmg({ car: 'taxi', n: 1e6 }).n, S.CARDMG_MAX);
  assert.deepEqual(S.cleanDriverWreck({ carHp: 30, carSt: 'burning', carFuse: 2 }), { hp: 30, state: 'burning', fuse: 2 });
  assert.equal(S.cleanDriverWreck({ carHp: 30, carSt: 'lava' }), null);
  assert.equal(S.cleanDriverWreck({}), null);
});

test('traffic lights follow the host clock', () => {
  const off = S.lightOffset(3, 100);
  assert.ok(Math.abs(((100 + off) % 16) - 3) < 1e-9);
  assert.equal(S.lightOffset(NaN, 1), 0);
  assert.deepEqual(S.lightsAt(0), { nsLight: 'green', ewLight: 'red' });
  assert.deepEqual(S.lightsAt(7), { nsLight: 'yellow', ewLight: 'red' });
  assert.deepEqual(S.lightsAt(10), { nsLight: 'red', ewLight: 'green' });
  assert.deepEqual(S.lightsAt(15), { nsLight: 'red', ewLight: 'yellow' });
  assert.deepEqual(S.lightsAt(-1), S.lightsAt(15));
});

test('the first driver keeps the car', () => {
  assert.equal(S.seatTaken([null, null], 'a'), false);
  assert.equal(S.seatTaken(['a', null], 'a'), false);
  assert.equal(S.seatTaken(['a', null], 'b'), true);
});

test('twice the moving traffic: about 30 vehicles on routes, every one on a real lane', () => {
  const extra = new Set(['meowami-bus', 'purple-buggy', 'hills-jeep', 'garage-gt', 'pink-limo']);
  const moving = VEHICLE_SPECS.filter((v) => (!v.parked && v.loop) || extra.has(v.id));
  assert.ok(moving.length >= 30, `${moving.length} moving vehicles`);
  for (const v of moving.filter((m) => m.loop)) {
    assert.ok(TRAFFIC_LOOP_CENTERS[v.loop], `${v.id} loop ${v.loop}`);
    assert.ok(trafficLane(v.loop, v.kind), `${v.id} has a lane`);
  }
  const ids = VEHICLE_SPECS.map((v) => v.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
});

test('V_56: a full packet lists every damaged car, and a guest resets the ones it drops', () => {
  const car = (id, x, state = 'ok', hp = 100) => ({ id, x, y: 0, z: 0, yaw: 0, speed: 0, wk: { ...newWreck(100), state, hp } });
  const peer = { x: 0, z: 0 };
  // 60 healthy cars nearby fill the cap; a far wreck still makes it into the full packet.
  const many = Array.from({ length: 60 }, (_, i) => car(`c${i}`, i));
  const farWreck = car('far', 900, 'wreck', 0);
  const full = S.rowsForPeer([...many, farWreck], peer, { full: true });
  assert.ok(full.some((r) => r[0] === 'far'), 'the far wreck is listed');
  assert.ok(full.length <= S.CAR_SYNC.maxRows);
  // The guest still shows A as a wreck and B dented; the host lists neither now: both go back.
  const a = car('A', 0, 'wreck', 0);
  const b = car('B', 0, 'ok', 40);
  const driven = { ...car('D', 0, 'burning', 10), remoteDriverId: 'p2' };
  const mine = car('M', 0, 'wreck', 0);
  const fine = car('F', 0);
  const stale = S.staleDamaged([a, b, driven, mine, fine], new Set(['X']), { ownsCar: (c) => c.id === 'M' });
  assert.deepEqual(stale.map((c) => c.id), ['A', 'B']);
  assert.deepEqual(S.staleDamaged([a], new Set(['A'])), [], 'still listed: the row says what it is');
});
