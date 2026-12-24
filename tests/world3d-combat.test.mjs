import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/world3d-combat-logic.js?v=103';

test('weapons: 6 categories, every fire mode, starter set free', () => {
  for (const w of C.WEAPONS) {
    assert.ok(C.CATEGORIES.includes(w.cat), w.id);
    assert.ok(C.FIRE_MODES.includes(w.mode), w.id);
    assert.ok(w.dmg > 0 && w.rate > 0 && w.range > 0, w.id);
  }
  assert.equal(C.WEAPONS.length, 60, 'V_24: 60 weapons');
  for (const cat of C.CATEGORIES) assert.equal(C.WEAPONS.filter((w) => w.cat === cat).length, 10, `10 in ${cat}`);
  const guns = C.WEAPONS.filter((w) => w.mag > 0);
  for (const m of ['automatic', 'single', 'burst', 'charge', 'shotgun', 'beam', 'rocket']) {
    assert.ok(guns.some((w) => w.mode === m), `a gun with fire mode ${m}`);
  }
  for (const id of C.STARTER_WEAPONS) assert.equal(C.WEAPON_BY_ID[id].price, 0, id);
  assert.equal(C.WEAPON_BY_ID.punch.cat, 'melee');
  assert.equal(C.WEAPON_BY_ID.rod.cat, 'special');
  assert.equal(C.WEAPON_BY_ID.rod.range, 12);
  assert.equal(C.WEAPON_BY_ID.rod.stunS, 2);
});

test('damage: armor soaks first, kill sets dead, attributes start timers', () => {
  let f = { ...C.newFighter(), armor: 20 };
  let r = C.applyDamage(f, 10);
  assert.equal(r.f.armor, 13);
  assert.equal(r.f.hp, 97);
  r = C.applyDamage(C.newFighter(), 30, ['bleeding', 'stun'], C.WEAPON_BY_ID.rod);
  assert.equal(r.f.bleed, C.COMBAT_RULES.bleedS);
  assert.equal(r.f.stun, 2);
  r = C.applyDamage(C.newFighter(), 150);
  assert.ok(r.killed && r.f.dead && r.f.hp === 0);
  assert.equal(C.applyDamage(r.f, 10).lost, 0, 'the dead take no damage');
});

test('regen to 50% only after 5 s without damage; bleeding hurts over time', () => {
  let f = { ...C.newFighter(), hp: 20, sinceHit: 0 };
  for (let i = 0; i < 40; i++) f = C.stepFighter(f, 0.1).f; // 4 s
  assert.equal(f.hp, 20);
  for (let i = 0; i < 100; i++) f = C.stepFighter(f, 0.1).f;
  assert.equal(Math.round(f.hp), 50, 'stops at half');
  let b = C.applyDamage(C.newFighter(), 1, ['bleeding']).f;
  for (let i = 0; i < 60; i++) b = C.stepFighter(b, 0.1).f;
  assert.ok(Math.abs(b.hp - (99 - C.COMBAT_RULES.bleedDps * C.COMBAT_RULES.bleedS)) < 0.01, `bled ${b.hp}`);
  const npc = C.stepFighter({ ...C.newFighter(60), hp: 10, sinceHit: 20 }, 1, { regen: false }).f;
  assert.equal(npc.hp, 10, 'NPCs do not regen');
});

test('adrenaline below 30% HP, slow and stun change speed', () => {
  assert.equal(C.moveMul(C.newFighter()), 1);
  assert.equal(C.moveMul({ ...C.newFighter(), hp: 25 }), C.COMBAT_RULES.adrenalineMul);
  assert.ok(C.isAdrenaline({ ...C.newFighter(), hp: 29 }));
  assert.ok(!C.isAdrenaline({ ...C.newFighter(), hp: 30 }));
  assert.equal(C.moveMul({ ...C.newFighter(), stun: 1 }), 0);
  assert.ok(C.moveMul({ ...C.newFighter(), slow: 1 }) < 1);
});

