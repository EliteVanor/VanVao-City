// V_98: party games: the call, the four games, who left, computer players, and what a guest may send.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/world3d-party-logic.js?v=106';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { qrMatrix } from '../js/qr.js?v=106';
import { SYNC_BOX } from '../js/world3d-mp-logic.js?v=106';
import { WORLD, VEHICLE_SPECS, isPointInsideBuilding, isWaterPoint, getGroundHeight, PLATFORMS } from '../js/world3d-logic.js?v=106';
import { createSoccerState, stepSoccerBall } from '../js/world3d-events.js?v=106';
import { TRAFFIC_LOOP_CENTERS, trafficLane } from '../js/world3d-city-logic.js?v=106';

const { PARTY, GAMES } = P;
const DT = 1 / 30;
const two = [{ id: 'h', name: 'Chủ' }, { id: 'g', name: 'Khách' }];
/** Open, answer yes, and run to `play`. */
function begin(game, people = two, seed = 3) {
  const st = P.openParty(game, people, seed);
  for (const p of people.slice(1)) P.answer(st, p.id, true);
  const at = new Map();
  const see = (id) => at.get(id) || null;
  assert.equal(P.stepParty(st, DT, see)[0].k, 'ready');
  st.players.forEach((p, i) => at.set(p.id, { ...P.startSpot(game, st.place, i, st.players.length, p.team), y: 0, car: game === 'race' }));
  let ev = [];
  for (let i = 0; i < 400 && st.phase === 'ready'; i++) ev = P.stepParty(st, DT, see);
  assert.equal(ev[0].k, 'go');
  assert.equal(st.phase, 'play');
  return { st, at, see };
}

test('a call ends when everyone answered, or after ten seconds; who says no or nothing stays out', () => {
  const st = P.openParty('tag', [...two, { id: 'x', name: 'Bận' }], 5);
  P.answer(st, 'g', true);
  let t = 0;
  let ev = [];
  while (!ev.length) { ev = P.stepParty(st, DT, () => null); t += DT; }
  assert.ok(Math.abs(t - PARTY.callS) < 0.1, `${t}`);
  assert.deepEqual(st.players.map((p) => p.id), ['h', 'g']);
  const no = P.openParty('hide', two, 5);
  P.answer(no, 'g', false);
  assert.equal(P.stepParty(no, DT, () => null)[0].k, 'off', 'nobody to play with');
  const alone = P.openParty('race', two.slice(0, 1), 5);
  assert.equal(P.stepParty(alone, DT, () => null)[0].k, 'ready', 'alone: no call at all');
  assert.equal(alone.players.length, GAMES.get('race').fill);
  assert.equal(P.answer(alone, 'h', false), false, 'too late to answer');
});

test('every start spot and circle is open ground, away from the traffic', () => {
  for (const [game, g] of GAMES) P.placesOf(game).forEach((place, i) => {
    for (let k = 0; k < 6; k++) {
      const s = P.startSpot(game, i, k, 6, k % 2);
      assert.ok(!isPointInsideBuilding(s.x, 1, s.z) && !isWaterPoint(s.x, s.z), `${game} ${place.name} ${k}`);
      if (game !== 'ball') assert.ok((getGroundHeight(s.x, 0.5, s.z, PLATFORMS) || 0) < 0.5);
    }
    if (g.foot && game !== 'ball') for (const l of Object.keys(TRAFFIC_LOOP_CENTERS)) for (const [x, z] of trafficLane(l)) assert.ok(Math.hypot(x - place.x, z - place.z) > place.r, `${place.name} ${l}`);
  });
  for (const id of P.RACE_CARS) assert.equal(VEHICLE_SPECS.find((c) => c.id === id).maxSpeed, 25, id);
});

test('a lap line closes, passes every gate and stays off the buildings', () => {
  P.RACES.forEach((race, i) => {
    const l = P.raceLine(i);
    assert.ok(Math.hypot(l.x[0] - race.corners[0][0], l.z[0] - race.corners[0][1]) < 2.1, race.name);
    for (let k = 0; k < l.n; k++) {
      const j = (k + 1) % l.n;
      assert.ok(Math.hypot(l.x[j] - l.x[k], l.z[j] - l.z[k]) < 3.4, `${race.name} gap at ${k}`);
      for (const side of [-3.5, 3.5]) { const q = P.onLine(l, k * 2, side); assert.ok(!isPointInsideBuilding(q.x, 1, q.z), `${race.name} ${k}`); }
    }
    for (const g of race.gates) assert.ok(P.nearLine(l, g.x, g.z).off < 6, race.name);
  });
});

