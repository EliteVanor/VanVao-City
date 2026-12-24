// V_104: the stories at work: who has something to tell, the strip with their words, the jobs on the way and what
// each ending leaves in the city. Rules and words: world3d-story-logic.js. A story belongs to one player: nothing
// goes over the network, a friend in the room has their own.
import * as THREE from '../vendor/three.module.min.js';
import {
  ENDINGS, OFFER, STORIES, STORY, TREE, activeStep, answer, begin, canOffer, cleanStoryBook, endCount, endingById, hasEnding, lastTalk, linesOf,
  packStoryBook, storyById, storyOf, tell,
} from './world3d-story-logic.js?v=112';
import { STORY_PROPS } from './world3d-story-props.js?v=112';
import { neighbourById } from './world3d-neighbours-logic.js?v=112';
import { FISHING_SPOTS } from './world3d-activities-logic.js?v=112';
import { albumEntry } from './world3d-album-logic.js?v=112';
import { doorPoint } from './world3d-city-logic.js?v=112';
import { nearestRoadPoint } from './world3d-gps-logic.js?v=112';
import { KARAOKE, SONGS, songLength, startRun, wordsAt } from './world3d-karaoke-logic.js?v=112';
import { PLACES as KITCHENS } from './world3d-kitchen-logic.js?v=112';
import { BUILDINGS, earnCash, lerpAngle } from './world3d-logic.js?v=112';
import { isShortcut, rawKey } from './keys-logic.js?v=112';
import { wrapBubble } from './world3d-talk-logic.js?v=112';
import { nextFocus } from './gamepad-logic.js?v=112';
import { badgeSprite, getKitMat } from './world3d-art.js?v=112';
import { mergePieces } from './world3d-kit.js?v=112';
import { loadJSON, saveJSON } from './storage.js?v=112';
import * as audio from './audio.js?v=112';

const KEY = 'w3d-stories';
const SLOW_S = 0.2;
const DEAF_S = 0.3; // a second press of the same finger does not answer a question it has not read
const $ = (id) => document.getElementById(id);
const doorOf = (id) => doorPoint(BUILDINGS.find((b) => b.id === id));

export class Stories {
  constructor(world, signal) {
    this.w = world;
    this.book = cleanStoryBook(loadJSON(KEY, null));
    this.later = new Set(); // said "another day": they ask again next time you play
    this.talk = null; // the strip: { npc, story, offer, lines, i, reply, choice, at }
    this.ringAt = { x: 0, z: 0 };
    this.hasRing = false;
    this.slowT = 0;
    this.host = null; // whom we keep waiting at the end of a ride
    this.song = null; // { sound, notes, i, end, npc, text, song }
    this.sung = ''; // which visit was sung for
    this.near = []; // finished places close to you, for the walls and F
    this.tag = null;
    this.tagText = '';
    this._build();
    this._panel(signal); // the ring waits for the first step: the city is still being built here
  }

  _save() { saveJSON(KEY, packStoryBook(this.book)); }

  _npc(id) { return this.w.neighbours.list.find((n) => n.resident.id === id); }

  // ---------- what stands in the city ----------

  _build() {
    const { w } = this;
    this.root = new THREE.Group();
    this.root.name = 'stories';
    const put = (pieces, [x, z], yaw = 0, size = 1) => {
      const m = new THREE.Mesh(mergePieces(pieces, { outlines: false }).geometry, getKitMat());
      m.position.set(x, 0.05, z);
      m.rotation.y = yaw;
      m.scale.setScalar(size);
      m.visible = false;
      this.root.add(m);
      return m;
    };
    this.props = ENDINGS.map((e) => ({ e, x: e.at[0], z: e.at[1], r: e.r, top: e.size * Math.max(...STORY_PROPS[e.id].map((q) => q[2] + q[5] / 2)), mesh: put(STORY_PROPS[e.id], e.at, e.yaw, e.size) }));
    this.tree = { e: null, x: TREE.at[0], z: TREE.at[1], r: TREE.r, mesh: put(STORY_PROPS.tree, TREE.at, 0, TREE.size) };
    this.cat = new THREE.Mesh(w.neighbours.cat.geometry, getKitMat());
    this.cat.visible = false;
    this.root.add(this.cat);
    w.exteriorGroup.add(this.root);
  }

