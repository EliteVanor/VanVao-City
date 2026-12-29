// V_51: shooting from roofs (3D aim, walls block bullets), the crosshair aim, PvP between co-op
// friends (host switch, the victim checks the hit), and double player HP.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/world3d-aim-logic.js?v=131';
import * as C from '../js/world3d-combat-logic.js?v=131';
import { pvpHit, pvpKiller, pvpMaxHit, PVP_RULES } from '../js/world3d-mp-logic.js?v=131';
import { cleanFx } from '../js/world3d-wreck-logic.js?v=131';
import { BUILDINGS } from '../js/world3d-logic.js?v=131';
import { buildingColliders } from '../js/world3d-city-logic.js?v=131';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=131';

// One 12 m tall block from x -10..10, z -10..10; the shooter stands on its roof.
const BLOCK = { minX: -10, maxX: 10, minY: 0, maxY: 12, minZ: -10, maxZ: 10 };
const grid = A.boxGrid([BLOCK]);
const roofGun = { x: 0, y: 13.45, z: 8, feetY: 12 };

test('a ray from a roof down to a body on the street hits it (the old 3 m height cap missed it)', () => {
  const npc = { x: 0, y: 0, z: 30, r: 0.35 };
  const c = A.chestOf(npc);
  const d = A.norm3({ x: c.x - roofGun.x, y: c.y - roofGun.y, z: c.z - roofGun.z });
  const hits = A.rayHits3(roofGun, d, [npc], 60);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].t, npc);
  // a ray that passes over the head misses
  assert.equal(A.rayHits3(roofGun, A.dirFromYawPitch(0, 0), [npc], 60).length, 0);
});

test('a ray hits the nearest first, goes through as many as the weapon can, and skips the dead', () => {
  const o = { x: 0, y: 1, z: 0 };
  const [a, b, c] = [[0, 5], [0.1, 9], [6, 9]].map(([x, z]) => ({ x, y: 0, z, r: 0.35 }));
  const hit = (list, opt) => A.rayHits3(o, { x: 0, y: 0, z: 1 }, list, 30, opt).map((h) => h.t);
  assert.deepEqual(hit([b, a, c]), [a]);
  assert.deepEqual(hit([b, a, c], { pierce: 3 }), [a, b]);
  assert.deepEqual(hit([b, { ...a, dead: true }, c]), [b]);
});

test('a homing rocket turns to its target, up or down too, and reaches it', () => {
  const target = { x: 20, y: 9, z: 20 };
  let dir = { x: 0, y: 0, z: 1 };
  const p = { x: 0, y: 1, z: 0 };
  let near = Infinity;
  for (let i = 0; i < 240 && near > 1; i++) {
    const next = A.homeToward(dir, p, target, 1 / 60);
    assert.ok(Math.abs(Math.hypot(next.x, next.y, next.z) - 1) < 1e-9);
    assert.ok(Math.acos(Math.min(1, dir.x * next.x + dir.y * next.y + dir.z * next.z)) < 0.12, 'no sudden turn');
    dir = next;
    for (const k of ['x', 'y', 'z']) p[k] += dir[k] * 22 / 60;
    near = Math.min(near, Math.hypot(target.x - p.x, target.y - p.y, target.z - p.z));
  }
  assert.ok(near <= 1, `came within ${near.toFixed(1)} m`);
});

test('lock-on reaches down from a roof, up to a steep limit, and only to targets in sight', () => {
  const far = { x: 0, y: 0, z: 30, r: 0.35 };
  const underWall = { x: 0, y: 0, z: 10.6, r: 0.35 };   // hugging the wall right below
  assert.equal(C.pickAimTarget(roofGun, 0, [far], 60, undefined, { grid }), far);
  assert.equal(C.pickAimTarget(roofGun, 0, [underWall], 60, undefined, { grid }), null, 'hidden by the roof edge (and too steep)');
  // From the street, a wall between hides a target; with the way clear it locks.
  const street = { x: -20, y: 0, z: 0, feetY: 0 };
  const behindBlock = { x: 20, y: 0, z: 0, r: 0.35 };
  assert.equal(C.pickAimTarget({ ...street, y: 1.45 }, Math.PI / 2, [behindBlock], 60, undefined, { grid }), null);
  assert.equal(C.pickAimTarget({ ...street, y: 1.45 }, Math.PI / 2, [behindBlock], 60), behindBlock, 'no grid: V_23 behaviour');
  // A friend on the roof edge is visible from the street.
  const onRoof = { x: 0, y: 12, z: 9.5, r: 0.4 };
  assert.equal(C.pickAimTarget({ x: 0, y: 1.45, z: 30, feetY: 0 }, Math.PI, [onRoof], 60, undefined, { grid }), onRoof);
});

