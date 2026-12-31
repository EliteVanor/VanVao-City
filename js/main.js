// App wiring: entrance, game, HUD, wardrobe, settings.

import { TOOLS, cleanBest, rewardOpensCinema, updateBest } from './game-logic.js?v=137';
import { cleanSettings, fromV2Settings } from './defaults.js?v=137';
import { MAIN, isCopy } from './site-logic.js?v=137';
import { loadJSON, saveJSON } from './storage.js?v=137';
import { collectSave, encodeSaveCode, decodeSaveCode, applySave, saveCodeError, requestPersist, persistLine } from './save-logic.js?v=137';
import { loadFriendFace } from './face.js?v=137';
import { SKINS, SKIN_ORDER, layout } from './bodies.js?v=137';
import { BACKGROUNDS, BG_ORDER } from './backgrounds.js?v=137';
import { Game, drawCharacter, drawToolIcon } from './game.js?v=137';
import { Entrance } from './entrance.js?v=137';
import { setBoil } from './crayon.js?v=137';
import { loadRewards, RewardPopup } from './rewards.js?v=137';
import { PrizeCinema } from './cinema.js?v=137';
import { getBlob } from './storage.js?v=137';
import * as audio from './audio.js?v=137';
import { STEER_MODES } from './settings-logic.js?v=137';
import { el } from './dom.js?v=137';
import { createComfortUi } from './comfort-ui.js?v=137';
import { createKeysUi } from './keys-ui.js?v=137';
import { isShortcut } from './keys-logic.js?v=137';
import { createGarageUi } from './garage-ui.js?v=137';
import { createHomeUi } from './home-ui.js?v=137';
import { createSayUi } from './say-ui.js?v=137';
import { createTableUi } from './table-ui.js?v=137'; // V_118
import { padWords } from './gamepad-logic.js?v=137';
import { applyGlyphs, setGlyph, roomSpotGlyph } from './touch-icons.js?v=137';
import { createArmory } from './world3d-armory.js?v=137';
import { createFestivalUi } from './festival-ui.js?v=137';
import { createPartyUi } from './party-ui.js?v=137';
import { createNeighboursUi } from './neighbours-ui.js?v=137';
import { createStoriesUi } from './stories-ui.js?v=137';
import { createPhotoUi } from './photo-ui.js?v=137';
import { preloadWorld } from './preload.js?v=137';

const $ = (id) => document.getElementById(id);
/** V_93: the 3D HUD comes 8 times a second. The same words again would still make the browser lay out the page. */
const setText = (el, words) => { if (el.textContent !== words) el.textContent = words; };

// V_17: players can't select or copy the game's text (drag-select, Ctrl/Cmd+A, right-click menu).
// Text fields (player name, room code) keep normal selection, typing and pasting.
const DOUBLE_TAP_MS = 320;
const isTextField = (el) => Boolean(el?.closest?.('input, textarea, [contenteditable="true"]'));
document.addEventListener('selectstart', (e) => { if (!isTextField(e.target)) e.preventDefault(); });
document.addEventListener('contextmenu', (e) => { if (!isTextField(e.target)) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A') && !isTextField(e.target)) e.preventDefault();
}, true);
document.addEventListener('dragstart', (e) => { if (!isTextField(e.target)) e.preventDefault(); });
// V_22: iOS Safari zooms the whole page on a quick second tap and on a pinch, and the game is full screen,
// so it stayed zoomed with huge controls. Cancel both (text fields excepted). Cancelling a tap also cancels
// its click, so click-driven controls get exactly one click back.
let lastTouchEndAt = -1e9;
// iOS: snap any page scroll back to 0 (toolbar show/hide can scroll even a locked page, which
// shifts where fixed buttons are hit-tested). The game never scrolls the page itself.
const pinPage = () => {
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  const se = document.scrollingElement;
  if (se && (se.scrollTop || se.scrollLeft)) { se.scrollTop = 0; se.scrollLeft = 0; }
};
for (const ev of ['scroll', 'resize', 'orientationchange']) window.addEventListener(ev, pinPage, { passive: true });
window.visualViewport?.addEventListener('resize', pinPage);
window.visualViewport?.addEventListener('scroll', pinPage);

// V_136: the full map takes taps too, and wants to know where. It is no button, so its quick second tap was lost.
let touchDown = null;
document.addEventListener('touchstart', (e) => { touchDown = e.changedTouches[0]; }, { passive: true });
document.addEventListener('touchend', (e) => {
  const now = e.timeStamp || performance.now(); // when the finger lifted, not when a busy frame got to it
  const quick = now - lastTouchEndAt < DOUBLE_TAP_MS;
  lastTouchEndAt = now;
  if (!quick || !e.cancelable || isTextField(e.target) || e.touches.length) return;
  e.preventDefault();
  e.target.closest?.('button, [role="button"], a[href], label, summary, input[type="checkbox"], input[type="radio"]')?.click();
  const up = e.changedTouches[0];
  const still = touchDown?.identifier === up.identifier && Math.hypot(up.clientX - touchDown.clientX, up.clientY - touchDown.clientY) < 10;
  if (e.target.id === 'w3d-full-map' && still) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: up.clientX, clientY: up.clientY }));
}, { passive: false });
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('dblclick', (e) => { if (!isTextField(e.target)) e.preventDefault(); }, { passive: false });
// V_27: iOS (and Chromium) send no click for a tap by a second finger, so with the left thumb on the
// joystick the hotbar and other tap buttons ignored the right thumb. In the world, a touch tap on a
// button fires on pointerup (any finger), and the browser's own click that may follow is dropped.
// Hold buttons (attack, jump, pedals) carry data-hold and handle their own pointers.
const tapStarts = new Map(); // pointerId -> button
let tapDone = null; // { btn, until, inputUntil } : the button a touch tap just fired, and how long to drop its clicks
let tapSending = false;
// The browser's click carries the input time of its touch in timeStamp, and after a long frame it can
// reach the page over 700 ms after pointerup ran (CI e2e counted 5 clicks for 4 taps). So trusted clicks
// are timed by input time; clicks sent from code (the zoom guard) by when the handler ran.
// V_104: the tap may have put another button there, or closed the panel. A click at the spot of a tap that was
// answered is that same tap, whatever it lands on now, unless a finger came down elsewhere since.
const TAP_CLICK_DROP_MS = 700;
const TAP_SPOT_PX = 24;
const tapWindow = (btn, e) => ({ btn, x: e.clientX, y: e.clientY, until: performance.now() + TAP_CLICK_DROP_MS, inputUntil: e.timeStamp + TAP_CLICK_DROP_MS });
const tapButton = (t) => t?.closest?.('#screen-3d button:not([data-hold])');
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  const b = tapButton(e.target);
  if (b) tapStarts.set(e.pointerId, b);
  else if (tapDone) tapDone.x = NaN; // its own click counts
}, true);
document.addEventListener('pointercancel', (e) => tapStarts.delete(e.pointerId), true);
document.addEventListener('pointerup', (e) => {
  const b = tapStarts.get(e.pointerId);
  tapStarts.delete(e.pointerId);
  if (!b || b.disabled || !b.isConnected) return;
  // V_39: this finger turned into a look drag (it moved off a button): no tap, and drop the browser's click.
  if (world3d?.isLookPointer?.(e.pointerId)) { tapDone = tapWindow(b, e); return; }
  const r = b.getBoundingClientRect();
  if (e.clientX < r.left - 6 || e.clientX > r.right + 6 || e.clientY < r.top - 6 || e.clientY > r.bottom + 6) return; // slid off: no tap
  tapDone = tapWindow(b, e);
  tapSending = true;
  try { b.click(); } finally { tapSending = false; }
}, true);
document.addEventListener('click', (e) => {
  if (tapSending || !tapDone) return;
  const fresh = performance.now() <= tapDone.until || (e.isTrusted && e.timeStamp <= tapDone.inputUntil);
  if (!fresh) return;
  const spot = e.isTrusted && Math.hypot(e.clientX - tapDone.x, e.clientY - tapDone.y) < TAP_SPOT_PX;
  if (!spot && e.target?.closest?.('button') !== tapDone.btn) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
// v3 key: ballet became the default outfit, so v2 settings are carried over without the outfit.
const saved = loadJSON('settings-v3', null) ?? fromV2Settings(loadJSON('settings-v2', null));
const settings = cleanSettings(saved, { skins: SKIN_ORDER, backgrounds: BG_ORDER });
const saveSettings = () => saveJSON('settings-v3', settings);
audio.setSoundEnabled(settings.sound);

const fontsReady = document.fonts.load('40px Pangolin', 'Bốp văn ngu').catch(() => {});

// The face loads (and is detected) in the background while the animals dance.
const friend = loadFriendFace().catch((err) => { console.error(err); return null; });

let world3d = null;
let inviteTimer = null;

// ---------- screens ----------
function show(name) {
  document.querySelectorAll('.screen').forEach((s) => {
    const on = s.id === `screen-${name}`;
    s.classList.toggle('active', on);
    s.inert = !on;
  });
  // V_40: html/body take no browser gestures in the world (a class, not :has(), which re-checks style on every HUD change).
  document.documentElement.classList.toggle('in-world', name === '3d');
  if (name !== '3d') touchCtrl?.resetTouchInputs?.();
  if (name === 'game') {
    entrance.stop();
    world3d?.stop();
  } else if (name === '3d') {
    entrance.stop();
    game.stop();
  } else {
    game.stop();
    world3d?.stop();
    entrance.start();
  }
}
document.querySelectorAll('.screen').forEach((s) => { s.inert = !s.classList.contains('active'); });

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// ---------- 1. entrance ----------
const entrance = new Entrance($('entrance-canvas'));
entrance.start();
Promise.all([friend, fontsReady]).then(([f]) => { if (f) entrance.setFace(f.face, f.tone, f.prep); });
// V_70: once the entrance has what it needs, fetch the 3D code in the background.
Promise.all([friend, fontsReady]).catch(() => {}).then(() => {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
  idle(() => preloadWorld(), { timeout: 3000 });
});

// Start BGM on the entrance screen; browsers that block autoplay unlock on the first tap or key.
audio.startBgm();
const unlockOnce = () => {
  audio.unlockAudio();
  protectSaves(); // V_68
  audio.startBgm();
  document.removeEventListener('pointerdown', unlockOnce, true);
  document.removeEventListener('keydown', unlockOnce, true);
};
document.addEventListener('pointerdown', unlockOnce, true);
document.addEventListener('keydown', unlockOnce, true);

let started = false;
$('enter-btn').addEventListener('click', async () => {
  if (inviteTimer) { clearTimeout(inviteTimer); inviteTimer = null; }
  audio.unlockAudio();
  const btn = $('enter-btn');
  btn.setAttribute('aria-busy', 'true');
  const f = await friend;
  await fontsReady;
  btn.removeAttribute('aria-busy');
  if (!f) { toast('Không tải được ảnh 😵 Thử tải lại trang nhé.'); return; }
  show('game');
  if (!started) {
    started = true;
    game.setup({
      face: f.face, ears: f.ears, tone: f.tone,
      skin: SKINS[settings.skin],
      background: settings.background,
      maxHp: settings.maxHp,
      rewards: loadRewards(),
    });
  }
  game.start();
  audio.play('boing');
  audio.startBgm();
});
$('btn-home').addEventListener('click', () => show('entrance'));

let started3d = false;
const wired3d = { phone: false, overlays: false };
let launching3d = false;
let logic3dMod = null;
let events3dMod = null;
let comfortUi = null; // V_78: js/comfort-ui.js
let keysUi = null; // V_100: js/keys-ui.js
let album3dMod = null; // V_73: js/world3d-album-logic.js, loaded with the world
let week3dMod = null; // V_85: js/world3d-week-logic.js
let book3dMod = null; // V_72: js/world3d-progress-logic.js, loaded with the world
let opening = null; // V_87: a world that is still being built
/** The screen over the world while it is built: `p` from 0 to 1, null when the city is ready. */
function showOpening(p) {
  const el = $('w3d-opening');
  for (const c of el.parentElement.children) if (c !== el) c.inert = p !== null; // no button before there is a world
  if (p === null) { el.classList.add('done'); setTimeout(() => { el.hidden = true; }, 350); return; }
  el.hidden = false;
  el.classList.remove('done');
  el.style.setProperty('--p', p.toFixed(3));
  $('w3d-opening-bar').setAttribute('aria-valuenow', String(Math.round(p * 100)));
}
async function launch3dWorld(autoRoom = '') {
  if (launching3d) return;
  launching3d = true;
  if (inviteTimer) { clearTimeout(inviteTimer); inviteTimer = null; }
  audio.unlockAudio();
  const btn = $('enter-3d-btn');
  btn.setAttribute('aria-busy', 'true');
  try {
    const [f, mod, lmod, emod, tmod, bmod, amod] = await Promise.all([
      friend,
      import('./world3d.js?v=137'),
      import('./world3d-logic.js?v=137'),
      import('./world3d-events.js?v=137'),
      import('./world3d-touch.js?v=137'),
      import('./world3d-progress-logic.js?v=137'),
      import('./world3d-album-logic.js?v=137'),
      fontsReady,
    ]);
    logic3dMod = lmod;
    events3dMod = emod;
    book3dMod = bmod;
    album3dMod = amod;
    import('./world3d-week-logic.js?v=137').then((m) => { week3dMod = m; }).catch(() => {});
    import('./world3d-room-actions-logic.js?v=137').then((m) => { logic3dRoomGames = m.ROOM_GAMES; }).catch(() => {});
    if (!f) { toast('Không tải được ảnh 😵 Thử tải lại trang nhé.'); return; }
    show('3d');
    if (!started3d) {
      showOpening(0);
      opening = new mod.World3D($('world3d-canvas'), $('world3d-minimap'), {
        onHud: (h) => update3dHud(h),
        onPrize: (m) => (m.cinema ? playPrizeCinema(m) : popup.push(m)),
        onToast: (msg) => toast(world3d ? world3d.binds.words(msg) : msg),
        isTouchLayout: () => isTouchLayout,
        isCovered: () => COVERS.some((id) => $(id).open), // V_120
        onCaption: (kind, arrow) => comfortUi?.onCaption(kind, arrow), // V_79
        onGuide: (g) => comfortUi?.onGuide(g), // V_78: first five minutes, controller
        onPad: (on) => comfortUi?.onPad(on),
        onPadMenu: (s, dt) => Boolean(comfortUi?.onPadMenu(s, dt)),
        stickZoneRight: () => touchCtrl?.stickZoneRight?.() || 0,
        stickHeld: () => Boolean(touchCtrl?.stickHeld?.()),
        onOpenShop: (interaction) => openShopModal(interaction),
        onHomeDecor: () => homeUi.open('decor'), // V_116
        onTable: (what) => tableUi.on(what), // V_118
        onCloseShop: () => { const d = $('w3d-shop'); if (d?.open) d.close(); },
        onTimingGame: (g) => renderTimingGame(g),
        onDoorFade: (on) => $('w3d-door-fade')?.classList.toggle('active', !!on),
        onMpStatus: (msg) => { $('mp-status').textContent = msg; },
        onMpRoster: (list) => renderMpRoster(list),
        onStuntJump: (res) => showStuntBanner(res),
        // V_72: a goal of the city book. The banner may still show a stunt, so that one keeps it.
        onGoal: (g) => {
          const banner = $('w3d-stunt-banner');
          if (banner && !banner.hidden) toast(`${g.title} • ${g.statsText}`);
          else showStuntBanner(g);
          if (dexOpen()) renderBook();
        },
        // V_74: the two bars of a fish fight, written every frame while it lasts.
        onFight: (f) => {
          if (!f) return;
          $('w3d-fight-near').style.transform = `scaleX(${f.near.toFixed(3)})`;
          const line = $('w3d-fight-line');
          line.style.transform = `scaleX(${f.tension.toFixed(3)})`;
          line.parentElement.classList.toggle('hot', f.tension > 0.7);
          $('w3d-fight').classList.toggle('surging', f.surging);
        },
        ...photoUi.hooks, // V_107
        onAlbumLook: (text) => {
          const tag = $('w3d-vf-tag');
          tag.textContent = text || '📸 MeoGram';
          tag.classList.toggle('album', Boolean(text));
        },
        onAlbumPrint: (id) => { albumPrints.delete(id); renderAlbum(); },
        onRegionEnter: (info) => showRegionBanner(info),
        onDrift: (d) => showDriftChip(d),
        onTrial: (t) => showTrialChip(t),
        onFare: (text) => showFareChip(text),
        onParty: (v) => partyUi.show(v), // V_98
        onFestival: () => { openPhoneTab('tasks'); festivalUi.show(); },
      });
      await opening.build(showOpening);
      world3d = opening;
      world3d.setup({
        face: f.face,
        tone: f.tone,
        skin: SKINS[settings.skin],
        rewards: loadRewards(),
      });
      // V_19: the task / event / hint dock starts closed every time the world opens.
      setDockOpen(false);
      applyGlyphs($('w3d-touch'));
      // V_63: the page's own wiring is done once per page (its handlers reach the world through
      // `world3d`), so a retry after a failed open never adds a second copy of a handler.
      touchCtrl ||= tmod.createTouchController({
        $,
        getWorld3D: () => world3d,
        audio,
        STEER_MODES,
        applySteerMode,
        getSteerMode: () => currentSteerMode,
        getSide: () => world3d?.comfort.side,
        onOpenShop: () => {
          if (!currentNearShop) return false;
          openShopModal(currentNearShop);
          return true;
        },
        onDoorAction: () => {
          if (inInteriorRoom) world3d?.exitDoorBuilding?.();
          else if (currentNearDoor) world3d?.enterDoorBuilding?.(currentNearDoor);
        },
        onKioskAction: () => {
          if (currentNearKiosk) world3d?.buyStreetSnack?.();
        },
        onContextAction: () => { if (world3d) actRun?.(); }, // V_101: what the button shows is what it does
      });
      if (!wired3d.phone) { wire3dPhone(); wired3d.phone = true; }
      comfortUi ||= createComfortUi({
        $,
        getWorld: () => world3d,
        isTouchLayout: () => isTouchLayout,
        setPhoneOpen: (on) => setPhoneOpenFn(on),
        togglePhone: () => togglePhoneFn(),
        exitPhoto: () => photoUi.exit(),
        closeWheel: () => toggleToyWheel(false),
        say: () => Boolean(world3d?.remotePlayers.size) && sayUi.open(), // V_116
      });
      comfortUi.apply();
      if (!wired3d.overlays) { wire3dInteractiveOverlays(); wired3d.overlays = true; }
      keysUi ||= createKeysUi({ $, getWorld: () => world3d, toast });
      showOpening(0.92);
      await world3d.prepare();
      // V_31: only now is the world really built. A build that threw (no WebGL, lost GPU) used to
      // leave started3d true with world3d null, so every retry failed until a reload.
      started3d = true;
    } else {
      world3d.setSkin(SKINS[settings.skin]);
    }
    world3d.start();
    // The first pictures are the slow ones: the opening screen stays over them.
    const lift = () => (world3d?.running && world3d.renderer.info.render.frame < 3 ? requestAnimationFrame(lift) : showOpening(null));
    lift();
    // V_32: ?perf=1 adds the frame-rate overlay and the 60 s bench (for reading a real phone).
    const perfParam = new URLSearchParams(window.location.search).get('perf');
    if (perfParam && !world3d.perfHud) {
      import('./world3d-perf.js?v=137')
        .then((m) => m.createPerfHud(world3d, { autoBench: perfParam === 'bench' }))
        .catch((e) => console.error('perf overlay', e));
    }
    // V_40: ?touch=1 draws every tracked finger and its role (to read a missed drag on a real phone).
    if (new URLSearchParams(window.location.search).get('touch') === '1' && !world3d.touchDebug) {
      world3d.touchDebug = true;
      import('./world3d-touch-debug.js?v=137')
        .then((m) => m.startTouchDebug(world3d))
        .catch((e) => console.error('touch overlay', e));
    }
    warnNoChip();
    audio.play('boing');
    audio.startBgm();
    if (autoRoom) {
      confirmInvite(autoRoom);
    } else {
      toast('🌴 Chào mừng đến Thành Phố Mèowami! Bấm 📱 mở MeoOS hoặc tìm 3 phần thưởng!');
    }
  } catch (err) {
    console.error(err);
    // V_63: a world built but not finished (setup or wiring threw) is torn down, or its window
    // listeners and renderer stayed alive under every retry.
    if (!started3d) { try { (world3d || opening)?.dispose(); } catch (e) { console.error(e); } world3d = null; show('entrance'); showOpening(null); }
    toast('Không mở được thế giới 3D 😵');
  } finally {
    opening = null;
    launching3d = false;
    btn.removeAttribute('aria-busy');
  }
}
/** V_95: a browser that draws without the graphics chip is slow whatever the game does. Say it once, and keep it in the settings. */
function warnNoChip() {
  if (!world3d.chip?.software) return;
  $('w3d-no-chip').hidden = false;
  if (loadJSON('w3d-chip-told', false)) return;
  setTimeout(() => {
    if (!world3d?.running) return;
    saveJSON('w3d-chip-told', true);
    toast('🐢 Trình duyệt chưa dùng chip đồ họa nên sẽ giật. Cách bật: 📱 > Cài đặt > Hình ảnh');
    clearTimeout(toastTimer); // longer than other notes: there is a way to follow
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 7000);
  }, 6000);
}

// V_32: an invite link (?room=CODE) asks first: joining shows your name and character to everyone
// in that room, and a link can come from anyone. Esc or "Chơi một mình" stays solo.
function confirmInvite(rawCode) {
  const code = logic3dMod?.normalizeRoomCode?.(rawCode) || '';
  const url = new URL(window.location.href);
  if (url.searchParams.has('room')) {
    url.searchParams.delete('room');
    history.replaceState(null, '', url); // a reload does not ask again
  }
  const dlg = $('w3d-invite');
  if (!code || !dlg) return;
  $('invite-code').textContent = code;
  const done = (join) => {
    $('invite-yes').onclick = null;
    $('invite-no').onclick = null;
    dlg.oncancel = null;
    if (dlg.open) dlg.close();
    if (!join || !world3d) {
      toast('🌴 Chào mừng đến Thành Phố Mèowami! Bấm 📱 mở MeoOS hoặc tìm 3 phần thưởng!');
      return;
    }
    $('mp-code-input').value = code;
    openPhoneTab('coop');
    world3d.mp.joinRoom(code).then(() => {
      toast(`🔗 Đã vào phòng Co-Op ${code}!`);
    }).catch(() => toast(`Không tìm thấy phòng ${code} 😵`));
  };
  $('invite-yes').onclick = () => done(true);
  $('invite-no').onclick = () => done(false);
  dlg.oncancel = (e) => { e.preventDefault(); done(false); };
  if (!dlg.open) dlg.showModal();
}
// V_68: ask the browser once per load to keep this site's storage (Safari otherwise may delete it after
// about a week away), then show where that leaves the player's progress.
let persistAsked = false;
function protectSaves() {
  if (persistAsked) return;
  persistAsked = true;
  requestPersist().then((state) => {
    const line = $('w3d-save-status');
    if (line) line.textContent = persistLine(state);
  });
}

function setupSaveCode() {
  const copyBtn = $('w3d-save-copy');
  const pasteBtn = $('w3d-save-paste');
  const box = $('w3d-save-box');
  const area = $('w3d-save-code');
  const applyBtn = $('w3d-save-apply');
  if (!copyBtn || !pasteBtn || !box || !area || !applyBtn || copyBtn.dataset.wired) return;
  copyBtn.dataset.wired = '1';
  $('w3d-save-copy-site').hidden = !isCopy(window.location.href); // V_126
  $('w3d-main-site').href = MAIN;
  let armed = 0;
  const applyLabel = '♻️ Dùng mã này (thay tiến trình hiện tại)';
  const disarm = () => { armed = 0; applyBtn.textContent = applyLabel; };
  const openBox = (forPaste) => {
    box.hidden = false;
    applyBtn.hidden = !forPaste;
    pasteBtn.setAttribute('aria-expanded', String(forPaste));
    disarm();
  };
  copyBtn.addEventListener('click', async () => {
    const entries = collectSave(localStorage);
    const code = encodeSaveCode(entries, Date.now());
    openBox(false);
    area.value = code;
    let copied = false;
    try { await navigator.clipboard.writeText(code); copied = true; } catch { /* the box below still holds it */ }
    area.focus();
    area.select();
    toast(copied ? `📋 Đã copy mã lưu (${Object.keys(entries).length} mục). Dán vào ghi chú để cất nhé!` : '📋 Mã lưu ở trong ô: giữ để chọn rồi copy');
  });
  pasteBtn.addEventListener('click', () => {
    openBox(true);
    area.value = '';
    area.focus();
  });
  area.addEventListener('input', disarm);
  applyBtn.addEventListener('click', () => {
    const res = decodeSaveCode(area.value);
    if (!res.ok) { toast(saveCodeError(res.reason)); disarm(); return; }
    // Two presses, because the code replaces everything saved on this device.
    if (!armed) {
      armed = 1;
      applyBtn.textContent = `⚠️ Bấm lần nữa để thay bằng ${res.count} mục trong mã`;
      return;
    }
    world3d?.stop?.(); // the last goals are written now, not over the code
    if (applySave(localStorage, res.entries) == null) { // V_134: no room on this device: everything is as it was
      toast('⚠️ Máy hết chỗ lưu nên chưa thay được. Tiến trình cũ vẫn còn nguyên!');
      disarm();
      world3d?.start?.();
      return;
    }
    toast('♻️ Đã khôi phục tiến trình, đang tải lại...');
    setTimeout(() => location.reload(), 700);
  });
}

// V_69: the MeoOS map lists every connected beacon as a fast-travel chip (rebuilt each time the map opens).
function renderBeaconTravel() {
  const box = $('w3d-beacon-travel');
  const head = $('w3d-beacon-travel-head');
  if (!box || !world3d?.beaconTravel) return;
  const { list, count, total } = world3d.beaconTravel();
  if (head) head.textContent = `⚡ Trụ đã kết nối (${count}/${total})`;
  box.replaceChildren(...list.map((b) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-sm';
    btn.dataset.beacon = b.id;
    btn.textContent = `⚡ ${b.name}`;
    return btn;
  }));
  const empty = $('w3d-beacon-travel-empty');
  if (empty) empty.hidden = count > 0;
}

