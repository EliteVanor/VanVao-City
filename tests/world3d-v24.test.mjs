// V_24: the arsenal (60 guns), their pixel sprites and the new combat helpers.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/world3d-arsenal-logic.js?v=106';
import * as S from '../js/world3d-gun-sprite.js?v=106';
import * as C from '../js/world3d-combat-logic.js?v=106';
import { getCoasterTrackPoint, isSpotWalkableOnLand } from '../js/world3d-activities-logic.js?v=106';

test('arsenal: unique ids and names, valid rarity, every attribute used, prices by rarity', () => {
  const ids = new Set(A.ARSENAL.map((w) => w.id));
  assert.equal(ids.size, A.ARSENAL.length, 'unique ids');
  assert.equal(new Set(A.ARSENAL.map((w) => w.name)).size, A.ARSENAL.length, 'unique names');
  for (const w of A.ARSENAL) {
    assert.ok(A.RARITIES.includes(w.rarity), `${w.id} rarity`);
    for (const a of w.attrs) assert.ok(A.ATTRIBUTES.includes(a), `${w.id} attr ${a}`);
    if (w.scope) assert.ok(w.scope >= 2 && w.scope <= 8, `${w.id} scope 2-8x`);
    assert.equal(w.price % 50, 0, `${w.id} price rounds to 50`);
    assert.ok(w.look && w.look.pal.length === 4 && w.look.body, `${w.id} look`);
  }
  for (const a of A.ATTRIBUTES) assert.ok(A.ARSENAL.some((w) => w.attrs.includes(a)), `attribute ${a} used`);
  for (const r of A.RARITIES) assert.ok(A.ARSENAL.some((w) => w.rarity === r), `rarity ${r} used`);
  assert.ok(A.ARSENAL.some((w) => w.cat === 'sniper' && w.scope >= 8), 'an 8x sniper');
  const avg = (r) => { const l = A.ARSENAL.filter((w) => w.rarity === r && w.price > 0); return l.reduce((s, w) => s + w.price, 0) / l.length; };
  assert.ok(avg('mythical') > avg('legendary') && avg('legendary') > avg('rare') && avg('rare') > avg('common'), 'rarer costs more');
});

test('vendor split: free guns nowhere, heavy and epic+ at the pier, the rest in the park', () => {
  for (const w of A.ARSENAL) {
    const v = A.vendorFor(w);
    if (w.price === 0) assert.equal(v, null, w.id);
    else if (w.cat === 'heavy' || A.RARITIES.indexOf(w.rarity) >= 3) assert.equal(v, 'pier', w.id);
    else assert.equal(v, 'park', w.id);
  }
});

test('sprites: every body and deco used has a painter, each gun fills a wide outlined silhouette', () => {
  const colorsSeen = new Set();
  for (const w of A.ARSENAL) {
    assert.ok(S.BODY_NAMES.includes(w.look.body), `${w.id} body ${w.look.body}`);
    for (const d of w.look.deco || []) assert.ok(S.DECO_NAMES.includes(d), `${w.id} deco ${d}`);
    const sp = S.gunSprite(w);
    const st = S.spriteStats(sp);
    assert.ok(st.span >= 10, `${w.id} span ${st.span}`);
    assert.ok(st.outline > 10, `${w.id} has a black outline`);
    assert.ok(st.colors >= 4, `${w.id} has 2-3 tone shading (${st.colors} colours)`);
    assert.ok(sp.hold.x >= 0 && sp.hold.x < S.SPRITE_W && sp.hold.y >= 0 && sp.hold.y < S.SPRITE_H, `${w.id} grip inside`);
    colorsSeen.add(JSON.stringify(sp.cells.map((r) => r.map((p) => (p ? 1 : 0)).join('')).join('|')));
  }
  assert.equal(colorsSeen.size, A.ARSENAL.length, 'no two guns share a silhouette');
  const glowing = A.ARSENAL.filter((w) => S.spriteStats(S.gunSprite(w)).glow > 0).length;
  for (const w of A.ARSENAL) if (w.mag > 0 || w.rarity !== 'common') assert.ok(S.spriteStats(S.gunSprite(w)).glow > 0, `${w.id} has a glowing part`);
  assert.ok(glowing >= 50, `glowing parts (${glowing})`);
});