test('line of sight: walls and roofs block, open air does not', () => {
  assert.equal(A.lineOfSight({ x: -20, y: 1.4, z: 0 }, { x: 20, y: 1.2, z: 0 }, grid), false);
  assert.equal(A.lineOfSight({ x: -20, y: 14, z: 0 }, { x: 20, y: 14, z: 0 }, grid), true);
  assert.equal(A.lineOfSight(roofGun, { x: 0, y: 1.2, z: 40 }, grid), true);
  assert.equal(A.lineOfSight(roofGun, { x: 0, y: 1.2, z: 10.5 }, grid), false);
  const u = A.segmentBlockedAt({ x: -20, y: 1, z: 0 }, { x: 20, y: 1, z: 0 }, grid);
  assert.ok(Math.abs(u - 0.25) < 1e-9, `enters at a quarter (${u})`);
});

test('bullet boxes: every building blocks, and walk-in shops and stations get a roof slab', () => {
  const boxes = A.bulletBoxes(BUILDINGS, buildingColliders);
  assert.ok(boxes.length >= BUILDINGS.length);
  const shop = BUILDINGS.find((b) => b.enterable && !b.doorEnterable);
  assert.ok(shop, 'the city has a walk-in shop');
  const g = A.boxGrid(boxes);
  // straight down through the shop's roof is blocked, though its inside is open
  assert.equal(A.lineOfSight({ x: shop.x, y: shop.h + 3, z: shop.z }, { x: shop.x, y: 1, z: shop.z }, g), false);
  for (const bx of boxes) assert.ok(bx.maxX > bx.minX && bx.maxZ > bx.minZ && bx.maxY > bx.minY);
});

test('crosshair: the first body on the centre ray past the player, in range and in sight', () => {
  const cam = { x: 0, y: 17, z: 6 };
  const npc = { x: 0, y: 0, z: 30, r: 0.35 };
  const c = A.chestOf(npc);
  const dir = A.norm3({ x: c.x - cam.x, y: c.y - cam.y, z: c.z - cam.z });
  assert.equal(A.crosshairTarget(cam, dir, roofGun, [npc], 60, { grid }), npc);
  assert.equal(A.crosshairTarget(cam, dir, roofGun, [npc], 10, { grid }), null, 'out of range');
  // something between the camera and the player does not count
  const behind = { x: 0, y: 12, z: 3, r: 0.4 };
  const flat = A.norm3({ x: 0, y: -0.1, z: 1 });
  assert.equal(A.crosshairTarget({ x: 0, y: 13.6, z: -2 }, flat, roofGun, [behind], 60, { grid, sMin: 9 }), null);
  // empty ray: it ends on the ground (or the first wall)
  const pt = A.crosshairPoint({ x: 0, y: 10, z: -40 }, A.norm3({ x: 0, y: -1, z: 1 }), 100, { grid });
  assert.ok(Math.abs(pt.y) < 1e-6 && Math.abs(pt.z + 30) < 1e-6, JSON.stringify(pt));
  const wall = A.crosshairPoint({ x: -30, y: 2, z: 0 }, { x: 1, y: 0, z: 0 }, 100, { grid });
  assert.ok(Math.abs(wall.x + 10) < 1e-6, JSON.stringify(wall));
});

test('pellets turn around the vertical axis and keep their pitch', () => {
  const d = A.dirFromYawPitch(0, -0.4);
  const t = A.yawTurn(d, 0.3);
  assert.ok(Math.abs(t.y - d.y) < 1e-12);
  assert.ok(Math.abs(Math.atan2(t.x, t.z) - 0.3) < 1e-9);
});

