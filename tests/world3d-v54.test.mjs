// V_54: aiming anywhere from head to toe finds the NPC (the lock ring shows), and a crosshair on
// the head is a headshot for 1.5x damage.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/world3d-aim-logic.js?v=122';
import { pvpMaxHit } from '../js/world3d-mp-logic.js?v=122';
import { WEAPON_BY_ID } from '../js/world3d-combat-logic.js?v=122';

const cam = { x: 0, y: 1.6, z: 0 };
const npc = { x: 0, y: 0, z: 10, r: 0.35, h: 2.36 }; // an NPC with a hat, as measured in game
const toward = (from, y, t = npc) => A.norm3({ x: t.x - from.x, y: y - from.y, z: t.z - from.z });

test('every height of the model, toes to hat, finds the NPC', () => {
  for (let y = 0.05; y <= 2.3; y += 0.05) {
    const aim = A.crosshairAim(cam, toward(cam, y), cam, [npc], 50);
    assert.equal(aim?.t, npc, `aimed at ${y.toFixed(2)} m`);
  }
  assert.equal(A.crosshairAim(cam, toward(cam, 2.7), cam, [npc], 50), null, 'well above the hat: nothing');
  // The bug: with the old fixed 1.9 m body, the top of the head found no one.
  assert.equal(A.crosshairTarget(cam, toward(cam, 2.15), cam, [{ ...npc, h: undefined }], 50), null);
});

test('the head band is a headshot, the body is not', () => {
  for (const y of [1.55, 1.85, 2.1, 2.3]) assert.equal(A.crosshairAim(cam, toward(cam, y), cam, [npc], 50).head, true, `head at ${y}`);
  for (const y of [0.1, 0.6, 1.2, 1.45]) assert.equal(A.crosshairAim(cam, toward(cam, y), cam, [npc], 50).head, false, `body at ${y}`);
  assert.equal(A.isHeadAt({ isCar: true, x: 0, y: 0, z: 0 }, 1.6), false, 'cars have no head');
});

test('from a roof: the head is judged where the ray passes the body, not where it enters the top', () => {
  const roof = { x: 0, y: 12, z: 0 };
  assert.equal(A.crosshairAim(roof, toward(roof, 0.4), roof, [npc], 50).head, false, 'aimed at the feet');
  assert.equal(A.crosshairAim(roof, toward(roof, 1.2), roof, [npc], 50).head, false, 'aimed at the chest');
  assert.equal(A.crosshairAim(roof, toward(roof, 2.0), roof, [npc], 50).head, true, 'aimed at the head');
});

test('a headshot flies to the middle of the head', () => {
  const p = A.aimPointOf(npc, true);
  assert.ok(p.y > 1.5 + npc.y && p.y < npc.h, `head point ${p.y}`);
  assert.deepEqual(A.aimPointOf(npc, false), A.chestOf(npc));
  assert.equal(A.HEADSHOT_MUL, 1.5);
});

test('PvP: a friend\'s screen accepts a headshot', () => {
  for (const id of ['pocket-pistol', 'bloom-shotgun']) {
    const w = WEAPON_BY_ID[id];
    assert.ok(pvpMaxHit(w) >= Math.round(w.dmg * (w.pellets || 1) * A.HEADSHOT_MUL), `${id} cap ${pvpMaxHit(w)}`);
  }
});
