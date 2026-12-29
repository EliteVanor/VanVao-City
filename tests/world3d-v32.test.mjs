// V_32: co-op trust. Every rule runs on an injected clock (no real time, no sleeps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ROOM_RULES, RATE_RULES, ROOM_CHARS, normalizeRoomCode, generateRoomCode, hostRoomCode,
  bucketAllow, hostHasRoom, guestAdmitPeer, nextPeerName, remotePrizeAllowed,
} from '../js/world3d-mp-logic.js?v=127';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=127';
import { PRIZE_SPOTS } from '../js/world3d-logic.js?v=127';

const bytes = (vals) => (n) => Uint8Array.from({ length: n }, (_, i) => vals[i % vals.length]);

test('room codes: 6 letters from crypto bytes, every letter reachable, no bias', () => {
  assert.equal(ROOM_CHARS.length, 32);
  assert.equal(new Set(ROOM_CHARS).size, 32);
  assert.equal(generateRoomCode(bytes([0, 31, 32, 255, 7, 8])), 'A9A9HJ');
  // Each of the 256 byte values maps to exactly 8 letters' worth: uniform.
  const counts = new Map();
  for (let b = 0; b < 256; b++) {
    const c = generateRoomCode(bytes([b]))[0];
    counts.set(c, (counts.get(c) || 0) + 1);
  }
  assert.equal(counts.size, 32);
  for (const n of counts.values()) assert.equal(n, 8);
  // The real source works and gives 6 valid letters.
  const real = generateRoomCode();
  assert.match(real, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(ROOM_RULES.codeLen, 6);
});

test('room codes: typed codes normalise, a short custom host code is replaced', () => {
  assert.equal(normalizeRoomCode(' meo-4! '), 'MEO4'); // old 4-letter rooms can still be joined
  assert.equal(normalizeRoomCode('abcdefgh'), 'ABCDEF');
  assert.equal(hostRoomCode('MEO4', bytes([1])), 'BBBBBB');
  assert.equal(hostRoomCode('meo-123', bytes([1])), 'MEO123');
  assert.equal(hostRoomCode('', bytes([2])), 'CCCCCC');
});

test('the world no longer uses Math.random for room codes', () => {
  const src = readFileSync(new URL('../js/world3d-mp-logic.js', import.meta.url), 'utf8');
  assert.ok(!/Math\.random/.test(src));
  assert.match(src, /getRandomValues/);
});

test('token bucket: burst then the steady rate, never negative time', () => {
  const rule = { perS: 30, burst: 15 };
  let b = null;
  let ok = 0;
  for (let i = 0; i < 40; i++) { const r = bucketAllow(b, 100, rule); b = r.bucket; if (r.ok) ok++; }
  assert.equal(ok, 15);
  const r1 = bucketAllow(b, 100.1, rule); // 0.1 s refills 3
  assert.ok(r1.ok);
  const back = bucketAllow(r1.bucket, 99, rule); // a clock going back refills nothing
  assert.ok(back.bucket.tokens <= r1.bucket.tokens + 1e-9);
});

test('room size: host takes 5 guests, a guest draws at most 5 others', () => {
  assert.equal(ROOM_RULES.maxPlayers, 6);
  assert.ok(hostHasRoom(4));
  assert.ok(!hostHasRoom(5));
  const seen = new Map([['a', 10], ['b', 11], ['c', 12], ['d', 13], ['e', 14]]);
  assert.deepEqual(guestAdmitPeer(seen, 'a', 15), { ok: true, evict: null });
  assert.deepEqual(guestAdmitPeer(seen, 'f', 15), { ok: false, evict: null });
  assert.deepEqual(guestAdmitPeer(seen, 'f', 10 + ROOM_RULES.staleS), { ok: true, evict: 'a' });
});

test('names change at most once every 2 s', () => {
  let n = nextPeerName(null, 'Meo', 0);
  n = nextPeerName(n, 'Cho', 1);
  assert.equal(n.name, 'Meo');
  n = nextPeerName(n, 'Cho', 2.1);
  assert.equal(n.name, 'Cho');
  assert.equal(nextPeerName(n, 'Cho', 2.2), n);
});

test('a prize claim counts only from near the prize, outdoors, once per 2 s', () => {
  const prize = { x: 226, y: 0, z: 0 };
  const near = { x: 228, y: 0, z: 3 };
  assert.ok(remotePrizeAllowed({ peer: near, prize, nowS: 50 }));
  assert.ok(!remotePrizeAllowed({ peer: { x: 0, y: 0, z: 0 }, prize, nowS: 50 }));
  assert.ok(!remotePrizeAllowed({ peer: { ...near, y: 20 }, prize, nowS: 50 }));
  assert.ok(!remotePrizeAllowed({ peer: { ...near, interiorId: 'cafe-1' }, prize, nowS: 50 }));
  assert.ok(!remotePrizeAllowed({ peer: near, prize, nowS: 50, lastAt: 49 }));
  assert.ok(remotePrizeAllowed({ peer: near, prize, nowS: 50, lastAt: 50 - RATE_RULES.prize.cooldownS }));
  assert.ok(!remotePrizeAllowed({ peer: null, prize, nowS: 50 }));
  assert.ok(!remotePrizeAllowed({ peer: near, prize: null, nowS: 50 }));
  // The driver counts from the car's spot.
  const driver = { x: 0, y: 0, z: 0, inCarId: 'car-1', carX: 222, carY: 0, carZ: 2 };
  assert.ok(remotePrizeAllowed({ peer: driver, prize, nowS: 50 }));
  // Every real prize spot can be claimed by someone standing on it.
  for (const s of PRIZE_SPOTS) {
    assert.ok(remotePrizeAllowed({ peer: { x: s.x, y: s.y, z: s.z }, prize: s, nowS: 1 }), s.spotId);
  }
});

function makeMp({ isHost = false, clock, ...hooks } = {}) {
  const mp = new WorldMultiplayer(hooks, { now: () => clock.t });
  mp.isHost = isHost;
  mp.myId = isHost ? 'host-1' : 'local-1';
  return mp;
}

test('mp: a spoofed prize from far away is dropped and not relayed', () => {
  const clock = { t: 100 };
  const unlocks = [];
  const sent = [];
  const mp = makeMp({
    isHost: true, clock,
    onPrizeUnlock: (i, by) => unlocks.push({ i, by }),
    getPrizeSpot: (i) => PRIZE_SPOTS[i],
  });
  mp.conns.set('guest-1', { open: true, send: (p) => sent.push(['guest-1', p]) });
  mp.conns.set('guest-2', { open: true, send: (p) => sent.push(['guest-2', p]) });
  mp._handleMessage('guest-1', { t: 'state', name: 'Lan', x: 0, y: 0, z: 0 });
  sent.length = 0;
  mp._handleMessage('guest-1', { t: 'prize', index: 0, by: 'Lan' });
  assert.equal(unlocks.length, 0);
  assert.equal(sent.length, 0);
  // Standing on the pier (after the far claim's 1 s hold ran out), a claim counts and is
  // relayed to the other guest only.
  clock.t += 1.5;
  mp._handleMessage('guest-1', { t: 'state', name: 'Lan', x: 226, y: 0, z: 1 });
  sent.length = 0;
  mp._handleMessage('guest-1', { t: 'prize', index: 0, by: 'Fake Name' });
  assert.deepEqual(unlocks, [{ i: 0, by: 'Lan' }]); // the name comes from their state, not the packet
  assert.deepEqual(sent.map((s) => s[0]), ['guest-2']);
  // A second claim within 2 s is dropped even from the right spot.
  clock.t += 0.5;
  mp._handleMessage('guest-1', { t: 'state', name: 'Lan', x: 56, y: 0, z: 56 });
  mp._handleMessage('guest-1', { t: 'prize', index: 1 });
  assert.equal(unlocks.length, 1);
  clock.t += 2;
  mp._handleMessage('guest-1', { t: 'state', name: 'Lan', x: 56, y: 0, z: 56 });
  mp._handleMessage('guest-1', { t: 'prize', index: 1 });
  assert.equal(unlocks.length, 2);
});

test('mp: without the prize-spot hook every remote claim is refused', () => {
  const clock = { t: 0 };
  let n = 0;
  const mp = makeMp({ clock, onPrizeUnlock: () => { n++; } });
  mp._handleMessage('host', { t: 'state', id: 'p2', x: 226, y: 0, z: 0 });
  mp._handleMessage('host', { t: 'prize', id: 'p2', index: 0 });
  assert.equal(n, 0);
});

test('mp: a state flood is clipped to about 30 a second', () => {
  const clock = { t: 10 };
  let drawn = 0;
  const mp = makeMp({ clock, onRemoteState: () => { drawn++; } });
  for (let i = 0; i < 200; i++) mp._handleMessage('host', { t: 'state', id: 'p2', x: i });
  assert.equal(drawn, RATE_RULES.state.burst);
  // One second later, at most perS more pass however many arrive.
  clock.t += 1;
  for (let i = 0; i < 200; i++) mp._handleMessage('host', { t: 'state', id: 'p2', x: i });
  assert.ok(drawn <= RATE_RULES.state.burst * 2 && drawn >= RATE_RULES.state.burst + 1);
  // A normal 18 Hz sender is never clipped.
  const mp2 = makeMp({ clock: { t: 0 } });
  let ok = 0;
  mp2.hooks.onRemoteState = () => { ok++; };
  for (let i = 0; i < 180; i++) { mp2.now = () => i * 0.055; mp2._handleMessage('host', { t: 'state', id: 'p3' }); }
  assert.equal(ok, 180);
});

test('mp: name changes are throttled and the roster updates only on a real change', () => {
  const clock = { t: 0 };
  let rosters = 0;
  const names = [];
  const mp = makeMp({ clock, onRoster: () => { rosters++; }, onRemoteState: (id, s) => names.push(s.name) });
  for (let i = 0; i < 20; i++) { clock.t = i * 0.1; mp._handleMessage('host', { t: 'state', id: 'p2', name: `N${i}` }); }
  assert.equal(names[0], 'N0');
  assert.equal(new Set(names).size, 1); // all within 2 s: still the first name
  assert.equal(rosters, 1);
  clock.t = 2.5;
  mp._handleMessage('host', { t: 'state', id: 'p2', name: 'Moi' });
  assert.equal(names.at(-1), 'Moi');
  assert.equal(rosters, 2);
});

test('mp: a guest draws at most 5 others; a silent one makes room; leaving forgets everything', () => {
  const clock = { t: 0 };
  const left = [];
  const mp = makeMp({ clock, onPeerLeft: (id) => left.push(id) });
  for (let i = 0; i < 8; i++) mp._handleMessage('host', { t: 'state', id: `p${i}` });
  assert.equal(mp.peers.size, 5);
  assert.ok(!mp.peers.has('p5'));
  clock.t = 3;
  for (let i = 1; i < 5; i++) mp._handleMessage('host', { t: 'state', id: `p${i}` });
  clock.t = ROOM_RULES.staleS + 0.1;
  mp._handleMessage('host', { t: 'state', id: 'p7' });
  assert.ok(mp.peers.has('p7'));
  assert.ok(!mp.peers.has('p0'));
  assert.deepEqual(left, ['p0']);
  mp._handleMessage('host', { t: 'left', id: 'p7' });
  assert.ok(!mp._stateBuckets.has('p7') && !mp._names.has('p7') && !mp._seen.has('p7'));
});

test('mp: a full room tells the guest, who leaves with a message', () => {
  const statuses = [];
  const mp = makeMp({ clock: { t: 0 }, onStatus: (m) => statuses.push(m) });
  mp.roomCode = 'ABCDEF';
  mp.connected = true;
  mp._handleMessage('host', { t: 'full' });
  assert.equal(mp.connected, false);
  assert.match(statuses.at(-1), /Phòng ABCDEF đã đủ người/);
});

test('mp: the host turns away a sixth player and ignores what it sends', () => {
  const mp = makeMp({ isHost: true, clock: { t: 0 } });
  for (let i = 0; i < 5; i++) mp.conns.set(`g${i}`, { open: true, send() {} });
  const handlers = {};
  const sent = [];
  let closed = false;
  const conn = { peer: 'g9', open: true, on: (ev, fn) => { handlers[ev] = fn; }, send: (p) => sent.push(p), close: () => { closed = true; } };
  mp._attachHostConn(conn);
  handlers.open();
  assert.deepEqual(sent, [{ t: 'full' }]);
  assert.ok(!mp.conns.has('g9'));
  let states = 0;
  mp.hooks.onRemoteState = () => { states++; };
  handlers.data({ t: 'state', x: 1 });
  assert.equal(states, 0);
  handlers.close(); // must not remove anyone or broadcast a leave for a guest who never joined
  assert.equal(mp.conns.size, 5);
  void closed;
});

test('mp: a claim sent just before the state that proves it waits for that state (1 s at most)', () => {
  const clock = { t: 0 };
  const unlocks = [];
  const mp = makeMp({ clock, onPrizeUnlock: (i) => unlocks.push(i), getPrizeSpot: (i) => PRIZE_SPOTS[i] });
  mp._handleMessage('host', { t: 'state', id: 'p2', x: 0, y: 0, z: 0 });
  mp._handleMessage('host', { t: 'prize', id: 'p2', index: 0 }); // teleported: old spot so far
  assert.deepEqual(unlocks, []);
  clock.t = 0.06;
  mp._handleMessage('host', { t: 'state', id: 'p2', x: 226, y: 0, z: 0 });
  assert.deepEqual(unlocks, [0]);
  // Held claims expire: a later walk to the prize does not cash an old spoofed claim.
  clock.t = 5;
  mp._handleMessage('host', { t: 'state', id: 'p2', x: 0, y: 0, z: 0 });
  mp._handleMessage('host', { t: 'prize', id: 'p2', index: 1 });
  clock.t = 6.5;
  mp._handleMessage('host', { t: 'state', id: 'p2', x: 56, y: 0, z: 56 });
  assert.deepEqual(unlocks, [0]);
});

test('V_120: a prize is told after the spot that proves it, so a slow frame cannot lose it for the others', () => {
  const clock = { t: 0 };
  const unlocks = [];
  const host = makeMp({ clock, isHost: true, onPrizeUnlock: (i) => unlocks.push(i), getPrizeSpot: (i) => PRIZE_SPOTS[i] });
  const guest = makeMp({ clock });
  const sent = [];
  guest.connected = true;
  guest.conns.set('host', { open: true, send: (p) => { sent.push(p.t); host._handleMessage('guest-1', p); } });
  guest.tick(0.06, { x: 0, y: 0, z: 0 });
  guest.broadcastPrize(0); // picked up in this frame, before the packet with the new spot
  assert.deepEqual(sent, ['state'], 'nothing goes out before the spot');
  guest.tick(0.001, { x: 226, y: 0, z: 0 });
  assert.deepEqual(sent, ['state', 'state', 'prize'], 'and both go out in the same frame');
  clock.t = 3; // the next packet is three seconds away
  assert.deepEqual(unlocks, [0]);
  guest.tick(0.001, { x: 226, y: 0, z: 0 });
  assert.equal(sent.length, 3, 'told once');
});

// === B: the ?perf=1 numbers ===
import {
  PERF_BAR, perfBar, createFrameStats, pushFrame, summarize, perfVerdict, quantile, benchPose,
  BENCH_ROUTE, BENCH_SECONDS, benchReportText,
} from '../js/perf-logic.js?v=127';
import { getGroundHeight, PLATFORMS, resolveBuildingCollisions, isWaterPoint } from '../js/world3d-logic.js?v=127';

test('perf: quantiles, fps from the median, and the steady-30 bar', () => {
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2);
  assert.equal(quantile([], 0.5), 0);
  const st = createFrameStats(1000);
  for (let i = 0; i < 100; i++) pushFrame(st, i < 96 ? 16.7 : 50, 4, 1300, 200000);
  const s = summarize(st);
  assert.equal(s.n, 100);
  assert.ok(Math.abs(s.fps - 1000 / 16.7) < 0.2);
  assert.equal(s.p95, 16.700000762939453); // Float32 storage
  assert.equal(s.callsAvg, 1300);
  assert.equal(perfVerdict(s), 'pass'); // 4 slow frames in 100 is within "95% at 30 fps"
  for (let i = 0; i < 10; i++) pushFrame(st, 50);
  assert.equal(perfVerdict(summarize(st)), 'fail');
  assert.equal(perfVerdict(summarize(createFrameStats(10))), 'short');
  assert.ok(Math.abs(PERF_BAR.p95Ms - 33.333) < 0.01);
});

