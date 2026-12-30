// The rules of a fight, as a player feels them. V_128: these are the ones nothing noticed when they broke (tools/mutate.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/world3d-combat-logic.js?v=136';

const R = C.COMBAT_RULES;
const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
const run = (f, s, opt, dt = 0.1) => { let dot = 0; for (let t = 0; t < s - 1e-9; t += dt) { const r = C.stepFighter(f, dt, opt); f = r.f; dot += r.dot; } return { f, dot }; };

test('each kind of hit leaves its own mark, and no other', () => {
  const marks = { bleeding: 'bleed', burning: 'burn', poison: 'poison', slow: 'slow', stun: 'stun' };
  for (const [attr, mark] of Object.entries(marks)) {
    const { f } = C.applyDamage(C.newFighter(), 10, [attr]);
    for (const m of Object.values(marks)) assert.equal(f[m] > 0, m === mark, `${attr}: ${m}`);
  }
  assert.equal(C.applyDamage(C.newFighter(), 1, ['stun'], { stunS: 5 }).f.stun, 5);
  assert.equal(C.applyDamage(C.newFighter(), 1, ['stun'], {}).f.stun, 2);
  assert.equal(C.applyDamage({ ...C.newFighter(), stun: 9 }, 1, ['stun'], { stunS: 5 }).f.stun, 9, 'a short stun does not end a long one');
});

test('bleeding, fire and poison take what they say in all, then stop; slow and stun wear off', () => {
  for (const [mark, dps, s] of [['bleed', R.bleedDps, R.bleedS], ['burn', R.burnDps, R.burnS], ['poison', R.poisonDps, R.poisonS]]) {
    const { f, dot } = run({ ...C.newFighter(), [mark]: s }, s + 1, { regen: false });
    near(dot, dps * s, 1e-6); near(f.hp, 100 - dps * s, 1e-6); assert.equal(f[mark], 0);
  }
  near(run({ ...C.newFighter(), burn: 0.05 }, 1, { regen: false }).dot, R.burnDps * 0.05); // the last bit is not a whole frame
  const { f } = run({ ...C.newFighter(), slow: 1, stun: 0.5 }, 0.6);
  assert.equal(f.stun, 0); near(f.slow, 0.4); assert.equal(C.moveMul(f), R.slowMul);
  assert.equal(C.moveMul(run(f, 0.5).f), 1);
  assert.equal(C.moveMul({ ...f, stun: 1 }), 0); assert.equal(C.moveMul({ ...f, dead: true }), 0); assert.equal(C.moveMul(null), 0);
});

test('one that dies of poison is dead, starts to fall now, and stops losing blood', () => {
  const r = C.stepFighter({ ...C.newFighter(), hp: 0.1, poison: 3, deathT: 7 }, 0.1);
  assert.equal(r.killed, true); assert.equal(r.f.dead, true); assert.equal(r.f.hp, 0); assert.equal(r.f.deathT, 0);
  const later = C.stepFighter(r.f, 0.5);
  assert.equal(later.killed, false); assert.equal(later.dot, 0); near(later.f.deathT, 0.5);
  const shot = C.applyDamage({ ...C.newFighter(), deathT: 7, poison: 3 }, 500, ['bleeding', 'burning']);
  assert.equal(shot.killed, true); assert.equal(shot.lost, 100);
  assert.deepEqual([shot.f.deathT, shot.f.bleed, shot.f.burn, shot.f.poison], [0, 0, 0, 0]);
});

test('hearts come back at the same pace for a small and a big fighter, up to half', () => {
  for (const max of [100, 200]) {
    const hurt = { ...C.newFighter(max), hp: 10, sinceHit: R.regenDelayS };
    near(C.stepFighter(hurt, 1).f.hp, 10 + R.regenPerS * max / 100);
    near(run(hurt, 30).f.hp, max * R.regenTo);
  }
});

test('the fall: from standing to flat and dark, leaning in the middle', () => {
  const at = (k) => C.deathPose(R.deathS * k);
  assert.deepEqual(at(0), { scaleY: 1, scaleXZ: 1, tilt: 0, grey: 0, dark: 0, puff: false });
  near(at(0.5).scaleY, 0.61); near(at(0.5).scaleXZ, 1.175); near(at(0.5).tilt, 0.35); assert.equal(at(0.5).grey, 1);
  near(at(1).scaleY, 0.22); near(at(1).scaleXZ, 1.35); near(at(1).tilt, 0); assert.equal(at(1).dark, 1); assert.equal(at(1).puff, true);
});

