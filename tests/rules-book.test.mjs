// What a player keeps: saves, goals, the garage; and what the bench says. V_128: what nothing noticed when it broke (tools/mutate.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/save-logic.js?v=129';
import * as B from '../js/world3d-progress-logic.js?v=129';
import * as G from '../js/world3d-garage-logic.js?v=129';
import * as F from '../js/perf-logic.js?v=129';

const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
const code = (data) => { const json = typeof data === 'string' ? data : JSON.stringify(data); return `${S.CODE_HEAD}.${S.checksum(json)}.${btoa(json)}`; };

test('a save code: one wrong letter anywhere is found, and a code of old still opens', () => {
  // The published values of FNV-1a: another sum would turn down every code in a player's notes.
  assert.equal(S.checksum(''), 0x811c9dc5.toString(36)); assert.equal(S.checksum('a'), 0xe40c292c.toString(36)); assert.equal(S.checksum('foobar'), 0xbf9cf968.toString(36));
  assert.equal(S.decodeSaveCode('VVC1.' + S.checksum('{"v":1,"t":5,"d":{"a":"1"}}') + '.eyJ2IjoxLCJ0Ijo1LCJkIjp7ImEiOiIxIn19').count, 1);
  const good = S.encodeSaveCode({ cash: '150', name: 'Mèo 🐱' }, 9); assert.deepEqual({ ...S.decodeSaveCode(good).entries }, { cash: '150', name: 'Mèo 🐱' }); assert.equal(S.decodeSaveCode(good).savedAt, 9);
  let slipped = 0; for (let i = 5; i < good.length; i++) { const c = good[i] === 'A' ? 'B' : 'A'; if (S.decodeSaveCode(good.slice(0, i) + c + good.slice(i + 1)).ok) slipped++; } assert.equal(slipped, 0);
});

test('what is no save code is told apart', () => {
  const why = (c) => S.decodeSaveCode(c).reason; assert.equal(why(''), 'empty'); assert.equal(why(null), 'empty'); assert.equal(why('x'.repeat(S.MAX_CODE_CHARS + 1)), 'size'); assert.notEqual(why('x'.repeat(S.MAX_CODE_CHARS)), 'size');
  for (const c of ['VVC1.a', 'VVC1.a.b.c', 'VVC2.a.b', 'VVC1..b', 'VVC1.a.', 'hello']) assert.equal(why(c), 'format', c);
  const d = { a: '1' }; assert.equal(S.decodeSaveCode(code({ v: 1, d })).ok, true); for (const bad of [null, 5, { d }, { v: 2, d }, { v: 1 }, { v: 1, d: null }, { v: 1, d: 'x' }, { v: 1, d: ['1'] }, { v: 1, d: { a: 1 } }, { v: 1, d: { 'a b': '1' } }, 'not json']) assert.equal(why(code(bad)), 'format', JSON.stringify(bad));
});

