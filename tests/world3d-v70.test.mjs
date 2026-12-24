import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RIDER_MOODS, FARE, TIP_BY_STARS, VALET, moodForTask, moodById, createFare, stepFare, fareStars, settleFare,
  fareChipText, cleanFareLog, logFare, canValet, valetSpot, laneYaw,
} from '../js/world3d-ride-logic.js?v=117';
import { WORLD, VEHICLE_SPECS, isWaterPoint } from '../js/world3d-logic.js?v=117';
import { roadSegments, rightOf, LANE_OFFSETS } from '../js/world3d-city-logic.js?v=117';
import { WORLD_MODULES, moduleUrl, preloadWorld, shouldPreload } from '../js/preload.js?v=117';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const drive = (moodId, ride, seconds, fare = createFare(moodById(moodId))) => {
  let f = fare;
  for (let t = 0; t < seconds; t += 1 / 30) f = stepFare(f, ride, 1 / 30);
  return f;
};

test('V_70: a task always carries the same passenger, and every mood shows up', () => {
  assert.equal(moodForTask('task-7'), moodForTask('task-7'));
  const seen = new Set(['day', 'sunset', 'night'].flatMap((time) => Array.from({ length: 60 }, (_, i) => moodForTask(`taxi-${i}`, time).id)));
  assert.equal(seen.size, RIDER_MOODS.length);
  assert.equal(moodForTask(undefined).id, moodForTask(null).id);
  assert.equal(moodById('__proto__'), null);
});

test('V_70: each mood rewards its own way of driving with 5 stars in a normal ride', () => {
  assert.equal(fareStars(drive('calm', { speed: 14 }, 15).score), 5);
  assert.equal(fareStars(drive('hurry', { speed: 20 }, 15).score), 5);
  assert.equal(fareStars(drive('thrill', { speed: 18, drifting: true, steer: 0.8 }, 7).score), 5);
});

test('V_70: the wrong driving loses stars', () => {
  assert.ok(fareStars(drive('calm', { speed: 20, drifting: true, steer: 1 }, 6).score) <= 2, 'carsick passengers hate drifting');
  assert.ok(fareStars(drive('hurry', { speed: 2 }, 15).score) <= 2, 'crawling with a passenger who is late');
  assert.ok(fareStars(drive('thrill', { speed: 12 }, 20).score) <= 3, 'a dull ride is no thrill');
  // A drift key held in a straight line is not a drift.
  assert.equal(drive('thrill', { speed: 18, drifting: true, steer: 0 }, 5).score, 40);
});

test('V_70: one crash is one penalty, however many frames it lasts', () => {
  const start = createFare(moodById('calm'));
  let f = start;
  for (let i = 0; i < 20; i++) f = stepFare(f, { speed: 0, crashed: true }, 1 / 30); // 0.67 s in the wall
  assert.equal(f.hits, 1);
  assert.equal(f.score, start.score + moodById('calm').hit);
  assert.equal(f.react, '😱');
  assert.equal(drive('calm', { speed: 0 }, FARE.reactS + 0.2, f).react, null, 'the face goes back');
});

test('V_70: the score stays in 0-100 and survives bad numbers', () => {
  assert.equal(drive('calm', { speed: 14 }, 200).score, 100);
  assert.equal(drive('calm', { speed: 20, drifting: true, steer: 1 }, 200).score, 0);
  const f = stepFare(createFare(RIDER_MOODS[0]), { speed: NaN, steer: undefined }, NaN);
  assert.ok(Number.isFinite(f.score));
  assert.equal(stepFare(null, {}, 0.1), null);
});

test('V_70: tips grow with stars, and the chip shows five stars in total', () => {
  for (let s = 1; s < 5; s++) assert.ok(TIP_BY_STARS[s + 1] >= TIP_BY_STARS[s]);
  assert.deepEqual(settleFare({ mood: 'calm', score: 95 }, 190), { stars: 5, tip: 152 });
  assert.deepEqual(settleFare({ mood: 'calm', score: 5 }, 190), { stars: 1, tip: 0 });
  assert.deepEqual(settleFare(null, 190), { stars: 0, tip: 0 });
  assert.equal(settleFare({ mood: 'calm', score: 95 }, NaN).tip, 0);
  const text = fareChipText(createFare(moodById('hurry')));
  assert.equal([...text].filter((c) => c === '★' || c === '☆').length, 5);
  assert.equal(fareChipText(null), '');
});

test('V_70: the saved taxi record is checked by type', () => {
  assert.deepEqual(cleanFareLog({ rides: 4, five: 9 }), { rides: 4, five: 4 });
  assert.deepEqual(cleanFareLog({ rides: '7', five: NaN }), { rides: 0, five: 0 });
  assert.deepEqual(cleanFareLog(null), { rides: 0, five: 0 });
  assert.deepEqual(logFare({ rides: 1, five: 0 }, 5), { rides: 2, five: 1 });
  assert.deepEqual(logFare(null, 3), { rides: 1, five: 0 });
});