test('perf: the live buffer keeps the last frames only', () => {
  const st = createFrameStats(10);
  for (let i = 0; i < 25; i++) pushFrame(st, i < 15 ? 100 : 10);
  assert.equal(summarize(st).n, 10);
  assert.equal(summarize(st).p95, 10);
});

test('bench: 60 s, three parts, continuous, ends done; the street part moves at car speed', () => {
  assert.equal(BENCH_SECONDS, 60);
  assert.deepEqual(BENCH_ROUTE.map((s) => s.id), ['spawn', 'street', 'park']);
  let prev = benchPose(0);
  assert.equal(prev.id, 'spawn');
  assert.equal(prev.done, false);
  for (let t = 0.05; t < 60; t += 0.05) {
    const p = benchPose(t);
    // Inside a part the stand-in never jumps more than 1 m a frame (about 13 m/s at most).
    if (p.seg === prev.seg) assert.ok(Math.hypot(p.x - prev.x, p.z - prev.z) < 1, `t=${t.toFixed(2)}`);
    prev = p;
  }
  assert.equal(benchPose(60).done, true);
  assert.equal(benchPose(30).id, 'street');
  // The camera spins a full turn while standing at the spawn.
  const a = benchPose(0).camYaw; const b = benchPose(11.99).camYaw;
  assert.ok(Math.abs(b - a - Math.PI * 2) < 0.05);
});

