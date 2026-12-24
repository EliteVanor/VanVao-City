// V_98: party games in the world: the call, the start spots, the borrowed race cars, the props and the podium.
// Rules: world3d-party-logic.js. The host steps the game and sends it; every screen (the host's too) reads `st` and
// does its own part: moves its own player, plays the sounds, pays itself. Nothing is built before the first game.
import * as THREE from '../vendor/three.module.min.js';
import * as audio from './audio.js?v=107';
import { saveJSON } from './storage.js?v=107';
import { earnCash, isPointInsideBuilding, resolvePropCollisions } from './world3d-logic.js?v=107';
import { SOCCER_PITCH } from './world3d-events.js?v=107';
import { buildNpc3D } from './world3d-art.js?v=107';
import { mergePieces } from './world3d-kit.js?v=107';
import { mergeParts } from './world3d-challenges.js?v=107';
import {
  ARENAS, GAMES, PARTY, RACES, RACE_CARS, active, answer, cashFor, cleanParty, clock, decoys, goalFor, leftS, makesRoom, nearLine, newDriver, newKicker,
  onLine, openParty, packParty, partyAllow, placesOf, playerOf, quit, raceLine, standing, startSpot, stepDriver, stepKicker, stepParty, strayed,
} from './world3d-party-logic.js?v=107';

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const AT = new THREE.Vector3();
const SIZE = new THREE.Vector3();
const COLOR = new THREE.Color();
const TEAM = ['#4d9bff', '#ff944d'];
const FIRE = '#ff5a1f';
const POSTS = 36;
const FAR = { x: 0, z: 0, y: 0, car: false, down: false };

/** Eight things from a Saigon sidewalk: pieces as in world3d-kit.js, about a metre high. */
const PROPS = [
  [['k', 0, 0.55, 0, 0.8, 1.1, 0.8, '#ff7a2a'], ['c', 0, 0.5, 0, 0.56, 0.16, 0.56, '#fffdf4'], ['b', 0, 0.05, 0, 0.95, 0.1, 0.95, '#d85f18']], // cone
  [['b', 0, 0.62, 0, 0.62, 0.1, 0.62, '#e8404f'], ['b', -0.22, 0.3, 0, 0.12, 0.6, 0.5, '#c22c3c'], ['b', 0.22, 0.3, 0, 0.12, 0.6, 0.5, '#c22c3c'], ['b', 0, 0.3, 0.2, 0.4, 0.5, 0.08, '#d13646']], // plastic stool
  [['c', 0, 0.3, 0, 0.8, 0.6, 0.8, '#c4703a'], ['c', 0, 0.58, 0, 0.92, 0.12, 0.92, '#a85a2a'], ['k', 0, 1.1, 0, 1.1, 1.1, 1.1, '#4fae4a'], ['k', 0.2, 1.3, 0.1, 0.6, 0.8, 0.6, '#6cc85f']], // flowerpot
  [['b', 0, 0.45, 0, 0.95, 0.9, 0.95, '#c99658'], ['b', 0, 0.2, 0, 1, 0.1, 1, '#a3743d'], ['b', 0, 0.72, 0, 1, 0.1, 1, '#a3743d']], // crate
  [['c', 0, 0.5, 0, 0.72, 1, 0.72, '#3f9e6a'], ['c', 0, 1.05, 0, 0.82, 0.14, 0.82, '#2f7d5b'], ['b', 0, 0.62, 0.36, 0.34, 0.26, 0.06, '#fffdf4']], // bin
  [['c', 0, 0.38, 0, 0.5, 0.76, 0.5, '#e8404f'], ['k', 0, 0.9, 0, 0.52, 0.32, 0.52, '#c22c3c'], ['cx', 0, 0.52, 0, 0.86, 0.22, 0.22, '#ffd23f']], // hydrant
  [['c', 0, 0.48, 0, 0.66, 0.8, 0.66, '#6ec6ff'], ['c', 0, 0.98, 0, 0.26, 0.24, 0.26, '#3f8fd0'], ['c', 0, 0.06, 0, 0.7, 0.12, 0.7, '#3f8fd0']], // water jug
  [['c', 0, 0.62, 0, 0.6, 0.84, 0.6, '#ff5d73'], ['c', 0, 0.14, 0, 0.3, 0.14, 0.3, '#ffd23f'], ['c', 0, 1.08, 0, 0.3, 0.12, 0.3, '#ffd23f'], ['b', 0, 0.03, 0, 0.7, 0.06, 0.7, '#a85a2a']], // lantern
];

const BASE = [
  { name: 'cones', n: POSTS + 8, paint: {}, geo: () => new THREE.ConeGeometry(0.5, 1, 8) },
  { name: 'gate', n: 2, paint: {}, geo: () => mergeParts([...[-8.7, 8.7].map((x) => new THREE.CylinderGeometry(0.3, 0.4, 6, 8).translate(x, 3, 0)), new THREE.BoxGeometry(17.4, 1.1, 0.4).translate(0, 6.2, 0)]) },
  { name: 'beam', n: 1, paint: { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, opacity: 0.28 }, geo: () => new THREE.CylinderGeometry(0.6, 1.4, 40, 10, 1, true).translate(0, 20, 0) },
];
const THINGS = PROPS.map((pieces, i) => ({ name: `thing${i}`, n: 16, paint: { vertexColors: true }, plain: true, geo: () => mergePieces(pieces, { outlines: false }).geometry }));

