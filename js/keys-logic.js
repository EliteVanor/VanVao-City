// V_100: every key of the city in one table. Pure: no DOM. The game's code keeps asking for the first letter of a key
// ("f" is the action key everywhere); `makeBinds` turns what the player really pressed into that letter.

/** Where a key can mean something. One key has one meaning in each. */
export const PLACES = ['walk', 'drive', 'fly', 'swim', 'card'];

const k = (id, key, icon, uses, fixed = false, cardIcon = icon) => ({ id, key, icon, uses, fixed, cardIcon });
/** `uses`: place → what it does there, in the player's words. `fixed`: cannot be moved. */
export const KEYS = [
  k('up', 'w', '⬆️', { walk: 'Đi tới', drive: 'Ga', fly: 'Bay tới', swim: 'Bơi tới' }),
  k('left', 'a', '⬅️', { walk: 'Sang trái', drive: 'Lái trái', fly: 'Lái trái', swim: 'Sang trái' }),
  k('down', 's', '⬇️', { walk: 'Đi lùi', drive: 'Phanh', fly: 'Bay lùi', swim: 'Bơi lùi' }),
  k('right', 'd', '➡️', { walk: 'Sang phải', drive: 'Lái phải', fly: 'Lái phải', swim: 'Sang phải' }),
  k('jump', ' ', '🦘', { walk: 'Nhảy', drive: 'Phanh tay', fly: 'Bay lên', swim: 'Nhảy' }),
  k('run', 'shift', '👟', { walk: 'Chạy', drive: 'Nitro', fly: 'Hạ xuống', swim: 'Lặn' }),
  k('act', 'f', '✋', { walk: 'Làm / lên xe', drive: 'Xuống xe', fly: 'Xuống', swim: 'Lên thuyền' }),
  k('seat', 'g', '🪑', { walk: 'Đi nhờ', drive: 'Mời khách' }),
  k('horn', 'h', '📢', { walk: 'Gọi to', drive: 'Còi', fly: 'Còi' }),
  k('callcar', 'j', '🚗', { walk: 'Gọi xe' }),
  k('reload', 'r', '🔄', { walk: 'Thay đạn' }),
  k('toy', 'e', '🎁', { walk: 'Dùng đồ chơi', drive: 'Dùng đồ chơi' }),
  k('toys', 'q', '🎉', { walk: 'Chọn đồ chơi', drive: 'Chọn đồ chơi' }),
  k('camera', 'c', '🎥', { walk: 'Góc nhìn', drive: 'Góc nhìn', fly: 'Góc nhìn', swim: 'Góc nhìn' }),
  k('photo', 'k', '📸', { walk: 'Chụp ảnh', drive: 'Chụp ảnh', fly: 'Chụp ảnh', swim: 'Chụp ảnh' }),
  k('phone', 'p', '📱', { walk: 'Điện thoại', drive: 'Điện thoại', fly: 'Điện thoại', swim: 'Điện thoại' }),
  k('say', 't', '💬', { walk: 'Nói nhanh', drive: 'Nói nhanh', fly: 'Nói nhanh', swim: 'Nói nhanh' }), // V_116
  k('nitro', 'n', '🔥', { drive: 'Nitro', fly: 'Nitro', card: 'Từ chối' }, false, '👎'),
  k('yes', 'y', '👍', { card: 'Đồng ý' }),
  k('card', 'b', '⌨️', { walk: 'Bảng phím', drive: 'Bảng phím', fly: 'Bảng phím', swim: 'Bảng phím' }),
  k('full', 'l', '⛶', { walk: 'Toàn màn hình', drive: 'Toàn màn hình', fly: 'Toàn màn hình', swim: 'Toàn màn hình' }),
  ...[1, 2, 3, 4, 5, 6].map((n) => k(`slot${n}`, String(n), '🎒', { walk: `Ô đồ ${n}` }, true)),
];
const BY_ID = new Map(KEYS.map((x) => [x.id, x]));

/** What the arrow keys do on foot: walk like WASD, or turn the view (laptops switch the touchpad off while you type). */
export const ARROWS = new Map([['arrowup', 'w'], ['arrowdown', 's'], ['arrowleft', 'a'], ['arrowright', 'd']]);

