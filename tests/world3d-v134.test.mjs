// V_134: what comes from outside: a pasted save code, a friend's words. And helpers have one home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SAVE_PREFIX, applySave, checksum, decodeSaveCode, encodeSaveCode } from '../js/save-logic.js?v=137';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=137';
import { FX_RATE } from '../js/world3d-wreck-logic.js?v=137';

const js = new URL('../js/', import.meta.url);

/** A browser's storage with room for `max` characters. */
function storage(init, max = Infinity) {
  const m = new Map(Object.entries(init));
  const size = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    removeItem: (k) => m.delete(k),
    setItem(k, v) { const was = m.get(k); m.set(k, v); if (size() > max) { if (was == null) m.delete(k); else m.set(k, was); throw new Error('QuotaExceededError'); } },
    all: () => Object.fromEntries(m),
  };
}

test('a save code that does not fit leaves the old progress whole', () => {
  const old = { [`${SAVE_PREFIX}w3d-cash`]: '900', [`${SAVE_PREFIX}w3d-tasks`]: '{"completedCount":12}', other: 'not ours' };
  const st = storage(old, 200);
  assert.equal(applySave(st, { 'w3d-cash': '5', 'w3d-album': 'x'.repeat(500), 'w3d-pet': '"cat"' }), null);
  assert.deepEqual(st.all(), old);
  assert.equal(applySave(st, { 'w3d-cash': '5' }), 1);
  assert.deepEqual(st.all(), { other: 'not ours', [`${SAVE_PREFIX}w3d-cash`]: '5' });
});

test('a made-up save code that would keep the city shut is refused, a real one is not', () => {
  const code = (value) => decodeSaveCode(encodeSaveCode({ 'w3d-look-sens': value }));
  for (const bad of ['{"toString":1}', '{"a":[{"valueOf":null}]}', '{"__proto__":{"x":1}}', '{"to\\u0053tring":1}', '{"constructor":{}}']) assert.equal(code(bad).reason, 'format', bad);
  for (const good of ['1.2', '"cat"', '{"nums":{"walkM":5},"sets":{"district":["a"]}}', 'not json', '"toString"', '["valueOf"]']) assert.ok(code(good).ok, good);
  assert.ok(checksum('a') !== checksum('b'));
});

test('who leaves the room takes every limit along, props too', () => {
  const heard = [];
  const mp = new WorldMultiplayer({ onPropKnock: (d) => heard.push(d) }, { now: () => 50 });
  Object.assign(mp, { isHost: true, connected: true, myId: 'me' });
  const flood = () => { heard.length = 0; for (let i = 0; i < 60; i++) mp._handleMessage('a', { t: 'prop', i: 1, cx: 1, cz: 1, cyaw: 0, spd: 9 }); return heard.length; };
  assert.equal(flood(), FX_RATE.burst);
  assert.equal(flood(), 0);
  mp._forgetPeer('a');
  assert.equal(flood(), FX_RATE.burst, 'back in the room: a fresh start');
});

// Every cleaner of a save or a message gets odd JSON. None may throw, and no number that is none may come out.
test('odd data never breaks what cleans it', async () => {
  let seed = 7;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const any = (a) => a[Math.floor(rand() * a.length)];
  const odd = () => any([null, -1, 0, 0.5, 1e308, 2 ** 53, '', ' ', 'constructor', '__proto__', '1e9', 'x'.repeat(300), '\u0000', true, false, [], {}, [[]], [null], { length: 5 }, JSON.parse('{"__proto__":{"a":1}}')]);
  const made = (keys, deep) => {
    if (deep <= 0 || rand() < 0.3) return odd();
    if (rand() < 0.4) return Array.from({ length: Math.floor(rand() * 5) }, () => made(keys, deep - 1));
    return Object.fromEntries(Array.from({ length: 6 }, () => [any(keys), made(keys, deep - 1)]));
  };
  const badAt = (v, at = '', deep = 0) => {
    if (typeof v === 'number') return Number.isFinite(v) ? null : at || 'itself';
    if (!v || typeof v !== 'object' || deep > 5) return null;
    for (const [k, x] of v instanceof Map || v instanceof Set ? v.entries() : Object.entries(v)) { const b = badAt(x, `${at}.${k}`, deep + 1); if (b) return b; }
    return null;
  };
  let tried = 0;
  for (const f of readdirSync(js).filter((n) => /logic\.js$/.test(n) && n !== 'game-logic.js')) {
    const src = readFileSync(new URL(f, js), 'utf8');
    const mod = await import(`../js/${f}?v=137`);
    for (const [name, fn] of Object.entries(mod)) {
      if (typeof fn !== 'function' || !/^(clean[A-Z]|sanitize|create\w+State$)/.test(name)) continue;
      const at = src.search(new RegExp(`(function|const) ${name}\\b`));
      const keys = [...new Set([...src.slice(at, at + 2500).matchAll(/\.([a-zA-Z_]\w*)/g)].map((m) => m[1]))];
      tried++;
      for (let i = 0; i < 150; i++) {
        const v = made(keys.length ? keys : ['a'], 3);
        let out;
        assert.doesNotThrow(() => { out = fn(v, /sanitize/.test(name) ? [{ id: 'a' }] : 1); }, `${f} ${name} ${JSON.stringify(v)?.slice(0, 200)}`);
        assert.equal(badAt(out), null, `${f} ${name} ${JSON.stringify(v)?.slice(0, 200)}`);
      }
    }
  }
  assert.ok(tried > 40, `${tried} cleaners`);
});

test('a helper has one home: no one-line function stands in two files', () => {
  const twoD = /^(audio|bgm-ac|bruises|cinema|crayon|defaults|entrance|face|game|game-logic|morph|rewards|bodies|backgrounds|storage)\.js$/;
  const at = new Map();
  for (const f of readdirSync(js).filter((n) => n.endsWith('.js') && !twoD.test(n))) {
    for (const line of new Set(readFileSync(new URL(f, js), 'utf8').split('\n'))) {
      const m = /^\s*(?:export )?(const \w+ = \([^)]*\) => .{45,})$/.exec(line);
      if (m) at.set(m[1], [...(at.get(m[1]) || []), f]);
    }
  }
  assert.deepEqual([...at].filter(([, files]) => files.length > 1), []);
});
