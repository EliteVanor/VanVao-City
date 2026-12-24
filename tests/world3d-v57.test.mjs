import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CROWD, roadJunctions, buildSidewalkGraph, redLeft, mayCross, crossTime, onRoad, nearestNode,
  newWalk, stepWalk, walkPoint, sidewalkSpots, pickCrowdSpot, crowdShortfall,
} from '../js/world3d-crowd-logic.js?v=117';
import { roadSegments } from '../js/world3d-city-logic.js?v=117';
import { WORLD } from '../js/world3d-logic.js?v=117';
import { lightsAt, LIGHT_CYCLE_S } from '../js/world3d-carsync-logic.js?v=117';
import { readFileSync } from 'node:fs';

const SEGS = roadSegments(WORLD);
const src = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
// The lit junctions, read from world3d.js so the test follows the real list.
const LIT = JSON.parse(src.match(/const INTERSECTIONS = (\[[\s\S]*?\]);/)[1].replace(/\s+/g, '').replace(/,\]$/, ']'));
const G = buildSidewalkGraph(SEGS, LIT);
const S = CROWD.sidewalkM;

const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test('V_57: 160 people on the street, set by one constant', () => {
  assert.equal(CROWD.target, 160);
  assert.match(src, /CROWD\.target/);
  assert.doesNotMatch(src, /TARGET_NPCS = \d/);
});