test('melee and blasts respect height: no punching a roof, a roof blast spares the street', () => {
  const punch = C.WEAPON_BY_ID.punch;
  const onRoof = { x: 0, y: 12, z: 1 };
  const streetOrigin = { x: 0, y: 1.45, z: 0, feetY: 0 };
  assert.deepEqual(C.meleeHits(streetOrigin, 0, [onRoof], punch, onRoof), []);
  const level = { x: 0, y: 0, z: 1 };
  assert.deepEqual(C.meleeHits(streetOrigin, 0, [level], punch, level), [level]);
  const below = { x: 0, y: 0, z: 1 };
  assert.equal(C.areaHits({ x: 0, y: 12.5, z: 0 }, [below], 4).length, 0);
  assert.equal(C.areaHits({ x: 0, y: 1, z: 0 }, [below], 4).length, 1);
  assert.equal(C.areaHits({ x: 0, z: 0 }, [{ x: 0, y: 30, z: 1 }], 4).length, 1, 'no centre height: 2D as before');
});

test('player HP is doubled; hearts stay 10 and regen to half takes the same time', () => {
  assert.equal(C.COMBAT_RULES.playerMaxHp, 2 * C.COMBAT_RULES.maxHp);
  const run = (maxHp) => {
    let f = { ...C.newFighter(maxHp), hp: 1, sinceHit: 99 };
    let t = 0;
    while (f.hp < maxHp * C.COMBAT_RULES.regenTo && t < 60) { f = C.stepFighter(f, 0.1).f; t += 0.1; }
    return t;
  };
  assert.ok(Math.abs(run(100) - run(200)) < 0.25);
  // NPC hits take twice as many to drop the player
  let f = C.newFighter(C.COMBAT_RULES.playerMaxHp);
  let n = 0;
  while (!f.dead) { f = C.applyDamage(f, C.COMBAT_RULES.npcFistDmg).f; n++; }
  assert.equal(n, Math.ceil(200 / C.COMBAT_RULES.npcFistDmg));
});

test('pvp packet: cleaned, and needs a target and a weapon id; deaths can name the killer', () => {
  const ok = cleanFx({ k: 'pvp', to: 'peer-b', w: 'pocket-pistol', n: 5000, x: 1, y: 2, z: 3 });
  assert.equal(ok.n, 999);
  assert.equal(ok.to, 'peer-b');
  assert.equal(cleanFx({ k: 'pvp', w: 'pocket-pistol', n: 5 }), null);
  assert.equal(cleanFx({ k: 'pvp', to: 'x', n: 5 }), null);
  assert.equal(cleanFx({ k: 'die', x: 0, y: 0, z: 0, by: 'peer-a' }).by, 'peer-a');
});

test('pvp check on the victim screen: switch, target, range, safe places and a damage cap', () => {
  const pistol = C.WEAPON_BY_ID['pocket-pistol'];
  const base = {
    fx: { k: 'pvp', to: 'me', n: pistol.dmg, w: pistol.id },
    myId: 'me', pvpOn: true, weapon: pistol, reach: C.reachOf(pistol),
    me: { x: 0, y: 0, z: 0 }, shooter: { x: 10, y: 12, z: 0 },
  };
  assert.deepEqual(pvpHit(base), { ok: true, dmg: pistol.dmg });
  assert.equal(pvpHit({ ...base, pvpOn: false }).ok, false);
  assert.equal(pvpHit({ ...base, fx: { ...base.fx, to: 'other' } }).ok, false);
  assert.equal(pvpHit({ ...base, me: { x: 0, y: 0, z: 0, indoors: true } }).ok, false);
  assert.equal(pvpHit({ ...base, me: { x: 0, y: 0, z: 0, dead: true } }).ok, false);
  assert.equal(pvpHit({ ...base, shooter: { x: pistol.range + PVP_RULES.rangeSlackM + 5, y: 0, z: 0 } }).ok, false);
  assert.equal(pvpHit({ ...base, weapon: undefined }).ok, false);
  const big = pvpHit({ ...base, fx: { ...base.fx, n: 999 } });
  assert.equal(big.dmg, pvpMaxHit(pistol));
  assert.ok(pvpMaxHit(pistol) < pistol.dmg * 2);
  assert.equal(pvpKiller({ by: 'a', at: 10 }, 15), 'a');
  assert.equal(pvpKiller({ by: 'a', at: 10 }, 10 + PVP_RULES.killCreditS + 1), null);
  assert.equal(pvpKiller(null, 1), null);
});

