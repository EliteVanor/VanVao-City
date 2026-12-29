// The police chase and the wrecks, as a player sees them. V_128: what nothing noticed when it broke (tools/mutate.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/world3d-police-logic.js?v=134';
import * as W from '../js/world3d-wreck-logic.js?v=134';
import { bucketAllow } from '../js/world3d-mp-logic.js?v=134';

const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
const nearXZ = (p, x, z, d = 1e-6) => { near(p.x, x, d); near(p.z, z, d); };
const { CHASE, HELI_CHASE: H } = P;

test('no more officers shoot than the stars allow, whatever the number', () => {
  assert.equal(P.shootersFor(-3), P.shootersFor(0)); assert.equal(P.shootersFor(99), P.shootersFor(5)); assert.ok(P.shootersFor(5) > P.shootersFor(0));
});

test('the station sends its nearest free cars, and counts those already out', () => {
  const car = (x, z, more = {}) => ({ police: true, station: true, parked: true, x, z, ...more });
  const me = { x: 50, z: 60 }; const [a, b, c] = [car(50, 90), car(50, 70), car(90, 60)];
  assert.deepEqual(P.pickStationCars([a, b, c], me, 2), [b, a]); assert.deepEqual(P.pickStationCars([a, b, car(0, 0, { dispatched: true })], me, 2), [b]);
  assert.deepEqual(P.pickStationCars([a, car(0, 0, { dispatched: true })], me, 1), []); assert.deepEqual(P.pickStationCars([a], me, 0), []); assert.deepEqual(P.pickStationCars([a], null, 2), []);
  assert.deepEqual(P.pickStationCars([car(50, 61, { seatsState: ['me'] }), car(50, 62, { wk: { state: 'wreck' } }), car(50, 63, { parked: false }), a], me, 2), [a]);
});

test('the helicopter flies to you, circles at its height with its nose on you, and the second one opposite', () => {
  const me = { x: 100, z: 50, ground: 3 }; const home = { x: 0, y: 5, z: 0 };
  const fly = (phase) => { let h = { x: 0, y: 5, z: 0, yaw: 0 }; for (let i = 0; i < 1200; i++) h = P.stepHeliChase(h, me, home, 1 / 60, phase); return h; };
  const h = fly(0); near(Math.hypot(h.x - 100, h.z - 50), H.orbitR, 0.2); near(h.y, 3 + H.height, 1e-3); near(Math.atan2(100 - h.x, 50 - h.z), h.yaw, 1e-6); assert.equal(h.landed, false);
  near(h.ang, 20 * H.orbitRate, 1e-6); nearXZ(h, 100 + Math.cos(h.ang) * H.orbitR, 50 + Math.sin(h.ang) * H.orbitR, 0.2);
  const two = fly(Math.PI); near(Math.hypot(two.x - h.x, two.z - h.z), 2 * H.orbitR, 0.4);
  const far = P.stepHeliChase({ x: 0, y: 5, z: 0, ang: 0 }, me, home, 0.5); near(far.speed, H.speed, 1e-6); near(Math.hypot(far.x, far.z), H.speed / 2, 1e-6); near(far.y, 5 + H.climb / 2);
  assert.equal(P.stepHeliChase({ x: 0, y: 5, z: 0 }, me, home, 0).speed, 0);
});

test('with nobody to chase it flies home high, comes down there and lands, nose where it flies', () => {
  const home = { x: 100, y: 5, z: 40 }; let h = { x: 0, y: 6, z: 40, yaw: 2, ang: 1 };
  h = P.stepHeliChase(h, null, home, 0.1); near(h.yaw, Math.PI / 2); assert.ok(h.y > 6, 'up first'); assert.equal(h.ang, 1);
  let top = 0; for (let i = 0; i < 900 && !h.landed; i++) { h = P.stepHeliChase(h, null, home, 1 / 60); top = Math.max(top, h.y); }
  assert.equal(h.landed, true); nearXZ(h, 100, 40, 0.5); near(h.y, 5, 0.05); near(top, 5 + H.height * 0.6, 0.2);
  assert.equal(P.stepHeliChase({ ...home, yaw: 1.5 }, null, home, 0.1).yaw, 1.5, 'at rest it keeps its nose');
  assert.ok(P.stepHeliChase({ x: 0, y: 60, z: 40, yaw: 0 }, null, home, 0.1).y === 60, 'and does not dive on its way');
});

