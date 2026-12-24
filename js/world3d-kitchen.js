// V_91: the kitchen in the world: the panel of a shift, the bowls to deliver, and a friend as second cook.
// Rules: world3d-kitchen-logic.js. The panel is plain page elements over the 3D room, so it draws nothing in the scene.
import * as audio from './audio.js?v=114';
import { loadJSON, saveJSON } from './storage.js?v=114';
import { BUILDINGS, earnCash, spendCash } from './world3d-logic.js?v=114';
import { BOWL_MOOD, TIP_BY_STARS, createFare, fareChipText, fareStars, stepFare } from './world3d-ride-logic.js?v=114';
import { nextFocus } from './gamepad-logic.js?v=114';
import { partPicture } from './kitchen-icons.js?v=114';
import {
  DROP, KITCHEN_STARS, PARTS, PLACES, POUR, SHIFT, TOOLS, cleanKitchen, kitchenStars, menuOf, orderFor, packKitchen, packShift,
  placeById, placeOf, planDrops, pourMark, pourZone, settleDrop, settleShift, shiftStars, starsAt, startShift, stepOrder, stepShift, wishText,
} from './world3d-kitchen-logic.js?v=114';

const KEY = 'w3d-kitchen';
// Real seconds, not the game's: on a slow machine the game's clock runs late, and a friend would think the kitchen is shut.
const SEND_S = 0.5;      // the cook who owns the shift repeats it this often
const ECHO_S = 0.35;     // a helper trusts their own tap this long, then the owner's word
const FRIEND_S = 3;      // no word for this long: that kitchen is closed
const POUR_GUARD_S = 0.15; // a quick finger still on the last part does not pour
const CLICK_MS = 700;    // the click that follows a press, and a last tap that lands on the menu after the bell
const now = () => performance.now() / 1000;
const $ = (id) => document.getElementById(id);
const starText = (n) => '⭐'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
const el = (tag, cls = '', text = null) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const picture = (id) => { const p = PARTS.get(id); const s = el('span', 'kit-pic'); s.setAttribute('aria-hidden', 'true'); if (p.svg) s.innerHTML = partPicture(p.svg); else s.textContent = p.emoji; return s; };

export class Kitchen {
  constructor(world, signal) {
    this.w = world;
    this.save = cleanKitchen(loadJSON(KEY, null));
    this.open = false;
    this.run = null;      // the shift on screen
    this.chef = null;     // whose shift it is when we help: their id
    this.mates = new Set(); // who helps in ours
    this.friend = null;   // the last kitchen a friend told us about: { id, run, at }
    this.sel = null;
    this.pourT = 0;
    this.pourId = null;
    this.pressAt = -1e9;
    this.drops = null;
    this.box = $('w3d-kitchen');
    if (!this.box) return;
    const on = (n, type, fn, opt = {}) => n.addEventListener(type, fn, { ...opt, signal });
    on($('w3d-kit-close'), 'click', () => (this.run ? this._finish() : this.close()));
    // A finger or a mouse counts when it goes down. The click after it is dropped by time: its `detail` differs between browsers.
    on(this.box, 'pointerdown', (e) => {
      const b = e.target.closest('[data-tap]');
      if (!b || !this.run) return;
      e.preventDefault();
      this.pressAt = performance.now();
      this._do(b.dataset.tap);
    });
    on(this.box, 'click', (e) => {
      const b = e.target.closest('button');
      if (!b || performance.now() - this.pressAt < CLICK_MS) return;
      if (b.dataset.tap) this._do(b.dataset.tap);
      else if (b.dataset.menu) this._menuDo(b.dataset.menu);
    });
    // The panel hears the keys first, or the city would walk or open the phone under it.
    on(window, 'keydown', (e) => this._key(e), { capture: true });
  }

  get me() { return this.w.mp?.myId || 'me'; }
  get stars() { return kitchenStars(this.save); }
  _hasFish() { return Object.keys(this.w.collection?.fish || {}).length > 0; }
  _save() { saveJSON(KEY, packKitchen(this.save)); }
  _pay(cash) { this.w.cash = earnCash(this.w.cash, cash); saveJSON('w3d-cash', this.w.cash); }

