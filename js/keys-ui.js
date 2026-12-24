// V_100: the key card (B): a picture of the keyboard with an icon on every key the city uses. Tap a key, press another
// one, and the job moves there. Also the touchpad and mouse, their speed, and full screen. Rules: keys-logic.js.
import { KEYS, keyName, rawKey, rebind } from './keys-logic.js?v=116';

const ROWS = ['123456', 'qwertyuiop', 'asdfghjkl', '⇧zxcvbnm', ' '];
const PLACE_TABS = [['walk', '🚶', 'Đi bộ'], ['drive', '🚗', 'Lái xe'], ['fly', '🚁', 'Bay'], ['swim', '🏊', 'Bơi']];
const HANDS = [
  ['👆', 'Kéo', 'Xoay nhìn'], ['✌️', 'Hai ngón ↕', 'Gần / xa'], ['✌️', 'Hai ngón ↔', 'Xoay nhìn'],
  ['🖱️', 'Bấm trái', 'Đánh / bắn'], ['🖱️', 'Bấm phải', 'Ngắm'], ['🖱️', 'Con lăn', 'Gần / xa'],
];
const CHOICES = [
  ['mouse', '👀 Tốc độ nhìn', [['slow', 'Chậm'], ['normal', 'Vừa'], ['fast', 'Nhanh']]],
  ['arrows', '🎯 Phím mũi tên', [['walk', 'Đi'], ['look', 'Xoay nhìn']]],
  ['follow', '🎥 Camera theo lưng', [['false', 'Tắt'], ['true', 'Bật']]],
];