const COURSE_GROUPS = [['ring', '🛩️ Vòng trên trời'], ['buoy', '🚤 Đường biển'], ['speed', '📸 Bắn tốc độ'], ['jump', '🚀 Nhảy xa'], ['drift', '🌀 Vòng drift'], ['course', '🏁 Đua một vòng'], ['aim', '🎯 Hội chợ']];

/** V_77: the star challenges on the map screen, folded by kind (V_82): a tap pins the start. */
function renderCourses() {
  const box = $('w3d-courses');
  if (!box || !world3d?.challenges) return;
  const { stars, max, rows } = world3d.challenges.list();
  $('w3d-courses-head').textContent = `⭐ Thử thách (${stars}/${max} sao) · 🪧 Bảng gỗ ${world3d.boards.found.size}/${world3d.boards.total}`;
  const open = new Set([...box.querySelectorAll('details[open]')].map((d) => d.dataset.kind));
  const chip = (r) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-sm';
    btn.dataset.course = r.id;
    btn.setAttribute('aria-label', `${r.name}, ${r.stars} trên 3 sao. ${r.need}. Bấm để ghim điểm bắt đầu.`);
    btn.textContent = `${r.name} ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)} ${r.best || `(3★: ${r.goal})`}`;
    return btn;
  };
  box.replaceChildren(...COURSE_GROUPS.map(([kind, title]) => {
    const list = rows.filter((r) => r.kind === kind);
    const group = document.createElement('details');
    group.dataset.kind = kind;
    group.open = open.has(kind);
    const head = document.createElement('summary');
    head.textContent = `${title} · ${list.reduce((n, r) => n + r.stars, 0)}/${list.length * 3} ★`;
    const chips = document.createElement('div');
    chips.className = 'w3d-fast-travel';
    chips.append(...list.map(chip));
    group.append(head, chips);
    return group;
  }));
}
$('w3d-courses').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-course]');
  if (btn && world3d?.challenges.pin(btn.dataset.course)) setPhoneOpenFn(false);
});

$('enter-3d-btn').addEventListener('click', () => launch3dWorld());
$('w3d-btn-home').addEventListener('click', () => {
  photoUi.exit();
  toggleToyWheel(false);
  setPhoneOpenFn(false);
  touchCtrl?.resetTouchInputs?.();
  if ($('w3d-stunt-banner')) $('w3d-stunt-banner').hidden = true;
  clearTimeout(regionBannerTimer);
  if ($('w3d-region-banner')) $('w3d-region-banner').hidden = true;
  if ($('w3d-event-banner')) $('w3d-event-banner').hidden = true;
  if ($('w3d-fish-bar')) $('w3d-fish-bar').hidden = true;
  if ($('w3d-ride-bar')) $('w3d-ride-bar').hidden = true;
  if ($('w3d-touch-act')) $('w3d-touch-act').hidden = true;
  world3d?.setFullMapCanvas?.(null);
  const shopDlg = $('w3d-shop');
  if (shopDlg?.open) shopDlg.close();
  garageUi.close();
  homeUi.close();
  tableUi.close();
  sayUi.close();
  world3d?.kitchen?.close();
  const inviteDlg = $('w3d-invite');
  if (inviteDlg?.open) inviteDlg.close();
  $('w3d-door-fade')?.classList.remove('active');
  show('entrance');
});

// Auto-open 3D world and join room if opened via a friend's ?room=CODE invite link!
const inviteRoom = new URLSearchParams(window.location.search).get('room');
if (inviteRoom) {
  inviteTimer = setTimeout(() => {
    inviteTimer = null;
    launch3dWorld(inviteRoom);
  }, 250);
}

// ---------- 2. game ----------
const popup = new RewardPopup();
// V_31: while the video plays the world releases the mouse, drops held keys and keeps the player safe.
const cinema = new PrizeCinema({
  onOpen: () => world3d?.setCinemaOpen?.(true),
  onClose: () => world3d?.setCinemaOpen?.(false),
});
let cinemaUrl = null;
// Video prizes play full screen with sound: 3D prize 3 for everyone in the room (V_16), and the 2D arena's (V_33).
async function playPrizeCinema(m) {
  const r = m.reward || {};
  let src = r.videoSrc || '';
  if (r.videoKey) {
    const blob = await getBlob(r.videoKey).catch(() => null);
    if (blob) {
      if (cinemaUrl) URL.revokeObjectURL(cinemaUrl);
      cinemaUrl = URL.createObjectURL(blob);
      src = cinemaUrl;
    }
  }
  if (!src) { popup.push(m); return; }
  cinema.play({ src, title: `${r.emoji || '🎬'} ${r.title || ''}`.trim(), label: m.label || '' });
}
let lastState = null;
let comboTimer;

let arenaBest = cleanBest(loadJSON('arena-best', null));
const arenaNew = { combo: false };
const game = new Game($('arena'), {
  onState: (s) => updateHud(s),
  // V_33: a video prize (the 1000-point one by default) plays full screen with sound, like 3D prize 3.
  onMilestone: (m) => (rewardOpensCinema(m.reward) ? playPrizeCinema({ ...m, label: m.label || `⭐ ${m.at} điểm` }) : popup.push(m)),
  onEvent: (type, n) => {
    if (type === 'hit') {
      const r = updateBest(arenaBest, n);
      arenaBest = r.best;
      arenaNew.combo ||= r.newCombo && n.combo >= 5;
    } else if (type === 'ko') {
      // The records are written once per knock-out, not on every hit.
      saveJSON('arena-best', arenaBest);
      if (arenaNew.combo) game.addText(`👑 Kỷ lục mới: x${arenaBest.combo}`, game.W / 2, game.H * 0.44, { size: Math.min(game.W * 0.085, 48), max: 1.8, color: '#e5322d', pop: true });
      arenaNew.combo = false;
    } else if (type === 'combo') {
      const el = $('hud-combo');
      el.textContent = n >= arenaBest.combo && n >= 5 ? `x${n} 👑` : `x${n}`;
      clearTimeout(comboTimer);
      comboTimer = setTimeout(() => { el.textContent = ''; }, 900);
    } else if (type === 'crit') {
      const a = $('arena');
      a.classList.add('flash');
      setTimeout(() => a.classList.remove('flash'), 180);
    }
  },
});

function updateHud(s) {
  const prevScore = lastState?.score ?? 0;
  lastState = s;
  const pct = Math.max(0, (s.hp / s.maxHp) * 100);
  $('hud-life').textContent = `văn ngu ${s.kos + (s.mode === 'alive' ? 1 : 0) || 1}`;
  $('hud-hp').textContent = s.mode === 'alive' || s.hp > 0 ? `${s.hp}/${s.maxHp}` : 'K.O.';
  const fill = $('hp-fill');
  fill.style.width = `${pct}%`;
  fill.classList.toggle('mid', pct <= 60 && pct > 30);
  fill.classList.toggle('low', pct <= 30);
  $('hp-ghost').style.width = `${pct}%`;
  document.querySelector('.hp-bar').setAttribute('aria-valuenow', String(Math.round(pct)));
  const score = $('hud-score');
  score.textContent = String(s.score);
  if (s.score !== prevScore) { score.classList.remove('bump'); void score.offsetWidth; score.classList.add('bump'); }
  updateNext(s);
}