test('two chasers take two roads: the one behind in the ring goes round', () => {
  const [a, b, c] = [{ id: 'a', chaseSlot: 0 }, { id: 'b', chaseSlot: 1 }, { id: 'c' }].map((o, i) => ({ ...o, chaseId: 'me', chaseRoute: { edges: [`e${i}`] } }));
  assert.deepEqual([...P.chaseAvoid(b, [a, b, c])], ['e0', 'e2']); assert.deepEqual([...P.chaseAvoid(a, [a, b, c])], []); assert.deepEqual([...P.chaseAvoid(c, [a, b, c])], ['e0']);
  assert.deepEqual([...P.chaseAvoid(b, [{ ...a, chaseId: 'friend' }, { ...c, chaseRoute: null }])], []);
});

test('you fly: a car waits on the road below, and drives there by road first', () => {
  const car = { x: 10, z: 20 }; const route = { points: [{ x: 10, z: 20 }, { x: 10, z: 60 }, { x: 90, z: 60 }], i: 1 };
  assert.deepEqual(P.holdAim(car, { x: 15, z: 22 }, route), { x: 15, z: 22, mode: 'hold', speed: 0 });
  const go = P.holdAim(car, { x: 90, z: 60 }, route); nearXZ(go, 10, 60); assert.equal(go.mode, 'route'); assert.equal(go.speed, CHASE.speed);
  nearXZ(P.holdAim(car, { x: 90, z: 60 }, { ...route, i: 9 }), 90, 60); nearXZ(P.holdAim(car, { x: 90, z: 60 }, { points: route.points }), 10, 60);
  const last = P.holdAim(car, { x: 10, z: 30 }, { points: [{ x: 1, z: 1 }] }); nearXZ(last, 10, 30); near(last.speed, 2 + 1 * CHASE.arriveGain);
  nearXZ(P.holdAim(car, { x: 10, z: 30 }, null), 10, 30);
});

test('after the chase it drives back by road, and is home near the end of it', () => {
  const points = [{ x: 10, z: 20 }, { x: 10, z: 60 }, { x: 90, z: 60 }];
  assert.deepEqual(P.homeAim({ x: 10, z: 21 }, { points, i: 1 }), { x: 10, z: 60, i: 1, done: false }); assert.deepEqual(P.homeAim({ x: 10, z: 58 }, { points, i: 1 }), { x: 90, z: 60, i: 2, done: false });
  assert.equal(P.homeAim({ x: 86, z: 61 }, { points, i: 2 }).done, true); assert.equal(P.homeAim({ x: 86, z: 61 }, { points: [points[2]] }).done, true); assert.equal(P.homeAim({ x: 1, z: 1 }, null).done, true);
});

test('the places around you turn with you, and a ram aims at where you will be', () => {
  const me = { x: 100, z: 50, yaw: Math.PI / 2, speed: 10 }; // nose to +x
  nearXZ(P.chaseSlot(0, me), 90, 50); nearXZ(P.chaseSlot(7, me), 110, 50); nearXZ(P.chaseSlot(3, me), 100, 40); nearXZ(P.chaseSlot(4, me), 100, 60); nearXZ(P.chaseSlot(-1, me), 110, 50); nearXZ(P.chaseSlot(0, { x: 100, z: 50 }), 100, 40);
  nearXZ(P.leadPoint(me), 105, 50); nearXZ(P.leadPoint({ ...me, yaw: 0 }), 100, 55); nearXZ(P.leadPoint({ x: 1, z: 2 }), 1, 2);
});