export function createKeysUi({ $, getWorld, toast }) {
  const box = document.createElement('dialog');
  box.id = 'w3d-keys';
  box.className = 'sheet w3d-keys';
  box.setAttribute('aria-label', 'Bảng phím');
  box.innerHTML = `
    <div class="bar"><h2>⌨️ Bảng phím</h2><div class="w3d-keys-tabs" role="group" aria-label="Đang làm gì">${PLACE_TABS.map(([id, icon, name]) => `<button class="chip-sm" type="button" data-place="${id}">${icon} ${name}</button>`).join('')}</div><button class="icon-btn" type="button" data-do="close" aria-label="Đóng">✕</button></div>
    <div class="sheet-body">
      <p class="w3d-keys-say" role="status" aria-live="polite"></p>
      <div class="w3d-keys-board">${ROWS.map(() => '<div class="w3d-keys-row"></div>').join('')}</div>
      <div class="w3d-keys-hands">${HANDS.map(([icon, how, what]) => `<div><i aria-hidden="true">${icon}</i><b>${how}</b><span>${what}</span></div>`).join('')}</div>
      <div class="w3d-keys-sets">${CHOICES.map(([id, name, list]) => `<div class="w3d-set" role="group" aria-label="${name}"><span class="w3d-set-name">${name}</span>${list.map(([v, word]) => `<button class="chip-sm" type="button" data-choice="${id}" data-value="${v}">${word}</button>`).join('')}</div>`).join('')}
        <div class="w3d-set"><button class="chip-sm" type="button" data-do="full">⛶ Toàn màn hình</button><button class="chip-sm" type="button" data-do="reset">↩️ Phím gốc</button></div></div>
    </div>`;
  $('screen-3d').append(box);
  const say = box.querySelector('.w3d-keys-say');
  const rows = [...box.querySelectorAll('.w3d-keys-row')];
  let place = 'walk';
  let waiting = null; // the action that waits for its new key

  // Words written for the first keys, kept so they can be written again after a change.
  const tip = $('w3d-tip');
  const tipText = tip.textContent;
  const badges = [...document.querySelectorAll('#screen-3d [data-key]:not(.hb-slot)')].map((el) => ({ el, key: el.dataset.key, label: el.getAttribute('aria-label') }));

  function draw() {
    const w = getWorld();
    const { binds } = w;
    const at = new Map(KEYS.map((x) => [binds.keyFor(x.key), x]));
    const cap = (key) => {
      const a = at.get(key);
      const b = document.createElement('button');
      b.type = 'button';
      const word = a && (a.uses[place] || a.uses.card);
      b.className = `w3d-key${word ? '' : ' idle'}${key === ' ' || key === 'shift' ? ' wide' : ''}${a && a === waiting ? ' wait' : ''}`;
      b.innerHTML = `<b>${keyName(key)}</b>${word ? `<i aria-hidden="true">${a.uses[place] ? a.icon : a.cardIcon}</i><span>${word}</span>` : ''}`;
      if (a) b.dataset.id = a.id;
      b.disabled = !a || a.fixed;
      if (word) b.setAttribute('aria-label', `Phím ${keyName(key)}: ${word}${a.fixed ? '' : '. Bấm để đổi phím'}`);
      return b;
    };
    const drawn = new Set();
    ROWS.forEach((row, i) => {
      rows[i].replaceChildren(...[...row].map((c) => { const key = c === '⇧' ? 'shift' : c; drawn.add(key); return cap(key); }));
    });
    rows[0].append(...[...at.keys()].filter((key) => !drawn.has(key)).map(cap)); // a job moved to 7, comma, ...
    for (const b of box.querySelectorAll('[data-place]')) b.setAttribute('aria-pressed', String(b.dataset.place === place));
    for (const b of box.querySelectorAll('[data-choice]')) {
      const now = b.dataset.choice === 'follow' ? w.footFollow : w.comfort[b.dataset.choice];
      b.classList.toggle('active', String(now) === b.dataset.value);
      b.setAttribute('aria-pressed', String(String(now) === b.dataset.value));
    }
    say.textContent = waiting ? `${waiting.icon} ${waiting.uses[place] || Object.values(waiting.uses)[0]}: bấm phím mới… (Esc: thôi)` : 'Bấm vào một phím để đổi.';
    say.classList.toggle('on', Boolean(waiting));
  }

  /** The words outside the card that name keys. */
  function names() {
    const { binds } = getWorld();
    tip.textContent = binds.words(tipText);
    for (const { el, key, label } of badges) {
      el.dataset.key = keyName(binds.keyFor(key.toLowerCase()));
      if (label) el.setAttribute('aria-label', binds.words(label));
    }
  }

  function close() { waiting = null; if (box.open) box.close(); }
  function open() {
    const w = getWorld();
    if (!w || box.open) return;
    w._clearInputs();
    w._releaseMouseLook();
    const kind = (w.inCar || w.ridingCar)?.kind;
    place = kind ? (kind === 'heli' || kind === 'plane' ? 'fly' : 'drive') : w.player.swimming ? 'swim' : 'walk';
    w.setMenuOpen(true);
    draw();
    box.showModal();
  }
  box.addEventListener('close', () => { waiting = null; getWorld()?.setMenuOpen(!$('w3d-phone').hidden); });
  box.addEventListener('cancel', (e) => { if (waiting) { e.preventDefault(); waiting = null; draw(); } });

  box.addEventListener('keydown', (e) => {
    e.stopPropagation(); // the page's own key list would open the card again
    const key = rawKey(e);
    if (key === 'escape' || key === 'tab' || e.repeat) { if (waiting && key === 'escape') { e.preventDefault(); waiting = null; draw(); } return; }
    if (!waiting) {
      if (getWorld().binds.of(e) === 'b') { e.preventDefault(); close(); }
      return;
    }
    e.preventDefault();
    const id = waiting.id;
    const next = rebind(getWorld().binds.saved, id, key);
    if (!next) { say.textContent = 'Phím này không dùng được, thử phím khác nhé.'; return; }
    waiting = null;
    getWorld().setKeys(next);
    names();
    draw();
    box.querySelector(`[data-id="${id}"]`)?.focus();
  });

  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) { if (e.target === box) close(); return; }
    const w = getWorld();
    const d = b.dataset;
    if (d.do === 'close') { close(); return; }
    if (d.do === 'full') { fullscreen(); return; }
    if (d.do === 'reset') { waiting = null; w.setKeys({}); names(); } else if (d.place) place = d.place;
    else if (d.choice === 'follow') w.setFootFollow(d.value === 'true');
    else if (d.choice) w.setComfort({ [d.choice]: d.value });
    else if (d.id) waiting = waiting?.id === d.id ? null : KEYS.find((x) => x.id === d.id);
    draw();
    if (d.id) box.querySelector(`[data-id="${d.id}"]`)?.focus();
  });

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { toast('Trình duyệt này không cho mở toàn màn hình.'); }
  }

  names();
  return { open, close, fullscreen, box };
}
