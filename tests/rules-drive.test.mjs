// Driving, walking, the camera and walls, as a player feels them. V_128: what nothing noticed when it broke (tools/mutate.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../js/world3d-logic.js?v=135';

const near = (a, b, d = 1e-6, why = '') => assert.ok(Math.abs(a - b) <= d, `${why} ${a} is not ${b}`);
const DT = 1 / 60;
const drive = (car, input, s, buildings = []) => { let c = { x: 0, z: 40, yaw: 0, speed: 0, maxSpeed: 26, accel: 22, ...car }; for (let i = 0; i < Math.round(s / DT); i++) c = { ...c, ...W.moveVehicle(c, input, DT, buildings) }; return c; };
const once = (car, input, buildings = []) => W.moveVehicle({ x: 0, z: 40, yaw: 0, speed: 0, maxSpeed: 26, accel: 22, ...car }, input, DT, buildings);

test('let go of everything and it rolls out: a car first, then a boat, a plane last, and none rolls backwards', () => {
  const after = (kind, speed = 14) => once({ kind, speed, x: 30, z: 40, ...(kind === 'plane' ? { y: 40 } : {}) }, {}).speed;
  near(14 - after('car'), 14 * DT); near(14 - after('boat'), 8 * DT); near(14 - after('plane'), 5 * DT); near(after('car', -8), -8 + 14 * DT); assert.equal(after('car', 0.1), 0); assert.equal(after('car', -0.1), 0);
  assert.equal(drive({ speed: 10 }, {}, 2).speed, 0); near(once({ speed: 10 }, { throttle: -0.05 }).speed, 10 - 14 * DT, 1e-9, 'a finger that hardly touches is no brake:');
});

test('the hand brake stops a car in half the way, also in reverse, and turns it tighter; nothing in the air has one', () => {
  near(once({ speed: 14 }, { handbrake: true }).speed, 14 - (14 + 34) * DT); near(once({ speed: -8 }, { handbrake: true }).speed, -8 + 48 * DT); assert.equal(once({ speed: 0.3 }, { handbrake: true }).speed, 0);
  for (const kind of ['heli', 'plane']) near(once({ kind, y: 30, speed: 14 }, { handbrake: true }).speed, once({ kind, y: 30, speed: 14 }, {}).speed); near(once({ speed: 14 }, { steer: 1, handbrake: true }).yaw / once({ speed: 14 - 34 * DT }, { steer: 1 }).yaw, 1.35, 1e-6);
});

test('a drift costs a little speed, turns more, and holds on until the car is slow', () => {
  const straight = once({ speed: 14 }, { throttle: 1 }); const slide = once({ speed: 14 }, { throttle: 1, drift: true }); assert.equal(slide.drifting, true); near(slide.speed / straight.speed, 0.985); assert.ok(once({ speed: 14 }, { throttle: 1, drift: true, steer: 1 }).yaw > 1.6 * once({ speed: 14 }, { throttle: 1, steer: 1 }).yaw);
  assert.equal(once({ speed: 5 }, { drift: true }).drifting, false); assert.equal(once({ speed: 5, drifting: true }, { drift: true }).drifting, true); assert.equal(once({ speed: 2.9, drifting: true }, { drift: true }).drifting, false); assert.equal(once({ speed: 14, kind: 'boat', x: 30 }, { drift: true }).drifting, false);
  const swing = once({ speed: 14 }, { drift: true, throttle: -1, steer: 1 }); assert.equal(swing.swing, true); assert.ok(swing.speed < 14); assert.ok(swing.yaw > once({ speed: swing.speed }, { drift: true, throttle: 1, steer: 1 }).yaw); const slow = once({ speed: 6.5 }, { drift: true, throttle: -1, steer: 1 }); assert.ok(slow.yaw / once({ speed: 6.5 }, { steer: 1 }).yaw > 2, 'it swings round at low speed too');
});

