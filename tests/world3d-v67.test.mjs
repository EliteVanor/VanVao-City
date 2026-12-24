import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DISTRICTS, BUILDINGS, WORLD, isWaterPoint, getDistrictAt,
} from '../js/world3d-logic.js?v=116';
import { roadSegments } from '../js/world3d-city-logic.js?v=116';
import { FAST_TRAVEL_SPOTS } from '../js/world3d-activities-logic.js?v=116';
import { VIETNAM_COLLIDERS, VIETNAM_WALL_COLLIDERS } from '../js/world3d-vietnam-logic.js?v=116';
import {
  REGION_THEMES, REGION_THEME_BY_ID, REGION_BORDER_GATES, REGION_BEACONS,
  BEACON_REWARD, getRegionTheme, lerpHexColor, stepRegionMix,
  blendRegionAtmosphere, cleanUnlockedBeacons, activateRegionBeacon,
  findNearestBeacon, stepRegionBanner,
} from '../js/world3d-regions-logic.js?v=116';
import {
  AC_MOODS, resolveAcMood, REGION_MUSIC_THEMES, getRegionMusicTheme,
} from '../js/bgm-ac.js?v=116';

const HEX_RE = /^#[0-9a-f]{6}$/i;

const INTERSECTION_CENTERS = [];
for (const rx of WORLD.roadsX) for (const rz of WORLD.roadsZ) INTERSECTION_CENTERS.push([rx, rz]);

const ROAD_SEGS = roadSegments(WORLD);

function nearRoad(x, z, pad) {
  return ROAD_SEGS.some((s) => (s.axis === 'x'
    ? Math.abs(x - s.at) < WORLD.roadWidth / 2 + pad && z >= s.min - pad && z <= s.max + pad
    : Math.abs(z - s.at) < WORLD.roadWidth / 2 + pad && x >= s.min - pad && x <= s.max + pad));
}

function hitsSolid(x, z, pad) {
  const b = BUILDINGS.find((bl) => Math.abs(x - bl.x) < bl.w / 2 + pad && Math.abs(z - bl.z) < bl.d / 2 + pad);
  if (b) return b.id;
  const c = [...VIETNAM_COLLIDERS, ...VIETNAM_WALL_COLLIDERS]
    .find((col) => x >= col.minX - pad && x <= col.maxX + pad && z >= col.minZ - pad && z <= col.maxZ + pad);
  return c ? c.id : null;
}

test('V_67: all 16 districts have complete REGION_THEMES and REGION_MUSIC_THEMES entries', () => {
  assert.equal(DISTRICTS.length, 16);
  assert.equal(REGION_THEMES.length, 16);
  assert.equal(Object.getPrototypeOf(REGION_THEME_BY_ID), null);
  assert.equal(Object.getPrototypeOf(REGION_MUSIC_THEMES), null);

  const seenCodes = new Set();
  for (const d of DISTRICTS) {
    const rt = REGION_THEME_BY_ID[d.id];
    assert.ok(rt, `missing REGION_THEME for ${d.id}`);
    assert.equal(seenCodes.has(rt.code), false, `duplicate region code ${rt.code}`);
    seenCodes.add(rt.code);
    assert.ok(rt.tag && rt.tag.length >= 4);
    for (const key of ['accent', 'badgeBg', 'badgeFg', 'mapBorder', 'skyTopTint', 'skyHorTint', 'fogTint', 'sunTint', 'hemiGroundTint']) {
      assert.match(rt[key], HEX_RE, `${d.id}.${key} should be #rrggbb`);
    }
    assert.equal(rt.moteRgb.length, 3);
    for (const c of rt.moteRgb) assert.ok(c >= 0 && c <= 1);
    assert.ok(rt.tintWeight > 0 && rt.tintWeight <= 0.4);
    assert.ok(rt.fogMul >= 0.7 && rt.fogMul <= 1.2);
    assert.equal(getRegionTheme(d.id).id, d.id);

    const mt = getRegionMusicTheme(d.id);
    assert.ok(mt && Array.isArray(mt.scale) && mt.scale.length >= 5);
    assert.ok(Array.isArray(mt.chime) && mt.chime.length === 3);
  }
  assert.equal(getRegionTheme('__proto__').id, 'trung-tam');
  assert.equal(getRegionTheme('constructor').id, 'trung-tam');
});