// ---- the bag ----
const gun = C.WEAPONS.find((w) => w.mag > 0 && w.price > 0 && w.cat === 'primary');
const other = C.WEAPONS.find((w) => w.mag > 0 && w.price > 0 && w.cat === 'primary' && w.id !== gun.id);

test('a new bag: rounds only for what shoots, the first of each kind at hand', () => {
  const lo = C.newLoadout(['punch', gun.id, other.id, 'no-such-thing']);
  assert.deepEqual(Object.keys(lo.ammo), [gun.id, other.id]); assert.deepEqual(lo.ammo[gun.id], { mag: gun.mag, reserve: gun.reserve });
  assert.equal(lo.slots.primary, gun.id); assert.equal(lo.active, 'melee', 'no pistol: the fists');
  assert.equal(C.newLoadout().active, 'backup');
});

test('a saved bag comes back as it was, and junk in it does not', () => {
  const saved = { ...C.buyWeapon(C.buyWeapon(C.newLoadout(), gun.id), other.id), bare: true };
  assert.equal(C.cleanLoadout(saved).slots.primary, other.id); saved.slots.primary = gun.id; saved.ammo[gun.id] = { mag: 3, reserve: gun.reserve * 3 };
  assert.deepEqual(C.cleanLoadout(JSON.parse(JSON.stringify(saved))), saved);
  const bad = C.cleanLoadout({ owned: [gun.id, 'junk'], slots: { primary: 'punch', melee: gun.id, sniper: other.id }, active: 'pocket', bare: true, ammo: { [gun.id]: { mag: 1e9, reserve: 1e9 } } });
  assert.equal(bad.slots.primary, gun.id); assert.equal(bad.slots.melee, C.newLoadout().slots.melee); assert.equal(bad.slots.sniper, undefined);
  assert.equal(bad.active, 'backup'); assert.deepEqual(bad.ammo[gun.id], { mag: gun.mag, reserve: gun.reserve * 3 });
  assert.equal(C.cleanLoadout({ owned: [], active: 'sniper', bare: true }).bare, false, 'an empty slot has no weapon to put away');
});

test('buying a gun twice keeps its rounds; ammo is for a gun you own, up to three times', () => {
  let lo = C.buyWeapon(C.newLoadout(), gun.id);
  assert.equal(lo.owned.filter((x) => x === gun.id).length, 1); assert.deepEqual(lo.ammo[gun.id], { mag: gun.mag, reserve: gun.reserve });
  lo = { ...lo, ammo: { ...lo.ammo, [gun.id]: { mag: 1, reserve: 2 } } };
  lo = C.buyWeapon(lo, gun.id); assert.equal(lo.owned.filter((x) => x === gun.id).length, 1); assert.deepEqual(lo.ammo[gun.id], { mag: 1, reserve: 2 });
  lo = C.buyAmmo(lo, gun.id); assert.deepEqual(lo.ammo[gun.id], { mag: 1, reserve: 2 + gun.reserve });
  assert.equal(C.buyAmmo(lo, other.id), lo, 'not yours'); assert.equal(C.buyAmmo(lo, 'punch'), lo); assert.equal(C.buyAmmo(lo, 'nothing'), lo);
  assert.deepEqual(C.buyAmmo({ ...lo, ammo: {} }, gun.id).ammo[gun.id], { mag: 0, reserve: gun.reserve });
  for (let i = 0; i < 5; i++) lo = C.buyAmmo(lo, gun.id);
  assert.equal(lo.ammo[gun.id].reserve, gun.reserve * 3);
  assert.equal(C.buyAmmo(lo, gun.id), lo, 'V_128: full is full, so the shop can say so and keep your money yours');
  assert.equal(C.buyWeapon(lo, 'punch').ammo.punch, undefined);
});

test('V_128: a weapon you equip is in your hands, also when they were empty', () => {
  const lo = { ...C.buyWeapon(C.newLoadout(), gun.id), bare: true };
  assert.equal(C.handsEmpty(lo), true);
  const now = C.equipWeapon(lo, gun.id);
  assert.equal(C.handsEmpty(now), false); assert.equal(C.activeWeapon(now).id, gun.id);
  assert.equal(C.equipWeapon(lo, other.id), lo, 'not yours');
});

