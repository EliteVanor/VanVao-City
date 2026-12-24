// V_69: connected beacons are fast-travel points. Every beacon has a dry landing spot outside every
// building, 3 m away, facing it; the travel list keeps only real, connected beacons in a fixed order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REGION_BEACONS, beaconTravelSpot, beaconTravelList, BEACON_LANDING_M } from '../js/world3d-regions-logic.js?v=116';
import { isPointInsideBuilding, isWaterPoint } from '../js/world3d-logic.js?v=116';

const blocked = (x, z) => isPointInsideBuilding(x, 1, z) || isWaterPoint(x, z);

test('V_69: every beacon has a dry landing spot outside buildings, 3 m away, facing the beacon', () => {
  for (const b of REGION_BEACONS) {
    const s = beaconTravelSpot(b, blocked);
    assert.ok(s, `${b.id} has a landing spot`);
    assert.equal(blocked(s.x, s.z), false, `${b.id} lands on open dry ground`);
    assert.ok(Math.abs(Math.hypot(s.x - b.x, s.z - b.z) - BEACON_LANDING_M) < 1e-9, `${b.id} lands ${BEACON_LANDING_M} m away`);
    // Facing the beacon: yaw points from the landing spot to the beacon (atan2(dx, dz) convention).
    const want = Math.atan2(b.x - s.x, b.z - s.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(s.yaw - want), Math.cos(s.yaw - want))) < 1e-9, `${b.id} faces the beacon`);
  }
});

test('V_69: a blocked side is skipped, and no free side means no travel', () => {
  const b = { id: 'x', name: 'X', x: 10, z: 20 };
  const s = beaconTravelSpot(b, (x, z) => z > 20); // south side blocked
  assert.deepEqual([s.x, s.z], [10, 17]);
  assert.equal(beaconTravelSpot(b, () => true), null);
  assert.equal(beaconTravelSpot(null), null);
});

test('V_69: the travel list keeps connected beacons only, in map order, ignoring junk', () => {
  const ids = REGION_BEACONS.map((b) => b.id);
  const res = beaconTravelList([ids[3], 'nope', '__proto__', ids[0], ids[3]]);
  assert.deepEqual(res.list.map((b) => b.id), [ids[0], ids[3]]);
  assert.equal(res.count, 2);
  assert.equal(res.total, REGION_BEACONS.length);
  assert.equal(beaconTravelList(null).count, 0);
});

test('V_69: the beacon prompt and toast point to the map, where the travel list lives', async () => {
  const { readFileSync } = await import('node:fs');
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const world = readFileSync(new URL('../js/world3d.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="w3d-beacon-travel"'), 'the map pane has the beacon travel list');
  assert.ok(main.includes('teleportToBeacon'), 'chips call teleportToBeacon');
  assert.ok(!/Mở điện thoại \(P\) để dịch chuyển/.test(main + world), 'no promise without the Map step');
});