test('bench: every point of the route is on dry, flat, open ground (no building, no water)', () => {
  for (let t = 0; t <= 60; t += 0.25) {
    const p = benchPose(t);
    assert.ok(!isWaterPoint(p.x, p.z), `water at t=${t}`);
    assert.ok(Math.abs(getGroundHeight(p.x, 1, p.z, PLATFORMS)) < 0.6, `not flat at t=${t} (${p.x},${p.z})`);
    const pushed = resolveBuildingCollisions(p.x, p.z, 0.4);
    assert.ok(Math.hypot(pushed.x - p.x, pushed.z - p.z) < 0.01, `inside a building at t=${t} (${p.x},${p.z})`);
  }
});

test('bench: the text report has the verdict, the bar and every part', () => {
  const st = createFrameStats(200);
  for (let i = 0; i < 120; i++) pushFrame(st, 20, 5, 900, 100000);
  const sum = summarize(st);
  const txt = benchReportText({ sum, segs: BENCH_ROUTE.map((s) => ({ label: s.label, sum })), device: 'iPhone iOS 18.2 Safari', version: 'v36' });
  assert.match(txt, /ĐẠT/);
  assert.match(txt, /33\.3 ms/);
  for (const s of BENCH_ROUTE) assert.ok(txt.includes(s.label));
});

