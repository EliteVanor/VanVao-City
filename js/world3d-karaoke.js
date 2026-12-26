// V_84: the karaoke panel in every karaoke room. V_99: the choir at Notre-Dame sings from it too (`show('choir', …)`). Rules: world3d-karaoke-logic.js. Sound: audio.startKaraoke.
import {
  KARAOKE, LEVELS, SETS, accuracy, cleanKaraoke, nextOffset, passNotes, settleSong, sing, songKey, songLength, starsIn, starsMax, starsOf, startRun, wordsAt,
} from './world3d-karaoke-logic.js?v=124';
import { earnCash } from './world3d-logic.js?v=124';
import { loadJSON, saveJSON } from './storage.js?v=124';
import * as audio from './audio.js?v=124';

/** What the city book counts for each set: a finished song, the stars. */
const BOOK = { karaoke: ['songs', 'songStars'], choir: ['carols', 'carolStars'], lan: ['tetDances', 'tetStars'] };
const INK = '#26221f';
const COLOR = ['#5db7ff', '#ffd23f', '#ff7a8a'];
const KEYS = new Map([['a', 0], ['arrowleft', 0], ['s', 1], ['arrowdown', 1], ['arrowup', 1], [' ', 1], ['d', 2], ['arrowright', 2]]);
const PAD_LANE = new Map([['left', 0], ['x', 0], ['down', 1], ['up', 1], ['a', 1], ['right', 2], ['b', 2]]);
const $ = (id) => document.getElementById(id);
const starText = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