test('how a police car drives at you: ram, close the ring, or by road', () => {
  const me = { x: 100, z: 50, yaw: 0, speed: 4 }; const route = { points: [{ x: 0, z: 0 }, { x: 0, z: 50 }, { x: 90, z: 50 }], i: 1 };
  const ram = P.chaseAim({ x: 90, z: 50 }, me, 0, true, route); assert.equal(ram.mode, 'ram'); nearXZ(ram, 100, 52);
  const ring = P.chaseAim({ x: 100, z: 38 }, me, 0, true, route, { canRam: false }); assert.equal(ring.mode, 'slot'); nearXZ(ring, 100, 40); near(ring.speed, 4 + 2 * CHASE.arriveGain);
  const road = P.chaseAim({ x: 90, z: 50 }, me, 0, false, route); assert.equal(road.mode, 'route'); nearXZ(road, 0, 50); nearXZ(P.chaseAim({ x: 0, z: 50 }, me, 0, true, { ...route, i: 9 }), 90, 50);
  nearXZ(P.chaseAim({ x: 0, z: 50 }, me, 0, true, { points: route.points }), 0, 50); nearXZ(P.chaseAim({ x: 0, z: 50 }, me, 0, true, null), 100, 50); nearXZ(P.chaseAim({ x: 0, z: 50 }, me, 0, true, { points: [{ x: 7, z: 7 }] }), 100, 50);
  assert.equal(P.chaseNeedsReplan({ at: 10, points: [{ x: 90, z: 50 }] }, me, 10.5), false); assert.equal(P.chaseNeedsReplan({ at: 10, points: [{ x: 90, z: 30 }] }, me, 10.5), true);
});

test('chasers keep apart: they aim apart, ease off behind one another, and never stand in each other', () => {
  const car = { x: 50, z: 50, yaw: 0 }; const aim = { x: 50, z: 70 };
  assert.deepEqual(P.spreadAim(aim, car, [car, { x: 50, z: 90 }]), aim);
  const beside = P.spreadAim(aim, car, [{ x: 53.5, z: 50 }]); near(beside.x, 50 - 0.5 * 20 * 0.8); near(beside.z, 70); const before = P.spreadAim(aim, car, [{ x: 50, z: 53.5 }]); near(before.z, 70 - 0.5 * 20 * 0.8);
  near(P.spreadAim({ x: 50, z: 51 }, car, [{ x: 53.5, z: 50 }]).x, 50 - 0.5 * 6 * 0.8);
  assert.equal(P.chaserAhead(car, [car, { x: 51, z: 55 }]), true);
  for (const o of [{ x: 53, z: 55 }, { x: 50, z: 45 }, { x: 50, z: 58 }]) assert.equal(P.chaserAhead(car, [o]), false);
  const east = { ...car, yaw: Math.PI / 2 }; assert.equal(P.chaserAhead(east, [{ x: 55, z: 51 }]), true); assert.equal(P.chaserAhead(east, [{ x: 55, z: 53 }]), false); assert.equal(P.chaserAhead({ x: 50, z: 50 }, [{ x: 50, z: 55 }]), true);
  nearXZ(P.pushApart(car, [car, { x: 48, z: 50 }], 4), 52, 50); nearXZ(P.pushApart(car, [{ x: 50, z: 52 }], 4), 50, 48); nearXZ(P.pushApart(car, [{ x: 50, z: 50 }], 4), 54, 50); nearXZ(P.pushApart(car, [{ x: 50, z: 56 }], 4), 50, 50);
  const [a, b] = P.separateCars([{ x: 50, z: 50 }, { x: 50, z: 52 }], 4); nearXZ(a, 50, 49); nearXZ(b, 50, 53);
  const [c, d] = P.separateCars([{ x: 53, z: 54 }, { x: 53, z: 54 }], 4); nearXZ(c, 51, 54); nearXZ(d, 55, 54);
});

