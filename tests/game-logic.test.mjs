import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, applyHit, respawn, impactDamage, crossedMilestones,
  comboMultiplier, normalizeRewards, RULES, TOOLS,
} from '../js/game-logic.js?v=116';
import { cleanSettings, fromV2Settings, DEFAULT_SETTINGS, DEFAULT_REWARDS } from '../js/defaults.js?v=116';

const noCrit = () => 0.99;
const alwaysCrit = () => 0;

test('a hit lowers HP and raises score', () => {
  const { state, result } = applyHit(createState(), { base: 10, now: 0, rand: noCrit });
  assert.equal(result.damage, 10);
  assert.equal(state.hp, RULES.maxHp - 10);
  assert.equal(state.score, 10);
  assert.equal(result.ko, false);
});

test('head hits do 1.5x, crits do 2x', () => {
  const head = applyHit(createState(), { base: 10, part: 'head', now: 0, rand: noCrit });
  assert.equal(head.result.damage, 15);
  const crit = applyHit(createState(), { base: 10, part: 'head', now: 0, rand: alwaysCrit });
  assert.equal(crit.result.damage, 30);
  assert.equal(crit.result.crit, true);
});

test('combo grows inside the window and resets outside it', () => {
  let s = createState({ maxHp: 1000 });
  ({ state: s } = applyHit(s, { base: 10, now: 0, rand: noCrit }));
  ({ state: s } = applyHit(s, { base: 10, now: 500, rand: noCrit }));
  assert.equal(s.combo, 2);
  assert.equal(s.score, 10 + 11); // second hit gets +10%
  ({ state: s } = applyHit(s, { base: 10, now: 500 + RULES.comboWindowMs + 1, rand: noCrit }));
  assert.equal(s.combo, 1);
});

test('combo multiplier is capped', () => {
  assert.equal(comboMultiplier(1), 1);
  assert.equal(comboMultiplier(100), 1 + RULES.comboMaxBonus);
});

test('HP never goes below 0, K.O. blocks more damage, respawn refills HP but keeps score', () => {
  let s = createState({ maxHp: 15 });
  let r;
  ({ state: s, result: r } = applyHit(s, { base: 100, now: 0, rand: noCrit }));
  assert.equal(s.hp, 0);
  assert.equal(r.ko, true);
  assert.equal(s.phase, 'ko');
  assert.equal(s.kos, 1);
  const score = s.score;
  ({ state: s, result: r } = applyHit(s, { base: 10, now: 10, rand: noCrit }));
  assert.equal(r.damage, 0);
  assert.equal(s.score, score);
  s = respawn(s);
  assert.equal(s.hp, 15);
  assert.equal(s.phase, 'alive');
  assert.equal(s.score, score);
});

test('impact damage needs real speed and is capped', () => {
  assert.equal(impactDamage(2), 0);
  assert.equal(impactDamage(RULES.impactMinSpeed), 0);
  assert.ok(impactDamage(12) > 0);
  assert.equal(impactDamage(1000), RULES.impactMaxDamage);
  assert.equal(impactDamage(NaN), 0);
});

test('one-time milestone fires exactly when crossed', () => {
  const rewards = [{ id: 'a', score: 100 }];
  assert.deepEqual(crossedMilestones(0, 99, rewards), []);
  assert.equal(crossedMilestones(90, 100, rewards).length, 1);
  assert.equal(crossedMilestones(100, 150, rewards).length, 0);
});

test('repeating milestone fires every N points, capped per hit', () => {
  const rewards = [{ id: 'b', score: 100, repeatEvery: 50 }];
  assert.deepEqual(crossedMilestones(0, 99, rewards), []);
  assert.deepEqual(crossedMilestones(90, 160, rewards).map((m) => m.at), [100, 150]);
  assert.deepEqual(crossedMilestones(150, 199, rewards), []);
  assert.deepEqual(crossedMilestones(150, 200, rewards).map((m) => m.at), [200]);
  assert.equal(crossedMilestones(0, 100000, rewards).length, RULES.maxRepeatsPerHit);
});