test('saving takes every entry of the game and no other', () => {
  const box = (o) => { const m = new Map(Object.entries(o)); return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
  const P = S.SAVE_PREFIX; const st = box({ [`${P}a`]: '1', other: '2', [`${P}b`]: '3', [`${P}bad`]: 7 }); assert.deepEqual(S.collectSave(st), { a: '1', b: '3' });
  assert.equal(S.applySave(st, { c: '9', d: '8' }), 2); assert.deepEqual(Object.fromEntries(st.m), { other: '2', [`${P}c`]: '9', [`${P}d`]: '8' });
});

test('does the browser keep the save: yes, no, or it cannot say', async () => {
  const ask = (storage) => S.requestPersist({ storage }); const yes = async () => true; const no = async () => false; assert.equal(await ask({ persist: no, persisted: yes }), 'persisted'); assert.equal(await ask({ persist: yes, persisted: no }), 'persisted'); assert.equal(await ask({ persist: yes }), 'persisted'); assert.equal(await ask({ persist: no, persisted: no }), 'not-granted');
  assert.equal(await ask({}), 'unsupported'); assert.equal(await ask({ persisted: yes }), 'unsupported'); assert.equal(await S.requestPersist({}), 'unsupported'); assert.equal(await ask({ persist() { throw new Error('no'); } }), 'unsupported');
});

// ---- the goal book ----
test('the book: a step pays once, two at a time when you jump over one, and says so', () => {
  const g = B.GOALS.find((x) => x.steps.length > 1 && !x.secret && B.noteStat(B.createProgress(), x.stat, 1e6).won.some((w) => w.goal === x)); let r = B.noteStat(B.createProgress(), g.stat, g.steps[1]); const mine = r.won.filter((w) => w.goal === g);
  assert.deepEqual(mine.map((w) => [w.step, w.cash, w.last]), [[0, g.cash[0], false], [1, g.cash[1], g.steps.length === 2]]); assert.equal(B.noteStat(r.p, g.stat, 1e-9).won.length, 0);
  r = B.noteStat(r.p, g.stat, 1e9); assert.equal(r.won.filter((w) => w.goal === g).at(-1).last, true); const v = B.goalView(r.p, g); assert.deepEqual([v.complete, v.ratio, v.cash, v.done, v.hidden, v.title], [true, 1, 0, g.steps.length, false, g.title || null]);
  assert.equal(B.wonText({ goal: g, step: 0, cash: 5, last: false }).title, `${g.icon} ${g.name} (1/${g.steps.length})`); assert.equal(B.wonText({ goal: { icon: 'i', name: 'n', steps: [1], title: 'Vua' }, step: 0, cash: 5, last: true }).title, 'i n');
  const say = (last, title) => B.wonText({ goal: { icon: 'i', name: 'n', steps: [1], title }, step: 0, cash: 5, last }).statsText; assert.equal(say(true, 'Vua'), '+💵 5 • Danh hiệu "Vua"'); assert.equal(say(false, 'Vua'), '+💵 5'); assert.equal(say(true), '+💵 5');
});

test('a goal under way: how far, what it pays next; a secret one says nothing until it is won', () => {
  const g = B.GOALS.find((x) => x.steps.length > 1 && !x.secret && B.noteStat(B.createProgress(), x.stat, 1e6).p.nums[x.stat]); const p = { ...B.createProgress(), nums: { [g.stat]: g.steps[0] / 4 } }; const v = B.goalView(p, g); near(v.ratio, 0.25); assert.deepEqual([v.done, v.complete, v.hidden, v.cash, v.name, v.icon], [0, false, false, g.cash[0], g.name, g.icon]);
  const s = B.GOALS.find((x) => x.secret); const h = B.goalView(B.createProgress(), s); assert.deepEqual([h.hidden, h.icon, h.name, h.note], [true, '❔', '???', s.hint]); const won = B.goalView({ ...B.createProgress(), steps: { [s.id]: 1 } }, s); assert.deepEqual([won.hidden, won.icon, won.name], [false, s.icon, s.name]);
  const list = B.GOALS.filter((x) => x.steps.length && B.noteStat(B.createProgress(), x.stat, 1).p.nums[x.stat]); const book = B.createProgress(); [0.2, 0.9, 0.5].forEach((k, i) => { const x = list.filter((y, j, a) => !y.secret && a.findIndex((q) => q.stat === y.stat) === j)[i]; book.nums[x.stat] = x.steps[0] * k; });
  const near3 = B.closestGoals(book, 99).map((x) => x.ratio); assert.ok(near3.length >= 3); assert.deepEqual(near3, [...near3].sort((a, b) => b - a)); near(near3[0], 0.9);
  assert.equal(B.bookScore({ ...B.createProgress(), steps: { [g.id]: 1, [s.id]: 99 } }).done, 1 + s.steps.length); assert.equal(B.bookScore(B.createProgress()).total, B.GOALS.reduce((n, x) => n + x.steps.length, 0));
});

test('the best of something is a record, not a sum; a saved book with junk opens', () => {
  const best = B.GOALS.map((g) => g.stat).find((st) => B.noteStat(B.noteStat(B.createProgress(), st, 5).p, st, 3).p.nums[st] === 5); assert.ok(best, 'there is one'); assert.equal(B.noteStat(B.noteStat(B.createProgress(), best, 5).p, best, 8).p.nums[best], 8);
  const p = B.createProgress(); for (const v of [0, -1, NaN, 'x']) assert.equal(B.noteStat(p, best, v).p, p); assert.equal(B.noteStat(p, 'no-such-thing', 1).p, p); assert.equal(B.statValue(p, 'no-such-thing'), 0);
  for (const j of [{ sets: null, nums: null, steps: null }, { sets: 'abc', nums: 'abc', steps: 'abc' }, { sets: 5, nums: 5, steps: 5 }, {}, null, 'x']) assert.deepEqual(B.cleanProgress(j), p);
  const t = B.GOALS.find((g) => g.title); const has = { ...p, steps: { [t.id]: t.steps.length } }; const wears = B.wearTitle(has, t.title); assert.equal(wears.title, t.title); assert.equal(B.wearTitle(wears, t.title).title, null, 'tap it again: off'); assert.equal(B.wearTitle(has, null), has); assert.equal(B.wearTitle(p, t.title), p);
});

// ---- the garage ----
test('the garage: one price, once; what you have already costs nothing and is not sold again', () => {
  const { id } = G.SALE[0]; const none = G.cleanGarage(null); const ask = (g, cash, act, value) => G.quote(g, cash, 0, { act, id, value }); const buy = ask(none, 1e9, 'buy'); assert.equal(buy.ok, true); assert.ok(buy.price > 0);
  assert.equal(ask(none, buy.price, 'buy').ok, true); assert.equal(ask(none, buy.price - 1, 'buy').why, 'cash'); assert.equal(ask(none, 1e9, 'tune', 'engine').why, 'none');
  const own = G.cleanGarage({ cars: [{ id, color: 'no-such', tune: 'no-such' }, { id }, null, { id: 'no-such' }], pick: id }); assert.deepEqual([...own.cars], [[id, { color: null, tune: null }]]); assert.equal(own.pick, id); const kept = { cars: [{ id, color: G.PAINTS[0].hex, tune: 'tank' }], pick: null }; assert.deepEqual(G.packGarage(G.cleanGarage(JSON.parse(JSON.stringify(kept)))), kept); assert.equal(G.cleanGarage({ cars: [], pick: id }).pick, null);
  assert.equal(ask(own, 1e9, 'buy').why, 'same'); assert.equal(ask(own, 1e9, 'tune', 'engine').ok, true); assert.equal(ask(own, 1e9, 'tune', 'no-such').why, 'none'); assert.equal(ask(own, 1e9, 'tune', null).why, 'same'); assert.equal(ask(own, 1e9, 'fly', 'engine').why, 'none'); assert.equal(ask(own, 1e9, 'paint', null).why, 'same');
  const red = { ...own, cars: new Map([[id, { color: 'x', tune: 'engine' }]]) }; assert.equal(ask(red, 1e9, 'paint', null).ok, true, 'back to its first colour'); assert.equal(ask(red, 1e9, 'tune', 'engine').why, 'same'); assert.equal(ask(red, 0, 'tune', 'tires').why, 'cash');
  const spec = G.tunedSpec(id); near(G.tunedSpec(id, 'engine').maxSpeed, spec.maxSpeed * 1.06); near(G.tunedSpec(id, 'tank').nitroUse, 0.65); assert.equal(G.tunedSpec('no-such'), null); assert.equal(G.saleSpec('no-such'), null); assert.equal(G.saleSpec(id).id, id);
  const b = G.bars(id); for (const v of Object.values(b)) assert.ok(v > 0 && v < 1, `${v}`); assert.ok(G.bars(id, 'engine').maxSpeed > b.maxSpeed); assert.ok(G.bars(id, 'tires').turnSpeed > b.turnSpeed);
});

// ---- the bench ----
test('the bench adds up: middle, slow end, draws, triangles, and only the frames it still has', () => {
  const st = F.createFrameStats(100); for (let i = 0; i < 40; i++) F.pushFrame(st, 1000, 900, 9999, 9e6); for (let i = 1; i <= 100; i++) F.pushFrame(st, i, i / 2, i === 50 ? 300 : 100, 2000); const s = F.summarize(st);
  assert.deepEqual([s.n, s.p50, s.p95, s.p99, s.cpuP50, s.cpuP95, s.callsAvg, s.callsMax, s.trisAvg, s.fps], [100, 50, 95, 99, 25, 47.5, 102, 300, 2000, 20]); near(s.low1Fps, 1000 / 99);
  const zero = F.createFrameStats(4); F.pushFrame(zero, 0); assert.deepEqual([F.summarize(zero).fps, F.summarize(zero).low1Fps, F.summarize(F.createFrameStats(4)).n], [0, 0, 0]); assert.equal(F.quantile([], 0.5), 0); assert.equal(F.quantile([1, 2, 3], 1), 3); assert.equal(F.quantile([1, 2, 3], 0), 1);
  assert.deepEqual([{ n: 59, p95: 1 }, { n: 60, p95: 20 }, { n: 60, p95: 20.2 }, null].map((x) => F.perfVerdict(x, F.PERF_BAR_COMPUTER)), ['short', 'pass', 'fail', 'short']);
});

test('the bench walks its road at one speed, looks where it goes, and stops at the end', () => {
  const [spawn, street] = F.BENCH_ROUTE; const a = F.benchPose(0); assert.deepEqual([a.x, a.z, a.yaw, a.done], [0, 14, 0, false]); near(a.camYaw, Math.PI); near(F.benchPose(spawn.dur / 2).camYaw, 2 * Math.PI); assert.equal(F.benchPose(spawn.dur - 0.01).id, 'spawn'); assert.equal(F.benchPose(spawn.dur).id, 'street');
  const v = 336 / street.dur; for (const [m, x, z, yaw] of [[28, 0, -28, Math.PI], [112 + 28, 28, -112, Math.PI / 2], [224 + 56, 112, -56, 0]]) { const p = F.benchPose(spawn.dur + m / v); near(p.x, x); near(p.z, z); near(p.yaw, yaw); near(p.camYaw, yaw + Math.PI); }
  const end = F.benchPose(F.BENCH_SECONDS); assert.deepEqual([end.id, end.x, end.z, end.done], ['park', 76, 44, true]); assert.equal(F.benchPose(1e6).x, 76); assert.equal(F.benchPose(F.BENCH_SECONDS - 0.01).done, false);
  const sum = { n: 100, fps: 60, p50: 16, p95: 18, low1Fps: 40, cpuP50: 5, cpuP95: 9, callsAvg: 100, callsMax: 140, trisAvg: 123456 }; const text = (s) => F.benchReportText({ sum: s, segs: [{ label: 'Phố', sum: s }], device: 'd', version: 'v', bar: F.PERF_BAR_COMPUTER }); assert.match(text(sum), /kết quả: ĐẠT/); assert.match(text(sum), /tam giác 123k/); assert.match(text({ ...sum, p95: 30 }), /CHƯA ĐẠT/); assert.match(text({ ...sum, fps: NaN }), /fps - ·/);
});