test('a police car against a wall backs out for a moment, then tries again', () => {
  let st = null; let r; let t = 0;
  while (!(r = P.stepStuck(st, { speed: 8, want: 15, hitWall: true, dt: 0.1 })).reverse) { st = r.st; t += 0.1; assert.ok(t < 5); }
  near(t, CHASE.stuckS, 0.11); st = r.st; let back = 0; while ((r = P.stepStuck(st, { want: 15, dt: 0.1 })).reverse) { st = r.st; back += 0.1; assert.ok(back < 5); } near(back, CHASE.reverseS, 0.11);
  near(r.st.t, 0); assert.equal(P.stepStuck({ t: 1.39 }, { speed: 0, want: 15, dt: 0.1 }).reverse, true); assert.equal(P.stepStuck({ t: 1.39 }, { speed: 0, want: 2, dt: 0.1 }).reverse, false, 'it does not want to go'); assert.equal(P.stepStuck({ t: 1.39 }, { speed: 9, want: 15, dt: 0.1 }).st.t, 0);
});

test('a place close behind: back into it', () => {
  const car = { x: 50, z: 50, yaw: Math.PI / 2 };
  assert.equal(P.slotBehind(car, { x: 44, z: 50 }), true); assert.equal(P.slotBehind(car, { x: 56, z: 50 }), false); assert.equal(P.slotBehind(car, { x: 50, z: 58 }), false); assert.equal(P.slotBehind(car, { x: 49, z: 50 }), false); assert.equal(P.slotBehind(car, { x: 30, z: 50 }), false);
  assert.equal(P.slotBehind({ x: 50, z: 50 }, { x: 50, z: 43 }), true); assert.equal(P.slotBehind({ x: 50, z: 50, yaw: Math.PI }, { x: 52, z: 57 }), true);
});

test('each chaser keeps its place, a new one takes the nearest free one, the ninth shares', () => {
  const me = { x: 100, z: 50, yaw: 0 };
  assert.deepEqual(P.assignSlots([{ x: 0, z: 0, slot: 3 }, { x: 100, z: 62 }, { x: 100, z: 63 }, { x: 89, z: 50, slot: 3 }], me).slice(0, 2), [3, 7]);
  const three = P.assignSlots([{ x: 100, z: 63 }, { x: 100.5, z: 62 }, { x: 88, z: 50 }], me); assert.equal(three[0], 7); assert.equal(three[1], 5); assert.equal(three[2], 4);
  const nine = P.assignSlots(Array.from({ length: 9 }, () => ({ x: 100, z: 63 })), me); assert.equal(new Set(nine.slice(0, 8)).size, 8); assert.ok(nine[8] >= 0 && nine[8] < 8);
});

// ---- wrecks ----
const RW = W.WRECK_RULES;
test('a car on its way down: dents, white smoke, black smoke, fire, wreck, and home again', () => {
  const at = (hp) => ({ ...W.newWreck({ kind: 'car' }), hp }); assert.deepEqual([100, 74, 49, 24].map((h) => W.vehicleStage(at(h))), ['ok', 'dented', 'smoke', 'black']);
  assert.equal(W.vehicleStage(null), 'ok'); assert.equal(W.vehicleStage({ ...at(0), state: 'burning' }), 'fire'); assert.equal(W.vehicleStage({ ...at(0), state: 'wreck' }), 'wreck');
  assert.equal(W.dentAmount(null), 0); assert.equal(W.dentAmount({ ...at(100), state: 'wreck' }), 1); assert.equal(W.dentAmount(at(75)), 0); near(W.dentAmount(at(50)), 1 / 3); near(W.dentAmount(at(0)), 1);
  const w = at(50); assert.equal(W.damageVehicle(w, 0).w, w); assert.equal(W.damageVehicle(w, -5).w, w);
  let { w: x } = W.damageVehicle(w, 10); assert.equal(x.barT, RW.barS); x = W.stepWreck(x, 1).w; near(x.barT, RW.barS - 1); x = W.stepWreck(x, 9).w; assert.equal(x.barT, 0); assert.equal(W.stepWreck(x, 1).w, x, 'nothing to do: the same one');
  let b = W.damageVehicle(w, 60).w; assert.equal(b.state, 'burning'); b = W.stepWreck(b, RW.fuseS - 0.1); assert.equal(b.exploded, false); near(b.w.barT, 0); b = W.stepWreck(b.w, 0.2); assert.equal(b.exploded, true); assert.equal(b.w.state, 'wreck');
  assert.equal(W.stepWreck(b.w, RW.respawnS, { nobodyNear: false }).respawn, false); const home = W.stepWreck(b.w, RW.respawnS, { nobodyNear: true }); assert.equal(home.respawn, true); assert.equal(home.w.hp, 100);
  assert.deepEqual(W.stepWreck(null, 1), { w: null, exploded: false, respawn: false });
});