test('the lucky-cat radar makes no sound (owner: no "ting ting" near a cat)', () => {
  const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  const audio = readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
  assert.ok(!/luckyChime/.test(world) && !/luckyChime/.test(audio));
  assert.match(world, /if \(!ev \|\| ev\.type === 'radar'\) return;/);
});

// === V_33: every video prize plays full screen, in 2D and 3D ===
import { rewardOpensCinema } from '../js/game-logic.js?v=127';
import { prizeOpensCinema } from '../js/world3d-city-logic.js?v=127';
import { DEFAULT_REWARDS } from '../js/defaults.js?v=127';

test('a prize with a video opens the full-screen player, a picture prize keeps the card', () => {
  assert.deepEqual(DEFAULT_REWARDS.map(rewardOpensCinema), [false, false, true]); // the 1000-point prize
  assert.equal(DEFAULT_REWARDS[2].score, 1000);
  assert.equal(rewardOpensCinema({ videoKey: 'upload-1' }), true); // a video the player uploaded
  assert.equal(rewardOpensCinema({ imageSrc: 'a.png' }), false);
  assert.equal(rewardOpensCinema(null), false);
  // 3D follows the same rule for any prize, not only the third.
  assert.equal(prizeOpensCinema({ index: 0, reward: { videoSrc: 'x.mp4' } }), true);
  assert.equal(prizeOpensCinema({ index: 2, reward: { title: 'no video' } }), false);
});

