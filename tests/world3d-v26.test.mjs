// V_26: vehicle damage and wrecks, smashable props, police cars that shoot, co-op combat effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../js/world3d-wreck-logic.js?v=117';
import { VEHICLE_SPECS, PROP_COLLIDERS } from '../js/world3d-logic.js?v=117';

const R = W.WRECK_RULES;

test('vehicle HP: by kind, tougher for police, fire trucks and ambulances; every spec has HP', () => {
  assert.equal(W.vehicleMaxHp({ kind: 'car' }), 100);
  assert.equal(W.vehicleMaxHp({ kind: 'bike' }), 45);
  assert.ok(W.vehicleMaxHp({ kind: 'car', police: true }) > 100);
  assert.ok(W.vehicleMaxHp({ kind: 'car', firetruck: true }) > W.vehicleMaxHp({ kind: 'car', police: true }));
  for (const s of VEHICLE_SPECS) assert.ok(W.vehicleMaxHp(s) >= 45, `${s.id} has HP`);
});

test('vehicle stages: dents, then white smoke, black smoke, fire, wreck', () => {
  let w = W.newWreck({ kind: 'car' });
  assert.equal(W.vehicleStage(w), 'ok');
  assert.equal(W.dentAmount(w), 0);
  const seen = [];
  for (let i = 0; i < 12; i++) {
    const r = W.damageVehicle(w, 10);
    w = r.w;
    const s = W.vehicleStage(w);
    if (seen.at(-1) !== s) seen.push(s);
    if (r.lit) break;
  }
  assert.deepEqual(seen, ['ok', 'dented', 'smoke', 'black', 'fire']);
  assert.ok(W.dentAmount({ ...W.newWreck({ kind: 'car' }), hp: 40 }) > 0);
  // A burning car takes no more damage.
  assert.equal(W.damageVehicle(w, 50).w, w);
  assert.equal(W.damageVehicle(W.newWreck({}), -20).w.hp, 100, 'negative damage does nothing');
});

test('fuse: it explodes 4 s after the engine reaches 0, once', () => {
  let w = W.damageVehicle(W.newWreck({ kind: 'car' }), 500).w;
  assert.equal(w.state, 'burning');
  let t = 0;
  let booms = 0;
  while (t < 6) {
    const r = W.stepWreck(w, 0.05);
    w = r.w;
    t += 0.05;
    if (r.exploded) { booms++; assert.ok(Math.abs(t - R.fuseS) < 0.06, `exploded at ${t}`); }
  }
  assert.equal(booms, 1);
  assert.equal(w.state, 'wreck');
  assert.equal(W.vehicleDrivable(w), false);
  assert.equal(W.stepWreck(w, -5).w.wreckT, w.wreckT, 'a negative dt does nothing');
});

test('wreck respawn: after 30 s, only with nobody near', () => {
  let w = { ...W.newWreck({ kind: 'car' }), hp: 0, state: 'wreck', wreckT: 0 };
  let r = W.stepWreck(w, 31, { nobodyNear: false });
  assert.equal(r.respawn, false, 'someone is near: it waits');
  r = W.stepWreck(r.w, 0.1, { nobodyNear: true });
  assert.equal(r.respawn, true);
  assert.equal(r.w.state, 'ok');
  assert.equal(r.w.hp, r.w.max);
  assert.equal(W.stepWreck({ ...w, wreckT: 10 }, 1, { nobodyNear: true }).respawn, false, 'not before 30 s');
});

test('crash damage: only the speed lost above 7 m/s hurts', () => {
  assert.equal(W.crashDamage(12, 8), 0);
  assert.equal(W.crashDamage(20, 2), Math.round(11 * R.crashDmgPerMs));
  assert.equal(W.crashDamage(-20, -2), Math.round(11 * R.crashDmgPerMs), 'reversing counts too');
  assert.equal(W.crashDamage(5, 30), 0, 'speeding up is not a crash');
});

test('blast: about 6 m, full at the centre, falls off, nothing outside', () => {
  assert.equal(R.blastR, 6);
  assert.equal(W.blastFalloff(0), 1);
  assert.ok(Math.abs(W.blastFalloff(6) - 0.3) < 1e-9);
  assert.equal(W.blastFalloff(6.01), 0);
  const hits = W.blastHits({ x: 0, z: 0 }, [{ x: 1, z: 0 }, { x: 5, z: 0 }, { x: 9, z: 0 }]);
  assert.equal(hits.length, 2);
  assert.ok(hits[0].falloff > hits[1].falloff);
});