export class Party {
  constructor(world) {
    this.w = world;
    this.st = null;
    this.host = false; // this screen runs the rules
    this.bots = []; // drivers or footballers, in the order of the computer players
    this.spots = new Map(); // id -> { x, z, y, car, down }: reused, so a frame makes no objects
    this.kick = [];
    this.lent = new Set();
    this.rates = new Map();
    this.sendT = 0;
    this.heardS = 0;
    this.seenAs = null; // what this screen has already reacted to
    this.told = '';
    this.root = null;
    this.see = (id) => this._see(id);
  }

  // ---------- what the world asks ----------
  get myId() { return this.w.mp?.connected ? this.w.mp.myId : 'local'; }
  get me() { const p = playerOf(this.st, this.id); return p && active(p) ? p : null; }
  /** I am in a game that has started. */
  get on() { return Boolean(this.st && this.st.phase !== 'call' && this.st.phase !== 'podium' && this.me); }
  game(name) { return this.on && this.st.game === name; }
  /** No walking and no driving now: the countdown, and the seeker who counts. */
  get holds() { const s = this.st; return this.on && (s.phase === 'ready' || (s.game === 'hide' && this.me.it && s.t < PARTY.hideS)); }
  /** Walking speed during a game on foot, or 0 for the usual one (snacks and skates do not count in a game). */
  get pace() {
    if (!this.on || !GAMES.get(this.st.game).foot) return 0;
    const p = this.me;
    return this.st.game === 'tag' && p.it ? PARTY.itPace : p.hid ? PARTY.hidePace : 1;
  }
  /** Is this player hidden as a thing? Their body is not drawn. */
  hides(id) { return this.st?.game === 'hide' && this.st.phase !== 'call' && Boolean(this.st.players.length && playerOf(this.st, id)?.hid); }
  get hidesMe() { return Boolean(this.st) && this.hides(this.id); }
  /** Race cars take no damage, and nobody gives them a driver. */
  lends(car) { return this.lent.has(car.id); }
  drives(car) { return Boolean(car.partyBot); }
  clears(car) {
    if (this.st?.game !== 'race' || this.st.phase === 'podium') return false;
    for (const p of this.st.players) { const c = p.car && this._car(p.car); if (c && c !== car && makesRoom(c, car)) return true; }
    return false;
  }
  nextGate() { if (!this.game('race') || this.me.done) return null; const g = RACES[this.st.place].gates; return g[this.me.next % g.length]; }

  get chip() {
    const s = this.st;
    if (!this.on || s.phase !== 'play') return '';
    const p = this.me;
    const left = `⏱ ${Math.ceil(leftS(s))}s`;
    if (s.game === 'race') { const r = standing(s); return `🏁 ${r.find((q) => q.p === p).rank}/${r.length} · cổng ${Math.min(p.next + 1, this._gates())}/${this._gates()} · ${clock(s.t).slice(0, -2)}`; }
    if (s.game === 'ball') return `${p.team ? '🟠' : '🔵'} ${s.goals[p.team]} : ${s.goals[1 - p.team]} · ${left}`;
    if (s.game === 'tag') { const it = s.players.find((q) => q.it); return `${p.it ? '🔥 Bạn dính lửa!' : `🏃 Né ${it?.name || ''}`} · ${left}`; }
    if (s.t < PARTY.hideS) return p.it ? '' : `🪴 Trốn đi! · ${left}`;
    return `${p.it ? '🔎 Tìm' : '🪴 Im lặng'} · còn ${s.players.filter((q) => q.hid && active(q)).length} · ${left}`;
  }
  _gates() { return RACES[this.st.place].gates.length * PARTY.laps; }

  // ---------- the player's words ----------
  /** The host (or someone alone) picks a game. */
  open(game) {
    const { w } = this;
    const no = (msg) => { w.cb.onToast?.(msg); audio.play('bonk'); return false; };
    const g = GAMES.get(game);
    if (!g) return false;
    if (w._isGuest()) return no('👑 Chủ phòng chọn trò nha!');
    if (this.st && this.st.phase !== 'podium') return no('🎮 Đang chơi dở, xong rồi hẵng mở trò mới!');
    if (w._deadLock()) return no('💤 Đang bất tỉnh, đợi chút nha!');
    const friends = [...w.remotePlayers.values()].map((r) => ({ id: r.id, name: r.name }));
    if (1 + friends.length < g.min) return no(`${g.icon} ${g.name} cần ${g.min} người. Mời bạn vào phòng trước nha!`);
    if (this.st) this._close();
    this.round = (this.round ?? Math.floor(Math.random() * 7)) + 1;
    this.id = this.myId;
    this.host = true;
    this.st = openParty(game, [{ id: this.id, name: w.mp?.myName || 'Bạn' }, ...friends], Math.floor(Math.random() * 4294967296), this.round);
    if (friends.length) { audio.play('ding'); this._send(true); }
    return true;
  }