test('the shop: each row, its price, and only rounds for what you own', () => {
  const lo = C.newLoadout(); const all = C.vendorItems(lo, C.vendorFor(gun));
  assert.ok(all.some((r) => r.id === `buy:${gun.id}` && r.price === gun.price)); assert.ok(!all.some((r) => r.id === `ammo:${gun.id}`));
  const after = C.vendorItems(C.buyWeapon(lo, gun.id), C.vendorFor(gun));
  assert.ok(!after.some((r) => r.id === `buy:${gun.id}`)); assert.ok(after.some((r) => r.id === `ammo:${gun.id}` && r.price === C.ammoPrice(gun)));
  assert.ok(!after.some((r) => r.id === 'ammo:punch'));
  assert.equal(C.ammoPrice({ price: 1000 }), 120); assert.equal(C.ammoPrice({ price: 1040 }), 120); assert.equal(C.ammoPrice({ price: 10 }), 20);
});

test('one pull: a burst spends its rounds, a knife none, an empty gun clicks', () => {
  const burst = { id: 'b', mode: 'burst', burst: 3, mag: 9 }; const lo = { ammo: { b: { mag: 5, reserve: 0 } } };
  const one = C.spendRound(lo, burst); assert.equal(one.shots, 3); assert.equal(one.lo.ammo.b.mag, 2);
  assert.equal(C.spendRound(one.lo, burst).shots, 2, 'the last two'); assert.equal(C.spendRound({ ammo: { b: { mag: 0 } } }, burst).empty, true);
  assert.equal(C.spendRound(lo, { ...burst, mode: 'single' }).shots, 1);
  assert.deepEqual(C.spendRound(lo, { id: 'k', mode: 'melee', mag: 0 }), { lo, shots: 1, empty: false }); assert.equal(C.spendRound(lo, { ...burst, mag: 0 }).shots, 3);
  assert.equal(C.finishReload(lo, { id: 'none', mag: 5 }), lo);
});

test('a charged shot: 40% at a tap, all of it when full', () => {
  const w = { mode: 'charge', dmg: 100, chargeS: 2 };
  assert.deepEqual([0, 1, 2, 9].map((s) => C.chargeDamage(w, s)), [40, 70, 100, 100]);
  assert.equal(C.chargeDamage({ mode: 'charge', dmg: 100 }, 0.5), 70); assert.equal(C.chargeDamage({ ...w, mode: 'single' }, 0), 100);
});

test('how hard a hit shoves, and how hard a shot shakes the picture', () => {
  assert.deepEqual([null, { attrs: ['knockback'], mode: 'melee' }, { mode: 'melee' }, { mode: 'shotgun' }, { cat: 'sniper' }, { cat: 'heavy' }, { mode: 'single', cat: 'backup' }].map((w) => C.flinchPush(w)), [0, 0.7, 0.35, 0.22, 0.22, 0.22, 0.1]);
  const kick = { melee: 1, rocket: 2, shotgun: 3, bolt: 4, sniper: 5, burst: 6, shot: 7 };
  assert.deepEqual(['melee', 'rocket', 'shotgun', 'bolt', 'burst', 'automatic', 'beam', 'single'].map((mode) => C.shotKick({ mode }, kick)), [1, 2, 3, 4, 6, 6, 0, 7]);
  assert.equal(C.shotKick({ mode: 'single', cat: 'sniper' }, kick), 5); assert.equal(C.shotKick(null, kick), 0); assert.equal(C.shotKick({ mode: 'melee' }, null), 0);
});

// ---- who is hit ----
test('pellets fan out evenly around the middle', () => {
  assert.deepEqual(C.pelletOffsets({}), [0]);
  const five = C.pelletOffsets({ pellets: 5, spread: 0.2 }); [-0.2, -0.1, 0, 0.1, 0.2].forEach((v, i) => near(five[i], v));
  near(C.pelletOffsets({ pellets: 2 })[1], 0.15);
});