  // ---------- open, close, menu ----------
  /** Is there a kitchen in this building? */
  at(buildingId) { return Boolean(placeOf(buildingId)); }

  show(buildingId) { return this.openAt(placeOf(buildingId)); }

  /** V_112: also a festival's kitchen, which stands in the street. `best`: { get, set } its stars. */
  openAt(place, best = null) {
    if (!place || this.open || !this.box || this.w._deadLock()) return false;
    if ((this.w.wanted?.stars || 0) > 0) { this.w.cb.onToast?.('🚨 Cảnh sát đang tìm bạn, chủ quán không dám cho vào bếp!'); audio.play('bonk'); return false; }
    this.place = place;
    this.best = best || { get: () => this.save.stars.get(place.id), set: (n) => { this.save.stars.set(place.id, n); this._save(); this.w.note('cookStars', this.stars); } };
    this.stood = { x: this.w.player.x, z: this.w.player.z };
    this.open = true;
    this.w.keys?.clear?.();
    this.box.hidden = false;
    $('screen-3d')?.classList.add('kitchen-on');
    this._menu('');
    return true;
  }

  close() {
    if (!this.open) return;
    this._leave();
    this.open = false;
    this.box.hidden = true;
    $('screen-3d')?.classList.remove('kitchen-on');
  }

  /** The shift ends without a result (closed, or knocked out). */
  _leave() {
    if (this.chef) this._send({ k: 'q', to: this.chef });
    else if (this.run) this._send({ k: 'e', p: this.run.place, pt: 0 });
    this.run = null;
    this.chef = null;
    this.mates.clear();
  }

  _menu(result) {
    const { place, save } = this;
    const own = save.tools.get(place.id) || [];
    this.box.dataset.view = 'menu';
    $('w3d-kit-title').textContent = `${place.icon} ${place.name} ${starText(this.best.get())}`;
    $('w3d-kit-score').textContent = `💵 ${this.w.cash}`;
    const list = el('ul', 'kit-dishes');
    list.append(...menuOf(place.id, this._hasFish()).map((d) => {
      const li = el('li');
      const steps = el('span', 'kit-steps');
      steps.append(...d.steps.map(picture), el('span', 'kit-pic', place.pour.icon));
      li.append(el('strong', '', `${d.emoji} ${d.name}`), steps);
      li.setAttribute('aria-label', `${d.name}: ${d.steps.map((s) => PARTS.get(s).name).join(', ')}, ${place.pour.name}`);
      return li;
    }));
    const btn = (key, cls, text) => { const b = el('button', cls, text); b.type = 'button'; b.dataset.menu = key; return b; };
    const go = el('div', 'kit-go');
    go.append(btn('shift', 'btn primary-btn', place.go || '🍳 Vào ca 3 phút'));
    if (!place.feast) go.append(btn('drops', 'btn', this.drops ? '🛵 Bỏ chuyến giao' : '🛵 Giao 3 món'));
    if (this._friendHere()) go.prepend(btn('help', 'btn primary-btn', `🤝 Phụ bếp cho ${this.w.remotePlayers.get(this.friend.id)?.name || 'bạn chơi'}`));
    const tools = el('div', 'kit-tools');
    if (!place.feast) tools.append(...TOOLS.map((t) => {
      const b = btn(`tool-${t.id}`, 'btn kit-tool', '');
      const has = own.includes(t.id);
      b.append(el('strong', '', `${t.icon} ${t.name}`), el('span', '', t.text), el('em', '', has ? '✅ Đã có' : `💵 ${t.price}`));
      b.disabled = has;
      return b;
    }));
    $('w3d-kit-menu').replaceChildren(
      Object.assign(el('p', 'kit-result', result || place.help || 'Khách gọi món gì thì bấm đúng thứ tự trong hình. Bước cuối: bấm khi vạch vào vùng xanh.'), { id: 'w3d-kit-result' }),
      go, list, tools,
    );
    $('w3d-kit-menu').querySelector('button')?.focus({ preventScroll: true });
  }