test('death pose crumbles, greys, darkens, then puffs', () => {
  const a = C.deathPose(0);
  const m = C.deathPose(C.COMBAT_RULES.deathS / 2);
  const z = C.deathPose(C.COMBAT_RULES.deathS);
  assert.equal(a.scaleY, 1);
  assert.ok(m.scaleY < 1 && m.scaleY > z.scaleY && z.scaleY < 0.3);
  assert.ok(z.scaleXZ > 1);
  assert.equal(z.grey, 1);
  assert.equal(z.dark, 1);
  assert.ok(!m.puff && z.puff);
});

test('respawn costs 10% cash, at most 100', () => {
  assert.deepEqual(C.respawnPenalty(500), { lose: 50, cash: 450 });
  assert.deepEqual(C.respawnPenalty(5000), { lose: 100, cash: 4900 });
  assert.deepEqual(C.respawnPenalty(0), { lose: 0, cash: 0 });
});

test('loadout: slots, keys 1-6, buy, ammo, reload, clean restore', () => {
  let lo = C.newLoadout();
  assert.equal(C.activeWeapon(lo).id, 'pocket-pistol');
  assert.deepEqual(C.filledSlots(lo), ['backup', 'melee', 'special']);
  assert.equal(C.activeWeapon(C.selectSlotByKey(lo, 3)).id, 'punch');
  // V_27 (owner): an empty slot is selectable and means empty hands.
  const bare = C.selectSlotByKey(lo, 1);
  assert.equal(C.handsEmpty(bare), true, 'empty slot = empty hands');
  assert.equal(C.handsEmpty(lo), false);
  assert.equal(C.selectSlotByKey(lo, 9), lo, 'no such key keeps the weapon');
  assert.equal(C.cleanLoadout(JSON.parse(JSON.stringify(bare))).active, bare.active, 'empty hands survive a reload');
  const held = C.selectSlotByKey(lo, 2); // the pistol (backup) is already in hand
  assert.equal(lo.active, 'backup');
  assert.equal(C.handsEmpty(held), true, 'picking the held weapon again puts it away');
  assert.equal(C.handsEmpty(C.selectSlotByKey(held, 2)), false, 'and picking it once more draws it');
  assert.equal(C.handsEmpty(C.cleanLoadout(JSON.parse(JSON.stringify(held)))), true, 'put away survives a reload');
  assert.equal(C.slotLit(held, held.active), false, 'a weapon put away lights no slot');
  assert.equal(C.slotLit(bare, bare.active), true, 'a picked empty slot stays lit');
  assert.equal(C.slotLit(lo, lo.active), true);
  assert.equal(C.handsEmpty(C.cycleSlot(held, 1)), false, 'cycling draws a weapon');
  assert.equal(C.activeWeapon(C.cycleSlot(lo, 1)).id, 'punch');
  lo = C.buyWeapon(lo, 'thunder-burst');
  assert.equal(C.activeWeapon(lo).id, 'thunder-burst');
  const w = C.activeWeapon(lo);
  let r = C.spendRound(lo, w);
  assert.equal(r.shots, 3);
  assert.equal(r.lo.ammo[w.id].mag, w.mag - 3);
  assert.ok(C.canReload(r.lo, w));
  const re = C.finishReload(r.lo, w);
  assert.equal(re.ammo[w.id].mag, w.mag);
  assert.equal(re.ammo[w.id].reserve, w.reserve - 3);
  const empty = { ...lo, ammo: { ...lo.ammo, [w.id]: { mag: 0, reserve: 0 } } };
  assert.ok(C.spendRound(empty, w).empty);
  assert.ok(!C.canReload(empty, w));
  assert.equal(C.buyAmmo(empty, w.id).ammo[w.id].reserve, w.reserve);
  const restored = C.cleanLoadout(JSON.parse(JSON.stringify({ ...lo, owned: [...lo.owned, 'bogus'], ammo: { ...lo.ammo, [w.id]: { mag: 999, reserve: -5 } } })));
  assert.ok(!restored.owned.includes('bogus'));
  assert.equal(restored.ammo[w.id].mag, w.mag);
  assert.equal(restored.ammo[w.id].reserve, 0);
  assert.equal(restored.active, 'primary');
  assert.deepEqual(C.cleanLoadout(null).owned, C.STARTER_WEAPONS);
});