test('the 2D arena routes video milestones to the cinema', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(main, /onMilestone: \(m\) => \(rewardOpensCinema\(m\.reward\) \? playPrizeCinema/);
});

test('V_38: the bench card says portrait or landscape from the canvas size', async () => {
  const { orientationLabel } = await import('../js/world3d-perf.js?v=127');
  assert.equal(orientationLabel('645×1102'), 'dọc');
  assert.equal(orientationLabel('1652×759'), 'ngang');
  assert.equal(orientationLabel(''), '');
  const src = readFileSync(new URL('../js/world3d-perf.js', import.meta.url), 'utf8');
  assert.match(src, /\$\{b\.canvas\} · \$\{orientationLabel\(b\.canvas\)\}/, 'the card device line carries the label');
});

test('V_126: a computer is measured against 60 fps, a phone against 30: 40 fps passes on a phone only', () => {
  const at = (ms) => { const st = createFrameStats(200); for (let i = 0; i < 200; i++) pushFrame(st, ms); return summarize(st); };
  assert.equal(perfVerdict(at(25), perfBar(true)), 'pass');
  assert.equal(perfVerdict(at(25), perfBar(false)), 'fail');
  assert.equal(perfVerdict(at(17), perfBar(false)), 'pass');
  assert.match(benchReportText({ sum: at(25), segs: [], device: 'PC', version: 'v1', bar: perfBar(false) }), /CHƯA ĐẠT \(mốc 60 fps: 95% khung ≤ 20\.0 ms\)/);
});
