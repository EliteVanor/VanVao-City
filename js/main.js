// App wiring: screens, setup flow, HUD, settings.

import { TOOLS } from './game-logic.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import { loadJSON, saveJSON } from './storage.js';
import { CropTool, fileToCanvas, detectFaces, demoFace, skinTone } from './face.js';
import { SKINS, SKIN_ORDER, layout } from './bodies.js';
import { BACKGROUNDS, BG_ORDER } from './backgrounds.js';
import { Game, drawCharacter } from './game.js';
import { RewardPopup, RewardEditor, HitSounds } from './rewards.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const settings = { ...DEFAULT_SETTINGS, ...loadJSON('settings', {}) };
const saveSettings = () => saveJSON('settings', settings);

let face = null;
let tone = '#f2c29b';

audio.setSoundEnabled(settings.sound);
audio.setVoiceEnabled(settings.voice);

// ---------- screens ----------
function show(name) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
  if (name !== 'game') game.stop();
}
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// ---------- 1. setup ----------
const crop = new CropTool($('crop-canvas'), $('crop-zoom'));
$('victim-name').value = settings.victimName;

$('file-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  audio.unlockAudio();
  let src;
  try {
    src = await fileToCanvas(file);
  } catch {
    toast("Couldn't open that image 😵 Try a JPG or PNG.");
    return;
  }
  show('crop');
  crop.load(src);
  const status = $('crop-status');
  status.textContent = '🔍 Looking for faces… (first time downloads a tiny AI model)';
  try {
    const boxes = await detectFaces(src);
    crop.setBoxes(boxes);
    status.textContent = boxes.length === 0
      ? '🤷 No face found. Drag the yellow circle onto it.'
      : boxes.length === 1
        ? '😎 Found the face! Drag or resize the circle if you want.'
        : `👀 Found ${boxes.length} faces. Tap a green box to pick one.`;
  } catch (err) {
    console.warn('Face detection unavailable', err);
    status.textContent = '✋ Auto-detect is unavailable. Drag the yellow circle onto the face.';
  }
});

$('demo-btn').addEventListener('click', () => {
  audio.unlockAudio();
  face = demoFace();
  tone = '#f4c08f';
  settings.victimName = 'Demo Dude';
  saveSettings();
  openBodyScreen();
});

$('crop-done').addEventListener('click', () => {
  face = crop.result();
  tone = skinTone(face);
  settings.victimName = $('victim-name').value.trim() || 'My Friend';
  saveSettings();
  openBodyScreen();
});

window.addEventListener('resize', () => { if ($('screen-crop').classList.contains('active') && crop.src) { crop.fit(); crop.draw(); } });

// ---------- 2. body + arena ----------
function drawPreview(canvas, skin) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = 150, H = 200;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const u = H / 8.6;
  const L = layout(u, skin);
  const ll = L.parts.find((p) => p.name === 'llL');
  const hip = { x: W / 2, y: H - (ll.y + ll.h / 2) - u * 0.45 };
  const parts = L.parts.map((spec) => ({ spec, x: hip.x + spec.x, y: hip.y + spec.y, angle: spec.cat === 'arm' ? -spec.side * 0.12 : 0 }));
  drawCharacter(g, parts, { u, skin, tone, face });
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

async function openBodyScreen() {
  show('body');
  await fontsReady;
  radioGroup($('skin-grid'), SKIN_ORDER.map((id) => SKINS[id]), settings.skin, (id) => { settings.skin = id; saveSettings(); audio.play('pop'); }, (skin) => {
    const card = document.createElement('div');
    card.className = 'skin-card';
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    drawPreview(c, skin);
    const label = document.createElement('span');
    label.textContent = `${skin.emoji} ${skin.name}`;
    card.append(c, label);
    return card;
  });
  radioGroup($('bg-grid'), BG_ORDER.map((id) => BACKGROUNDS[id]), settings.background, (id) => { settings.background = id; saveSettings(); }, (bg) => {
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.textContent = bg.name;
    return chip;
  });
}

$('fight-btn').addEventListener('click', startFight);

const fontsReady = Promise.all([
  document.fonts.load('40px Anton', 'POW'),
  document.fonts.load('40px Pacifico', 'Chúc Ngày Mới'),
]).catch(() => {});

async function startFight() {
  if (!face) return show('setup');
  await fontsReady;
  audio.unlockAudio();
  show('game');
  $('hud-name').textContent = settings.victimName;
  game.setup({
    face, tone,
    skin: SKINS[settings.skin] || SKINS.boss,
    background: settings.background,
    maxHp: settings.maxHp,
    rewards: editor.rewards,
  });
  game.start();
  audio.play('ding');
}

// ---------- 3. game ----------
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
      el.textContent = `x${n} COMBO!`;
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
  $('hud-next').textContent = best ? `next: ${best.r.emoji || '🎁'} at ${best.at}` : '';
}

const toolbar = $('toolbar');
function selectTool(id) {
  game.setTool(id);
  toolbar.querySelectorAll('.tool').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === id)));
}
Object.values(TOOLS).forEach((t) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tool';
  b.dataset.tool = t.id;
  b.setAttribute('aria-pressed', String(t.id === 'punch'));
  b.setAttribute('aria-label', `${t.name} (key ${t.key})`);
  b.innerHTML = `<span aria-hidden="true">${t.emoji}</span><small>${t.name}</small><kbd>${t.key}</kbd>`;
  b.addEventListener('click', () => { selectTool(t.id); audio.unlockAudio(); });
  toolbar.append(b);
});
document.addEventListener('keydown', (e) => {
  if (!$('screen-game').classList.contains('active') || e.target.closest('input, dialog')) return;
  const t = Object.values(TOOLS).find((x) => x.key === e.key);
  if (t) selectTool(t.id);
});

// ---------- buttons + dialogs ----------
function syncSoundBtn() {
  const b = $('btn-sound');
  b.textContent = settings.sound ? '🔊' : '🔇';
  b.setAttribute('aria-label', settings.sound ? 'Sound on' : 'Sound off');
}
syncSoundBtn();
$('btn-sound').addEventListener('click', () => {
  settings.sound = !settings.sound;
  audio.setSoundEnabled(settings.sound);
  saveSettings();
  syncSoundBtn();
});
$('btn-change').addEventListener('click', () => show('setup'));
$('btn-trophies').addEventListener('click', () => { popup.renderTrophies(); $('trophies').showModal(); });
$('btn-settings').addEventListener('click', () => {
  editor.render();
  hitSounds.render();
  $('set-maxhp').value = settings.maxHp;
  $('set-voice').checked = settings.voice;
  $('settings').showModal();
});
document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
$('set-maxhp').addEventListener('change', (e) => {
  settings.maxHp = Math.min(5000, Math.max(10, Math.round(Number(e.target.value) || 100)));
  e.target.value = settings.maxHp;
  saveSettings();
  if (game.state) game.setMaxHp(settings.maxHp);
});
$('set-voice').addEventListener('change', (e) => {
  settings.voice = e.target.checked;
  audio.setVoiceEnabled(settings.voice);
  saveSettings();
});
$('reset-score').addEventListener('click', () => {
  game.resetScore();
  popup.resetTrophies();
  toast('Score reset. All rewards are up for grabs again 🎁');
});

// For debugging and automated tests.
window.__punchFace = { game, popup, editor, settings };