test('boost: only with enough in the tank, faster, without the pedal too, and gone when the tank is', () => {
  const b = (nitro, more, input) => once({ speed: 20, nitro, ...more }, { nitro: true, throttle: 1, ...input }); assert.equal(b(16).boosting, true); assert.equal(b(14).boosting, false); assert.equal(b(5, { boosting: true }).boosting, true); assert.equal(b(0.5, { boosting: true }).boosting, false); assert.equal(b(100, { speed: 0 }, { throttle: 0 }).boosting, false, 'standing with no pedal'); assert.equal(b(100, { speed: 0 }).boosting, true, 'from a standing start'); assert.equal(b(100, {}, { throttle: 0 }).boosting, true, 'rolling'); near(b(50).nitro, 50 - 28 * DT); near(once({ nitro: 50 }, {}).nitro, 50 + 12 * DT); near(once({ nitro: 50, speed: 14 }, { drift: true }).nitro, 50 + 24 * DT);
  near(b(100, {}, { throttle: 0 }).speed, 20 + 22 * 1.8 * 0.65 * DT); near(drive({ nitro: 100 }, { throttle: 1, nitro: true }, 2.5).speed, 26 * 1.45, 0.01); near(drive({}, { throttle: 1 }, 4).speed, 26); near(drive({}, { throttle: 1, boost: true }, 4).speed, 26 * 1.28); near(drive({}, { throttle: 1, boost: true, nitro: false }, 4).speed, 26, 1e-6, 'the new tank wins over the old key:'); near(drive({}, { throttle: -1 }, 4).speed, -26 * 0.45);
  const tail = once({ speed: 37, nitro: 0 }, { throttle: 1 }).speed; assert.ok(tail < 37 && tail > 36, `${tail}: no wall when the tank is empty`);
});

test('a helicopter on the ground slides to a stop; a plane needs speed to turn and to leave the ground', () => {
  near(once({ kind: 'heli', speed: 10 }, {}).speed, (10 - 14 * DT) * 0.85); near(once({ kind: 'heli', y: 20, speed: 10 }, {}).speed, 10 - 14 * DT); assert.ok(once({ kind: 'heli' }, { climb: 1 }).y > 0.2); near(drive({ kind: 'heli', y: 53 }, { climb: 1 }, 2).y, 54); assert.equal(drive({ kind: 'heli', y: 2 }, { climb: -1 }, 2).y, 0); assert.ok(once({ kind: 'heli', y: 20 }, { steer: 1 }).yaw > 0, 'it turns where it hangs');
  assert.equal(once({ kind: 'plane', speed: 1.5 }, { steer: 1 }).yaw, 0); assert.ok(once({ kind: 'plane', speed: 10 }, { steer: 1 }).yaw > 0); assert.equal(once({ kind: 'plane', speed: 10 }, { climb: 1 }).y, 0); assert.ok(once({ kind: 'plane', speed: 14 }, { climb: 1 }).y > 0.2); assert.ok(once({ kind: 'plane', speed: 5, y: 3 }, { climb: 1 }).y > 3); near(drive({ kind: 'plane', speed: 20, y: 61 }, { climb: 1, throttle: 1 }, 1).y, 62);
});

test('a boat stays on the water, slides along the shore and says that it touched it; an airboat may go on', () => {
  const edge = W.WORLD.oceanStartX - 2; const wet = { kind: 'boat', x: edge + 0.05, z: 40, speed: 12 }; const r = once({ ...wet, yaw: -Math.PI / 2 }, { throttle: 1 }); near(r.x, edge); assert.ok(r.speed < 12 && r.hitWall !== undefined && (r.hitWall || r.scrape), 'it felt the shore'); const along = drive({ ...wet, yaw: -0.6 }, { throttle: 1 }, 1); assert.ok(along.x >= edge - 1e-6 && along.z > 42, 'along it, not stuck'); assert.ok(once({ ...wet, airboat: true, yaw: -Math.PI / 2 }, { throttle: 1 }).x < edge);
  const free = once({ ...wet, x: edge + 30, yaw: 0 }, {}); assert.equal(Boolean(free.hitWall || free.scrape), false);
  let shore = null; for (let z = W.WORLD.minZ + 5; z < W.WORLD.maxZ - 5 && !shore; z += 2) for (let x = W.WORLD.oceanStartX + 6; x < W.WORLD.oceanMaxX - 6; x += 1) if (W.isWaterPoint(x, z) && !W.isWaterPoint(x + 1, z)) { shore = { x, z }; break; }
  if (shore) { let c = { kind: 'boat', maxSpeed: 26, accel: 22, x: shore.x, z: shore.z, yaw: Math.PI / 2, speed: 14 }; let touched = false; for (let i = 0; i < 90; i++) { c = { ...c, ...W.moveVehicle(c, { throttle: 1 }, DT, []) }; touched ||= Boolean(c.hitWall || c.scrape); assert.ok(W.isWaterPoint(c.x, c.z), `on land at ${c.x}, ${c.z}`); } assert.ok(touched); }
});