  answer(yes) {
    const s = this.st;
    if (s?.phase !== 'call' || this.host || playerOf(s, this.id)?.yes !== null) return false;
    playerOf(s, this.id).yes = yes; // shown at once; the host has the last word
    this.w.mp?.sendParty({ k: 'a', i: s.id, y: yes ? 1 : 0 });
    audio.play(yes ? 'ding' : 'pop');
    return true;
  }

  /** Leave the game, stay in the room. The host leaving mid-game takes themselves out, the rules run on. */
  leave() {
    const s = this.st;
    if (!s) return false;
    if (this.host && s.phase === 'call') { this._over('🎮 Đã hủy lời mời.'); return true; }
    if (this.host) quit(s, this.id); else { this.w.mp?.sendParty({ k: 'q', i: s.id }); const p = playerOf(s, this.id); if (p) p.gone = true; }
    this.w.cb.onToast?.('🏳️ Bạn đã nghỉ trò này.');
    this._free();
    return true;
  }

  /** The action key. True when the game used it, so no door, shop or car opens in the middle of one. */
  act() {
    if (!this.on) return false;
    const s = this.st;
    if (s.game === 'hide' && this.me.hid) {
      if (this.host) this._change(this.id); else this.w.mp?.sendParty({ k: 'c', i: s.id });
      audio.play('pop');
    } else if (s.game === 'race') this.w.cb.onToast?.('🏁 Đang đua mà! Muốn nghỉ: 📱 > Co-Op > Nghỉ trò này');
    return true;
  }
  /** Y and N (the pad: A and B): answer the call, or play again. */
  key(k) {
    if (k !== 'y' && k !== 'n') return false;
    if (this.answer(k === 'y')) return true;
    if (this.st?.phase !== 'podium') return false;
    if (k === 'y' && this.host) this.open(this.st.game); else this.shut = true;
    return true;
  }
  /** A is also the jump: a card that just came up does not take it for a yes. */
  pad(b) { return (b === 'a' || b === 'b') && (this.st?.phase === 'call' || this.st?.phase === 'podium') && this.st.t > 1 && this.key(b === 'a' ? 'y' : 'n'); }

  /** Become the thing next to you. */
  _change(id) {
    const p = playerOf(this.st, id);
    const at = this._see(id);
    if (!p?.hid || !at) return;
    let best = null; let d = Infinity;
    for (const q of this._decoys()) { const m = Math.hypot(q.x - at.x, q.z - at.z); if (q.kind !== p.kind && m < d) { d = m; best = q; } }
    if (best) p.kind = best.kind;
  }

  // ---------- the network ----------
  hear(from, raw) {
    const { mp } = this.w;
    const r = partyAllow(this.rates.get(from), mp.now());
    if (mp.isHost) { this.rates.set(from, r.bucket); if (!r.ok) return; }
    const m = cleanParty(raw);
    if (!m) return;
    if (mp.isHost) {
      if (!this.host || m.i !== this.st?.id) return;
      if (m.k === 'a') answer(this.st, from, m.y);
      else if (m.k === 'q') quit(this.st, from);
      else if (m.k === 'c') this._change(from);
      else return;
      this._send(true);
      return;
    }
    if (m.k === 'x') { if (this.st?.id === m.i && !this.host) this._close(); return; }
    if (m.k !== 's') return;
    if (this.host) this._close(); // a game I had alone, before I joined this room
    if (this.st && this.st.id !== m.st.id) this._close();
    if (!this.st) { this.id = this.myId; if (!playerOf(m.st, this.id)) return; } // not asked: I came later
    const mine = playerOf(this.st, this.id);
    const next = playerOf(m.st, this.id);
    if (!next && this.on) { this._close(); return; }
    if (next && mine) { if (mine.yes !== null && next.yes === null) next.yes = mine.yes; if (mine.gone) next.gone = true; } // my last word may still travel
    this.st = m.st;
    this.heardS = 0;
    this._botsFromHost(m.st.bots);
  }

  /** A friend left the room. */
  gone(id) {
    if (!this.st) return;
    this.rates.delete(id);
    if (this.host) { quit(this.st, id); this._send(true); } else if (!this.w.mp?.connected || id === this.w.mp.hostId) this._close();
  }

  _send(now = false) {
    if (!this.host || !this.w.mp?.connected || this.st.players.length < 2) return;
    if (!now && this.sendT < (this.st.game === 'ball' && this.st.phase === 'play' ? PARTY.sendS : PARTY.slowSendS)) return;
    this.sendT = 0;
    this.w.mp.sendParty(packParty(this.st, this.st.game === 'ball' ? this.bots : null));
  }