test('charge damage grows with hold time', () => {
  const w = C.WEAPON_BY_ID['full-charge'];
  assert.ok(C.chargeDamage(w, 0) < C.chargeDamage(w, 0.6));
  assert.equal(C.chargeDamage(w, 5), w.dmg);
  assert.equal(C.chargeDamage(C.WEAPON_BY_ID['cat-rifle'], 3), C.WEAPON_BY_ID['cat-rifle'].dmg);
});

test('aim: soft lock picks the closest target in the cone, ignores the dead and behind', () => {
  const o = { x: 0, z: 0, y: 0 };
  const near = { x: 0.5, z: 6 };
  const far = { x: 0, z: 15 };
  const behind = { x: 0, z: -3 };
  const dead = { x: 0, z: 3, dead: true };
  assert.equal(C.pickAimTarget(o, 0, [far, near, behind, dead], 30), near);
  assert.equal(C.pickAimTarget(o, Math.PI, [far, near], 30), null);
  assert.equal(C.pickAimTarget(o, 0, [far], 10), null, 'out of range');
});

test('rays, pellets, area and the bolt chain', () => {
  const o = { x: 0, z: 0 };
  const a = { x: 0, z: 5 }; const b = { x: 0.2, z: 9 }; const c = { x: 6, z: 9 };
  assert.deepEqual(C.rayHits(o, 0, [b, a, c], 30), [a]);
  assert.deepEqual(C.rayHits(o, 0, [b, a, c], 30, { pierce: 3 }), [a, b]);
  const p = C.pelletOffsets(C.WEAPON_BY_ID['bloom-shotgun']);
  assert.equal(p.length, 8);
  assert.ok(Math.abs(p[0] + p[7]) < 1e-9, 'symmetric spread');
  const hits = C.areaHits({ x: 0, z: 5 }, [a, b, c], 4.5);
  assert.deepEqual(hits.map((h) => h.t), [a, b]);
  assert.ok(hits[0].falloff > hits[1].falloff);
  assert.deepEqual(C.boltChain(a, [a, b, c], 1), [a, b]);
  assert.deepEqual(C.boltChain(c, [a, c], 1), [c], 'nobody within 6 m');
});

test('NPC temperament: about 60/30/10, police always fight', () => {
  const n = 1000;
  const count = { flee: 0, fists: 0, armed: 0 };
  for (let i = 0; i < n; i++) count[C.npcTemperament(null, i)]++;
  assert.ok(Math.abs(count.flee / n - 0.6) < 0.06, JSON.stringify(count));
  assert.ok(Math.abs(count.fists / n - 0.3) < 0.06, JSON.stringify(count));
  assert.ok(Math.abs(count.armed / n - 0.1) < 0.04, JSON.stringify(count));
  assert.equal(C.npcTemperament('police', 3), 'police');
  assert.equal(C.npcTemperament(null, 7), C.npcTemperament(null, 7), 'deterministic');
});

test('NPC intent: flee, punch, chase, shoot; police shoot at 3 stars', () => {
  assert.equal(C.npcCombatIntent({ temperament: 'flee', aggro: 5, dist: 3, stars: 0, fleeT: 3 }), 'flee');
  assert.equal(C.npcCombatIntent({ temperament: 'fists', aggro: 5, dist: 1, stars: 0 }), 'punch');
  assert.equal(C.npcCombatIntent({ temperament: 'fists', aggro: 5, dist: 9, stars: 0 }), 'chase');
  assert.equal(C.npcCombatIntent({ temperament: 'fists', aggro: 0, dist: 1, stars: 2 }), 'calm');
  assert.equal(C.npcCombatIntent({ temperament: 'armed', aggro: 5, dist: 12, stars: 0 }), 'shoot');
  assert.equal(C.npcCombatIntent({ temperament: 'police', aggro: 0, dist: 1, stars: 1 }), 'punch');
  assert.equal(C.npcCombatIntent({ temperament: 'police', aggro: 0, dist: 12, stars: 3 }), 'shoot');
  assert.equal(C.npcCombatIntent({ temperament: 'police', aggro: 0, dist: 12, stars: 0 }), 'calm');
});