export class Karaoke {
  constructor(world, signal) {
    this.w = world;
    this.save = cleanKaraoke(loadJSON('w3d-karaoke', null));
    this.open = false;
    this.set = 'karaoke';
    this.onSing = null; // told about ('start', { id, level }), every tap (lane, sung in time?), and ('end', stars) after a song
    this.run = null;   // the song being sung
    this.sound = null; // its clock and voice
    this.flash = [0, 0, 0];
    this.box = $('w3d-karaoke');
    this.canvas = $('w3d-kara-notes');
    const on = (el, type, fn, opt = {}) => el?.addEventListener(type, fn, { ...opt, signal });
    on($('w3d-kara-close'), 'click', () => (this.run ? this._menu('') : this.close()));
    on($('w3d-kara-list'), 'click', (e) => {
      const b = e.target.closest('[data-song]');
      if (b) this.start(b.dataset.song, b.dataset.level);
    });
    document.querySelectorAll('#w3d-kara-pads [data-lane]').forEach((b) => {
      on(b, 'pointerdown', (e) => { e.preventDefault(); this.tap(Number(b.dataset.lane)); });
      on(b, 'click', (e) => { if (e.detail === 0) this.tap(Number(b.dataset.lane)); }); // a screen reader or Enter
    });
    on(this.canvas, 'pointerdown', (e) => {
      e.preventDefault();
      const r = this.canvas.getBoundingClientRect();
      this.tap(Math.min(2, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * 3))));
    });
    // The panel hears the keys first, or the city would walk, dance or open the phone under it.
    on(window, 'keydown', (e) => this._key(e), { capture: true });
    on(document, 'visibilitychange', () => { if (document.hidden && this.run) this._menu(''); });
  }

  get starTotal() { return starsIn(this.set, this.save.stars); }

  show(set = 'karaoke', onSing = null) {
    if (this.open || !this.box) return false;
    this.open = true;
    this.set = set;
    this.onSing = onSing;
    this.w.keys?.clear?.();
    this.box.hidden = false;
    $('screen-3d')?.classList.add('karaoke-on');
    audio.setBgmDucked(true);
    this.w.mp?.sendEmote?.('🎶');
    this._menu('');
    return true;
  }

  close() {
    if (!this.open) return;
    this._stop();
    this.open = false;
    this.box.hidden = true;
    $('screen-3d')?.classList.remove('karaoke-on');
    audio.setBgmDucked(false);
  }

  _stop() {
    this.sound?.stop();
    this.sound = null;
    this.run = null;
  }

  /** The song list, with the last result above it. */
  _menu(result, focus = null) {
    this._stop();
    this.box.dataset.view = 'menu';
    $('w3d-kara-title').textContent = `${SETS[this.set].title} • ${this.starTotal}/${starsMax(this.set)} sao`;
    $('w3d-kara-score').textContent = '';
    $('w3d-kara-result').textContent = result || SETS[this.set].help;
    $('w3d-kara-list').replaceChildren(...SETS[this.set].songs.map((s) => {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = `${s.emoji} ${s.name}`;
      const pick = document.createElement('div');
      pick.append(...Object.entries(LEVELS).map(([level, rule]) => {
        const b = document.createElement('button');
        const n = this.save.stars.get(songKey(s.id, level)) || 0;
        b.type = 'button';
        b.className = 'chip-sm';
        Object.assign(b.dataset, { song: s.id, level });
        b.textContent = `${rule.name} ${starText(n)}`;
        b.setAttribute('aria-label', `${s.name}, ${rule.name}, ${n} trên 3 sao`);
        return b;
      }));
      li.append(name, pick);
      return li;
    }));
    (this.box.querySelector(focus || '[data-song]'))?.focus({ preventScroll: true });
  }

  start(id, level) {
    const song = SETS[this.set].songs.find((s) => s.id === id);
    if (!this.open || this.run || !song || !Object.hasOwn(LEVELS, level)) return false;
    this.song = song;
    this.run = startRun(id, level, this.save.offset);
    this.box.dataset.view = 'play';
    $('w3d-kara-title').textContent = song.emoji; // the name does not fit next to the score with big text
    const r = this.canvas.getBoundingClientRect();
    const k = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(this.canvas, { width: Math.round(r.width * k), height: Math.round(r.height * k) });
    this.flash = [0, 0, 0];
    this.sound = audio.startKaraoke(id, KARAOKE.passes, KARAOKE.lead);
    this._score();
    document.activeElement?.blur?.();
    this.onSing?.('start', { id, level });
    return true;
  }

  tap(lane) {
    if (!this.run) return;
    const out = sing(this.run, lane, this.sound.now());
    this.flash[lane] = out.mark === 'stray' ? -1 : 1;
    if (out.mark !== 'stray') {
      this.sound.sing(out.note, out.mark === 'perfect');
      this.w.buzz('drift');
      if (this.run.combo % 15 === 0) this.w._showLocalBubble?.(SETS[this.set].bubble);
    }
    this.onSing?.(lane, out.mark !== 'stray');
    this._score();
  }

  _score() {
    const { run } = this;
    const text = `${starText(starsOf(accuracy(run)))} ${Math.round(accuracy(run) * 100)}%${run.combo > 2 ? ` • 🔥 ${run.combo}` : ''}`;
    if ($('w3d-kara-score').textContent !== text) $('w3d-kara-score').textContent = text;
  }

  _key(e) {
    if (!this.open || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k === 'tab') return;
    const onButton = Boolean(e.target.closest?.('#w3d-karaoke button'));
    if (onButton && (k === 'enter' || (k === ' ' && !this.run))) { e.stopImmediatePropagation(); return; }
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.repeat) return;
    if (k === 'escape') { if (this.run) this._menu(''); else this.close(); return; }
    if (this.run) { if (KEYS.has(k)) this.tap(KEYS.get(k)); } else if (k.startsWith('arrow')) this._move(k === 'arrowleft' || k === 'arrowup' ? -1 : 1);
  }

  _move(by) {
    const list = [...this.box.querySelectorAll('[data-song]')];
    list[(list.indexOf(document.activeElement) + by + list.length) % list.length]?.focus();
  }

  /** A controller button. True: the panel took it. */
  pad(b) {
    if (!this.open) return false;
    if (b === 'back' || b === 'start') { if (this.run) this._menu(''); else this.close(); } else if (this.run) {
      if (PAD_LANE.has(b)) this.tap(PAD_LANE.get(b));
    } else if (b === 'a') document.activeElement?.click?.();
    else if (b === 'b') this.close();
    else if (PAD_LANE.has(b)) this._move(b === 'left' || b === 'up' ? -1 : 1);
    return true;
  }

  step(dt) {
    if (this.open && this.w._deadLock()) this.close(); // V_121
    const { run } = this;
    if (!run) return;
    const t = this.sound.now();
    if (passNotes(run, t)) this._score();
    if (t >= songLength(run.id)) { this._finish(); return; }
    const now = wordsAt(this.song, t);
    const line = $('w3d-kara-words');
    if (line.textContent !== now.text) { line.textContent = now.text; $('w3d-kara-next').textContent = now.next; }
    line.style.setProperty('--sung', `${Math.round(now.k * 100)}%`);
    for (let i = 0; i < 3; i++) this.flash[i] -= Math.sign(this.flash[i]) * Math.min(Math.abs(this.flash[i]), dt * 5);
    this._draw(t);
  }

  _finish() {
    const w = this.w;
    const { run } = this;
    const key = songKey(run.id, run.level);
    const res = settleSong(run, this.save.stars.get(key) || 0);
    if (res.best) this.save.stars.set(key, res.best);
    this.save.offset = nextOffset(run);
    saveJSON('w3d-karaoke', { stars: Object.fromEntries(this.save.stars), offset: this.save.offset });
    if (res.cash) {
      w.cash = earnCash(w.cash, res.cash);
      saveJSON('w3d-cash', w.cash);
    }
    const [done, stars] = BOOK[this.set];
    if (res.stars) w.note(done);
    if (res.gained) {
      w.note(stars, this.starTotal);
      w.fireConfetti({ x: w.player.x, y: 2, z: w.player.z }, false, ...(w.activeDoorBuilding ? [w.interiorGroup] : []));
    }
    this.onSing?.('end', res.stars);
    audio.play(res.stars ? 'taskDone' : 'bonk');
    const pct = Math.round(res.ratio * 100);
    const goal = KARAOKE.stars[res.stars];
    this._menu(
      `${starText(res.stars)} ${pct}% • chuỗi dài nhất ${run.best}${goal ? ` • sao tới từ ${Math.round(goal * 100)}%` : ''}${res.cash ? ` • +💵 ${res.cash}` : ''}`,
      `[data-song="${run.id}"][data-level="${run.level}"]`,
    );
    w._emitHud();
  }

  _draw(t) {
    const { canvas: c, run } = this;
    const g = c.getContext('2d');
    const lane = c.width / 3;
    const line = c.height * 0.86;
    const r = Math.min(lane * 0.3, c.height * 0.066); // two quick notes on one lane do not touch
    const { ahead } = LEVELS[run.level];
    g.clearRect(0, 0, c.width, c.height);
    for (let i = 0; i < 3; i++) {
      const f = this.flash[i];
      if (f) { g.globalAlpha = Math.abs(f) * 0.45; g.fillStyle = f > 0 ? COLOR[i] : INK; g.fillRect(i * lane, 0, lane, c.height); g.globalAlpha = 1; }
      g.lineWidth = Math.max(2, r * 0.14);
      g.strokeStyle = INK;
      if (i) { g.globalAlpha = 0.35; g.beginPath(); g.moveTo(i * lane, 0); g.lineTo(i * lane, c.height); g.stroke(); g.globalAlpha = 1; }
      this._shape(g, i, (i + 0.5) * lane, line, r * 1.12);
      g.stroke();
    }
    g.beginPath(); g.moveTo(0, line); g.lineTo(c.width, line); g.stroke();
    for (let i = run.from; i < run.notes.length; i++) {
      const n = run.notes[i];
      const left = n.t + run.offset - t;
      if (left > ahead) break;
      if (run.marks[i] && run.marks[i] !== 'miss') continue;
      this._shape(g, n.lane, (n.lane + 0.5) * lane, line * (1 - left / ahead), r);
      g.fillStyle = COLOR[n.lane];
      g.fill();
      g.stroke();
    }
  }

  /** Each lane has its own shape too, so colour is never the only sign: arrow left, circle, arrow right. */
  _shape(g, lane, x, y, r) {
    g.beginPath();
    if (lane === 1) { g.arc(x, y, r, 0, Math.PI * 2); return; }
    const s = lane ? 1 : -1;
    g.moveTo(x + s * r * 1.1, y);
    g.lineTo(x - s * r * 0.8, y - r);
    g.lineTo(x - s * r * 0.8, y + r);
    g.closePath();
  }
}