  /** The menu once more, for a friend's kitchen that opened or closed. */
  _again() { if (this.open && !this.run) this._menu($('w3d-kit-result').textContent); }

  _menuDo(key) {
    if (key === 'shift') this.start();
    else if (key === 'help') this.help();
    else if (key === 'drops') { if (this.drops) { this.stopDrops(); this._menu('Đã bỏ chuyến giao.'); } else this.startDrops(); }
    else if (key.startsWith('tool-')) this._buy(key.slice(5));
  }

  _buy(id) {
    const w = this.w;
    const t = TOOLS.find((x) => x.id === id);
    const own = this.save.tools.get(this.place.id);
    if (!t || own.includes(id)) return false;
    const res = spendCash(w.cash, t.price);
    if (!res.ok) { audio.play('bonk'); this._menu(`💸 Còn thiếu 💵 ${t.price - w.cash} để mua ${t.name}.`); return false; }
    w.cash = res.balance;
    saveJSON('w3d-cash', w.cash);
    own.push(id);
    this._save();
    w.note('kitchenTools', [...this.save.tools.values()].reduce((n, l) => n + l.length, 0));
    audio.play('pickup');
    this._menu(`${t.icon} ${t.name} là của bạn rồi. ${t.text}.`);
    w._emitHud();
    return true;
  }

  // ---------- a shift ----------
  start() {
    if (!this.open || this.run) return false;
    this._begin(startShift(this.place.id, { tools: this.save.tools.get(this.place.id) || [], fish: this._hasFish() }), null);
    this._sync();
    return true;
  }

  _friendHere() { return Boolean(this.friend && now() - this.friend.at < FRIEND_S && this.friend.run.place === this.place?.id); }

  /** Join a friend's shift as second cook. */
  help() {
    if (!this.open || this.run || !this._friendHere()) return false;
    this._begin(this.friend.run, this.friend.id);
    this._send({ k: 'j', to: this.chef });
    return true;
  }

  _begin(run, chef) {
    this.run = run;
    this.chef = chef;
    this.mates.clear();
    this.sel = null;
    this.pourId = null;
    this.heard = now();
    this.tapAt = -1;
    this.sentAt = 0;
    this.ringT = 0;
    this.flash = null;
    this.box.dataset.view = 'play';
    const tray = this.place.tray.filter((p) => p !== 'fish' || run.fish);
    $('w3d-kit-tray').replaceChildren(...tray.map((p, i) => {
      const b = el('button', 'kit-part');
      b.type = 'button';
      b.dataset.tap = p;
      b.append(picture(p), el('span', '', PARTS.get(p).name), el('kbd', '', String(i + 1)));
      b.lastChild.setAttribute('aria-hidden', 'true');
      return b;
    }));
    $('w3d-kit-pour').querySelector('strong').textContent = `${this.place.pour.icon} ${this.place.pour.name}`;
    const zone = pourZone(run.tools);
    const green = $('w3d-kit-zone');
    green.style.left = `${(SHIFT.middle - zone / 2) * 100}%`;
    green.style.width = `${zone * 100}%`;
    document.activeElement?.blur?.();
    this._draw();
  }

  /** The order this cook has in hand. */
  _active() {
    const { run } = this;
    if (!run) return null;
    const chosen = run.orders.find((o) => o.id === this.sel && (!o.by || o.by === this.me));
    return chosen || orderFor(run, this.me);
  }

  _do(key) {
    if (!this.run) return;
    if (key.startsWith('order-')) {
      const o = this.run.orders.find((x) => x.id === Number(key.slice(6)));
      if (o && (!o.by || o.by === this.me)) { this.sel = o.id; audio.play('pop'); this._draw(); }
      return;
    }
    this.tap(key);
  }