test('milestones from several rewards come out sorted', () => {
  const rewards = [{ id: 'x', score: 300 }, { id: 'y', score: 100 }];
  assert.deepEqual(crossedMilestones(0, 400, rewards).map((m) => m.reward.id), ['y', 'x']);
});

test('restarting the score lets milestones fire again', () => {
  const rewards = [{ id: 'a', score: 100 }];
  assert.equal(crossedMilestones(0, 120, rewards).length, 1);
  assert.equal(crossedMilestones(0, 120, rewards).length, 1); // after a reset, prev is 0 again
});

test('normalizeRewards cleans junk input', () => {
  const out = normalizeRewards([
    { id: 'ok', score: '200', title: 'Boba', style: 'night' },
    { id: 'bad', score: 0 },
    { id: 'neg', score: -5 },
    { score: 50.7, repeatEvery: -3, style: 'nope' },
    null,
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].score, 50);
  assert.equal(out[0].repeatEvery, 0);
  assert.equal(out[0].style, 'day');
  assert.equal(out[0].title, 'Phần thưởng!');
  assert.equal(out[1].style, 'night');
  assert.deepEqual(normalizeRewards('nope'), []);
});

test('old reward styles from v1 saves fall back to the crayon day card', () => {
  const out = normalizeRewards(['meme', 'boomer', 'deepfried'].map((style, i) => ({ id: String(i), score: 10 + i, title: 'x', style })));
  assert.deepEqual(out.map((r) => r.style), ['day', 'day', 'day']);
});

test('default rewards are valid and use only the crayon styles', () => {
  const out = normalizeRewards(DEFAULT_REWARDS);
  assert.equal(out.length, 3);
  for (const r of DEFAULT_REWARDS) assert.ok(['day', 'night'].includes(r.style), r.id);

  assert.deepEqual(out.map((r) => r.score), [300, 600, 1000]);

  const [at300, at600, at1000] = out;
  assert.equal(at300.title, '+1 Hắt sáng của meo');
  assert.equal(at300.message, 'Hắt sáng siêu xịn cho meo');
  assert.equal(at300.imageSrc, 'assets/hat-sang.png');

  assert.equal(at600.title, '+1 Đèn của meo');
  assert.equal(at600.message, 'Có đèn chụp ảnh siêu đẹp');
  assert.equal(at600.imageSrc, 'assets/den-meo.png');

  assert.equal(at1000.title, 'Văn ngu vãi');
  assert.equal(at1000.message, '');
  assert.equal(at1000.videoSrc, 'assets/prize-1000.mp4');
});

test('normalizeRewards preserves bundled media paths and videoKey', () => {
  const [a, b] = normalizeRewards([
    { id: 'img', score: 100, title: 'Img', imageSrc: 'assets/hat-sang.png' },
    { id: 'vid', score: 200, title: 'Vid', videoSrc: 'assets/prize-1000.mp4', videoKey: 'b_123' },
  ]);
  assert.equal(a.imageSrc, 'assets/hat-sang.png');
  assert.equal(a.videoSrc, null);
  assert.equal(a.videoKey, null);
  assert.equal(b.videoSrc, 'assets/prize-1000.mp4');
  assert.equal(b.videoKey, 'b_123');
});

test('tools: the flip-flop is gone, the lamp is in, keys are 1-5 and unique', () => {
  assert.equal(TOOLS.slap, undefined);
  assert.ok(TOOLS.lamp.damage > 0);
  const keys = Object.values(TOOLS).map((t) => t.key);
  assert.deepEqual([...keys].sort(), ['1', '2', '3', '4', '5']);
});