  // ---------- where everyone is ----------
  _spot(id) { let s = this.spots.get(id); if (!s) { s = { ...FAR }; this.spots.set(id, s); } return s; }
  _see(id) {
    const { w } = this;
    const s = this._spot(id);
    if (id === this.id) {
      if (w.activeDoorBuilding) return null;
      const at = w.inCar || w.player;
      s.x = at.x; s.z = at.z; s.y = at.y || 0; s.car = Boolean(w.inCar); s.down = w._deadLock();
      return s;
    }
    const bot = this._bot(id);
    if (bot) { s.x = bot.x; s.z = bot.z; s.y = 0; s.car = this.st.game === 'race'; return s; }
    const rp = w.remotePlayers.get(id);
    if (!rp || rp.interiorId) return null;
    s.x = rp.tx; s.z = rp.tz; s.y = rp.ty || 0; s.car = Boolean(rp.inCarId); s.down = Boolean(rp.dead);
    return s;
  }
  _bot(id) {
    let n = 0;
    for (const p of this.st.players) { if (p.human) continue; if (p.id === id) return this.bots[n] || null; n += 1; }
    return null;
  }
  _car(id) { const { w } = this; this.byId ||= new Map(w.cars.map((c) => [c.id, c])); return this.byId.get(id); }
  _decoys() {
    const s = this.st;
    if (this.decoyKey !== s.id) {
      this.decoyKey = s.id;
      this.decoyList = decoys(s.seed, ARENAS[s.place], (x, z) => !isPointInsideBuilding(x, 1, z) && !resolvePropCollisions(x, z, 1, this.w.propGrid, 0).hit);
    }
    return this.decoyList;
  }

  // ---------- one frame ----------
  step(dt) {
    if (!this.st) return;
    this.sendT += dt;
    if (this.host) {
      this._stepBots(dt);
      const events = stepParty(this.st, dt, this.see);
      for (const e of events) {
        if (e.k === 'off') { this._over('🎮 Chưa đủ người, để lúc khác nha!'); return; }
        if (e.k === 'over') { this._over(''); return; }
        if (e.k === 'ready') this._lend();
      }
      this._send(events.length > 0);
    } else {
      this.st.t += dt;
      this.heardS += dt;
      if (this.heardS > PARTY.lostS || !this.w.mp?.connected) { this._close(); return; }
    }
    this._react();
    if (!this.st) return;
    this._keepIn(dt);
    this._build();
    this._draw(dt);
    this._tell();
  }

  _over(msg) {
    if (this.w.mp?.connected) this.w.mp.sendParty({ k: 'x', i: this.st.id });
    if (msg) this.w.cb.onToast?.(msg);
    this._close();
  }

  /** The host lends one car to each racer and puts it on the grid. A computer player gets a driver in it. */
  _lend() {
    const { w, st: s } = this;
    this.bots = [];
    s.players.forEach((p, i) => { if (!p.human) this.bots.push(s.game === 'race' ? newDriver(i, s.seed) : Object.assign(newKicker(i, s.seed), startSpot(s.game, s.place, i, s.players.length, p.team))); });
    if (s.game !== 'race') return;
    const free = RACE_CARS.map((id) => this._car(id)).filter((c) => c && (!c.wk || c.wk.state === 'ok') && c.seatsState.every((q) => q == null) && w._ownsCar(c));
    s.players.forEach((p, i) => {
      const car = free[i];
      if (!car) { p.gone = true; return; }
      p.car = car.id;
      this._grid(car, i, !p.human);
      this.lent.add(car.id);
      if (!p.human) {
        const d = this._bot(p.id);
        const at = nearLine(raceLine(s.place), car.x, car.z);
        d.s = at.s; d.side = d.lane = i % 2 ? 2.6 : -2.6;
        car.partyBot = true;
        w._seatNpcDriver(car);
      }
    });
  }
  _grid(car, i, keepDriver = false) {
    const s = this.st;
    if (!keepDriver) this._bare(car);
    Object.assign(car, startSpot('race', s.place, i, s.players.length), { y: 0, vy: 0, speed: 0, ai: false, grounded: true, drifting: false, boosting: false, braking: false, idleS: 0, nitro: 100, net: null, chaseId: null, homeRoute: null, entryPt: null, wayM: 0 });
  }
  /** Take the driver out without the tumble on the road. */
  _bare(car) {
    if (!car.npcDriver) return;
    this.w.ejectedDrivers.push({ mesh: car.npcDriver.mesh, state: { done: true, x: car.x, y: -60, z: car.z } }); // cleaned up in the next frame
    car.npcDriver = null;
  }

