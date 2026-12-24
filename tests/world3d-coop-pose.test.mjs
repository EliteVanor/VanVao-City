// V_14 co-op: friends see each other's parachute and swimming pose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { remotePose, swimPose, chutePose, PLAYER_RULES } from '../js/world3d-logic.js?v=110';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=110';

// ---------- which pose a friend shows ----------

test('remotePose: a seat wins over the chute, the chute over swimming, walking is the default', () => {
  assert.equal(remotePose({ inCarId: 'taxi', parachute: true, swimming: true }), 'seat');
  assert.equal(remotePose({ parachute: true, swimming: true }), 'chute');
  assert.equal(remotePose({ swimming: true }), 'swim');
  assert.equal(remotePose({}), 'walk');
  assert.equal(remotePose(null), 'walk');
});

// ---------- one pose table for the local player and for friends ----------

test('swimPose: the body sinks to the swim depth and bobs, arms windmill out of phase', () => {
  for (const t of [0, 0.3, 1.7, 5]) {
    const p = swimPose(t, true);
    assert.ok(Math.abs(p.sinkY + PLAYER_RULES.swimSinkY) <= 0.071, `sink at t=${t}`);
    // Out of phase: the two arm offsets from the centre angle are mirror images.
    assert.ok(Math.abs((p.armL + 0.6) + (p.armR + 0.6)) < 1e-9);
    assert.ok(Math.abs(p.legL + p.legR) < 1e-9);
  }
  const idle = swimPose(0, false);
  assert.ok(idle.armL < -0.9 && idle.armR < -0.9, 'treading water keeps the arms forward');
});

test('chutePose: both hands up on the risers, legs dangle in opposite directions', () => {
  const p = chutePose(0.7);
  assert.equal(p.armL, Math.PI);
  assert.equal(p.armR, Math.PI);
  assert.ok(Math.abs(p.legL + p.legR) < 1e-9);
  assert.ok(Math.abs(p.legL) <= 0.25);
});

// ---------- the network packet ----------

function lastState(msg) {
  const states = [];
  const mp = new WorldMultiplayer({ onRemoteState: (id, s) => states.push(s) });
  mp.myId = 'me';
  mp._handleMessage('host', { t: 'state', id: 'friend', ...msg });
  return states.at(-1);
}

test('state packet carries parachute and swimming as plain booleans', () => {
  assert.equal(lastState({ parachute: true }).parachute, true);
  assert.equal(lastState({ swimming: 1 }).swimming, true);
  const plain = lastState({});
  assert.equal(plain.parachute, false);
  assert.equal(plain.swimming, false);
});

test('state packet never claims two body poses at once', () => {
  const both = lastState({ parachute: true, swimming: true });
  assert.equal(both.parachute, true);
  assert.equal(both.swimming, false);
  const seated = lastState({ inCarId: 'boat-1', parachute: true, swimming: true });
  assert.equal(seated.parachute, false);
  assert.equal(seated.swimming, false);
});

test('host relays the pose flags to the other friends', () => {
  const sent = [];
  const mp = new WorldMultiplayer({});
  mp.isHost = true;
  mp.myId = 'host';
  mp.conns.set('a', { open: true, send: () => {} });
  mp.conns.set('b', { open: true, send: (p) => sent.push(p) });
  mp._handleMessage('a', { t: 'state', parachute: true });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].parachute, true);
  assert.equal(sent[0].swimming, false);
});

test('tick sends parachute and swimming, false by default', () => {
  const sent = [];
  const mp = new WorldMultiplayer({});
  mp.connected = true;
  mp.myId = 'me';
  mp.conns.set('host', { open: true, send: (p) => sent.push(p) });
  mp.tick(0.1, { x: 1 });
  assert.equal(sent[0].parachute, false);
  assert.equal(sent[0].swimming, false);
  mp.tick(0.1, { x: 1, swimming: true });
  assert.equal(sent[1].swimming, true);
});

// ---------- wiring guards ----------

test('world3d sends the pose flags and poses friends from the shared pose table', () => {
  const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  assert.match(src, /parachute:\s*Boolean\(this\.player\.parachute\)/);
  assert.match(src, /swimming:\s*Boolean\(this\.player\.swimming\)/);
  assert.match(src, /remotePose\(/);
  // The local swimmer and the friend use the same function: no second copy of the stroke.
  assert.ok((src.match(/swimPose\(/g) || []).length >= 2);
  assert.ok((src.match(/chutePose\(/g) || []).length >= 2);
  // A friend's canopy is freed when they leave.
  assert.match(src, /rp\.chute/);
});