  tap(part) {
    const { run, w } = this;
    const o = this._active();
    if (!run || !o) return null;
    if (part === POUR && this.pourT < POUR_GUARD_S) return null;
    const mark = part === POUR ? pourMark(this.pourT) : 0;
    const out = stepOrder(run, o.id, part, this.me, mark);
    if (!out.ok && !out.wrong) return out;
    this.sel = out.done ? null : o.id;
    this.tapAt = now();
    if (this.chef) this._send({ k: 't', to: this.chef, o: o.id, p: part, m: Math.round(mark * 1000) / 1000 });
    if (out.wrong) { audio.play('bonk'); w.buzz('drift'); this._say(`Nhầm rồi! Cần ${o.steps[o.at] === POUR ? this.place.pour.name.toLowerCase() : PARTS.get(o.steps[o.at]).name.toLowerCase()}`, 'bad'); } else if (out.done) this._served(out);
    else audio.play('pop');
    this._draw();
    if (!this.chef) this._sync();
    return out;
  }

  _served(out) {
    const { w } = this;
    audio.play(out.perfect ? 'ding' : 'pickup');
    w.buzz('step');
    w.note('cooked');
    w.stories.tell('cook', this.place.id); // V_104
    if (this.place.feast) w.tet.wrapped(); // V_112
    if (out.perfect) w.note('pours');
    this._say(`${out.order.guest} ${out.perfect ? 'Chuẩn vị!' : out.order.wrong ? 'Cũng được nha!' : 'Ngon!'} +${out.points}`, out.perfect ? 'good' : '');
  }

  _say(text, tone = '') {
    const line = $('w3d-kit-say');
    line.textContent = text;
    line.dataset.tone = tone;
    this.sayT = 1.6;
  }

  /** Everything that only changes with a tap or a new guest. The clocks are in step(). */
  _draw() {
    const { run } = this;
    if (!run) return;
    const active = this._active();
    $('w3d-kit-title').textContent = this.place.icon;
    const stars = shiftStars(run.points, run.place);
    const goal = starsAt(run.place)[stars];
    $('w3d-kit-score').textContent = `${starText(stars)} ${run.points}${goal ? `/${goal}` : ''}`;
    $('w3d-kit-rail').replaceChildren(...run.orders.map((o) => {
      const d = menuOf(run.place, true).find((x) => x.id === o.dish);
      const b = el('button', 'kit-order');
      b.type = 'button';
      b.dataset.tap = `order-${o.id}`;
      const taken = Boolean(o.by && o.by !== this.me);
      b.setAttribute('aria-pressed', String(o === active));
      b.disabled = taken;
      const ring = el('span', 'kit-ring', d.emoji);
      ring.style.setProperty('--left', (o.left / o.patience).toFixed(2));
      const text = el('span', 'kit-order-text');
      text.append(el('strong', '', d.name));
      const wish = wishText(o.wish);
      if (wish || taken) text.append(el('em', '', taken ? '🤝 Bạn đang nấu' : wish));
      b.append(ring, el('span', 'kit-guest', o.guest), text);
      return b;
    }));
    const steps = $('w3d-kit-steps');
    steps.replaceChildren(...(active ? active.steps.map((s, i) => {
      const n = s === POUR ? el('span', 'kit-pic', this.place.pour.icon) : picture(s);
      n.dataset.state = i < active.at ? 'done' : i === active.at ? 'now' : 'next';
      return n;
    }) : [el('span', 'kit-wait', 'Khách tới liền...')]));
    const want = active?.steps[active.at];
    const pour = want === POUR;
    if (pour && this.pourId !== active.id) this.pourT = 0;
    this.pourId = pour ? active.id : null;
    $('w3d-kit-pour').hidden = !pour;
    $('w3d-kit-tray').classList.toggle('waiting', pour || !active);
  }