  _stands(p) {
    if (p.e) return hasEnding(this.book, p.e.id);
    const run = this.book.runs.get(TREE.story);
    return this.book.ends.has(TREE.story) || (run ? run.step >= TREE.step : false);
  }

  _show(p, here, inside) {
    p.mesh.visible = !inside && Math.hypot(p.x - here.x, p.z - here.z) < STORY.showM && this._stands(p);
    if (p.mesh.visible && Math.hypot(p.x - here.x, p.z - here.z) < STORY.nameM + 4) this.near.push(p);
  }

  /** On foot nobody walks through them. */
  _walls() {
    const { player: p, inCar } = this.w;
    if (inCar || (p.y || 0) > 2) return;
    for (const { x, z, r } of this.near) {
      const dx = p.x - x;
      const dz = p.z - z;
      const d = Math.hypot(dx, dz);
      if (d >= r || d < 0.01) continue;
      p.x = x + (dx / d) * r;
      p.z = z + (dz / d) * r;
    }
  }

  // ---------- where the story leads ----------

  /** The purple ring, or null. A shift or a chosen task comes first. */
  get ring() {
    const { w } = this;
    return this.hasRing && !this.talk && !w.rescue?.shift && !w.bus?.shift && !w.taskState?.activeTask ? this.ringAt : null;
  }

  get chip() {
    const a = activeStep(this.book);
    if (!a) return '';
    const { story, step, run } = a;
    if (step.do === 'ride' && this._npc(step.who)?.seatedCarId) return `${story.icon} Chở ${neighbourById(step.who).name} tới ${step.place}`;
    return `${story.icon} ${step.goal}${step.n > 1 ? ` ${run.n}/${step.n}` : ''}`;
  }

  _goalAt() {
    const a = activeStep(this.book);
    if (!a) return null;
    const { step } = a;
    if (step.do === 'talk' || step.do === 'sing') return this._npc(step.who);
    if (step.do === 'dish') return doorOf(step.from);
    if (step.do === 'cook') return doorOf(KITCHENS.find((k) => k.id === step.place).building);
    if (step.do === 'photo') return albumEntry(step.place).at;
    if (step.do === 'find') return { x: step.at[0], z: step.at[1] };
    if (step.do === 'fish') {
      const from = this.w.inCar || this.w.player;
      return FISHING_SPOTS.reduce((a1, b) => (Math.hypot(b.x - from.x, b.z - from.z) < Math.hypot(a1.x - from.x, a1.z - from.z) ? b : a1));
    }
    const npc = this._npc(step.who);
    return npc.seatedCarId ? this._stopOf(step) : npc;
  }

  _stopOf(step) {
    const door = typeof step.to === 'string' ? doorOf(step.to) : { x: step.to[0], z: step.to[1] };
    return nearestRoadPoint(door.x, door.z);
  }

  /** Where they wait after the ride: the sidewalk on the side they wanted to go to. */
  _kerb(step, stop) {
    const to = typeof step.to === 'string' ? doorOf(step.to) : { x: step.to[0], z: step.to[1] };
    const d = Math.hypot(to.x - stop.x, to.z - stop.z);
    const k = Math.min(1, STORY.kerbM / (d || 1));
    return { x: stop.x + (to.x - stop.x) * k, z: stop.z + (to.z - stop.z) * k };
  }

  _release() {
    if (!this.host) return;
    this.host.held = false;
    this.host.errand = null;
    this.host = null;
  }

  /** Put the ring where the step is. People walk: it moves when they are 4 m off. */
  _aim() {
    const at = this._goalAt();
    const had = this.hasRing;
    this.hasRing = Boolean(at);
    if (at && (!had || Math.hypot(at.x - this.ringAt.x, at.z - this.ringAt.z) > 4)) {
      this.ringAt.x = at.x;
      this.ringAt.z = at.z;
    } else if (had === this.hasRing) return;
    this.w.setPin?.(this.w.pin);
  }

  _onward(words) {
    this._save();
    this._aim();
    this.w._syncFareChip();
    if (words) {
      audio.play('ding');
      this.w.buzz?.('step');
      this.w.cb.onToast?.(words);
    }
    this.w._emitHud();
  }

  /** The city tells what happened: a picture, a fish, a bowl... */
  tell(kind, what) {
    const r = tell(this.book, kind, what);
    if (!r) return false;
    this._onward(r.done ? r.words : '');
    return true;
  }

  // ---------- F ----------