test('a motorbike fits where a car does not', () => {
  const gate = [{ id: 'l', x: -6, z: 60, w: 9, d: 6, h: 9 }, { id: 'r', x: 6, z: 60, w: 9, d: 6, h: 9 }]; assert.ok(drive({ kind: 'bike', speed: 15 }, { throttle: 1 }, 2, gate).z > 66); assert.ok(drive({ kind: 'car', speed: 15 }, { throttle: 1 }, 2, gate).z < 66);
});

test('up a kerb a car stays on it, over an edge it flies, falls and lands as hard as it fell', () => {
  assert.deepEqual(W.stepCarHeight({ y: 1 }, 1, DT), { y: 1, vy: 0, grounded: true, fall: 0 }); assert.equal(W.stepCarHeight({ y: 1 }, 1.01, DT).vy, 0, 'a crumb is no ramp'); const up = W.stepCarHeight({ y: 1 }, 1.1, DT); assert.ok(up.vy > 3 && up.grounded); assert.equal(up.y, 1.1); assert.equal(W.stepCarHeight({ y: 1.05 }, 1, DT).y, 1, 'down a small step it follows the ground'); const off = W.stepCarHeight({ y: 1, vy: 3 }, 1, DT); assert.equal(off.grounded, false); assert.ok(off.y > 1);
  // V_128: one landing in four (60 a second; more at 144) was not felt: the last frame ended less than 8 cm over the ground.
  for (const hz of [30, 60, 144]) for (let h = 0.6; h < 12; h += 0.07) { let c = { y: h, vy: 0 }; let t = 0; do { c = { ...c, ...W.stepCarHeight(c, 0, 1 / hz) }; t += 1 / hz; assert.ok(c.y >= 0 && t < 3); } while (!c.grounded); near(c.fall, Math.sqrt(2 * 23 * h), 1.2, `${hz} Hz from ${h}:`); assert.deepEqual([c.y, c.vy], [0, 0]); assert.equal(W.stepCarHeight(c, 0, 1 / hz).fall, 0, 'once'); }
});