  // ---------- keys and controller ----------
  _key(e) {
    if (!this.open || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k === 'tab') return;
    const onButton = Boolean(e.target.closest?.('#w3d-kitchen button'));
    if (onButton && !this.run && (k === 'enter' || k === ' ')) { e.stopImmediatePropagation(); return; }
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.repeat) return;
    if (k === 'escape') { if (this.run) this._finish(); else this.close(); return; }
    const arrow = { arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down' }[k];
    if (!this.run) { if (arrow) this._move(arrow); return; }
    if (arrow === 'left' || arrow === 'right') this._turn(arrow === 'right' ? 1 : -1);
    else if (k === ' ' || k === 'enter') this.tap(POUR);
    else if (/^[1-8]$/.test(k)) { const b = $('w3d-kit-tray').children[Number(k) - 1]; if (b) this.tap(b.dataset.tap); }
  }

  /** The next order on the rail. */
  _turn(by) {
    const mine = this.run.orders.filter((o) => !o.by || o.by === this.me);
    const i = mine.indexOf(this._active());
    if (mine.length) { this.sel = mine[(i + by + mine.length) % mine.length].id; this._draw(); }
  }

  _move(dir) {
    const all = [...this.box.querySelectorAll('button')].filter((b) => !b.disabled && b.getClientRects().length);
    all[nextFocus(all.map((b) => b.getBoundingClientRect()), all.indexOf(document.activeElement), dir)]?.focus();
  }

  /** A controller button. True: the panel took it. */
  pad(b) {
    if (!this.open) return false;
    if (b === 'back' || b === 'start') { if (this.run) this._finish(); else this.close(); } else if (['left', 'right', 'up', 'down'].includes(b)) this._move(b);
    else if (b === 'lb' || b === 'rb') { if (this.run) this._turn(b === 'rb' ? 1 : -1); } else if (b === 'a') {
      if (this.pourId != null) this.tap(POUR); else { const n = document.activeElement?.closest?.('#w3d-kitchen button'); if (n?.dataset.tap) this._do(n.dataset.tap); else n?.click(); }
    } else if (b === 'b' && !this.run) this.close();
    return true;
  }

  // ---------- every step ----------
  step(dt) {
    if (this.drops) this._stepDrops(dt);
    if (!this.open) return;
    const { x, z } = this.w.player;
    if (this.w._deadLock() || Math.hypot(x - this.stood.x, z - this.stood.z) > 6) { this.close(); return; } // knocked out or carried away
    const { run } = this;
    if (!run) return;
    if (this.chef) {
      run.t = Math.max(0, run.t - dt);
      for (const o of run.orders) o.left = Math.max(0, o.left - dt);
      if (now() - this.heard > FRIEND_S) { this.chef = null; this._finish(); return; }
    } else {
      const event = stepShift(run, dt);
      if (event === 'end') { this._finish(); return; }
      if (event === 'guest') { audio.play('door'); this._draw(); }
      if (event || now() - this.sentAt >= SEND_S) this._sync();
    }
    if (this.pourId != null) {
      this.pourT += dt;
      $('w3d-kit-mark').style.left = `${(pourMark(this.pourT) * 100).toFixed(1)}%`;
    }
    if (this.sayT > 0) { this.sayT -= dt; if (this.sayT <= 0) $('w3d-kit-say').textContent = ''; }
    this.ringT -= dt;
    if (this.ringT > 0) return;
    this.ringT = 0.2;
    $('w3d-kit-time').style.width = `${(run.t / SHIFT.lengthS) * 100}%`;
    [...$('w3d-kit-rail').children].forEach((b, i) => {
      const o = run.orders[i];
      if (o) b.firstChild.style.setProperty('--left', (o.left / o.patience).toFixed(2));
    });
  }

