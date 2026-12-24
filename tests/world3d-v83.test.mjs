// V_83: 30 smash boards.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../js/world3d-boards-logic.js?v=115';
import { BUILDINGS, DISTRICTS, PLATFORMS, ROOF_PLATFORMS, WORLD, getGroundHeight, isWaterPoint, resolveBuildingCollisions } from '../js/world3d-logic.js?v=115';

const placed = B.placeBoards(ROOF_PLATFORMS, (x, z) => getGroundHeight(x, 0.5, z, PLATFORMS) || 0);
const blocked = (x, z, r) => isWaterPoint(x, z) || resolveBuildingCollisions(x, z, r, BUILDINGS, 0).hit;

/** Every spot a walker can get to from the start, on a grid of 2 m. */
function walkable() {
  const [x0, z0, nx, nz] = [WORLD.minX, WORLD.minZ, Math.ceil((WORLD.oceanMaxX - WORLD.minX) / 2), Math.ceil((WORLD.maxZ - WORLD.minZ) / 2)];
  const seen = new Set();
  const key = (i, j) => i * nz + j;
  const queue = [[Math.round(-x0 / 2), Math.round((14 - z0) / 2)]];
  seen.add(key(...queue[0]));
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [I, J] = [i + a, j + b];
      if (I < 0 || J < 0 || I >= nx || J >= nz || seen.has(key(I, J)) || blocked(x0 + I * 2, z0 + J * 2, 0.6)) continue;
      seen.add(key(I, J));
      queue.push([I, J]);
    }
  }
  return (x, z) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => seen.has(key(Math.round((x - x0) / 2) + a, Math.round((z - z0) / 2) + b))));
}

test('30 boards, each its own id and place, spread over at least 14 districts', () => {
  assert.equal(B.BOARDS.length, 30);
  assert.equal(new Set(B.BOARDS.map((b) => b.id)).size, 30);
  for (const a of placed) for (const b of placed) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 20, `${a.id} and ${b.id}`);
  const homes = new Set(placed.map((b) => DISTRICTS.find((d) => b.x >= d.minX && b.x < d.maxX && b.z >= d.minZ && b.z < d.maxZ)?.id));
  assert.ok(homes.size >= 14 && !homes.has(undefined), [...homes].join());
});

test('every board can be reached: on foot from the start, or by landing on its roof', () => {
  const reach = walkable();
  for (const b of placed) {
    if (b.roof) {
      assert.ok(b.y > 5 && b.y < 50, `${b.id}: a helicopter flies up to 54 m, the roof is at ${b.y}`);
      assert.ok(Math.abs(getGroundHeight(b.x, 200, b.z, PLATFORMS) - b.y) < 0.6, `${b.id} stands on the roof`);
    } else {
      assert.ok(!blocked(b.x, b.z, 1.4), `${b.id} is inside something`);
      assert.ok(reach(b.x, b.z), `${b.id} cannot be walked to`);
    }
  }
});

test('walking or driving through smashes a board, once, at any frame rate', () => {
  const [b] = placed;
  const near = (dx, y = b.y) => ({ x: b.x + dx, y, z: b.z });
  const none = new Set();
  assert.equal(B.smashed(placed, none, near(-1), near(1), false), b);
  assert.equal(B.smashed(placed, none, near(-3), near(3), true), b, 'a fast car between two frames');
  assert.equal(B.smashed(placed, none, near(4), near(5), false), null, 'beside it');
  assert.equal(B.smashed(placed, none, near(-1, 12), near(1, 12), true), null, 'over it');
  assert.equal(B.smashed(placed, new Set([b.id]), near(-1), near(1), false), null, 'already gone');
  assert.equal(B.smashed(placed, none, near(-200), near(0), false), null, 'a jump across the map is no smash');
});

test('the tenth pays more, and junk in a save adds no board', () => {
  assert.deepEqual([1, 9, 10, 11, 30].map(B.boardCash), [50, 50, 350, 50, 350]);
  assert.deepEqual([9, 10, 30].map(B.boardPaints), [0, 1, 3]);
  for (const junk of [null, 5, 'pier', {}, [1, null, 'nope', '__proto__']]) assert.equal(B.cleanBoards(junk).size, 0);
  assert.deepEqual([...B.cleanBoards(['pier', 'pier', 'hue'])], ['hue', 'pier']);
});