function updateNext(s) {
  if (!s) return;
  let best = null;
  for (const r of game.rewards) {
    let at = r.score;
    if (s.score >= at) {
      if (!(r.repeatEvery > 0)) continue;
      at = r.score + (Math.floor((s.score - r.score) / r.repeatEvery) + 1) * r.repeatEvery;
    }
    if (!best || at < best.at) best = { r, at };
  }
  $('hud-next').textContent = best ? `${best.r.emoji || '🎁'} ${best.at}` : '';
}

// toolbar: icons drawn in crayon, no words
const toolbar = $('toolbar');
function selectTool(id) {
  game.setTool(id);
  toolbar.querySelectorAll('.tool').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === id)));
}
function toolIcon(id) {
  const c = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = c.height = 56 * dpr;
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  setBoil(0);
  g.scale(dpr, dpr);
  g.translate(28, 28);
  drawToolIcon(g, id, 22);
  return c;
}
Object.values(TOOLS).forEach((t) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tool';
  b.dataset.tool = t.id;
  b.setAttribute('aria-pressed', String(t.id === 'grab'));
  b.setAttribute('aria-label', `${t.name} (phím ${t.key})`);
  b.append(toolIcon(t.id));
  b.addEventListener('click', () => { selectTool(t.id); audio.unlockAudio(); });
  toolbar.append(b);
});
document.addEventListener('keydown', (e) => {
  if (!$('screen-game').classList.contains('active') || popup.open || e.target.closest('input, dialog')) return;
  const t = Object.values(TOOLS).find((x) => x.key === e.key);
  if (t) selectTool(t.id);
});

// ---------- wardrobe ----------
function drawPreview(canvas, skin, f) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = 150, H = 200;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  setBoil(0);
  const u = H / 8.6;
  const L = layout(u, skin);
  const ll = L.parts.find((p) => p.name === 'llL');
  const hip = { x: W / 2, y: H - (ll.y + ll.h / 2) - u * 0.45 };
  const parts = L.parts.map((spec) => ({ spec, x: hip.x + spec.x, y: hip.y + spec.y, angle: spec.cat === 'arm' ? -spec.side * 0.12 : 0 }));
  drawCharacter(g, parts, { u, skin, tone: f.tone, face: f.face, ears: f.ears });
}

function radioGroup(container, items, current, onPick, build) {
  container.replaceChildren(...items.map((item) => {
    const el = build(item);
    el.setAttribute('role', 'radio');
    el.setAttribute('aria-checked', String(item.id === current));
    el.tabIndex = 0;
    const choose = () => {
      container.querySelectorAll('[role=radio]').forEach((x) => x.setAttribute('aria-checked', 'false'));
      el.setAttribute('aria-checked', 'true');
      onPick(item.id);
    };
    el.addEventListener('click', choose);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
    return el;
  }));
}

async function openWardrobe() {
  const f = await friend;
  if (!f) return;
  radioGroup($('skin-grid'), SKIN_ORDER.map((id) => SKINS[id]), settings.skin, (id) => {
    settings.skin = id; saveSettings(); audio.play('pop');
    game.setLook({ skin: SKINS[id] });
    world3d?.setSkin(SKINS[id]);
  }, (skin) => {
    const card = document.createElement('div');
    card.className = 'skin-card';
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    drawPreview(c, skin, f);
    const label = document.createElement('span');
    label.textContent = skin.name;
    card.append(c, label);
    return card;
  });
  radioGroup($('bg-grid'), BG_ORDER.map((id) => BACKGROUNDS[id]), settings.background, (id) => {
    settings.background = id; saveSettings();
    game.setLook({ background: id });
  }, (bg) => {
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.textContent = `${bg.emoji} ${bg.name}`;
    return chip;
  });
  $('wardrobe').showModal();
}
$('btn-wardrobe').addEventListener('click', openWardrobe);
$('w3d-btn-wardrobe').addEventListener('click', openWardrobe);

// ---------- 3. 3D world HUD, Crayon Smartphone (MeoOS) & Mobile Controls ----------
const MEOGRAM_FEED = [
  { user: '@chim_beo', time: '2 phút trước', text: 'Ra Bến Tàu Giải Trí leo Tàu Lượn Meo lúc hoàng hôn phê chữ ê kéo dài luôn 🎢🌅', likes: 56 },
  { user: '@pho_beo_official', time: '6 phút trước', text: 'Phố Đêm Đèn Lồng lên đèn lung linh rồi nè! Ghé làm tô phở nóng xong quẩy karaoke đê 🏮🍜', likes: 74 },
  { user: '@van_ngu_official', time: '14 phút trước', text: 'Vừa lái Xe Buýt Mèowami 6 chỗ chở cả hội bạn lẫn mấy bác NPC dạo quanh phố siêu vui 🚌💨', likes: 92 },
  { user: '@anh_thien_van', time: '21 phút trước', text: 'Lên Đồi Hoàng Hôn ngắm kính thiên văn ở Đài Thiên Văn Meo nhìn thấy cả Đảo Đôi Mèo Con luôn 🔭✨', likes: 118 },
  { user: '@mim_dak', time: '33 phút trước', text: 'Phóng mô tô qua cầu treo hồng vàng sang Đảo Đôi Mèo Con săn 3 quà rồi mở MeoOS cày nhiệm vụ nè 🏝️🎯', likes: 85 },
];

const SHOP_SPECIAL_LABELS = {
  clearWanted: '🚓 Báo cáo xóa sạch sao truy nã (Miễn phí)',
  healRest: '💖 Nghỉ ngơi hồi sức & Chạy nhanh 20s',
  megaCash: '💼 Ca làm thêm VIP (+💵 80)',
  paint: '🎨 Phun sơn neon ngẫu nhiên cho xe (Miễn phí)',
  accessory: '🎭 Thử phụ kiện ngẫu nhiên (Miễn phí)',
};

// V_45: one "go to" chip per co-op friend (rebuilt only when the list of friends changes).
let warpKey = '';
function syncWarpChips(peers = []) {
  const key = peers.map((p) => `${p.id}:${p.name}`).join('|');
  if (key === warpKey) return;
  warpKey = key;
  const wrap = $('mp-warp-wrap');
  const box = $('mp-warp');
  if (!wrap || !box) return;
  wrap.hidden = peers.length === 0;
  box.replaceChildren(...peers.map((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-sm';
    b.dataset.warp = p.id;
    b.textContent = `🚀 ${p.name}`;
    b.setAttribute('aria-label', `Dịch chuyển tới chỗ ${p.name}`);
    return b;
  }));
}

function renderMpRoster(list) {
  const ul = $('mp-roster');
  ul.replaceChildren(...list.map((p) => {
    const li = document.createElement('li');
    li.textContent = `${p.isHost ? '👑' : '🧑'} ${p.name}`;
    return li;
  }));
  for (const id of ['mp-copy', 'mp-leave']) $(id).hidden = !list.length; // V_129: also when the host closed the room
  const pill = $('w3d-mp-pill');
  if (list.length > 0) {
    pill.hidden = false;
    pill.textContent = `👥 ${list.length}`;
  } else {
    pill.hidden = true;
  }
}

function renderTasksPane(tasks, hud = {}) {
  const lockNote = $('task-lock-note');
  const startBtn = $('task-btn-start');
  const skipBtn = $('task-btn-skip');
  const rankEl = $('task-rank');
  const completedEl = $('task-completed');
  const streakEl = $('task-streak');
  const summaryEl = $('task-active-summary');
  const milestonesEl = $('task-milestones');

  const tState = tasks || {
    unlocked: false,
    completedCount: 0,
    streak: 0,
    mult: 1,
    rank: { badge: '🖍️', title: 'Tân Binh Mèowami' },
    unlockedAccessories: [],
    activeTask: null,
  };

  const unlocked = !!tState.unlocked;
  if (lockNote) {
    lockNote.textContent = unlocked
      ? '🔓 Đã mở khóa Nhiệm Vụ Bất Tận Mèowami!'
      : `🔒 Tìm đủ 3 phần thưởng chính (${hud.collected ?? 0}/${hud.total ?? 3}) để mở khóa chuỗi Nhiệm Vụ Mèowami!`;
    lockNote.classList.toggle('unlocked', unlocked);
  }
  if (startBtn) startBtn.disabled = !unlocked;
  const shift = Boolean(tState.taxiShift);
  if (skipBtn) skipBtn.hidden = !((unlocked || shift) && tState.activeTask);
  const taxiBtn = $('task-btn-taxi');
  if (taxiBtn) {
    const label = shift ? '🏁 Nghỉ ca taxi' : '🚕 Vào ca taxi';
    if (taxiBtn.textContent !== label) taxiBtn.textContent = label;
    taxiBtn.setAttribute('aria-pressed', String(shift));
  }
  const cookBtn = $('task-btn-kitchen');
  const cookLabel = world3d?.kitchen?.phoneLabel;
  if (cookBtn && cookLabel && cookBtn.textContent !== cookLabel) cookBtn.textContent = cookLabel;
  festivalUi.draw();
  const faresEl = $('task-fares');
  if (faresEl) {
    const log = tState.fareLog || { rides: 0, five: 0 };
    const text = `🚕 Đã chở ${log.rides} khách · ${log.five} chuyến 5★`;
    if (faresEl.textContent !== text) faresEl.textContent = text;
  }

  const rank = tState.rank || { badge: '🖍️', title: 'Tân Binh Mèowami' };
  if (rankEl) rankEl.textContent = `${rank.badge} ${rank.title}`;
  if (completedEl) completedEl.textContent = String(tState.completedCount ?? 0);
  if (streakEl) streakEl.textContent = `${tState.streak ?? 0} (x${tState.mult ?? 1})`;

  const unlockedSet = new Set(tState.unlockedAccessories || []);
  const completed = tState.completedCount || 0;
  const activeAcc = hud.activeAccessory || world3d?.accessory || 'none';
  milestonesEl?.querySelectorAll('[data-accessory]').forEach((el) => {
    const acc = el.dataset.accessory;
    const at = Number(el.dataset.at) || 0;
    const earned = unlockedSet.has(acc) || completed >= at;
    const equipped = earned && activeAcc === acc;
    el.classList.toggle('unlocked', earned);
    el.classList.toggle('active', earned);
    el.classList.toggle('equipped', equipped);
    el.setAttribute('aria-pressed', String(equipped));
    if ('disabled' in el) el.disabled = !earned;
    const reqEl = el.querySelector('.task-ms-req');
    if (reqEl) reqEl.textContent = equipped ? '✨ Đang đeo' : earned ? '✅ Đã mở' : `${at} NV`;
  });

  if (summaryEl) {
    if (!unlocked && !tState.activeTask) {
      summaryEl.textContent = 'Tìm đủ 3 phần thưởng 🎁 để mở khóa chuỗi nhiệm vụ. Trong lúc chờ, vào ca taxi kiếm tiền nhé!';
    } else if (tState.activeTask) {
      const t = tState.activeTask;
      const arrow = tState.activeTargetArrow || '🎯';
      const dist = tState.activeTargetDist ?? 0;
      summaryEl.textContent = `${t.emoji || '🎯'} ${t.title}: ${t.description} (📍 ${t.target?.landmark || 'Mèowami'} • ${arrow} ${dist}m • ⏳ ${Math.max(0, Math.ceil(t.timeLeft ?? 0))}s)`;
    } else {
      summaryEl.textContent = 'Chưa có nhiệm vụ nào. Bấm "🎲 Nhận nhiệm vụ ngẫu nhiên" để bắt đầu!';
    }
  }
}

let allFoundNotified = false;
let currentNearShop = null;
let currentNearRoomSpot = null;
let currentRoomSeated = null;
let logic3dRoomGames = null;
let currentNearDoor = null;
let currentNearKiosk = null;
let currentNearRide = null;
let currentNearFishingSpot = null;
let currentFishingPhase = 'idle';
let currentActiveRide = null;
let actRun = null; // what a tap on the touch action button does now
let inInteriorRoom = false;
let currentStreetEvent = null;
let currentActiveToy = 'confetti';
let touchCtrl = null;
let lastHintsKey = '';
let lastDexKey = '';

function syncNowPlayingUI(label = null) {
  const el = $('w3d-now-playing');
  if (!el) return;
  const raw = label || audio.getNowPlayingLabel?.() || '🍃 Làng Mèo • ☀️ Nắng Sáng';
  el.textContent = raw.startsWith('🎵') ? raw : `🎵 ${raw}`;
}

function renderDexGrid(container, entries, isFish) {
  if (!container) return;
  const list = Array.isArray(entries) ? entries : [];
  container.replaceChildren(...list.map((sp) => {
    const caught = Boolean(sp.caught);
    const badge = document.createElement('div');
    badge.className = caught ? 'dex-badge caught' : 'dex-badge';

    const ico = document.createElement('span');
    ico.className = 'dex-badge-ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.textContent = caught ? (sp.emoji || (isFish ? '🐟' : '🦋')) : '❔';

    const info = document.createElement('div');
    info.className = 'dex-badge-info';

    const name = document.createElement('span');
    name.className = 'dex-badge-name';
    name.textContent = caught ? (sp.name || sp.id) : 'Chưa bắt được';

    const sub = document.createElement('span');
    sub.className = 'dex-badge-sub';
    if (caught) {
      sub.textContent = isFish && sp.bestCm
        ? `${sp.bestCm}cm • x${sp.count || 1}`
        : `Đã bắt x${sp.count || 1}`;
    } else {
      sub.textContent = 'Chưa khám phá';
    }

    info.append(name, sub);
    badge.append(ico, info);
    return badge;
  }));
}

const dexOpen = () => { const p = $('pane-dex'); return Boolean(p && !p.hidden && !$('w3d-phone')?.hidden); };

function goalRow(v) {
  const row = document.createElement('div');
  row.className = `book-goal${v.complete ? ' done' : ''}`;
  row.dataset.goal = v.id;
  const ico = document.createElement('span');
  ico.className = 'book-ico';
  ico.setAttribute('aria-hidden', 'true');
  ico.textContent = v.icon;
  const mid = document.createElement('div');
  mid.className = 'book-mid';
  const name = document.createElement('strong');
  name.textContent = v.name;
  const note = document.createElement('span');
  note.textContent = v.complete ? 'Xong hết rồi!' : v.note;
  const bar = document.createElement('div');
  bar.className = 'book-bar';
  const fill = document.createElement('i');
  fill.style.width = `${Math.round(v.ratio * 100)}%`;
  bar.append(fill);
  mid.append(name, note, bar);
  const right = document.createElement('span');
  right.className = 'book-right';
  right.textContent = v.complete ? '✅' : v.steps > 1 ? `${v.done}/${v.steps}` : `💵 ${v.cash}`;
  if (v.cash) right.title = `+💵 ${v.cash}`;
  row.append(ico, mid, right);
  return row;
}

