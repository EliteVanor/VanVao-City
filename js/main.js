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
async function launch3dWorld(autoRoom = '') {
  audio.unlockAudio();
  const btn = $('enter-3d-btn');
  btn.setAttribute('aria-busy', 'true');
  try {
    const [f, mod] = await Promise.all([friend, import('./world3d.js?v=12'), fontsReady]);
    btn.removeAttribute('aria-busy');
    if (!f) { toast('Không tải được ảnh 😵 Thử tải lại trang nhé.'); return; }
    show('3d');
    if (!started3d) {
      started3d = true;
      world3d = new mod.World3D($('world3d-canvas'), $('world3d-minimap'), {
        onHud: (h) => update3dHud(h),
        onPrize: (m) => popup.push(m),
        onToast: (msg) => toast(msg),
        onOpenShop: (shop) => openShopModal(shop),
        onMpStatus: (msg) => { $('mp-status').textContent = msg; },
        onMpRoster: (list) => renderMpRoster(list),
      });
      world3d.setup({
        face: f.face,
        tone: f.tone,
        skin: SKINS[settings.skin],
        rewards: loadRewards(),
      });
      // Collapse hints by default on small phone screens so the 3D viewport stays clean
      if (window.innerWidth <= 760) {
        $('w3d-hints').hidden = true;
        $('w3d-btn-hints').setAttribute('aria-pressed', 'false');
      }
      wire3dTouchControls();
      wire3dPhone();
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
        $('mp-leave').hidden = false;
        toast(`🔗 Đã vào phòng Co-Op ${autoRoom}!`);
      }).catch(() => toast(`Không tìm thấy phòng ${autoRoom} 😵`));
    } else {
      toast('🌴 Chào mừng đến Leonida 3D! Bấm 📱 để chơi Co-Op hoặc tìm 3 phần thưởng!');
    }
  } catch (err) {
    console.error(err);
    btn.removeAttribute('aria-busy');
    toast('Không mở được thế giới 3D 😵');
  }
}
$('enter-3d-btn').addEventListener('click', () => launch3dWorld());
$('w3d-btn-home').addEventListener('click', () => {
  $('w3d-phone').hidden = true;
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

// ---------- 3. 3D world HUD, Crayon Smartphone & Mobile Controls ----------
const LEONIDA_FEED = [
  { user: '@chim_beo', time: '2 phút trước', text: 'Vừa thấy Văn ngu mặc váy ba lê phóng Siêu xe Hồng ngoài Ocean Beach 😂🏖️', likes: 42 },
  { user: '@ducanh_beomup', time: '7 phút trước', text: 'Ra đầm lầy Grassrivers phía Tây Nam đi thuyền quạt đuổi cá sấu cuốn vãi 🐊💨', likes: 69 },
  { user: '@khachsan_meo', time: '15 phút trước', text: 'Quà 3 ở trên sân thượng Khách Sạn Meo chỉ mở khi bạn đã gom đủ 2 quà trước nha 🏨✨', likes: 108 },
  { user: '@van_ngu_official', time: '23 phút trước', text: 'Bay Trực Thăng Vice ngắm vòng đu quay lúc Hoàng Hôn + Đêm Neon đẹp xỉu 🚁🌆', likes: 88 },
  { user: '@mim_dak', time: '35 phút trước', text: 'Bấm 📱 tạo phòng Co-Op rồi gửi link cho bạn vào săn 3 phần thưởng chung siêu vui! 👥', likes: 54 },
];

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

let allFoundNotified = false;
let currentNearShop = null;
function update3dHud(h) {
  currentNearShop = h.nearShop || null;
  $('w3d-prizes-count').textContent = `🎁 ${h.collected}/${h.total}`;
  $('w3d-cash-pill').textContent = `💵 ${h.cash ?? 500}`;
  $('w3d-time-pill').textContent = h.timeLabel || '☀️ Ngày';
  $('w3d-wanted').textContent = h.wanted > 0 ? '⭐'.repeat(h.wanted) : '';

  const carBadge = $('w3d-car-badge');
  if (h.inCar) {
    const icon = h.vehicleKind === 'plane' ? '✈️' : h.vehicleKind === 'heli' ? '🚁' : h.vehicleKind === 'boat' ? '🚤' : h.vehicleKind === 'bike' ? '🏍️' : '🚗';
    carBadge.hidden = false;
    carBadge.textContent = `${icon} ${h.inCar} • ${h.speedKmh} km/h`;
  } else if (h.ridingPeer) {
    carBadge.hidden = false;
    carBadge.textContent = `🪑 Ngồi nhờ: ${h.ridingPeer}`;
  } else {
    carBadge.hidden = true;
  }

  // Smart context-switching mobile controls!
  const touchEl = $('w3d-touch');
  const nextMode = (h.vehicleKind === 'heli' || h.vehicleKind === 'plane') ? 'heli' : h.inCar ? 'drive' : 'foot';
  if (touchEl.dataset.mode !== nextMode) touchEl.dataset.mode = nextMode;
  $('w3d-touch-car').textContent = (h.inCar || h.ridingPeer) ? '🚪' : '🚗';
  $('w3d-touch-pass').hidden = !h.nearPeerCar || !!h.inCar || !!h.ridingPeer;
  $('w3d-touch-shop').hidden = !h.nearShop || !!h.inCar || !!h.ridingPeer;

  const isTouch = window.matchMedia?.('(pointer: coarse), (max-width: 760px)').matches;
  const prompt = $('w3d-prompt');
  if (h.ridingPeer) {
    prompt.hidden = false;
    prompt.textContent = isTouch ? `🪑 Ngồi nhờ ${h.ridingPeer} • Chạm 🚪 để xuống` : `🪑 Đang ngồi xe của ${h.ridingPeer} • Bấm F để xuống`;
  } else if (h.inCar) {
    prompt.hidden = isTouch;
    prompt.textContent = (h.vehicleKind === 'heli' || h.vehicleKind === 'plane')
      ? '✈️ Space: Bay lên • Shift: Hạ xuống • F: Xuống'
      : '🚶 Bấm F để xuống xe • H: Bấm còi';
  } else if (h.nearShop) {
    prompt.hidden = false;
    prompt.textContent = isTouch ? `🛍️ Chạm 🛍️ để vào ${h.nearShop.name}` : `🛍️ Bấm F để nói chuyện với ${h.nearShop.workerName}`;
  } else if (h.nearPeerCar) {
    prompt.hidden = false;
    prompt.textContent = isTouch ? `🪑 Chạm 🪑 để ngồi nhờ xe ${h.nearPeerCar}` : `🪑 Bấm G để ngồi nhờ xe ${h.nearPeerCar}`;
  } else if (h.nearCar) {
    prompt.hidden = false;
    prompt.textContent = isTouch ? `🚗 Chạm 🚗 để lái ${h.nearCar}` : `🚗 Bấm F để lái ${h.nearCar}`;
  } else {
    prompt.hidden = true;
  }

  const list = $('w3d-hint-list');
  list.replaceChildren(...h.hints.map((item) => {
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

  if (h.total > 0 && h.collected === h.total && !allFoundNotified) {
    allFoundNotified = true;
    toast('🎉 Đỉnh quá! Đã tìm đủ cả 3 phần thưởng trong Leonida 3D!');
  }
}

function openShopModal(shop) {
  if (!shop || !world3d) return;
  $('shop-title').textContent = shop.name;
  $('shop-worker-quote').textContent = `🧑 ${shop.workerName}: "${shop.workerQuote}"`;
  const syncBal = () => { $('shop-balance').textContent = `Ví của bạn: 💵 ${world3d.cash}`; };
  syncBal();

  const itemsEl = $('shop-items');
  itemsEl.replaceChildren(...shop.items.map((item) => {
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
      if (world3d.buyShopItem(shop.id, item.id)) syncBal();
    });
    return b;
  }));

  const helpBtn = $('shop-help-btn');
  helpBtn.textContent = shop.helpLabel;
  helpBtn.onclick = () => {
    if (world3d.helpShopWorker(shop.id)) syncBal();
  };

  $('w3d-shop').showModal();
}

$('w3d-btn-hints').addEventListener('click', () => {
  const box = $('w3d-hints');
  const nextHidden = !box.hidden;
  box.hidden = nextHidden;
  $('w3d-btn-hints').setAttribute('aria-pressed', String(!nextHidden));
});

function wire3dPhone() {
  const phone = $('w3d-phone');
  const togglePhone = () => {
    phone.hidden = !phone.hidden;
    world3d?.setFullMapCanvas(phone.hidden ? null : $('w3d-full-map'));
    audio.play('pop');
  };
  $('w3d-btn-phone').addEventListener('click', togglePhone);
  $('w3d-phone-close').addEventListener('click', () => {
    phone.hidden = true;
    world3d?.setFullMapCanvas(null);
  });
  document.addEventListener('keydown', (e) => {
    if (!$('screen-3d').classList.contains('active') || e.target.closest('input, textarea, dialog')) return;
    if (e.key.toLowerCase() === 'p') { e.preventDefault(); togglePhone(); }
  });

  // Tabs
  phone.querySelectorAll('.w3d-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      phone.querySelectorAll('.w3d-tab').forEach((t) => {
        const on = t.dataset.tab === target;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
      });
      phone.querySelectorAll('.w3d-pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === target));
      if (target === 'map') world3d?.setFullMapCanvas($('w3d-full-map'));
    });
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

  // LeonidaGram Social Feed
  const feedEl = $('w3d-feed-list');
  feedEl.replaceChildren(...LEONIDA_FEED.map((post) => {
    const card = document.createElement('article');
    card.className = 'feed-card';
    const head = document.createElement('div');
    head.className = 'feed-head';
    head.innerHTML = `<strong>${post.user}</strong><span>${post.time}</span>`;
    const body = document.createElement('p');
    body.className = 'feed-body';
    body.textContent = post.text;
    const like = document.createElement('button');
    like.type = 'button';
    like.className = 'feed-like';
    let count = post.likes;
    let liked = false;
    like.textContent = `❤️ ${count}`;
    like.addEventListener('click', () => {
      liked = !liked;
      count += liked ? 1 : -1;
      like.classList.toggle('liked', liked);
      like.textContent = `❤️ ${count}`;
      audio.play('pop');
    });
    card.append(head, body, like);
    return card;
  }));

  // Radio switcher
  $('w3d-radio-btns').querySelectorAll('[data-radio]').forEach((b) => {
    b.addEventListener('click', () => {
      $('w3d-radio-btns').querySelectorAll('[data-radio]').forEach((x) => x.classList.toggle('active', x === b));
      audio.setRadioStation(b.dataset.radio);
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
}

function holdBtn(el, onStart, onEnd) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); onStart(); });
  el.addEventListener('pointerup', onEnd);
  el.addEventListener('pointercancel', onEnd);
}

function wire3dTouchControls() {
  const joy = $('w3d-joy');
  const knob = $('w3d-joy-knob');
  let activeId = null;
  const maxR = 36;

  const updateJoy = (e) => {
    const r = joy.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(d, maxR);
    const nx = d > 0 ? (dx / d) * clamped : 0;
    const ny = d > 0 ? (dy / d) * clamped : 0;
    knob.style.transform = `translate(${nx}px, ${ny}px)`;
    world3d?.setTouchMove(nx / maxR, ny / maxR);
  };

  joy.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    activeId = e.pointerId;
    joy.setPointerCapture(activeId);
    updateJoy(e);
  });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === activeId) updateJoy(e); });
  const resetJoy = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null;
    knob.style.transform = '';
    world3d?.setTouchMove(0, 0);
  };
  joy.addEventListener('pointerup', resetJoy);
  joy.addEventListener('pointercancel', resetJoy);

  // On-foot buttons
  $('w3d-touch-shop').addEventListener('click', () => { if (currentNearShop) openShopModal(currentNearShop); });
  $('w3d-touch-car').addEventListener('click', () => world3d?.toggleVehicle());
  $('w3d-touch-pass').addEventListener('click', () => world3d?.togglePassenger());
  $('w3d-touch-honk').addEventListener('click', () => world3d?.honk());
  let sprinting = false;
  $('w3d-touch-sprint').addEventListener('click', () => {
    sprinting = !sprinting;
    $('w3d-touch-sprint').setAttribute('aria-pressed', String(sprinting));
    world3d?.setTouchSprint(sprinting);
  });
  holdBtn($('w3d-touch-jump'), () => world3d?.setTouchJump(true), () => world3d?.setTouchJump(false));

  // Driving / Boating / Flying context-switched pedals & steering!
  holdBtn($('w3d-steer-left'), () => world3d?.setTouchDrive({ steer: -1 }), () => world3d?.setTouchDrive({ steer: 0 }));
  holdBtn($('w3d-steer-right'), () => world3d?.setTouchDrive({ steer: 1 }), () => world3d?.setTouchDrive({ steer: 0 }));
  holdBtn($('w3d-touch-gas'), () => world3d?.setTouchDrive({ throttle: 1 }), () => world3d?.setTouchDrive({ throttle: 0 }));
  holdBtn($('w3d-touch-brake'), () => world3d?.setTouchDrive({ throttle: -1 }), () => world3d?.setTouchDrive({ throttle: 0 }));
  holdBtn($('w3d-touch-up'), () => world3d?.setTouchDrive({ climb: 1 }), () => world3d?.setTouchDrive({ climb: 0 }));
  holdBtn($('w3d-touch-down'), () => world3d?.setTouchDrive({ climb: -1 }), () => world3d?.setTouchDrive({ climb: 0 }));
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
