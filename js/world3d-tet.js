// V_112: Tết in the world: the flower street, the lion one or two players dance, red envelopes, wishes for the
// neighbours, the customs, midnight over the water. Rules: world3d-tet-logic.js. How it looks: world3d-tet-build.js.
// The place itself (built when you come, gone when you leave): world3d-stage.js.
import * as THREE from '../vendor/three.module.min.js';
import * as audio from './audio.js?v=117';
import { loadJSON, saveJSON } from './storage.js?v=117';
import {
  CUSTOMS, CUSTOM_CASH, DANCES, ENVELOPE, ENVELOPES, HALF_OF, LEAVES, LION, LIXI, PEACH, PEACH_SOLIDS, SKY, SWEEP, TET, TET_CROWD, TET_DAYS, TET_SOLIDS, WORDS,
  cleanTet, countdown, customsDone, envelopeAt, firstDay, firstHost, hopAt, nextEnvelope, packTet, tetCount, tetFor, wishesFor, wordsFor,
} from './world3d-tet-logic.js?v=117';
import { TET_BOX, envelopePieces, leafPieces, lionCloth, lionHead, lionTail, peachPieces } from './world3d-tet-build.js?v=117';
import { FESTIVAL_BUILDERS } from './world3d-festival-build.js?v=117';
import { MIDNIGHT, festivalOn, strikesTwelve } from './world3d-festival-logic.js?v=117';
import { FEASTS } from './world3d-kitchen-logic.js?v=117';
import { NEIGHBOUR, NEIGHBOURS } from './world3d-neighbours-logic.js?v=117';
import { panelView } from './world3d-choir-logic.js?v=117';
import { PanelView, Stage, lightPool } from './world3d-stage.js?v=117';
import { Strollers } from './world3d-strollers.js?v=117';
import { getSignMat } from './world3d-art.js?v=117';
import { freezeStatic } from './world3d-batch.js?v=117';
import { mergePieces } from './world3d-kit.js?v=117';

const KEY = 'w3d-tet';
const M = new THREE.Matrix4();
const GONE = new THREE.Matrix4().makeScale(0, 0, 0);
const HEAD = {};
const TAIL = {};
const TELL_S = 14; // quiet seconds outdoors before the game says that Tết is here

/** The peach trees by the lake in Hà Nội. */
class Peach extends Stage {
  * _build() {
    const parts = yield* this._meshes(peachPieces());
    for (const p of parts) p.visible = false;
    this.root.add(...parts);
    freezeStatic(this.root);
    this.square = parts;
  }

  step(on, at) {
    if (Boolean(on) !== Boolean(this.on)) { this.on = on; if (!on) this._clear(); }
    if (on) this.root.visible = this._come(PEACH, Math.hypot(at.x - PEACH.x, at.z - PEACH.z));
  }
}

export class Tet extends Stage {
  constructor(world) {
    super(world, 'tet', TET_SOLIDS);
    this.peach = new Peach(world, 'tet-peach', PEACH_SOLIDS);
    this.people = new Strollers(world, 'tet', TET_CROWD, TET_SOLIDS);
    this.row = tetFor(new Date()) || TET_DAYS[0];
    this.save = cleanTet(loadJSON(KEY, null), this.row.year);
    this.checkIn = 0;
    this.slowT = 0;
    this.playS = 0;
    this.phase = null;
    this.show = null;     // the fireworks while they last
    this.left = 0;        // seconds to midnight, for the chip
    this.fresh = false;   // V_115: the first day of the year, someone waits for a first guest
    this.host = null;     // { npc, x, z }: the host and the pin this set on the map
    this.shown = '';
    this.dancing = false;
    this.half = [0, 1].map(() => ({ from: 1, to: 1, at: -Infinity, stray: false })); // the head, the tail
    this.mate = null;     // a friend at the same lion
    this.role = 'both';
    this.stars = { me: null, mate: null }; // of the dance that just ended
    this.panelView = new PanelView(world, { x: LION.x, z: LION.z, yaw: Math.PI, view: (s) => panelView(s, { wide: LION.apart + 1.9, tall: 3.8, least: 8.6, high: 4.6, middle: 2.75 }) });
  }