test('on foot: the stick says how fast and where to, seen from the camera, and a wall is slid along', () => {
  const go = (input, p = {}, s = 1, buildings = []) => { let q = { x: 0, y: 0, z: 40, yaw: 0, ...p }; for (let i = 0; i < Math.round(s / DT); i++) q = W.stepPlayer(q, input, DT, buildings, []); return q; }; const R = W.PLAYER_RULES; const f = go({ forward: 1 }); assert.ok(f.z < 40 - R.walkSpeed * 0.8 && Math.abs(f.x) < 1e-6); near(Math.abs(f.yaw), Math.PI, 0.01); const r = go({ right: 1 }); assert.ok(r.x > R.walkSpeed * 0.8); near(r.yaw, Math.PI / 2, 0.01); const back = go({ forward: 1, cameraYaw: Math.PI }); assert.ok(back.z > 40 + R.walkSpeed * 0.8); const side = go({ right: 1, cameraYaw: Math.PI / 2 }); assert.ok(side.z < 40 - R.walkSpeed * 0.8);
  const slant = go({ forward: 1, right: 1 }); near(Math.hypot(slant.x, slant.z - 40), Math.hypot(f.x, f.z - 40), 1e-6, 'no faster on a slant:'); near(slant.x, 40 - slant.z, 1e-6); const soft = go({ forward: 0.3 }); assert.ok(40 - soft.z > 0.5 && 40 - soft.z < (40 - f.z) * 0.9, 'half a stick is a slow walk'); assert.ok(40 - go({ forward: 1, sprint: true }).z > (40 - f.z) * 1.3); near(40 - go({ forward: 1, speedMul: 2 }).z, 2 * (40 - f.z), 1e-6);
  const stop = go({}, { vx: 5, vz: 5 }, 0.5); assert.ok(stop.x < 1 && Math.hypot(stop.vx, stop.vz) < 0.1 && stop.moving === false); const air = go({}, { y: 8, vx: 5, vz: 0, grounded: false }, 0.2); assert.ok(air.vx > stop.vx + 1, 'in the air you keep more of it'); const high = (jumpMul) => { let q = { x: 0, y: 0, z: 40, yaw: 0, grounded: true }; let top = 0; for (let i = 0; i < 80; i++) { q = W.stepPlayer(q, { jump: i < 40, jumpMul }, DT, [], []); top = Math.max(top, q.y); } return top; }; assert.ok(high(1) > 1); assert.ok(high(1.5) > high(1) * 1.8);
  const wall = [{ id: 'w', x: 0, z: 30, w: 20, d: 6, h: 9 }]; const s = go({ forward: 1, right: 1 }, { z: 35 }, 1, wall); near(s.z, 33 + R.radius, 0.01); assert.ok(s.x > 3, 'along the wall');
});

test('walls: out of a box by the short way, from any side, from inside too, and over the roof is free', () => {
  const box = [{ id: 'b', x: 0, z: 40, w: 10, d: 8, h: 9 }]; const at = (x, z, y = 0, r = 1, list = box, o) => W.resolveBuildingCollisions(x, z, r, list, y, o); const xy = (q) => [q.x, q.z, q.hit];
  assert.deepEqual(xy(at(5.5, 40)), [6, 40, true]); assert.deepEqual(xy(at(-5.5, 40)), [-6, 40, true]); assert.deepEqual(xy(at(0, 44.5)), [0, 45, true]); assert.deepEqual(xy(at(0, 35.5)), [0, 35, true]); const c = at(5.5, 44.5); near(Math.hypot(c.x - 5, c.z - 44), 1); near(c.x - 5, c.z - 44); assert.deepEqual(xy(at(4, 40)), [6, 40, true]); assert.deepEqual(xy(at(-4, 40)), [-6, 40, true]); assert.deepEqual(xy(at(0, 43)), [0, 45, true]); assert.deepEqual(xy(at(0, 37)), [0, 35, true]); assert.equal(at(6.01, 40).hit, false); assert.equal(at(4, 40, 7.7).hit, true); assert.deepEqual(xy(at(4, 40, 7.9)), [4, 40, false], 'on the roof');
  const shop = { ...W.BUILDINGS.find((b) => b.enterable && !b.doorEnterable) }; assert.equal(at(shop.x, shop.z, 0, 0.7, [shop]).hit, false, 'you walk through a shop'); assert.equal(at(shop.x, shop.z, 0, 0.7, [shop], { solidEnterable: true }).hit, true, 'a car does not'); const inn = { ...W.BUILDINGS.find((b) => b.doorEnterable) }; assert.equal(at(inn.x, inn.z, 0, 0.7, [inn]).hit, true, 'a house with a door is solid');
});

test('the whole city has the same walls as its list of houses, read house by house', () => {
  let hits = 0; for (let i = 0; i < W.BUILDINGS.length; i += 3) { const b = W.BUILDINGS[i]; for (const [dx, dz] of [[b.w / 2 + 0.4, 0], [-b.w / 2 - 0.4, 0], [0, b.d / 2 + 0.4], [0, -b.d / 2 - 0.4]]) { const all = W.resolveBuildingCollisions(b.x + dx, b.z + dz, 0.72, W.BUILDINGS, 0, { solidEnterable: true }); assert.equal(all.hit, true, b.id); const [gx, gz] = [Math.abs(all.x - b.x) - b.w / 2, Math.abs(all.z - b.z) - b.d / 2]; assert.ok(Math.max(gx, gz) > 0.3, `${b.id}: still in the wall (${gx}, ${gz})`); hits++; } } assert.ok(hits > 250);
});

