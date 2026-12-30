// V_129: a co-op room when something goes wrong: a try given up, a cut line, a slow line, a lost word. And how much is sent.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import * as logic from '../js/world3d-mp-logic.js?v=136';

class Wire { constructor() { this.on_ = {}; } on(k, f) { (this.on_[k] ||= []).push(f); } emit(k, v) { for (const f of this.on_[k] || []) f(v); } }
class Line extends Wire {
  constructor(peer) { super(); Object.assign(this, { peer, open: false, sent: [], peerConnection: { iceConnectionState: 'connected' }, dataChannel: { bufferedAmount: 0 } }); }
  send(m) { this.sent.push(JSON.parse(JSON.stringify(m))); }
  close() { if (this.shut) return; this.shut = true; this.open = false; this.emit('close'); }
  of(t) { return this.sent.filter((m) => m.t === t); }
}
const peers = [];
class Peer extends Wire { constructor(id) { super(); this.id = id; peers.push(this); } connect(to) { this.line = new Line(to); return this.line; } destroy() { this.gone = true; } }
globalThis.window = { Peer, location: { href: 'https://example.com/' } };
const { WorldMultiplayer } = await import('../js/world3d-mp.js?v=136');

const soon = async () => { for (let i = 0; i < 5; i++) await null; };
const player = (hooks = {}) => { const heard = []; const mp = new WorldMultiplayer({ onStatus: (s) => heard.push(s), getLocalSnapshot: () => ({ collectedPrizes: [], timePhase: 0 }), ...hooks }, { now: () => clock.t }); return { mp, heard }; };
const clock = { t: 0 };
const enter = async (mp, code) => { mp.joinRoom(code); await soon(); const peer = peers.at(-1); peer.emit('open', `me-${peers.length}`); return peer; };
const arrive = (peer) => { peer.line.open = true; peer.line.emit('open'); };
const hosting = async (hooks) => { const p = player(hooks); p.mp.createRoom('ABCDEF'); await soon(); const peer = peers.at(-1); peer.emit('open', 'host'); return { ...p, peer }; };
const comes = (peer, id) => { const l = new Line(id); peer.emit('connection', l); l.open = true; l.emit('open'); return l; };

test('a wrong code, then the right one: the first try no longer closes the room you are in', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { mp, heard } = player();
    const wrong = await enter(mp, 'AAAAAA');
    mock.timers.tick(5000);
    const right = await enter(mp, 'BBBBBB'); arrive(right);
    assert.equal(wrong.gone, true); assert.equal(mp.connected, true);
    mock.timers.tick(20000);
    wrong.emit('error', new Error('late')); wrong.line.emit('error', new Error('late')); wrong.line.emit('close');
    assert.deepEqual([mp.connected, mp.roomCode, right.gone], [true, 'BBBBBB', undefined]);
    assert.ok(!heard.some((s) => s.startsWith('🔴')), heard.join(' | '));
    // A room of your own that did not open in time, given up for a friend's.
    const mine = player(); mine.mp.createRoom(); await soon(); const own = peers.at(-1);
    const theirs = await enter(mine.mp, 'CCCCCC'); own.emit('error', new Error('late')); arrive(theirs);
    assert.deepEqual([mine.mp.connected, mine.mp.roomCode, mine.mp.isHost], [true, 'CCCCCC', false]);
  } finally { mock.timers.reset(); }
});

test('two taps on "join", or leaving while the code still loads: one try at most, and nobody left behind', async () => {
  const { mp } = player(); const before = peers.length;
  mp.joinRoom('AAAAAA'); mp.createRoom(); mp.joinRoom('BBBBBB'); await soon();
  assert.equal(peers.length - before, 1); assert.equal(mp.roomCode, 'BBBBBB'); assert.equal(mp.isHost, false);
  const n = peers.length; mp.joinRoom('CCCCCC'); mp.leave(); await soon();
  assert.equal(peers.length, n, 'gone before it began'); assert.equal(mp.roomCode, ''); mp.leave();
});

