// V_25: stamina, armor pieces and perks, the status rows. No food system.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/world3d-gear-logic.js?v=106';
import * as C from '../js/world3d-combat-logic.js?v=106';

const run = (st, s, opts) => { let r = { st, canSprint: true }; for (let t = 0; t < s; t += 0.05) r = G.stepStamina(r.st, { dt: 0.05, ...opts }); return r; };

test('stamina: sprinting drains, it refills after ~1 s of rest, full in ~6 s', () => {
  let st = G.newStamina();
  let r = run(st, 3, { sprinting: true });
  assert.ok(Math.abs(r.st.v - (100 - 14 * 3)) < 1, `drained to ${r.st.v}`);
  const before = r.st.v;
  r = run(r.st, 0.9, {});
  assert.equal(r.st.v, before, 'no refill in the first second');
  r = run(r.st, 6.2, {});
  assert.equal(r.st.v, 100, 'full again');
});

test('stamina: jumps and melee swings cost a chunk; a negative dt does nothing', () => {
  const st = G.newStamina();
  assert.equal(G.stepStamina(st, { dt: 0.016, jumped: true }).st.v, 100 - G.STAMINA_RULES.jumpCost);
  assert.equal(G.stepStamina(st, { dt: 0.016, swung: true }).st.v, 100 - G.STAMINA_RULES.meleeCost);
  assert.deepEqual(G.stepStamina(st, { dt: -3, sprinting: false }).st.v, 100);
});

test('stamina: at 0 you cannot sprint until it is back to 30%', () => {
  let r = run(G.newStamina(), 7.3, { sprinting: true });
  assert.equal(r.st.v, 0);
  assert.equal(r.canSprint, false);
  assert.ok(r.st.exhausted);
  r = run(r.st, 2.4, { sprinting: true }); // holding Shift while locked drains nothing, so it refills
  assert.ok(r.st.v > 0 && r.st.v < 30 && !r.canSprint, `still locked at ${r.st.v.toFixed(1)}`);
  r = run(r.st, 0.3, {});
  assert.ok(r.st.v >= 30 && r.canSprint, `unlocked at ${r.st.v.toFixed(1)}`);
  r = G.stepStamina(r.st, { dt: 0.05, sprinting: true });
  assert.ok(r.canSprint && r.st.idle === 0, 'sprinting again drains');
});

test('stamina perks: bigger bar keeps the share, faster refill', () => {
  const st = { ...G.newStamina(), v: 50 };
  assert.equal(G.withStaminaMax(st, 130).v, 65);
  const slow = run({ ...G.newStamina(), v: 10, idle: 5 }, 1, {});
  const fast = run({ ...G.newStamina(), v: 10, idle: 5 }, 1, { refillMul: 1.5 });
  assert.ok(fast.st.v > slow.st.v);
});

test('armor pieces: rarity sets price, every perk is used, police vest stays the basic piece', () => {
  assert.equal(new Set(G.ARMOR_PIECES.map((a) => a.id)).size, G.ARMOR_PIECES.length);
  for (const k of G.PERKS) assert.ok(G.ARMOR_PIECES.some((a) => k in a.perks), `perk ${k} used`);
  const sold = G.ARMOR_PIECES.filter((a) => !a.police);
  for (let i = 1; i < sold.length; i++) {
    const a = sold[i - 1]; const b = sold[i];
    if (G.RARITIES.indexOf(b.rarity) > G.RARITIES.indexOf(a.rarity)) assert.ok(b.price > a.price, `${b.id} costs more than ${a.id}`);
  }
  assert.equal(G.ARMOR_BY_ID['armor-vest'].id, C.ARMOR_ITEM.id, 'the police vest is a gear piece');
  for (const a of G.ARMOR_PIECES) assert.ok(a.armor > 0 && a.armor <= G.ARMOR_DISPLAY_MAX);
  const top = G.armorEffects('neon-guard');
  assert.ok(top.maxHpAdd > 0 && top.staminaRefillMul > 1 && top.jumpMul > 1);
  assert.deepEqual(G.armorEffects(null), { maxHpAdd: 0, soak: 0.7, speedMul: 1, jumpMul: 1, regenMul: 1, staminaAdd: 0, staminaRefillMul: 1 });
});

test('defense perk soaks more; regen perk heals faster', () => {
  const plain = C.applyDamage({ ...C.newFighter(), armor: 50 }, 20).f;
  const tough = C.applyDamage({ ...C.newFighter(), armor: 50, soak: G.armorEffects('dragon-scale').soak }, 20).f;
  assert.ok(tough.hp > plain.hp, 'more damage goes into the armor');
  const hurt = { ...C.newFighter(), hp: 10, sinceHit: 10 };
  assert.ok(C.stepFighter({ ...hurt, regenMul: 1.6 }, 1).f.hp > C.stepFighter(hurt, 1).f.hp);
});

test('armor seller rows: buy, wear an owned one, patch the worn one; one worn at a time', () => {
  let g = G.newGear();
  let rows = G.armorShopItems(g);
  assert.ok(rows.every((r) => r.kind === 'buy' && r.price > 0));
  assert.ok(!rows.some((r) => r.armor === 'armor-vest'), 'the police vest is sold at police posts only');
  g = G.wearArmor(g, 'heart-vest');
  g = G.wearArmor(g, 'jogger-vest');
  assert.equal(g.worn, 'jogger-vest');
  rows = G.armorShopItems(g);
  assert.ok(rows.some((r) => r.id === 'wear:heart-vest' && r.price === 0));
  assert.ok(rows.some((r) => r.id === 'patch' && r.price > 0));
  assert.ok(!rows.some((r) => r.id === 'armor:jogger-vest'));
  assert.deepEqual(G.cleanGear({ owned: ['jogger-vest', 'bogus'], worn: 'bogus' }), { owned: ['jogger-vest'], worn: null });
});

test('status rows: 10 hearts with halves, 10 vests, 10 bolts; no food row', () => {
  assert.deepEqual(G.heartRow(100, 100), Array(10).fill('full'));
  const r = G.heartRow(55, 100);
  assert.deepEqual(r.slice(4, 7), ['full', 'half', 'empty']);
  assert.equal(G.heartRow(-5, 100).filter((x) => x !== 'empty').length, 0);
  assert.equal(G.vestRow(50).filter((x) => x === 'full').length, 5);
  assert.equal(G.boltRow({ v: 30, max: 100 }).filter((x) => x === 'full').length, 3);
  assert.ok(!Object.keys(G).some((k) => /food|hunger|eat/i.test(k)), 'no food system');
});