  _finish() {
    const { run, w, place } = this;
    if (!run) return;
    if (this.chef) this._send({ k: 'q', to: this.chef }); else this._send({ k: 'e', p: run.place, pt: run.points });
    this.run = null;
    this.chef = null;
    this.mates.clear();
    const res = settleShift(run.points, this.best.get(), place.id);
    this.pressAt = performance.now(); // a hand still cooking buys nothing
    if (res.cash) this._pay(res.cash);
    if (res.gained) {
      this.best.set(res.stars);
      w.fireConfetti({ x: w.player.x, y: (w.player.y || 0) + 2, z: w.player.z }, false, w.activeDoorBuilding ? w.interiorGroup : null);
    }
    if (run.served) w.note('work');
    audio.play(res.stars ? 'taskDone' : 'pickup');
    const goal = starsAt(place.id)[res.stars];
    this._menu(run.served
      ? `${starText(res.stars)} ${run.served} món, ${run.points} điểm. +💵 ${res.cash}${goal ? ` • ${goal} điểm là thêm một sao` : place.feast ? ' • Khéo hết sức!' : ' • Bếp trưởng!'}`
      : place.feast ? 'Chưa xong cái nào. Gói lại nha!' : 'Chưa ra món nào. Vào ca lại nha!');
    w._emitHud();
  }

  // ---------- two cooks ----------
  _send(m) { if (this.w.mp?.connected) this.w.mp.sendKitchen(m); }
  _sync() { this.sentAt = now(); if (this.run && !this.chef) this._send(packShift(this.run)); }

  /** A checked message (cleanKitchenMsg) from a friend. */
  hear(id, m) {
    const { w } = this;
    if (m.k === 's') {
      if (this.friend?.id !== id) w.cb.onToast?.(`🍳 ${w.remotePlayers.get(id)?.name || 'Bạn chơi'} đang đứng bếp ở ${placeById(m.run.place).name}. Ghé phụ một tay nhé!`);
      this.friend = { id, run: m.run, at: now() };
      if (this.chef === id) {
        this.heard = now();
        if (now() - this.tapAt > ECHO_S) { this.run = m.run; this._draw(); }
      } else if (!this.box?.querySelector('[data-menu=help]')) this._again();
      return;
    }
    if (m.k === 'e') {
      if (this.friend?.id === id) { this.friend = null; if (!this.chef) this._again(); }
      if (this.chef === id) { this.run.points = Math.max(this.run.points, m.pt); this.chef = null; this._finish(); }
      return;
    }
    if (!this.run || this.chef || m.to !== this.me) return;
    if (m.k === 'j') {
      this.mates.add(id);
      this.run.cooks = 1 + this.mates.size;
      w.cb.onToast?.(`🤝 ${w.remotePlayers.get(id)?.name || 'Bạn chơi'} vào phụ bếp!`);
      this._sync();
    } else if (m.k === 'q') this.gone(id);
    else if (m.k === 't' && this.mates.has(id)) {
      const out = stepOrder(this.run, m.o, m.p, id, m.m);
      if (out.done) audio.play('pickup');
      this._draw();
      this._sync();
    }
  }

  /** A friend left the kitchen or the room. */
  gone(id) {
    if (this.friend?.id === id) this.friend = null;
    if (this.chef === id) { this.chef = null; this._finish(); }
    if (!this.mates.delete(id) || !this.run) return;
    this.run.cooks = 1 + this.mates.size;
    for (const o of this.run.orders) if (o.by === id) o.by = null;
    this._draw();
  }

  // ---------- delivery ----------
  /** Where the ring stands while bowls are on the way. */
  get ring() { return this.drops ? this.drops.route[this.drops.i] : null; }

  get chip() {
    const d = this.drops;
    return d ? `${fareChipText(d.fare)} ${d.i + 1}/${d.route.length}` : '';
  }

  startDrops() {
    const { w } = this;
    const no = (msg) => { audio.play('bonk'); if (this.open) this._menu(msg); return false; };
    if (w.fare || w.taxiShift || w.bus.shift || w.festival.run || w.rescue.shift || w.party.on) return no('🚕 Xong khách trên xe đã rồi hẵng giao đồ ăn!');
    const b = BUILDINGS.find((x) => x.id === this.place.building);
    const route = planDrops(b, BUILDINGS, (t) => w.curbSpot(t.x, t.z));
    if (route.length < DROP.stops) return no('🛵 Giờ này chưa có ai đặt món.');
    this.drops = { place: this.place, from: b, route, i: 0, t: 0, going: false, fare: createFare(BOWL_MOOD), stars: [], cash: 0 };
    this.close();
    if (!w.inCar && !w.activeDoorBuilding) w.callMyCar(null, { quiet: true });
    w.pin = null; // an old pin would hide the way to the first door
    this._marker();
    w.cb.onToast?.(`🛵 3 món trên xe! Chạy êm kẻo đổ, tới ${route[0].who} trước.`);
    audio.play('pickup');
    return true;
  }

