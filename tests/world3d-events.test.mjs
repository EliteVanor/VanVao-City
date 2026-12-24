import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TOY_ITEMS, getToyItem, createToyState, selectToy, triggerToy, stepToyState,
  createStuntState, stepStuntJump,
  STREET_EVENT_TYPES, STREET_EVENT_SPOTS, createStreetEventState, spawnStreetEvent, stepStreetEvent,
  PHOTO_FILTERS, createPhotoPost, SOCCER_PITCH, createSoccerState, stepSoccerBall,
} from '../js/world3d-events.js?v=107';
import {
  BUILDINGS, PLATFORMS, HOTEL_PLATFORMS, STUNT_RAMPS, isWaterPoint, resolveBuildingCollisions,
} from '../js/world3d-logic.js?v=107';

// === 1. CRAYON TOY WHEEL ===

test('TOY_ITEMS defines all 4 kid-crayon toys with icons, Vietnamese names, cooldowns, and durations', () => {
  assert.deepEqual(TOY_ITEMS.map((t) => t.id), ['confetti', 'balloon', 'boombox', 'skate']);
  assert.equal(getToyItem('confetti').cooldown, 1.2);
  assert.equal(getToyItem('balloon').cooldown, 1.0);
  assert.equal(getToyItem('boombox').cooldown, 8.0);
  assert.equal(getToyItem('boombox').duration, 12.0);
  assert.equal(getToyItem('skate').cooldown, 10.0);
  assert.equal(getToyItem('skate').duration, 8.0);
  assert.equal(getToyItem('unknown-toy').id, 'confetti');
});

test('createToyState initializes defaults and handles custom initial toy IDs safely', () => {
  const s = createToyState();
  assert.equal(s.activeId, 'confetti');
  assert.equal(s.skateActive, false);
  assert.equal(s.boomboxActive, false);
  assert.equal(s.speedMultiplier, 1);
  assert.equal(s.usesCount, 0);

  const sSkate = createToyState('skate');
  assert.equal(sSkate.activeId, 'skate');

  const sInvalid = createToyState('laser-cannon');
  assert.equal(sInvalid.activeId, 'confetti');
});

test('selectToy switches active toy immutably and ignores unknown IDs', () => {
  const s0 = createToyState();
  const s1 = selectToy(s0, 'boombox');
  assert.equal(s0.activeId, 'confetti');
  assert.equal(s1.activeId, 'boombox');

  const s2 = selectToy(s1, 'not-a-toy');
  assert.equal(s2.activeId, 'boombox');
});

test('triggerToy enforces cooldown using timestamps and allows re-trigger after cooldown expires', () => {
  let state = createToyState('confetti');
  const first = triggerToy(state, 10);
  assert.equal(first.ok, true);
  assert.equal(first.toy.id, 'confetti');
  assert.equal(first.state.usesCount, 1);
  state = first.state;

  const blocked = triggerToy(state, 10.6);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'cooldown');
  assert.ok(blocked.remaining > 0.5 && blocked.remaining <= 0.7);

  const ready = triggerToy(state, 11.3);
  assert.equal(ready.ok, true);
  assert.equal(ready.state.usesCount, 2);
});

test('triggerToy + stepToyState manage active durations for Hover Skate and Street Boombox', () => {
  let state = selectToy(createToyState(), 'skate');
  const fired = triggerToy(state, 0);
  assert.equal(fired.ok, true);
  assert.equal(fired.state.skateActive, true);
  assert.equal(fired.state.speedMultiplier, 1.45);
  state = fired.state;

  // Still active after 4s, cooldown still running (10s total)
  state = stepToyState(state, 4.0);
  assert.equal(state.skateActive, true);
  assert.equal(state.speedMultiplier, 1.45);
  assert.equal(triggerToy(state).ok, false);

  // Duration ends at 8s, cooldown still has 2s left
  state = stepToyState(state, 4.5);
  assert.equal(state.skateActive, false);
  assert.equal(state.speedMultiplier, 1);
  assert.equal(triggerToy(state).ok, false);

  // Cooldown completes past 10s
  state = stepToyState(state, 2.0);
  assert.equal(triggerToy(state).ok, true);

  // Boombox duration check (12s)
  let bb = selectToy(createToyState(), 'boombox');
  const bbFired = triggerToy(bb, 5);
  assert.equal(bbFired.ok, true);
  assert.equal(bbFired.state.boomboxActive, true);
  bb = stepToyState(bbFired.state, 6);
  assert.equal(bb.boomboxActive, true);
  bb = stepToyState(bb, 6.5);
  assert.equal(bb.boomboxActive, false);
});

