// App wiring: entrance, game, HUD, wardrobe, settings.

import { TOOLS } from './game-logic.js';
import { cleanSettings, fromV2Settings } from './defaults.js';
import { loadJSON, saveJSON } from './storage.js';
import { loadFriendFace } from './face.js';
import { SKINS, SKIN_ORDER, layout } from './bodies.js';
import { BACKGROUNDS, BG_ORDER } from './backgrounds.js';
import { Game, drawCharacter, drawToolIcon } from './game.js';
import { Entrance } from './entrance.js';
import { setBoil } from './crayon.js';
import { RewardPopup, RewardEditor, HitSounds } from './rewards.js';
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

// ---------- screens ----------
function show(name) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
  if (name === 'game') { entrance.stop(); } else { game.stop(); entrance.start(); }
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
      rewards: editor.rewards,
    });
  }
  game.start();
  audio.play('boing');
  audio.startBgm();
});
$('btn-home').addEventListener('click', () => show('entrance'));

// ---------- 2. game ----------
const popup = new RewardPopup();
const editor = new RewardEditor({ onChange: (rewards) => { game.setRewards(rewards); updateNext(lastState); } });
const hitSounds = new HitSounds();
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
  for (const r of editor.rewards) {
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
  b.setAttribute('aria-pressed', String(t.id === 'punch'));
  b.setAttribute('aria-label', `${t.name} (phím ${t.key})`);
  b.append(toolIcon(t.id));
  b.addEventListener('click', () => { selectTool(t.id); audio.unlockAudio(); });
  toolbar.append(b);
});
document.addEventListener('keydown', (e) => {
  if (!$('screen-game').classList.contains('active') || e.target.closest('input, dialog')) return;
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

$('btn-wardrobe').addEventListener('click', async () => {
  const f = await friend;
  if (!f) return;
  radioGroup($('skin-grid'), SKIN_ORDER.map((id) => SKINS[id]), settings.skin, (id) => {
    settings.skin = id; saveSettings(); audio.play('pop');
    game.setLook({ skin: SKINS[id] });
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
});

// ---------- buttons + dialogs ----------
function syncSoundBtn() {
  const b = $('btn-sound');
  b.textContent = settings.sound ? '🔊' : '🔇';
  b.setAttribute('aria-label', settings.sound ? 'Tắt âm thanh' : 'Bật âm thanh');
}
syncSoundBtn();
$('btn-sound').addEventListener('click', () => {
  settings.sound = !settings.sound;
  audio.setSoundEnabled(settings.sound);
  saveSettings();
  syncSoundBtn();
});
$('btn-trophies').addEventListener('click', () => { popup.renderTrophies(); $('trophies').showModal(); });
$('btn-settings').addEventListener('click', () => {
  editor.render();
  hitSounds.render();
  $('set-maxhp').value = settings.maxHp;
  $('settings').showModal();
});
document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
$('set-maxhp').addEventListener('change', (e) => {
  settings.maxHp = Math.min(5000, Math.max(10, Math.round(Number(e.target.value) || 360)));
  e.target.value = settings.maxHp;
  saveSettings();
  if (game.state) game.setMaxHp(settings.maxHp);
});
$('reset-score').addEventListener('click', () => {
  game.resetScore();
  popup.resetTrophies();
  toast('Về 0 điểm rồi. Phần thưởng lại chờ bạn 🎁');
});

// For debugging and automated tests.
window.__punchFace = { game, popup, editor, settings, friend, entrance };
