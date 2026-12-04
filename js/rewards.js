// Reward popups, the trophy shelf, and the in-game reward editor.

import { normalizeRewards, REWARD_STYLES } from './game-logic.js';
import { DEFAULT_REWARDS } from './defaults.js';
import { loadJSON, saveJSON, putBlob, getBlob, deleteBlob } from './storage.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const STYLE_LABELS = { meme: 'Classic meme', boomer: 'Chúc Ngày Mới 🌹', deepfried: 'Deep fried 😂' };

export function loadRewards() {
  const saved = loadJSON('rewards', null);
  return normalizeRewards(saved ?? DEFAULT_REWARDS);
}

// ---------- popup ----------
export class RewardPopup {
  constructor({ onOpen, onClose } = {}) {
    this.queue = [];
    this.open = false;
    this.urls = [];
    this.hooks = { onOpen, onClose };
    this.trophies = new Map();
    $('reward-ok').addEventListener('click', () => this.close());
    $('reward-layer').addEventListener('click', (e) => { if (e.target.id === 'reward-layer') this.close(); });
    document.addEventListener('keydown', (e) => { if (this.open && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); this.close(); } });
  }

  push(milestone) {
    const { reward } = milestone;
    const t = this.trophies.get(reward.id) || { reward, count: 0 };
    t.reward = reward;
    t.count++;
    this.trophies.set(reward.id, t);
    this.renderTrophies();
    this.queue.push(milestone);
    if (!this.open) this.next();
  }

  resetTrophies() { this.trophies.clear(); this.renderTrophies(); }

  async next() {
    const m = this.queue.shift();
    if (!m) return;
    this.open = true;
    const { reward, at } = m;
    const card = $('reward-card');
    card.className = `reward-card ${reward.style}`;
    $('reward-unlock').textContent = `🏆 ${at} pts unlocked`;
    $('reward-title').textContent = reward.title;
    $('reward-message').textContent = reward.message;
    const media = $('reward-media');
    media.textContent = reward.emoji || '🏆';
    $('reward-layer').hidden = false;
    $('reward-ok').focus();
    this.hooks.onOpen?.();
    const [img, snd] = await Promise.all([getBlob(reward.imageKey), getBlob(reward.soundKey)]);
    if (img) {
      const url = URL.createObjectURL(img);
      this.urls.push(url);
      const el = document.createElement('img');
      el.src = url;
      el.alt = reward.title;
      media.replaceChildren(el);
    }
    if (snd) audio.playBlob(reward.soundKey, snd);
    else audio.play('airhorn');
  }

  close() {
    if (!this.open) return;
    this.open = false;
    $('reward-layer').hidden = true;
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    this.urls = [];
    if (this.queue.length) setTimeout(() => this.next(), 250);
    else this.hooks.onClose?.();
  }

  renderTrophies() {
    const list = $('trophy-list');
    const items = [...this.trophies.values()].sort((a, b) => a.reward.score - b.reward.score);
    $('trophy-count').textContent = String(items.reduce((n, t) => n + t.count, 0));
    if (!items.length) {
      list.innerHTML = '<li>Nothing yet. Go punch something. 👊</li>';
      return;
    }
    list.replaceChildren(...items.map(({ reward, count }) => {
      const li = document.createElement('li');
      const e = document.createElement('span'); e.className = 'e'; e.textContent = reward.emoji || '🏆';
      const t = document.createElement('span'); t.textContent = reward.title;
      const n = document.createElement('span'); n.className = 'n'; n.textContent = `×${count}`;
      li.append(e, t, n);
      return li;
    }));
  }
}

// ---------- editor ----------
export class RewardEditor {
  constructor({ onChange }) {
    this.onChange = onChange;
    this.rewards = loadRewards();
    this.thumbs = [];
    $('add-reward').addEventListener('click', () => {
      const top = this.rewards.at(-1)?.score || 0;
      this.rewards.push({ id: `r${Date.now().toString(36)}`, score: top + 500, repeatEvery: 0, emoji: '🎁', title: 'New reward', message: 'Edit me!', style: 'meme', imageKey: null, soundKey: null });
      this.commit(true);
    });
    $('reset-rewards').addEventListener('click', () => {
      if (!confirm('Reset all rewards to the defaults?')) return;
      this.rewards.forEach((r) => { deleteBlob(r.imageKey); deleteBlob(r.soundKey); });
      this.rewards = normalizeRewards(DEFAULT_REWARDS);
      this.commit(true);
    });
    $('export-rewards').addEventListener('click', () => this.export());
    $('import-rewards').addEventListener('change', (e) => this.import(e.target.files[0]).finally(() => { e.target.value = ''; }));
  }

  commit(rerender = false) {
    this.rewards = normalizeRewards(this.rewards);
    saveJSON('rewards', this.rewards);
    this.onChange(this.rewards);
    if (rerender) this.render();
  }

  render() {
    this.thumbs.forEach((u) => URL.revokeObjectURL(u));
    this.thumbs = [];
    const list = $('reward-list');
    list.replaceChildren(...this.rewards.map((r) => this.row(r)));
  }

