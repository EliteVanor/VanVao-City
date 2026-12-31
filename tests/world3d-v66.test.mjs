// V_66: Tailored Vietnamese heritage & modern precincts — walls, gates, guards, harmonized themes, and plaza props.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD, BUILDINGS, getDistrictAt, isWaterPoint, resolveBuildingCollisions, hasForbiddenNpcPrefix,
} from '../js/world3d-logic.js?v=137';
import {
  VIETNAM_WALL_COLLIDERS, VIETNAM_PRECINCTS, VIETNAM_BUILDING_SPECS, VIETNAM_PRECINCT_NPCS,
  resolveVietnamCollisions,
} from '../js/world3d-vietnam-logic.js?v=137';
import { NPC_JOBS, doorPoint, roadSegments } from '../js/world3d-city-logic.js?v=137';
import { PIGEON_PLAZAS, planPigeons } from '../js/world3d-streetlife-logic.js?v=137';

const aabbOverlap = (aMinX, aMaxX, aMinZ, aMaxZ, bMinX, bMaxX, bMinZ, bMaxZ) =>
  aMaxX > bMinX && aMinX < bMaxX && aMaxZ > bMinZ && aMinZ < bMaxZ;

test('V_66: all 18 precincts have valid districts, themes, and open walk-through gates', () => {
  assert.equal(VIETNAM_PRECINCTS.length, 18);
  const validThemes = new Set(['hanoi', 'hue', 'hoian', 'saigon_colonial', 'saigon_modern', 'halong', 'sapa', 'dalat', 'mekong', 'phuquoc']);
  for (const p of VIETNAM_PRECINCTS) {
    assert.ok(validThemes.has(p.theme), `invalid theme ${p.theme} on ${p.id}`);
    assert.equal(getDistrictAt(p.gate.x, p.gate.z).id, p.district, `gate district mismatch on ${p.id}`);
    const col = resolveBuildingCollisions(p.gate.x, p.gate.z, 0.7, BUILDINGS, 0);
    assert.equal(col.hit, false, `precinct gate ${p.id} (${p.gate.x}, ${p.gate.z}) must be walk-through`);
  }
  // Walls actually block outside the gates
  assert.equal(resolveVietnamCollisions(-83.5, 390, 0.7, 0).hit, true, 'Hoàng Thành Huế west wall blocks');
  assert.equal(resolveVietnamCollisions(-70, 353.5, 0.7, 0).hit, true, 'Hoàng Thành Huế north wall blocks');
  assert.equal(resolveVietnamCollisions(-56, 353.5, 0.7, 0).hit, false, 'Hoàng Thành Huế north gate is open');
  assert.equal(resolveVietnamCollisions(-56, 432.5, 0.7, 0).hit, false, 'Hoàng Thành Huế south gate is open');
  assert.equal(resolveVietnamCollisions(-168, 481.5, 0.7, 0).hit, false, 'Văn Miếu Môn gate is open');
  assert.equal(resolveVietnamCollisions(-182, 481.5, 0.7, 0).hit, true, 'Văn Miếu north wall blocks');
  assert.equal(resolveVietnamCollisions(-272, 483.5, 0.7, 0).hit, false, 'Chùa Một Cột Tam Quan gate is open');
  assert.equal(resolveVietnamCollisions(-284, 483.5, 0.7, 0).hit, true, 'Chùa Một Cột north wall blocks');
  assert.equal(resolveVietnamCollisions(140, 431, 0.7, 0).hit, false, 'Cathedral Square south gate is open');
  assert.equal(resolveVietnamCollisions(130, 431, 0.7, 0).hit, true, 'Cathedral Square south fence blocks');
});