/** V_72: the goals of the city book, drawn when the pane opens and when a goal is won. */
function renderBook() {
  hoodUi.draw();
  talesUi.draw();
  const book = world3d?.book;
  const rules = book3dMod;
  if (!book || !rules) return;
  book.flush();
  const p = book.p;
  const score = rules.bookScore(p);
  const pct = Math.round((score.done / Math.max(1, score.total)) * 100);
  $('book-title').textContent = p.title ? `🎖️ ${p.title}` : 'Chưa đeo danh hiệu';
  $('book-count').textContent = `${score.done}/${score.total}`;
  $('book-bar').setAttribute('aria-valuenow', String(pct));
  $('book-bar').firstElementChild.style.width = `${pct}%`;
  // V_85: the three goals of the week, the same for everyone.
  if (week3dMod) {
    const left = week3dMod.daysLeft();
    $('book-week-title').textContent = `🗓️ Tuần này • ${left > 1 ? `còn ${left} ngày` : 'hôm nay là ngày cuối'} • xong cả ba thêm 💵 ${week3dMod.WEEK.allCash}`;
    $('book-week').replaceChildren(...week3dMod.goalsOf(book.week.week).map((g) => goalRow(rules.goalView({ ...book.week, sets: {} }, g))));
  }
  const near = rules.closestGoals(p, 3);
  const nearEl = $('book-near');
  if (near.length) nearEl.replaceChildren(...near.map(goalRow));
  else nearEl.textContent = 'Ra phố chơi một vòng đi, sổ tự ghi.';
  const wrap = $('book-groups');
  const open = new Set([...wrap.querySelectorAll('details[open]')].map((d) => d.dataset.group));
  wrap.replaceChildren(...rules.GOAL_GROUPS.map((g) => {
    const views = rules.GOALS.filter((x) => x.group === g.id).map((x) => rules.goalView(p, x));
    const box = document.createElement('details');
    box.className = 'book-group';
    box.dataset.group = g.id;
    box.open = open.has(g.id);
    const sum = document.createElement('summary');
    const label = document.createElement('span');
    label.textContent = g.name;
    const n = document.createElement('strong');
    n.textContent = `${views.filter((v) => v.complete).length}/${views.length}`;
    sum.append(label, n);
    const list = document.createElement('div');
    list.className = 'book-list';
    list.append(...views.map(goalRow));
    box.append(sum, list);
    return box;
  }));
  $('book-titles').replaceChildren(...rules.earnedTitles(p).map((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip-sm${t === p.title ? ' active' : ''}`;
    b.setAttribute('aria-pressed', String(t === p.title));
    b.textContent = `🎖️ ${t}`;
    b.addEventListener('click', () => { book.wear(t); renderBook(); });
    return b;
  }));
}

function renderDexPane(collection, hud = {}) {
  const c = collection || world3d?.getCollectionSnapshot?.() || null;
  const petId = hud.petId || world3d?.petId || 'cat';
  const activeAcc = hud.activeAccessory || world3d?.accessory || 'none';

  $('w3d-pet-btns')?.querySelectorAll('[data-pet]').forEach((el) => {
    const on = el.dataset.pet === petId;
    el.classList.toggle('active', on);
    el.setAttribute('aria-pressed', String(on));
  });

  if (!c) return;

  const fishKey = (c.fishEntries || []).map((f) => `${f.caught ? 1 : 0}:${f.bestCm || 0}:${f.count || 0}`).join(',');
  const critterKey = (c.critterEntries || []).map((b) => `${b.caught ? 1 : 0}:${b.count || 0}`).join(',');
  const dexKey = `${c.fishCaughtSpecies}|${c.crittersCaughtSpecies}|${c.landmarksVisited}|${c.balloonsPopped}|${c.fireworksLaunched}|${activeAcc}|${petId}|${fishKey}|${critterKey}`;
  if (dexKey === lastDexKey) return;
  lastDexKey = dexKey;

  const fishCountEl = $('dex-fish-count');
  if (fishCountEl) fishCountEl.textContent = `${c.fishCaughtSpecies ?? 0}/${c.fishTotalSpecies ?? 20}`;
  const critterCountEl = $('dex-critter-count');
  if (critterCountEl) critterCountEl.textContent = `${c.crittersCaughtSpecies ?? 0}/${c.crittersTotalSpecies ?? 10}`;
  const landmarkCountEl = $('dex-landmark-count');
  if (landmarkCountEl) landmarkCountEl.textContent = `${c.landmarksVisited ?? 0}/${c.landmarksTotal ?? 8}`;
  const extrasCountEl = $('dex-extras-count');
  if (extrasCountEl) extrasCountEl.textContent = `🎈${c.balloonsPopped ?? 0} • 🎆${c.fireworksLaunched ?? 0}`;

  const unlockedSet = new Set(c.unlockedAccessories || []);
  const totalSpecies = c.totalUniqueSpecies ?? ((c.fishCaughtSpecies || 0) + (c.crittersCaughtSpecies || 0));
  $('dex-milestones')?.querySelectorAll('[data-dex-acc]').forEach((el) => {
    const acc = el.dataset.dexAcc;
    const at = Number(el.dataset.at) || 0;
    const earned = unlockedSet.has(acc) || totalSpecies >= at;
    const equipped = earned && activeAcc === acc;
    el.classList.toggle('unlocked', earned);
    el.classList.toggle('active', earned);
    el.classList.toggle('equipped', equipped);
    el.setAttribute('aria-pressed', String(equipped));
    if ('disabled' in el) el.disabled = !earned;
    const reqEl = el.querySelector('.task-ms-req');
    if (reqEl) reqEl.textContent = equipped ? '✨ Đang đeo' : earned ? '✅ Đã mở' : `${at} loài`;
  });

  renderDexGrid($('dex-fish-grid'), c.fishEntries, true);
  renderDexGrid($('dex-critter-grid'), c.critterEntries, false);
}

const touchMql = window.matchMedia?.('(pointer: coarse), (max-width: 760px), (max-height: 500px) and (max-width: 960px)');
let isTouchLayout = Boolean(touchMql?.matches);
let goalArrowDeg = 0;
touchMql?.addEventListener?.('change', (e) => { isTouchLayout = e.matches; });
let currentSteerMode = loadJSON('w3d-steer-mode', 'arrows');
if (!['arrows', 'wheel', 'stick'].includes(currentSteerMode)) currentSteerMode = 'arrows';

const TOY_FALLBACK = {
  confetti: { id: 'confetti', icon: '🎉', name: 'Pháo Giấy' },
  balloon: { id: 'balloon', icon: '💧', name: 'Bóng Nước' },
  boombox: { id: 'boombox', icon: '📻', name: 'Loa Nhảy Phố' },
  skate: { id: 'skate', icon: '🛹', name: 'Ván Turbo' },
};
const STEER_GLYPHS = { arrows: 'arrows', wheel: 'wheel', stick: 'stick' };

const hoodUi = createNeighboursUi({ $, getWorld: () => world3d, closePhone: () => setPhoneOpenFn(false) }); // V_102
const photoUi = createPhotoUi({ // V_107
  $, toast, getWorld: () => world3d,
  beforeOpen: () => { toggleToyWheel(false); setPhoneOpenFn(false); },
  openFeed: () => openPhoneTab('feed'),
  onAlbum: () => renderAlbum(),
  onPost: (raw) => {
    const nick = String(loadJSON('mp-name', 'Văn ngu') || 'Văn ngu').trim().replace(/\s+/g, '_');
    const post = {
      ...raw,
      user: raw.user || `@${nick}`,
      time: raw.time || (raw.districtName ? `📍 ${raw.districtName} • Vừa xong` : 'Vừa xong'),
      text: raw.text || raw.caption || 'Khoảnh khắc tuyệt đẹp tại Thành Phố Mèowami! 📸',
    };
    MEOGRAM_FEED.unshift(post);
    if (MEOGRAM_FEED.length > 25) MEOGRAM_FEED.length = 25;
    renderMeogramFeed();
    return post;
  },
});
const talesUi = createStoriesUi({ $, getWorld: () => world3d, closePhone: () => setPhoneOpenFn(false) }); // V_104
/** V_96, V_112: what F does at a festival: [icon, what it does, the picture on the touch button]. */
const FESTIVAL_ACTS = {
  santa: ['🎅', 'nói chuyện với ông già Noel', 'gift'], choir: ['🎶', 'chỉ huy ca đoàn mèo', 'hand'],
  lion: ['🦁', 'múa lân', 'hand'], wrap: ['🟩', 'gói bánh Tết', 'hand'], word: ['🖌️', 'xin chữ ông đồ', 'talk'],
};
const GLYPH_FACE = { gift: '🎁', hand: '✋', talk: '💬' };
const festivalUi = createFestivalUi({ $, getWorld: () => world3d, closePhone: () => setPhoneOpenFn(false) }); // V_96
const partyUi = createPartyUi({ $, getWorld: () => world3d, closePhone: () => setPhoneOpenFn(false), touch: () => isTouchLayout, padOn: () => Boolean(comfortUi?.padOn) }); // V_98

function getToyInfo(toyId) {
  return world3d?.toyItem?.(toyId) || events3dMod?.getToyItem?.(toyId) || TOY_FALLBACK[toyId] || TOY_FALLBACK.confetti;
}

function syncToySelectionUI(toyId) {
  const toy = getToyInfo(toyId);
  currentActiveToy = toy.id;
  const cornerBtn = $('w3d-btn-toy');
  if (cornerBtn) cornerBtn.textContent = toy.icon;
  const touchBadge = $('w3d-touch-toy-badge');
  if (touchBadge) touchBadge.textContent = toy.icon;
  const wheel = $('w3d-toy-wheel');
  wheel?.querySelectorAll('[data-toy]').forEach((slot) => {
    const on = slot.dataset.toy === toy.id;
    slot.classList.toggle('active', on);
    slot.setAttribute('aria-pressed', String(on));
  });
}

function applySteerMode(mode, notifyWorld = true) {
  const clean = STEER_MODES.includes(mode) ? mode : 'arrows';
  currentSteerMode = clean;
  saveJSON('w3d-steer-mode', clean);
  const wrap = $('w3d-steer-wrap');
  if (wrap) wrap.dataset.steerMode = clean;
  const modeBtn = $('w3d-steer-mode-btn');
  if (modeBtn) {
    modeBtn.dataset.steerIcon = clean;
    setGlyph(modeBtn, STEER_GLYPHS[clean]);
  }
  $('w3d-steer-choices')?.querySelectorAll('[data-steer-choice]').forEach((btn) => {
    const on = btn.dataset.steerChoice === clean;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  const wheelEl = $('w3d-steer-wheel');
  if (wheelEl) {
    wheelEl.style.setProperty('--steer-angle', '0deg');
    wheelEl.style.transform = '';
    wheelEl.setAttribute('aria-valuenow', '0');
  }
  const stickKnob = $('w3d-steer-stick-knob');
  if (stickKnob) stickKnob.style.transform = '';
  if (notifyWorld) {
    world3d?.setTouchDrive?.({ steer: 0 });
    world3d?.setSteerMode?.(clean);
  }
}

// V_51: the PvP switch: the host flips it, friends see the room's setting.
let pvpKey = '';
function syncPvpToggle(h) {
  const key = `${h.mpRoom}|${h.mpHost}|${h.pvp}`;
  if (key === pvpKey) return;
  pvpKey = key;
  const b = $('mp-pvp');
  if (!b) return;
  b.hidden = !h.mpRoom;
  b.disabled = !h.mpHost;
  b.setAttribute('aria-checked', String(Boolean(h.pvp)));
  b.textContent = `⚔️ PvP: ${h.pvp ? 'Bật' : 'Tắt'}${h.mpHost ? '' : ' (chủ phòng chọn)'}`;
}

/** V_102: what a press does with the neighbour in front of you. */
function neighbourPrompt({ name, act, what }, touch) {
  const key = touch ? 'Chạm 💬' : 'Bấm F';
  if (act === 'give') return touch ? `🎁 Chạm 🎁 để đưa cho ${name}` : `🎁 Bấm F để đưa cho ${name}`;
  if (act === 'offer' || act === 'story') return `📖 ${key} để nghe ${name} kể: ${what}`; // V_104
  if (act === 'sing') return touch ? `🎤 Chạm 💬 để hát với ${name}` : `🎤 Bấm F để hát với ${name}`;
  if (act === 'wish') return `🧧 ${key} để chúc Tết ${name}`; // V_112
  if (act === 'ask') return `❗ ${key} để giúp ${name}: ${what}`;
  return act === 'greet' ? `💬 ${key} để chào ${name}` : `💬 ${key} để tám với ${name}`;
}

function update3dHud(h) {
  lastHudSnap = h;
  comfortUi?.onHud(h);
  const touchWords = isTouchLayout && !comfortUi?.padOn; // V_78: a controller on a phone reads its own buttons
  syncWarpChips(h.peers);
  partyUi.phone(); // V_98
  syncPvpToggle(h);
  currentNearShop = h.nearShop || null;
  currentNearDoor = h.nearDoor || null;
  currentNearKiosk = h.nearKiosk || null;
  currentNearRide = h.nearRide || null;
  currentNearFishingSpot = h.nearFishingSpot || null;
  currentFishingPhase = h.fishing?.phase || 'idle';
  currentActiveRide = h.activeRide || null;
  inInteriorRoom = !!h.activeInterior;
  currentNearRoomSpot = h.nearRoomSpot || null;
  currentRoomSeated = h.roomSeated || null;
  currentStreetEvent = h.streetEvent || null;

  setText($('w3d-prizes-count'), `🎁 ${h.collected}/${h.total}`);
  const catPill = $('w3d-luckycat-pill');
  if (catPill && h.luckyCats) {
    const { found, total, radar } = h.luckyCats;
    setText(catPill, radar != null && found < total ? `🐱 ${found}/${total} · 📡 ${Math.round(radar)}m` : `🐱 ${found}/${total}`);
    catPill.classList.toggle('w3d-luckycat-near', radar != null);
  }
  setText($('w3d-cash-pill'), `💵 ${h.cash ?? 500}`);
  setText($('w3d-time-pill'), h.timeLabel || '☀️ Ngày');
  const weatherPill = $('w3d-weather-pill');
  if (weatherPill && h.weather) {
    const wIcon = h.weather.icon || '☀️';
    const wLabel = h.weather.label || 'Nắng Đẹp';
    setText(weatherPill, h.weather.rainbowActive ? `${wIcon} ${wLabel} 🌈` : `${wIcon} ${wLabel}`);
  }
  const districtPill = $('w3d-district-pill');
  if (districtPill) {
    setText(districtPill, h.district ? `${h.district.icon} ${h.district.name}` : '📍 Mèowami');
    if (h.district?.badgeBg) {
      districtPill.style.background = `var(--grain), ${h.district.badgeBg}`;
      districtPill.style.color = h.district.badgeFg || 'var(--ink)';
    }
  }
  const mpPill = $('w3d-mp-pill');
  if (mpPill && typeof h.peersCount === 'number') {
    if (h.peersCount > 0) {
      mpPill.hidden = false;
      setText(mpPill, `👥 ${h.peersCount + 1}`);
    } else if (!world3d?.mp?.connected) {
      mpPill.hidden = true;
    }
  }
  setText($('w3d-wanted'), h.wanted > 0 ? '⭐'.repeat(h.wanted) : '');
  if (h.combat) renderCombatHud(h.combat);

  const isPassenger = !!(h.ridingPeer || h.ridingCar);
  const onFoot = !h.inCar && !isPassenger;

  const carBadge = $('w3d-car-badge');
  if (h.inCar) {
    const icon = h.vehicleKind === 'plane' ? '✈️' : h.vehicleKind === 'heli' ? '🚁' : h.vehicleKind === 'boat' ? '🚤' : h.vehicleKind === 'bike' ? '🏍️' : '🚗';
    const seatInfo = (h.seatCount || 0) > 1 ? ` (${1 + (h.passengerCount || 0)}/${h.seatCount})` : '';
    carBadge.hidden = false;
    setText(carBadge, `${icon} ${h.speedKmh} km/h • ${h.inCar}${seatInfo}`);
  } else if (isPassenger) {
    carBadge.hidden = false;
    setText(carBadge, `🪑 Ngồi nhờ: ${h.ridingPeer || h.ridingCar || 'Xe bạn'}`);
  } else {
    carBadge.hidden = true;
  }

  // Nitro meter (desktop pill + mobile circular button bar)
  const nitroPct = Math.max(0, Math.min(100, Math.round(h.nitro ?? 100)));
  const nitroPill = $('w3d-nitro-pill');
  const nitroFill = $('w3d-nitro-fill');
  const nitroBar = $('w3d-nitro-bar');
  const touchNitro = $('w3d-touch-nitro');
  if (nitroPill) {
    nitroPill.hidden = !h.inCar;
    nitroPill.classList.toggle('boosting', !!h.boosting);
  }
  if (nitroFill) nitroFill.style.width = `${nitroPct}%`;
  if (nitroBar) nitroBar.style.width = `${nitroPct}%`;
  if (touchNitro) touchNitro.classList.toggle('boosting', !!h.boosting);

  // Sync active toy, toy cooldown ring & steering mode from engine HUD state
  if (h.activeToy && h.activeToy !== currentActiveToy) {
    syncToySelectionUI(h.activeToy);
  }
  const cdRatio = Math.max(0, Math.min(1, h.toyCooldownRatio ?? 0));
  const cdPct = Math.round(cdRatio * 100);
  for (const toyBtn of [$('w3d-btn-toy'), $('w3d-touch-toy')]) {
    if (!toyBtn) continue;
    toyBtn.classList.toggle('cooling', cdPct > 0);
    toyBtn.style.setProperty('--cd-pct', String(cdPct));
  }
  if (h.steerMode && h.steerMode !== currentSteerMode && STEER_MODES.includes(h.steerMode)) {
    applySteerMode(h.steerMode, false);
  }

  // Dynamic Street Event banner
  const eventBanner = $('w3d-event-banner');
  if (eventBanner) {
    if (h.streetEvent) {
      const ev = h.streetEvent;
      const evIcon = ev.icon || ev.emoji || '⚡';
      eventBanner.hidden = false;
      setText($('w3d-event-title'), `${evIcon} ${ev.title || 'Sự kiện đường phố'}`);
      setText($('w3d-event-meta'), `${ev.arrow || '📍'} ${Math.round(ev.distance ?? 0)}m • ⏳ ${Math.max(0, Math.ceil(ev.timeLeft ?? 0))}s`);
    } else {
      eventBanner.hidden = true;
    }
  }

  // Contextual Fishing & Scenic Ride bars
  const isFishing = currentFishingPhase !== 'idle';
  const fishBar = $('w3d-fish-bar');
  if (fishBar) {
    fishBar.hidden = !isFishing;
    fishBar.classList.toggle('bite', currentFishingPhase === 'bite');
    fishBar.classList.toggle('fight', currentFishingPhase === 'fight');
    const fishMsg = $('w3d-fish-msg');
    if (fishMsg && isFishing) {
      fishMsg.textContent = currentFishingPhase === 'fight' ? (touchWords ? '💪 Chạm để kéo, ❗ thì buông tay' : '💪 Bấm F để kéo, ❗ thì buông tay')
        : currentFishingPhase === 'bite'
        ? '❗ Cá cắn câu rồi! Giật ngay!'
        : '🎣 Đợi cá cắn câu...';
    }
  }

  const rideBar = $('w3d-ride-bar');
  if (rideBar) {
    rideBar.hidden = !currentActiveRide;
    const rideTitle = $('w3d-ride-title');
    if (rideTitle && currentActiveRide) {
      setText(rideTitle, currentActiveRide.name || `${currentActiveRide.emoji || '🎡'} Đang ngắm cảnh`);
    }
  }
  $('screen-3d').classList.toggle('bar-on', isFishing || Boolean(currentActiveRide)); // V_122: a message moves above the bar's buttons
  $('screen-3d').classList.toggle('in-car', !carBadge.hidden); // V_135: on a small phone a notice goes under the speed

  // Smart context-switching mobile controls!
  const touchEl = $('w3d-touch');
  const nextMode = h.inCar ? ((h.vehicleKind === 'heli' || h.vehicleKind === 'plane') ? 'heli' : 'drive') : 'foot';
  if (touchEl.dataset.mode !== nextMode) {
    touchEl.dataset.mode = nextMode;
    touchCtrl?.onModeChange?.(nextMode);
  }
  const carBtn = $('w3d-touch-car');
  if (carBtn) {
    setGlyph(carBtn, (h.inCar || isPassenger) ? 'exit' : 'car');
    const highlightCar = Boolean(h.nearCar || h.inCar || h.bus?.board);
    carBtn.classList.toggle('near', highlightCar);
    carBtn.classList.toggle('highlight', highlightCar);
    // Contextual like the other action buttons: on foot it only shows when a vehicle is close.
    carBtn.hidden = Boolean(onFoot && !h.nearCar && !h.bus?.board);
  }
  $('w3d-touch-pass').hidden = !((onFoot && h.nearPeerCar) || (h.inCar && h.nearNpcForRide) || h.bus?.wheel);
  $('w3d-btn-say').hidden = !h.peersCount; // V_116
  const shopBtn = $('w3d-touch-shop');
  if (shopBtn) {
    const showShopOrKiosk = Boolean(onFoot && (h.nearShop || h.nearKiosk));
    shopBtn.hidden = !showShopOrKiosk;
    if (showShopOrKiosk) {
      const isKiosk = !h.nearShop && Boolean(h.nearKiosk);
      setGlyph(shopBtn, isKiosk ? 'cup' : 'shop');
      shopBtn.setAttribute('aria-label', isKiosk ? 'Mua trà sữa vỉa hè' : 'Mở cửa hàng');
    }
  }
  const doorBtn = $('w3d-touch-door');
  if (doorBtn) {
    doorBtn.hidden = !(onFoot && (h.nearDoor || h.activeInterior));
    const locked = String(Boolean(h.nearDoor && !h.activeInterior && h.doorLocked)); // V_61
    if (doorBtn.getAttribute('aria-disabled') !== locked) doorBtn.setAttribute('aria-disabled', locked);
  }

  const actBtn = $('w3d-touch-act');
  if (actBtn) {
    const showAct = (run) => { actBtn.hidden = false; actRun = run; };
    actBtn.classList.toggle('bite', currentFishingPhase === 'bite');
    if (isFishing) {
      showAct(() => world3d.reelFishing());
      setGlyph(actBtn, 'hook');
      actBtn.setAttribute('aria-label', currentFishingPhase === 'bite' ? 'Giật cần câu ngay' : 'Kéo cần câu');
    } else if (currentRoomSeated) {
      showAct(() => world3d.roomAction());
      const table = currentRoomSeated === 'table'; // V_118
      setGlyph(actBtn, table ? 'dice' : 'stand');
      actBtn.setAttribute('aria-label', table ? 'Chơi cờ' : 'Đứng dậy');
    } else if (inInteriorRoom && currentNearRoomSpot) {
      showAct(() => world3d.roomAction());
      setGlyph(actBtn, roomSpotGlyph(currentNearRoomSpot));
      actBtn.setAttribute('aria-label', currentNearRoomSpot.label);
    } else if (currentActiveRide) {
      showAct(() => world3d.exitScenicRide());
      setGlyph(actBtn, 'exit');
      actBtn.setAttribute('aria-label', 'Xuống khỏi công trình');
    } else if (onFoot && h.range) { // V_101
      showAct(() => world3d.range.act());
      const plays = h.range === 'on';
      setGlyph(actBtn, plays ? 'exit' : 'hand');
      actBtn.setAttribute('aria-label', plays ? 'Nghỉ bắn' : 'Chơi bắn lon');
    } else if (onFoot && h.festival) { // V_96
      if (world3d.tet.on) showAct(() => world3d.tet.act()); // V_112
      else showAct(() => world3d.festival.act());
      const [, words, glyph] = FESTIVAL_ACTS[h.festival];
      setGlyph(actBtn, glyph);
      actBtn.setAttribute('aria-label', words[0].toUpperCase() + words.slice(1));
    } else if (onFoot && h.neighbour) { // V_102
      showAct(() => world3d.neighbours.act());
      const gives = h.neighbour.act === 'give';
      setGlyph(actBtn, gives ? 'gift' : 'talk');
      actBtn.setAttribute('aria-label', gives ? `Đưa đồ cho ${h.neighbour.name}` : h.neighbour.act === 'ask' ? `Giúp ${h.neighbour.name}: ${h.neighbour.what}` : h.neighbour.act === 'wish' ? `Chúc Tết ${h.neighbour.name}` : `Trò chuyện với ${h.neighbour.name}`);
    } else if (onFoot && h.story) { // V_104
      showAct(() => world3d.stories.act());
      setGlyph(actBtn, 'hand');
      actBtn.setAttribute('aria-label', `${h.story.name}: ${h.story.verb}`);
    } else if (onFoot && h.buffalo && (h.buffalo.off || !h.nearCar)) {
      showAct(() => world3d.animals.act());
      setGlyph(actBtn, h.buffalo.off ? 'exit' : 'buffalo');
      actBtn.setAttribute('aria-label', h.buffalo.off ? 'Xuống lưng trâu' : 'Cưỡi trâu');
    } else if (onFoot && h.nearRide) {
      showAct(() => world3d.boardScenicRide(currentNearRide.id));
      setGlyph(actBtn, 'ride');
      actBtn.setAttribute('aria-label', `Lên ${h.nearRide.name || 'công trình ngắm cảnh'}`);
    } else if (onFoot && h.nearFishingSpot) {
      showAct(() => world3d.startFishing(currentNearFishingSpot));
      setGlyph(actBtn, 'hook');
      actBtn.setAttribute('aria-label', `Câu cá tại ${h.nearFishingSpot.name || 'bờ nước'}`);
    } else if (onFoot && h.nearCritter) {
      showAct(() => world3d.catchNearbyCritter());
      setGlyph(actBtn, 'net');
      actBtn.setAttribute('aria-label', `Bắt ${h.nearCritter.name || 'sinh vật'}`);
    } else if (onFoot && h.nearFireworkStand) {
      showAct(() => world3d.launchFireworks());
      setGlyph(actBtn, 'burst');
      actBtn.setAttribute('aria-label', 'Bắn pháo hoa bãi biển');
    } else if (onFoot && h.nearBeacon) {
      showAct(() => world3d.activateNearbyBeacon());
      setGlyph(actBtn, 'star');
      actBtn.setAttribute('aria-label', h.nearBeacon.unlocked ? `Trụ ${h.nearBeacon.name} đã kích hoạt` : `Kích hoạt Trụ ${h.nearBeacon.name}`);
    } else if (onFoot && currentNearRoomSpot) {
      showAct(() => world3d.roomAction());
      setGlyph(actBtn, roomSpotGlyph(currentNearRoomSpot));
      actBtn.setAttribute('aria-label', currentNearRoomSpot.label);
    } else {
      actBtn.hidden = true;
      actRun = null;
    }
  }

  const goalEl = $('w3d-goal');
  if (goalEl) {
    const g = h.goal;
    // Touch screens (phones, iPad): no goal chip. It sat over the road ahead; the minimap and the
    // "Gợi ý" panel still point to the goals.
    const showGoal = !isTouchLayout && Boolean(g) && !isFishing && g.dist > 6;
    goalEl.hidden = !showGoal;
    if (showGoal) {
      setText($('w3d-goal-ico'), g.emoji);
      setText($('w3d-goal-dist'), `${g.dist}m`);
      // Keep the angle continuous so the arrow turns the short way across ±180°.
      const delta = ((((g.bearing - goalArrowDeg) % 360) + 540) % 360) - 180;
      goalArrowDeg += delta;
      goalEl.style.setProperty('--goal-deg', `${goalArrowDeg}deg`);
      goalEl.classList.toggle('near', g.dist < 40);
      if (logic3dMod?.goalAriaLabel) goalEl.setAttribute('aria-label', logic3dMod.goalAriaLabel(g));
    }
  }

  // In a vehicle the prompt already lists the driving keys; the long tip would cover the nitro meter.
  const tip = $('w3d-tip');
  if (tip) tip.hidden = !onFoot;

  const prompt = $('w3d-prompt');
  if (h.boarding) {
    // V_61: getting into a car takes a moment.
    prompt.hidden = false;
    setText(prompt, h.boarding.jack ? '🚗 Đang kéo tài xế ra khỏi xe…' : '🚪 Đang mở cửa xe…');
  } else if (h.buffalo?.off) {
    prompt.hidden = false;
    setText(prompt, touchWords ? '🐃 Chạm 🚪 để xuống' : '🐃 Bấm F để xuống');
  } else if (h.bus?.ride) {
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `🚌 Chạm 🚪 để xuống${h.bus.wheel ? ' • 🪑 để xin lái' : ''}`
      : `🚌 Bấm F để xuống${h.bus.wheel ? ' • G để xin lái' : ''}`;
  } else if (isPassenger) {
    const rideLabel = h.ridingPeer || h.ridingCar || 'Xe bạn';
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `🪑 Ngồi nhờ ${rideLabel} • Chạm 🚪 để xuống`
      : `🪑 Đang ngồi xe của ${rideLabel} • Bấm F để xuống`;
  } else if (h.inCar) {
    if (h.rescue) { // V_97
      prompt.hidden = false;
      setText(prompt, touchWords ? `🚨 Bấm còi 📢 để vào ca ${h.rescue}` : `🚨 Bấm H (còi) để vào ca ${h.rescue} • F: Xuống xe`);
    } else if (h.nearNpcForRide) {
      const npcName = typeof h.nearNpcForRide === 'string' ? h.nearNpcForRide : (h.nearNpcForRide.name || 'bạn');
      prompt.hidden = false;
      prompt.textContent = touchWords
        ? `🪑 Chạm 🪑 để mời ${npcName} lên xe! • 🚪: Xuống`
        : `🪑 Bấm G để mời ${npcName} lên xe! • F: Xuống`;
    } else {
      prompt.hidden = touchWords;
      prompt.textContent = (h.vehicleKind === 'heli' || h.vehicleKind === 'plane')
        ? '✈️ Space: Bay lên • Shift: Hạ xuống • F: Xuống'
        : '🔥 Shift: Nitro • Space: Drift • C: Camera • F: Xuống xe';
    }
  } else if (isFishing || currentActiveRide) {
    prompt.hidden = true;
  } else if (currentRoomSeated) {
    prompt.hidden = false;
    if (currentRoomSeated === 'table') setText(prompt, touchWords ? '🎲 Chạm 🎲 để chơi cờ, kéo cần để đứng dậy' : '🎲 Bấm F để chơi cờ, đi để đứng dậy'); // V_118
    else setText(prompt, touchWords ? '🧍 Chạm 🧍 hoặc kéo cần để đứng dậy' : '🧍 Bấm F hoặc đi để đứng dậy');
  } else if (currentNearRoomSpot) {
    const what = currentNearRoomSpot.verb;
    const face = roomSpotGlyph(currentNearRoomSpot) === 'hand' ? '✋' : currentNearRoomSpot.emoji; // V_116
    prompt.hidden = false;
    setText(prompt, touchWords ? `${currentNearRoomSpot.emoji} Chạm ${face} để ${what}` : `${currentNearRoomSpot.emoji} Bấm F để ${what}`);
  } else if (h.nearInteriorExit) {
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? '🚪 Chạm 🚪 hoặc đi vào thảm xanh để ra phố'
      : '🚪 Bấm F hoặc đi vào thảm xanh để ra phố';
  } else if (h.nearDoor && h.doorLocked) {
    // V_61: chased by the police: the doors stay shut.
    prompt.hidden = false;
    setText(prompt, '🚨 Đang bị truy đuổi: cửa đóng, cắt đuôi cảnh sát trước!');
  } else if (h.nearDoor) {
    const doorLabel = h.nearDoor.label || h.nearDoor.name || 'Tòa nhà';
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `🚪 Chạm 🚪 để vào ${doorLabel}`
      : `🚪 Bấm F để vào ${doorLabel}`;
  } else if (h.nearShop) {
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `🛍️ Chạm 🛍️ để gặp ${h.nearShop.workerName}`
      : `🛍️ Bấm F để nói chuyện với ${h.nearShop.workerName}`;
  } else if (onFoot && h.neighbour) { // V_102
    prompt.hidden = false;
    setText(prompt, neighbourPrompt(h.neighbour, touchWords));
  } else if (onFoot && h.story) { // V_104
    prompt.hidden = false;
    setText(prompt, `${h.story.icon} ${touchWords ? 'Chạm ✋' : 'Bấm F'} để ${h.story.verb}`);
  } else if (h.nearPeerCar) {
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `🪑 Chạm 🪑 để ngồi nhờ xe ${h.nearPeerCar}`
      : `🪑 Bấm G để ngồi nhờ xe ${h.nearPeerCar}`;
  } else if (h.bus?.board) {
    prompt.hidden = false;
    setText(prompt, touchWords ? '🚌 Chạm 🚗 để lên xe buýt (miễn phí)' : '🚌 Bấm F để lên xe buýt (miễn phí)');
  } else if (h.nearCar) {
    const nearCarLabel = typeof h.nearCar === 'string' ? h.nearCar : 'xe';
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `🚗 Chạm 🚗 để lái ${nearCarLabel}`
      : `🚗 Bấm F để lái ${nearCarLabel}`;
  } else if (h.range) {
    prompt.hidden = world3d.range.st?.t > 5; // on an upright phone it lies over the lowest shelf
    if (h.range === 'on') setText(prompt, touchWords ? '🎯 Kéo để ngắm, chạm nút súng để bắn. Chạm 🚪 để nghỉ' : '🎯 Chuột trái để bắn. Bấm F để nghỉ');
    else setText(prompt, touchWords ? '🎯 Chạm ✋ để chơi bắn lon' : '🎯 Bấm F để chơi bắn lon');
  } else if (h.festival) {
    prompt.hidden = false;
    const [icon, words, glyph] = FESTIVAL_ACTS[h.festival];
    setText(prompt, `${icon} ${touchWords ? `Chạm ${GLYPH_FACE[glyph]}` : 'Bấm F'} để ${words}`);
  } else if (h.buffalo) {
    prompt.hidden = false;
    setText(prompt, touchWords ? '🐃 Chạm 🐃 để cưỡi trâu' : '🐃 Bấm F để cưỡi trâu');
  } else if (h.nearRide) {
    const rideName = h.nearRide.name || 'Công trình ngắm cảnh';
    const rideEmoji = h.nearRide.emoji || '🎡';
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `${rideEmoji} Chạm ${rideEmoji} để lên ${rideName}`
      : `${rideEmoji} Bấm F để lên ${rideName}`;
  } else if (h.nearFishingSpot) {
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `🎣 Chạm 🎣 để câu cá tại ${h.nearFishingSpot.name}`
      : `🎣 Bấm F để câu cá tại ${h.nearFishingSpot.name}`;
  } else if (h.nearCritter) {
    const cEmoji = h.nearCritter.emoji || '🦋';
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? `${cEmoji} Chạm ${cEmoji} để bắt ${h.nearCritter.name}`
      : `${cEmoji} Bấm F để bắt ${h.nearCritter.name}`;
  } else if (h.nearFireworkStand) {
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? '🎆 Chạm 🎆 để bắn pháo hoa bãi biển!'
      : '🎆 Bấm F để bắn pháo hoa bãi biển!';
  } else if (h.nearBeacon) {
    prompt.hidden = false;
    if (h.nearBeacon.unlocked) {
      setText(prompt, `⚡ Trụ ${h.nearBeacon.name} đã kích hoạt • Mở điện thoại (P) > Map để dịch chuyển`);
    } else {
      prompt.textContent = touchWords
        ? `⚡ Chạm ★ để kích hoạt Trụ ${h.nearBeacon.name} (+💵 120)`
        : `⚡ Bấm F để kích hoạt Trụ ${h.nearBeacon.name} (+💵 120)`;
    }
  } else if (h.nearKiosk) {
    prompt.hidden = false;
    prompt.textContent = touchWords
      ? '🧋 Chạm 🧋 để mua trà sữa (-💵 15)'
      : '🧋 Bấm F để mua trà sữa vỉa hè (-💵 15)';
  } else if (h.bus?.stop) {
    prompt.hidden = false;
    setText(prompt, `🚏 ${h.bus.stop}${h.bus.eta == null ? '' : h.bus.eta <= 5 ? ': xe tới rồi!' : `: xe tới sau ~${Math.ceil(h.bus.eta / 5) * 5}s`}`);
  } else {
    prompt.hidden = true;
  }
  if (!prompt.hidden && comfortUi?.padOn) prompt.textContent = padWords(prompt.textContent);
  else if (!prompt.hidden && !touchWords) { const own = world3d?.binds.words(prompt.textContent); if (own && own !== prompt.textContent) prompt.textContent = own; }

  const hints = h.hints || [];
  // V_31: while the dock is closed the list is hidden, so distances and arrows (which change every
  // metre) do not rebuild it. It still updates when a prize is found or unlocked, and in full when the dock opens.
  const dockClosed = $('w3d-dock-panel')?.hidden;
  const hintsKey = hints.map((it) => `${it.collected ? 1 : 0}:${it.locked ? 1 : 0}:${dockClosed ? '' : `${it.arrow || ''}:${it.dist ?? ''}`}:${it.title || ''}`).join('|');
  if (hintsKey !== lastHintsKey) {
    lastHintsKey = hintsKey;
    const list = $('w3d-hint-list');
    list.replaceChildren(...hints.map((item) => {
      const li = document.createElement('li');
      if (item.collected) li.className = 'done';
      const text = document.createElement('span');
      text.textContent = item.collected
        ? `✅ ${item.title}`
        : `${item.emoji} ${item.hint}`;
      const dist = document.createElement('span');
      dist.className = 'w3d-hint-dist';
      setText(dist, item.collected ? 'Đã nhận' : item.locked ? 'Khóa' : `${item.arrow} ${item.dist}m`);
      li.append(text, dist);
      return li;
    }));
  }

  // Active task HUD card
  const taskCard = $('w3d-task-card');
  const activeTask = h.tasks?.activeTask;
  if (taskCard) {
    if (activeTask) {
      taskCard.hidden = false;
      setText($('w3d-task-title'), `${activeTask.emoji || '🎯'} ${activeTask.title}`);
      setText($('w3d-task-meta'), `🔥 x${h.tasks.mult ?? 1} • ⏳ ${Math.max(0, Math.ceil(activeTask.timeLeft ?? 0))}s • +💵 ${activeTask.baseReward ?? 0}`);
      setText($('w3d-task-desc'), activeTask.description || '');
      const arrow = h.tasks.activeTargetArrow || '🎯';
      const dist = h.tasks.activeTargetDist ?? 0;
      setText($('w3d-task-target'), `📍 ${activeTask.target?.landmark || 'Mèowami'} • ${arrow} ${dist}m`);
    } else {
      taskCard.hidden = true;
    }
  }
  updateDockSummary(activeTask, h.streetEvent);

  if (!$('w3d-phone').hidden) {
    syncNowPlayingUI(h.nowPlaying);
    if (h.weather?.mode) {
      $('w3d-weather-btns')?.querySelectorAll('[data-weather]').forEach((x) => {
        const on = x.dataset.weather === h.weather.mode;
        x.classList.toggle('active', on);
        x.setAttribute('aria-pressed', String(on));
      });
    }
    renderTasksPane(h.tasks, h);
    renderDexPane(h.collection, h);
  }

  if (h.total > 0 && h.collected === h.total && !allFoundNotified) {
    allFoundNotified = true;
    toast('🎉 Đỉnh quá! Đã tìm đủ 3 phần thưởng Mèowami & mở khóa Nhiệm Vụ Bất Tận!');
  }
}

let armory = null;
/** V_120: windows you read while the city waits behind them. Not the furniture plan or the quick phrases: there you look at the world. */
const COVERS = ['w3d-shop', 'w3d-garage', 'w3d-table', 'w3d-invite', 'w3d-armory', 'wardrobe'];
const garageUi = createGarageUi({ $, getWorld: () => world3d, onCalled: () => setPhoneOpenFn(false) });
const homeUi = createHomeUi({ $, getWorld: () => world3d, onGone: () => setPhoneOpenFn(false) }); // V_116
const tableUi = createTableUi({ $, getWorld: () => world3d, toast: (t) => toast(t), onGone: () => setPhoneOpenFn(false) }); // V_118
const sayUi = createSayUi({ $, getWorld: () => world3d, toast: (t) => toast(t) });
function openShopModal(interaction) {
  if (!interaction || !world3d) return;
  // V_24: both gun vendors open the armory instead of the plain list.
  if (interaction.armory) {
    if (!armory) armory = createArmory({ $, getWorld: () => world3d, getLogic: () => world3d.combat.logic, toast });
    armory.open(interaction);
    return;
  }
  const targetId = interaction.buildingId || interaction.id;
  $('shop-title').textContent = interaction.name;

  const distTag = $('shop-district-tag');
  if (distTag) {
    let districtText = '';
    if (interaction.district) {
      if (typeof interaction.district === 'object') {
        districtText = `${interaction.district.icon || '📍'} ${interaction.district.name || ''}`.trim();
      } else {
        const dObj = logic3dMod?.DISTRICTS?.find((d) => d.id === interaction.district);
        districtText = dObj ? `${dObj.icon} ${dObj.name}` : String(interaction.district);
      }
    } else if (logic3dMod?.BUILDINGS && logic3dMod?.DISTRICTS) {
      const b = logic3dMod.BUILDINGS.find((x) => x.id === targetId);
      const dObj = b ? logic3dMod.DISTRICTS.find((d) => d.id === b.district) : null;
      if (dObj) districtText = `${dObj.icon} ${dObj.name}`;
    }
    if (districtText) {
      distTag.hidden = false;
      distTag.textContent = districtText;
    } else {
      distTag.hidden = true;
    }
  }

  $('shop-worker-quote').textContent = `🧑 ${interaction.workerName}: "${interaction.workerQuote}"`;
  const syncBal = () => { $('shop-balance').textContent = `Ví của bạn: 💵 ${world3d.cash}`; };
  syncBal();

  // V_74: the fish buyer's order of the day.
  const orderEl = $('shop-order');
  orderEl.hidden = !interaction.order;
  if (interaction.order) {
    $('shop-order-title').textContent = interaction.order.title;
    $('shop-order-list').replaceChildren(...interaction.order.rows.map((row) => { const li = document.createElement('li'); li.textContent = row; return li; }));
  }

  const items = Array.isArray(interaction.items) ? interaction.items : [];
  const itemsEl = $('shop-items');
  itemsEl.replaceChildren(...items.map((item) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn shop-item-btn';
    const nameSpan = document.createElement('span');
    nameSpan.textContent = item.name;
    const priceSpan = document.createElement('span');
    priceSpan.className = 'shop-price';
    priceSpan.textContent = item.note || (item.price > 0 ? `💵 ${item.price}` : 'Miễn phí');
    b.append(nameSpan, priceSpan);
    b.addEventListener('click', () => {
      if (!world3d.buyShopItem(targetId, item.id)) return;
      syncBal();
      // V_25: a combat vendor's rows depend on what you own or wear: redraw them after a purchase.
      if (interaction.vendorKind && world3d.nearVendor()) openShopModal(world3d.vendorInteraction());
    });
    return b;
  }));

  const kitchenBtn = $('shop-kitchen-btn');
  kitchenBtn.hidden = !world3d.kitchen.at(targetId); // V_91
  kitchenBtn.onclick = () => { $('w3d-shop').close(); world3d.kitchen.show(targetId); };
  const homeBtn = $('shop-home-btn'); // V_116
  const sale = world3d.home.sale(targetId);
  homeBtn.hidden = !sale;
  if (sale) homeBtn.textContent = `🏡 Mua nhà này (💵 ${sale.price})`;
  homeBtn.onclick = () => { $('w3d-shop').close(); homeUi.open('list'); };
  const garageBtn = $('shop-garage-btn');
  garageBtn.hidden = interaction.specialAction !== 'paint'; // V_90
  garageBtn.onclick = () => { $('w3d-shop').close(); garageUi.open(true); };

  const specialBtn = $('shop-special-btn');
  if (specialBtn) {
    if (interaction.specialAction) {
      specialBtn.hidden = false;
      specialBtn.textContent = SHOP_SPECIAL_LABELS[interaction.specialAction] || `✨ ${interaction.specialAction}`;
      specialBtn.onclick = () => {
        if (world3d.runBuildingSpecial?.(targetId)) syncBal();
      };
    } else {
      specialBtn.hidden = true;
      specialBtn.onclick = null;
    }
  }

  const helpBtn = $('shop-help-btn');
  helpBtn.hidden = interaction.helpLabel === null;
  // V_21: inside a room, helping the worker is the room's timing game (up to +💵 95).
  const roomGame = inInteriorRoom && world3d?.interiorState?.layout?.kind;
  helpBtn.textContent = roomGame
    ? `💼 Phụ việc: ${(logic3dRoomGames?.[roomGame] || ['Phụ việc', '💼'])[1]} ${(logic3dRoomGames?.[roomGame] || ['Phụ việc'])[0]} (tới +💵 95)`
    : (interaction.helpLabel || `💼 Phụ việc (+💵 ${interaction.helpReward || 50})`);
  helpBtn.onclick = () => {
    if (roomGame) {
      const dlgEl = $('w3d-shop');
      if (dlgEl?.open) dlgEl.close();
      world3d.startTimingGame?.();
      return;
    }
    if (world3d.helpShopWorker(targetId)) syncBal();
  };

  const dlg = $('w3d-shop');
  if (!dlg.open) dlg.showModal();
}

// V_23: combat HUD (hurt and adrenaline edge, the touch attack glyph); V_25: status rows and hotbar.
function paintRow(el, kind, states, text, now, max) {
  if (!el || !states) return;
  const sig = states.join('');
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;
  if (el.children.length !== states.length) {
    el.replaceChildren(...states.map(() => { const i = document.createElement('i'); i.className = `st-ico st-${kind}`; return i; }));
  }
  states.forEach((st, i) => { el.children[i].className = `st-ico st-${kind} ${st}`; });
  el.setAttribute('aria-valuenow', String(now));
  el.setAttribute('aria-valuemax', String(max));
  el.setAttribute('aria-valuetext', text);
}
const ATTACK_GLYPH = { melee: 'fist', bolt: 'rod' };
function renderCombatHud(c) {
  // V_25: status rows (vests, hearts, bolts) and the hotbar. Icons only change when their state does.
  const status = $('w3d-status');
  if (status) {
    // Minecraft layout on every screen: hearts left and stamina right, just above the hotbar.
    // V_27: the rows live inside the hotbar block, so phones in portrait can pin the whole block to the bottom.
    const home = $('w3d-hotbar-wrap');
    if (home && status.parentElement !== home) home.prepend(status);
    if (home) home.hidden = Boolean(c.blocked && !c.dead);
    status.hidden = Boolean(c.blocked && !c.dead);
    paintRow($('w3d-hearts'), 'heart', c.hearts, `${c.hp}/${c.maxHp}`, c.hp, c.maxHp);
    paintRow($('w3d-vests'), 'vest', c.vests, String(c.armor), c.armor, 100);
    paintRow($('w3d-bolts'), 'bolt', c.bolts, `${c.stamina}/${c.staminaMax}`, c.stamina, c.staminaMax);
    $('w3d-hearts').classList.toggle('low', c.hp > 0 && c.hp / c.maxHp < 0.3);
    $('w3d-vests').classList.toggle('none', c.armor <= 0 && !c.worn);
    $('w3d-bolts').classList.toggle('exhausted', Boolean(c.exhausted));
  }
  const bar = $('w3d-hotbar');
  if (bar && c.hotbar) {
    bar.hidden = Boolean(c.blocked);
    $('w3d-ammo-line').hidden = Boolean(c.blocked);
    if (bar.children.length !== c.hotbar.length) {
      bar.replaceChildren(...c.hotbar.map((h) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hb-slot';
        b.dataset.key = String(h.key);
        b.innerHTML = `<span class="hb-key">${h.key}</span><img alt=""><span class="hb-ammo"></span>`;
        b.addEventListener('click', () => world3d?.selectWeaponSlot?.(h.key));
        return b;
      }));
    }
    c.hotbar.forEach((h, i) => {
      const b = bar.children[i];
      const sig = `${h.id}|${h.active}|${h.ammo}`;
      if (b.dataset.sig === sig) return;
      b.dataset.sig = sig;
      b.classList.toggle('on', h.active);
      b.classList.toggle('empty', !h.id);
      b.dataset.rarity = h.rarity || '';
      const img = b.querySelector('img');
      if (h.icon && img.getAttribute('src') !== h.icon) img.src = h.icon;
      b.querySelector('.hb-ammo').textContent = h.ammo === null ? '' : String(h.ammo);
      b.setAttribute('aria-pressed', String(h.active));
      b.setAttribute('aria-label', h.id ? `${h.key}: ${h.name}${h.ammo === null ? '' : `, ${h.ammo} viên`}` : `${h.key}: trống`);
      b.title = h.name || '';
    });
    const line = $('w3d-ammo-line');
    const ammo = c.reloading ? 'Thay đạn…' : (c.mag === null ? '' : ` · ${c.mag}/${c.reserve}`);
    setText(line, c.reloading ? `${c.weaponName} · Thay đạn…` : `${c.weaponName}${ammo}`);
    line.classList.toggle('reloading', c.reloading);
  }
  const hurt = $('w3d-hurt');
  if (hurt) {
    hurt.classList.toggle('on', c.hurt);
    hurt.classList.toggle('adrenaline', c.adrenaline && !c.hurt && !c.dead);
    hurt.classList.toggle('dead', c.dead);
  }
  const atk = $('w3d-touch-attack');
  if (atk) {
    const fair = world3d?.range?.on; // V_101: the cork gun of the stall
    setGlyph(atk, fair ? 'fire' : ATTACK_GLYPH[c.mode] || 'fire');
    // V_28: empty hands cannot attack, so the button says so and dims instead of promising a hit.
    atk.setAttribute('aria-label', fair ? 'Bắn' : c.empty ? 'Không cầm vũ khí' : `Tấn công bằng ${c.weaponName}`);
    atk.setAttribute('aria-disabled', String(Boolean(c.empty && !fair)));
  }
  const sc = $('w3d-touch-scope');
  if (sc) {
    sc.hidden = !c.scope;
    sc.classList.toggle('on', Boolean(c.scoped));
    sc.setAttribute('aria-pressed', String(Boolean(c.scoped)));
  }
  const scope = $('w3d-scope');
  if (scope) {
    scope.hidden = !c.scoped;
    if (c.scoped) setText($('w3d-scope-zoom'), `x${c.zoom || c.scope}`);
  }
  // V_55: the touch zoom slider shows while scoped; the knob sits at the current zoom (top = max).
  const ss = $('w3d-scope-slider');
  if (ss) {
    const r = c.scoped ? c.scopeRange : null;
    if (ss.hidden !== !r) ss.hidden = !r;
    if (r) {
      const key = `${r[0]}|${r[1]}|${c.zoom}`;
      if (ss.dataset.key !== key) {
        ss.dataset.key = key;
        const t = r[1] > r[0] ? (c.zoom - r[0]) / (r[1] - r[0]) : 0;
        ss.style.setProperty('--ss-pos', String(1 - t));
        ss.setAttribute('aria-valuemin', String(r[0]));
        ss.setAttribute('aria-valuemax', String(r[1]));
        ss.setAttribute('aria-valuenow', String(c.zoom));
        ss.setAttribute('aria-valuetext', `x${c.zoom}`);
        setText($('w3d-scope-knob-val'), `x${c.zoom}`);
      }
    }
  }
  const rl = $('w3d-touch-reload');
  if (rl) {
    rl.hidden = c.mag === null;
    rl.classList.toggle('busy', c.reloading);
  }
}

// V_21: the room timing game overlay. The world owns the state; this only draws it.
function renderTimingGame(g) {
  const box = $('w3d-timing');
  if (!box) return;
  box.hidden = !g;
  $('screen-3d').classList.toggle('timing-on', Boolean(g)); // V_122: a notice never hides the needle
  if (!g) return;
  $('w3d-timing-title').textContent = `${g.emoji} ${g.verb}`;
  const zone = $('w3d-timing-zone');
  zone.style.left = `${((g.zone.c - g.zone.w / 2) * 100).toFixed(2)}%`;
  zone.style.width = `${(g.zone.w * 100).toFixed(2)}%`;
  $('w3d-timing-mark').style.left = `${(g.pos * 100).toFixed(2)}%`;
  const dots = $('w3d-timing-dots');
  const marks = [0, 1, 2].map((i) => (i < g.results.length ? (g.results[i] ? '⭐' : '💫') : '⚪')).join(' ');
  if (dots.textContent !== marks) dots.textContent = marks;
  box.classList.toggle('done', Boolean(g.done));
  $('w3d-timing-press').disabled = Boolean(g.done);
}
$('w3d-timing-press')?.addEventListener('pointerdown', (e) => { e.preventDefault(); world3d?.pressTimingGame?.(); });
$('w3d-timing-press')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); });

// V_19: one side dock holds the active task, the street event and the prize hints.
// Closed, it is a single chip that sums up what is running (e.g. "🏁 116s · 🐱 60s").
function setDockOpen(open) {
  const panel = $('w3d-dock-panel');
  const btn = $('w3d-dock-toggle');
  if (!panel || !btn) return;
  panel.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', open ? 'Đóng bảng nhiệm vụ, sự kiện và gợi ý' : 'Mở bảng nhiệm vụ, sự kiện và gợi ý');
  $('w3d-dock').classList.toggle('open', open);
  if (open) $('w3d-dock').classList.remove('fresh');
}
$('w3d-dock-toggle')?.addEventListener('click', () => setDockOpen($('w3d-dock-panel').hidden));
// V_20: retract from the panel itself too: the ◂ edge tab, or a tap on the task title.
$('w3d-dock-retract')?.addEventListener('click', () => setDockOpen(false));
document.querySelector('#w3d-task-card .w3d-task-head')?.addEventListener('click', () => setDockOpen(false));

let lastDockSummary = '';
function updateDockSummary(task, ev) {
  const parts = [];
  if (task) parts.push(`${task.emoji || '🎯'} ${Math.max(0, Math.ceil(task.timeLeft ?? 0))}s`);
  if (ev) parts.push(`${ev.icon || ev.emoji || '⚡'} ${Math.max(0, Math.ceil(ev.timeLeft ?? 0))}s`);
  const text = parts.length ? parts.join(' · ') : '🗺️';
  const key = `${task?.title || ''}|${ev?.title || ''}`;
  const el = $('w3d-dock-summary');
  if (el && el.textContent !== text) el.textContent = text;
  // Something new started while the dock is closed: pulse the chip once so it gets noticed.
  if (key !== lastDockSummary) {
    if ((task || ev) && $('w3d-dock-panel')?.hidden) {
      const dock = $('w3d-dock');
      dock.classList.remove('fresh');
      void dock.offsetWidth;
      dock.classList.add('fresh');
    }
    lastDockSummary = key;
  }
}

let stuntBannerTimer = null;
let regionBannerTimer = null;
let lastFocusEl = null;
const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpeg|webp);base64,/i;

/** V_50: the time-trial clock (null hides it). Writes only on change. */
function showTrialChip(t) {
  const chip = $('w3d-trial-chip');
  if (!chip) return;
  if (!t) { chip.hidden = true; return; }
  const text = t.text || `⏱️ ${t.time} · ${t.gate}/${t.gates}${t.best ? ` · 🏆 ${t.best}` : ''}`;
  if (chip.textContent !== text) chip.textContent = text;
  chip.hidden = false;
}

/** V_70: how the taxi passenger feels, as stars (null hides it). The world calls this only on change. */
function showFareChip(text) {
  const chip = $('w3d-fare-chip');
  if (!chip) return;
  chip.textContent = text || '';
  chip.hidden = !text;
}

/** V_49: the live drift combo (null hides it). Writes only on change. */
function showDriftChip(d) {
  const chip = $('w3d-drift-chip');
  if (!chip) return;
  if (!d) { chip.hidden = true; return; }
  const mul = `x${d.mul}`;
  const pts = String(d.points);
  const mulEl = $('w3d-drift-mul');
  const ptsEl = $('w3d-drift-pts');
  if (mulEl && mulEl.textContent !== mul) mulEl.textContent = mul;
  if (ptsEl && ptsEl.textContent !== pts) ptsEl.textContent = pts;
  chip.dataset.level = d.level || 0; // V_82: the boost charge
  chip.hidden = false;
}

function showStuntBanner(res) {
  const banner = $('w3d-stunt-banner');
  if (!banner || !res) return;
  const titleEl = $('w3d-stunt-title');
  const statsEl = $('w3d-stunt-stats');
  if (titleEl) titleEl.textContent = res.title || '🚀 CÚ NHẢY SIÊU ĐỈNH!';
  if (statsEl) {
    const dist = typeof res.distance === 'number' ? res.distance : (res.distance ?? 0);
    const air = typeof res.airTime === 'number' ? res.airTime : (res.airTime ?? 0);
    const rew = res.reward ?? 0;
    statsEl.textContent = res.statsText ? res.statsText : res.isGoal
      ? `Bàn #${dist} • +💵 ${rew}`
      : res.isDrift
      ? `${dist} điểm • ${air}s • +💵 ${rew}`
      : `${dist}m • ${air}s • +💵 ${rew}`;
  }
  banner.hidden = true;
  void banner.offsetWidth;
  banner.hidden = false;
  clearTimeout(stuntBannerTimer);
  stuntBannerTimer = setTimeout(() => { banner.hidden = true; }, 3600);
}

/** V_67: Genshin/Endfield-inspired region arrival banner with theme variables & 3.4s auto-hide. */
function showRegionBanner(info) {
  const banner = $('w3d-region-banner');
  if (!banner || !info) return;
  banner.style.setProperty('--region-accent', info.accent || '#4df5ff');
  banner.style.setProperty('--region-bg', info.badgeBg || '#fff7d6');
  banner.style.setProperty('--region-fg', info.badgeFg || '#26221f');
  const codeEl = $('w3d-region-code');
  const tagEl = $('w3d-region-tag');
  const bEl = $('w3d-region-beacons');
  const titleEl = $('w3d-region-title');
  const subEl = $('w3d-region-sub');
  if (codeEl) codeEl.textContent = info.code || 'M-01';
  if (tagEl) tagEl.textContent = info.tag || '';
  if (bEl) bEl.textContent = `⚡ ${info.unlockedCount ?? 0}/${info.totalBeacons ?? 16}`;
  if (titleEl) titleEl.textContent = `${info.icon || '📍'} ${info.name || ''}`.trim();
  if (subEl) subEl.textContent = info.subtitle || '';
  banner.hidden = true;
  void banner.offsetWidth;
  banner.hidden = false;
  clearTimeout(regionBannerTimer);
  regionBannerTimer = setTimeout(() => { banner.hidden = true; }, 3400);
}

function toggleToyWheel(forceOpen) {
  const wheel = $('w3d-toy-wheel');
  const btn = $('w3d-btn-toy');
  if (!wheel) return;
  const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : wheel.hidden;
  if (nextOpen === !wheel.hidden) return;
  if (nextOpen) {
    lastFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  wheel.hidden = !nextOpen;
  if (btn) btn.setAttribute('aria-expanded', String(nextOpen));
  if (nextOpen) {
    syncToySelectionUI(currentActiveToy);
    audio.play('pop');
    const activeSlot = wheel.querySelector(`[data-toy="${currentActiveToy}"]`) || $('w3d-toy-close');
    activeSlot?.focus?.();
  } else {
    const target = lastFocusEl;
    lastFocusEl = null;
    if (target?.isConnected) target.focus();
  }
}

// V_73: the album. A print is read from IndexedDB once per page; a save code brings the list back without it.
const albumPrints = new Map();

/** The small print of a picture, or its icon until it is there. */
function printInto(pic, id, alt) {
  if (!albumPrints.has(id)) {
    albumPrints.set(id, getBlob(album3dMod.albumPrintKey(id)).then((b) => (b ? URL.createObjectURL(b) : null)));
  }
  albumPrints.get(id).then((url) => {
    if (!url) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = alt;
    pic.replaceChildren(img);
  });
}

function goThere(at, name) {
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'chip-sm';
  go.textContent = '📍 Chỉ đường';
  go.setAttribute('aria-label', `Chỉ đường tới ${name}`);
  go.addEventListener('click', () => { world3d?.pinPlace?.(at); setPhoneOpenFn(false); });
  return go;
}

/** V_110: this week's photo theme, on top of the feed. */
function renderPhotoTheme(album) {
  const v = album.theme.view();
  const pic = el('div', 'album-pic');
  const ico = el('span', '', v.icon);
  ico.setAttribute('aria-hidden', 'true');
  pic.append(ico);
  if (v.done) printInto(pic, v.print, `Ảnh của bạn: ${v.name}`);
  const box = el('div', 'theme-text');
  box.append(
    el('small', '', `🗓️ Đề tài tuần này • ${v.days > 1 ? `còn ${v.days} ngày` : 'hôm nay là ngày cuối'}`),
    el('strong', '', v.name),
    el('p', '', v.done ? '✅ Chụp rồi! Thứ hai có đề tài mới.' : `${v.parts.join(' • ')} • +💵 ${v.cash}`),
  );
  if (!v.done) box.append(goThere(v.at, v.place));
  $('photo-theme').classList.toggle('done', v.done);
  $('photo-theme').replaceChildren(pic, box);
}

function renderAlbum() {
  const album = world3d?.album;
  if (!album || !album3dMod) return;
  renderPhotoTheme(album);
  const { ALBUM } = album3dMod;
  $('album-count').textContent = `${album.count}/${ALBUM.length}`;
  if (!$('album-box').open) return;
  $('album-grid').replaceChildren(...ALBUM.map((e) => {
    const done = Boolean(album.done[e.id]);
    const tile = document.createElement('div');
    tile.className = `album-tile${done ? ' done' : ''}`;
    tile.dataset.album = e.id;
    const pic = document.createElement('div');
    pic.className = 'album-pic';
    const ico = document.createElement('span');
    ico.setAttribute('aria-hidden', 'true');
    ico.textContent = e.icon;
    pic.append(ico);
    if (done) printInto(pic, e.id, `Ảnh của bạn: ${e.name}`);
    const name = document.createElement('strong');
    name.textContent = e.name;
    const hint = document.createElement('p');
    hint.textContent = done ? `Chụp ngày ${new Date(album.done[e.id]).toLocaleDateString('vi-VN')}` : `${e.hint} +💵 ${e.cash}`;
    tile.append(pic, name, hint);
    if (!done && e.at) tile.append(goThere(e.at, e.name));
    return tile;
  }));
}

function renderMeogramFeed() {
  const feedEl = $('w3d-feed-list') || $('meogram-list');
  if (!feedEl) return;
  feedEl.replaceChildren(...MEOGRAM_FEED.map((post) => {
    const card = document.createElement('article');
    card.className = 'feed-card';

    const head = document.createElement('div');
    head.className = 'feed-head';
    const userEl = document.createElement('strong');
    userEl.textContent = post.user || '@meowami_explorer';
    const timeEl = document.createElement('span');
    timeEl.textContent = post.time || (post.districtName ? `📍 ${post.districtName} • ${post.timeLabel || 'Vừa xong'}` : 'Vừa xong');
    head.append(userEl, timeEl);
    card.append(head);

    if (typeof post.imageDataUrl === 'string' && SAFE_IMAGE_DATA_URL_RE.test(post.imageDataUrl)) {
      const img = document.createElement('img');
      img.className = 'meogram-photo';
      img.src = post.imageDataUrl;
      img.alt = post.caption || post.text || 'Ảnh chụp tại Thành Phố Mèowami';
      card.append(img);
    }

    const body = document.createElement('p');
    body.className = 'feed-body';
    const mainText = post.text || post.caption || '';
    const extraMeta = [post.filterLabel, Array.isArray(post.tags) ? post.tags.join(' ') : ''].filter(Boolean).join(' • ');
    body.textContent = extraMeta && !mainText.includes('#') ? `${mainText} (${extraMeta})` : mainText;
    card.append(body);

    const like = document.createElement('button');
    like.type = 'button';
    like.className = 'feed-like';
    if (post._liked) like.classList.add('liked');
    like.setAttribute('aria-pressed', String(Boolean(post._liked)));
    like.textContent = `❤️ ${post.likes ?? 0}`;
    like.addEventListener('click', () => {
      post._liked = !post._liked;
      post.likes = (post.likes ?? 0) + (post._liked ? 1 : -1);
      like.classList.toggle('liked', post._liked);
      like.setAttribute('aria-pressed', String(post._liked));
      like.textContent = `❤️ ${post.likes}`;
      audio.play('pop');
    });
    card.append(like);
    return card;
  }));
}

let openPhoneTab = () => {};
let setPhoneOpenFn = () => {};
let togglePhoneFn = () => {};
let lastHudSnap = null;

function wire3dPhone() {
  $('album-box').addEventListener('toggle', renderAlbum);
  const phone = $('w3d-phone');
  let activeTab = 'coop';
  let lastPhoneFocus = null;

  const selectPhoneTab = (target) => {
    activeTab = target;
    phone.querySelectorAll('.w3d-tab').forEach((t) => {
      const on = t.dataset.tab === target;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
    });
    phone.querySelectorAll('.w3d-pane').forEach((p) => {
      const on = p.dataset.pane === target;
      p.classList.toggle('active', on);
      p.hidden = !on;
    });
    world3d?.setFullMapCanvas?.(!phone.hidden && target === 'map' ? $('w3d-full-map') : null);
    if (!phone.hidden && target === 'map') { renderBeaconTravel(); renderCourses(); }
    if (!phone.hidden && target === 'tasks' && lastHudSnap) {
      renderTasksPane(lastHudSnap.tasks, lastHudSnap);
    } else if (!phone.hidden && target === 'dex') {
      renderBook();
      renderDexPane(lastHudSnap?.collection, lastHudSnap || {});
    } else if (!phone.hidden && target === 'feed') {
      renderAlbum();
    } else if (!phone.hidden && target === 'radio') {
      syncNowPlayingUI(lastHudSnap?.nowPlaying);
    }
  };

  setPhoneOpenFn = (open) => {
    const next = Boolean(open);
    if (next === !phone.hidden) return;
    $('screen-3d').classList.toggle('phone-open', next); // V_122: a message moves off what you read
    if (next) {
      lastPhoneFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    phone.hidden = !next;
    world3d?.setMenuOpen?.(next);
    $('w3d-btn-phone')?.setAttribute('aria-expanded', String(next));
    world3d?.setFullMapCanvas?.(next && activeTab === 'map' ? $('w3d-full-map') : null);
    if (next) {
      syncNowPlayingUI(lastHudSnap?.nowPlaying);
      if (activeTab === 'tasks' && lastHudSnap) {
        renderTasksPane(lastHudSnap.tasks, lastHudSnap);
      } else if (activeTab === 'dex') {
        renderBook();
        renderDexPane(lastHudSnap?.collection, lastHudSnap || {});
      } else if (activeTab === 'feed') renderAlbum();
      else if (activeTab === 'map') { renderBeaconTravel(); renderCourses(); }
      const focusTarget = phone.querySelector('.w3d-tab.active') || $('w3d-phone-close');
      focusTarget?.focus?.();
    } else {
      const restore = lastPhoneFocus;
      lastPhoneFocus = null;
      if (restore?.isConnected) restore.focus();
    }
  };

  openPhoneTab = (target) => {
    if (photoUi.open) photoUi.exit();
    setPhoneOpenFn(true);
    selectPhoneTab(target);
    audio.play('pop');
  };

  togglePhoneFn = () => {
    if (photoUi.open) return;
    setPhoneOpenFn(phone.hidden);
    audio.play('pop');
  };

  $('w3d-btn-phone').addEventListener('click', togglePhoneFn);
  $('w3d-phone-close').addEventListener('click', () => setPhoneOpenFn(false));

  // Tap-to-expand Minimap -> toggles MeoOS directly to full Map tab
  const toggleMinimapExpand = () => {
    if (photoUi.open) return;
    if (!phone.hidden && activeTab === 'map') {
      setPhoneOpenFn(false);
      audio.play('pop');
    } else {
      openPhoneTab('map');
    }
  };
  // V_43: tap the full map to pin a destination (tap the pin again to remove it).
  const fullMap = $('w3d-full-map');
  fullMap?.addEventListener('click', (e) => {
    const r = fullMap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = ((e.clientX - r.left) * fullMap.width) / r.width;
    const py = ((e.clientY - r.top) * fullMap.height) / r.height;
    world3d?.mapTap?.(px, py, fullMap.width);
  });

  const minimapEl = $('world3d-minimap');
  minimapEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMinimapExpand();
  });
  minimapEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleMinimapExpand();
    }
  });

  // Tabs & Keyboard Arrow Navigation
  const tabs = [...phone.querySelectorAll('.w3d-tab')];
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => selectPhoneTab(tab.dataset.tab));
  });
  phone.querySelector('.w3d-phone-tabs')?.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    e.preventDefault();
    const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    const nextTab = tabs[nextIdx];
    nextTab?.focus();
    if (nextTab?.dataset?.tab) selectPhoneTab(nextTab.dataset.tab);
  });

  // Saved Nickname
  const nameInput = $('mp-name');
  const savedName = loadJSON('mp-name', 'Văn ngu');
  nameInput.value = savedName;
  world3d?.mp.setName(savedName);
  nameInput.addEventListener('input', () => {
    const val = nameInput.value.trim() || 'Văn ngu';
    saveJSON('mp-name', val);
    world3d?.mp.setName(val);
  });

  // Co-Op Room buttons
  $('mp-create').addEventListener('click', async () => {
    try {
      const code = await world3d.mp.createRoom();
      $('mp-code-input').value = code;
      toast(`✨ Đã tạo phòng ${code}! Bấm Copy link để mời bạn nhé!`);
    } catch { toast('Không tạo được phòng lúc này 😵'); }
  });
  $('mp-join').addEventListener('click', async () => {
    const code = $('mp-code-input').value.trim();
    if (!code) { toast('Nhập mã phòng trước nhé!'); return; }
    try {
      const joined = await world3d.mp.joinRoom(code);
      toast(`🔗 Đã vào phòng ${joined}!`);
    } catch { toast(`Không tìm thấy phòng ${code} 😵`); }
  });
  $('mp-copy').addEventListener('click', async () => {
    const url = world3d?.mp.getShareUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast('📋 Đã copy link mời! Gửi cho bạn để chơi Co-Op!');
    } catch { // V_126: a browser inside a chat app may refuse the clipboard: then its own share sheet, else the code to read out
      try { await navigator.share({ url }); } catch { toast(`Mã phòng: ${world3d.mp.roomCode}`); }
    }
  });
  $('mp-leave').addEventListener('click', () => {
    world3d?.mp.leave();
  });

  // Quick Vietnamese Emotes
  $('mp-emotes').querySelectorAll('[data-emote]').forEach((b) => {
    b.addEventListener('click', () => {
      world3d?.sendEmote(b.dataset.emote);
    });
  });

  // Clickable Milestone Accessories (Tasks & Critterpedia)
  $('task-milestones')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-accessory]');
    if (!btn || btn.disabled) return;
    world3d?.setAccessory?.(btn.dataset.accessory);
    audio.play('pop');
  });
  $('dex-milestones')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-dex-acc]');
    if (!btn || btn.disabled) return;
    world3d?.setAccessory?.(btn.dataset.dexAcc);
    audio.play('pop');
  });

  // MeoOS Tasks controls & HUD task skip
  $('task-btn-start')?.addEventListener('click', () => {
    if (world3d?.taxiShift) world3d.setTaxiShift(false);
    world3d?.startRandomTask?.();
    audio.play('pop');
  });
  $('task-btn-taxi')?.addEventListener('click', () => {
    if (world3d?.setTaxiShift?.(!world3d.taxiShift)) setPhoneOpenFn(false);
    audio.play('pop');
  });
  $('task-btn-kitchen')?.addEventListener('click', () => { if (world3d) { world3d.kitchen.phone(); setPhoneOpenFn(false); } });
  $('w3d-open-garage')?.addEventListener('click', () => { if (world3d) garageUi.open(false); });
  $('w3d-open-home').addEventListener('click', () => { if (world3d) homeUi.open('list'); });
  $('w3d-open-table').addEventListener('click', () => { if (world3d) tableUi.open(); }); // V_118
  $('w3d-btn-say').addEventListener('click', () => { if (!photoUi.open) sayUi.open(); });
  $('w3d-call-car')?.addEventListener('click', () => {
    if (world3d?.callMyCar?.()) setPhoneOpenFn(false);
  });
  $('task-btn-skip')?.addEventListener('click', () => {
    world3d?.skipTask?.();
    audio.play('pop');
  });
  $('w3d-task-skip')?.addEventListener('click', () => {
    world3d?.skipTask?.();
    audio.play('pop');
  });

  // MeoGram Social Feed
  renderMeogramFeed();

  // Meo FM Radio switcher (ac | pop | meo | chill | off) + Now Playing label
  const syncRadioBtns = (station) => {
    $('w3d-radio-btns')?.querySelectorAll('[data-radio]').forEach((x) => {
      const on = x.dataset.radio === station;
      x.classList.toggle('active', on);
      x.setAttribute('aria-pressed', String(on));
    });
    syncNowPlayingUI();
  };
  syncRadioBtns(audio.getRadioStation?.() || 'ac');
  $('w3d-radio-btns')?.querySelectorAll('[data-radio]').forEach((b) => {
    b.addEventListener('click', () => {
      audio.setRadioStation(b.dataset.radio);
      syncRadioBtns(audio.getRadioStation?.() || b.dataset.radio);
      audio.play('pop');
    });
  });

  // BGM Volume slider & Nature Ambience toggle
  const volSlider = $('w3d-bgm-vol');
  if (volSlider) {
    const initVol = typeof audio.getBgmVolume === 'function' ? audio.getBgmVolume() : 0.75;
    volSlider.value = String(Math.round(Math.max(0, Math.min(1, initVol)) * 100));
    volSlider.addEventListener('input', () => {
      const pct = Number(volSlider.value);
      if (Number.isFinite(pct)) audio.setBgmVolume?.(pct / 100);
    });
  }
  // V_40: touch look sensitivity and the optional foot follow camera.
  const sensSlider = $('w3d-look-sens');
  if (sensSlider) {
    sensSlider.value = String(Math.round((world3d?.lookSens ?? 1) * 100));
    sensSlider.addEventListener('input', () => world3d?.setLookSens?.(Number(sensSlider.value) / 100));
  }
  $('w3d-open-keys')?.addEventListener('click', () => { setPhoneOpenFn(false); keysUi?.open(); });
  // V_68: copy all progress as one text code, paste it back (here or on another device).
  setupSaveCode();
  const followBtn = $('w3d-foot-follow');
  if (followBtn) {
    const syncFollow = (on) => { followBtn.classList.toggle('active', on); followBtn.setAttribute('aria-pressed', String(on)); };
    syncFollow(Boolean(world3d?.footFollow));
    followBtn.addEventListener('click', () => syncFollow(Boolean(world3d?.setFootFollow?.(!world3d.footFollow))));
  }
  const ambBtn = $('w3d-ambient-toggle');
  if (ambBtn) {
    const syncAmb = (on) => {
      ambBtn.classList.toggle('active', on);
      ambBtn.setAttribute('aria-pressed', String(on));
    };
    syncAmb(typeof audio.isAmbientEnabled === 'function' ? audio.isAmbientEnabled() : true);
    ambBtn.addEventListener('click', () => {
      const cur = typeof audio.isAmbientEnabled === 'function' ? audio.isAmbientEnabled() : ambBtn.classList.contains('active');
      audio.setAmbientEnabled?.(!cur);
      syncAmb(typeof audio.isAmbientEnabled === 'function' ? audio.isAmbientEnabled() : !cur);
      audio.play('pop');
    });
  }

  // Time-of-Day switcher
  $('w3d-time-btns')?.querySelectorAll('[data-time]').forEach((b) => {
    b.addEventListener('click', () => {
      $('w3d-time-btns').querySelectorAll('[data-time]').forEach((x) => {
        const on = x === b;
        x.classList.toggle('active', on);
        x.setAttribute('aria-pressed', String(on));
      });
      world3d?.setTimeMode(b.dataset.time);
      syncNowPlayingUI();
      audio.play('pop');
    });
  });

  // Weather switcher + clickable HUD weather pill
  const syncWeatherBtns = (mode) => {
    $('w3d-weather-btns')?.querySelectorAll('[data-weather]').forEach((x) => {
      const on = x.dataset.weather === mode;
      x.classList.toggle('active', on);
      x.setAttribute('aria-pressed', String(on));
    });
  };
  syncWeatherBtns(world3d?.getWeatherSnapshot?.()?.mode || world3d?.weatherState?.mode || 'auto');
  $('w3d-weather-btns')?.querySelectorAll('[data-weather]').forEach((b) => {
    b.addEventListener('click', () => {
      const mode = b.dataset.weather;
      world3d?.setWeatherMode?.(mode);
      syncWeatherBtns(mode);
      syncNowPlayingUI();
      audio.play('pop');
    });
  });
  $('w3d-weather-pill')?.addEventListener('click', () => {
    openPhoneTab('radio');
  });

  // Camera Cycle & Fireworks Launch
  $('w3d-cam-cycle')?.addEventListener('click', () => {
    world3d?.cycleCameraMode?.();
    audio.play('pop');
  });
  $('w3d-fireworks-btn')?.addEventListener('click', () => {
    world3d?.launchFireworks?.();
    audio.play('pop');
  });

  // Companion Pet selector (cat | dog | duck | frog | pig | none)
  const syncPetBtns = (petId) => {
    $('w3d-pet-btns')?.querySelectorAll('[data-pet]').forEach((x) => {
      const on = x.dataset.pet === petId;
      x.classList.toggle('active', on);
      x.setAttribute('aria-pressed', String(on));
    });
  };
  syncPetBtns(world3d?.petId || 'cat');
  $('w3d-pet-btns')?.querySelectorAll('[data-pet]').forEach((b) => {
    b.addEventListener('click', () => {
      const petId = b.dataset.pet || 'none';
      world3d?.setPet?.(petId);
      syncPetBtns(petId);
      audio.play('pop');
    });
  });

  // V_69: connected beacons are fast-travel points too
  $('w3d-beacon-travel')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-beacon]');
    if (!btn) return;
    if (world3d?.teleportToBeacon?.(btn.dataset.beacon)) setPhoneOpenFn(false);
    audio.play('pop');
  });

  // Fast Travel landmarks (8 districts)
  $('w3d-fast-travel')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-travel]');
    if (!btn) return;
    const spotId = btn.dataset.travel;
    if (!spotId) return;
    world3d?.teleportToLandmark?.(spotId);
    setPhoneOpenFn(false);
    audio.play('pop');
  });

  // V_51: PvP switch (host only)
  $('mp-pvp')?.addEventListener('click', () => {
    if (!world3d?.mp?.isHost) return;
    world3d.setRoomPvp(!world3d.mp.pvp);
    audio.play('pop');
  });

  // V_45: warp to a co-op friend
  $('mp-warp')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-warp]');
    if (!btn) return;
    if (world3d?.warpToPeer?.(btn.dataset.warp)) setPhoneOpenFn(false);
    audio.play('pop');
  });

  // MeoOS Controls Steering selector (arrows | wheel | stick)
  $('w3d-steer-choices')?.querySelectorAll('[data-steer-choice]').forEach((b) => {
    b.addEventListener('click', () => {
      applySteerMode(b.dataset.steerChoice, true);
      audio.play('pop');
    });
  });
}