/** A race of one person, driven at `mps`, against three computer drivers. Returns the person's rank. */
function race(mps, seed) {
  const { st, at, see } = begin('race', two.slice(0, 1), seed);
  const line = P.raceLine(st.place);
  const cars = st.players.map((p, i) => { const d = P.newDriver(i, seed); d.s = -7 - Math.floor(i / 2) * 6.5; d.side = d.lane; if (!i) { d.mps = mps; d.slip = 0.6; } return d; });
  const end = () => st.phase === 'podium';
  for (let i = 0; i < 30 * 200 && !end(); i++) {
    cars.forEach((d, k) => { if (!st.players[k].done) P.stepDriver(d, line, DT, { lead: k ? d.total - cars[0].total : 0 }); Object.assign(at.get(st.players[k].id), { x: d.x, z: d.z }); });
    P.stepParty(st, DT, see);
  }
  assert.ok(end(), 'the race ends');
  assert.ok(st.players[0].done, 'and the person came home');
  return P.standing(st).find((r) => r.p.id === 'h').rank;
}
test('a race against the computer can be won and lost, and takes 40 to 100 seconds', () => {
  const ranks = (mps) => Array.from({ length: 20 }, (_, i) => race(mps, i * 37 + 1));
  const slow = ranks(17); const fair = ranks(20.5); const fast = ranks(24);
  assert.ok(slow.filter((r) => r === 1).length <= 4, `slow: ${slow}`);
  const wins = fair.filter((r) => r === 1).length;
  assert.ok(wins >= 3 && wins <= 17, `fair: ${fair}`);
  assert.ok(fast.filter((r) => r === 1).length >= 16, `fast: ${fast}`);
});

test('a gate counts when you drive through it, not when you jump over it or walk', () => {
  const { st, at, see } = begin('race');
  const g = P.RACES[st.place].gates[0];
  Object.assign(at.get('h'), { x: g.x - 200, z: g.z });
  P.stepParty(st, DT, see);
  Object.assign(at.get('h'), { x: g.x + 200, z: g.z });
  assert.equal(P.stepParty(st, DT, see).length, 0, 'a teleport over the gate');
  Object.assign(at.get('h'), { x: g.x, z: g.z, car: false });
  assert.equal(P.stepParty(st, DT, see).length, 0, 'on foot');
  at.get('h').car = true;
  assert.deepEqual(P.stepParty(st, DT, see), [{ k: 'gate', id: 'h' }]);
});

test('traffic clears the middle for a race, from both sides, and a side street does not care', () => {
  const me = { x: 0, z: 0, yaw: 0 };
  assert.ok(P.makesRoom(me, { x: 2, z: 30, yaw: 0 }) && P.makesRoom(me, { x: 3, z: 40, yaw: Math.PI }));
  assert.ok(!P.makesRoom(me, { x: 2, z: -20, yaw: 0 }) && !P.makesRoom(me, { x: 0, z: 30, yaw: Math.PI / 2 }) && !P.makesRoom(me, { x: 12, z: 30, yaw: 0 }));
});

test('football: computer teams score, a goal counts for the right side, five goals end it', () => {
  let goals = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { st, see } = begin('ball', two.slice(0, 1), seed);
    assert.deepEqual([0, 1].map((t) => st.players.filter((p) => p.team === t).length), [2, 2]);
    let ball = createSoccerState();
    const ks = st.players.map((p, i) => Object.assign(P.newKicker(i, seed), P.startSpot('ball', 0, i, 4, p.team)));
    const vel = ks.map(() => ({ x: 0, z: 0 }));
    while (st.phase === 'play') {
      ks.forEach((k, i) => {
        const team = st.players[i].team;
        const mine = ks.filter((_, j) => st.players[j].team === team);
        const chase = mine.every((q) => q === k || Math.hypot(q.x - ball.x, q.z - ball.z) >= Math.hypot(k.x - ball.x, k.z - ball.z));
        const from = { x: k.x, z: k.z };
        P.stepKicker(k, ball, team, chase, DT);
        vel[i] = { x: (k.x - from.x) / DT, z: (k.z - from.z) / DT };
      });
      const r = stepSoccerBall(ball, ks.map((k, i) => ({ x: k.x, z: k.z, vx: vel[i].x, vz: vel[i].z, radius: 0.75 })), DT);
      ball = r.state;
      if (r.scored) { const team = P.goalFor(st, r.side); assert.equal(team, r.side === 'east' ? 0 : 1); goals += 1; }
      P.stepParty(st, DT, see);
    }
    assert.ok(Math.max(...st.goals) <= PARTY.goals);
    const rows = P.standing(st);
    if (st.goals[0] !== st.goals[1]) assert.equal(st.goals[rows[0].p.team], Math.max(...st.goals));
    else assert.ok(rows.every((r) => r.rank === 1), 'a draw: everyone is first');
  }
  assert.ok(goals >= 12, `${goals} goals in six games`);
});

