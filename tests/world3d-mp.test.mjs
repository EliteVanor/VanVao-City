import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=132';

test('WorldMultiplayer._handleMessage clamps state coordinates and filters invalid accessory/color', () => {
  const states = [];
  const mp = new WorldMultiplayer({
    onRemoteState: (id, s) => states.push({ id, s }),
  });
  mp.isHost = false;
  mp.myId = 'local-1';

  mp._handleMessage('host', {
    t: 'state',
    id: 'peer-2',
    name: '   Văn Ngu Siêu Dài Quá Giới Hạn   ',
    x: 99999,
    y: -500,
    z: -99999,
    yaw: 500,
    accessory: 'hacked_item',
    carX: 1200,
    carY: 999,
    carZ: -1200,
    carColor: 'javascript:alert(1)',
  });

  assert.equal(states.length, 1);
  const { s } = states[0];
  assert.equal(s.x, 500);
  assert.equal(s.y, -5);
  assert.equal(s.z, -500);
  assert.equal(s.yaw, 100);
  assert.equal(s.accessory, 'none');
  assert.equal(s.carX, 500);
  assert.equal(s.carY, 120);
  assert.equal(s.carZ, -500);
  assert.equal(s.carColor, null);
  assert.ok(s.name.length <= 16);

  mp._handleMessage('host', {
    t: 'state',
    id: 'peer-2',
    name: 'Meo',
    accessory: 'cat_ears',
    carColor: '#ff4fd8',
    interiorId: 'cafe-1',
  });
  assert.equal(states[1].s.accessory, 'cat_ears');
  assert.equal(states[1].s.carColor, '#ff4fd8');
  assert.equal(states[1].s.interiorId, 'cafe-1');
});

test('WorldMultiplayer._handleMessage sanitizes toy/confetti packets and preserves interiorId', () => {
  const toys = [];
  const confettis = [];
  const mp = new WorldMultiplayer({
    onToy: (pkt) => toys.push(pkt),
    onConfetti: (pkt) => confettis.push(pkt),
  });
  mp.isHost = false;
  mp.myId = 'local-1';

  mp._handleMessage('host', {
    t: 'toy',
    id: 'peer-9',
    toyId: 'bad_toy',
    x: 1200,
    y: 4,
    z: -1200,
    interiorId: 'sushi-spot',
  });
  assert.equal(toys.length, 1);
  assert.equal(toys[0].toyId, 'confetti');
  assert.equal(toys[0].x, 500);
  assert.equal(toys[0].z, -500);
  // V_121: a toy that is no word (an object without toString even threw an error)
  for (const toyId of [5, null, ['skate'], { toString: null }]) mp._handleMessage('host', { t: 'toy', id: 'peer-9', toyId, x: 1, y: 0, z: 1 });
  assert.ok(toys.slice(1).every((q) => q.toyId === 'confetti'));
  toys.length = 1;
  assert.equal(toys[0].interiorId, 'sushi-spot');

  mp._handleMessage('host', {
    t: 'confetti',
    id: 'peer-9',
    x: -999,
    y: 999,
    z: 20,
    interiorId: 'book-nook',
  });
  assert.equal(confettis.length, 1);
  assert.equal(confettis[0].x, -500);
  assert.equal(confettis[0].y, 120);
  assert.equal(confettis[0].interiorId, 'book-nook');
});

test('WorldMultiplayer host ignores guest welcome/world packets and rate-limits rapid events', () => {
  let prizeCalls = 0;
  let worldSyncCalls = 0;
  let emotes = 0;
  let toyCalls = 0;
  const mp = new WorldMultiplayer({
    onPrizeUnlock: () => { prizeCalls++; },
    onWorldSync: () => { worldSyncCalls++; },
    onEmote: () => { emotes++; },
    onToy: () => { toyCalls++; },
  });
  mp.isHost = true;
  mp.myId = 'host-1';

  mp._handleMessage('guest-1', { t: 'welcome', prizes: [0, 1], timePhase: 0.8 });
  mp._handleMessage('guest-1', { t: 'world', timePhase: 0.85 });
  assert.equal(prizeCalls, 0);
  assert.equal(worldSyncCalls, 0);

  mp._handleMessage('guest-1', { t: 'emote', text: '👋 Chào!' });
  mp._handleMessage('guest-1', { t: 'emote', text: '😂 Spam!' });
  assert.equal(emotes, 1);

  mp._handleMessage('guest-1', { t: 'toy', toyId: 'skate', x: 5, y: 0, z: 5 });
  mp._handleMessage('guest-1', { t: 'toy', toyId: 'boombox', x: 5, y: 0, z: 5 });
  assert.equal(toyCalls, 1);
});

test('V_126: a guest whose welcome got lost asks again, and the host answers with everything it says at the door', () => {
  const link = (to) => ({ open: true, sent: [], send(m) { this.sent.push(m); to?.(m); } });
  const host = new WorldMultiplayer({ getLocalSnapshot: () => ({ collectedPrizes: [2], timePhase: 0.4 }) });
  Object.assign(host, { isHost: true, connected: true, myId: 'host-1' });
  const found = [];
  const guest = new WorldMultiplayer({ onPrizeUnlock: (i) => found.push(i) });
  Object.assign(guest, { connected: true, myId: 'g', hostId: 'host-1' });
  const toHost = link();
  const toGuest = link();
  guest.conns.set('host', toHost);
  host.conns.set('g', toGuest);
  const asked = () => toHost.sent.filter((m) => m.t === 'hello').length;
  for (let t = 0; t < 2.5; t += 0.1) guest.tick(0.1);
  assert.equal(asked(), 2, 'once a second, not every frame');
  host._handleMessage('g', { t: 'hello' });
  host._handleMessage('g', { t: 'hello' });
  assert.equal(toGuest.sent.length, 1, 'a flood of hellos gets one answer');
  guest._handleMessage('host', toGuest.sent[0]);
  guest._handleMessage('host', toGuest.sent[0]);
  assert.deepEqual(found, [2], 'a second welcome changes nothing');
  for (let t = 0; t < 3; t += 0.1) guest.tick(0.1);
  assert.equal(asked(), 2, 'it stops asking');
  guest._handleMessage('host', { t: 'hello' });
  assert.equal(toHost.sent.some((m) => m.t === 'welcome'), false, 'only a host welcomes');
});