test('cleanSettings drops removed skins, arenas and the voice option', () => {
  const old = { skin: 'boss', background: 'sunset', voice: true, victimName: 'My Friend', maxHp: 250, sound: false };
  const s = cleanSettings(old, { skins: ['hocsinh', 'dino'], backgrounds: ['day', 'night'] });
  assert.equal(s.skin, DEFAULT_SETTINGS.skin);
  assert.equal(s.background, DEFAULT_SETTINGS.background);
  assert.equal(s.maxHp, 250);
  assert.equal(s.sound, false);
  assert.equal('voice' in s, false);
  assert.equal('victimName' in s, false);
  const kept = cleanSettings({ skin: 'dino', background: 'night' }, { skins: ['hocsinh', 'dino'], backgrounds: ['day', 'night'] });
  assert.equal(kept.skin, 'dino');
  assert.equal(kept.background, 'night');
  assert.equal(cleanSettings(null, { skins: ['bale'], backgrounds: ['day'] }).skin, 'bale');
});

test('ballet is the default outfit, also for players who saved v2 settings', () => {
  assert.equal(DEFAULT_SETTINGS.skin, 'bale');
  const v2 = { skin: 'hocsinh', background: 'night', maxHp: 500, sound: false };
  const s = cleanSettings(fromV2Settings(v2), { skins: ['hocsinh', 'bale'], backgrounds: ['day', 'night'] });
  assert.equal(s.skin, 'bale');
  assert.deepEqual([s.background, s.maxHp, s.sound], ['night', 500, false]);
  assert.equal(fromV2Settings(null), null);
});

test('bruises: hits close together stack and darken, far hits make new ones, list is capped', async () => {
  const { addBruise, bruiseColor } = await import('../js/bruises.js?v=116');
  let list = addBruise([], { x: 0, y: 0, power: 0.8, now: 0 });
  assert.equal(list.length, 1);
  const first = list[0].level;
  list = addBruise(list, { x: 0.05, y: 0.02, power: 0.8, now: 100 });
  assert.equal(list.length, 1, 'a nearby hit stacks onto the same bruise');
  assert.ok(list[0].level > first, 'stacked hits make it worse');
  list = addBruise(list, { x: 0.35, y: -0.3, power: 1, now: 200 });
  assert.equal(list.length, 2, 'a far hit makes a new bruise');
  for (let i = 0; i < 30; i++) list = addBruise(list, { x: (i % 6) * 0.2 - 0.5, y: Math.floor(i / 6) * 0.2 - 0.5, power: 1, now: i });
  assert.ok(list.length <= 10, 'bruise count is capped');
  for (let i = 0; i < 20; i++) list = addBruise(list, { x: 0, y: 0, power: 1, now: 0 });
  assert.ok(list.every((b) => b.level <= 1), 'level never goes past 1');
  // fresh is red, old is purple-blue
  const [r0, , b0] = bruiseColor(0);
  const [r1, , b1] = bruiseColor(5000);
  assert.ok(r0 > b0 && b1 > r1, 'bruises go from red to blue-purple');
});

test('red backdrop key: removes the cloth at the edge, keeps skin, keeps red lips in the middle', async () => {
  const { keyRedBackdrop } = await import('../js/face.js?v=116');
  const w = 20, h = 20;
  const px = (x, y, rgb) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) d.set([...rgb, 255], i * 4); keyRedBackdrop(d, w, h); return d[(y * w + x) * 4 + 3]; };
  assert.equal(px(0, 10, [225, 30, 35]), 0, 'red cloth at the edge is removed');
  assert.equal(px(0, 10, [225, 165, 135]), 255, 'skin at the edge stays');
  assert.equal(px(10, 10, [225, 30, 35]), 255, 'red in the middle (lips) is never touched');
  const half = px(0, 10, [230, 105, 100]); // in-between redness: partly transparent, not a hard cut
  assert.ok(half > 0 && half < 255, `soft edge, got alpha ${half}`);
});