test('toys track independent cooldowns so switching toys allows immediate use', () => {
  let state = createToyState('confetti');
  const c1 = triggerToy(state, 1);
  assert.equal(c1.ok, true);
  state = selectToy(c1.state, 'balloon');
  const b1 = triggerToy(state, 1.1);
  assert.equal(b1.ok, true);
  assert.equal(b1.toy.id, 'balloon');
  assert.equal(b1.state.usesCount, 2);
});

// === 2. STUNT JUMP DETECTOR ===

test('createStuntState initializes clean stunt tracker defaults', () => {
  const s = createStuntState();
  assert.equal(s.wasGrounded, true);
  assert.equal(s.airborne, false);
  assert.equal(s.totalStunts, 0);
  assert.equal(s.bestDistance, 0);
  assert.equal(s.lastStunt, null);
});

test('stepStuntJump ignores small flat-ground hops and short ramp hops under threshold', () => {
  // Flat ground far from any ramp
  const flat = createStuntState();
  stepStuntJump(flat, { x: 0, y: 0, z: 14, grounded: true }, 0.05, PLATFORMS);
  stepStuntJump(flat, { x: 0, y: 2.5, z: 10, grounded: false }, 0.3, PLATFORMS);
  stepStuntJump(flat, { x: 0, y: 2.0, z: 4, grounded: false }, 0.3, PLATFORMS);
  const flatLand = stepStuntJump(flat, { x: 0, y: 0, z: -2, grounded: true }, 0.05, PLATFORMS);
  assert.equal(flatLand.completed, false);
  assert.equal(flatLand.reward, 0);

  // On ramp but lands too quickly / too short (dist < 10m)
  const ramp = STUNT_RAMPS[1]; // stunt-ramp-east
  const shortStunt = createStuntState();
  stepStuntJump(shortStunt, { x: ramp.minX + 5, y: 1.5, z: (ramp.minZ + ramp.maxZ) / 2, grounded: true }, 0.05, PLATFORMS);
  stepStuntJump(shortStunt, { x: ramp.minX + 8, y: 4.0, z: (ramp.minZ + ramp.maxZ) / 2, grounded: false }, 0.25, PLATFORMS);
  const shortLand = stepStuntJump(shortStunt, { x: ramp.minX + 12, y: 0, z: (ramp.minZ + ramp.maxZ) / 2, grounded: true }, 0.05, PLATFORMS);
  assert.equal(shortLand.completed, false);
  assert.equal(shortStunt.totalStunts, 0);
});

test('stepStuntJump completes valid ramp jumps, awards Vietnamese ratings (+40..+160), and resets for next jump', () => {
  const ramp = STUNT_RAMPS[1]; // stunt-ramp-east: x[-170..-144], z[-176..-162]
  const cz = (ramp.minZ + ramp.maxZ) / 2;
  const stunt = createStuntState();

  stepStuntJump(stunt, { x: -158, y: 3.4, z: cz, grounded: true }, 0.05, PLATFORMS);
  stepStuntJump(stunt, { x: -144, y: 7.5, z: cz, grounded: false }, 0.25, PLATFORMS);
  stepStuntJump(stunt, { x: -130, y: 8.6, z: cz, grounded: false }, 0.30, PLATFORMS);
  const res = stepStuntJump(stunt, { x: -116, y: 0, z: cz, grounded: true }, 0.05, PLATFORMS);

  assert.equal(res.completed, true);
  assert.ok(res.distance >= 28, `expected distance >= 28m, got ${res.distance}`);
  assert.ok(res.maxHeight >= 8.5, `expected maxHeight >= 8.5, got ${res.maxHeight}`);
  assert.ok(res.airTime >= 0.5, `expected airTime >= 0.5s, got ${res.airTime}`);
  assert.ok(res.reward >= 40 && res.reward <= 160, `reward in 40..160 (got ${res.reward})`);
  assert.ok(typeof res.title === 'string' && res.title.length > 0);
  assert.equal(stunt.totalStunts, 1);
  assert.equal(stunt.airborne, false);

  // Subsequent grounded tick does not re-fire
  const idle = stepStuntJump(stunt, { x: -114, y: 0, z: cz, grounded: true }, 0.05, PLATFORMS);
  assert.equal(idle.completed, false);
});