test('wanted stars and vendor rows', () => {
  assert.equal(C.wantedStarsFor({}), 1);
  assert.equal(C.wantedStarsFor({ killed: true }), 2);
  assert.equal(C.wantedStarsFor({ police: true }), 2);
  // Regression: three punches on one civilian gave 3 stars (police shooting).
  assert.equal(C.wantedStarsFor({ firstHit: false }), 0);
  assert.equal(C.wantedStarsFor({ firstHit: false, killed: true }), 1);
  assert.equal(C.wantedStarsFor({ police: true, firstHit: false }), 0);
  const lo = C.newLoadout();
  const rows = C.vendorItems(lo);
  const pier = C.vendorItems(lo, 'pier');
  for (const r of rows.filter((x) => x.kind === 'weapon')) {
    const w = C.WEAPON_BY_ID[r.weapon];
    assert.ok(w.cat !== 'heavy' && C.RARITIES.indexOf(w.rarity) <= 2, `park sells common-rare, no heavy (${w.id})`);
  }
  for (const r of pier.filter((x) => x.kind === 'weapon')) {
    const w = C.WEAPON_BY_ID[r.weapon];
    assert.ok(w.cat === 'heavy' || C.RARITIES.indexOf(w.rarity) >= 3, `pier sells epic+ and heavy (${w.id})`);
  }
  assert.ok(pier.some((r) => r.id === 'ammo:pocket-pistol'), 'both vendors sell ammo');
  const buyable = C.WEAPONS.filter((w) => w.price > 0).length;
  assert.equal(rows.filter((r) => r.kind === 'weapon').length + pier.filter((r) => r.kind === 'weapon').length, buyable, 'every paid weapon has exactly one vendor');
  assert.ok(rows.some((r) => r.id === 'buy:cat-rifle'));
  assert.ok(rows.some((r) => r.id === 'ammo:pocket-pistol'));
  assert.ok(!rows.some((r) => r.id === 'buy:pocket-pistol'), 'owned guns sell ammo, not the gun');
  for (const r of rows) assert.ok(r.price > 0);
  const st = C.weaponStats(C.WEAPON_BY_ID['hawk-eye']);
  for (const k of ['damage', 'fireRate', 'capacity', 'range']) assert.ok(st[k] >= 0 && st[k] <= 100);
});

test('a negative or broken dt never starts bleeding, stun or damage (regression)', () => {
  for (const dt of [-0.64, NaN, undefined]) {
    const f = C.stepFighter(C.newFighter(), dt).f;
    assert.deepEqual([f.hp, f.bleed, f.burn, f.stun, f.slow], [100, 0, 0, 0, 0], String(dt));
  }
});

test('a punch reaches an NPC standing a step away (regression)', () => {
  const punch = C.WEAPON_BY_ID.punch;
  const npc = { x: 0, z: 2.2 };
  assert.equal(C.pickAimTarget({ x: 0, z: 0 }, 0, [npc], C.reachOf(punch)), npc);
  assert.equal(C.reachOf(C.WEAPON_BY_ID['cat-rifle']), C.WEAPON_BY_ID['cat-rifle'].range);
});

test('every police post sells the armor vest (regression: police-hq came from the shop branch and missed it)', async () => {
  const { BUILDING_INTERACTIONS, getBuildingInteraction } = await import('../js/world3d-logic.js?v=103');
  const posts = BUILDING_INTERACTIONS.filter((it) => it.specialAction === 'clearWanted');
  assert.ok(posts.length >= 2);
  for (const it of posts) {
    assert.ok(getBuildingInteraction(it.buildingId).items.some((x) => x.id === C.ARMOR_ITEM.id), it.buildingId);
  }
});