test('tag: a touch passes it on, not back at once, and who burnt least wins', () => {
  const { st, at, see } = begin('tag');
  const it = st.players.find((p) => p.it); const other = st.players.find((p) => !p.it);
  Object.assign(at.get(it.id), { x: 0, z: 0 }); Object.assign(at.get(other.id), { x: 1, z: 0 });
  assert.deepEqual(P.stepParty(st, DT, see), [{ k: 'tag', id: other.id, by: it.id }]);
  assert.equal(P.stepParty(st, DT, see).length, 0, 'no tag back at once');
  Object.assign(at.get(it.id), { x: 40 });
  for (let i = 0; i < 30 * 20; i++) P.stepParty(st, DT, see);
  assert.ok(other.score > 19 && it.score < 1);
  assert.equal(P.standing(st)[0].p, it);
  P.quit(st, other.id);
  assert.equal(P.stepParty(st, DT, see)[0].k, 'end', 'one left: the game ends');
});

test('hide: nothing is found while hiding, a found one helps, all found ends it', () => {
  const people = ['h', 'a', 'b', 'c'].map((id) => ({ id, name: id }));
  const { st, at, see } = begin('hide', people);
  const seeker = st.players.find((p) => p.it);
  assert.equal(st.players.filter((p) => p.hid).length, 3);
  const hid = st.players.filter((p) => p.hid);
  Object.assign(at.get(seeker.id), { x: 0, z: 0 });
  hid.forEach((p, i) => Object.assign(at.get(p.id), { x: 1 + i * 30, z: 0 }));
  const seen = [];
  while (st.t < PARTY.hideS + 1) seen.push(...P.stepParty(st, DT, see).map((e) => `${e.k}${e.id || ''}`));
  assert.deepEqual(seen, ['seek', `found${hid[0].id}`]);
  assert.ok(hid[0].it, 'the found one looks too');
  Object.assign(at.get(hid[0].id), { x: 31 });
  for (let i = 0; i < 30; i++) P.stepParty(st, DT, see);
  Object.assign(at.get(hid[0].id), { x: 61 });
  assert.equal(P.stepParty(st, DT, see).at(-1).k, 'end');
  const rows = P.standing(st);
  assert.deepEqual(rows.map((r) => r.p.id), [seeker.id, hid[2].id, hid[1].id, hid[0].id]);
});

test('leaving never blocks a game: whoever goes, in every game and phase, it ends', () => {
  for (const game of GAMES.keys()) for (const who of ['h', 'g', 'both']) for (const phase of ['call', 'ready', 'play']) {
    const st = P.openParty(game, [...two, { id: 'x', name: 'Ba' }], 11);
    const run = (until) => { for (let i = 0; i < 30 * 400; i++) { if (until()) return true; const ev = P.stepParty(st, DT, () => ({ x: 0, z: 0, y: 0, car: false })); if (ev.some((e) => e.k === 'over' || e.k === 'off')) return true; } return false; };
    if (phase !== 'call') { P.answer(st, 'g', true); P.answer(st, 'x', true); assert.ok(run(() => st.phase === phase)); }
    for (const id of who === 'both' ? ['g', 'x'] : [who]) P.quit(st, id);
    if (game === 'tag' && phase === 'play' && who !== 'both') assert.equal(st.players.filter((p) => p.it && !p.gone).length, 1, 'someone is still it');
    assert.ok(run(() => false), `${game} ${who} left in ${phase}`);
  }
});