  _stepBots(dt) {
    const { st: s, w } = this;
    if (s.phase !== 'play' && !(s.phase === 'podium' && s.game === 'race')) return;
    let n = 0;
    if (s.game === 'race') {
      const line = raceLine(s.place);
      let best = 0;
      for (const p of s.players) if (p.human && active(p)) best = Math.max(best, this._metres(p, line));
      for (const p of s.players) {
        if (p.human) continue;
        const d = this.bots[n++];
        const car = this._car(p.car);
        if (!d || !car) continue;
        if (s.phase === 'podium') { car.speed *= Math.max(0, 1 - dt * 2); d.v = car.speed; if (d.v < 0.5) { car.speed = 0; continue; } }
        const ahead = this._ahead(car);
        stepDriver(d, line, dt, { lead: p.done ? 60 : this._metres(p, line) - best, blockM: ahead.m, blockV: ahead.v });
        car.x = d.x; car.z = d.z; car.yaw = d.yaw; car.speed = d.v; car.y = 0; car.idleS = 0;
        car.braking = d.oops > 0;
      }
      return;
    }
    if (s.game !== 'ball') return;
    const ball = w.soccerState;
    for (const p of s.players) {
      if (p.human) continue;
      const k = this.bots[n++];
      if (k) { const x = k.x; const z = k.z; stepKicker(k, ball, p.team, this._nearestOfTeam(p, ball), dt); k.vx = (k.x - x) / (dt || 1); k.vz = (k.z - z) / (dt || 1); }
    }
  }
  _metres(p, line) { return (p.next / RACES[this.st.place].gates.length) * line.len - Math.min(line.len / 2, p.lineM); }
  _ahead(car) {
    const out = (this._block ||= { m: Infinity, v: 0 });
    out.m = Infinity;
    const fx = Math.sin(car.yaw); const fz = Math.cos(car.yaw);
    for (const o of this.w.cars) {
      if (o === car || o.kind === 'boat' || o.kind === 'heli' || o.kind === 'plane') continue;
      const dx = o.x - car.x; const dz = o.z - car.z;
      const m = dx * fx + dz * fz;
      if (m > 1 && m < out.m && m < 16 && Math.abs(dx * fz - dz * fx) < 2.2) { out.m = m; out.v = Math.abs(o.speed || 0); }
    }
    return out;
  }
  _nearestOfTeam(p, ball) {
    let best = null; let d = Infinity;
    for (const q of this.st.players) {
      if (q.team !== p.team || !active(q)) continue;
      const at = this._see(q.id);
      const m = at ? Math.hypot(at.x - ball.x, at.z - ball.z) : Infinity;
      if (m < d) { d = m; best = q; }
    }
    // A person who chases the ball gets a helper in goal; one who stands still does not leave the ball lying there.
    return best === p || (best?.human && d > 4);
  }
  _botsFromHost(list) {
    list.forEach((b, i) => { const k = this.bots[i] || (this.bots[i] = { ...b, tx: b.x, tz: b.z }); k.tx = b.x; k.tz = b.z; k.yaw = b.yaw; });
  }

  /** V_58's ball asks: who else kicks it? */
  kickers() {
    this.kick.length = 0;
    if (this.st?.game === 'ball' && this.st.phase === 'play' && this.host) for (const b of this.bots) this.kick.push({ x: b.x, z: b.z, vx: b.vx || 0, vz: b.vz || 0, radius: 0.75 });
    return this.kick;
  }
  /** The ball went in. True when it counts for the game and not for the usual prize. */
  goal(side) { if (!this.host || goalFor(this.st, side) < 0) return false; this._send(true); return true; }

  // ---------- what this screen does when something changed ----------
  _react() {
    const { w, st: s } = this;
    const p = playerOf(s, this.id);
    const was = this.seenAs || (this.seenAs = { phase: 'call', it: false, next: 0, done: 0, goals: 0, hid: 0, n: 0 });
    const hidden = s.players.reduce((n, q) => n + (q.hid && active(q) ? 1 : 0), 0);
    if (s.phase !== was.phase) {
      const from = was.phase;
      was.phase = s.phase;
      if (p && active(p)) {
        if (s.phase === 'ready' || (from === 'call' && s.phase === 'play')) this._start(p);
        if (s.phase === 'play') { audio.play('honk'); w.cb.onToast?.(`${GAMES.get(s.game).icon} ${GAMES.get(s.game).how}`); }
        if (s.phase === 'podium') this._finish(p);
      } else if (!this.host) { this._close(); return; }
      was.it = Boolean(p?.it); was.hid = hidden;
    }
    if (!p || s.phase !== 'play') return;
    if (p.next !== was.next) { was.next = p.next; if (!p.done) audio.play('ding'); }
    if (p.done && !was.done && s.game === 'race') { was.done = p.done; audio.play('stunt'); w.fireConfetti(); w.cb.onToast?.(`🏁 Về đích ${clock(p.done)}! Đợi mọi người chút nha.`); }
    const it = Boolean(p.it);
    if (it !== was.it) {
      was.it = it;
      if (s.game === 'tag') { audio.play(it ? 'bonk' : 'ding'); w.buzz(it ? 'crash' : 'step'); if (it) w.shake(0.2); w.cb.onToast?.(it ? '🔥 Bạn dính lửa rồi! Chạm ai đó để truyền!' : '😮‍💨 Thoát! Chạy đi!'); } else { audio.play('bonk'); w.buzz('crash'); w._syncLocalPlayerVisibility(); w.cb.onToast?.('👀 Bị tìm ra rồi! Giờ đi tìm giúp nha.'); }
    } else if (hidden < was.hid) { audio.play('ding'); w.cb.onToast?.(`👀 Tìm được thêm một người! Còn ${hidden}.`); }
    was.hid = hidden;
    const goals = s.goals[0] + s.goals[1];
    if (goals > was.goals) {
      was.goals = goals;
      const mine = s.goals[p.team] > (was.mine || 0);
      was.mine = s.goals[p.team];
      audio.play(mine ? 'goal' : 'bonk');
      w.fireConfetti({ x: SOCCER_PITCH.cx, y: 1.8, z: SOCCER_PITCH.cz }, false);
      w.cb.onToast?.(`⚽ ${mine ? 'VÀO! Đội bạn ghi bàn' : 'Đội kia ghi bàn'}: ${s.goals[p.team]} : ${s.goals[1 - p.team]}`);
    }
  }