  // ---------- on and off ----------
  /** Asked once a second, and at once after a change in MeoOS. */
  refresh() {
    this.checkIn = 1;
    const today = new Date();
    const now = festivalOn(today, this.w.comfort.festival);
    const on = now?.id === 'tet' ? now : null;
    if (on === this.on) return;
    this.on = on;
    if (on) {
      this.row = tetFor(today);
      if (this.save.year !== this.row.year) this.save = cleanTet(packTet(this.save), this.row.year);
    } else {
      if (this.dancing) this.w.karaoke.close();
      this.show = null;
      this.left = 0;
      this.fresh = false;
      if (this.host) this._hostPin();
      this._chip();
      this._clear();
    }
    this.w._emitHud();
  }

  _keep() { saveJSON(KEY, packTet(this.save)); }

  _zero() {
    super._zero();
    this.people?.clear();
    this.leaves = this.cards = this.lion = null;
  }

  * _build() {
    const look = FESTIVAL_BUILDERS.get(this.on.props);
    const parts = yield* this._meshes(look.pieces(this.row));
    const sign = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.25, 0.16), getSignMat(`🌼 XUÂN ${this.row.can.toUpperCase()} ${this.row.year}`, '#b3121f', '#fff3c4'));
    sign.position.set(TET.gate.x, 7.5, TET.gate.z);
    this.pool = lightPool(TET_BOX, look.pools);
    yield;
    this.lion = [yield* this._mover(lionHead(), 'tet-lion'), yield* this._mover(lionTail(), 'tet-lion'), yield* this._mover(lionCloth(), 'tet-lion')];
    yield;
    this.leaves = new THREE.InstancedMesh(mergePieces(leafPieces(), { outlines: false }).geometry, new THREE.MeshBasicMaterial({ vertexColors: true }), LEAVES.length);
    this.leaves.name = 'tet-leaves';
    LEAVES.forEach((_, i) => this._putLeaf(i));
    this.leaves.computeBoundingSphere(); // the heaps lie all over the street
    parts.push(sign, ...this.lion, this.leaves, this.pool);
    for (const p of parts) p.visible = false;
    this.root.add(...parts);
    freezeStatic(this.root);
    for (const m of this.lion) m.matrixAutoUpdate = true;
    this.square = parts.slice(0, -1);
    this.root.add(...yield* this.people.build());
    yield;
  }

  _putLeaf(i) {
    const l = LEAVES[i];
    this.leaves.setMatrixAt(i, this.save.swept.has(i) ? GONE : M.makeRotationY(i * 1.7).setPosition(l.x, 0, l.z));
    this.leaves.instanceMatrix.needsUpdate = true;
  }

  // ---------- per frame ----------
  step(dt) {
    const w = this.w;
    this.checkIn -= dt;
    if (this.checkIn <= 0) this.refresh();
    const at = w.getWorldAnchorPos();
    this.peach.step(this.on, at);
    if (!this.on) return;
    const { area } = this.on;
    this.far = Math.hypot(at.x - area.x, at.z - area.z);
    const show = this._come(area, this.far);
    if (this.built) { this._shine(show); this._stepLion(show); this.people.step(dt, show ? this.far : Infinity); }
    this._envelopes();
    this.root.visible = show || Boolean(this.cards?.visible);
    this._midnight(dt, w);
    this.slowT -= dt;
    if (this.slowT > 0) return;
    this.slowT = 0.1;
    if (show) this._sweep();
    if (this.host) this._hostPin();
    this._customs();
    this._tell(w);
  }

  frame(cam, dt) { this.panelView.frame(cam, dt, this.dancing); }

  // ---------- F: the lion, the cake table, the word master ----------
  hud() { return this._at(LION.stand) ? 'lion' : this._at(TET.wrapStand) ? 'wrap' : this._at(TET.masterStand) ? 'word' : null; }

  act() {
    const who = this.hud();
    if (who === 'lion') this._dance();
    else if (who === 'wrap') this.w.kitchen.openAt(FEASTS[0], { get: () => this.save.cake, set: (n) => { this.save.cake = n; this._keep(); } });
    else if (who === 'word') this._word();
    return Boolean(who);
  }

  // ---------- the lion ----------
  _send(m) { this.w.mp?.sendTet?.(m); }

  _dance() {
    const { w } = this;
    if (!w.karaoke.show('lan', (what, x) => this._heard(what, x))) return;
    this.dancing = true;
    Object.assign(w.player, { x: LION.stand.x - (this.mate ? 0.9 : 0), z: LION.stand.z, vx: 0, vz: 0, yaw: Math.PI });
    w.cameraYaw = Math.PI;
    w._snapCamera();
    this._send({ k: 'in', on: 1 });
  }

  /** What the panel says while you dance (`onSing` of world3d-karaoke.js). */
  _heard(what, x) {
    if (what === 'start') {
      this.people.watch(LION);
      this.role = this.follow ? 'tail' : this.mate ? 'head' : 'both';
      this.stars = { me: null, mate: null };
      if (this.role === 'head') this._send({ k: 'go', s: x.id, v: x.level });
      if (this.role !== 'both') this.w.cb.onToast?.(this.role === 'head' ? '🦁 Bạn là đầu lân!' : '🦁 Bạn là đuôi lân!');
    } else if (what === 'end') {
      this.stars.me = x;
      this.people.watch(null, x > 0);
      if (this.role !== 'both') this._send({ k: 'end', r: x });
      this._duo();
    } else {
      this._hop(HALF_OF[this.role], what, x);
      this._send({ k: 'tap', l: what, g: x ? 1 : 0, h: HALF_OF[this.role] });
    }
  }

  /** `h`: 0 the head, 1 the tail, 2 both. A wrong beat only makes it wobble. */
  _hop(h, lane, good) {
    for (let i = 0; i < 2; i++) {
      if (h !== 2 && h !== i) continue;
      const s = this.half[i];
      s.from = s.to;
      if (good) s.to = lane;
      s.stray = !good;
      s.at = this.w.elapsed + (h === 2 && i ? LION.lagS : 0);
    }
  }

  /** Both finished, and both with a star. */
  _duo() {
    const { me, mate } = this.stars;
    if (this.role === 'both' || !me || !mate) return;
    this.stars = { me: null, mate: null };
    const { w } = this;
    this._pay(LION.duoCash);
    w.note('tetDuos');
    w.cb.onToast?.(`🦁 Hai người một con lân, ăn ý ghê! +💵 ${LION.duoCash}`);
    w._emitHud();
  }

  /** A checked message (cleanTetMsg) from a friend. */
  hear(id, m) {
    if (!this.on) return;
    const { w } = this;
    if (m.k === 'in') {
      if (!m.on) { this.gone(id); return; }
      if (this.mate && this.mate !== id) return; // a lion has two halves
      const fresh = this.mate !== id;
      this.mate = id;
      if (!this.dancing || !fresh) return;
      this._send({ k: 'in', on: 1 }); // so they know of us too
      w.cb.onToast?.(`🦁 ${w.remotePlayers.get(id)?.name || 'Bạn chơi'} vào chung con lân. Một người chọn bài là cả hai cùng múa!`);
    } else if (m.k === 'go') {
      const { karaoke } = w;
      if (id !== this.mate || !this.dancing) return;
      if (karaoke.run) { if (this.role === 'head' && id < w.mp.myId) this.role = 'tail'; return; } // both pressed at once: one gives way
      this.follow = true;
      karaoke.start(m.s, m.v);
      this.follow = false;
    } else if (m.k === 'end') {
      if (id !== this.mate) return;
      this.stars.mate = m.r;
      this._duo();
    } else if (!(this.dancing && w.karaoke.run && (id !== this.mate || HALF_OF[this.role] === m.h))) this._hop(m.h, m.l, m.g === 1); // whoever stands near sees it dance
  }

  gone(id) {
    if (this.mate !== id) return;
    this.mate = null;
    this.role = 'both';
  }

  _stepLion(show) {
    const { w } = this;
    if (this.dancing && (!w.karaoke.open || w.karaoke.set !== 'lan')) { this.dancing = false; this.people.watch(null); this._send({ k: 'in', on: 0 }); }
    if (this.dancing && (w._deadLock() || w.inCar || w.activeDoorBuilding || !this._near(LION.stand, LION.leaveM))) w.karaoke.close();
    if (!show) return;
    const [a, b] = this.half;
    const now = w.elapsed;
    const calm = { stray: false, calm: Boolean(w._reducedMotion) };
    calm.stray = a.stray;
    hopAt(a.from, a.to, 0, now - a.at, calm, HEAD);
    calm.stray = b.stray;
    hopAt(b.from, b.to, 1, now - b.at, calm, TAIL);
    const breath = w._reducedMotion ? 0 : Math.sin(now * 2.2) * 0.03;
    const [head, tail, cloth] = this.lion;
    head.position.set(HEAD.x, HEAD.y + breath, HEAD.z);
    head.rotation.y = (HEAD.x - LION.x) * -0.12 + (w._reducedMotion ? 0 : Math.sin(now * 1.3) * 0.06);
    tail.position.set(TAIL.x, TAIL.y, TAIL.z);
    tail.rotation.y = Math.atan2(HEAD.x - TAIL.x, HEAD.z - TAIL.z) + Math.PI;
    cloth.position.set((HEAD.x + TAIL.x) / 2, (HEAD.y + TAIL.y) / 2 + 1.42 + breath, (HEAD.z + TAIL.z) / 2);
    const [dx, dy, dz] = [HEAD.x - TAIL.x, HEAD.y + 0.3 - TAIL.y, HEAD.z - TAIL.z];
    cloth.rotation.set(0, 0, 0);
    cloth.rotation.order = 'YXZ';
    cloth.rotation.y = Math.atan2(-dx, -dz);
    cloth.rotation.x = Math.atan2(dy, Math.hypot(dx, dz));
    cloth.scale.z = Math.hypot(dx, dy, dz);
  }

  // ---------- red envelopes ----------
  _envelopes() {
    const { w, save } = this;
    const at = w.getWorldAnchorPos();
    let best = ENVELOPE.seeM;
    let close = -1;
    for (let i = 0; i < ENVELOPES.length; i++) {
      const e = ENVELOPES[i];
      if (save.found.has(e.id)) continue;
      const d = Math.hypot(e.x - at.x, e.z - at.z);
      if (d < best) { best = d; close = i; }
    }
    if (close >= 0 && !this.cards) this._buildCards();
    if (!this.cards) return;
    this.cards.visible = close >= 0 && !w.activeDoorBuilding;
    if (!this.cards.visible) return;
    const e = ENVELOPES[close];
    const t = w._reducedMotion ? 0 : w.elapsed;
    this.cards.setMatrixAt(close, M.makeRotationY(t * 1.6).setPosition(e.x, 1.05 + Math.sin(t * 2) * 0.12, e.z));
    this.cards.instanceMatrix.needsUpdate = true;
    if (best > 4 || w.inCar || w.ridingCar || w._deadLock()) return;
    const got = envelopeAt(save.found, w.player);
    if (got) this._take(got, close);
  }

  _buildCards() {
    this.cards = new THREE.InstancedMesh(mergePieces(envelopePieces(), { outlines: false }).geometry, new THREE.MeshBasicMaterial({ vertexColors: true }), ENVELOPES.length);
    this.cards.name = 'tet-envelopes';
    this.cards.frustumCulled = false;
    ENVELOPES.forEach((e, i) => this.cards.setMatrixAt(i, this.save.found.has(e.id) ? GONE : M.makeRotationY(i).setPosition(e.x, 1.05, e.z)));
    this.root.add(this.cards);
  }

  _take(e, i) {
    const { w, save } = this;
    save.found.add(e.id);
    this.cards.setMatrixAt(i, GONE);
    this.cards.instanceMatrix.needsUpdate = true;
    this._keep();
    const n = save.found.size;
    const all = n === ENVELOPES.length;
    const cash = ENVELOPE.cash + (all ? ENVELOPE.allCash : 0);
    this._pay(cash);
    w.note('tetEnvelopes', n);
    w.fireConfetti({ x: e.x, y: 1.6, z: e.z }, false);
    audio.play(all ? 'stunt' : 'taskDone');
    w.cb.onToast?.(all ? `🧧 Đủ ${n}/${n} bao lì xì! Lộc đầy nhà +💵 ${cash}` : `🧧 Lì xì ${n}/${ENVELOPES.length} +💵 ${cash}`);
    w._emitHud();
  }

  // ---------- wishes, words, leaves, a picture ----------
  canWish(npc) { return Boolean(this.on) && (this._opens(npc) || !this.save.wished.has(npc.resident.id)) && wishesFor(npc.resident.id).length > 0; }

  /** V_115: does this neighbour wait for you as the first guest of the year? */
  _opens(npc) { return this.fresh && !this.save.first && npc.resident.id === firstHost(this.row.year); }

  wish(npc) {
    const { w } = this;
    const { id } = npc.resident;
    const list = wishesFor(id);
    const first = this._opens(npc);
    return w.stories.ask({
      npc, icon: '🧧', name: 'Chúc Tết', lines: [first ? `Cửa mở sẵn đợi bạn xông đất đây! Bạn chúc nhà ${npc.name} câu gì đầu năm? (${npc.resident.hobby})` : `Năm mới rồi! Bạn chúc ${npc.name} câu nào? (${npc.resident.hobby})`], choice: list,
      answer: (i) => {
        const { fit } = list[i];
        this.save.wished.add(id);
        if (first) { this.save.first = true; w.fireConfetti({ x: npc.x, y: 2, z: npc.z }, false); }
        this._keep();
        const cash = first ? LIXI.firstCash : fit ? LIXI.fitCash : LIXI.cash;
        this._pay(cash);
        w.neighbours.closer(npc, fit ? LIXI.fitPoints : LIXI.points);
        w.note('tetWishes', this.save.wished.size);
        audio.play('taskDone');
        if (first) return `Bạn là người đầu tiên bước vô nhà năm nay, hên cả năm rồi! Lì xì lớn nè. +💵 ${cash}`;
        return fit ? `Trời, trúng ý tui luôn! Lì xì cho bạn nè. +💵 ${cash}` : `Cảm ơn bạn nha! Lì xì lấy hên nè. +💵 ${cash}`;
      },
    });
  }

  _word() {
    const { w, save } = this;
    const list = wordsFor(save.words);
    const { x, z } = TET.master;
    w.stories.ask({
      npc: { x, z }, who: '🖌️ Ông đồ', icon: '🧧', name: 'Xin chữ đầu năm',
      lines: ['Mài mực xong rồi. Đầu năm con muốn xin chữ gì?'], choice: list.map((o) => ({ text: `${o.word}: ${o.says}` })),
      answer: (i) => {
        const o = list[i];
        save.words.add(o.id);
        save.asked = true;
        this._keep();
        w.note('tetWords', save.words.size);
        audio.play('pickup');
        return `Chữ ${o.word} của con đây: ${o.says}. Treo chỗ nào ngày nào cũng thấy nha!`;
      },
    });
  }

  _sweep() {
    const { w, save } = this;
    if (w.inCar || save.swept.size >= LEAVES.length || w.activeDoorBuilding || (w.player.y || 0) > 1.2) return;
    const l = LEAVES.find((q) => !save.swept.has(q.id) && Math.hypot(q.x - w.player.x, q.z - w.player.z) < SWEEP.nearM);
    if (!l) return;
    save.swept.add(l.id);
    this._putLeaf(l.id);
    this._keep();
    for (let i = 0; i < 4; i++) w._spawnPuff(l.x + (i - 1.5) * 0.4, 0.5, l.z, { color: i % 2 ? '#d98a3a' : '#e8b84a', vy: 1.8, vx: (i - 1.5) * 0.9, scale: 0.6, life: 0.6 });
    audio.play('poof');
    if (save.swept.size < LEAVES.length) w.cb.onToast?.(`🧹 Quét lá ${save.swept.size}/${LEAVES.length}`);
    else this._pay(SWEEP.cash);
  }

  /** From the kitchen: a cake is tied. */
  wrapped() {
    this.w.note('tetCakes');
    if (this.save.wrapped) return;
    this.save.wrapped = true;
    this._keep();
  }

  /** From the camera: friends or neighbours are in the picture. */
  photo() {
    if (!this.on || this.save.photo) return;
    this.save.photo = true;
    this._keep();
  }

  /** A custom done pays once, and says what it is for. */
  _customs() {
    const { w, save } = this;
    if (w.stories.open || w.kitchen.open || w.photoMode) return; // the words would lie on the panel
    const id = customsDone(save).find((c) => !save.paid.has(c));
    if (!id) return;
    save.paid.add(id);
    this._keep();
    this._pay(CUSTOM_CASH);
    const c = CUSTOMS.find((q) => q.id === id);
    w.note('tetCustoms', save.paid.size);
    audio.play('taskDone');
    w.cb.onToast?.(`${c.icon} ${c.name} +💵 ${CUSTOM_CASH}. ${c.why}`);
    w._emitHud();
  }

  // ---------- midnight ----------
  get chip() { return this.left ? `🎆 Giao thừa: ${this.left}` : ''; }

  _chip() {
    const { chip } = this;
    if (chip === this.shown) return;
    this.shown = chip;
    this.w._syncFareChip();
  }

  /** The host's clock is everyone's, so all count down together and see the same sky. */
  _midnight(dt, w) {
    const here = this.near && !w.activeDoorBuilding;
    const struck = strikesTwelve(this.phase, w.timePhase);
    this.fresh = firstDay(this.fresh, struck && here, w.timePhase, MIDNIGHT.at, NEIGHBOUR.parts[2]);
    this.phase = w.timePhase;
    this.left = here && w.timeMode === 'auto' ? countdown(w.timePhase, MIDNIGHT.at, NEIGHBOUR.dayS) : 0;
    this._chip();
    if (struck && here) {
      this.show = { n: 0, wait: 0, boom: null };
      w.note('tetNights');
      w.cb.onToast?.(`🎆 Chúc mừng năm mới ${this.row.can}! Pháo hoa ngoài mặt nước kìa!`);
      audio.play('wishChime');
      for (let i = 0; i < 2; i++) this._hop(2, i * 2, true); // the lion wakes up too
    }
    const s = this.show;
    if (!s) return;
    s.wait -= dt;
    if (s.boom != null && (s.boom -= dt) <= 0) { s.boom = null; audio.play('fireworkBoom'); }
    if (s.wait > 0) return;
    if (s.n >= SKY.salvos) { this.show = null; this._invite(); return; }
    w._fireworkOrigin = { x: SKY.x, y: SKY.y, z: SKY.z + ((s.n % 5) - 2) * SKY.apart };
    w._fireworkSalvoSeq += 1;
    audio.play('fireworkLaunch');
    s.boom = 0.7;
    s.wait = SKY.everyS;
    s.n += 1;
  }

  /** V_115: after the last rocket a neighbour asks for you. The pin goes where they go, unless you set your own. */
  _invite() {
    const { w } = this;
    if (this.save.first || !this.fresh) return;
    const r = NEIGHBOURS.find((q) => q.id === firstHost(this.row.year));
    const npc = w.npcs.find((n) => n.resident?.id === r.id);
    if (!w.pin && npc) { this.host = { npc, x: npc.x, z: npc.z }; w.setPin({ x: npc.x, z: npc.z }); }
    w.cb.onToast?.(`🚪 ${r.name} nhờ bạn xông đất! Tới ${r.spots[0]} chúc nhà ${r.name} trước khi trời tối nha.`);
  }

  /** They walk to work in the morning. A pin of your own, the visit or the evening ends it. */
  _hostPin() {
    const { w, host } = this;
    const mine = w.pin && w.pin.x === host.x && w.pin.z === host.z;
    if (mine && this.fresh && !this.save.first) {
      if (Math.hypot(host.npc.x - host.x, host.npc.z - host.z) < 4) return;
      host.x = host.npc.x;
      host.z = host.npc.z;
      w.setPin({ x: host.x, z: host.z });
      return;
    }
    if (mine) w.setPin(null);
    this.host = null;
  }

  /** Once a season, after the first quiet seconds outdoors. */
  _tell(w) {
    if (this.save.told || w.guide.on || w.menuOpen || w.activeDoorBuilding) return;
    this.playS += 0.1;
    if (this.playS < TELL_S) return;
    this.save.told = true;
    this._keep();
    w.cb.onToast?.(`🧧 ${tetCount(new Date())}! Đường hoa mở ở ${this.on.area.place}, Sài Gòn.`);
  }

  // ---------- for the page ----------
  /** What the phone shows, or null when it is not Tết. */
  phone() {
    if (!this.on) return null;
    const { save } = this;
    const done = customsDone(save);
    return {
      title: tetCount(new Date()), pet: this.row.pet, found: save.found.size, total: ENVELOPES.length, hint: nextEnvelope(save.found, this.w.getWorldAnchorPos())?.hint || '',
      customs: CUSTOMS.map((c) => ({ ...c, how: c.id === 'xong' ? `Coi giao thừa ở phố hoa, rồi tới chúc nhà ${NEIGHBOURS.find((r) => r.id === firstHost(this.row.year)).name} trước khi trời tối` : c.how, done: done.includes(c.id), n: c.id === 'quet' ? `${save.swept.size}/${LEAVES.length}` : c.id === 'chuc' ? `${Math.min(LIXI.need, save.wished.size)}/${LIXI.need}` : '' })),
      dances: DANCES.length,
    };
  }

  /** For the full map: the street. The envelopes stay hidden. */
  marks() { return this.on ? { area: this.on.area, icon: '🌼', gifts: [] } : null; }

  goThere() { this.w.pinPlace({ x: TET.gate.x, z: TET.gate.z - 3 }); }
}