// A Vietnamese typing tool (Unikey, Telex) eats W and sends "ư": the key is gone, only the letter comes.
const TYPED = new Map([['ư', 'w'], ['đ', 'd'], ['â', 'a'], ['ă', 'a'], ['ê', 'e'], ['ô', 'o'], ['ơ', 'o']]);
const NAMELESS = new Set(['unidentified', 'process', 'dead', 'undefined']);

/** The key somebody pressed: a letter, a digit or a named key ("shift", " "), whatever the layout, Shift or a typing tool made of it. */
export function rawKey(e) {
  const key = String(e?.key ?? '').toLowerCase();
  if (/^[a-z0-9]$/.test(key)) return key;
  if (key.length > 1 && !NAMELESS.has(key)) return key;
  const code = /^(?:Key([A-Z])|(?:Digit|Numpad)(\d))$/.exec(e?.code || '');
  if (code) return (code[1] || code[2]).toLowerCase();
  return TYPED.get(key) || key;
}
/** True when a typing tool swallowed the real key: holding it does not work, so the player must hear why. */
export const typingTool = (e) => !e?.code && TYPED.has(String(e?.key ?? '').toLowerCase());
/** Ctrl, Cmd and Alt combinations belong to the browser. */
export const isShortcut = (e) => Boolean(e?.ctrlKey || e?.metaKey || e?.altKey);

/** Can a key take an action? Letters, digits past the item slots, Space, Shift and a few that no browser uses. */
export const canBind = (key) => /^[a-z0789]$/.test(key) || key === ' ' || key === 'shift' || /^[,.;[\]\\'\-=]$/.test(key);

/** Saved changes { id: key } that still make sense. If two actions ask for one key, all changes go. */
export function cleanKeys(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const { id, key, fixed } of KEYS) {
    const v = Object.hasOwn(raw, id) ? raw[id] : null;
    if (!fixed && typeof v === 'string' && canBind(v) && v !== key) out[id] = v;
  }
  const all = KEYS.map((x) => out[x.id] ?? x.key);
  return new Set(all).size === all.length ? out : {};
}

/** Give action `id` the key `key`. Whoever had it gets the old one. Null when that key cannot be used. */
export function rebind(saved, id, key) {
  const now = cleanKeys(saved);
  const mine = BY_ID.get(id);
  if (!mine || mine.fixed || !canBind(key)) return null;
  const keyOf = (x) => now[x.id] ?? x.key;
  const other = KEYS.find((x) => keyOf(x) === key);
  if (other?.fixed) return null;
  const old = keyOf(mine);
  if (other && other !== mine) now[other.id] = old;
  now[id] = key;
  return cleanKeys(now);
}

/** The words on a key cap. */
export function keyName(key) {
  if (key === ' ') return 'Space';
  return key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1);
}

/** Lookups for one set of saved changes. */
export function makeBinds(raw) {
  const saved = cleanKeys(raw);
  const changed = Object.keys(saved).length > 0;
  const real = new Map(); // what is pressed → the letter the code knows
  const shown = new Map(); // the letter the code knows → what to press
  for (const { id, key } of KEYS) { real.set(saved[id] ?? key, key); shown.set(key, saved[id] ?? key); }
  for (const { key } of KEYS) if (!real.has(key)) real.set(key, ''); // moved away: this key does nothing now
  return {
    saved,
    /** The letter the game's code knows for this event. '' for a key that lost its job. */
    of(e) { const r = rawKey(e); return real.get(r) ?? r; },
    /** What to press for a letter the code knows. */
    keyFor: (key) => shown.get(key) ?? key,
    /** A sentence written with the first keys ("Bấm F để lái"), with the player's own keys. */
    words(text) {
      if (!changed) return text;
      const name = (key) => keyName(shown.get(key) ?? key);
      return String(text)
        .replace(/WASD/g, () => ['w', 'a', 's', 'd'].map(name).join(' '))
        .replace(/(^|[\s(•/])([A-Z]|Shift|Space)(?=$|[\s:)•/.,!])/g, (all, pre, key) => pre + name(key === 'Space' ? ' ' : key.toLowerCase()));
    },
  };
}