test('a full room: a friend whose line is cut makes room for whoever knocks, a friend in another tab does not', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const left = []; const { mp, peer } = await hosting({ onPeerLeft: (id) => left.push(id) });
    const lines = ['a', 'b', 'c', 'd', 'e'].map((id) => comes(peer, id)); assert.equal(mp.conns.size, 5);
    const f = comes(peer, 'f'); assert.equal(mp.conns.has('f'), false); assert.equal(f.of('full').length, 1);
    mock.timers.tick(400); assert.equal(f.of('full').length, 2, 'said twice: the first word at the door can get lost'); assert.equal(f.shut, undefined);
    mock.timers.tick(400); assert.equal(f.shut, true); assert.deepEqual(left, []);
    lines[2].peerConnection.iceConnectionState = 'disconnected';
    const again = comes(peer, 'c2'); assert.deepEqual([...mp.conns.keys()], ['a', 'b', 'd', 'e', 'c2']); assert.deepEqual(left, ['c']);
    assert.deepEqual([again.of('welcome').length, again.of('full').length, lines[0].of('left').length], [1, 0, 1]);
    // One place is not free: a cut line in a room with space stays, it may come back.
    lines[0].close(); lines[1].peerConnection.iceConnectionState = 'disconnected'; comes(peer, 'g'); assert.equal(mp.conns.has('b'), true);
    // An error on a line ends it on both sides.
    lines[3].emit('error', new Error('x')); assert.equal(mp.conns.has('d'), false); assert.equal(lines[3].shut, true); assert.equal(left.filter((x) => x === 'd').length, 1);
  } finally { mock.timers.reset(); }
});

test('a line that stays cut for half a minute is given up on both sides; a short break is not', async () => {
  const left = []; const { mp, peer } = await hosting({ onPeerLeft: (id) => left.push(id) }); const [a, b] = ['a', 'b'].map((id) => comes(peer, id));
  const g = player(); const mine = await enter(g.mp, 'AAAAAA'); arrive(mine); const go = (s) => { for (let i = 0; i < s; i++) { mp.tick(1, {}); g.mp.tick(1, {}); } };
  go(60); assert.deepEqual([left, g.mp.connected], [[], true]);
  for (const l of [a, mine.line]) l.peerConnection.iceConnectionState = 'disconnected'; go(25); for (const l of [a, mine.line]) l.peerConnection.iceConnectionState = 'connected'; go(2);
  for (const l of [a, mine.line]) l.peerConnection.iceConnectionState = 'disconnected'; go(25); assert.deepEqual([left, g.mp.connected], [[], true], 'counted from the last break');
  go(10); assert.deepEqual(left, ['a']); assert.equal(mp.conns.has('b'), true); assert.equal(b.of('left').length, 1); assert.equal(g.mp.connected, false); assert.match(g.heard.at(-1), /rời đi/);
});

test('a friend on a slow line misses places, never words, and sees the present when the line is free again', async () => {
  const rows = { getCarRows: () => [['van', 1]], getNpcRows: () => ({ r: [[1, 2]], dead: null }) };
  const { mp, peer } = await hosting(rows); const slow = comes(peer, 'slow'); const fast = comes(peer, 'fast');
  for (const l of [slow, fast]) l.emit('data', { t: 'state', x: 1 });
  slow.sent.length = fast.sent.length = 0; slow.dataChannel.bufferedAmount = logic.LIVE_MAX_BYTES + 1;
  const go = (s) => { for (let i = 0; i < s * 20; i++) { clock.t += 0.05; mp.tick(0.05, { x: i }, { timePhase: 0.5 }); fast.emit('data', { t: 'state', x: i }); } };
  go(2); mp.sendEmote('hi'); mp.setPvp(true);
  assert.deepEqual(slow.sent.map((m) => m.t), ['emote', 'world'], 'only what is said once');
  for (const t of ['state', 'cars', 'npcs', 'world', 'emote']) assert.ok(fast.of(t).length > 0, t);
  slow.dataChannel.bufferedAmount = 100; slow.sent.length = 0; go(0.5);
  for (const t of ['state', 'cars', 'npcs', 'world']) assert.ok(slow.of(t).length > 0, t);
  assert.equal(slow.of('cars')[0].r.length, 1, 'the first rows after the gap are whole');
});