test('V_57: every sidewalk stretch runs beside a road, never on it', () => {
  let walks = 0;
  G.nodes.forEach((n, i) => {
    assert.ok(!onRoad(n.x, n.z, SEGS, 8.4), `corner ${i} (${n.x}, ${n.z}) is off the carriageway`);
    for (const e of n.edges) {
      if (e.light) continue;
      walks++;
      const b = G.nodes[e.to];
      for (let t = 0; t <= 1; t += 0.05) {
        const x = n.x + (b.x - n.x) * t;
        const z = n.z + (b.z - n.z) * t;
        assert.ok(!onRoad(x, z, SEGS, 8.4), `sidewalk ${i}->${e.to} stays off the road at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
    }
  });
  assert.ok(walks > 100, `the sidewalks cover the city (${walks / 2} stretches)`);
});

test('V_57: roads are crossed only on zebra crossings at lit junctions', () => {
  const lit = new Set(LIT.map(([x, z]) => `${x},${z}`));
  let crossings = 0;
  G.nodes.forEach((n) => {
    for (const e of n.edges) {
      if (!e.light) continue;
      crossings++;
      const b = G.nodes[e.to];
      // The crossing sits S metres from a lit junction centre, straight across one road.
      const jx = e.light === 'ns' ? (n.x + b.x) / 2 : n.x;
      const jz = e.light === 'ns' ? n.z : (n.z + b.z) / 2;
      const near = LIT.find(([x, z]) => Math.abs(Math.abs(jx - x) - (e.light === 'ns' ? 0 : S)) < 0.01 && Math.abs(Math.abs(jz - z) - (e.light === 'ns' ? S : 0)) < 0.01);
      assert.ok(near && lit.has(`${near[0]},${near[1]}`), `crossing at (${jx}, ${jz}) belongs to a lit junction`);
      assert.ok(Math.abs(e.len - 2 * S) < 0.01, 'straight across');
    }
  });
  assert.equal(crossings / 2, LIT.length * 4, 'four zebra crossings at every lit junction');
  // An unlit junction has no crossing: (168, 224) is not lit.
  assert.ok(roadJunctions(SEGS).length > LIT.length);
});

test('V_57: a walker crosses only on the cars’ red, with time to get across', () => {
  // Across a north-south road: the N-S cars must be red (8 s..16 s of the cycle).
  for (let t = 0; t < LIGHT_CYCLE_S; t += 0.25) {
    const ns = lightsAt(t).nsLight;
    const ew = lightsAt(t).ewLight;
    if (mayCross('ns', t, crossTime(2 * S, 2.2))) assert.equal(ns, 'red', `ns crossing at t=${t}`);
    if (mayCross('ew', t, crossTime(2 * S, 2.2))) assert.equal(ew, 'red', `ew crossing at t=${t}`);
  }
  assert.ok(mayCross('ns', 8.2, crossTime(2 * S, 2.2)), 'early in the red there is time');
  assert.ok(!mayCross('ns', 14, crossTime(2 * S, 2.2)), 'late in the red there is not');
  assert.equal(redLeft('ns', 3), 0);
  assert.equal(redLeft('ew', 3), 5);
  assert.ok(mayCross(null, 3), 'a sidewalk stretch needs no light');
  // The walk across ends before the red does.
  for (let t = 0; t < LIGHT_CYCLE_S; t += 0.1) {
    for (const light of ['ns', 'ew']) {
      if (!mayCross(light, t, crossTime(2 * S, 2.2))) continue;
      assert.ok(redLeft(light, t) - crossTime(2 * S, 2.2) >= CROWD.crossSlackS - 1e-9);
    }
  }
});

test('V_57: stepWalk waits at the curb, then walks across without stopping', () => {
  // Find a crossing edge.
  const from = G.nodes.findIndex((n) => n.edges.some((e) => e.light === 'ns'));
  const edge = G.nodes[from].edges.find((e) => e.light === 'ns');
  let walk = { from, to: edge.to, light: 'ns', t: 0, waiting: true };
  // N-S green: the walker waits.
  let out = stepWalk(G, walk, 2.2, 1, 2);
  assert.equal(out.moving, false);
  assert.equal(out.walk.waiting, true);
  assert.equal(out.x, G.nodes[from].x);
  // N-S red, early: go, and keep going even when the light changes.
  out = stepWalk(G, out.walk, 2.2, 0.1, 8.1);
  assert.equal(out.moving, true);
  assert.equal(out.crossing, true);
  let w = out.walk;
  let t = 8.2;
  let steps = 0;
  while (w.from === from && steps < 400) {
    const o = stepWalk(G, w, 2.2, 0.1, t, seq([0.3]));
    w = o.walk;
    t += 0.1;
    steps++;
  }
  assert.equal(w.from, edge.to, 'reached the far curb');
  assert.ok(t - 8.1 <= crossTime(2 * S, 2.2) + 0.2, 'hurried across');
  assert.ok(redLeft('ns', t - 0.1) > 0, 'still red when the walker got there');
});

test('V_57: a walker never turns straight back unless it must', () => {
  const at = G.nodes.findIndex((n) => n.edges.length >= 2);
  const back = G.nodes[at].edges[0].to;
  for (const r of [0, 0.3, 0.6, 0.99]) {
    const e = stepWalk(G, { from: back, to: at, light: null, t: 1e9, waiting: false }, 2, 0.1, 0, () => r);
    assert.notEqual(e.walk.to, back);
  }
  const w = newWalk(G, at, () => 0);
  assert.equal(w.from, at);
  const p = walkPoint(G, { ...w, t: 0 });
  assert.equal(p.x, G.nodes[at].x);
});

test('V_57: sidewalk spots fill the city with more than the target, none on a crossing', () => {
  const spots = sidewalkSpots(G);
  assert.ok(spots.length >= CROWD.target, `${spots.length} spots`);
  for (const s of spots) {
    const e = G.nodes[s.from].edges.find((x) => x.to === s.to);
    assert.equal(e.light, null);
    assert.ok(s.t > 0 && s.t < e.len);
  }
});

test('V_57: the crowd keeper spawns far from every player and out of view', () => {
  const players = [{ x: 0, z: 0 }, { x: 112, z: 112 }];
  const cam = { x: 0, z: -5, fx: 0, fz: 1 }; // looking north (+z)
  for (let r = 0; r < 1; r += 0.05) {
    const i = pickCrowdSpot(G, players, cam, () => r);
    assert.ok(i >= 0);
    const n = G.nodes[i];
    for (const p of players) assert.ok(Math.hypot(n.x - p.x, n.z - p.z) >= CROWD.respawnMinM);
    const dx = n.x - cam.x;
    const dz = n.z - cam.z;
    const d = Math.hypot(dx, dz);
    assert.ok(d >= CROWD.hiddenM || (dz / d) <= CROWD.viewCos, `node (${n.x}, ${n.z}) is out of view`);
  }
  // Nowhere far enough: no spot.
  const everywhere = G.nodes.map((n) => ({ x: n.x, z: n.z }));
  assert.equal(pickCrowdSpot(G, everywhere, null), -1);
  assert.equal(crowdShortfall(150), 10);
  assert.equal(crowdShortfall(170), 0);
  assert.equal(crowdShortfall(-3), 160);
});

test('V_57: a wanderer knows the road; nearestNode finds a corner', () => {
  assert.ok(onRoad(0, 50, SEGS));
  assert.ok(onRoad(50, 112, SEGS));
  assert.ok(!onRoad(30, 30, SEGS));
  const i = nearestNode(G, 12, 12);
  assert.deepEqual([G.nodes[i].x, G.nodes[i].z], [S, S]);
  assert.equal(nearestNode(G, 1000, 1000, 30), -1);
});

// ---- co-op NPC sync ----
import * as N from '../js/world3d-npcsync-logic.js?v=117';

const npc = (i, x, z, extra = {}) => ({ index: i, x, z, yaw: 0.5, dead: false, cs: { f: { hp: 60, maxHp: 60 } }, ...extra });

test('V_57: NPC rows round-trip and refuse junk', () => {
  const n = npc(3, 10.04, -5.06, { netMoving: true, crossing: true, cs: { f: { hp: 42 }, intent: 'shoot', punchT: 0 } });
  const row = N.packNpc(n);
  assert.deepEqual(row, [3, 10, -5.1, 0.5, N.NPC_FLAG.moving | N.NPC_FLAG.armed | N.NPC_FLAG.crossing, 42]);
  assert.deepEqual(N.cleanNpcRow(row), { i: 3, x: 10, z: -5.1, yaw: 0.5, flags: 2 | 8 | 32, hp: 42 });
  assert.equal(N.cleanNpcRow([3.5, 0, 0, 0, 0, 0]), null, 'index must be an integer');
  assert.equal(N.cleanNpcRow([-1, 0, 0, 0, 0, 0]), null);
  assert.equal(N.cleanNpcRow([9, 0, 0, 0, 0, 0], 5), null, 'index past the crowd');
  assert.equal(N.cleanNpcRow([1, 'x', 0, 0, 0, 0]), null);
  assert.equal(N.cleanNpcRow([1, 1e9, 0, 0, 999, 1e9]).x, 500, 'clamped into the map');
  assert.equal(N.cleanNpcRow([1, 0, 0, 0, 999, 0]).flags, 63);
  assert.equal(N.packNpc({ ...n, dead: true })[4] & N.NPC_FLAG.dead, N.NPC_FLAG.dead);
  assert.equal(N.packNpc({ ...n, cs: { f: { hp: 1 }, intent: 'flee' } })[4] & N.NPC_FLAG.flee, N.NPC_FLAG.flee);
});

test('V_57: a guest gets the NPCs near them, nearest first; full packets list every knocked-out one', () => {
  const npcs = [npc(0, 0, 0), npc(1, 100, 0), npc(2, 400, 0, { dead: true }), npc(3, 5, 0, { seatedCarId: 'taxi' }), npc(4, 20, 0)];
  const { r, dead } = N.npcRowsForPeer(npcs, { x: 0, z: 0 });
  assert.deepEqual(r.map((x) => x[0]), [0, 4, 1], 'riders in a car are the car’s business');
  assert.equal(dead, null);
  assert.deepEqual(N.npcRowsForPeer(npcs, { x: 0, z: 0 }, { full: true }).dead, [2]);
  const crowd = Array.from({ length: 200 }, (_, i) => npc(i, i * 0.5, 0));
  assert.equal(N.npcRowsForPeer(crowd, { x: 0, z: 0 }).r.length, N.NPC_SYNC.maxRows);
  assert.deepEqual(N.npcRowsForPeer(crowd, null).r, []);
  assert.deepEqual(N.cleanDeadList([1, 2, 'x', -1, 2.5, 7]), [1, 2, 7]);
  assert.equal(N.cleanDeadList('nope'), null);
});

test('V_57: hits and attacks are checked and capped', () => {
  assert.deepEqual(N.cleanNpcDmg({ i: 4, n: 33.33, w: 'cat-rifle', head: true }), { i: 4, n: 33.3, w: 'cat-rifle', head: true });
  assert.equal(N.cleanNpcDmg({ i: 4, n: 9999, w: null }).n, N.NPCDMG_MAX);
  assert.equal(N.cleanNpcDmg({ i: 4, n: 0 }), null);
  assert.equal(N.cleanNpcDmg({ i: 4, n: 5, w: '<script>' }).w, null);
  assert.equal(N.cleanNpcDmg({ i: 'a', n: 5 }), null);
  assert.deepEqual(N.cleanNpcAtk({ i: 2, n: 999, kind: 'shot', hit: true }), { i: 2, n: N.NPCATK_MAX, kind: 'shot', hit: true });
  assert.equal(N.cleanNpcAtk({ i: 2, n: 5, kind: 'laser' }), null);
});

test('V_57: an NPC fights the friend who hit it only while that friend is a fair target', () => {
  const foes = new Map([['g1', { x: 10, z: 0, dead: false, inCar: false, indoors: false }], ['g2', { x: 0, z: 0, dead: true }], ['g3', { x: 0, z: 0, inCar: true }], ['g4', { x: 0, z: 0, indoors: true }]]);
  assert.equal(N.npcFoe('g1', foes, { from: { x: 0, z: 0 } }), 'g1');
  assert.equal(N.npcFoe('g1', foes, { from: { x: 500, z: 0 } }), null, 'too far: back to the host');
  for (const id of ['g2', 'g3', 'g4', 'gone', null]) assert.equal(N.npcFoe(id, foes), null);
  assert.ok(N.rowFresh({ at: 10 }, 11));
  assert.ok(!N.rowFresh({ at: 10 }, 12));
  assert.ok(!N.rowFresh(null, 1));
});

test('V_57: the host sends NPC rows and takes guests’ hits; guests never run the crowd keeper', () => {
  const mp = readFileSync(new URL('../js/world3d-mp.js', import.meta.url), 'utf8');
  for (const t of ['npcs', 'npcdmg', 'npcatk']) assert.match(mp, new RegExp(`msg\\.t === '${t}'`));
  assert.match(mp, /bucketAllow\(this\._npcDmgBuckets\.get\(pid\)/, 'guest hits are rate-limited');
  const combat = readFileSync(new URL('../js/world3d-combat.js', import.meta.url), 'utf8');
  assert.match(combat, /if \(this\.w\._isGuest\?\.\(\)\) return; \/\/ V_57: the host's keeper/);
  assert.match(combat, /sendNpcDmg/);
});