test('which shop you stand in and which door you stand at, in the whole city and in a short list', () => {
  const shops = W.BUILDINGS.filter((b) => b.enterable); for (const b of shops) for (const list of [W.BUILDINGS, shops, [{ ...W.BUILDINGS.find((x) => !x.enterable), x: b.x, z: b.z }, b]]) { assert.equal(W.findInteriorBuilding(b.x, b.z, 0, list)?.id, b.id); assert.equal(W.findInteriorBuilding(b.x + b.w / 2 - 0.1, b.z - b.d / 2 + 0.1, 0, list)?.id, b.id); for (const [dx, dz] of [[b.w / 2 + 0.2, 0], [-b.w / 2 - 0.2, 0], [0, b.d / 2 + 0.2], [0, -b.d / 2 - 0.2]]) assert.notEqual(W.findInteriorBuilding(b.x + dx, b.z + dz, 0, list)?.id, b.id); assert.equal(W.findInteriorBuilding(b.x, b.z, 6.5, list), null, 'on the roof'); }
  const doors = W.BUILDINGS.filter((b) => b.doorEnterable).slice(0, 40); const pt = (b) => W.getBuildingDoorPoint?.(b); if (pt(doors[0])) for (const b of doors) { const p = pt(b); assert.equal(W.findNearestDoorBuilding(p.x, p.z)?.id, b.id); assert.equal(W.findNearestDoorBuilding(p.x, p.z, 0, doors)?.id, b.id, 'in a short list too'); assert.equal(W.findNearestDoorBuilding(p.x, p.z, 5), null); assert.equal(W.findNearestDoorBuilding(p.x, p.z + 5.6, 0, [b]), null); assert.equal(W.findNearestDoorBuilding(p.x, p.z + 5.4, 0, [b])?.id, b.id); assert.equal(W.findNearestDoorBuilding(p.x, p.z, 0, [{ ...b, doorEnterable: false }]), null); }
});

test('angles go the short way round, also after many turns', () => {
  const same = (a, b) => near(Math.cos(a - b), 1, 1e-9, `${a} and ${b}:`); for (const a of [-3, -1, 0, 2, 3.1]) for (const d of [-3, -1, 0.5, 3]) for (const turns of [-1, 0]) { near(W.lerpAngle(a, a + d + turns * 0, 0.5), a + d / 2, 1e-9); same(W.lerpAngle(a, a + d + turns * 2 * Math.PI, 1), a + d); } near(W.lerpAngle(3, -3, 0.5), 3 + (2 * Math.PI - 6) / 2, 1e-9, 'over the back:'); assert.equal(W.lerpAngle(1, 2, 0), 1);
});

test('the arrow to a prize points at it, eight ways, and a locked one hides what it is', () => {
  const ways = ['➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️', '⬆️', '↗️']; ways.forEach((arrow, i) => { for (const off of [-20, 0, 20]) { const a = (i * 45 + off) * Math.PI / 180; assert.equal(W.compassArrow(Math.cos(a) * 9, Math.sin(a) * 9), arrow, `${i * 45 + off} degrees`); } }); assert.equal(W.compassArrow(1, 1), '🎯'); assert.notEqual(W.compassArrow(2, 0), '🎯');
  const prizes = W.createWorldPrizes(); const [p] = prizes; const h = W.getPrizeHints(p.x - 30, p.z, prizes); assert.deepEqual([h[0].dist, h[0].arrow, h[0].locked], [30, '➡️', false]); const locked = h.find((x) => x.locked); assert.ok(locked); assert.equal(locked.emoji, '🔒'); assert.notEqual(h[0].emoji, '🔒'); assert.equal(h[0].hint, p.hint); const lp = prizes.find((x) => x.index === locked.index); assert.equal(locked.hint, lp.lockedHint || lp.hint);
});

