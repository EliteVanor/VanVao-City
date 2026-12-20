// V_68: save codes and storage protection (pure, tested in tests/save-logic.test.mjs).
// All progress (cash, guns, gear, lucky cats, lap records, beacons...) lives in localStorage under
// 'punch-face:'. Safari can delete a site's storage after about a week without a visit, and clearing
// the browser wipes it too, so the player can copy everything as one text code and paste it back,
// on the same phone or another device. Images and sounds the player added in IndexedDB are not part of it.

export const SAVE_PREFIX = 'punch-face:';
export const CODE_HEAD = 'VVC1';
// A code bigger than this is not a save code from this game (keeps a bad paste from freezing the page).
export const MAX_CODE_CHARS = 500000;
const KEY_RE = /^[\w.:#-]{1,80}$/;

/** Every saved entry as { key (without the prefix): raw string }. `store` is a Storage-like object. */
export function collectSave(store, prefix = SAVE_PREFIX) {
  const out = {};
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && k.startsWith(prefix)) {
      const v = store.getItem(k);
      if (typeof v === 'string') out[k.slice(prefix.length)] = v;
    }
  }
  return out;
}

/** FNV-1a 32-bit hash of a string, in base 36 (catches a code that was cut or mistyped). */
export function checksum(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** The text code for a set of entries: "VVC1.<checksum>.<base64 JSON>". */
export function encodeSaveCode(entries, savedAt = 0) {
  const json = JSON.stringify({ v: 1, t: savedAt, d: entries });
  return `${CODE_HEAD}.${checksum(json)}.${toBase64(json)}`;
}

/**
 * Read a pasted code. Spaces and line breaks (from chat apps and notes) are ignored.
 * Returns { ok: true, entries, savedAt, count } or { ok: false, reason } with reason
 * 'empty' | 'size' | 'format' | 'checksum'.
 */
export function decodeSaveCode(raw) {
  const code = String(raw ?? '').replace(/\s+/g, '');
  if (!code) return { ok: false, reason: 'empty' };
  if (code.length > MAX_CODE_CHARS) return { ok: false, reason: 'size' };
  const parts = code.split('.');
  if (parts.length !== 3 || parts[0] !== CODE_HEAD || !parts[1] || !parts[2]) return { ok: false, reason: 'format' };
  let json;
  try { json = fromBase64(parts[2]); } catch { return { ok: false, reason: 'format' }; }
  if (checksum(json) !== parts[1]) return { ok: false, reason: 'checksum' };
  let data;
  try { data = JSON.parse(json); } catch { return { ok: false, reason: 'format' }; }
  if (!data || data.v !== 1 || !data.d || typeof data.d !== 'object' || Array.isArray(data.d)) return { ok: false, reason: 'format' };
  const entries = Object.create(null);
  for (const [k, v] of Object.entries(data.d)) {
    if (!KEY_RE.test(k) || typeof v !== 'string') return { ok: false, reason: 'format' };
    entries[k] = v;
  }
  return { ok: true, entries, savedAt: Number(data.t) || 0, count: Object.keys(entries).length };
}

/** Replace every saved entry with `entries`. Returns how many were written. */
export function applySave(store, entries, prefix = SAVE_PREFIX) {
  const old = [];
  for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k.startsWith(prefix)) old.push(k); }
  for (const k of old) store.removeItem(k);
  let n = 0;
  for (const [k, v] of Object.entries(entries)) { store.setItem(prefix + k, v); n++; }
  return n;
}

/** Vietnamese line for a failed paste. */
export function saveCodeError(reason) {
  return {
    empty: '📥 Dán mã lưu vào ô trước đã',
    size: '⚠️ Mã quá dài, đây không phải mã lưu của game',
    format: '⚠️ Mã không đúng dạng, hãy copy lại cả mã',
    checksum: '⚠️ Mã bị thiếu hoặc sai chữ, hãy copy lại cả mã',
  }[reason] || '⚠️ Không đọc được mã lưu';
}

/**
 * Ask the browser to keep this site's storage (no prompt in Chrome, Edge or Safari; Firefox may ask).
 * Returns 'persisted' | 'not-granted' | 'unsupported'.
 */
export async function requestPersist(nav = globalThis.navigator) {
  const s = nav?.storage;
  if (!s?.persist) return 'unsupported';
  try {
    if (s.persisted && (await s.persisted())) return 'persisted';
    return (await s.persist()) ? 'persisted' : 'not-granted';
  } catch {
    return 'unsupported';
  }
}

/** Status line for the save section. */
export function persistLine(state) {
  if (state === 'persisted') return '🔒 Trình duyệt sẽ giữ tiến trình của bạn. Copy mã lưu nếu muốn chơi trên máy khác.';
  return '⚠️ Trình duyệt có thể xoá tiến trình nếu lâu không chơi. Hãy copy mã lưu và cất vào ghi chú.';
}
