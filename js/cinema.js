// Full-screen prize cinema (V_16). The third 3D prize plays its video for every player at once,
// with sound, covering the whole window. Each player can close it with ✕ or Esc.
//
// Browsers only allow the real Fullscreen API right after a click or key press, so this tries it
// and, when refused (other co-op players never clicked), still covers the window edge to edge.
// Sound: the player already clicked into the game, so unmuted playback is normally allowed.
// If a browser still blocks it, the video plays muted and a big 🔊 button turns the sound on.

import * as audio from './audio.js?v=102';

const $ = (id) => document.getElementById(id);

export class PrizeCinema {
  constructor({ onOpen, onClose } = {}) {
    this.hooks = { onOpen, onClose };
    this.open = false;
    this.urls = [];
    this.wentFullscreen = false;
    this._onKey = (e) => {
      if (!this.open) return;
      if (e.key === 'Escape') this.close();
      // the game must not move the player while the video plays
      e.stopImmediatePropagation();
    };
    this.layer = $('cinema-layer');
    this.video = $('cinema-video');
    this.soundBtn = $('cinema-sound');
    this.closeBtn = $('cinema-close');
    this.caption = $('cinema-caption');
    this.closeBtn?.addEventListener('click', () => this.close());
    this.soundBtn?.addEventListener('click', () => this._unmute());
    this.video?.addEventListener('ended', () => this.close());
  }

  /** Play `src` full screen. `label` is a short caption (who found the prize). */
  async play({ src, label = '', title = '' }) {
    if (!this.layer || !this.video || !src) return false;
    if (this.open) this.close({ silent: true });
    this.open = true;
    this.caption.textContent = [title, label].filter(Boolean).join(' • ');
    this.layer.hidden = false;
    document.body.classList.add('cinema-on');
    window.addEventListener('keydown', this._onKey, true);
    audio.setBgmDucked(true);
    this.hooks.onOpen?.();

    const v = this.video;
    v.src = src;
    v.currentTime = 0;
    v.muted = false;
    v.volume = 1;
    this.soundBtn.hidden = true;
    this.closeBtn.focus({ preventScroll: true });

    // real fullscreen when the browser allows it (the collector usually just pressed a key)
    this.wentFullscreen = false;
    if (!document.fullscreenElement && this.layer.requestFullscreen) {
      try {
        await this.layer.requestFullscreen({ navigationUI: 'hide' });
        this.wentFullscreen = true;
      } catch { /* refused without a user gesture: the fixed overlay still covers the window */ }
    }
    if (!this.open) return false;

    try {
      await v.play();
    } catch {
      // autoplay with sound refused: play muted and offer a sound button
      v.muted = true;
      this.soundBtn.hidden = false;
      try { await v.play(); } catch { /* the ✕ still closes it */ }
    }
    return true;
  }

  _unmute() {
    if (!this.video) return;
    this.video.muted = false;
    this.video.play().catch(() => {});
    this.soundBtn.hidden = true;
  }

  close({ silent = false } = {}) {
    if (!this.open) return;
    this.open = false;
    window.removeEventListener('keydown', this._onKey, true);
    const v = this.video;
    v.pause();
    v.removeAttribute('src');
    v.load();
    this.layer.hidden = true;
    document.body.classList.remove('cinema-on');
    if (this.wentFullscreen && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.wentFullscreen = false;
    audio.setBgmDucked(false);
    // V_31: always tell the world, even on a silent close, or it would stay paused for the video.
    this.hooks.onClose?.({ silent });
  }
}