  /** My own start: jobs end, the stars go, and I stand at my spot (a racer sits in the lent car). */
  _start(p) {
    const { w, st: s } = this;
    if (w._deadLock()) { this.leave(); return; }
    w.setTaxiShift(false);
    w.kitchen.close();
    w.kitchen.stopDrops();
    if (w.festival.run) w.festival.stopRun();
    w.rescue.stop();
    if (w.karaoke.open) w.karaoke.close();
    if (w.animals.mounted) w.animals.act();
    w.wanted = { stars: 0, timer: 0 };
    w.setTrigger(false);
    if (w.activeRide) w.exitScenicRide();
    if (w.inCar || w.ridingCar || w.ridingPeerId) w.toggleVehicle();
    this.lastCar = w.lastDrivenCar;
    const i = s.players.indexOf(p);
    const at = startSpot(s.game, s.place, i, s.players.length, p.team);
    w._teleportTo({ x: at.x, z: at.z, y: 0 });
    w.player.yaw = at.yaw;
    w.cameraYaw = at.yaw + Math.PI;
    if (s.game === 'race') this._sit(p, i);
    if (s.game === 'ball') Object.assign(w.soccerState, { x: SOCCER_PITCH.cx, z: SOCCER_PITCH.cz, vx: 0, vz: 0 });
    w._syncLocalPlayerVisibility();
    w._snapCamera();
    w._emitHud();
  }
  _sit(p, i) {
    const { w } = this;
    const car = this._car(p.car);
    if (!car) { this.leave(); return; }
    this._grid(car, i);
    this.lent.add(car.id);
    w.toggleVehicle(car);
    if (w.inCar !== car) this.leave();
  }

  _finish(p) {
    const { w } = this;
    const rows = standing(this.st);
    const mine = rows.find((r) => r.p.id === p.id);
    this.shut = false;
    this.rows = rows.map((r) => ({ rank: r.rank, name: r.p.name, text: r.text, me: r.p.id === p.id, bot: !r.p.human }));
    this.paid = rows.length < 2 || (this.st.game === 'race' && !p.next) ? 0 : cashFor(mine.rank); // a car that never left the grid earns nothing
    w.cash = earnCash(w.cash, this.paid);
    saveJSON('w3d-cash', w.cash);
    w.note('parties');
    w.note('partyKinds', this.st.game);
    if (mine.rank === 1) w.note('partyWins');
    audio.play(mine.rank === 1 ? 'stunt' : 'taskDone');
    w.fireConfetti();
    this._free();
    w._emitHud();
  }

  /** My body is mine again: seen, at its own speed, and the lent car no longer counts as my last one. */
  _free() {
    const { w } = this;
    if (this.lastCar !== undefined) { w.lastDrivenCar = this.lastCar; this.lastCar = undefined; }
    this.lent.clear();
    w._syncLocalPlayerVisibility();
  }

  _close() {
    const { w, st: s } = this;
    if (!s) return;
    this.st = null;
    this.host = false;
    this.seenAs = null;
    this.rows = null;
    if (s.game === 'race') for (const p of s.players) { const c = p.car && this._car(p.car); if (c?.partyBot) { c.partyBot = false; c.speed = 0; } }
    this.bots = [];
    this._free();
    if (this.root) this.root.visible = false;
    this._tell();
    w._emitHud();
  }

  /** Someone who left the ground of the game comes back to it. Looked at twice a second. */
  _keepIn(dt) {
    this.strayT = (this.strayT || 0) + dt;
    if (this.strayT < 0.5 || !this.on || this.st.phase !== 'play') return;
    this.strayT = 0;
    const { w, st: s } = this;
    if (s.game === 'race') {
      const car = w.inCar;
      if (this.me.done) return;
      if (!car) { this.leave(); return; }
      const line = raceLine(s.place);
      const here = nearLine(line, car.x, car.z);
      // Pedal down and going nowhere for three seconds: wedged against a car or a wall. Put back on the road, no further on.
      this.jamT = w.pedal > 0.5 && Math.abs(car.speed) < 1 && s.t > 4 ? (this.jamT || 0) + 0.5 : 0;
      const jam = this.jamT >= 3;
      if (here.off < 40 && !jam) return;
      this.jamT = 0;
      const gates = RACES[s.place].gates;
      const last = this.me.next ? gates[(this.me.next - 1) % gates.length] : { x: line.x[0], z: line.z[0] };
      const at = onLine(line, jam ? here.s : nearLine(line, last.x, last.z).s + 4);
      Object.assign(car, { x: at.x, z: at.z, yaw: at.yaw, speed: 0, y: 0 });
      w.cameraYaw = at.yaw + Math.PI;
      w._snapCamera();
      w.cb.onToast?.(jam ? '🏁 Kẹt rồi, về giữa đường nha!' : '🏁 Lạc đường rồi, về lại cổng trước nha!');
      return;
    }
    const back = strayed(placesOf(s.game)[s.place], w.player.x, w.player.z);
    if (!back && !w.activeDoorBuilding && !w.inCar) return;
    w._teleportTo(back || placesOf(s.game)[s.place]);
    w.cb.onToast?.('🎮 Ở lại trong sân nha!');
  }