test('stars go one by one, the later ones faster, and the last leaves none', () => {
  const R = W.PLAYER_RULES; assert.deepEqual(W.stepWanted({ stars: 0, timer: 9 }, 1), { stars: 0, timer: 0 }); assert.deepEqual(W.stepWanted({ stars: 2, timer: 5 }, 1), { stars: 2, timer: 4 }); assert.deepEqual(W.stepWanted({ stars: 2, timer: 1 }, 1), { stars: 1, timer: R.wantedDecaySec * 0.6 }); assert.deepEqual(W.stepWanted({ stars: 1, timer: 0.5 }, 1), { stars: 0, timer: 0 });
});

test('the driver you throw out flies to the side, lands, gets up and walks off for good', () => {
  const car = { x: 10, y: 3, z: 40, yaw: 0, kind: 'car' }; let s = W.createEjectedDriver(car, 3); assert.ok(s.y >= 3.6 && s.vx > 4 && Math.abs(s.vz) < 1e-6); assert.ok(Math.abs(s.walkYaw - Math.PI / 2) <= 0.46, 'away from the car'); assert.notEqual(s.walkYaw, W.createEjectedDriver(car, 40).walkYaw); const from = { x: s.x, z: s.z }; const seen = []; let landed = null; let walkFrom = null; let t = 0;
  while (!s.done) { const was = s; s = W.stepEjectedDriver(s, DT, 0); t += DT; assert.ok(t < 20 && s.y >= 0 && s.y < 6); if (seen.at(-1) !== s.phase) seen.push(s.phase); if (s.phase !== 'tumble') assert.equal(s.y, 0); if (s.phase === 'tumble' && !landed && s.y === 0) landed = s; if (s.phase === 'walk') { walkFrom ||= was; near(Math.hypot(s.x - was.x, s.z - was.z), 3.4 * DT, 1e-6); assert.ok(s.opacity <= was.opacity || was.phase !== 'walk'); } } assert.deepEqual(seen, ['tumble', 'getUp', 'angry', 'walk', 'done']); assert.equal(s.opacity, 0); assert.ok(landed, 'on the ground before getting up'); assert.ok(s.x > walkFrom.x && walkFrom.x > from.x); near(W.stepEjectedDriver(W.createEjectedDriver(car, 1), 5, 0).t, 0.05);
  const north = W.createEjectedDriver({ ...car, yaw: Math.PI / 2 }, 3); assert.ok(north.vz < -4 && Math.abs(north.vx) < 1e-6); assert.ok(W.stepEjectedDriver(north, DT, 0).z < north.z);
});

test('the camera: how far, how high and how steep, on foot, in a car, in the air, in a room, in the water', () => {
  const c = (o) => W.computeCameraRig(o); const d = (o) => c(o).dist; assert.deepEqual([d(), d({ mode: 'wide' }), d({ mode: 'scenic' }), d({ mode: 'firstperson' }), d({ photoMode: true, photoDist: 5 })], [9, 12.2, 17, 0.25, 5]); assert.deepEqual([d({ vehicleKind: 'car' }), d({ vehicleKind: 'heli' }), d({ vehicleKind: 'plane' }), d({ vehicleKind: 'car', mode: 'scenic' })], [13.5, 18, 18, 24]); near(d({ vehicleKind: 'car', mode: 'wide' }), 13.5 * 1.32); assert.equal(d({ zoom: NaN }), 9); assert.equal(d({ zoom: 99 }), 9 * W.CAMERA_ZOOM.max); assert.equal(d({ zoom: 0 }), 9 * W.CAMERA_ZOOM.min); assert.equal(d({ indoors: true, zoom: 2 }), W.INDOOR_CAMERA.dist);
  const y = (o) => c(o).targetY; near(y({ focusY: 5 }), 7.3); near(y({ vehicleKind: 'car', focusY: 5 }), 7.2); near(y({ indoors: true }), 1.9); const sink = W.PLAYER_RULES.swimSinkY; near(y({ swimming: true }), 2.3 - sink * 0.6); near(y({ swimming: true, mode: 'firstperson' }), 2.3 - sink); near(y({ swimming: true, vehicleKind: 'boat' }), 2.2);
  const p = (o) => c({ pitch: 0.4, ...o }).pitch; near(p(), 0.4); near(p({ mode: 'wide' }), 0.48); near(p({ mode: 'scenic' }), 0.54); near(p({ mode: 'wide', pitch: 0.87 }), 0.88); near(p({ photoMode: true, mode: 'wide' }), 0.4); assert.ok(p({ indoors: true, pitch: 9 }) === W.INDOOR_CAMERA.maxPitch && p({ indoors: true, pitch: -9 }) === W.INDOOR_CAMERA.minPitch);
  const z = W.stepCameraZoom; assert.deepEqual(z(W.CAMERA_ZOOM.min, -1), { zoom: W.CAMERA_ZOOM.min, mode: 'firstperson' }); assert.deepEqual(z(W.CAMERA_ZOOM.min, 1, 'firstperson'), { zoom: W.CAMERA_ZOOM.min, mode: 'normal' }); assert.equal(z(1, -1, 'firstperson').mode, 'firstperson'); assert.equal(z(1, 0, 'firstperson').mode, 'firstperson'); assert.ok(z(1, 1).zoom > 1 && z(1, -1).zoom < 1); assert.equal(z(W.CAMERA_ZOOM.min, 0).mode, 'normal');
});