test('stepStuntJump scales rewards from +40 up to +160 across jump distance tiers', () => {
  const ramp = STUNT_RAMPS[3]; // beach-jump-ramp: x[182..202], z[18..28]
  const runJump = (dist, peakY, airSec) => {
    const st = createStuntState();
    stepStuntJump(st, { x: 196, y: 3.3, z: 23, grounded: true }, 0.05, PLATFORMS);
    stepStuntJump(st, { x: 196.5, y: peakY * 0.7, z: 23, grounded: false }, airSec * 0.35, PLATFORMS);
    stepStuntJump(st, { x: 196.5 + dist * 0.55, y: peakY, z: 23, grounded: false }, airSec * 0.35, PLATFORMS);
    stepStuntJump(st, { x: 196.5 + dist * 0.85, y: peakY * 0.6, z: 23, grounded: false }, airSec * 0.30, PLATFORMS);
    return stepStuntJump(st, { x: 196.5 + dist, y: 0, z: 23, grounded: true }, 0.05, PLATFORMS);
  };

  const tier1 = runJump(12, 3.2, 0.55);
  const tier2 = runJump(18, 4.5, 0.75);
  const tier3 = runJump(26, 6.5, 1.0);
  const tier4 = runJump(36, 9.0, 1.3);
  const tier5 = runJump(52, 12.0, 1.8);

  assert.equal(tier1.completed, true);
  assert.equal(tier1.reward, 40);
  assert.equal(tier2.reward, 60);
  assert.equal(tier3.reward, 85);
  assert.equal(tier4.reward, 120);
  assert.equal(tier5.reward, 160);
});

test('stepStuntJump ignores flying aircraft (heli and plane)', () => {
  for (const kind of ['heli', 'plane']) {
    const st = createStuntState();
    stepStuntJump(st, { kind, x: -158, y: 3.4, z: -169, grounded: true }, 0.05, PLATFORMS);
    stepStuntJump(st, { kind, x: -130, y: 15, z: -169, grounded: false }, 0.5, PLATFORMS);
    const land = stepStuntJump(st, { kind, x: -100, y: 0, z: -169, grounded: true }, 0.05, PLATFORMS);
    assert.equal(land.completed, false);
  }
});

test('stepStuntJump grace window catches fast cars launching right off the high lip of a ramp', () => {
  const st = createStuntState();
  // Frame 1: grounded on ramp
  stepStuntJump(st, { x: -146, y: 6.9, z: -169, grounded: true }, 0.05, PLATFORMS);
  // Frame 2: already 8m past ramp edge, airborne
  stepStuntJump(st, { x: -136, y: 7.4, z: -169, grounded: false }, 0.30, PLATFORMS);
  stepStuntJump(st, { x: -124, y: 5.5, z: -169, grounded: false }, 0.30, PLATFORMS);
  const res = stepStuntJump(st, { x: -112, y: 0, z: -169, grounded: true }, 0.05, PLATFORMS);
  assert.equal(res.completed, true);
  assert.ok(res.distance >= 20);
});

// === 3. DYNAMIC STREET EVENTS ===

test('STREET_EVENT_TYPES covers all 3 event types and all STREET_EVENT_SPOTS are on dry land clear of all 180 buildings', () => {
  assert.deepEqual(STREET_EVENT_TYPES, ['food_truck', 'golden_cat', 'dance_flashmob']);
  assert.ok(STREET_EVENT_SPOTS.length >= 16);
  for (const spot of STREET_EVENT_SPOTS) {
    assert.equal(isWaterPoint(spot.x, spot.z), false, `${spot.landmark} must be on land`);
    const col = resolveBuildingCollisions(spot.x, spot.z, 2.5, BUILDINGS, 0);
    assert.equal(col.hit, false, `${spot.landmark} (${spot.x},${spot.z}) must not collide with any building`);
  }
});

test('createStreetEventState and spawnStreetEvent generate valid events and avoid repeating lastType', () => {
  const st = createStreetEventState();
  assert.equal(st.activeEvent, null);
  assert.equal(st.completedCount, 0);

  for (const lastType of STREET_EVENT_TYPES) {
    const ev = spawnStreetEvent({ x: 0, z: 14 }, { lastType, rand: () => 0.42 });
    assert.notEqual(ev.type, lastType);
    assert.ok(ev.id.startsWith(`evt-${ev.type}-`));
    assert.ok(ev.title && ev.description && ev.emoji && ev.landmark && ev.districtName);
    assert.ok(ev.rewardCash >= 90 && ev.rewardCash <= 150);
    assert.ok(ev.timeLeft > 0 && ev.timeLeft === ev.timeLimitSec);
  }
});