  // ---------- what you see ----------
  /** One thing a frame, from the call or the countdown on: all at once was a frame of 15 ms. */
  _build() {
    if (!this.root) {
      this.root = new THREE.Group();
      this.root.name = 'party';
      this.w.exteriorGroup.add(this.root);
    }
    const next = (this.st.game === 'hide' ? [...BASE, ...THINGS] : BASE).find((m) => !this[m.name]);
    if (!next) return;
    const { name, geo, n, paint, plain } = next;
    const m = new THREE.InstancedMesh(geo(), new THREE.MeshBasicMaterial(paint), n);
    m.frustumCulled = false;
    if (!plain) m.setColorAt(0, COLOR.set('#ffffff'));
    m.count = 0;
    this.root.add(m);
    this[name] = m;
    if (name === 'cones') this.ringFor = 0;
  }

  _put(mesh, i, x, y, z, yaw, sx, sy, color) {
    M.compose(AT.set(x, y, z), Q.setFromAxisAngle(UP, yaw), SIZE.set(sx, sy, sx));
    mesh.setMatrixAt(i, M);
    if (color) mesh.setColorAt(i, COLOR.set(color));
  }

  _draw(dt) {
    const { w, st: s } = this;
    if (!this.beam) return;
    this.root.visible = !w.activeDoorBuilding && s.phase !== 'call' && Boolean(this.me);
    if (!this.root.visible) return;
    const t = w.elapsed;
    // The circle: little posts, placed once.
    let n = 0;
    const ring = s.game === 'tag' || s.game === 'hide' ? ARENAS[s.place] : null;
    if (ring) for (; n < POSTS; n++) if (this.ringFor !== s.id) { const a = (n / POSTS) * Math.PI * 2; this._put(this.cones, n, ring.x + Math.sin(a) * ring.r, 0.6, ring.z + Math.cos(a) * ring.r, 0, 0.7, 1.2, n % 2 ? '#ffffff' : '#ff5d73'); }
    this.ringFor = s.id;
    // An arrow over the head of everyone who matters: teams, the burning one, the seekers.
    for (const p of s.players) {
      if (!active(p) || p.hid || (p.id === this.id && s.game !== 'tag' && s.game !== 'ball')) continue;
      const color = s.game === 'ball' ? TEAM[p.team] : p.it ? FIRE : s.game === 'race' ? '#ffe14d' : null;
      if (!color) continue;
      const at = this._drawn(p.id);
      if (!at) continue;
      this._put(this.cones, n++, at.x, at.y + (s.game === 'race' ? 4.4 : 3.5) + Math.sin(t * 5) * 0.12, at.z, t * 2, p.it && s.game === 'tag' ? 1.1 : 0.7, p.it && s.game === 'tag' ? -1.4 : -0.9, color);
      if (p.it && s.game === 'tag') this._burn(at, dt);
    }
    this.cones.count = n;
    this._flush(this.cones);
    // The next gate, and the one after it.
    const next = this.nextGate();
    this.gate.count = this.beam.count = 0;
    if (next) {
      const gates = RACES[s.place].gates;
      for (let i = 0; i < 2; i++) { const k = this.me.next + i; if (k < this._gates()) { const g = gates[k % gates.length]; this._put(this.gate, this.gate.count++, g.x, 0, g.z, this._gateYaw(k % gates.length), 1, 1, i ? '#ffffff' : '#ffe14d'); } }
      this._put(this.beam, 0, next.x, 0, next.z, 0, 1, 1, '#ff944d');
      this.beam.count = 1;
      this._flush(this.gate); this._flush(this.beam);
    }
    this._drawThings();
    if (s.game === 'ball') this._drawBots(dt); else for (const f of this.figures || []) f.root.visible = false;
  }
  _flush(m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  _gateYaw(i) {
    if (this.yawFor !== this.st.place) { this.yawFor = this.st.place; const line = raceLine(this.st.place); this.yaws = RACES[this.st.place].gates.map((g) => onLine(line, nearLine(line, g.x, g.z).s).yaw); }
    return this.yaws[i];
  }
  /** Where a player is drawn (smooth), not where they last said they were. */
  _drawn(id) { const rp = this.w.remotePlayers.get(id); if (!rp) return this._see(id); const s = this._spot(`d:${id}`); s.x = rp.x; s.z = rp.z; s.y = rp.y || 0; return s; }
  _burn(at, dt) {
    this.burnT = (this.burnT || 0) - dt;
    if (this.burnT > 0) return;
    this.burnT = 0.12;
    this.w._spawnPuff(at.x + Math.sin(this.w.elapsed * 7) * 0.4, at.y + 1.4, at.z + Math.cos(this.w.elapsed * 5) * 0.4, { color: Math.sin(this.w.elapsed * 13) > 0 ? '#ff7a2a' : '#ffe14d', vy: 2.6, scale: 0.8, life: 0.45 });
  }
  _drawThings() {
    const s = this.st;
    for (const { name } of THINGS) if (this[name]) this[name].count = 0;
    if (s.game !== 'hide') return;
    const put = (kind, x, y, z, yaw) => { const m = this[THINGS[kind].name]; if (m && m.count < 16) this._put(m, m.count++, x, y, z, yaw, 1, 1); };
    // The hidden first: they always get a place.
    for (const p of s.players) {
      if (!p.hid || !active(p)) continue;
      const at = this._drawn(p.id);
      if (at) put(p.kind, at.x, at.y, at.z, (p.kind + p.id.length) % 6);
    }
    for (const q of this._decoys()) put(q.kind, q.x, 0, q.z, q.yaw);
    for (const { name } of THINGS) if (this[name]) this._flush(this[name]);
  }
  _drawBots(dt) {
    let n = 0;
    this.figures ||= [];
    for (const p of this.st.players) {
      if (p.human) continue;
      const k = this.bots[n];
      if (!k) break;
      let f = this.figures[n];
      if (!f && this.newAt === this.w.elapsed) break; // one new person a frame
      if (!f) { this.newAt = this.w.elapsed; f = buildNpc3D('#fffdf4', '#3a3538', '#ffd23f', 981 + n, { faceVariant: 74 + n }); this.figures[n] = f; this.root.add(f.root); }
      if (!this.host) { const e = Math.min(1, dt * 12); k.x += (k.tx - k.x) * e; k.z += (k.tz - k.z) * e; }
      f.root.visible = true;
      f.root.position.set(k.x, 0, k.z);
      f.root.rotation.y = k.yaw;
      const go = this.st.phase === 'play' ? Math.sin(this.w.elapsed * 13 + n) * 0.8 : 0;
      f.legL.rotation.x = go; f.legR.rotation.x = -go; f.armL.rotation.x = -go; f.armR.rotation.x = go;
      n += 1;
    }
    for (; n < this.figures.length; n++) this.figures[n].root.visible = false;
  }

  // ---------- what the page shows ----------
  _view() {
    const s = this.st;
    if (!s) return null;
    const g = GAMES.get(s.game);
    const p = playerOf(s, this.id);
    if (s.phase === 'call') return p && p.yes !== false ? { mode: 'call', icon: g.icon, name: g.name, how: g.how, host: this.host, by: s.players[0].name, n: Math.ceil(leftS(s)), yes: p.yes, who: s.players.map((q) => `${q.yes ? '✅' : q.yes === false || q.gone ? '❌' : '⏳'} ${q.name}${q.id === this.id ? ' (bạn)' : ''}`) } : null;
    if (!p || !active(p)) return null;
    if (s.phase === 'ready') return { mode: 'count', n: Math.max(1, Math.ceil(leftS(s) - 0.4)), name: `${g.icon} ${g.name}`, how: s.game === 'ball' ? `Bạn đội ${p.team ? '🟠 cam, sút về bên trái' : '🔵 xanh, sút về bên phải'}` : s.game === 'hide' ? (p.it ? '🔎 Bạn đi tìm' : '🪴 Bạn đi trốn') : s.game === 'tag' ? (p.it ? '🔥 Bạn dính lửa trước' : '🏃 Chạy né lửa') : g.how };
    if (s.phase === 'play' && s.game === 'hide' && p.it && s.t < PARTY.hideS) return { mode: 'blind', n: Math.ceil(leftS(s)), name: '🙈 Nhắm mắt', how: 'Mọi người đang trốn…' };
    if (s.phase === 'podium' && this.rows && !this.shut) return { mode: 'podium', name: `${g.icon} ${g.name}`, rows: this.rows, cash: this.paid, host: this.host };
    return null;
  }
  _tell() {
    const s = this.st;
    // The text is only made when something it shows can have changed.
    const key = s ? `${s.id}|${s.phase}|${Math.ceil(leftS(s))}|${Math.ceil(leftS(s) - 0.4)}|${this.shut}|${s.players.map((p) => `${p.yes}${p.gone}${p.hid}`)}` : '';
    if (key === this.told) return;
    this.told = key;
    this.w.cb.onParty?.(this._view());
  }
  /** For the phone: can I pick, how many are here, am I in one? */
  phone() { const { w } = this; return { games: GAMES, on: this.on || Boolean(this.st && this.host && this.st.phase === 'call'), guest: w._isGuest(), people: 1 + w.remotePlayers.size, room: (w.mp?.connected && w.mp.roomCode) || '' }; }
}