test('props: the small street things are smashable; poles, lamps and palms stay solid', () => {
  for (const k of ['kiosk', 'cafe', 'stools', 'bench', 'hydrant', 'scooter', 'signal', 'sign', 'bin']) assert.ok(W.isSmashable(k), k);
  for (const k of ['pole', 'lamp', 'palm', 'stall']) assert.equal(W.isSmashable(k), false, k);
  for (const k of Object.keys(PROP_COLLIDERS)) assert.ok(W.isSmashable(k) || ['pole', 'lamp', 'palm', 'stall'].includes(k), `${k} is decided`);
});

test('props: a car knocks it along its heading and loses a little speed; slow cars only bump', () => {
  const p = W.newProp('bench', 0, 5);
  assert.equal(W.knockProp(p, { carX: 0, carZ: 0, carYaw: 0, speed: 2 }), null);
  const r = W.knockProp(p, { carX: 0, carZ: 0, carYaw: 0, speed: 14 });
  assert.ok(r.p.vz > 5, `flies forward (${r.p.vz})`);
  assert.ok(r.p.vy > 0);
  assert.ok(r.slowMul < 1 && r.slowMul > 0.5);
  assert.equal(r.p.down, true);
  assert.equal(W.knockProp(r.p, { carX: 0, carZ: 0, speed: 14 }), null, 'already down');
  const heavy = W.knockProp(W.newProp('kiosk', 0, 5), { carX: 0, carZ: 0, carYaw: 0, speed: 14 });
  assert.ok(heavy.p.vz < r.p.vz, 'a kiosk flies less far than a bench');
  assert.ok(heavy.slowMul < r.slowMul, 'and slows the car more');
});

test('props: it lands, settles, then goes home after 60 s with nobody near', () => {
  let p = W.knockProp(W.newProp('hydrant', 10, 10, 0.5), { carX: 10, carZ: 6, carYaw: 0, speed: 16 }).p;
  let t = 0;
  let r;
  for (; t < 5; t += 0.05) { r = W.stepProp(p, 0.05); p = r.p; }
  assert.equal(p.y, 0, 'on the ground');
  assert.equal(p.airborne, false);
  assert.ok(Math.hypot(p.x - 10, p.z - 10) > 2, 'away from home');
  const settled = { x: p.x, z: p.z };
  r = W.stepProp(p, 0.05);
  assert.ok(Math.abs(r.p.x - settled.x) < 1e-6, 'it stopped moving');
  p = { ...p, t: 61 };
  assert.equal(W.stepProp(p, 0.05, { nobodyNear: false }).reset, false);
  r = W.stepProp(p, 0.05, { nobodyNear: true });
  assert.equal(r.reset, true);
  assert.deepEqual([r.p.x, r.p.z, r.p.yaw, r.p.down], [10, 10, 0.5, false]);
});

test('police cars: fire at 3 stars within range, never into rooms; hit chance falls with distance', () => {
  assert.equal(W.policeCarCanFire({ stars: 2, dist: 10 }), false);
  assert.equal(W.policeCarCanFire({ stars: 3, dist: 10 }), true);
  assert.equal(W.policeCarCanFire({ stars: 3, dist: 50 }), false);
  assert.equal(W.policeCarCanFire({ stars: 3, dist: 10, inRoom: true }), false);
  assert.equal(W.policeCarCanFire({ stars: 3, dist: 10, cd: 0.2 }), false);
  assert.ok(W.policeHitChance(5) > W.policeHitChance(28));
  assert.ok(W.policeHitChance(5, 30) < W.policeHitChance(5, 0), 'a fast car is harder to hit');
  assert.ok(W.policeHitChance(100) >= 0.15);
});

test('co-op fx: only known kinds, numbers clamped, tracers capped, rate limited', () => {
  assert.equal(W.cleanFx({ k: 'nuke', x: 0 }), null);
  assert.equal(W.cleanFx(null), null);
  const s = W.cleanFx({ k: 'shot', x: 0, y: 1, z: 0, x2: 9999, z2: 0, extra: '<script>' });
  assert.equal(s.extra, undefined);
  assert.ok(Math.hypot(s.x2 - s.x, s.z2 - s.z) <= 130.001);
  assert.equal(W.cleanFx({ k: 'boom', x: 'a', r: 99 }).r, 12);
  assert.equal(W.cleanFx({ k: 'carboom', car: 'x'.repeat(99) }).car.length, 32);
  let b = null;
  let ok = 0;
  for (let i = 0; i < 100; i++) { const r = W.fxAllow(b, 0); b = r.bucket; if (r.ok) ok++; }
  assert.equal(ok, W.FX_RATE.burst, 'a burst at one instant is capped');
  const later = W.fxAllow(b, 1);
  assert.equal(later.ok, true, 'tokens come back over time');
});