test('V_70: a car in use, wrecked, driven by an NPC or not on wheels is never brought', () => {
  const car = { kind: 'car', seatsState: [null, null] };
  assert.ok(canValet(car));
  assert.ok(canValet({ ...car, kind: 'bike' }));
  assert.ok(canValet({ ...car, seatsState: [null, 'taxi-vip', 'npc-4'] }), 'passengers ride along');
  assert.ok(!canValet({ ...car, seatsState: ['local', null] }));
  assert.ok(!canValet({ ...car, seatsState: [null, 'peer-abc'] }), 'a friend sits in it');
  assert.ok(!canValet({ ...car, ai: true }));
  assert.ok(!canValet({ ...car, npcDriver: {} }));
  assert.ok(!canValet({ ...car, remoteDriverId: 'x' }));
  assert.ok(!canValet({ ...car, wk: { state: 'burn' } }));
  assert.ok(!canValet({ ...car, police: true }));
  for (const kind of ['boat', 'heli', 'plane']) assert.ok(!canValet({ ...car, kind }));
  assert.ok(!canValet(null));
  for (const id of VALET.spares) assert.ok(VEHICLE_SPECS.some((v) => v.id === id && canValet(v)), `${id} is a real spare`);
});

test('V_70: the car waits by the curb, off the car lane, facing the way that side drives', () => {
  const segs = roadSegments(WORLD);
  let found = 0;
  for (let x = -290; x <= 160; x += 23) {
    for (let z = -220; z <= 520; z += 29) {
      const s = valetSpot(x, z, { blocked: isWaterPoint });
      if (!s) continue;
      found += 1;
      const d = Math.hypot(s.x - x, s.z - z);
      assert.ok(d >= VALET.minPlayerM && d <= VALET.maxRoadM + 45, `distance ${d}`);
      const ok = segs.some((seg) => {
        const across = seg.axis === 'x' ? s.x : s.z;
        const along = seg.axis === 'x' ? s.z : s.x;
        if (Math.abs(Math.abs(across - seg.at) - VALET.curbM) > 1e-9 || along < seg.min || along > seg.max) return false;
        const dir = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
        const right = rightOf([0, 0], [dir.x, dir.z]);
        const rx = Array.isArray(right) ? right[0] : right.x;
        const rz = Array.isArray(right) ? right[1] : right.z;
        return Math.sign(seg.axis === 'x' ? rx : rz) === Math.sign(across - seg.at);
      });
      assert.ok(ok, `(${x}, ${z}) -> ${JSON.stringify(s)}`);
    }
  }
  assert.ok(found > 200, `only ${found} spots`);
  assert.ok(VALET.curbM - LANE_OFFSETS.car > 1.7, 'cars in the lane do not brake for it');
  assert.equal(laneYaw('x', 1), Math.PI);
});

test('V_70: a blocked curb or a car in the way moves the spot, and nowhere means null', () => {
  const free = valetSpot(20, 100);
  const next = valetSpot(20, 100, { cars: [{ x: free.x, z: free.z }] });
  assert.ok(Math.hypot(next.x - free.x, next.z - free.z) >= VALET.clearCarM);
  assert.equal(valetSpot(20, 100, { blocked: () => true }), null);
  assert.equal(valetSpot(5000, 5000), null);
  assert.equal(valetSpot(NaN, 0), null);
});

const graph = (entries) => {
  const seen = new Set();
  const go = (f) => {
    if (seen.has(f)) return;
    seen.add(f);
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*['"](\.[^'"]+)['"]|(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g)) {
      go(resolve(dirname(f), (m[1] || m[2]).split('?')[0]));
    }
  };
  entries.forEach((e) => go(resolve(root, 'js', e)));
  return new Set([...seen].map((f) => relative(resolve(root, 'js'), f)));
};

test('V_70: the preload list is exactly what opening the world adds to the page', () => {
  const page = graph(['main.js']);
  const main = readFileSync(resolve(root, 'js/main.js'), 'utf8');
  const launch = main.slice(main.indexOf('async function launch3dWorld'), main.indexOf('confirmInvite(autoRoom)'));
  // The perf and touch overlays load only on ?perf / ?touch links.
  const entries = [...launch.matchAll(/import\('\.\/([^'?]+)/g)].map((m) => m[1]).filter((f) => !/perf|debug/.test(f));
  assert.ok(entries.includes('world3d.js'));
  const want = [...graph(entries)].filter((f) => !page.has(f)).sort();
  assert.deepEqual([...WORLD_MODULES].sort(), want);
});

test('V_70: preload addresses match the imports, or the browser would fetch each file twice', () => {
  const base = 'https://x.test/js/preload.js?v=117';
  assert.equal(moduleUrl('world3d.js', base), 'https://x.test/js/world3d.js?v=117');
  assert.equal(moduleUrl('../vendor/three.module.min.js', base), 'https://x.test/vendor/three.module.min.js');
  assert.ok(!shouldPreload({ saveData: true }));
  assert.ok(!shouldPreload({ effectiveType: '2g' }));
  assert.ok(!shouldPreload({ effectiveType: 'slow-2g' }));
  assert.ok(shouldPreload({ effectiveType: '4g' }));
  assert.ok(shouldPreload(undefined), 'Safari has no connection info');
  const links = [];
  const doc = { createElement: () => ({}), createDocumentFragment: () => ({ append: (l) => links.push(l) }), head: { append() {} } };
  assert.equal(preloadWorld(doc, { saveData: true }, base), 0);
  assert.equal(preloadWorld(doc, undefined, base), WORLD_MODULES.length);
  assert.equal(preloadWorld(doc, undefined, base), 0, 'once per page');
  assert.ok(links.every((l) => l.rel === 'modulepreload' && l.fetchPriority === 'low'));
});