test('a blast: full in the middle, 40% at the edge, and it knows about height', () => {
  const at = (x, y = 0, more = {}) => ({ x, y, z: 0, ...more });
  const hit = (c, t, r = 10) => C.areaHits(c, [t, null], r)[0]?.falloff;
  near(hit({ x: 0, y: 1, z: 0 }, at(0)), 1); near(hit({ x: 0, y: 1, z: 0 }, at(5)), 0.7); near(hit({ x: 0, y: 1, z: 0 }, at(10)), 0.4);
  assert.equal(hit({ x: 0, y: 1, z: 0 }, at(10.1)), undefined); assert.equal(hit({ x: 0, y: 1, z: 0 }, at(1, 0, { dead: true })), undefined);
  assert.equal(hit({ x: 0, y: 20, z: 0 }, at(0)), undefined, 'on a roof: not the street'); assert.equal(hit({ x: 0, y: 0, z: 0 }, at(0, 15)), undefined, 'nor the other way');
  near(hit({ x: 3, z: 4 }, { x: 0, y: 50, z: 0 }), 0.7); // no height known: only how far along the ground
  near(hit({ x: 0, y: -4, z: 0 }, at(3)), 0.7); // below the feet
});

test('a bolt jumps to the nearest one it has not hit, from body to body, and a ricochet does the same once', () => {
  const [a, b, c, far, dead] = [{ x: 10, z: 5 }, { x: 14, z: 5 }, { x: 19, z: 5 }, { x: 40, z: 5 }, { x: 11, z: 5, dead: true }];
  const all = [far, c, b, a, dead, null];
  assert.deepEqual(C.boltChain(a, all, 2), [a, b, c]); assert.deepEqual(C.boltChain(a, all, 1), [a, b]); assert.deepEqual(C.boltChain(a, all, 9), [a, b, c]);
  assert.deepEqual(C.boltChain(a, [{ x: 10, y: 9, z: 5 }], 1), [a], 'not one floor up'); assert.deepEqual(C.boltChain(null, all), []);
  const two = { x: 12, z: 5 }; assert.deepEqual(C.boltChain(a, [two, b], 1), [a, two]); assert.deepEqual(C.boltChain(a, [b, two], 1), [a, two]);
  assert.equal(C.ricochetTarget(a, all), b); assert.equal(C.ricochetTarget(a, [b, two]), two); assert.equal(C.ricochetTarget(a, [two, b]), two);
  assert.equal(C.ricochetTarget(a, all, [b]), null, 'the next is 9 m off'); assert.equal(C.ricochetTarget(a, [{ x: 10, y: 9, z: 5 }]), null);
});

test('a swing: the one you aim at, or with a broad blade everyone in front', () => {
  const me = { x: 10, y: 1, z: 20 }; const at = (x, z, more = {}) => ({ x: 10 + x, y: 0, z: 20 + z, ...more });
  const rod = { attrs: [], mode: 'melee', range: 2 }; const broad = { attrs: ['area'], mode: 'melee', range: 3 };
  const foe = at(0, 1.5); assert.deepEqual(C.meleeHits(me, 0, [foe], rod, foe), [foe]); assert.deepEqual(C.meleeHits(me, 0, [foe], rod, null), []);
  const roof = at(0, 1.5, { y: 6 }); assert.deepEqual(C.meleeHits(me, 0, [roof], rod, roof), []); const off = at(0, 30); assert.deepEqual(C.meleeHits(me, 0, [off], rod, off), []);
  const front = at(0.5, 2); const behind = at(0, -2); const close = at(0, -1); const dead = at(0, 2, { dead: true });
  assert.deepEqual(C.meleeHits(me, 0, [front, behind, close, dead, roof, off, null], broad), [front, close]);
  assert.deepEqual(C.meleeHits(me, Math.PI, [front, behind], broad), [behind]);
});