test('a bin hit by a car flies ahead of it and away from its middle, lands flat, slides out and lies still', () => {
  const kind = Object.keys(W.SMASHABLE).find((k) => W.SMASHABLE[k].mass <= 1); const m = W.SMASHABLE[kind].mass;
  const hit = (o) => W.knockProp(W.newProp(kind, 100, 50), { carX: 100, carZ: 48, carYaw: 0, speed: 10, ...o })?.p;
  const p = hit(); assert.ok(p.vz > 0); near(p.vx, 0); near(p.vz, 1.25 * Math.min(1.6, 9 / (m * 6)) * 10); near(p.vy, Math.min(9, 2.5 + 3.5 / m)); near(p.tumble, 7 / m); assert.ok(Math.abs(p.spin) <= 5 / m);
  const side = hit({ carX: 98, carZ: 50, carYaw: Math.PI / 2 }); assert.ok(side.vx > 0); near(side.vz, 0); assert.ok(hit({ carZ: 52, speed: -10 }).vz < 0, 'backing into it'); assert.ok(hit({ carX: 97 }).vx > 0); near(hit({ carZ: 40 }).vz, p.vz, 1e-6); // how far its middle is does not matter
  assert.ok(Math.abs(hit({ seed: 1 }).spin - hit({ seed: 9 }).spin) > 0.01); assert.equal(hit({ speed: 2 }), undefined); assert.equal(W.knockProp(p, { carX: 0, carZ: 0, speed: 20 }), null, 'already down');
  let q = p; let top = 0; let bounced = 0; const up = W.stepProp(p, 0.05).p; near(up.z, 50 + p.vz * 0.05); near(up.y, (p.vy - 1) * 0.05); near(up.rx, p.tumble * 0.05); near(up.yaw, p.spin * 0.05);
  for (let i = 0; i < 300; i++) { const was = q; q = W.stepProp(q, 1 / 60).p; top = Math.max(top, q.y); if (was.vy < -3 && q.vy > 0) { bounced++; near(q.vy, (-was.vy + 20 / 60) * 0.3); } assert.ok(q.y >= 0); }
  assert.ok(top > 0.3 && top < 3); assert.ok(bounced >= 1); assert.equal(q.airborne, false); assert.equal(q.y, 0); assert.equal(q.rz, 0); assert.ok(q.z > 55 && q.z < 90, `slid to ${q.z}`);
  const turn = q.rx / (Math.PI / 2); near(turn, Math.round(turn), 0.05); const still = W.stepProp(q, 1 / 60).p; assert.equal(still.z, q.z); near(q.t, 5, 1e-6);
  assert.equal(W.stepProp({ ...q, t: 60 }, 0.1, { nobodyNear: false }).reset, false); const back = W.stepProp({ ...q, t: 60 }, 0.1, { nobodyNear: true }); assert.equal(back.reset, true); assert.equal(back.p.z, 50); assert.equal(back.p.down, false);
  const stand = W.newProp(kind, 1, 2); assert.equal(W.stepProp(stand, 1).p, stand); near(W.stepProp(p, 5).p.t, 0.1); // a long frame counts as a tenth
  near(W.stepProp({ ...p, y: 2.2, vy: -9 }, 0.1, { groundY: 2 }).p.y, 2);
});