test('the wire: a snapshot survives the trip, and nothing odd gets in', () => {
  for (const game of GAMES.keys()) {
    const { st } = begin(game);
    st.players[0].car = P.RACE_CARS[0];
    const back = P.cleanParty(JSON.parse(JSON.stringify(P.packParty(st, [{ x: 1.23, z: 2, yaw: 3 }]))));
    assert.equal(back.k, 's');
    assert.deepEqual(back.st.players.map((p) => [p.id, p.human, p.it, p.hid, p.team, p.kind, p.yes]), st.players.map((p) => [p.id, p.human, p.it, p.hid, p.team, p.kind, p.yes]));
    assert.deepEqual(back.st.bots, [{ x: 1.2, z: 2, yaw: 3 }]);
    assert.ok(JSON.stringify(P.packParty(st)).length < 900);
  }
  const good = P.packParty(begin('race').st);
  for (const bad of [null, 5, {}, { ...good, g: '__proto__' }, { ...good, ph: 9 }, { ...good, p: [] }, { ...good, p: Array(7).fill(good.p[0]) }, { ...good, t: NaN }, { ...good, pl: 99 }, { ...good, i: 0 }, { ...good, p: [['', 'x', 1]] }]) assert.equal(P.cleanParty(bad), null);
  assert.equal(P.cleanParty({ ...good, p: good.p.map((p) => { const q = [...p]; q[8] = 'police'; return q; }) }).st.players[0].car, null, 'only race cars are lent');
  assert.deepEqual(P.cleanParty({ k: 'a', i: 4, y: 1, extra: 'x' }), { k: 'a', i: 4, y: true });
});

test('the table reads the same on the host and on a guest, whatever the seconds are', () => {
  for (const game of ['race', 'tag', 'hide']) for (let i = 0; i < 40; i++) {
    const { st } = begin(game);
    st.players.forEach((p, k) => { p.score = game === 'hide' ? k : i * 0.137 + k * 0.021; p.done = i % 3 ? 14 + i * 0.193 + k * 0.03 : 0; p.lineM = i * 3.3 + k * 0.4; });
    const rows = (q) => P.standing(q).map((r) => [r.rank, r.p.id, r.text]);
    assert.deepEqual(rows(P.cleanParty(JSON.parse(JSON.stringify(P.packParty(st)))).st), rows(st), `${game} ${i}`);
  }
});

test('props lie apart inside the circle, the same on every screen', () => {
  P.ARENAS.forEach((a) => {
    const list = P.decoys(9, a);
    assert.deepEqual(list, P.decoys(9, a));
    assert.ok(list.length >= 32, `${a.name}: ${list.length}`);
    assert.ok(list.every((p) => Math.hypot(p.x - a.x, p.z - a.z) < a.r));
    assert.equal(new Set(list.map((p) => p.kind)).size, PARTY.kinds);
  });
  const a = P.ARENAS[0];
  assert.equal(P.strayed(a, a.x + a.r, a.z), null);
  const back = P.strayed(a, a.x + 80, a.z);
  assert.ok(Math.hypot(back.x - a.x, back.z - a.z) < a.r);
});

test('a friend anywhere in the city is drawn where they stand: one box for every co-op message', () => {
  assert.ok(SYNC_BOX.minX < WORLD.minX && SYNC_BOX.maxX > WORLD.oceanMaxX && SYNC_BOX.minZ < WORLD.minZ && SYNC_BOX.maxZ > WORLD.maxZ);
  for (const f of ['mp', 'wreck-logic', 'carsync-logic', 'npcsync-logic', 'worldsync-logic']) {
    const src = readFileSync(new URL(`../js/world3d-${f}.js`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /-(420|500), (420|440|500|640)\b/, `${f} keeps no city box of its own`);
  }
});

test('the QR code of a room link: the pattern a scanner read back (jsQR, 424 links of 1 to 106 letters)', () => {
  const m = qrMatrix('https://vanvaocity.elitevanor.workers.dev/?room=MEO4K2');
  assert.equal(m.length, 29 + 4, 'version 4');
  assert.equal(createHash('sha256').update(m.map((r) => r.join('')).join('\n')).digest('hex').slice(0, 16), '5002ae49b442c659');
  assert.equal(qrMatrix('x'.repeat(106)).length, 37);
  assert.equal(qrMatrix('x'.repeat(107)), null, 'too long: no code, no wrong code');
});