  stopDrops() {
    if (!this.drops) return;
    this.drops = null;
    this._marker();
    this.w.cb.onToast?.('🛵 Đã bỏ chuyến giao.');
  }

  _marker() { this.w.setPin(this.w.pin); }

  /** The car lost speed in a hit. */
  bump() { if (this.drops) this.drops.crashed = true; }

  _stepDrops(dt) {
    const { drops: d, w } = this;
    if (w.activeDoorBuilding || w.photoMode || w.activeRide) return;
    const car = w.inCar;
    const at = car || w.player;
    if (!d.going) d.going = Boolean(car) || Math.hypot(at.x - d.from.x, at.z - d.from.z) > 24;
    if (!d.going) return;
    d.t += dt;
    d.fare = stepFare(d.fare, {
      speed: car ? car.speed : 0, crashed: d.crashed, drifting: car?.drifting, steer: w._steer, nitro: car?.boosting,
      air: car?.grounded === false && (car.kind === 'car' || car.kind === 'bike'),
    }, dt);
    d.crashed = false;
    const stop = d.route[d.i];
    if (Math.hypot(at.x - stop.x, at.z - stop.z) > DROP.nearM || Math.abs(car?.speed || 0) > DROP.slowMps || w._deadLock()) return;
    const res = settleDrop(stop, fareStars(d.fare.score), d.t, TIP_BY_STARS);
    d.stars.push(res.stars);
    d.cash += res.cash;
    this._pay(res.cash);
    if (res.stars === 5) w.note('bowls');
    audio.play('pickup');
    w._spawnPuff(stop.x, 1.4, stop.z, { color: '#fff7e8', vy: 1.6, scale: 1.2, life: 0.7 });
    const word = res.cold ? 'Hơi nguội rồi nha!' : res.stars >= 5 ? 'Còn nóng hổi, không đổ giọt nào!' : res.stars >= 3 ? 'Ngon, cảm ơn nha!' : 'Trời, đổ hết trơn...';
    w.cb.onToast?.(`${d.place.icon} ${stop.who}: "${word}" ${'★'.repeat(res.stars)}${'☆'.repeat(5 - res.stars)} +💵 ${res.cash}`);
    d.i += 1;
    d.t = 0;
    d.fare = createFare(BOWL_MOOD); // the next bowl is full again
    if (d.i < d.route.length) { this._marker(); w._emitHud(); return; }
    this.drops = null;
    if (d.stars.every((s) => s >= 4)) {
      this._pay(DROP.allCash);
      audio.play('taskDone');
      w.cb.onToast?.(`🛵 Cả ba nhà đều khen! Thưởng thêm 💵 ${DROP.allCash}`);
    }
    w.note('work');
    this._marker();
    w._emitHud();
  }

  /** The phone's button: the way to the nearest kitchen, or give up the round of bowls. */
  phone() {
    if (this.drops) { this.stopDrops(); return; }
    const b = this._nearest();
    this.w.pinPlace({ x: b.x, z: b.z + b.d / 2 + 3 });
  }

  get phoneLabel() { return this.drops ? `🛵 Bỏ giao ${this.drops.i}/${this.drops.route.length}` : `🍳 Nấu ăn ${this.stars}/${KITCHEN_STARS}⭐`; }

  _nearest() {
    const { x, z } = this.w.player;
    return PLACES.map((p) => BUILDINGS.find((b) => b.id === p.building)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  }
}
