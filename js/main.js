// App wiring: entrance, game, HUD, wardrobe, settings.

import { TOOLS } from './game-logic.js';
import { cleanSettings, fromV2Settings } from './defaults.js';
import { loadJSON, saveJSON } from './storage.js';
import { loadFriendFace } from './face.js';
import { SKINS, SKIN_ORDER, layout } from './bodies.js';
import { BACKGROUNDS, BG_ORDER } from './backgrounds.js';
import { Game, drawCharacter, drawToolIcon } from './game.js?v=10';
import { Entrance } from './entrance.js';
import { setBoil } from './crayon.js';
import { loadRewards, RewardPopup } from './rewards.js?v=7';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
// v3 key: ballet became the default outfit, so v2 settings are carried over without the outfit.
const saved = loadJSON('settings-v3', null) ?? fromV2Settings(loadJSON('settings-v2', null));
const settings = cleanSettings(saved, { skins: SKIN_ORDER, backgrounds: BG_ORDER });
const saveSettings = () => saveJSON('settings-v3', settings);
audio.setSoundEnabled(settings.sound);

const fontsReady = document.fonts.load('40px Pangolin', 'Bốp văn ngu').catch(() => {});

// The face loads (and is detected) in the background while the animals dance.
const friend = loadFriendFace().catch((err) => { console.error(err); return null; });

let world3d = null;

// ---------- screens ----------
function show(name) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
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

// Start BGM on the entrance screen; browsers that block autoplay unlock on the first tap or key.
audio.startBgm();
const unlockOnce = () => {
  audio.unlockAudio();
  audio.startBgm();
  document.removeEventListener('pointerdown', unlockOnce, true);
  document.removeEventListener('keydown', unlockOnce, true);
};
document.addEventListener('pointerdown', unlockOnce, true);
document.addEventListener('keydown', unlockOnce, true);

