// V_121: code health. Each test here is a bug that the review of round 18 found.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { batchStaticMeshes } from '../js/world3d-batch.js?v=120';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=120';
import { doorWaitS } from '../js/world3d-mp-logic.js?v=120';
import { crayonBase, crayonLayerOf, setupCrayonArray } from '../js/world3d-crayon-array.js?v=120';

const fill = (color, seed, { border = true, repeat = 1 } = {}) => {
  const map = new THREE.Texture();
  map.repeat.set(repeat, repeat);
  map.userData.crayon = [...crayonBase(color, '#fbf7ec'), crayonLayerOf(seed, border)];
  const m = new THREE.MeshToonMaterial({ map });
  m.userData.shared = true;
  return m;
};

test('a figure built again leaves nothing on the graphics chip (its head was split into new shapes every time)', () => {
  setupCrayonArray({ getContext: () => ({}) }, () => {});
  const paper = new THREE.MeshBasicMaterial();
  const red = fill('#ff0000', 1);
  const head = (geo) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(geo, [red, red, red, red, paper, red]);
    g.add(box, new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), red));
    batchStaticMeshes(g);
    return box.geometry;
  };
  const kept = new THREE.BoxGeometry(1, 1, 1);
  kept.userData.shared = true;
  const first = head(kept);
  assert.notEqual(first, kept, 'the crayon sides moved out');
  assert.equal(head(kept), first, 'a shared head gives the same shape every time');
  assert.ok(first.userData.shared);
  assert.ok(!head(new THREE.BoxGeometry(1, 1, 1)).userData.shared, 'a shape of one mesh is freed with that mesh');
});

test('a host who loses the meeting server goes back to it, and the room never closes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const made = [];
  class Peer {
    constructor(id) { Object.assign(this, { id, on: (k, f) => { this[`on_${k}`] = f; }, tries: 0, disconnected: false, destroyed: false }); made.push(this); }
    drop() { this.disconnected = true; this.on_disconnected(this.id); }
    reconnect() { this.tries += 1; this.disconnected = false; }
    destroy() { this.destroyed = true; if (!this.disconnected) this.drop(); }
  }
  globalThis.window = { Peer };
  t.after(() => { delete globalThis.window; });
  const said = [];
  const mp = new WorldMultiplayer({ onStatus: (s) => said.push(s) });
  const room = mp.createRoom();
  await Promise.resolve(); await Promise.resolve();
  const [peer] = made;
  peer.on_open('host-1');
  const code = await room;
  const words = said.length;
  mp.pvp = true;

  peer.drop();
  assert.equal(peer.tries, 0, 'not at once');
  t.mock.timers.tick(doorWaitS(0) * 1000);
  assert.equal(peer.tries, 1);
  peer.drop(); // the server is still away
  t.mock.timers.tick(doorWaitS(0) * 1000);
  assert.equal(peer.tries, 1, 'it waits longer each time');
  t.mock.timers.tick(doorWaitS(1) * 1000);
  assert.equal(peer.tries, 2);
  peer.on_open('host-1');
  assert.deepEqual([mp.connected, mp.roomCode, mp.pvp, said.length], [true, code, true, words], 'the room, its rules and its words stay');
  peer.drop();
  t.mock.timers.tick(doorWaitS(0) * 1000);
  assert.equal(peer.tries, 3, 'after a success it starts with a short wait again');

  mp.leave();
  t.mock.timers.tick(60000);
  assert.equal(peer.tries, 3, 'a room you left stays closed');
});

test('the wait for the meeting server grows from 2 to 30 seconds', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 50].map(doorWaitS), [2, 4, 8, 16, 30, 30, 30]);
});