test('V_67: stepRegionMix and blendRegionAtmosphere interpolate smoothly and quantize keys', () => {
  assert.equal(lerpHexColor('#000000', '#ffffff', 0), '#000000');
  assert.equal(lerpHexColor('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(lerpHexColor('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(lerpHexColor('#112233', '#445566', -5), '#112233');
  assert.equal(lerpHexColor('#112233', '#445566', 9), '#445566');

  let mix = { fromId: 'trung-tam', toId: 'trung-tam', t: 1 };
  mix = stepRegionMix(mix, 'hue-hoi-an', 0.2);
  assert.equal(mix.fromId, 'trung-tam');
  assert.equal(mix.toId, 'hue-hoi-an');
  assert.ok(mix.t > 0 && mix.t < 1);

  const basePal = {
    mode: 'day', nightFactor: 0,
    skyTop: '#6bb8f5', skyHorizon: '#c9ecff', fog: '#c8e8ff',
    sunColor: '#fff6d6', hemiSky: '#fffdf5', hemiGround: '#7cc96b',
  };
  const mid = blendRegionAtmosphere(basePal, mix);
  for (const key of ['skyTop', 'skyHorizon', 'fog', 'sunColor', 'hemiSky', 'hemiGround']) {
    assert.match(mid[key], HEX_RE);
  }
  assert.ok(mid.quantKey.startsWith('trung-tam>hue-hoi-an:'));

  // Tiny jitter inside the same 1/16 step keeps quantKey identical (avoids sky canvas redraws)
  const mid2 = blendRegionAtmosphere(basePal, { ...mix, t: mix.t + 0.001 });
  assert.equal(mid2.quantKey, mid.quantKey);

  // Advance to completion
  for (let i = 0; i < 20; i++) mix = stepRegionMix(mix, 'hue-hoi-an', 0.1);
  assert.equal(mix.t, 1);
  const done = blendRegionAtmosphere(basePal, mix);
  assert.equal(done.quantKey, 'trung-tam>hue-hoi-an:16');
  assert.notEqual(done.fog, basePal.fog);
});

test('V_67: all 12 REGION_BORDER_GATES clear intersections, road asphalt, buildings, and colliders', () => {
  assert.equal(REGION_BORDER_GATES.length, 12);
  for (const g of REGION_BORDER_GATES) {
    assert.ok(g.span >= 18, `${g.id} span too narrow`);
    assert.ok(g.h >= 7, `${g.id} lintel too low for trucks/buses`);
    assert.ok(REGION_THEME_BY_ID[g.regionId], `${g.id} invalid regionId`);

    const minIntDist = Math.min(...INTERSECTION_CENTERS.map(([ix, iz]) => Math.hypot(g.x - ix, g.z - iz)));
    assert.ok(minIntDist >= 12, `${g.id} too close to intersection (${minIntDist.toFixed(1)}m)`);

    const half = g.span / 2;
    const pillars = g.axis === 'z'
      ? [[g.x - half, g.z], [g.x + half, g.z]]
      : [[g.x, g.z - half], [g.x, g.z + half]];
    for (const [px, pz] of pillars) {
      assert.equal(nearRoad(px, pz, 0.5), false, `${g.id} pillar (${px},${pz}) clips asphalt`);
      assert.equal(hitsSolid(px, pz, 1.0), null, `${g.id} pillar (${px},${pz}) clips solid object`);
    }
  }
});

test('V_67: all 16 REGION_BEACONS sit inside unique districts, dry land, clear of roads/buildings/fast-travel spawns', () => {
  assert.equal(REGION_BEACONS.length, 16);
  const covered = new Set();
  for (const b of REGION_BEACONS) {
    assert.equal(covered.has(b.district), false, `duplicate beacon district ${b.district}`);
    covered.add(b.district);
    assert.equal(getDistrictAt(b.x, b.z).id, b.district, `${b.id} outside ${b.district}`);
    assert.equal(isWaterPoint(b.x, b.z), false, `${b.id} is in water`);
    assert.equal(nearRoad(b.x, b.z, 1.5), false, `${b.id} clips road`);
    assert.equal(hitsSolid(b.x, b.z, 1.8), null, `${b.id} clips building or collider`);
    const minFt = Math.min(...FAST_TRAVEL_SPOTS.map((s) => Math.hypot(b.x - s.x, b.z - s.z)));
    assert.ok(minFt >= 3.0, `${b.id} overlaps fast-travel spawn (${minFt.toFixed(1)}m)`);
  }
});

test('V_67: beacon sanitization, activation idempotence, proximity lookup, and banner cooldowns', () => {
  const dirty = ['beacon-trung-tam', 'beacon-trung-tam', 'constructor', '__proto__', 42, null, 'beacon-ha-noi'];
  assert.deepEqual(cleanUnlockedBeacons(dirty), ['beacon-trung-tam', 'beacon-ha-noi']);
  assert.deepEqual(cleanUnlockedBeacons('bad'), []);

  const r1 = activateRegionBeacon([], 'beacon-hue-hoi-an');
  assert.equal(r1.isNew, true);
  assert.equal(r1.reward, BEACON_REWARD);
  assert.equal(r1.count, 1);
  assert.equal(r1.total, 16);

  const r2 = activateRegionBeacon(r1.unlocked, 'beacon-hue-hoi-an');
  assert.equal(r2.isNew, false);
  assert.equal(r2.reward, 0);
  assert.equal(r2.count, 1);

  assert.equal(activateRegionBeacon([], '__proto__').isNew, false);
  assert.equal(findNearestBeacon(56, 36).id, 'beacon-trung-tam');
  assert.equal(findNearestBeacon(0, 0), null);

  // Banner suppresses initial spawn, suppresses indoors, triggers on crossing, respects cooldown
  let bs = { lastId: null, seenAt: Object.create(null), settled: false };
  const s0 = stepRegionBanner(bs, 'trung-tam', 0);
  assert.equal(s0.trigger, null);
  bs = s0.state;

  const sIndoor = stepRegionBanner(bs, 'ha-noi', 5, { indoors: true });
  assert.equal(sIndoor.trigger, null);

  const sEnter = stepRegionBanner(bs, 'ha-noi', 6);
  assert.ok(sEnter.trigger);
  assert.equal(sEnter.trigger.id, 'ha-noi');
  assert.equal(sEnter.trigger.code, 'VN-01');
  bs = sEnter.state;

  // Immediate repeat within cooldown is suppressed
  const sBack = stepRegionBanner(bs, 'hue-hoi-an', 8);
  assert.ok(sBack.trigger);
  const sCooldown = stepRegionBanner(sBack.state, 'ha-noi', 10);
  assert.equal(sCooldown.trigger, null);
  // After cooldown passes, triggers again
  const sAfter = stepRegionBanner(sBack.state, 'ha-noi', 20);
  assert.ok(sAfter.trigger);
});

test('V_67: pure logic module has zero DOM/Three deps and AC_MOODS/resolveAcMood stay intact', () => {
  const src = fs.readFileSync(new URL('../js/world3d-regions-logic.js', import.meta.url), 'utf8');
  assert.equal(/\b(?:document|window|THREE)\b/.test(src), false);
  assert.deepEqual(AC_MOODS, ['day', 'sunset', 'night', 'rain']);
  assert.equal(resolveAcMood({ timeMode: 'day', weather: 'rain' }), 'rain');
  assert.equal(resolveAcMood({ timeMode: 'night', weather: 'sunny' }), 'night');
  assert.equal(resolveAcMood({ timeMode: 'sunset', weather: 'sunny' }), 'sunset');
  assert.equal(resolveAcMood({ timeMode: 'day', weather: 'sunny' }), 'day');
});