test('a friend drives a burning car: the third player sees the fire too', async () => {
  const { mp, peer } = await hosting(); const a = comes(peer, 'a'); const b = comes(peer, 'b');
  a.emit('data', { t: 'state', name: 'An', x: 0, z: 40, inCarId: 'van', seatIndex: 0, carX: 0, carZ: 40, carHp: 12, carSt: 'burning', carFuse: 2.5 });
  const seen = []; const guest = player({ onRemoteState: (id, s) => seen.push([id, s]) }).mp;
  guest._handleMessage('host', b.of('state').at(-1));
  const [[id, s]] = seen; assert.equal(id, 'a'); assert.deepEqual(s.carWk, { hp: 12, state: 'burning', fuse: 2.5 });
  assert.deepEqual([s.name, s.x, s.carX, s.carZ, s.inCarId, s.seatIndex, s.y, s.accessory, s.dead, s.wpn], ['An', 0, 0, 40, 'van', 0, 0, 'none', false, null]);
  assert.equal(mp.peers.get('a').carWk.state, 'burning');
});

test('a message about a place leaves out what is not so, and keeps every zero', () => {
  assert.deepEqual(logic.slimState({ x: 0, y: 0, carX: 0, seatIndex: 0, moving: false, wpn: null, shot: undefined, accessory: 'none', dead: true, name: 'An' }), { x: 0, y: 0, carX: 0, seatIndex: 0, dead: true, name: 'An' });
});

test('a friend who stands still says so five times, then four times a second; any change goes out at once', () => {
  const last = {}; const say = (o) => logic.worthSaying(last, { x: 1, z: 2, ...o });
  assert.deepEqual(Array.from({ length: 14 }, () => say()).map(Number), [1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  assert.equal(say({ dead: true }), true); for (let i = 0; i < 5; i++) say({ dead: true }); assert.equal(say({ dead: true }), false);
  assert.equal(say(), true, 'something is no longer so'); for (let i = 0; i < 5; i++) say(); assert.equal(say({ x: 1.01 }), true);
});

test('a friend who stops stands where they stopped, and a prize goes out with the spot that proves it', async () => {
  const { mp, peer } = await hosting(); const a = comes(peer, 'a'); let track = null; let x = 0; const got = []; let read = a.sent.length; let t = 0;
  for (let i = 0; i < 90; i++) {
    t += 0.06; if (i < 20) x += 6 * 0.06; mp.tick(0.06, { x, y: 0, z: 0, yaw: 0 });
    for (; read < a.sent.length; read++) if (a.sent[read].t === 'state') { track = logic.trackRemote(track, a.sent[read], t); got.push(t); }
    if (i >= 26) assert.ok(Math.abs(logic.predictRemote(track, t + 0.055).x - x) < 0.1, `${i}: ${logic.predictRemote(track, t + 0.055).x} is not ${x}`);
  }
  assert.ok(got.length > 35 && got.length < 45, `${got.length} of 90`);
  const n = a.of('state').length; mp.broadcastPrize(1); mp.tick(0.01, { x, y: 0, z: 0, yaw: 0 }); assert.equal(a.of('state').length, n + 1); assert.equal(a.sent.at(-1).t, 'prize');
});

test('rows of cars and people that stand still are told three times, then twice a second', () => {
  const told = new Map(); const still = () => ['van', 1, 2]; const n = (rows, all) => logic.newRows(rows, told, all).length;
  assert.deepEqual([1, 2, 3, 4, 5].map(() => n([still()])), [1, 1, 1, 0, 0]);
  assert.equal(n([still()], true), 1); assert.equal(n([still()]), 0);
  assert.equal(n([['van', 1, 3]]), 1, 'it moved'); assert.equal(n([['van', 1, 3], ['bus', 0, 0]]), 2); assert.equal(n([['van', 1]]), 1);
  assert.ok(logic.ALL_ROWS_EVERY * 0.1 < 1.2 / 2, 'a guest gives a car up after 1.2 s without a row');
});

test('a friend who left and came back is told every row again', async () => {
  const { mp, peer } = await hosting({ getCarRows: () => [['van', 1]] }); const go = () => { for (let i = 0; i < 4; i++) mp.tick(0.1, {}); };
  const a = comes(peer, 'a'); a.emit('data', { t: 'state', x: 1 }); go(); assert.deepEqual(a.of('cars').map((m) => m.r.length), [1, 1, 1, 0]);
  a.close(); assert.equal(mp._told.size, 0); const b = comes(peer, 'a'); b.emit('data', { t: 'state', x: 1 }); go(); assert.equal(b.of('cars')[0].r.length, 1);
});

test('the city says goodbye when its page goes away', async () => {
  const { worldSource } = await import('./world-source.mjs');
  assert.match(worldSource(), /addEventListener\('pagehide', \(\) => this\.mp\?\.leave\(\)/); // played for real in tests/coop-p2p.cjs
});
