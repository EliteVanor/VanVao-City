// Reward popups for milestone prizes (bundled or uploaded images, videos, and sounds).

import { normalizeRewards } from './game-logic.js?v=106';
import { DEFAULT_REWARDS } from './defaults.js?v=106';
import { loadJSON, getBlob } from './storage.js?v=106';
import * as audio from './audio.js?v=106';

const $ = (id) => document.getElementById(id);
const REWARDS_KEY = 'rewards-v2';

export function loadRewards() {
  const saved = loadJSON(REWARDS_KEY, null);
  return normalizeRewards(saved ?? DEFAULT_REWARDS);
}

export class RewardPopup {
  constructor({ onOpen, onClose } = {}) {
    this.queue = [];
    this.open = false;
    this.urls = [];
    this.hooks = { onOpen, onClose };
    $('reward-ok').addEventListener('click', () => this.close());
    $('reward-layer').addEventListener('click', (e) => { if (e.target.id === 'reward-layer') this.close(); });
    document.addEventListener('keydown', (e) => {
      if (!this.open) return;
      if (e.key === 'Escape' || (e.key === 'Enter' && !e.target?.closest?.('video'))) {
        e.preventDefault();
        this.close();
      }
    });
  }

  push(milestone) {
    this.queue.push(milestone);
    if (!this.open) this.next();
  }

  async next() {
    const m = this.queue.shift();
    if (!m) return;
    this.open = true;
    const { reward, at, label } = m;
    const card = $('reward-card');
    card.className = `reward-card ${reward.style}`;
    $('reward-unlock').textContent = label || `🏆 ${at} điểm`;
    $('reward-title').textContent = reward.title;
    $('reward-message').textContent = reward.message;
    const media = $('reward-media');
    media.textContent = reward.emoji || '🏆';
    $('reward-layer').hidden = false;
    $('reward-ok').focus();
    this.hooks.onOpen?.();
    const [img, vid, snd] = await Promise.all([
      getBlob(reward.imageKey),
      getBlob(reward.videoKey),
      getBlob(reward.soundKey),
    ]);
    if (!this.open) return;
    const videoUrl = vid ? URL.createObjectURL(vid) : reward.videoSrc;
    const imageUrl = img ? URL.createObjectURL(img) : reward.imageSrc;
    if (vid) this.urls.push(videoUrl);
    if (img) this.urls.push(imageUrl);
    if (videoUrl) {
      const el = document.createElement('video');
      el.src = videoUrl;
      el.controls = true;
      el.playsInline = true;
      el.autoplay = true;
      el.loop = true;
      el.setAttribute('aria-label', reward.title);
      media.replaceChildren(el);
      audio.setBgmDucked(true);
      el.play().catch(() => {});
    } else if (imageUrl) {
      const el = document.createElement('img');
      el.src = imageUrl;
      el.alt = reward.title;
      media.replaceChildren(el);
    }
    if (snd) audio.playBlob(reward.soundKey, snd);
    else if (!videoUrl) audio.play('airhorn');
  }

  close() {
    if (!this.open) return;
    this.open = false;
    audio.setBgmDucked(false);
    $('reward-media').querySelectorAll('video').forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); });
    $('reward-media').replaceChildren();
    $('reward-layer').hidden = true;
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    this.urls = [];
    if (this.queue.length) setTimeout(() => this.next(), 250);
    else this.hooks.onClose?.();
  }
}