function wire3dInteractiveOverlays() {
  // 0. Contextual Fishing & Scenic Ride action bars
  $('w3d-fish-reel')?.addEventListener('click', () => {
    world3d?.reelFishing?.();
  });
  $('w3d-fish-cancel')?.addEventListener('click', () => {
    world3d?.cancelFishing?.();
    audio.play('pop');
  });
  $('w3d-ride-photo')?.addEventListener('click', () => {
    photoUi.enter();
  });
  $('w3d-ride-exit')?.addEventListener('click', () => {
    world3d?.exitScenicRide?.();
    audio.play('pop');
  });

  // 1. Crayon Toy Wheel (#w3d-btn-toy, #w3d-toy-wheel, [data-toy], #w3d-toy-close) + Focus Trap
  syncToySelectionUI(currentActiveToy);
  $('w3d-btn-toy')?.addEventListener('click', () => {
    if (photoUi.open) return;
    toggleToyWheel();
  });
  $('w3d-toy-close')?.addEventListener('click', () => toggleToyWheel(false));
  const wheelEl = $('w3d-toy-wheel');
  wheelEl?.addEventListener('click', (e) => {
    if (e.target === wheelEl) toggleToyWheel(false);
  });
  wheelEl?.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || wheelEl.hidden) return;
    const focusables = [...wheelEl.querySelectorAll('button:not([disabled])')];
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
  wheelEl?.querySelectorAll('[data-toy]').forEach((slot) => {
    slot.addEventListener('click', () => {
      const toyId = slot.dataset.toy;
      world3d?.selectToy?.(toyId);
      syncToySelectionUI(toyId);
      toggleToyWheel(false);
      const toy = getToyInfo(toyId);
      audio.play('pop');
      toast(`${toy.icon} Đã trang bị ${toy.name}! Bấm E hoặc chạm ${toy.icon} để dùng!`);
    });
  });

  // 2. Dynamic Street Event banner click -> open Map & highlight direction
  $('w3d-event-banner')?.addEventListener('click', () => {
    if (!currentStreetEvent) return;
    const ev = currentStreetEvent;
    openPhoneTab('map');
    toast(`${ev.icon || ev.emoji || '⚡'} ${ev.title} (${ev.arrow || '📍'} ${Math.round(ev.distance ?? 0)}m)`);
  });

  // 4. Unified 3D Keyboard Router (P: MeoOS, Q: Toy Wheel, E: Use Toy, K: Photo Mode, Escape: Close top overlay)
  document.addEventListener('keydown', (e) => {
    if (e.repeat || !$('screen-3d').classList.contains('active')) return;
    if (document.querySelector('dialog[open]') || !$('reward-layer').hidden) return;
    if (e.key !== 'Escape' && e.target.closest('input, textarea, select')) return; // V_122: Escape also leaves the name field
    if (isShortcut(e) || !world3d) return;
    const key = world3d.binds.of(e); // V_100: the player's own keys
    const polaroid = $('w3d-polaroid');
    const wheel = $('w3d-toy-wheel');
    const phone = $('w3d-phone');
    if (key === 'escape') {
      if (polaroid && !polaroid.hidden) {
        e.preventDefault();
        e.stopPropagation();
        photoUi.closeCard();
      } else if (photoUi.open) {
        e.preventDefault();
        e.stopPropagation();
        photoUi.exit();
      } else if (wheel && !wheel.hidden) {
        e.preventDefault();
        e.stopPropagation();
        toggleToyWheel(false);
      } else if (phone && !phone.hidden) {
        e.preventDefault();
        e.stopPropagation();
        setPhoneOpenFn(false);
      }
      return;
    }
    if (key === 'k') {
      e.preventDefault();
      e.stopPropagation();
      if (photoUi.open) photoUi.exit();
      else photoUi.enter();
      return;
    }
    if (photoUi.open) {
      if (photoUi.key(key)) { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (key === 'p') {
      e.preventDefault();
      e.stopPropagation();
      togglePhoneFn();
    } else if (key === 'q') {
      e.preventDefault();
      e.stopPropagation();
      toggleToyWheel();
    } else if (key === 't') { // V_116
      e.preventDefault();
      sayUi.open();
    } else if (key === 'b') {
      e.preventDefault();
      keysUi?.open();
    } else if (key === 'l') {
      e.preventDefault();
      keysUi?.fullscreen();
    } else if (key === 'e') {
      if ((!wheel || wheel.hidden) && (!phone || phone.hidden)) {
        e.preventDefault();
        e.stopPropagation();
        world3d?.useActiveToy?.();
      }
    }
  });
}



// ---------- buttons + dialogs ----------
function syncSoundBtn() {
  for (const id of ['btn-sound', 'w3d-btn-sound']) {
    const b = $(id);
    if (!b) continue;
    b.textContent = settings.sound ? '🔊' : '🔇';
    b.setAttribute('aria-label', settings.sound ? 'Tắt âm thanh' : 'Bật âm thanh');
  }
}
syncSoundBtn();
function toggleSound() {
  settings.sound = !settings.sound;
  audio.setSoundEnabled(settings.sound);
  saveSettings();
  syncSoundBtn();
}
$('btn-sound').addEventListener('click', toggleSound);
$('w3d-btn-sound').addEventListener('click', toggleSound);
document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

// For debugging and automated tests.
window.__punchFace = { game, popup, settings, friend, entrance, getWorld3D: () => world3d, applyComfort: () => comfortUi?.apply() };
