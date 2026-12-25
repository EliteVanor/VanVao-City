// V_121: code health. Each test here is a bug that the review of round 18 found.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { batchStaticMeshes } from '../js/world3d-batch.js?v=122';
import { Tables } from '../js/world3d-tables.js?v=122';
import { TABLE } from '../js/world3d-tables-logic.js?v=122';
import { lineFree, stepPass } from '../js/world3d-pass-logic.js?v=122';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=122';
import { doorWaitS } from '../js/world3d-mp-logic.js?v=122';
import { crayonBase, crayonLayerOf, setupCrayonArray } from '../js/world3d-crayon-array.js?v=122';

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

test('a lost word about a table is said again: the friend still sees it, and the move still comes', () => {
  let lost = 0; // how many words the line eats
  const say = [];
  const side = (isHost, myId, friend) => {
    const drawn = { n: 0 };
    const w = { remotePlayers: new Map([[friend, { id: friend, name: friend }]]), roomSeat: { spot: { table: { x: 1, z: 2 } } }, cb: { onTable: (k) => { if (k === 'draw') drawn.n++; }, onToast() {} }, note() {} };
    const t = new Tables(w);
    w.mp = { connected: true, isHost, myId, myName: myId, hostId: 'an', sendTable: (m) => { if (lost > 0) { lost--; return; } say.push(m); other.get(myId)()?.hear(myId, structuredClone(m)); } };
    return Object.assign(t, { drawn });
  };
  const other = new Map([['an', () => guest], ['binh', () => host]]);
  const host = side(true, 'an', 'binh');
  const guest = side(false, 'binh', 'an');
  const wait = () => { for (let t = 0; t < TABLE.tellS + 0.1; t += 0.1) { host.step(0.1); guest.step(0.1); } };
  wait();
  lost = 1;
  host.invite('caro');
  assert.equal(guest.view().waiting.length, 0, 'the word was lost');
  wait();
  assert.equal(guest.view().waiting.length, 1, 'and said again');
  const { n } = guest.drawn;
  wait(); wait();
  assert.equal(guest.drawn.n, n, 'the same word again draws nothing');

  guest.go = () => true;
  assert.ok(guest.join(1));
  assert.ok(host.move(112));
  lost = 1;
  assert.ok(guest.move(113)); // the move of the guest is lost: their board still waits for them, they tap again
  assert.ok(guest.move(113));
  lost = 1;
  assert.ok(host.move(114)); // the host's word about this move is lost
  assert.equal(guest.view().now.n, 2);
  wait();
  assert.equal(guest.view().now.n, 3);

  for (const t of [host, guest]) { t.w.mp.connected = false; t.step(0.1); t.at = null; t.step(0.1); }
  assert.deepEqual([host.room.size, host.host.tables.size, guest.room.size], [0, 0, 0], 'the tables of a room you left are not in the next one');
});

test('a packed queue behind an empty car clears up: nobody waits for whoever waits behind them', () => {
  // where four police cars stood for good after a chase, with a stolen ice cream truck in the lane
  const west = -Math.PI / 2;
  const truck = { id: 'truck', kind: 'car', ai: false, x: 9.5, z: 106.5, yaw: west, speed: 0 };
  const [a, b, c, d] = [[18, 105], [17, 108], [21, 109], [27, 107]].map(([x, z]) => ({ kind: 'car', ai: true, x, z, yaw: west, speed: 0 }));
  const cars = [truck, a, b, c, d];
  let st = null;
  for (let t = 0; t < 4; t += 0.1) st = stepPass(st, b, truck, cars, 0.1);
  assert.equal(st.phase, 'out', 'the first one goes around');
  b.pass = st;
  assert.equal(lineFree({ ...st, phase: 'wait' }, d, cars.filter((q) => q !== c)), false, 'the next one waits until it is past');
  assert.equal(lineFree(st, b, [truck, b, { ...c, speed: 6 }]), false, 'but not in front of somebody who comes from behind');
  assert.equal(lineFree(st, b, [truck, b, { ...c, x: b.x + 1 }]), false, 'nor into somebody beside it');
});