test('stepStreetEvent completes food_truck and golden_cat on arrival and awards cash', () => {
  const truck = spawnStreetEvent({ x: 0, z: 14 }, { preferredType: 'food_truck', rand: () => 0.25 });
  const far = stepStreetEvent(truck, { px: truck.x + 30, pz: truck.z }, 2.0);
  assert.equal(far.status, 'active');
  assert.equal(far.completed, false);
  assert.equal(far.event.timeLeft, truck.timeLimitSec - 2.0);

  const doneTruck = stepStreetEvent(far.event, { px: truck.x + 2, pz: truck.z - 1 }, 0.5);
  assert.equal(doneTruck.status, 'completed');
  assert.equal(doneTruck.completed, true);
  assert.equal(doneTruck.event, null);
  assert.equal(doneTruck.rewardCash, 100);

  const cat = spawnStreetEvent({ x: 0, z: 14 }, { preferredType: 'golden_cat', rand: () => 0.65 });
  const doneCat = stepStreetEvent(cat, { px: cat.x, pz: cat.z }, 0.2);
  assert.equal(doneCat.completed, true);
  assert.equal(doneCat.rewardCash, 150);
});

test('stepStreetEvent tracks dance_flashmob progress over 4s and accelerates 2x with Boombox', () => {
  let ev = spawnStreetEvent({ x: 0, z: 14 }, { preferredType: 'dance_flashmob', rand: () => 0.5 });

  // 1s normal dancing -> 25% progress
  const r1 = stepStreetEvent(ev, { px: ev.x, pz: ev.z }, 1.0);
  assert.equal(r1.status, 'active');
  assert.equal(r1.completed, false);
  assert.equal(r1.progress, 0.25);
  ev = r1.event;

  // 1.5s with boombox active -> +3.0s progress -> reaches 4.0s -> completed!
  const r2 = stepStreetEvent(ev, { px: ev.x, pz: ev.z, boomboxActive: true }, 1.5);
  assert.equal(r2.status, 'completed');
  assert.equal(r2.completed, true);
  assert.equal(r2.rewardCash, 120);
  assert.equal(r2.event, null);
});

test('stepStreetEvent expires cleanly on timeout and returns idle for null event', () => {
  const idle = stepStreetEvent(null, { px: 0, pz: 0 }, 1);
  assert.equal(idle.status, 'idle');
  assert.equal(idle.completed, false);
  assert.equal(idle.expired, false);

  const ev = spawnStreetEvent({ x: 0, z: 14 }, { preferredType: 'food_truck', rand: () => 0.3 });
  const expired = stepStreetEvent({ ...ev, timeLeft: 1.0 }, { px: ev.x + 80, pz: ev.z }, 1.5);
  assert.equal(expired.status, 'expired');
  assert.equal(expired.expired, true);
  assert.equal(expired.completed, false);
  assert.equal(expired.event, null);
  assert.equal(expired.rewardCash, 0);
});

// === 4. MEOGRAM PHOTO POST FACTORY ===

test('createPhotoPost builds clean MeoGram posts across all filters with zero GTA/Vice/Leonida leaks', () => {
  assert.deepEqual(PHOTO_FILTERS, ['none', 'sunset', 'neon', 'retro']);
  const leakPattern = /\b(vice|leonida|gta)\b/i;

  for (const filter of PHOTO_FILTERS) {
    const post = createPhotoPost({
      districtName: 'Bãi Biển Mèo Vàng',
      filter,
      imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      timeLabel: '🌅 Hoàng hôn',
      nowMs: 1700000000000,
    });
    assert.equal(post.districtName, 'Bãi Biển Mèo Vàng');
    assert.equal(post.filter, filter);
    assert.ok(post.filterLabel.length > 0);
    assert.equal(post.imageDataUrl, 'data:image/png;base64,iVBORw0KGgo=');
    assert.equal(post.timeLabel, '🌅 Hoàng hôn');
    assert.ok(post.caption.includes('Bãi Biển Mèo Vàng'));
    assert.ok(post.id.startsWith('photo-'));
    assert.equal(leakPattern.test(JSON.stringify(post)), false, `leak in photo post for ${filter}`);
  }

  // Unknown filter safely falls back to 'none'
  const fallback = createPhotoPost({ filter: 'invalid-filter' });
  assert.equal(fallback.filter, 'none');
  assert.equal(fallback.districtName, 'Trung Tâm Mèowami');

  // Unsafe / non-image data URLs are stripped
  assert.equal(createPhotoPost({ imageDataUrl: 'javascript:alert(1)' }).imageDataUrl, '');
  assert.equal(createPhotoPost({ imageDataUrl: 'data:text/html;base64,PHNjcmlwdD4=' }).imageDataUrl, '');
});