test('V_66: precinct wall colliders stay clear of every road, building footprint, and building door', () => {
  const segs = roadSegments(WORLD);
  for (const w of VIETNAM_WALL_COLLIDERS) {
    for (const seg of segs) {
      if (seg.axis === 'x') {
        const hit = w.maxX > seg.at - 8 && w.minX < seg.at + 8 && w.maxZ > seg.min && w.minZ < seg.max;
        assert.equal(hit, false, `wall ${w.id} overlaps road x=${seg.at}`);
      } else {
        const hit = w.maxZ > seg.at - 8 && w.minZ < seg.at + 8 && w.maxX > seg.min && w.minX < seg.max;
        assert.equal(hit, false, `wall ${w.id} overlaps road z=${seg.at}`);
      }
    }
    for (const b of BUILDINGS) {
      const hitB = aabbOverlap(w.minX, w.maxX, w.minZ, w.maxZ, b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2);
      assert.equal(hitB, false, `wall ${w.id} overlaps building ${b.id}`);
      const d1 = doorPoint(b, 1.6);
      const hitD = d1.x >= w.minX - 0.6 && d1.x <= w.maxX + 0.6 && d1.z >= w.minZ - 0.6 && d1.z <= w.maxZ + 0.6;
      assert.equal(hitD, false, `wall ${w.id} blocks door of ${b.id} at (${d1.x.toFixed(1)}, ${d1.z.toFixed(1)})`);
    }
  }
});

test('V_66: all 36 Vietnamese buildings match their precinct architectural theme', () => {
  assert.equal(VIETNAM_BUILDING_SPECS.length, 36);
  for (const spec of VIETNAM_BUILDING_SPECS) {
    const id = spec[0];
    const b = BUILDINGS.find((x) => x.id === id);
    assert.ok(b, `building ${id} exists`);
    assert.ok(b.vnTheme, `${id} has vnTheme`);
    if (b.vnTheme === 'hue' || b.vnTheme === 'hoian') {
      assert.equal(b.arch, 'villa', `heritage ${id} uses pitched villa roof`);
      assert.equal(b.roofFeature, null, `heritage ${id} keeps clean pitched roof`);
    }
    if (b.vnTheme === 'hanoi' && id !== 'nha-hat-lon-hn') {
      assert.equal(b.arch, 'villa', `Hanoi Old Quarter ${id} uses pitched villa roof`);
      assert.equal(b.roofFeature, null, `Hanoi Old Quarter ${id} keeps clean pitched roof`);
    }
  }
});

test('V_66: new Vietnamese NPC jobs and stationed/patrolling guards are valid and unobstructed', () => {
  for (const jobId of ['imperial_guard', 'scholar', 'heritage_keeper', 'security_guard']) {
    const j = NPC_JOBS[jobId];
    assert.ok(j, `job ${jobId} exists`);
    assert.match(j.shirt, /^#[0-9a-f]{6}$/i);
    assert.match(j.pants, /^#[0-9a-f]{6}$/i);
    assert.match(j.hat, /^#[0-9a-f]{6}$/i);
    assert.ok(j.lines.length >= 3, `${jobId} has >= 3 lines`);
  }
  assert.ok(VIETNAM_PRECINCT_NPCS.length >= 20);
  const segs = roadSegments(WORLD);
  for (const g of VIETNAM_PRECINCT_NPCS) {
    assert.equal(hasForbiddenNpcPrefix(g.name), false, `pure guard name: ${g.name}`);
    assert.ok(NPC_JOBS[g.job], `valid job ${g.job} on ${g.id}`);
    assert.equal(getDistrictAt(g.x, g.z).id, g.district, `guard ${g.id} inside ${g.district}`);
    assert.equal(isWaterPoint(g.x, g.z), false, `guard ${g.id} not in water`);
    assert.equal(resolveBuildingCollisions(g.x, g.z, 0.5, BUILDINGS, 0).hit, false, `guard ${g.id} clear of walls & buildings`);
    for (const seg of segs) {
      const onRoad = seg.axis === 'x'
        ? g.z >= seg.min && g.z <= seg.max && Math.abs(g.x - seg.at) < 8
        : g.x >= seg.min && g.x <= seg.max && Math.abs(g.z - seg.at) < 8;
      assert.equal(onRoad, false, `guard ${g.id} not on road`);
    }
  }
});

test('V_66: Cathedral Square pigeon flock is registered and spawns cleanly', () => {
  const plaza = PIGEON_PLAZAS.find((p) => p.x === 140 && p.z === 420);
  assert.ok(plaza, 'Cathedral Square pigeon plaza present');
  assert.equal(getDistrictAt(plaza.x, plaza.z).id, 'sai-gon');
  const all = planPigeons(() => true);
  assert.ok(all.length >= plaza.count);
});