test('morph: delaunay covers a square with two triangles, fit puts the face oval on the ellipse', async () => {
  const { delaunay, meshPoints, fitToEllipse, FACE_OVAL } = await import('../js/morph.js?v=116');
  const tris = delaunay([[0, 0], [10, 0], [10, 10], [0, 10]]);
  assert.equal(tris.length, 2);
  // fake landmarks: 478 points on a circle, so every FACE_OVAL index lies on it
  const lm = Array.from({ length: 478 }, (_, i) => {
    const a = (i / 478) * Math.PI * 2;
    return [0.5 + Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.25];
  });
  const pts = meshPoints(lm, 100, 100);
  assert.ok(pts.length > lm.length, 'adds rings around the face');
  const dst = fitToEllipse(pts, lm.length, { ox: 50, oy: 60, rx: 40, ry: 50, fill: 0.8 });
  for (const i of FACE_OVAL) {
    const [x, y] = dst[i];
    const r = Math.hypot((x - 50) / 40, (y - 60) / 50);
    assert.ok(Math.abs(r - 0.8) < 0.02, `oval point ${i} at ${r.toFixed(3)} of the head`);
  }
});

test('morph: the ear stretch keeps the face outline and the hair, and pushes the ears out', async () => {
  const { meshPoints, fitToEllipse, FACE_OVAL } = await import('../js/morph.js?v=116');
  const lm = Array.from({ length: 478 }, (_, i) => {
    const a = (i / 478) * Math.PI * 2;
    return [0.5 + Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.25];
  });
  const pts = meshPoints(lm, 100, 100);
  const box = { ox: 50, oy: 60, rx: 40, ry: 50, fill: 0.8 };
  const plain = fitToEllipse(pts, lm.length, box);
  const ears = fitToEllipse(pts, lm.length, { ...box, earStretch: 2.6 });
  for (const i of FACE_OVAL) assert.ok(Math.hypot(plain[i][0] - ears[i][0], plain[i][1] - ears[i][1]) < 0.5);
  const outer = pts.map((_, i) => i).slice(lm.length);
  const side = outer.reduce((a, i) => (pts[i][0] > pts[a][0] ? i : a)); // outer point beside the face (ear height)
  const top = outer.reduce((a, i) => (pts[i][1] < pts[a][1] ? i : a)); // outer point above the face (hair)
  const d = (p) => Math.hypot(p[0] - 50, p[1] - 60);
  assert.ok(d(ears[side]) > d(plain[side]) * 1.3, 'ears move further out');
  assert.ok(Math.abs(d(ears[top]) - d(plain[top])) < 0.5, 'hair on top keeps its place');
});

test('morph: the forehead option pulls only the top of the face in, so the hairline meets the head', async () => {
  const { meshPoints, fitToEllipse, FACE_OVAL } = await import('../js/morph.js?v=116');
  const lm = Array.from({ length: 478 }, (_, i) => {
    const a = (i / 478) * Math.PI * 2;
    return [0.5 + Math.cos(a) * 0.2, 0.5 + Math.sin(a) * 0.25];
  });
  const pts = meshPoints(lm, 100, 100);
  const box = { ox: 50, oy: 50, rx: 40, ry: 50, fill: 1 };
  const plain = fitToEllipse(pts, lm.length, box);
  const fit = fitToEllipse(pts, lm.length, { ...box, forehead: 1.13 });
  const top = FACE_OVAL.reduce((a, i) => (pts[i][1] < pts[a][1] ? i : a));
  const low = FACE_OVAL.reduce((a, i) => (pts[i][1] > pts[a][1] ? i : a));
  assert.ok(Math.abs(fit[top][1] - 50) < Math.abs(plain[top][1] - 50) * 0.92, 'top of the outline moves in');
  assert.ok(Math.abs(fit[low][1] - plain[low][1]) < 0.5, 'chin stays on the head edge');
});