test('the police hit less from far and when you drive fast', () => {
  near(W.policeHitChance(9), 0.65); near(W.policeHitChance(9, 12), 0.45); near(W.policeHitChance(9, -12), 0.45); near(W.policeHitChance(9, 90), 0.3); near(W.policeHitChance(0), 0.85); near(W.policeHitChance(500), 0.15);
});

test('an effect from a friend: only its own fields, numbers in range, a tracer no longer than a gun shoots', () => {
  const shot = W.cleanFx({ k: 'shot', x: 0, y: 2, z: 0, x2: 300, y2: 5, z2: 400, r: 9, n: 5, to: 'me' });
  assert.deepEqual(Object.keys(shot).sort(), ['k', 't', 'x', 'x2', 'y', 'y2', 'z', 'z2']); near(shot.x2, 78); near(shot.z2, 104); assert.equal(shot.y2, 5);
  const short = W.cleanFx({ k: 'shot', x: 10, y: 2, z: 20, x2: 40, z2: 60 }); assert.deepEqual([short.x2, short.y2, short.z2], [40, 2, 60]); const moved = W.cleanFx({ k: 'shot', x: 100, y: 0, z: 100, x2: 400, y2: 0, z2: 100 }); near(moved.x2, 230); near(moved.z2, 100);
  assert.equal(W.cleanFx({ k: 'boom', r: 99 }).r, 12); assert.equal(W.cleanFx({ k: 'boom' }).r, 4); assert.equal(W.cleanFx({ k: 'boom', car: 'x' }).car, undefined); assert.equal(W.cleanFx({ k: 'carboom', car: 'taxi', r: 2 }).car, 'taxi'); assert.equal(W.cleanFx({ k: 'carboom', car: 7 }).car, undefined);
  assert.equal(W.cleanFx({ k: 'hit', n: 7.6, x2: 1, r: 3 }).n, 8); assert.equal(W.cleanFx({ k: 'hit', x: 1, r: 3 }).r, undefined); assert.equal(W.cleanFx({ k: 'die', n: 3 }).n, undefined); assert.equal(W.cleanFx({ k: 'die', by: 'an' }).by, 'an'); assert.equal(W.cleanFx({ k: 'die', by: 5 }).by, undefined); assert.equal('by' in W.cleanFx({ k: 'die', by: '' }), false); assert.equal(W.cleanFx({ k: 'boom', by: 'an' }).by, undefined);
  assert.equal(W.cleanFx({ k: 'pvp', to: '', w: 'rod' }), null); assert.equal(W.cleanFx({ k: 'pvp', to: 5, w: 'rod' }), null); assert.equal(W.cleanFx({ k: 'pvp', to: 'me', w: 5 }), null); const p = W.cleanFx({ k: 'pvp', to: 'me', w: 'rod', n: NaN }); assert.deepEqual([p.to, p.w, p.n], ['me', 'rod', 1]);
  for (const v of ['5', NaN, Infinity, null, {}]) assert.equal(W.cleanFx({ k: 'boom', x: v }).x, 0);
});

test('a friend who floods effects is slowed down, and gets room again with time', () => {
  let b = null; let ok = 0; for (let i = 0; i < 100; i++) { const r = bucketAllow(b, 50, W.FX_RATE); b = r.bucket; ok += r.ok; } assert.equal(ok, W.FX_RATE.burst);
  ok = 0; for (let i = 0; i < 100; i++) { const r = bucketAllow(b, 51, W.FX_RATE); b = r.bucket; ok += r.ok; } assert.equal(ok, W.FX_RATE.perS);
});