test('co-op: the host sets PvP for the room; a hit goes only to the friend it names', () => {
  let t = 0;
  const now = () => t;
  const hostFx = [];
  const host = new WorldMultiplayer({ onFx: (fx) => hostFx.push(fx) }, { now });
  host.isHost = true;
  host.myId = 'host';
  host.connected = true;
  const sent = [];
  host.conns.set('g1', { open: true, send: (p) => sent.push(['g1', p]) });
  host.conns.set('g2', { open: true, send: (p) => sent.push(['g2', p]) });
  // PvP off: a hit is dropped
  host._handleMessage('g1', { t: 'fx', k: 'pvp', to: 'g2', w: 'pocket-pistol', n: 9, x: 0, y: 0, z: 0 });
  assert.equal(sent.length, 0);
  assert.equal(host.setPvp(true), true);
  assert.equal(host.pvp, true);
  assert.ok(sent.some(([, p]) => p.t === 'world' && p.pvp === true), 'the switch is broadcast');
  sent.length = 0;
  host._handleMessage('g1', { t: 'fx', k: 'pvp', to: 'g2', w: 'pocket-pistol', n: 9, x: 0, y: 0, z: 0 });
  assert.deepEqual(sent.map(([to, p]) => [to, p.k, p.id]), [['g2', 'pvp', 'g1']], 'relayed to g2 only, tagged with the shooter');
  host._handleMessage('g1', { t: 'fx', k: 'pvp', to: 'host', w: 'pocket-pistol', n: 9, x: 0, y: 0, z: 0 });
  assert.equal(hostFx.length, 1);
  // a flood is capped by the pvp bucket
  sent.length = 0;
  for (let i = 0; i < 100; i++) host._handleMessage('g1', { t: 'fx', k: 'pvp', to: 'g2', w: 'pocket-pistol', n: 9, x: 0, y: 0, z: 0 });
  assert.ok(sent.length <= 30, `burst capped (${sent.length})`);

  // A guest follows the host's world packets and only takes hits named for it.
  const pvpEvents = [];
  const guestFx = [];
  const guest = new WorldMultiplayer({ onPvp: (on, announce) => pvpEvents.push([on, announce]), onFx: (fx) => guestFx.push(fx) }, { now });
  guest.myId = 'g2';
  guest.connected = true;
  guest._handleMessage('host', { t: 'world', timePhase: 0.3, pvp: true });
  assert.equal(guest.pvp, true);
  assert.deepEqual(pvpEvents, [[true, true]]);
  guest._handleMessage('host', { t: 'fx', k: 'pvp', id: 'g1', to: 'g3', w: 'pocket-pistol', n: 9, x: 0, y: 0, z: 0 });
  assert.equal(guestFx.length, 0);
  guest._handleMessage('host', { t: 'fx', k: 'pvp', id: 'g1', to: 'g2', w: 'pocket-pistol', n: 9, x: 0, y: 0, z: 0 });
  assert.equal(guestFx.length, 1);
  // a guest cannot switch the room
  assert.equal(guest.setPvp(false), false);
  assert.equal(guest.pvp, true);
  guest.leave(true);
  assert.equal(guest.pvp, false);
});

test('shoulder offset sits right of the view and fades to nothing', () => {
  for (const yaw of [0, 1, Math.PI, -2]) {
    const o = A.shoulderOffset(yaw, 1);
    const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    // right of the forward heading: cross product (fwd × right).y < 0 in this frame, dot = 0
    assert.ok(Math.abs(o.x * fwd.x + o.z * fwd.z) < 1e-9, 'sideways');
    assert.ok(Math.abs(o.x - -fwd.z * A.SHOULDER.side) < 1e-9 && Math.abs(o.z - fwd.x * A.SHOULDER.side) < 1e-9, 'to the right');
  }
  assert.equal(A.shoulderOffset(0.3, 0), null);
});