  /** What this neighbour has for you now: 'story', 'sing', 'offer' or null. */
  has(npc) {
    const { id } = npc.resident;
    const a = activeStep(this.book);
    if (a && a.step.who === id && (a.step.do === 'talk' || a.step.do === 'sing')) return a.step.do === 'sing' ? 'sing' : 'story';
    const s = storyOf(id);
    return s && this.w.neighbours.book.total > 0 && !this.later.has(s.id) && canOffer(this.book, id) ? 'offer' : null;
  }

  /** The one whose story you are in asks for nothing else meanwhile. */
  busyWith(npc) { return activeStep(this.book)?.story.resident === npc.resident.id; }

  nameFor(npc) { return (this.has(npc) === 'offer' ? storyOf(npc.resident.id) : activeStep(this.book)?.story)?.name || ''; }

  /** F next to someone who has something for you. */
  meet(npc) {
    const what = this.has(npc);
    if (!what) return false;
    if (what === 'sing') {
      return this.w.karaoke.show('karaoke', (e) => { if (e === 'end') this.tell('sing'); });
    }
    const offer = what === 'offer';
    const story = offer ? storyOf(npc.resident.id) : activeStep(this.book).story;
    const step = offer ? story.steps[0] : activeStep(this.book).step;
    this._open({ npc, story, offer, lines: linesOf(step, this.book.sets.get(story.id)), choice: offer ? OFFER : step.choice || null });
    return true;
  }

  _place() {
    const { w } = this;
    const p = w.player;
    if (this.talk || w.inCar || w.ridingCar || w.ridingPeerId || w.activeDoorBuilding || w.activeRide || w.photoMode || w.party.on || w.range.on || w._deadLock()) return null;
    return this.near.find((n) => n.e && Math.hypot(n.x - p.x, n.z - p.z) < n.r + 1.9) || null;
  }

  hud() {
    const e = this._place()?.e;
    return e ? { icon: e.icon, name: e.name, verb: e.verb } : null;
  }

  /** F at a finished place: a bowl of pho, a rest, a song, a cat. */
  act() {
    const here = this._place();
    if (!here) return false;
    const { w } = this;
    const { e } = here;
    if (e.act === 'song' && this._singer(e)) { if (!this.song) this._sing(e); return true; }
    const n = here.turn = (here.turn ?? -1) + 1;
    w.cb.onToast?.(e.say[n % e.say.length]);
    if (e.act === 'eat' || e.act === 'rest') w.combat?.heal(e.act === 'eat' ? 100 : 30);
    audio.play(e.act === 'purr' ? 'petHappy' : e.act === 'eat' ? 'pickup' : 'pop');
    w.buzz?.('step');
    return true;
  }

  // ---------- the strip ----------