let started = false;
$('enter-btn').addEventListener('click', async () => {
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
let logic3dMod = null;
let events3dMod = null;
async function launch3dWorld(autoRoom = '') {
  audio.unlockAudio();
  const btn = $('enter-3d-btn');
  btn.setAttribute('aria-busy', 'true');
  try {
    const [f, mod, lmod, emod] = await Promise.all([
      friend,
      import('./world3d.js?v=15'),
      import('./world3d-logic.js?v=15'),
      import('./world3d-events.js?v=15'),
      fontsReady,
    ]);
    logic3dMod = lmod;
    events3dMod = emod;
    btn.removeAttribute('aria-busy');
    if (!f) { toast('Không tải được ảnh 😵 Thử tải lại trang nhé.'); return; }
    show('3d');
    if (!started3d) {
      started3d = true;
      world3d = new mod.World3D($('world3d-canvas'), $('world3d-minimap'), {
        onHud: (h) => update3dHud(h),
        onPrize: (m) => popup.push(m),
        onToast: (msg) => toast(msg),
        onOpenShop: (interaction) => openShopModal(interaction),
        onCloseShop: () => { const d = $('w3d-shop'); if (d?.open) d.close(); },
        onDoorFade: (on) => $('w3d-door-fade')?.classList.toggle('active', !!on),
        onMpStatus: (msg) => { $('mp-status').textContent = msg; },
        onMpRoster: (list) => renderMpRoster(list),
        onStuntJump: (res) => showStuntBanner(res),
        onStreetEvent: (ev) => {
          if (ev?.message) toast(ev.message);
        },
      });
      world3d.setup({
        face: f.face,
        tone: f.tone,
        skin: SKINS[settings.skin],
        rewards: loadRewards(),
      });
      // Collapse hints by default on small phone/landscape screens so the 3D viewport stays clean
      if (window.innerWidth <= 760 || window.innerHeight <= 500) {
        $('w3d-hints').hidden = true;
        $('w3d-btn-hints').setAttribute('aria-pressed', 'false');
      }
      wire3dTouchControls();
      wire3dPhone();
      wire3dInteractiveOverlays();
    } else {
      world3d.setSkin(SKINS[settings.skin]);
    }
    world3d.start();
    audio.play('boing');
    audio.startBgm();
    if (autoRoom) {
      $('mp-code-input').value = autoRoom;
      $('w3d-phone').hidden = false;
      world3d.mp.joinRoom(autoRoom).then(() => {
        $('mp-copy').hidden = false;
        $('mp-leave').hidden = false;
        toast(`🔗 Đã vào phòng Co-Op ${autoRoom}!`);
      }).catch(() => toast(`Không tìm thấy phòng ${autoRoom} 😵`));
    } else {
      toast('🌴 Chào mừng đến Thành Phố Mèowami! Bấm 📱 mở MeoOS hoặc tìm 3 phần thưởng!');
    }
  } catch (err) {
    console.error(err);
    btn.removeAttribute('aria-busy');
    toast('Không mở được thế giới 3D 😵');
  }
}
$('enter-3d-btn').addEventListener('click', () => launch3dWorld());
$('w3d-btn-home').addEventListener('click', () => {
  exitPhotoModeUI();
  toggleToyWheel(false);
  $('w3d-phone').hidden = true;
  if ($('w3d-stunt-banner')) $('w3d-stunt-banner').hidden = true;
  if ($('w3d-event-banner')) $('w3d-event-banner').hidden = true;
  world3d?.setFullMapCanvas?.(null);
  const shopDlg = $('w3d-shop');
  if (shopDlg?.open) shopDlg.close();
  $('w3d-door-fade')?.classList.remove('active');
  show('entrance');
});

// Auto-open 3D world and join room if opened via a friend's ?room=CODE invite link!
const inviteRoom = new URLSearchParams(window.location.search).get('room');
if (inviteRoom) {
  setTimeout(() => launch3dWorld(inviteRoom), 250);
}

// ---------- 2. game ----------
const popup = new RewardPopup();
let lastState = null;
let comboTimer;

const game = new Game($('arena'), {
  onState: (s) => updateHud(s),
  onMilestone: (m) => popup.push(m),
  onEvent: (type, n) => {
    if (type === 'combo') {
      const el = $('hud-combo');
      el.textContent = `x${n}`;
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

function renderMpRoster(list) {
  const ul = $('mp-roster');
  ul.replaceChildren(...list.map((p) => {
    const li = document.createElement('li');
    li.textContent = `${p.isHost ? '👑' : '🧑'} ${p.name}`;
    return li;
  }));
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
  if (skipBtn) skipBtn.hidden = !(unlocked && tState.activeTask);

  const rank = tState.rank || { badge: '🖍️', title: 'Tân Binh Mèowami' };
  if (rankEl) rankEl.textContent = `${rank.badge} ${rank.title}`;
  if (completedEl) completedEl.textContent = String(tState.completedCount ?? 0);
  if (streakEl) streakEl.textContent = `${tState.streak ?? 0} (x${tState.mult ?? 1})`;

  const unlockedSet = new Set(tState.unlockedAccessories || []);
  const completed = tState.completedCount || 0;
  milestonesEl?.querySelectorAll('[data-accessory]').forEach((el) => {
    const acc = el.dataset.accessory;
    const at = Number(el.dataset.at) || 0;
    const earned = unlockedSet.has(acc) || completed >= at;
    el.classList.toggle('unlocked', earned);
    el.classList.toggle('active', earned);
    const reqEl = el.querySelector('.task-ms-req');
    if (reqEl) reqEl.textContent = earned ? '✅ Đã mở' : `${at} NV`;
  });

  if (summaryEl) {
    if (!unlocked) {
      summaryEl.textContent = 'Tìm đủ 3 phần thưởng 🎁 trước để mở khóa chuỗi Nhiệm Vụ Thành Phố Mèowami!';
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
let currentNearDoor = null;
let inInteriorRoom = false;
let currentStreetEvent = null;
let currentActiveToy = 'confetti';
let currentSteerMode = loadJSON('w3d-steer-mode', 'arrows');
if (!['arrows', 'wheel', 'stick'].includes(currentSteerMode)) currentSteerMode = 'arrows';

const TOY_FALLBACK = {
  confetti: { id: 'confetti', icon: '🎉', name: 'Pháo Giấy' },
  balloon: { id: 'balloon', icon: '💧', name: 'Bóng Nước' },
  boombox: { id: 'boombox', icon: '📻', name: 'Loa Nhảy Phố' },
  skate: { id: 'skate', icon: '🛹', name: 'Ván Turbo' },
};
const STEER_MODES = ['arrows', 'wheel', 'stick'];
const STEER_WHEEL_SVG = '<svg class="steer-wheel-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.8" stroke="#26221f" stroke-width="2.4"/><path d="M3.8 12 H9 M15 12 H20.2 M12 15 V20.4" stroke="#26221f" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="#ffe14d" stroke="#26221f" stroke-width="2"/></svg>';
const STEER_ICONS = { arrows: '◀▶', wheel: STEER_WHEEL_SVG, stick: '🕹️' };

function getToyInfo(toyId) {
  return events3dMod?.getToyItem?.(toyId) || TOY_FALLBACK[toyId] || TOY_FALLBACK.confetti;
}

function syncToySelectionUI(toyId) {
  const toy = getToyInfo(toyId);
  currentActiveToy = toy.id;
  const cornerBtn = $('w3d-btn-toy');
  if (cornerBtn) cornerBtn.textContent = toy.icon;
  const touchBtn = $('w3d-touch-toy');
  if (touchBtn) touchBtn.textContent = toy.icon;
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
    if (clean === 'wheel') modeBtn.innerHTML = STEER_WHEEL_SVG;
    else modeBtn.textContent = STEER_ICONS[clean];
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

function update3dHud(h) {
  currentNearShop = h.nearShop || null;
  currentNearDoor = h.nearDoor || null;
  inInteriorRoom = !!h.activeInterior;
  currentStreetEvent = h.streetEvent || null;

  $('w3d-prizes-count').textContent = `🎁 ${h.collected}/${h.total}`;
  $('w3d-cash-pill').textContent = `💵 ${h.cash ?? 500}`;
  $('w3d-time-pill').textContent = h.timeLabel || '☀️ Ngày';
  const districtPill = $('w3d-district-pill');
  if (districtPill) {
    districtPill.textContent = h.district ? `${h.district.icon} ${h.district.name}` : '📍 Mèowami';
  }
  const mpPill = $('w3d-mp-pill');
  if (mpPill && typeof h.peersCount === 'number') {
    if (h.peersCount > 0) {
      mpPill.hidden = false;
      mpPill.textContent = `👥 ${h.peersCount + 1}`;
    } else if (!world3d?.mp?.connected) {
      mpPill.hidden = true;
    }
  }
  $('w3d-wanted').textContent = h.wanted > 0 ? '⭐'.repeat(h.wanted) : '';

  const isPassenger = !!(h.ridingPeer || h.ridingCar);
  const onFoot = !h.inCar && !isPassenger;

  const carBadge = $('w3d-car-badge');
  if (h.inCar) {
    const icon = h.vehicleKind === 'plane' ? '✈️' : h.vehicleKind === 'heli' ? '🚁' : h.vehicleKind === 'boat' ? '🚤' : h.vehicleKind === 'bike' ? '🏍️' : '🚗';
    const seatInfo = (h.seatCount || 0) > 1 ? ` (${1 + (h.passengerCount || 0)}/${h.seatCount})` : '';
    carBadge.hidden = false;
    carBadge.textContent = `${icon} ${h.speedKmh} km/h • ${h.inCar}${seatInfo}`;
  } else if (isPassenger) {
    carBadge.hidden = false;
    carBadge.textContent = `🪑 Ngồi nhờ: ${h.ridingPeer || h.ridingCar || 'Xe bạn'}`;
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

  // Sync active toy & steering mode from engine HUD state
  if (h.activeToy && h.activeToy !== currentActiveToy) {
    syncToySelectionUI(h.activeToy);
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
      $('w3d-event-title').textContent = `${evIcon} ${ev.title || 'Sự kiện đường phố'}`;
      $('w3d-event-meta').textContent = `${ev.arrow || '📍'} ${Math.round(ev.distance ?? 0)}m • ⏳ ${Math.max(0, Math.ceil(ev.timeLeft ?? 0))}s`;
    } else {
      eventBanner.hidden = true;
    }
  }

  // Smart context-switching mobile controls!
  const touchEl = $('w3d-touch');
  const nextMode = (h.vehicleKind === 'heli' || h.vehicleKind === 'plane') ? 'heli' : h.inCar ? 'drive' : 'foot';
  if (touchEl.dataset.mode !== nextMode) touchEl.dataset.mode = nextMode;
  const carBtn = $('w3d-touch-car');
  if (carBtn) {
    carBtn.textContent = (h.inCar || isPassenger) ? '🚪' : '🚗';
    const highlightCar = Boolean(h.nearCar || h.inCar);
    carBtn.classList.toggle('near', highlightCar);
    carBtn.classList.toggle('highlight', highlightCar);
  }
  $('w3d-touch-pass').hidden = !((onFoot && h.nearPeerCar) || (h.inCar && h.nearNpcForRide));
  $('w3d-touch-shop').hidden = !(onFoot && h.nearShop);
  const doorBtn = $('w3d-touch-door');
  if (doorBtn) doorBtn.hidden = !(onFoot && (h.nearDoor || h.activeInterior));

  const isTouch = window.matchMedia?.('(pointer: coarse), (max-width: 760px), (max-height: 500px) and (max-width: 960px)').matches;
  const prompt = $('w3d-prompt');
  if (isPassenger) {
    const rideLabel = h.ridingPeer || h.ridingCar || 'Xe bạn';
    prompt.hidden = false;
    prompt.textContent = isTouch
      ? `🪑 Ngồi nhờ ${rideLabel} • Chạm 🚪 để xuống`
      : `🪑 Đang ngồi xe của ${rideLabel} • Bấm F để xuống`;
  } else if (h.inCar) {
    if (h.nearNpcForRide) {
      const npcName = typeof h.nearNpcForRide === 'string' ? h.nearNpcForRide : (h.nearNpcForRide.name || 'bạn');
      prompt.hidden = false;
      prompt.textContent = isTouch
        ? `🪑 Chạm 🪑 để mời ${npcName} lên xe! • 🚪: Xuống`
        : `🪑 Bấm G để mời ${npcName} lên xe! • F: Xuống`;
    } else {
      prompt.hidden = isTouch;
      prompt.textContent = (h.vehicleKind === 'heli' || h.vehicleKind === 'plane')
        ? '✈️ Space: Bay lên • Shift: Hạ xuống • F: Xuống'
        : '🔥 Shift: Nitro • Space: Drift • C: Camera • F: Xuống xe';
    }
  } else if (h.nearInteriorExit) {
    prompt.hidden = false;
    prompt.textContent = isTouch
      ? '🚪 Chạm 🚪 hoặc đi vào thảm xanh để ra phố'
      : '🚪 Bấm F hoặc đi vào thảm xanh để ra phố';
  } else if (h.nearDoor) {
    const doorLabel = h.nearDoor.label || h.nearDoor.name || 'Tòa nhà';
    prompt.hidden = false;
    prompt.textContent = isTouch
      ? `🚪 Chạm 🚪 để vào ${doorLabel}`
      : `🚪 Bấm F để vào ${doorLabel}`;
  } else if (h.nearShop) {
    prompt.hidden = false;
    prompt.textContent = isTouch
      ? `🛍️ Chạm 🛍️ để gặp ${h.nearShop.workerName}`
      : `🛍️ Bấm F để nói chuyện với ${h.nearShop.workerName}`;
  } else if (h.nearPeerCar) {
    prompt.hidden = false;
    prompt.textContent = isTouch
      ? `🪑 Chạm 🪑 để ngồi nhờ xe ${h.nearPeerCar}`
      : `🪑 Bấm G để ngồi nhờ xe ${h.nearPeerCar}`;
  } else if (h.nearCar) {
    const nearCarLabel = typeof h.nearCar === 'string' ? h.nearCar : 'xe';
    prompt.hidden = false;
    prompt.textContent = isTouch
      ? `🚗 Chạm 🚗 để lái ${nearCarLabel}`
      : `🚗 Bấm F để lái ${nearCarLabel}`;
  } else {
    prompt.hidden = true;
  }

  const list = $('w3d-hint-list');
  list.replaceChildren(...(h.hints || []).map((item) => {
    const li = document.createElement('li');
    if (item.collected) li.className = 'done';
    const text = document.createElement('span');
    text.textContent = item.collected
      ? `✅ ${item.title}`
      : `${item.emoji} ${item.hint}`;
    const dist = document.createElement('span');
    dist.className = 'w3d-hint-dist';
    dist.textContent = item.collected ? 'Đã nhận' : item.locked ? 'Khóa' : `${item.arrow} ${item.dist}m`;
    li.append(text, dist);
    return li;
  }));

  // Active task HUD card
  const taskCard = $('w3d-task-card');
  const activeTask = h.tasks?.activeTask;
  if (taskCard) {
    if (activeTask) {
      taskCard.hidden = false;
      $('w3d-task-title').textContent = `${activeTask.emoji || '🎯'} ${activeTask.title}`;
      $('w3d-task-meta').textContent = `🔥 x${h.tasks.mult ?? 1} • ⏳ ${Math.max(0, Math.ceil(activeTask.timeLeft ?? 0))}s • +💵 ${activeTask.baseReward ?? 0}`;
      $('w3d-task-desc').textContent = activeTask.description || '';
      const arrow = h.tasks.activeTargetArrow || '🎯';
      const dist = h.tasks.activeTargetDist ?? 0;
      $('w3d-task-target').textContent = `📍 ${activeTask.target?.landmark || 'Mèowami'} • ${arrow} ${dist}m`;
    } else {
      taskCard.hidden = true;
    }
  }

  renderTasksPane(h.tasks, h);

  if (h.total > 0 && h.collected === h.total && !allFoundNotified) {
    allFoundNotified = true;
    toast('🎉 Đỉnh quá! Đã tìm đủ 3 phần thưởng Mèowami & mở khóa Nhiệm Vụ Bất Tận!');
  }
}

function openShopModal(interaction) {
  if (!interaction || !world3d) return;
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
    priceSpan.textContent = item.price > 0 ? `💵 ${item.price}` : 'Miễn phí';
    b.append(nameSpan, priceSpan);
    b.addEventListener('click', () => {
      if (world3d.buyShopItem(targetId, item.id)) syncBal();
    });
    return b;
  }));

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
  helpBtn.textContent = interaction.helpLabel || `💼 Phụ việc (+💵 ${interaction.helpReward || 50})`;
  helpBtn.onclick = () => {
    if (world3d.helpShopWorker(targetId)) syncBal();
  };

  const dlg = $('w3d-shop');
  if (!dlg.open) dlg.showModal();
}

$('w3d-btn-hints').addEventListener('click', () => {
  const box = $('w3d-hints');
  const nextHidden = !box.hidden;
  box.hidden = nextHidden;
  $('w3d-btn-hints').setAttribute('aria-pressed', String(!nextHidden));
});

let stuntBannerTimer = null;
let photoModeOpen = false;
let activePhotoFilter = 'none';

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
    statsEl.textContent = `${dist}m • ${air}s • +💵 ${rew}`;
  }
  banner.hidden = true;
  void banner.offsetWidth;
  banner.hidden = false;
  clearTimeout(stuntBannerTimer);
  stuntBannerTimer = setTimeout(() => { banner.hidden = true; }, 3600);
}

function toggleToyWheel(forceOpen) {
  const wheel = $('w3d-toy-wheel');
  const btn = $('w3d-btn-toy');
  if (!wheel) return;
  const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : wheel.hidden;
  wheel.hidden = !nextOpen;
  if (btn) btn.setAttribute('aria-expanded', String(nextOpen));
  if (nextOpen) {
    syncToySelectionUI(currentActiveToy);
    audio.play('pop');
  }
}

function enterPhotoModeUI() {
  if (photoModeOpen) return;
  photoModeOpen = true;
  toggleToyWheel(false);
  const phone = $('w3d-phone');
  if (phone && !phone.hidden) {
    phone.hidden = true;
    world3d?.setFullMapCanvas?.(null);
  }
  world3d?.enterPhotoMode?.();
  $('screen-3d')?.classList.add('photo-mode');
  const ui = $('w3d-photo-ui');
  if (ui) ui.hidden = false;
  const canvas = $('world3d-canvas');
  if (canvas) canvas.dataset.photoFilter = activePhotoFilter;
  audio.play('pop');
}

function exitPhotoModeUI() {
  const ui = $('w3d-photo-ui');
  if (!photoModeOpen && (!ui || ui.hidden)) return;
  photoModeOpen = false;
  world3d?.exitPhotoMode?.();
  $('screen-3d')?.classList.remove('photo-mode');
  const canvas = $('world3d-canvas');
  if (canvas) delete canvas.dataset.photoFilter;
  if (ui) {
    ui.hidden = true;
    ui.classList.remove('flash');
  }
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

    if (post.imageDataUrl) {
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
    like.textContent = `❤️ ${post.likes ?? 0}`;
    like.addEventListener('click', () => {
      post._liked = !post._liked;
      post.likes = (post.likes ?? 0) + (post._liked ? 1 : -1);
      like.classList.toggle('liked', post._liked);
      like.textContent = `❤️ ${post.likes}`;
      audio.play('pop');
    });
    card.append(like);
    return card;
  }));
}

let openPhoneTab = () => {};

function wire3dPhone() {
  const phone = $('w3d-phone');
  let activeTab = 'coop';

  const selectPhoneTab = (target) => {
    activeTab = target;
    phone.querySelectorAll('.w3d-tab').forEach((t) => {
      const on = t.dataset.tab === target;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
    });
    phone.querySelectorAll('.w3d-pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === target));
    world3d?.setFullMapCanvas?.(!phone.hidden && target === 'map' ? $('w3d-full-map') : null);
  };

  openPhoneTab = (target) => {
    phone.hidden = false;
    selectPhoneTab(target);
    audio.play('pop');
  };

  const togglePhone = () => {
    if (photoModeOpen) return;
    phone.hidden = !phone.hidden;
    world3d?.setFullMapCanvas?.(!phone.hidden && activeTab === 'map' ? $('w3d-full-map') : null);
    audio.play('pop');
  };
  $('w3d-btn-phone').addEventListener('click', togglePhone);
  $('w3d-phone-close').addEventListener('click', () => {
    phone.hidden = true;
    world3d?.setFullMapCanvas?.(null);
  });

  // Tap-to-expand Minimap -> toggles MeoOS directly to full Map tab
  const toggleMinimapExpand = () => {
    if (photoModeOpen) return;
    if (!phone.hidden && activeTab === 'map') {
      phone.hidden = true;
      world3d?.setFullMapCanvas?.(null);
      audio.play('pop');
    } else {
      openPhoneTab('map');
    }
  };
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

  document.addEventListener('keydown', (e) => {
    if (e.repeat || !$('screen-3d').classList.contains('active') || e.target.closest('input, textarea, dialog')) return;
    if (e.key.toLowerCase() === 'p') { e.preventDefault(); e.stopPropagation(); togglePhone(); }
  });

  // Tabs
  phone.querySelectorAll('.w3d-tab').forEach((tab) => {
    tab.addEventListener('click', () => selectPhoneTab(tab.dataset.tab));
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
  const syncMpBtns = (inRoom) => {
    $('mp-copy').hidden = !inRoom;
    $('mp-leave').hidden = !inRoom;
  };
  $('mp-create').addEventListener('click', async () => {
    try {
      const code = await world3d.mp.createRoom();
      $('mp-code-input').value = code;
      syncMpBtns(true);
      toast(`✨ Đã tạo phòng ${code}! Bấm Copy link để mời bạn nhé!`);
    } catch { toast('Không tạo được phòng lúc này 😵'); }
  });
  $('mp-join').addEventListener('click', async () => {
    const code = $('mp-code-input').value.trim();
    if (!code) { toast('Nhập mã phòng 4 chữ trước nhé!'); return; }
    try {
      const joined = await world3d.mp.joinRoom(code);
      syncMpBtns(true);
      toast(`🔗 Đã vào phòng ${joined}!`);
    } catch { toast(`Không tìm thấy phòng ${code} 😵`); }
  });
  $('mp-copy').addEventListener('click', async () => {
    const url = world3d?.mp.getShareUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast('📋 Đã copy link mời! Gửi cho bạn để chơi Co-Op!');
    } catch {
      toast(`Mã phòng: ${world3d.mp.roomCode}`);
    }
  });
  $('mp-leave').addEventListener('click', () => {
    world3d?.mp.leave();
    syncMpBtns(false);
  });

  // Quick Vietnamese Emotes
  $('mp-emotes').querySelectorAll('[data-emote]').forEach((b) => {
    b.addEventListener('click', () => {
      world3d?.sendEmote(b.dataset.emote);
    });
  });

  // MeoOS Tasks controls & HUD task skip
  $('task-btn-start')?.addEventListener('click', () => {
    world3d?.startRandomTask?.();
    audio.play('pop');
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

  // Meo FM Radio switcher (pop | meo | chill | off)
  const syncRadioBtns = (station) => {
    $('w3d-radio-btns').querySelectorAll('[data-radio]').forEach((x) => {
      x.classList.toggle('active', x.dataset.radio === station);
    });
  };
  syncRadioBtns(audio.getRadioStation?.() || 'pop');
  $('w3d-radio-btns').querySelectorAll('[data-radio]').forEach((b) => {
    b.addEventListener('click', () => {
      audio.setRadioStation(b.dataset.radio);
      syncRadioBtns(audio.getRadioStation?.() || b.dataset.radio);
      audio.play('pop');
    });
  });

  // Time-of-Day switcher
  $('w3d-time-btns').querySelectorAll('[data-time]').forEach((b) => {
    b.addEventListener('click', () => {
      $('w3d-time-btns').querySelectorAll('[data-time]').forEach((x) => x.classList.toggle('active', x === b));
      world3d?.setTimeMode(b.dataset.time);
      audio.play('pop');
    });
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
  // 1. Crayon Toy Wheel (#w3d-btn-toy, #w3d-toy-wheel, [data-toy], #w3d-toy-close)
  syncToySelectionUI(currentActiveToy);
  $('w3d-btn-toy')?.addEventListener('click', () => {
    if (photoModeOpen) return;
    toggleToyWheel();
  });
  $('w3d-toy-close')?.addEventListener('click', () => toggleToyWheel(false));
  $('w3d-toy-wheel')?.addEventListener('click', (e) => {
    if (e.target === $('w3d-toy-wheel')) toggleToyWheel(false);
  });
  $('w3d-toy-wheel')?.querySelectorAll('[data-toy]').forEach((slot) => {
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

  // 3. MeoGram Photo Mode (#w3d-btn-photo, #w3d-photo-ui, [data-photo-filter], #w3d-photo-snap, #w3d-photo-exit)
  $('w3d-btn-photo')?.addEventListener('click', () => {
    if (photoModeOpen) exitPhotoModeUI();
    else enterPhotoModeUI();
  });
  $('w3d-photo-exit')?.addEventListener('click', () => {
    exitPhotoModeUI();
    audio.play('pop');
  });
  $('w3d-photo-ui')?.querySelectorAll('[data-photo-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      activePhotoFilter = chip.dataset.photoFilter || 'none';
      $('w3d-photo-ui').querySelectorAll('[data-photo-filter]').forEach((c) => {
        const on = c === chip;
        c.classList.toggle('active', on);
        c.setAttribute('aria-pressed', String(on));
      });
      const canvas = $('world3d-canvas');
      if (canvas) canvas.dataset.photoFilter = activePhotoFilter;
      audio.play('pop');
    });
  });
  $('w3d-photo-snap')?.addEventListener('click', () => {
    const ui = $('w3d-photo-ui');
    if (ui) {
      ui.classList.remove('flash');
      void ui.offsetWidth;
      ui.classList.add('flash');
      setTimeout(() => ui.classList.remove('flash'), 320);
    }
    const rawPost = world3d?.capturePhoto?.(activePhotoFilter);
    if (rawPost) {
      const nick = String(loadJSON('mp-name', 'Văn ngu') || 'Văn ngu').trim().replace(/\s+/g, '_');
      const post = {
        ...rawPost,
        user: rawPost.user || `@${nick}`,
        time: rawPost.time || (rawPost.districtName ? `📍 ${rawPost.districtName} • Vừa xong` : 'Vừa xong'),
        text: rawPost.text || rawPost.caption || 'Khoảnh khắc tuyệt đẹp tại Thành Phố Mèowami! 📸',
      };
      MEOGRAM_FEED.unshift(post);
      renderMeogramFeed();
      toast('📸 Đã đăng ảnh lên MeoGram!');
    }
  });

  // 4. Keyboard shortcuts (Q: Toy Wheel, E: Use Active Toy, K: Photo Mode, Escape: Close overlay)
  document.addEventListener('keydown', (e) => {
    if (e.repeat || !$('screen-3d').classList.contains('active') || e.target.closest('input, textarea, dialog')) return;
    const key = e.key.toLowerCase();
    if (key === 'escape') {
      if (photoModeOpen) {
        e.preventDefault();
        e.stopPropagation();
        exitPhotoModeUI();
      } else if ($('w3d-toy-wheel') && !$('w3d-toy-wheel').hidden) {
        e.preventDefault();
        e.stopPropagation();
        toggleToyWheel(false);
      }
      return;
    }
    if (key === 'k') {
      e.preventDefault();
      e.stopPropagation();
      if (photoModeOpen) exitPhotoModeUI();
      else enterPhotoModeUI();
      return;
    }
    if (photoModeOpen) return;
    if (key === 'q') {
      e.preventDefault();
      e.stopPropagation();
      toggleToyWheel();
    } else if (key === 'e') {
      const wheel = $('w3d-toy-wheel');
      if (!wheel || wheel.hidden) {
        e.preventDefault();
        e.stopPropagation();
        world3d?.useActiveToy?.();
      }
    }
  });
}

function holdBtn(el, onStart, onEnd) {
  if (!el) return;
  let activePtr = null;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    activePtr = e.pointerId;
    try { el.setPointerCapture?.(e.pointerId); } catch {}
    el.classList.add('active');
    onStart();
  });
  const finish = (e) => {
    if (activePtr !== null && e && e.pointerId !== activePtr) return;
    activePtr = null;
    el.classList.remove('active');
    onEnd();
  };
  el.addEventListener('pointerup', finish);
  el.addEventListener('pointercancel', finish);
}

function wire3dTouchControls() {
  // 1. Floating Virtual Joystick (#w3d-joy-zone -> #w3d-joy -> #w3d-joy-knob) with outer-ring auto-sprint
  const joyZone = $('w3d-joy-zone') || $('w3d-joy');
  const joy = $('w3d-joy');
  const knob = $('w3d-joy-knob');
  let joyPtrId = null;
  let originX = 0;
  let originY = 0;
  let manualSprint = false;
  let autoSprint = false;
  const maxR = 44;

  const syncSprint = () => {
    const activeSprint = manualSprint || autoSprint;
    joy?.classList.toggle('sprinting', autoSprint);
    joyZone?.classList.toggle('sprinting', autoSprint);
    world3d?.setTouchSprint?.(activeSprint);
  };

  const updateJoy = (e) => {
    const dx = e.clientX - originX;
    const dy = e.clientY - originY;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(d, maxR);
    const nx = d > 0 ? (dx / d) * clamped : 0;
    const ny = d > 0 ? (dy / d) * clamped : 0;
    if (knob) knob.style.transform = `translate(${nx}px, ${ny}px)`;
    const mag = clamped / maxR;
    if (mag >= 0.82) autoSprint = true;
    else if (mag < 0.72) autoSprint = false;
    syncSprint();
    world3d?.setTouchMove?.(nx / maxR, ny / maxR);
  };

  joyZone?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    joyPtrId = e.pointerId;
    try { joyZone.setPointerCapture?.(joyPtrId); } catch {}
    const zr = joyZone.getBoundingClientRect();
    const halfJoy = (joy?.offsetWidth || 104) * 0.5;
    const pad = Math.min(halfJoy * 0.72, Math.min(zr.width, zr.height) * 0.45);
    const cx = Math.max(pad, Math.min(zr.width - pad, e.clientX - zr.left));
    const cy = Math.max(pad, Math.min(zr.height - pad, e.clientY - zr.top));
    if (joy && joy !== joyZone) {
      joy.style.left = `${cx}px`;
      joy.style.top = `${cy}px`;
    }
    originX = zr.left + cx;
    originY = zr.top + cy;
    updateJoy(e);
  });
  joyZone?.addEventListener('pointermove', (e) => { if (e.pointerId === joyPtrId) updateJoy(e); });
  const resetJoy = (e) => {
    if (e.pointerId !== joyPtrId) return;
    joyPtrId = null;
    autoSprint = false;
    if (knob) knob.style.transform = '';
    if (joy && joy !== joyZone) {
      joy.style.left = '';
      joy.style.top = '';
    }
    syncSprint();
    world3d?.setTouchMove?.(0, 0);
  };
  joyZone?.addEventListener('pointerup', resetJoy);
  joyZone?.addEventListener('pointercancel', resetJoy);

  // 2. Multi-Style Driving Steering Switcher (arrows | wheel | stick)
  applySteerMode(currentSteerMode, true);
  $('w3d-steer-mode-btn')?.addEventListener('click', () => {
    const next = STEER_MODES[(STEER_MODES.indexOf(currentSteerMode) + 1) % STEER_MODES.length];
    applySteerMode(next, true);
    audio.play('pop');
  });

  // 2a. Arrow Buttons Steering (clean dual-hold tracking)
  let steerLeft = false;
  let steerRight = false;
  const syncArrowSteer = () => {
    world3d?.setTouchDrive?.({ steer: (steerRight ? 1 : 0) - (steerLeft ? 1 : 0) });
  };
  holdBtn($('w3d-steer-left'), () => { steerLeft = true; syncArrowSteer(); }, () => { steerLeft = false; syncArrowSteer(); });
  holdBtn($('w3d-steer-right'), () => { steerRight = true; syncArrowSteer(); }, () => { steerRight = false; syncArrowSteer(); });

  // 2b. Virtual Rotatable Crayon Steering Wheel (#w3d-steer-wheel)
  const wheelEl = $('w3d-steer-wheel');
  let wheelPtrId = null;
  let wheelCx = 0;
  let wheelCy = 0;
  let wheelPrevAngle = 0;
  let wheelAccum = 0;
  let wheelStartX = 0;
  let wheelUsedAngle = false;

  const updateWheel = (e) => {
    const dx = e.clientX - wheelCx;
    const dy = e.clientY - wheelCy;
    const dist = Math.hypot(dx, dy);
    let steer = 0;
    if (dist >= 14) {
      const ang = Math.atan2(dy, dx);
      if (!wheelUsedAngle) {
        wheelPrevAngle = ang;
        wheelUsedAngle = true;
      } else {
        const da = Math.atan2(Math.sin(ang - wheelPrevAngle), Math.cos(ang - wheelPrevAngle));
        wheelAccum = Math.max(-Math.PI * 0.72, Math.min(Math.PI * 0.72, wheelAccum + da));
        wheelPrevAngle = ang;
      }
      steer = Math.max(-1, Math.min(1, wheelAccum / (Math.PI * 0.52)));
    } else {
      steer = Math.max(-1, Math.min(1, (e.clientX - wheelStartX) / 48));
    }
    const deg = steer * 110;
    wheelEl.style.setProperty('--steer-angle', `${deg.toFixed(1)}deg`);
    wheelEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    wheelEl.setAttribute('aria-valuenow', String(Math.round(steer * 100)));
    world3d?.setTouchDrive?.({ steer });
  };
  wheelEl?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    wheelPtrId = e.pointerId;
    try { wheelEl.setPointerCapture?.(wheelPtrId); } catch {}
    const r = wheelEl.getBoundingClientRect();
    wheelCx = r.left + r.width / 2;
    wheelCy = r.top + r.height / 2;
    wheelStartX = e.clientX;
    wheelAccum = 0;
    wheelUsedAngle = Math.hypot(e.clientX - wheelCx, e.clientY - wheelCy) >= 14;
    wheelPrevAngle = Math.atan2(e.clientY - wheelCy, e.clientX - wheelCx);
  });
  wheelEl?.addEventListener('pointermove', (e) => { if (e.pointerId === wheelPtrId) updateWheel(e); });
  const resetWheel = (e) => {
    if (e.pointerId !== wheelPtrId) return;
    wheelPtrId = null;
    wheelAccum = 0;
    wheelEl.style.setProperty('--steer-angle', '0deg');
    wheelEl.style.transform = '';
    wheelEl.setAttribute('aria-valuenow', '0');
    world3d?.setTouchDrive?.({ steer: 0 });
  };
  wheelEl?.addEventListener('pointerup', resetWheel);
  wheelEl?.addEventListener('pointercancel', resetWheel);

  // 2c. Compact Vehicle Thumbstick (#w3d-steer-stick -> #w3d-steer-stick-knob)
  const stickEl = $('w3d-steer-stick');
  const stickKnob = $('w3d-steer-stick-knob');
  let stickPtrId = null;
  const updateStick = (e) => {
    const r = stickEl.getBoundingClientRect();
    const maxX = Math.max(24, r.width / 2 - 26);
    const dx = Math.max(-maxX, Math.min(maxX, e.clientX - (r.left + r.width / 2)));
    if (stickKnob) stickKnob.style.transform = `translateX(${dx}px)`;
    world3d?.setTouchDrive?.({ steer: dx / maxX });
  };
  stickEl?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    stickPtrId = e.pointerId;
    try { stickEl.setPointerCapture?.(stickPtrId); } catch {}
    updateStick(e);
  });
  stickEl?.addEventListener('pointermove', (e) => { if (e.pointerId === stickPtrId) updateStick(e); });
  const resetStick = (e) => {
    if (e.pointerId !== stickPtrId) return;
    stickPtrId = null;
    if (stickKnob) stickKnob.style.transform = '';
    world3d?.setTouchDrive?.({ steer: 0 });
  };
  stickEl?.addEventListener('pointerup', resetStick);
  stickEl?.addEventListener('pointercancel', resetStick);

  // 3. On-foot & context action buttons
  $('w3d-touch-shop')?.addEventListener('click', () => { if (currentNearShop) openShopModal(currentNearShop); });
  $('w3d-touch-door')?.addEventListener('click', () => {
    if (inInteriorRoom) world3d?.exitDoorBuilding?.();
    else if (currentNearDoor) world3d?.enterDoorBuilding?.(currentNearDoor);
  });
  $('w3d-touch-car')?.addEventListener('click', () => world3d?.toggleVehicle?.());
  $('w3d-touch-pass')?.addEventListener('click', () => world3d?.togglePassenger?.());
  $('w3d-touch-honk')?.addEventListener('click', () => world3d?.honk?.());
  $('w3d-touch-confetti')?.addEventListener('click', () => world3d?.fireConfetti?.());
  $('w3d-touch-cam')?.addEventListener('click', () => {
    world3d?.cycleCameraMode?.();
    audio.play('pop');
  });
  $('w3d-touch-toy')?.addEventListener('click', () => world3d?.useActiveToy?.());
  $('w3d-touch-sprint')?.addEventListener('click', () => {
    manualSprint = !manualSprint;
    $('w3d-touch-sprint').setAttribute('aria-pressed', String(manualSprint));
    syncSprint();
  });
  holdBtn($('w3d-touch-jump'), () => world3d?.setTouchJump?.(true), () => world3d?.setTouchJump?.(false));

  // 4. Driving / Boating / Flying pedals, Drift, Nitro & Altitude!
  let gasHeld = false;
  let brakeHeld = false;
  const syncThrottle = () => {
    world3d?.setTouchDrive?.({ throttle: (gasHeld ? 1 : 0) - (brakeHeld ? 1 : 0) });
  };
  holdBtn($('w3d-touch-gas'), () => { gasHeld = true; syncThrottle(); }, () => { gasHeld = false; syncThrottle(); });
  holdBtn($('w3d-touch-brake'), () => { brakeHeld = true; syncThrottle(); }, () => { brakeHeld = false; syncThrottle(); });
  holdBtn($('w3d-touch-drift'), () => world3d?.setTouchDrive?.({ drift: true }), () => world3d?.setTouchDrive?.({ drift: false }));
  holdBtn($('w3d-touch-nitro'), () => world3d?.setTouchDrive?.({ nitro: true }), () => world3d?.setTouchDrive?.({ nitro: false }));
  holdBtn($('w3d-touch-up'), () => world3d?.setTouchDrive?.({ climb: 1 }), () => world3d?.setTouchDrive?.({ climb: 0 }));
  holdBtn($('w3d-touch-down'), () => world3d?.setTouchDrive?.({ climb: -1 }), () => world3d?.setTouchDrive?.({ climb: 0 }));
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
window.__punchFace = { game, popup, settings, friend, entrance, getWorld3D: () => world3d };