test('hotel stairs (isHotelStair) never count as stunt jump ramps', () => {
  const stair = HOTEL_PLATFORMS[0];
  const st = createStuntState();
  stepStuntJump(st, { x: (stair.minX + stair.maxX) / 2, y: 3.0, z: (stair.minZ + stair.maxZ) / 2, grounded: true }, 0.05, PLATFORMS);
  stepStuntJump(st, { x: stair.maxX + 6, y: 5.5, z: stair.maxZ + 6, grounded: false }, 0.4, PLATFORMS);
  const landed = stepStuntJump(st, { x: stair.maxX + 18, y: 0, z: stair.maxZ + 18, grounded: true }, 0.05, PLATFORMS);
  assert.equal(landed.completed, false);
  assert.equal(landed.reward, 0);
});

test('golden_cat street event flees away when player approaches within 18m while staying in bounds', () => {
  const evt = spawnStreetEvent({ x: 56, z: 56 }, { preferredType: 'golden_cat' });
  assert.equal(evt.type, 'golden_cat');
  // Place player 10m west of the cat (outside pickup radius 7m, inside flee radius 18m)
  const res = stepStreetEvent(evt, { px: evt.x - 10, pz: evt.z }, 0.05);
  assert.equal(res.fleeing, true);
  assert.ok(res.event);
  assert.ok(res.event.x !== evt.x || res.event.z !== evt.z, 'golden cat should move when approached');
  assert.ok(res.distance >= 9.5, 'golden cat should move away from nearby player');
});

// === 5. STADIUM SOCCER MINI-GAME ===

test('SOCCER_PITCH, createSoccerState, and stepSoccerBall handle kicks, bounces, and scoring goals', () => {
  let state = createSoccerState();
  assert.equal(state.x, SOCCER_PITCH.cx);
  assert.equal(state.z, SOCCER_PITCH.cz);
  assert.equal(state.goals, 0);

  // Player runs eastward through center into the ball -> kicks ball eastward
  const kickRes = stepSoccerBall(
    state,
    [{ x: SOCCER_PITCH.cx - 0.5, z: SOCCER_PITCH.cz, vx: 6, vz: 0, radius: 0.78 }],
    0.016,
  );
  assert.equal(kickRes.kicked, true);
  assert.equal(kickRes.scored, false);
  assert.ok(kickRes.state.vx > 8);
  state = kickRes.state;

  // Ball bounces off northern sideline (minZ)
  const topBounce = stepSoccerBall(
    { ...state, x: SOCCER_PITCH.cx, z: SOCCER_PITCH.minZ + 0.2, vx: 0, vz: -12 },
    [],
    0.02,
  );
  assert.ok(topBounce.state.vz > 0, 'sideline should deflect ball back onto pitch');
  assert.ok(topBounce.state.z >= SOCCER_PITCH.minZ + SOCCER_PITCH.radius);

  // Ball crosses east goal mouth -> scores +50 cash, increments goals, resets ball & sets celebrateTimer
  const goalRes = stepSoccerBall(
    { ...state, x: SOCCER_PITCH.maxX - 0.2, z: SOCCER_PITCH.cz, vx: 15, vz: 0 },
    [],
    0.02,
  );
  assert.equal(goalRes.scored, true);
  assert.equal(goalRes.side, 'east');
  assert.equal(goalRes.goals, 1);
  assert.equal(goalRes.rewardCash, 50);
  assert.equal(goalRes.state.x, SOCCER_PITCH.cx);
  assert.equal(goalRes.state.z, SOCCER_PITCH.cz);
  assert.ok(goalRes.state.celebrateTimer > 1.0);
});