  _panel(signal) {
    this.box = $('w3d-story');
    if (!this.box) return;
    this.box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !this.talk) return;
      if (b.id === 'w3d-story-close') this.close();
      else if (b.dataset.pick) this._pick(Number(b.dataset.pick));
      else this._next();
    }, { signal });
    // The strip hears the keys first, or the city would walk or open the phone under it.
    window.addEventListener('keydown', (e) => this._key(e), { capture: true, signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._hush(); }, { signal });
  }

  get open() { return Boolean(this.talk); }

  /** For the tests: the steps of a story. */
  static STEPS(id) { return storyById(id).steps; }

  /** V_112: someone else's question on the same strip: { npc, icon, who, name, lines, choice: [{ text }], answer(i) -> reply }. */
  ask(t) {
    if (this.talk || !this.box) return false;
    this._open({ ...t, story: { icon: t.icon, name: t.name } });
    return true;
  }

  _open(t) {
    const { w } = this;
    if (!this.box) return;
    this.talk = { ...t, i: 0, reply: '', at: performance.now(), x: w.player.x, z: w.player.z };
    t.npc.waveT = 1.2;
    t.npc.bubbleTimer = 0;
    w.setPin(w.pin); // the ring's light would stand between you two
    w.keys?.clear?.();
    w.combat?.setTrigger(false);
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.box.hidden = false;
    $('screen-3d')?.classList.add('story-on');
    $('w3d-story-who').textContent = t.who || `${neighbourById(t.npc.resident.id).icon} ${t.npc.name}`;
    $('w3d-story-name').textContent = `${t.story.icon} ${t.story.name}`;
    audio.play('pop');
    this._draw();
  }

  /** Walked off, knocked out or closed: nothing is lost, they tell it again. */
  close() {
    if (!this.talk) return;
    const t = this.talk;
    this.talk = null;
    this.box.hidden = true;
    $('screen-3d')?.classList.remove('story-on');
    t.npc.waitT = Math.max(t.npc.waitT || 0, 2);
    this.w.setPin(this.w.pin);
    if (t.after) this.w.cb.onToast?.(t.after);
    this.w._requestMouseLook?.();
    this.w._emitHud();
  }

  _draw() {
    const t = this.talk;
    const last = t.i >= t.lines.length - 1;
    const asks = !t.reply && last && t.choice;
    $('w3d-story-line').textContent = t.reply || t.lines[t.i];
    const keys = !this.w._coarsePointer;
    const btn = (text, pick, key) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `story-btn${pick ? '' : ' story-next'}`;
      if (pick) b.dataset.pick = pick;
      if (key && keys) { const k = document.createElement('kbd'); k.textContent = key; b.append(k, ' '); }
      b.append(text);
      return b;
    };
    const acts = $('w3d-story-acts');
    acts.replaceChildren(...(asks ? t.choice.map((c, i) => btn(c.text, String(i + 1), String(i + 1))) : [btn(t.reply ? 'Rồi nha' : last ? 'Được rồi' : 'Nghe tiếp', '', 'F')]));
    t.at = performance.now();
    acts.firstElementChild.focus({ preventScroll: true });
  }

  _deaf() { return performance.now() - this.talk.at < DEAF_S * 1000; }

  _next() {
    const t = this.talk;
    if (!t || this._deaf()) return;
    if (t.reply) { this.close(); return; }
    if (t.i < t.lines.length - 1) { t.i += 1; audio.play('pop'); this._draw(); return; }
    if (t.choice) return;
    this._commit(-1);
    this.close();
  }

  _pick(n) {
    const t = this.talk;
    if (!t?.choice || t.reply || t.i < t.lines.length - 1 || !t.choice[n - 1] || this._deaf()) return;
    audio.play('pop');
    const o = t.choice[n - 1];
    if (t.answer) { t.reply = t.answer(n - 1); this._draw(); return; } // V_112
    if (t.offer) {
      if (!o.yes) { this.later.add(t.story.id); t.reply = o.reply; this._draw(); return; }
      this.start(t.story.id);
      this.close();
      return;
    }
    t.reply = this._commit(n - 1)?.reply || '';
    if (t.reply) this._draw(); else this.close();
  }

  _commit(i) {
    const r = answer(this.book, i);
    if (!r) return null;
    this._release();
    if (r.end) this._finish(r);
    else this.talk.after = `📖 ${activeStep(this.book).step.goal}`;
    this._onward('');
    return r;
  }

  _finish(r) {
    const { w } = this;
    const e = endingById(r.end);
    const cash = r.first ? STORY.cash : r.fresh ? STORY.cashAgain : 0;
    if (cash) {
      w.cash = earnCash(w.cash, cash);
      saveJSON('w3d-cash', w.cash);
    }
    if (r.first) w.neighbours.closer(this.talk.npc, STORY.points);
    w.note('stories', this.book.ends.size);
    w.note('endings', endCount(this.book));
    audio.play('taskDone');
    w.fireConfetti({ x: w.player.x, y: (w.player.y || 0) + 1.4, z: w.player.z }, false);
    this.talk.after = `${e.icon} ${e.name}: ${e.told}${cash ? ` +💵 ${cash}` : ''}`;
  }

  _key(e) {
    if (!this.talk || isShortcut(e) || document.querySelector('dialog[open]')) return;
    const k = rawKey(e);
    if (k === 'tab' || /^f\d+$/.test(k)) return; // F5 and F12 stay the browser's
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.repeat) return;
    const on = document.activeElement?.closest?.('#w3d-story button');
    if (k === 'escape') this.close();
    else if (/^[1-3]$/.test(k)) this._pick(Number(k));
    else if (k === 'arrowup' || k === 'arrowleft') this._move('up');
    else if (k === 'arrowdown' || k === 'arrowright') this._move('down');
    else if (k === 'enter' || k === ' ') { if (on) on.click(); else this._next(); } else if (this.w.binds.of(e) === 'f') this._next();
  }

  _move(dir) {
    const all = [...$('w3d-story-acts').querySelectorAll('button')];
    all[nextFocus(all.map((b) => b.getBoundingClientRect()), all.indexOf(document.activeElement), dir)]?.focus();
  }

  /** A controller button. True: the strip took it. */
  pad(b) {
    if (!this.talk) return false;
    if (b === 'up' || b === 'down') this._move(b);
    else if (b === 'b' || b === 'back') this.close();
    else if (b === 'a' || b === 'x') { const on = document.activeElement?.closest?.('#w3d-story-acts button'); if (on) on.click(); else this._next(); }
    return true;
  }

  // ---------- begin, put off, again (the phone uses these too) ----------

  start(id) {
    if (!begin(this.book, id)) return false;
    this._onward(`📖 ${activeStep(this.book).step.goal}`);
    return true;
  }

  pause() {
    if (!this.book.on) return;
    this._drop();
    this.book.on = null;
    this._onward('');
  }

  /** Whoever sits in the car or waits for you is free again. */
  _drop() {
    const a = activeStep(this.book);
    const npc = a?.step.do === 'ride' ? this._npc(a.step.who) : null;
    if (npc?.seatedCarId) this.w.neighbours.letOut(npc);
    this._release();
  }

  // ---------- every step ----------

  step(dt) {
    if (this.talk) this._stepTalk(dt);
    if (this.near.length) this._walls();
    if (this.song) this._stepSong();
    this.slowT -= dt;
    if (this.slowT > 0) return;
    this.slowT = SLOW_S;
    this._slow();
  }

  _stepTalk(dt) {
    const { w, talk: t } = this;
    const p = w.player;
    if (t.npc.dead || w._deadLock() || w.inCar || w.party.on || w.activeDoorBuilding || Math.hypot(p.x - t.x, p.z - t.z) > 4) { this.close(); return; }
    t.npc.waitT = 2;
    // You turn to each other, and the camera shows both, unless motion is turned down.
    const yaw = Math.atan2(t.npc.x - p.x, t.npc.z - p.z);
    p.yaw = lerpAngle(p.yaw, yaw, Math.min(1, dt * 8));
    if (!w._reducedMotion && w.cameraMode !== 'firstperson') w.cameraYaw = lerpAngle(w.cameraYaw, yaw + Math.PI - 0.6, Math.min(1, dt * 3));
  }

  _slow() {
    const { w } = this;
    const inside = Boolean(w.activeDoorBuilding);
    const here = w.inCar || w.player;
    this.near.length = 0;
    for (const p of this.props) this._show(p, here, inside);
    this._show(this.tree, here, inside);
    this._name(here);
    if (!inside && !w.party.on) {
      this._stepJob(here);
      if (!this.song) this._maybeSing(here);
    }
    if (this.book.on) this._aim();
    if (this.host && Math.hypot(this.host.x - here.x, this.host.z - here.z) > 120) this._release();
  }

  _name(here) {
    const { w } = this;
    let best = null;
    if (!this.talk && !w.photoMode) for (const p of this.near) if (p.e && Math.hypot(p.x - here.x, p.z - here.z) < STORY.nameM && (!best || p.r > best.r)) best = p;
    const text = best ? best.e.id : '';
    if (text === this.tagText) return;
    this.tagText = text;
    if (this.tag) this.root.remove(this.tag);
    this.tag = null;
    if (!best) return;
    this.tag = badgeSprite(best.e.name, { bg: '#fff0c2', size: 1.5, fontSize: 30, rows: wrapBubble(best.e.name) });
    this.tag.position.set(best.x, best.top + 0.9, best.z);
    this.root.add(this.tag);
  }

  _stepJob(here) {
    const { w } = this;
    const a = activeStep(this.book);
    const step = a?.step;
    // The cat sits where you have to look for it, and sleeps on until you leave.
    if (step?.cat && !this.cat.visible) { this.cat.position.set(step.at[0], 0, step.at[1]); this.cat.visible = true; }
    if (this.cat.visible && !step?.cat && Math.hypot(this.cat.position.x - here.x, this.cat.position.z - here.z) > 30) this.cat.visible = false;
    if (!step || w._deadLock()) return;
    const car = w.inCar;
    const stopped = !car || Math.abs(car.speed || 0) < 2.5;
    if (!stopped || (here.y || 0) > 3) return;
    if (step.do === 'dish' || step.do === 'find') {
      const at = this.ringAt;
      if (Math.hypot(at.x - here.x, at.z - here.z) < (car ? STORY.carM : STORY.goM)) {
        audio.play(step.cat ? 'petHappy' : 'pickup');
        this.tell(step.do);
      }
    } else if (step.do === 'ride') {
      const npc = this._npc(step.who);
      if (!npc.seatedCarId) {
        if (w.neighbours.board(npc)) { this._aim(); w._syncFareChip(); }
        return;
      }
      const stop = this._stopOf(step);
      if (Math.hypot(stop.x - here.x, stop.z - here.z) > STORY.rideM) return;
      w.neighbours.letOut(npc);
      npc.held = true;
      npc.waitT = 0;
      npc.errand = this._kerb(step, stop);
      this.host = npc;
      this.tell('ride');
    }
  }

  // ---------- the singer ----------

  /** The singer of this ending when they stand at their place at the hour of the song, else null. */
  _singer(e) {
    const npc = this._npc('diem-quynh');
    if (!npc || npc.dead || npc.seatedCarId || !npc.busy && !npc.standing) return null;
    const [x, z] = npc.resident.at[e.part];
    return Math.hypot(npc.x - x, npc.z - z) < 1.5 ? npc : null;
  }

  /** Once for each visit: come close at the right hour and the song starts. */
  _maybeSing(here) {
    const { w } = this;
    for (const p of this.near) {
      if (p.e?.act !== 'song') continue;
      const day = `${p.e.id}|${Math.floor(w.timePhase * 2)}`;
      if (this.sung === day || w.karaoke.open || w.inCar || this.talk || Math.hypot(p.x - here.x, p.z - here.z) > STORY.songM || !this._singer(p.e)) continue;
      this.sung = day;
      this._sing(p.e);
      return;
    }
    if (this.sung && !this.near.some((p) => p.e?.act === 'song')) this.sung = '';
  }

  _sing(e) {
    const song = SONGS.find((s) => s.id === e.song);
    audio.setBgmDucked(true);
    this.song = { e, song, npc: this._singer(e), sound: audio.startKaraoke(song.id, KARAOKE.passes, KARAOKE.lead), notes: startRun(song.id, 'easy').notes, i: 0, end: songLength(song.id), text: '' };
  }

  _stepSong() {
    const { w, song: s } = this;
    const p = w.inCar || w.player;
    const t = s.sound.now();
    if (t > s.end || w.karaoke.open || w.activeDoorBuilding || w.party.on || !this._singer(s.e) || Math.hypot(p.x - s.npc.x, p.z - s.npc.z) > STORY.songOffM) { this._hush(); return; }
    while (s.i < s.notes.length && s.notes[s.i].t <= t) { s.sound.sing(s.notes[s.i].note, true); s.i += 1; }
    if (this.talk) return;
    const { text } = wordsAt(s.song, t);
    if (text && t >= KARAOKE.lead && text !== s.text) {
      s.text = text;
      w._showNpcBubble(s.npc, `🎵 ${text}`);
      s.npc.waveT = 1.2;
    }
  }

  _hush() {
    if (!this.song) return;
    this.song.sound.stop();
    this.song = null;
    if (!this.w.karaoke.open) audio.setBgmDucked(false);
  }

  /** The city closes. */
  stop() { this.close(); this._hush(); }

  // ---------- the phone ----------

  phone() {
    const { book } = this;
    const a = activeStep(book);
    return {
      ready: this.w.neighbours.book.total > 0,
      stories: STORIES.map((s) => {
        const run = book.runs.get(s.id);
        const ends = book.ends.get(s.id) || [];
        return {
          id: s.id, icon: s.icon, name: s.name, who: neighbourById(s.resident).name, resident: s.resident,
          on: a?.story.id === s.id, step: run ? run.step : 0, steps: s.steps.length - 1, goal: run ? s.steps[run.step].goal : '',
          ends: ['a', 'b'].map((k) => { const e = endingById(`${s.id}-${k}`); return { id: e.id, got: ends.includes(k), icon: e.icon, name: e.name, told: e.told }; }),
          last: lastTalk(book, s.id),
        };
      }),
    };
  }

  /** Pin where the story goes on, or a finished place. */
  find(id) {
    const e = endingById(id);
    if (e) { this.w.setPin({ x: e.at[0], z: e.at[1] }); this.w.cb.onToast?.(`📍 ${e.icon} ${e.name} ở vòng tím đó!`); return; }
    const s = storyById(id);
    if (s) this.w.neighbours.find(s.resident);
  }
}