test('the lock takes who you look at, near before far, on a roof too, and nobody behind you', () => {
  const me = { x: 100, y: 3.2, feetY: 2, z: 50 }; const at = (dist, ang, more = {}) => ({ x: 100 + Math.sin(ang) * dist, y: 2, z: 50 + Math.cos(ang) * dist, ...more }); const pick = (yaw, ...l) => C.pickAimTarget(me, yaw, l, 30);
  const a = at(10, 0.4); const b = at(14, 0); assert.equal(pick(0, a, b), b, '10 m at 0.4 rad counts as 20 m'); assert.equal(pick(0, b, a), b); assert.equal(pick(0.4, a, b), a);
  const near2 = at(5, 0); assert.equal(pick(0, b, near2), near2); assert.equal(pick(0, near2, b), near2); assert.equal(pick(0, at(10, 0.6)), null); assert.equal(pick(0, at(10, Math.PI)), null); assert.equal(pick(0, at(31, 0)), null); assert.equal(pick(0, null, at(5, 0, { dead: true })), null); assert.equal(pick(3, at(10, -3)) !== null, true, 'across the back');
  const close = at(2, 1.1); assert.equal(pick(0, close), close, 'at arm\'s length it looks wider'); assert.equal(pick(0, at(2, 1.3)), null); assert.equal(C.pickAimTarget(me, 0, [close], 30, 1.4), close);
  const roof = at(20, 0, { y: 14 }); assert.equal(pick(0, roof), roof); assert.equal(C.pickAimTarget(me, 0, [roof], 22), null, 'measured along the shot: 23.3 m'); assert.equal(pick(0, at(3, 0, { y: 25 })), null, 'too steep');
});

// ---- the people ----
test('what someone does when hurt: run, fight, shoot or keep walking', () => {
  const does = (o) => C.npcCombatIntent({ aggro: 0, dist: 10, stars: 0, fleeT: 0, ...o });
  assert.equal(does({ temperament: 'flee', fleeT: 1 }), 'flee'); assert.equal(does({ temperament: 'flee' }), 'calm');
  assert.equal(does({ temperament: 'fists' }), 'calm'); assert.equal(does({ temperament: 'fists', aggro: 1 }), 'chase'); assert.equal(does({ temperament: 'fists', aggro: 1, dist: 1 }), 'punch');
  assert.equal(does({ temperament: 'armed', aggro: 1 }), 'shoot'); assert.equal(does({ temperament: 'armed', aggro: 1, dist: 3 }), 'shoot-back'); assert.equal(does({ temperament: 'armed', aggro: 1, dist: 21 }), 'chase');
  assert.equal(does({ temperament: 'police', stars: 1 }), 'chase'); assert.equal(does({ temperament: 'police', stars: 3 }), 'shoot'); assert.equal(does({ temperament: 'fists', stars: 5 }), 'calm');
});

test('stars: one for a passer-by, two for the police, one more for a knock-out, and later hits add none', () => {
  const s = (police, firstHit, killed) => C.wantedStarsFor({ police, firstHit, killed });
  assert.deepEqual([s(false, true, false), s(false, false, false), s(false, true, true), s(false, false, true)], [1, 0, 2, 1]);
  assert.deepEqual([s(true, true, false), s(true, false, false), s(true, true, true), s(true, false, true)], [2, 0, 3, 1]);
});

// ---- the armory ----
test('the bars of the armory say what the gun does', () => {
  const w = { mode: 'single', dmg: 10, rate: 2, mag: 60, range: 55, mob: 80 };
  assert.deepEqual(C.weaponStats(w), { damage: 7, fireRate: 11, capacity: 50, mobility: 80, range: 50, dps: 20 });
  assert.equal(C.weaponStats({ ...w, pellets: 7 }).damage, 50); assert.equal(C.weaponStats({ ...w, pellets: 7, burst: 2 }).damage, 100); assert.equal(C.weaponStats({ ...w, pellets: 7, burst: 2 }).dps, 280);
  assert.equal(C.weaponStats({ ...w, dmg: 999 }).damage, 100); assert.equal(C.weaponStats({ ...w, mag: 0 }).capacity, 100); assert.equal(C.weaponStats({ ...w, mob: undefined }).mobility, 70);
  assert.equal(C.weaponStats({ ...w, mode: 'beam', dmg: 175 }).dps, 175); assert.equal(C.weaponStats({ ...w, mode: 'beam', dmg: 175 }).damage, 50);
});

test('a heavy gun slows you a little, a scope a lot, empty hands not at all', () => {
  assert.equal(C.weaponMoveMul(null), 1); near(C.weaponMoveMul({ mob: 50 }), 0.89); near(C.weaponMoveMul({ mob: 0 }), 0.78); near(C.weaponMoveMul({ mob: 300 }), 1);
  near(C.weaponMoveMul({ mob: 50 }, true), 0.89 * R.scopedMoveMul);
});