  row(r) {
    const el = document.createElement('div');
    el.className = 'reward-row';
    const field = (label, input, cls = '') => {
      const l = document.createElement('label');
      if (cls) l.className = cls;
      l.append(label, input);
      return l;
    };
    const input = (type, value, onInput, attrs = {}) => {
      const i = document.createElement('input');
      i.type = type;
      i.value = value ?? '';
      Object.assign(i, attrs);
      i.addEventListener('change', () => { onInput(i.value); this.commit(type === 'number'); });
      return i;
    };
    const style = document.createElement('select');
    REWARD_STYLES.forEach((s) => { const o = document.createElement('option'); o.value = s; o.textContent = STYLE_LABELS[s]; style.append(o); });
    style.value = r.style;
    style.addEventListener('change', () => { r.style = style.value; this.commit(); });

    el.append(
      field('Points', input('number', r.score, (v) => { r.score = v; }, { min: 1, step: 10 })),
      field('Repeat every', input('number', r.repeatEvery, (v) => { r.repeatEvery = v; }, { min: 0, step: 10, title: '0 = only once' })),
      field('Emoji', input('text', r.emoji, (v) => { r.emoji = v; }, { maxLength: 16 })),
      field('Title', input('text', r.title, (v) => { r.title = v; }, { maxLength: 80 }), 'title-field'),
      field('Message', input('text', r.message, (v) => { r.message = v; }, { maxLength: 240 }), 'wide'),
      field('Style', style, 'style-field'),
    );

    const media = document.createElement('div');
    media.className = 'media';
    const mkBtn = (text, onClick) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.textContent = text; b.addEventListener('click', onClick); return b; };
    const mkUpload = (text, accept, onFile) => {
      const l = document.createElement('label'); l.className = 'btn ghost'; l.textContent = text;
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.hidden = true;
      i.addEventListener('change', async () => { if (i.files[0]) await onFile(i.files[0]); });
      l.append(i);
      return l;
    };
    if (r.imageKey) {
      const img = document.createElement('img'); img.alt = 'Reward picture';
      getBlob(r.imageKey).then((b) => { if (b) { const u = URL.createObjectURL(b); this.thumbs.push(u); img.src = u; } });
      media.append(img, mkBtn('🗑️ Picture', () => { deleteBlob(r.imageKey); r.imageKey = null; this.commit(true); }));
    } else {
      media.append(mkUpload('🖼️ Add picture', 'image/*', async (f) => { r.imageKey = await putBlob(f); this.commit(true); }));
    }
    if (r.soundKey) {
      media.append(
        mkBtn('▶️ Sound', async () => audio.playBlob(r.soundKey, await getBlob(r.soundKey))),
        mkBtn('🗑️ Sound', () => { deleteBlob(r.soundKey); r.soundKey = null; this.commit(true); }),
      );
    } else {
      media.append(mkUpload('🔊 Add sound', 'audio/*', async (f) => { r.soundKey = await putBlob(f); this.commit(true); }));
    }
    media.append(mkBtn('❌ Delete reward', () => {
      deleteBlob(r.imageKey); deleteBlob(r.soundKey);
      this.rewards = this.rewards.filter((x) => x !== r);
      this.commit(true);
    }));
    el.append(media);
    return el;
  }

  export() {
    const data = this.rewards.map(({ imageKey, soundKey, ...rest }) => rest);
    const blob = new Blob([JSON.stringify({ app: 'punch-face', rewards: data }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'punch-face-rewards.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async import(file) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const list = normalizeRewards(Array.isArray(data) ? data : data.rewards).map((r) => ({ ...r, imageKey: null, soundKey: null }));
      if (!list.length) throw new Error('no rewards');
      this.rewards = list;
      this.commit(true);
    } catch {
      alert("That file doesn't look like a Punch Face rewards file.");
    }
  }
}

// ---------- uploaded hit sounds ----------
export class HitSounds {
  constructor() {
    this.items = loadJSON('hitSounds', []);
    $('hit-sound-input').addEventListener('change', async (e) => {
      for (const f of e.target.files) this.items.push({ key: await putBlob(f), name: f.name });
      e.target.value = '';
      this.save();
    });
    this.apply();
  }

  save() { saveJSON('hitSounds', this.items); this.render(); this.apply(); }

  async apply() {
    const blobs = (await Promise.all(this.items.map((i) => getBlob(i.key)))).filter(Boolean);
    await audio.setCustomHitSounds(blobs);
  }

  render() {
    const list = $('hit-sounds');
    if (!this.items.length) { list.innerHTML = '<p class="hint">No custom sounds yet.</p>'; return; }
    list.replaceChildren(...this.items.map((item) => {
      const row = document.createElement('div');
      row.className = 'sound-item';
      const name = document.createElement('span'); name.textContent = `🎵 ${item.name}`;
      const play = document.createElement('button'); play.type = 'button'; play.className = 'btn ghost'; play.textContent = '▶️';
      play.setAttribute('aria-label', `Play ${item.name}`);
      play.addEventListener('click', async () => audio.playBlob(item.key, await getBlob(item.key)));
      const del = document.createElement('button'); del.type = 'button'; del.className = 'btn ghost'; del.textContent = '🗑️';
      del.setAttribute('aria-label', `Delete ${item.name}`);
      del.addEventListener('click', () => { deleteBlob(item.key); this.items = this.items.filter((x) => x !== item); this.save(); });
      row.append(name, play, del);
      return row;
    }));
  }
}