test('looking round: the mouse moves the view, a jump of a locked mouse does not, nonsense does nothing', () => {
  const L = W.LOOK_SENSITIVITY; const at = (o) => W.applyLookDelta({ yaw: 1, pitch: 0.3, ...o }); near(at({ dx: 10 }).yaw, 1 - 10 * L.dragYaw); near(at({ dy: 10 }).pitch, 0.3 + 10 * L.dragPitch); near(at({ dx: 10, dy: 10, locked: true }).yaw, 1 - 10 * L.lockYaw); near(at({ dy: 10, locked: true }).pitch, 0.3 + 10 * L.lockPitch); const big = L.maxLockDelta + 1; for (const o of [{ dx: big, dy: 3 }, { dx: 3, dy: big }]) assert.deepEqual(at({ ...o, locked: true }), { yaw: 1, pitch: 0.3 }); assert.notEqual(at({ dx: big, locked: true, checked: true }).yaw, 1); assert.notEqual(at({ dx: big }).yaw, 1); assert.deepEqual(at({ dx: NaN, dy: undefined }), { yaw: 1, pitch: 0.3 }); assert.ok(at({ dy: 1e5 }).pitch < 1.6 && at({ dy: -1e5 }).pitch > -1.6);
});

test('what stands between the camera and you fades, and only that', () => {
  const kind = Object.keys(W.VIEW_FADE)[0]; const f = W.VIEW_FADE[kind]; const y = (Math.max(f.y0, 0) + f.y1) / 2; const cell = W.PROP_CELL ?? null; const put = (list) => { const grid = W.buildPropGrid(list.map((s) => ({ kind, x: s.x, z: s.z, r: 0.5, ref: s }))); return grid; }; const on = { x: 5, z: 40, n: 'on' }; const off = { x: 5, z: 40 + f.r + 1, n: 'off' }; const grid = put([on, off]); if (!grid?.cells?.size) return; assert.ok(cell === null || cell > 0);
  const names = (a, b) => W.viewBlockingProps({ y, ...a }, { y, ...b }, grid).length; assert.equal(names({ x: 0, z: 40 }, { x: 10, z: 40 }), 1); assert.equal(names({ x: 10, z: 40 }, { x: 0, z: 40 }), 1, 'from the other side'); assert.equal(names({ x: 5, z: 36 }, { x: 5, z: 50 }), 2); assert.equal(names({ x: 0, z: 40 }, { x: 4 - f.r, z: 40 }), 0, 'behind you'); assert.equal(names({ x: 0, z: NaN }, { x: 10, z: 40 }), 0); assert.equal(names({ x: -300, z: 40 }, { x: 300, z: 40 }), 0, 'too long a line is left alone');
  assert.equal(W.segmentHitsCylinder(0, f.y1 + 5, 40, 10, f.y1 + 5, 40, 5, 40, 1, 0, f.y1), false, 'over it'); assert.equal(W.segmentHitsCylinder(0, 10, 40, 10, 0, 40, 9, 40, 0.5, 0, 2), true, 'down to it'); assert.equal(W.segmentHitsCylinder(0, 10, 40, 10, 0, 40, 1, 40, 0.5, 0, 2), false, 'above it there'); assert.equal(W.segmentHitsCylinder(5, 1, 40, 5, 1, 40, 5, 40.5, 1, 0, 2), true, 'a point in it');
});