test('stats bars stay in 0-100; scope and mobility slow you down', () => {
  for (const w of A.ARSENAL) {
    const st = C.weaponStats(w);
    for (const k of ['damage', 'fireRate', 'capacity', 'mobility', 'range']) assert.ok(st[k] >= 0 && st[k] <= 100, `${w.id} ${k}`);
    assert.ok(C.weaponMoveMul(w) >= 0.78 && C.weaponMoveMul(w) <= 1, w.id);
    assert.ok(C.weaponMoveMul(w, true) < C.weaponMoveMul(w), `${w.id} scoped is slower`);
    assert.equal(C.scopeZoom(w), w.scope || 0);
  }
});

test('equip: only owned weapons, into their own slot, and it becomes active', () => {
  const lo = C.newLoadout();
  assert.equal(C.equipWeapon(lo, 'hawk-eye'), lo, 'not owned: unchanged');
  const bought = C.buyWeapon(lo, 'hawk-eye').lo || C.buyWeapon(lo, 'hawk-eye');
  const eq = C.equipWeapon(bought, 'hawk-eye');
  assert.equal(eq.slots.sniper, 'hawk-eye');
  assert.equal(eq.active, 'sniper');
});

test('melee: single target in reach, area weapons hit the whole cone but not behind', () => {
  const o = { x: 0, z: 0 };
  const front = { x: 0, z: 1.5 }; const side = { x: 1.2, z: 1.2 }; const behind = { x: 0, z: -1.6 }; const far = { x: 0, z: 9 };
  const single = C.WEAPONS.find((w) => w.cat === 'melee' && w.id !== 'punch' && !w.attrs.includes('area'));
  const area = C.WEAPONS.find((w) => w.cat === 'melee' && w.attrs.includes('area'));
  assert.ok(single && area, 'both melee kinds exist');
  assert.deepEqual(C.meleeHits(o, 0, [front, side, behind, far], single, front), [front]);
  assert.deepEqual(C.meleeHits(o, 0, [front, side, behind, far], single, far), []);
  const hits = C.meleeHits(o, 0, [front, side, behind, far], area, front);
  assert.ok(hits.includes(front) && hits.includes(side) && !hits.includes(behind) && !hits.includes(far));
});

test('ricochet, homing, lifesteal and poison', () => {
  const a = { x: 0, z: 0 }; const b = { x: 3, z: 0 }; const c = { x: 20, z: 0 }; const dead = { x: 1, z: 0, dead: true };
  assert.equal(C.ricochetTarget(a, [a, b, c, dead]), b);
  assert.equal(C.ricochetTarget(a, [a, c]), null, 'too far to hop');
  const y = C.homingYaw(0, { x: 0, z: 0 }, { x: 10, z: 0 }, 0.1, 3);
  assert.ok(Math.abs(y - 0.3) < 1e-9, 'turns at most turnRate*dt');
  assert.equal(C.homingYaw(0.5, a, null, 0.1), 0.5);
  const thief = C.WEAPONS.find((w) => w.attrs.includes('lifesteal'));
  assert.equal(C.lifestealHeal(thief, 50), 50 * C.COMBAT_RULES.lifesteal);
  assert.equal(C.lifestealHeal(C.WEAPON_BY_ID.punch, 50), 0);
  let f = C.applyDamage(C.newFighter(), 10, ['poison']).f;
  assert.equal(f.poison, C.COMBAT_RULES.poisonS);
  const r = C.stepFighter(f, 1);
  assert.ok(Math.abs(r.dot - C.COMBAT_RULES.poisonDps) < 1e-9);
  assert.equal(C.stepFighter(f, -5).dot, 0, 'negative dt does nothing');
  f = C.applyDamage(f, 999, ['poison']).f;
  assert.equal(f.poison, 0, 'death clears poison');
});

test('pier vendor: pure name, spots on the pier', () => {
  assert.ok(C.PIER_VENDOR.name && !/(anh|chị|ông|bà|cô|chú)\b/i.test(C.PIER_VENDOR.name));
  // Regression: the first spots stood the tent on a coaster pillar.
  const track = Array.from({ length: 2000 }, (_, i) => getCoasterTrackPoint(i / 2000));
  for (const [x, z] of C.PIER_VENDOR_SPOTS) {
    assert.ok(x > 200 && z < -100, `${x},${z}`);
    assert.ok(isSpotWalkableOnLand(x, z), `${x},${z} on land`);
    const d = Math.min(...track.map((p) => Math.hypot(p.x - x, p.z - z)));
    assert.ok(d >= 6, `${x},${z} is ${d.toFixed(1)} m from the coaster track`);
  }
});
