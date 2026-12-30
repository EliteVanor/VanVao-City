// V_78: the page side of the easy start: the "Dễ chịu" settings block, the guide's chip and hand, controller
// menus, and keeping the phone awake. Rules: settings-logic.js, gamepad-logic.js, world3d-guide-logic.js.
import { nextFocus } from './gamepad-logic.js?v=136';
import { wantsAwake } from './settings-logic.js?v=136';
import { SOUNDS, addCaption } from './captions-logic.js?v=136';
import { glyphSvg } from './touch-icons.js?v=136';

const FOCUSABLE = 'button, [role="button"], a[href], input, select, textarea, summary, [tabindex="0"]';

export function createComfortUi({ $, getWorld, isTouchLayout, setPhoneOpen, togglePhone, exitPhoto, closeWheel, say = () => false }) {
  const root = document.documentElement;
  const screen = $('screen-3d');
  let guide = null;
  let padOn = false;

  // ---------- settings ----------
  const block = $('w3d-comfort');
  const same = (raw, value) => raw === String(value);
  function apply() {
    const s = getWorld()?.comfort;
    if (!s) return;
    root.style.setProperty('--ui-text', String(s.text / 100));
    root.style.setProperty('--ui-btn', String(s.buttons / 100));
    root.classList.toggle('big-text', s.text > 100);
    screen.dataset.side = s.side;
    block.querySelectorAll('[data-set]').forEach((b) => {
      const on = same(b.dataset.value, s[b.dataset.set]);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  block.addEventListener('click', (e) => {
    const b = e.target.closest('[data-set]');
    const w = getWorld();
    if (!b || !w) return;
    const now = w.comfort[b.dataset.set];
    const value = typeof now === 'boolean' ? b.dataset.value === 'true' : typeof now === 'number' ? Number(b.dataset.value) : b.dataset.value;
    w.setComfort({ [b.dataset.set]: value });
    apply();
    if (b.dataset.set === 'buzz' && value) w.buzz('bite');
  });
  $('w3d-set-keys').hidden = isTouchLayout(); // V_100
  // iPhones have no vibration for web pages: no switch that does nothing.
  $('w3d-set-buzz').hidden = typeof navigator.vibrate !== 'function';
  // Phones have one fixed view (V_86).
  // V_87: a phone has the light view too, not the nice one.
  $('w3d-set-quality').querySelector('[data-value=nice]').hidden = window.matchMedia('(pointer: coarse), (max-width: 760px)').matches;
  // Only iPhones and iPads have `standalone`: there a home-screen app does not share the browser's storage.
  $('w3d-save-home').hidden = navigator.standalone !== false;

  // ---------- guide ----------
  const chip = $('w3d-guide');
  const hand = $('w3d-guide-hand');
  hand.innerHTML = glyphSvg('hand');
  function drawChip() {
    chip.hidden = !guide;
    if (!guide) { hand.hidden = true; return; }
    $('w3d-guide-ico').textContent = guide.icon;
    $('w3d-guide-text').textContent = padOn ? guide.pad : isTouchLayout() ? guide.touch : getWorld()?.binds.words(guide.keys) ?? guide.keys;
    $('w3d-guide-dots').innerHTML = Array.from({ length: guide.n }, (_, i) => `<i class="${i < guide.i ? 'on' : ''}"></i>`).join('');
  }
  /** Which real button to tap now: the step's own, or the car button when the player must get in or out first. */
  function handTarget(h) {
    if (!guide || padOn || !isTouchLayout() || getWorld()?.menuOpen) return null;
    let id = guide.hand;
    if (guide.id === 'drive' && !h.inCar) id = 'w3d-touch-car';
    if (guide.id === 'snack' && h.inCar) id = (h.goal?.dist ?? 99) < 26 ? 'w3d-touch-car' : null;
    if (guide.id === 'car' && !h.nearCar) id = 'w3d-joy';
    if (guide.id === 'snack' && !h.inCar && !h.nearKiosk) id = 'w3d-joy';
    return id ? $(id) : null;
  }
  function onHud(h) {
    if (!guide) return;
    const r = handTarget(h)?.getBoundingClientRect();
    const show = Boolean(r && r.width > 0);
    hand.hidden = !show;
    if (show) hand.style.transform = `translate(${Math.round(r.left + r.width / 2)}px, ${Math.round(r.top + r.height / 2)}px)`;
  }

  // ---------- captions for sounds (V_79) ----------
  const capBox = $('w3d-captions');
  let caps = [];
  let capTimer = 0;
  function drawCaps() {
    const now = performance.now() / 1000;
    caps = caps.filter((c) => c.until > now);
    capBox.hidden = !caps.length;
    capBox.replaceChildren(...caps.map((c) => {
      const s = SOUNDS.get(c.kind);
      const el = document.createElement('div');
      el.textContent = `${s.icon} ${s.text} ${c.arrow}`.trim();
      return el;
    }));
    clearTimeout(capTimer);
    if (caps.length) capTimer = setTimeout(drawCaps, Math.max(50, (Math.min(...caps.map((c) => c.until)) - now) * 1000));
  }
  function onCaption(kind, arrow) {
    caps = addCaption(caps, kind, arrow, performance.now() / 1000);
    drawCaps();
  }

  // ---------- controller ----------
  function onPad(on) {
    padOn = on;
    screen.classList.toggle('pad-on', on);
    root.classList.toggle('pad-nav', on);
    drawChip();
  }
  function openMenu() {
    const dialogs = document.querySelectorAll('dialog[open]');
    if (dialogs.length) return dialogs[dialogs.length - 1];
    for (const id of ['cinema-layer', 'reward-layer']) if (!$(id).hidden) return $(id); // V_135: the prize video too
    for (const id of ['w3d-polaroid', 'w3d-toy-wheel', 'w3d-phone']) if (!$(id).hidden) return $(id);
    return null;
  }
  const visible = (menu) => [...menu.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && el.getClientRects().length > 0 && el.checkVisibility?.() !== false); // V_135: not what lies in a closed list
  function close(menu) {
    if (menu.id === 'w3d-phone') setPhoneOpen(false);
    else if (menu.id === 'w3d-toy-wheel') closeWheel();
    else if (menu.id === 'w3d-polaroid') menu.hidden = true;
    else if (menu.id === 'cinema-layer') $('cinema-close').click();
    else if (menu.id === 'reward-layer') menu.querySelector('button')?.click();
    else if (menu.dispatchEvent(new Event('cancel', { cancelable: true }))) menu.close(); // like Esc
  }
  /** True while a menu is open: then the sticks and buttons stay out of the world. */
  function onPadMenu(s, dt) {
    const w = getWorld();
    if (s.pressed.has('start') && !document.querySelector('dialog[open]')) { togglePhone(); return true; }
    const menu = openMenu();
    if (!menu) {
      if (w?.photoMode && s.pressed.has('b')) exitPhoto();
      else if (w?.photoMode && s.pressed.has('a')) $('w3d-photo-snap').click();
      else if (s.pressed.has('up') && !say()) nextRadio(); // V_116: with friends in the room it opens the quick phrases
      return false;
    }
    if (s.pressed.has('b')) { close(menu); return true; }
    const list = visible(menu);
    const at = list.indexOf(document.activeElement);
    const dir = ['up', 'down', 'left', 'right'].find((d) => s.pressed.has(d));
    const pressed = dir && document.activeElement?.dataset.key === 'grid' && !document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: `Arrow${dir[0].toUpperCase()}${dir.slice(1)}`, cancelable: true })); // V_118: a board moves its own mark
    if (dir && !pressed) {
      const el = list[at];
      if (el?.type === 'range' && (dir === 'left' || dir === 'right')) {
        if (dir === 'left') el.stepDown(5); else el.stepUp(5);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        const i = nextFocus(list.map((x) => x.getBoundingClientRect()), at, dir);
        if (i >= 0) { list[i].focus(); list[i].scrollIntoView({ block: 'nearest' }); }
      }
    }
    if (s.pressed.has('a')) (list[at] || list[0])?.click();
    if (s.look.mag) (menu.querySelector('.w3d-pane.active, .sheet-body') || menu).scrollBy(0, s.look.y * 900 * dt);
    return true;
  }
  function nextRadio() {
    const all = [...document.querySelectorAll('#w3d-radio-btns [data-radio]')];
    const i = all.findIndex((b) => b.classList.contains('active'));
    all[(i + 1) % all.length]?.click();
  }

  // ---------- the screen stays on while someone plays ----------
  let lock = null;
  let asking = false;
  async function keepAwake() {
    const w = getWorld();
    const want = document.visibilityState === 'visible' && wantsAwake({
      playing: Boolean(w?.running), menuOpen: Boolean(w?.menuOpen), idleS: (performance.now() - (w?._lastInputAt || 0)) / 1000,
    });
    if (!want) { lock?.release().catch(() => {}); lock = null; return; }
    if (lock || asking || !navigator.wakeLock) return;
    asking = true;
    // Refused on low battery, for example: the phone's own timer is fine then.
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
    asking = false;
  }
  setInterval(keepAwake, 5000);

  return {
    apply, onHud, onPad, onPadMenu, onCaption,
    onGuide(g) { guide = g; drawChip(); },
    get padOn() { return padOn; },
  };
}
