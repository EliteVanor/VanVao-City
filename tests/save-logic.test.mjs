// V_68: save codes round-trip every saved entry, refuse damaged pastes, and protect the store.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectSave, encodeSaveCode, decodeSaveCode, applySave, checksum, saveCodeError,
  requestPersist, persistLine, SAVE_PREFIX, CODE_HEAD, MAX_CODE_CHARS,
} from '../js/save-logic.js?v=105';

function memStore(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

const SAMPLE = {
  'punch-face:w3d-cash': '1234',
  'punch-face:w3d-gear': JSON.stringify({ vest: 2, perks: ['run'] }),
  'punch-face:w3d-feed': JSON.stringify([{ caption: 'Bãi Biển Mèo Vàng 🏖️ đẹp quá' }]),
  'other-site': 'keep out',
};

test('collect keeps only the game prefix and strips it', () => {
  const got = collectSave(memStore(SAMPLE));
  assert.deepEqual(Object.keys(got).sort(), ['w3d-cash', 'w3d-feed', 'w3d-gear']);
  assert.equal(got['w3d-cash'], '1234');
});

test('a code round-trips every entry, Vietnamese text and emoji included', () => {
  const entries = collectSave(memStore(SAMPLE));
  const code = encodeSaveCode(entries, 1797800000000);
  assert.ok(code.startsWith(`${CODE_HEAD}.`));
  const res = decodeSaveCode(code);
  assert.equal(res.ok, true);
  assert.equal(res.count, 3);
  assert.equal(res.savedAt, 1797800000000);
  assert.deepEqual({ ...res.entries }, entries);
});

test('spaces and line breaks from a chat app do not break a code', () => {
  const code = encodeSaveCode({ a: '1' });
  const messy = `  ${code.slice(0, 10)}\n${code.slice(10, 20)} ${code.slice(20)}\n`;
  assert.equal(decodeSaveCode(messy).ok, true);
});

test('damaged, foreign, empty or huge pastes are refused with a reason', () => {
  const code = encodeSaveCode({ a: '1', b: '2' });
  assert.equal(decodeSaveCode('').reason, 'empty');
  assert.equal(decodeSaveCode('hello world').reason, 'format');
  assert.equal(decodeSaveCode(code.slice(0, -4)).ok, false, 'a cut code fails');
  const [h, , b] = code.split('.');
  assert.equal(decodeSaveCode(`${h}.zzzz.${b}`).reason, 'checksum');
  assert.equal(decodeSaveCode('x'.repeat(MAX_CODE_CHARS + 1)).reason, 'size');
  // A well-formed code whose keys could reach outside the game's entries is refused.
  const bad = JSON.stringify({ v: 1, t: 0, d: { '../evil': 'x' } });
  assert.equal(decodeSaveCode(`${CODE_HEAD}.${checksum(bad)}.${btoa(bad)}`).reason, 'format');
  const notString = JSON.stringify({ v: 1, t: 0, d: { a: 5 } });
  assert.equal(decodeSaveCode(`${CODE_HEAD}.${checksum(notString)}.${btoa(notString)}`).reason, 'format');
  for (const r of ['empty', 'size', 'format', 'checksum', 'odd']) assert.ok(saveCodeError(r).length > 5);
});

test('applying a code replaces the game entries and leaves other sites alone', () => {
  const store = memStore(SAMPLE);
  const n = applySave(store, { 'w3d-cash': '9999', 'w3d-beacons': '["a"]' });
  assert.equal(n, 2);
  assert.deepEqual(store.dump(), {
    'other-site': 'keep out',
    [`${SAVE_PREFIX}w3d-cash`]: '9999',
    [`${SAVE_PREFIX}w3d-beacons`]: '["a"]',
  });
});

test('persist: asks once, reports the state, and never throws', async () => {
  let asked = 0;
  assert.equal(await requestPersist({ storage: { persisted: async () => true, persist: async () => { asked++; return true; } } }), 'persisted');
  assert.equal(asked, 0, 'already persisted: no second ask');
  assert.equal(await requestPersist({ storage: { persisted: async () => false, persist: async () => false } }), 'not-granted');
  assert.equal(await requestPersist({}), 'unsupported');
  assert.equal(await requestPersist({ storage: { persist: async () => { throw new Error('x'); } } }), 'unsupported');
  assert.match(persistLine('persisted'), /giữ/);
  assert.match(persistLine('not-granted'), /copy mã lưu/);
});
