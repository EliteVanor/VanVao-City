// V_113: the people of a festival: they stroll clear of everything, keep out of your way, take seats at a show and run from a shot.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/world3d-strollers-logic.js?v=121';
import { TET_CROWD, TET_SOLIDS, LION } from '../js/world3d-tet-logic.js?v=121';
import { CHOIR, NOEL_CROWD, choirView } from '../js/world3d-choir-logic.js?v=121';
import { NOEL_SOLIDS } from '../js/world3d-festival-logic.js?v=121';
import { STROLLER_LOOKS } from '../js/world3d-strollers-build.js?v=121';

const seeded = (n) => () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
const PLACES = [['tet', TET_CROWD, TET_SOLIDS, LION], ['noel', NOEL_CROWD, NOEL_SOLIDS, CHOIR]];

test('V_113: every spot and every seat is free ground inside the square', () => {
  for (const [id, crowd, own] of PLACES) {
    const solids = [...own, ...crowd.solids];
    const [x0, x1, z0, z1] = crowd.box;
    for (const [x, z] of [...crowd.spots, ...crowd.seats.map((s) => [s.x, s.z])]) {
      assert.ok(x >= x0 && x <= x1 && z >= z0 && z <= z1, `${id} ${x},${z} is outside`);
      for (const s of solids) assert.ok(Math.hypot(s.x - x, s.z - z) >= s.r + S.STROLL.bodyM, `${id} ${x},${z} is in ${s.x},${s.z}`);
    }
    // from any spot you can walk to any other
    const links = S.linkSpots(crowd.spots, solids);
    const seen = new Set([crowd.spots[0]]);
    for (const p of seen) for (const q of links.get(p)) seen.add(q);
    assert.deepEqual(crowd.spots.filter((p) => !seen.has(p)), [], `${id}: cut off`);
  }
});

test('V_113: ten minutes of strolling: nobody in a wall, nobody in you, everybody gets around', () => {
  for (const [id, crowd, own] of PLACES) {
    const rand = seeded(5);
    const solids = [...own, ...crowd.solids];
    const links = S.linkSpots(crowd.spots, solids);
    const list = S.startStrollers(crowd.n.laptop, links, rand);
    const you = { x: crowd.spots[0][0], z: crowd.spots[0][1], r: S.STROLL.footM };
    const goals = list.map(() => new Set());
    for (let i = 0; i < 600 * 30; i++) {
      list.forEach((s, k) => {
        S.stepStroller(s, 1 / 30, { links, solids, box: crowd.box, you, show: null }, rand);
        assert.ok(Number.isFinite(s.x + s.z + s.yaw));
        if (i % 30) return;
        goals[k].add(s.goal);
        for (const c of solids) assert.ok(Math.hypot(s.x - c.x, s.z - c.z) > c.r + 0.1, `${id}: in ${c.x},${c.z}`);
        assert.ok(Math.hypot(s.x - you.x, s.z - you.z) > you.r - 0.3, `${id}: in you`);
      });
    }
    assert.ok(goals.every((g) => g.size >= 5), `${id}: ${goals.map((g) => g.size)}`);
  }
});

test('V_113: at a show every seat is taken within 20 seconds, they look at it, and leave when it is over', () => {
  for (const [id, crowd, own, show] of PLACES) {
    const rand = seeded(9);
    const solids = [...own, ...crowd.solids];
    const links = S.linkSpots(crowd.spots, solids);
    const list = S.startStrollers(crowd.n.phone, links, rand);
    S.takeSeats(list, crowd.seats, { links, solids });
    const seated = list.filter((s) => s.seat);
    assert.equal(seated.length, Math.min(crowd.seats.length, crowd.n.phone), id);
    for (let i = 0; i < 20 * 30; i++) for (const s of list) S.stepStroller(s, 1 / 30, { links, solids, box: crowd.box, you: null, show }, rand);
    const late = seated.filter((s) => Math.hypot(s.x - s.seat.x, s.z - s.seat.z) > 0.3).length;
    assert.equal(late, 0, `${id}: ${late} never got there`);
    for (const s of seated) { const want = Math.atan2(show.x - s.x, show.z - s.z); assert.ok(Math.cos(s.yaw - want) > 0.95, `${id} looks away`); }
    S.leaveSeats(list);
    assert.ok(list.every((s) => !s.seat));
  }
});

test('V_113: a shot clears the square, a car is given room, less motion keeps them still', () => {
  const rand = seeded(3);
  const links = S.linkSpots([[0, 0], [9, 0]], []);
  const [s] = S.startStrollers(1, links, rand);
  const world = { links, solids: [], box: [-50, 50, -50, 50], you: null, show: null };
  S.scare([s], { x: 0.5, z: 0 }, 18);
  for (let i = 0; i < 60; i++) S.stepStroller(s, 1 / 30, world, rand);
  assert.ok(Math.hypot(s.x - 0.5, s.z) > 8);
  const car = { x: s.x, z: s.z, r: S.STROLL.carM };
  S.stepStroller(s, 1 / 30, { ...world, you: car }, rand);
  assert.ok(Math.hypot(s.x - car.x, s.z - car.z) >= S.STROLL.carM - 1e-6);
  assert.deepEqual(S.strollPose({ moving: true, phase: 1 }, 3, { calm: true }), { up: 0, lean: 0 });
});

test('V_113: four looks each, all of real pieces, small enough to forget', () => {
  for (const [id, looks] of STROLLER_LOOKS) {
    assert.equal(looks.length, 4, id);
    for (const make of looks) {
      const list = make();
      assert.ok(list.length > 8 && list.length < 40, `${id}: ${list.length}`);
      for (const q of list) assert.ok(q.slice(1, 7).every(Number.isFinite) && q.slice(4, 7).every((n) => n > 0), JSON.stringify(q));
    }
  }
});

test('V_113: on a phone held sideways the choir still fits over the panel', () => {
  const low = { aspect: 844 / 390, fov: 60, free: 0.25 };
  const { away } = choirView(low);
  assert.ok(2 * Math.tan(Math.PI / 6) * away * low.free >= 2.9 - 1e-9);
  assert.ok(choirView({ aspect: 1.6, fov: 60, free: 0.5 }).away <= 8.5, 'a laptop keeps its view');
});