test('seats in a car: the driver first, then the free one, nobody twice; which car has room for you', () => {
  const a = W.assignVehicleSeat; assert.deepEqual(a([], 'me', true), { ok: true, seatIndex: 0, seatsState: ['me', null] }); assert.deepEqual(a(null, 'me'), { ok: true, seatIndex: 1, seatsState: [null, 'me'] }); assert.deepEqual(a(['an', null], 'me', true).seatIndex, 1); assert.equal(a(['an', 'bo'], 'me', true).ok, false); assert.equal(a(['me', null], 'me').seatIndex, 0); assert.equal(a([null, null], null).ok, false); assert.deepEqual(W.releaseVehicleSeat(['an', 'me'], 'me'), { seatIndex: 1, seatsState: ['an', null] }); assert.deepEqual(W.releaseVehicleSeat(['an', null], null), { seatIndex: -1, seatsState: ['an', null] }); assert.deepEqual(W.releaseVehicleSeat(null, 'me'), { seatIndex: -1, seatsState: [] });
  const cars = [{ id: 'full', x: 1, z: 0, seatsState: ['an', 'bo'] }, { id: 'far', x: 4, z: 0, seatsState: ['an', null] }, { id: 'near', x: 3, z: 0, seatCount: 4 }, { id: 'one', x: 0.5, z: 0, seatCount: 1 }, { id: 'up', x: 0, z: 0, y: 9, seatCount: 4 }]; assert.equal(W.findNearestBoardableCar(0, 0, cars).id, 'near'); assert.equal(W.findNearestBoardableCar(0, 0, [...cars].reverse()).id, 'near'); const reach = W.PLAYER_RULES.enterCarRadius + 1.5; assert.equal(W.findNearestBoardableCar(0, 0, [{ x: reach - 0.1, z: 0, seatCount: 2 }])?.seatCount, 2); assert.equal(W.findNearestBoardableCar(0, 0, [{ x: reach + 0.1, z: 0, seatCount: 2 }]), null);
});

test('a slow device draws a smaller picture, a fast one gets it back, step by step', () => {
  const R = W.ADAPTIVE_RES; let s = { ratio: 1.5, maxRatio: 1.5, avgMs: 16, slowT: 0, fastT: 0 }; const run = (ms, sec) => { const seen = []; for (let t = 0; t < sec; t += ms / 1000) { s = W.stepAdaptiveRes(s, ms); if (s.changed) seen.push(s.ratio); } return seen; }; const down = run(R.slowMs + 15, R.slowHoldSec * 2 + 3); assert.ok(down.length >= 1 && down[0] === +(1.5 - R.step).toFixed(2)); const low = s.ratio; const up = run(R.fastMs - 3, R.fastHoldSec * 3 + 3); assert.ok(up.length >= 1 && up[0] === +(low + R.step).toFixed(2)); run(R.fastMs - 3, R.fastHoldSec * 30); assert.equal(s.ratio, 1.5); assert.deepEqual(run(R.fastMs - 3, R.fastHoldSec * 3), [], 'at the top it says nothing'); const kept = { ...s }; assert.equal(W.stepAdaptiveRes(s, R.ignoreMs + 1).avgMs, kept.avgMs, 'one long pause is not a slow device'); assert.equal(W.stepAdaptiveRes({ ...s, locked: true }, 90).avgMs, s.avgMs);
});
