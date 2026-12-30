// Zero-server P2P WebRTC co-op multiplayer for the 3D Crayon World using vendored PeerJS.
// Star topology: Host opens peer ID `vanngu-3d-<CODE>`, friends join via code or ?room=<CODE> link.
// Syncs players, outfits, accessories, interiors, multi-seat vehicles, nitro/drift states, parachute and swim poses, toys, confetti, tasks, emotes, time-of-day, and shared 3-prize unlocks!

import { cleanPose } from './world3d-photo-logic.js?v=135';
import { inviteUrl } from './site-logic.js?v=135';
import {
  normalizeRoomCode, hostRoomCode, bucketAllow, hostHasRoom, guestAdmitPeer, nextPeerName,
  remotePrizeAllowed, ROOM_RULES, slimState, worthSaying, newRows, LIVE_MAX_BYTES, ALL_ROWS_EVERY, RATE_RULES, PVP_RATE, ALLOWED_ACCESSORIES, SYNC_BOX as BOX, doorWaitS,
} from './world3d-mp-logic.js?v=135';
import { cleanFx, FX_RATE } from './world3d-wreck-logic.js?v=135';
import { num } from './world3d-clean-logic.js?v=135';
import { cleanKitchenMsg, packShift } from './world3d-kitchen-logic.js?v=135';
import { cleanTetMsg } from './world3d-tet-logic.js?v=135';
import { cleanHomeMsg, packHomeMsg } from './world3d-home-logic.js?v=135';
import { cleanTableMsg } from './world3d-tables-logic.js?v=135';
import { cleanPin } from './world3d-gps-logic.js?v=135';
import { cleanStars, cleanWeather, cleanEvent, cleanEventDone, cleanBall, cleanPropKnock } from './world3d-worldsync-logic.js?v=135';
import { NPC_SYNC, NPCDMG_RATE, cleanNpcRow, cleanDeadList, cleanNpcDmg, cleanNpcAtk } from './world3d-npcsync-logic.js?v=135';
import { CAR_SYNC, CARDMG_RATE, cleanCarRow, cleanCarDmg, cleanDriverWreck } from './world3d-carsync-logic.js?v=135';

const PEER_PREFIX = 'vanngu-3d-';
const ALLOWED_TOYS = new Set(['confetti', 'balloon', 'boombox', 'skate']);
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const PEER_EVENT_COOLDOWN_S = 0.3;
const PIN_GAP_S = 0.5; // V_135: my pins go out this far apart, a friend drops one that comes sooner than the cooldown
let peerJsPromise = null;

function cleanStr(v, maxLen = 24, fallback = '') {
  if (typeof v !== 'string') return fallback;
  const trimmed = v.trim().slice(0, maxLen);
  return trimmed || fallback;
}

function cleanHex(v) {
  return typeof v === 'string' && HEX_COLOR_RE.test(v) ? v : null;
}

function loadPeerJS() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerJsPromise) {
    peerJsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/peerjs.min.js';
      s.onload = () => {
        if (window.Peer) resolve(window.Peer);
        else {
          peerJsPromise = null;
          reject(new Error('PeerJS missing'));
        }
      };
      s.onerror = () => {
        peerJsPromise = null;
        reject(new Error('Could not load PeerJS'));
      };
      document.head.appendChild(s);
    });
  }
  return peerJsPromise;
}

/** V_129: the browser says that nothing comes through to the other side (it needs about 6 s to see it). */
const lineCut = (conn) => ['disconnected', 'failed', 'closed'].includes(conn.peerConnection?.iceConnectionState);

/** Says one thing to one player. A line that closes just now is nobody's mistake: its `close` follows. */
function tell(conn, msg) {
  if (!conn?.open) return;
  try { conn.send(msg); } catch { /* gone in this moment */ }
}

/** V_129: the answer to a try that a newer one (or a goodbye) replaced: nobody is told about it. */
const NEVER = new Promise(() => {});

/** Words of two players at one thing. `clean` checks them, `pack` makes them small again for the others, `hook` hears them. */
const SHARED = new Map([
  ['kitchen', { clean: cleanKitchenMsg, pack: (m) => (m.k === 's' ? packShift(m.run) : m), hook: 'onKitchen' }],
  ['tet', { clean: cleanTetMsg, pack: (m) => m, hook: 'onTet' }],
  ['table', { clean: cleanTableMsg, pack: (m) => m, hook: 'onTable' }], // V_118
  ['home', { clean: cleanHomeMsg, pack: packHomeMsg, hook: 'onHome' }], // V_116
]);

export class WorldMultiplayer {
  constructor(hooks = {}, opts = {}) {
    // { onStatus, onRoster, onRemoteState, onPeerLeft, onPrizeUnlock, onEmote, onWorldSync, onConfetti, onToy, onRemoteTask, getLocalSnapshot, getPrizeSpot }
    this.hooks = hooks;
    // V_32: one clock (seconds) for every rate rule, injectable so tests need no real time.
    this.now = opts.now || (() => Date.now() / 1000);
    this.peer = null;
    this.isHost = false;
    this.roomCode = '';
    this.myId = '';
    this.myName = 'Văn ngu';
    this.conns = new Map(); // host: peerId -> DataConnection; guest: 'host' -> DataConnection
    this.peers = new Map(); // peerId -> { id, name, skin, ... }
    this._peerRate = new Map();
    this._buckets = new Map();      // V_134: peerId -> { what they send: its token bucket }, all rates in one place
    this.pvp = false;               // V_51: the room's PvP setting (the host's choice)
    this.hostPvpPref = false;       // V_51: what this player picks when they host (saved by the world)
    this._names = new Map();        // V_32: peerId -> { name, at } (name changes throttled)
    this._seen = new Map();         // V_32: guest side, peerId -> last packet time (peer cap)
    this._prizeAt = new Map();      // V_32: peerId -> time of their last accepted prize claim
    this._prizeHeld = new Map();    // V_32: peerId -> { index, at }: a claim waiting for their next spot
    this.sendTimer = 0;
    this._pinOut = null;            // V_135: my newest pin, not told yet
    this._pinAt = -Infinity;
    this._claims = [];              // V_120: prizes I just picked up, told right after the spot that proves it
    this.worldTimer = 0;
    // V_56: vehicle sync (host → guests rows; damage to the owner; who keeps a contested car).
    this.hostId = null;
    this.carTimer = 0;
    this._carTick = 0;
    // V_57: NPC sync (host → guests rows; guests' hits to the host; NPC attacks to a guest).
    this.npcTimer = 0;
    this._npcTick = 0;
    this._told = new Map();        // V_129 (host): 'cars <peerId>', 'npcs <peerId>' -> the rows they know
    this._said = {};               // V_129: my last place, and how often I said it
    this._turn = 0;                // V_129: grows with every try to open or enter a room, and with every goodbye
    this._doorTries = 0; // V_121: tries to reach the meeting server again
    this._welcomed = false; // V_126 (guest): the host's first word arrived
    this._helloT = 1;
    this.connected = false;
  }

  setName(name) {
    const clean = String(name || '').trim().slice(0, 16) || 'Văn ngu';
    this.myName = clean;
  }

  getShareUrl() {
    return inviteUrl(window.location.href, this.roomCode); // V_126: always to the main address
  }

  getPlayerList() {
    const list = [{ id: this.myId || 'local', name: `${this.myName} (Bạn)`, isHost: this.isHost }];
    for (const p of this.peers.values()) {
      list.push({ id: p.id, name: p.name || 'Bạn chơi', isHost: !!p.isHost });
    }
    return list;
  }

  async createRoom(customCode = '') {
    this.leave();
    const turn = this._turn;
    const Peer = await loadPeerJS();
    if (turn !== this._turn) return NEVER;
    const code = hostRoomCode(customCode);
    this.isHost = true;
    this.roomCode = code;
    this._status(`⏳ Đang tạo phòng ${code}…`);

    return new Promise((resolve, reject) => {
      const peer = new Peer(PEER_PREFIX + code, { debug: 0 });
      this.peer = peer;

      peer.on('open', (id) => {
        if (this.peer !== peer) return;
        this._doorTries = 0;
        if (this.connected) return; // V_121: back at the meeting server, the room never closed
        this.myId = id;
        this.connected = true;
        this._setPvp(this.hostPvpPref, false);
        this._status(`🟢 Phòng ${code} đã mở! (Chủ phòng)`);
        this.hooks.onRoster?.(this.getPlayerList());
        resolve(code);
      });

      peer.on('connection', (conn) => this._attachHostConn(conn));

      // V_121: friends in the room stay without the meeting server, but nobody new finds the room. A host who loses it
      // (a locked phone, another Wi-Fi) goes back to it.
      peer.on('disconnected', () => {
        if (this.peer !== peer || !this.connected) return;
        setTimeout(() => {
          if (this.peer !== peer || !peer.disconnected || peer.destroyed) return;
          try { peer.reconnect(); } catch { /* the next try may work */ }
        }, doorWaitS(this._doorTries++) * 1000);
      });

      peer.on('error', (err) => {
        if (this.peer === peer && !this.connected) {
          this.leave(true);
          this._status('🔴 Không tạo được phòng. Kiểm tra mạng rồi thử lại nhé.');
          reject(err);
        }
      });
    });
  }

  async joinRoom(rawCode) {
    const code = normalizeRoomCode(rawCode);
    if (!code) throw new Error('Mã phòng trống');
    this.leave();
    const turn = this._turn;
    const Peer = await loadPeerJS();
    if (turn !== this._turn) return NEVER;
    this.isHost = false;
    this.roomCode = code;
    this._status(`⏳ Đang vào phòng ${code}…`);

    return new Promise((resolve, reject) => {
      const peer = new Peer({ debug: 0 });
      this.peer = peer;
      let settled = false;

      const failJoin = (msg, err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (this.peer !== peer) return; // V_129: a try given up long ago closed the room you were in by now
        this.leave(true);
        this._status(msg);
        reject(err);
      };

      const timeout = setTimeout(() => {
        failJoin(`🔴 Không tìm thấy phòng ${code}. Kiểm tra mã phòng hoặc mạng rồi thử lại.`, new Error('timeout'));
      }, 9000);

      peer.on('open', (id) => {
        if (settled || this.peer !== peer) return;
        this.myId = id;
        this.hostId = PEER_PREFIX + code; // V_126: known from the start, not from a word that can get lost
        const conn = peer.connect(this.hostId, { reliable: true });

        conn.on('open', () => {
          if (settled || this.peer !== peer) return;
          settled = true;
          clearTimeout(timeout);
          this.connected = true;
          this.conns.set('host', conn);
          this._hello(1);
          this._status(`🟢 Đã vào phòng ${code}!`);
          this.hooks.onRoster?.(this.getPlayerList());
          resolve(code);
        });

        conn.on('data', (msg) => this._handleMessage('host', msg));
        conn.on('close', () => {
          if (this.peer !== peer) return; // we already left (e.g. a full room): keep our message
          if (!settled) {
            failJoin(`🔴 Mất kết nối với phòng ${code}. Thử vào lại nhé.`, new Error('closed'));
            return;
          }
          this._status('⚪ Chủ phòng đã rời đi. Tạo phòng mới hoặc nhập mã khác nhé.');
          this.leave(true);
        });
        conn.on('error', (err) => {
          failJoin(`🔴 Không kết nối được phòng ${code}. Kiểm tra mã phòng và mạng nhé.`, err);
        });
      });

      peer.on('error', (err) => {
        failJoin('🔴 Lỗi kết nối Co-Op. Kiểm tra mạng rồi thử lại nhé.', err);
      });
    });
  }

  _attachHostConn(conn) {
    conn.on('open', () => {
      // V_32: a full room says so and hangs up; that guest never gets a seat or a relay.
      if (!this.conns.has(conn.peer) && !hostHasRoom(this.conns.size)) this._dropLost();
      if (!this.conns.has(conn.peer) && !hostHasRoom(this.conns.size)) {
        tell(conn, { t: 'full' });
        setTimeout(() => tell(conn, { t: 'full' }), 300); // V_129: the first word at the door can get lost (V_126)
        setTimeout(() => { try { conn.close(); } catch { /* ignore */ } }, 700);
        return;
      }
      this.conns.set(conn.peer, conn);
      this._welcome(conn);
      this.hooks.onRoster?.(this.getPlayerList());
    });

    conn.on('data', (msg) => {
      if (this.conns.get(conn.peer) === conn) this._handleMessage(conn.peer, msg);
    });
    const cleanupConn = () => {
      if (this.conns.get(conn.peer) !== conn) return; // a turned-away guest was never in the room
      this.conns.delete(conn.peer);
      this.peers.delete(conn.peer);
      this._forgetPeer(conn.peer);
      this.hooks.onPeerLeft?.(conn.peer);
      this._broadcast({ t: 'left', id: conn.peer }, conn.peer);
      this.hooks.onRoster?.(this.getPlayerList());
      try { conn.close(); } catch { /* ignore */ } // V_129: after an error they still thought they were in
    };
    conn.on('close', cleanupConn);
    conn.on('error', cleanupConn);
  }

  /**
   * V_129 (host): a full room lets go of a friend whose line is cut, or they could not come back: their own ghost had the
   * seat. A friend in another tab is silent too, but their line stands.
   */
  _dropLost() { [...this.conns.values()].find(lineCut)?.close(); }

  /**
   * V_129: a crash or a lost network says no goodbye, and the browser may never give the line up: guests were still in a
   * dead room after two minutes. A line that is back within `lostS` goes on as before.
   */
  _watchLines(dt) {
    for (const conn of [...this.conns.values()]) {
      conn.cutS = lineCut(conn) ? (conn.cutS || 0) + dt : 0;
      if (conn.cutS > ROOM_RULES.lostS) conn.close();
    }
  }

  /** The host's first word to a guest: the prizes found so far, the time and the PvP setting. */
  _welcome(conn) {
    const snap = this.hooks.getLocalSnapshot?.();
    if (!snap) return;
    tell(conn, { // lost on the way: the guest asks again
      t: 'welcome',
      hostId: this.myId,
      prizes: Array.isArray(snap.collectedPrizes) ? snap.collectedPrizes : [],
      timePhase: num(snap.timePhase, 0, 1, 0.15),
      pvp: this.pvp,
    });
  }

  /**
   * V_126 (guest): what is sent in the moment a link opens can get lost (2 of 40 joins). The host said its welcome once,
   * and that guest saw no game tables, no party and no found prizes for the whole visit. So the guest asks until it comes.
   */
  _hello(dt) {
    if (this._welcomed) return;
    this._helloT -= dt;
    if (this._helloT > 0) return;
    this._helloT = 1;
    this._broadcast({ t: 'hello' });
  }

  _forgetPeer(pid) {
    for (const k of this._peerRate.keys()) if (k.startsWith(`${pid}:`)) this._peerRate.delete(k);
    this._buckets.delete(pid);
    this._names.delete(pid);
    this._seen.delete(pid);
    this._prizeAt.delete(pid);
    this._prizeHeld.delete(pid);
    this._told.delete(`cars ${pid}`);
    this._told.delete(`npcs ${pid}`);
  }

  /** Whether this player may send one more `kind` now (`rule`: perS, burst). More than that is dropped, not played. */
  _allow(pid, kind, rule) {
    let mine = this._buckets.get(pid);
    if (!mine) this._buckets.set(pid, mine = Object.create(null));
    const r = bucketAllow(mine[kind], this.now(), rule);
    mine[kind] = r.bucket;
    return r.ok;
  }

  _allowPeerEvent(pid, type) {
    const key = `${pid}:${type}`;
    const now = this.now();
    const prev = this._peerRate.get(key) ?? -Infinity;
    if (now - prev < PEER_EVENT_COOLDOWN_S) return false;
    this._peerRate.set(key, now);
    if (this._peerRate.size > 256) {
      const oldestKey = this._peerRate.keys().next().value;
      if (oldestKey) this._peerRate.delete(oldestKey);
    }
    return true;
  }

  /** Whose word it is. The host knows by the line it came on. A guest hears everybody through the host, which writes the name. */
  _whose(fromId, msg) { return this.isHost ? String(fromId) : cleanStr(msg.id, 64, String(fromId)); }

  _handleMessage(fromId, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'full') {
      if (this.isHost) return;
      const code = this.roomCode;
      this.leave(true);
      this._status(`🔴 Phòng ${code} đã đủ người. Thử phòng khác nhé.`);
      return;
    }
    if (msg.t === 'welcome') {
      if (this.isHost || this._welcomed) return;
      this._welcomed = true;
      if (Array.isArray(msg.prizes)) {
        for (const rawIdx of msg.prizes) {
          if (Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx <= 2) {
            this.hooks.onPrizeUnlock?.(rawIdx, 'Chủ phòng', true);
          }
        }
      }
      if (typeof msg.timePhase === 'number' && Number.isFinite(msg.timePhase)) {
        this.hooks.onWorldSync?.({ timePhase: ((msg.timePhase % 1) + 1) % 1 });
      }
      if (typeof msg.pvp === 'boolean') this._setPvp(msg.pvp, false);
      return;
    }

    if (msg.t === 'hello') {
      if (this.isHost && this._allowPeerEvent(String(fromId), 'hello')) this._welcome(this.conns.get(String(fromId)));
      return;
    }

    if (msg.t === 'state') {
      const pid = this._whose(fromId, msg);
      if (pid === this.myId) return;
      const now = this.now();
      // V_32: about 30 states a second per player; a flood past that is dropped, not drawn.
      if (!this._allow(pid, 'state', RATE_RULES.state)) return;
      if (!this.isHost) {
        // V_32: a guest draws at most maxPlayers - 1 others; a long-silent one makes room.
        const admit = guestAdmitPeer(this._seen, pid, now);
        if (!admit.ok) return;
        if (admit.evict) this._dropRemote(admit.evict);
        this._seen.set(pid, now);
      }
      const prev = this.peers.get(pid);
      const named = nextPeerName(this._names.get(pid), cleanStr(msg.name, 16, 'Bạn chơi'), now);
      this._names.set(pid, named);
      const seatRaw = msg.seatIndex;
      const seatIndex = Number.isInteger(seatRaw) && seatRaw >= 0 && seatRaw <= 5 ? seatRaw : null;
      const hasCarPos = typeof msg.carX === 'number' && Number.isFinite(msg.carX) &&
        typeof msg.carZ === 'number' && Number.isFinite(msg.carZ);
      const hasSeat = typeof msg.inCarId === 'string' && msg.inCarId.trim() !== '';
      const cleanState = {
        t: 'state',
        id: pid,
        name: named.name,
        isHost: this.isHost ? false : Boolean(msg.isHost),
        x: num(msg.x, BOX.minX, BOX.maxX, 0),
        y: num(msg.y, -5, 120, 0),
        z: num(msg.z, BOX.minZ, BOX.maxZ, 0),
        yaw: num(msg.yaw, -100, 100, 0),
        moving: Boolean(msg.moving),
        skin: cleanStr(msg.skin, 20, 'bale'),
        accessory: ALLOWED_ACCESSORIES.has(msg.accessory) ? msg.accessory : 'none',
        inCarId: typeof msg.inCarId === 'string' ? cleanStr(msg.inCarId, 32, null) : null,
        seatIndex,
        interiorId: typeof msg.interiorId === 'string' ? cleanStr(msg.interiorId, 40, null) : null,
        carX: hasCarPos ? num(msg.carX, BOX.minX, BOX.maxX, 0) : null,
        carY: hasCarPos ? num(msg.carY, -5, 120, 0) : null,
        carZ: hasCarPos ? num(msg.carZ, BOX.minZ, BOX.maxZ, 0) : null,
        carYaw: hasCarPos ? num(msg.carYaw, -100, 100, 0) : null,
        carSpeed: hasCarPos ? num(msg.carSpeed, -100, 100, 0) : 0,
        carColor: cleanHex(msg.carColor),
        boosting: Boolean(msg.boosting),
        drifting: Boolean(msg.drifting),
        // Body pose: one at a time, and none while seated in a vehicle.
        parachute: !hasSeat && Boolean(msg.parachute),
        swimming: !hasSeat && !msg.parachute && Boolean(msg.swimming),
        // V_21: sitting on a chair or napping on a bed inside a room.
        roomPose: !hasSeat && (msg.roomPose === 'sit' || msg.roomPose === 'sleep') ? msg.roomPose : null,
        shot: hasSeat ? null : cleanPose(msg.shot), // V_107: a pose from their photo mode
        // V_26: the weapon in hand (the receiver checks it is a real one) and whether they are down.
        wpn: !hasSeat && typeof msg.wpn === 'string' ? cleanStr(msg.wpn, 32, null) : null,
        dead: Boolean(msg.dead),
        // V_56: the driver owns the car: its engine (hp, fire, wreck) comes with their state.
        carWk: hasSeat && seatIndex === 0 ? cleanDriverWreck(msg) : null,
        stars: cleanStars(msg.stars), // V_58: their wanted stars (the host's police chase them)
      };
      this.peers.set(pid, cleanState);
      this.hooks.onRemoteState?.(pid, cleanState);
      if (!prev || prev.name !== cleanState.name) this.hooks.onRoster?.(this.getPlayerList());
      if (this.isHost) {
        const { carWk, ...say } = cleanState;
        // V_129: under the names a state has (it went as `carWk`, and the third player never saw the fire).
        if (carWk) Object.assign(say, { carHp: carWk.hp, carSt: carWk.state, carFuse: carWk.fuse });
        this._broadcast(slimState(say), fromId, true);
      }
      const held = this._prizeHeld.get(pid);
      if (held) {
        // The game sends a pickup before that frame's state, so the spot that proves it comes next.
        if (now - held.at > RATE_RULES.prize.holdS) this._prizeHeld.delete(pid);
        else this._tryPrize(pid, held.index, fromId);
      }
      return;
    }

    if (msg.t === 'left') {
      if (this.isHost) return;
      const pid = cleanStr(msg.id, 64, '');
      if (!pid) return;
      this._dropRemote(pid);
      return;
    }

    if (msg.t === 'prize') {
      const idx = msg.index;
      if (!Number.isInteger(idx) || idx < 0 || idx > 2) return;
      const pid = this._whose(fromId, msg);
      if (pid === this.myId) return;
      if (!this._tryPrize(pid, idx, fromId)) this._prizeHeld.set(pid, { index: idx, at: this.now() });
      return;
    }

    if (msg.t === 'emote') {
      const pid = this._whose(fromId, msg);
      if (!this._allowPeerEvent(pid, 'emote')) return;
      const text = cleanStr(msg.text, 40, '');
      if (!text) return;
      const packet = { t: 'emote', id: pid, text };
      this.hooks.onEmote?.(pid, text);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    // V_43: a map pin set (or cleared) by a friend is shared with the whole room.
    if (msg.t === 'pin') {
      const pid = this._whose(fromId, msg);
      if (pid === this.myId || !this._allowPeerEvent(pid, 'pin')) return;
      const pin = cleanPin(msg);
      if (pin === undefined) return;
      this.hooks.onPin?.(pid, pin);
      if (this.isHost) this._broadcast(pin ? { t: 'pin', id: pid, x: pin.x, z: pin.z } : { t: 'pin', id: pid, clear: true }, fromId);
      return;
    }

    if (msg.t === 'confetti') {
      const pid = this._whose(fromId, msg);
      if (pid === this.myId || !this._allowPeerEvent(pid, 'confetti')) return;
      const packet = {
        t: 'confetti',
        id: pid,
        x: num(msg.x, BOX.minX, BOX.maxX, 0),
        y: num(msg.y, -5, 120, 1),
        z: num(msg.z, BOX.minZ, BOX.maxZ, 0),
        interiorId: typeof msg.interiorId === 'string' ? cleanStr(msg.interiorId, 40, null) : null,
      };
      this.hooks.onConfetti?.(packet);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'toy') {
      const pid = this._whose(fromId, msg);
      if (pid === this.myId || !this._allowPeerEvent(pid, 'toy')) return;
      const rawToy = typeof msg.toyId === 'string' ? msg.toyId : 'confetti'; // V_121: String() throws on some objects
      const toyId = ALLOWED_TOYS.has(rawToy) ? rawToy : 'confetti';
      const packet = {
        t: 'toy',
        id: pid,
        toyId,
        x: num(msg.x, BOX.minX, BOX.maxX, 0),
        y: num(msg.y, -5, 120, 0),
        z: num(msg.z, BOX.minZ, BOX.maxZ, 0),
        yaw: num(msg.yaw, -100, 100, 0),
        interiorId: typeof msg.interiorId === 'string' ? cleanStr(msg.interiorId, 40, null) : null,
      };
      this.hooks.onToy?.(packet);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    // V_91: two cooks in one kitchen. The cook who opened the shift owns it, the host only passes the words on.
    // V_112: two dancers in one lion talk the same way.
    if (SHARED.has(msg.t)) {
      const { clean, pack, hook } = SHARED.get(msg.t);
      const pid = this._whose(fromId, msg);
      const m = pid === this.myId ? null : clean(msg.m);
      if (!m) return;
      if (!this._allow(pid, msg.t, RATE_RULES[msg.t])) return;
      this.hooks[hook]?.(pid, m);
      if (this.isHost) this._broadcast({ t: msg.t, id: pid, m: pack(m) }, fromId);
      return;
    }

    // V_98: a party game. Only the host's word reaches everyone, so it is not passed on (rules: world3d-party-logic.js).
    if (msg.t === 'party') {
      this.hooks.onParty?.(this.isHost ? String(fromId) : this.hostId, msg.m);
      return;
    }

    if (msg.t === 'task') {
      const pid = this._whose(fromId, msg);
      if (pid === this.myId || !this._allowPeerEvent(pid, 'task')) return;
      const packet = {
        t: 'task',
        id: pid,
        by: cleanStr(msg.by, 16, 'Bạn chơi'),
        summary: cleanStr(msg.summary, 64, 'Hoàn thành nhiệm vụ'),
      };
      this.hooks.onRemoteTask?.(packet);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    // V_26: combat effects (shots, hits, explosions, deaths). V_51: plus 'pvp', a hit on a friend,
    // which only the friend it names applies (after its own check, in combat.remoteFx).
    if (msg.t === 'fx') {
      const pid = this._whose(fromId, msg);
      if (pid === this.myId) return;
      const fx = cleanFx(msg);
      if (!fx) return;
      if (fx.k === 'pvp') {
        if (!this.pvp) return;
        if (!this._allow(pid, 'pvp', PVP_RATE)) return; // V_51: hits on friends have their own rate
        const packet = { ...fx, id: pid };
        if (fx.to === this.myId) this.hooks.onFx?.(packet, this.peers.get(pid)?.name || null);
        else if (this.isHost) tell(this.conns.get(fx.to), packet);
        return;
      }
      if (!this._allow(pid, 'fx', FX_RATE)) return;
      const packet = { ...fx, id: pid };
      this.hooks.onFx?.(packet, this.peers.get(pid)?.name || null);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    // V_56: the host's cars near this guest (positions, engines, NPC drivers) and its light clock.
    if (msg.t === 'cars') {
      if (this.isHost || !Array.isArray(msg.r)) return;
      const rows = [];
      for (const raw of msg.r.slice(0, CAR_SYNC.maxFullRows)) { const row = cleanCarRow(raw); if (row) rows.push(row); }
      const lt = typeof msg.lt === 'number' && Number.isFinite(msg.lt) ? msg.lt : null;
      this.hooks.onCars?.(rows, lt, msg.f === 1);
      return;
    }

    // V_57: the host's NPCs near this guest (and, on a full packet, every knocked-out one).
    if (msg.t === 'npcs') {
      if (this.isHost || !Array.isArray(msg.r)) return;
      const rows = [];
      for (const raw of msg.r.slice(0, NPC_SYNC.maxRows)) { const row = cleanNpcRow(raw); if (row) rows.push(row); }
      this.hooks.onNpcs?.(rows, cleanDeadList(msg.d));
      const ball = cleanBall(msg.b); // V_58: the stadium ball rides along
      if (ball) this.hooks.onBall?.(ball);
      return;
    }

    // V_57 (host): a guest hit an NPC. Rate-limited, then the host's combat applies it.
    if (msg.t === 'npcdmg') {
      if (!this.isHost) return;
      const pid = String(fromId);
      const d = cleanNpcDmg(msg);
      if (!d) return;
      if (!this._allow(pid, 'npcdmg', NPCDMG_RATE)) return;
      this.hooks.onNpcDmg?.(d, pid);
      return;
    }

    // V_58: the host's street event was finished (each screen decides its own reward).
    if (msg.t === 'evdone') {
      if (this.isHost) return;
      const d = cleanEventDone(msg);
      if (d) this.hooks.onEventDone?.(d);
      return;
    }

    // V_58: someone knocked a prop over: replay it here (the host passes it on).
    if (msg.t === 'prop') {
      const pid = this._whose(fromId, msg);
      if (pid === this.myId) return;
      const d = cleanPropKnock(msg);
      if (!d) return;
      if (!this._allow(pid, 'prop', FX_RATE)) return;
      this.hooks.onPropKnock?.(d);
      if (this.isHost) this._broadcast({ t: 'prop', id: pid, i: d.i, cx: d.carX, cz: d.carZ, cyaw: d.carYaw, spd: d.speed }, fromId);
      return;
    }

    // V_57 (guest): one of the host's NPCs punched or shot at me.
    if (msg.t === 'npcatk') {
      if (this.isHost) return;
      const d = cleanNpcAtk(msg);
      if (d) this.hooks.onNpcAtk?.(d);
      return;
    }

    // V_56: damage for a car this screen owns, or (host) for a car a guest drives: pass it on.
    if (msg.t === 'cardmg') {
      const pid = this.isHost ? String(fromId) : cleanStr(msg.by, 64, 'host');
      const d = cleanCarDmg(msg);
      if (!d || pid === this.myId) return;
      if (this.isHost) {
        if (!this._allow(pid, 'cardmg', CARDMG_RATE)) return;
        if (d.to && d.to !== this.myId) {
          tell(this.conns.get(d.to), { t: 'cardmg', car: d.car, n: d.n, by: pid });
          return;
        }
      }
      this.hooks.onCarDmg?.(d, pid);
      return;
    }

    // V_56: the host gave a contested driver's seat to someone else first.
    if (msg.t === 'seatdeny') {
      if (this.isHost) return;
      const car = cleanStr(msg.car, 40, null);
      if (car) this.hooks.onSeatDeny?.(car);
      return;
    }

    if (msg.t === 'world') {
      if (this.isHost) return;
      if (typeof msg.timePhase === 'number' && Number.isFinite(msg.timePhase)) {
        this.hooks.onWorldSync?.({ timePhase: ((msg.timePhase % 1) + 1) % 1 });
      }
      // V_58: the host's weather and street event.
      const wx = cleanWeather(msg.wx);
      if (wx) this.hooks.onWeatherSync?.(wx);
      if ('ev' in msg) { const ev = cleanEvent(msg.ev); if (ev !== undefined) this.hooks.onEventSync?.(ev); }
      if (typeof msg.pvp === 'boolean') this._setPvp(msg.pvp, true);
    }
  }

  /** V_51: the room's PvP flag changed (announce=true: tell the player). */
  _setPvp(on, announce) {
    on = Boolean(on);
    if (on === this.pvp) return;
    this.pvp = on;
    this.hooks.onPvp?.(on, announce);
  }

  /** V_51: the host turns PvP on or off for the whole room (also their saved choice for next time). */
  setPvp(on) {
    this.hostPvpPref = Boolean(on);
    if (!this.connected || !this.isHost) return false;
    this._setPvp(on, true);
    this._broadcast({ t: 'world', pvp: this.pvp });
    return true;
  }

  /** `live`: a place or a clock, soon said again: a friend who cannot keep up may miss it. */
  _broadcast(payload, exceptId = null, live = false) {
    for (const [id, conn] of this.conns.entries()) {
      if (id === exceptId) continue;
      if (!live || this._keepsUp(conn)) tell(conn, payload);
    }
  }

  /** V_129: a slow line keeps every word in order, so places piled up and that friend saw the room as it was long ago. */
  _keepsUp(conn) { return conn.open && !(conn.dataChannel?.bufferedAmount > LIVE_MAX_BYTES); }

  /** V_129: the rows this guest does not know yet. */
  _news(kind, id, rows, tick) {
    const key = `${kind} ${id}`;
    if (!this._told.has(key)) this._told.set(key, new Map());
    return newRows(rows, this._told.get(key), tick % ALL_ROWS_EVERY === 0);
  }

  /** Broadcast local player state at ~18 Hz (and host world sync at ~4 Hz). */
  tick(dt, localState = {}, hostWorld = null) {
    if (!this.connected) return;
    this._watchLines(dt);
    if (!this.connected) return; // the host's line was given up just now
    if (!this.isHost) this._hello(dt);
    this._tellPin();
    this.sendTimer += dt;
    if (this.sendTimer >= 0.055) {
      this.sendTimer = 0;
      const me = slimState({ t: 'state', id: this.myId, name: this.myName, isHost: this.isHost, ...localState });
      if (worthSaying(this._said, me) || this._claims.length) this._broadcast(me, null, true);
      for (const index of this._claims.splice(0)) this._broadcast({ t: 'prize', id: this.myId, index, by: this.myName });
    }
    // V_56: the host sends each guest the cars around them (and, once a second, every wreck in town).
    // V_57: the host sends each guest the NPCs around them, ~10 times a second.
    if (this.isHost && this.hooks.getNpcRows) {
      this.npcTimer += dt;
      if (this.npcTimer >= NPC_SYNC.sendS) {
        this.npcTimer = 0;
        this._npcTick++;
        const full = this._npcTick % NPC_SYNC.fullEvery === 0;
        for (const [id, conn] of this.conns.entries()) {
          if (!this._keepsUp(conn)) continue;
          const peer = this.peers.get(id);
          if (!peer) continue;
          const { r, dead } = this.hooks.getNpcRows(peer, full);
          const msg = { t: 'npcs', r: this._news('npcs', id, r, this._npcTick) };
          if (dead) msg.d = dead;
          const b = this.hooks.getBall?.(); // V_58
          if (b) msg.b = b;
          tell(conn, msg);
        }
      }
    }
    if (this.isHost && this.hooks.getCarRows) {
      this.carTimer += dt;
      if (this.carTimer >= CAR_SYNC.sendS) {
        this.carTimer = 0;
        this._carTick++;
        const full = this._carTick % CAR_SYNC.fullEvery === 0;
        const lt = this.hooks.lightClock?.() ?? null;
        for (const [id, conn] of this.conns.entries()) {
          if (!this._keepsUp(conn)) continue;
          const peer = this.peers.get(id);
          if (!peer) continue;
          const r = this._news('cars', id, this.hooks.getCarRows(peer, full), this._carTick);
          tell(conn, { t: 'cars', r, lt, f: full ? 1 : 0 });
        }
      }
    }
    if (this.isHost && hostWorld) {
      this.worldTimer += dt;
      if (this.worldTimer >= 0.25) {
        this.worldTimer = 0;
        this._broadcast({ t: 'world', ...hostWorld, pvp: this.pvp }, null, true);
      }
    }
  }

  /**
   * V_120: goes out with this frame's `tick`, after my spot. The others believe a claim only from somebody who stands at the
   * prize: sent before the spot, it was lost for them when the next spot came more than `holdS` later (a slow frame).
   */
  broadcastPrize(index) {
    if (!this.connected) return;
    this._claims.push(index);
    this.sendTimer = Infinity;
  }

  sendEmote(text) {
    if (!this.connected) return;
    this._broadcast({ t: 'emote', id: this.myId, text });
  }

  /** V_43: share a map pin with the room (null clears it). */
  sendPin(pin) {
    if (!this.connected) return;
    this._pinOut = { pin };
    this._tellPin();
  }

  /** V_135: set and cleared at once, the friends kept a pin that was gone. Now the newest one always arrives. */
  _tellPin() {
    if (!this._pinOut || this.now() - this._pinAt < PIN_GAP_S) return;
    const { pin } = this._pinOut;
    this._pinOut = null;
    this._pinAt = this.now();
    this._broadcast(pin ? { t: 'pin', id: this.myId, x: pin.x, z: pin.z } : { t: 'pin', id: this.myId, clear: true });
  }

  sendConfetti(pos = {}) {
    if (!this.connected) return;
    this._broadcast({ t: 'confetti', id: this.myId, ...pos });
  }

  /** V_91: a word about a kitchen shift (see world3d-kitchen-logic.js). */
  sendKitchen(m) {
    if (!this.connected) return;
    this._broadcast({ t: 'kitchen', id: this.myId, m });
  }

  /** V_112: a word between two dancers (cleanTetMsg in world3d-tet-logic.js). */
  sendTet(m) {
    if (!this.connected) return;
    this._broadcast({ t: 'tet', id: this.myId, m });
  }

  /** V_116: all your homes, already packed. */
  sendHome(m) {
    if (!this.connected) return;
    this._broadcast({ t: 'home', id: this.myId, m });
  }

  /** V_118: a word about a table game (world3d-tables-logic.js). */
  sendTable(m) {
    if (!this.connected) return;
    this._broadcast({ t: 'table', id: this.myId, m });
  }

  /** V_98: the host tells the room how a party game stands; a guest answers the host. */
  sendParty(m) {
    if (!this.connected) return;
    this._broadcast({ t: 'party', m });
  }

  sendToy(toyId, x = 0, z = 0, extra = {}) {
    if (!this.connected) return;
    const payload = (toyId && typeof toyId === 'object')
      ? { t: 'toy', id: this.myId, ...toyId }
      : { t: 'toy', id: this.myId, toyId: String(toyId || 'confetti'), x, z, ...extra };
    this._broadcast(payload);
  }

  /** V_56: damage for a car another player owns. A guest sends it to the host, which applies or passes it on. */
  sendCarDmg(carId, n, ownerId) {
    if (!this.connected) return;
    const to = ownerId && ownerId !== 'host' ? ownerId : null;
    if (this.isHost) {
      if (to) tell(this.conns.get(to), { t: 'cardmg', car: carId, n, by: this.myId });
      return;
    }
    this._broadcast({ t: 'cardmg', car: carId, n, to: to === this.hostId ? null : to });
  }

  /** V_58: I knocked a prop over. */
  sendPropKnock(i, hit) {
    if (!this.connected) return;
    this._broadcast({ t: 'prop', id: this.myId, i, cx: hit.carX, cz: hit.carZ, cyaw: hit.carYaw, spd: hit.speed });
  }

  /** V_58 (host): the street event was finished. */
  sendEventDone(ev) {
    if (!this.connected || !this.isHost) return;
    this._broadcast({ t: 'evdone', id: ev.id, type: ev.type, x: ev.x, z: ev.z });
  }

  /** V_57 (guest): my hit on an NPC, for the host to apply. */
  sendNpcDmg(d) {
    if (!this.connected || this.isHost) return;
    this._broadcast({ t: 'npcdmg', i: d.i, n: d.n, w: d.w || null, head: Boolean(d.head) });
  }

  /** V_57 (host): an NPC attacked this guest. */
  sendNpcAtk(pid, d) {
    tell(this.conns.get(pid), { t: 'npcatk', i: d.i, n: d.n, kind: d.kind, hit: Boolean(d.hit) });
  }

  /** V_56 (host): someone else already drives that car; tell this guest to get out. */
  denySeat(pid, carId) {
    tell(this.conns.get(pid), { t: 'seatdeny', car: carId });
  }

  sendFx(fx) {
    if (!this.connected) return;
    this._broadcast({ ...fx, t: 'fx', id: this.myId });
  }

  broadcastTaskDone(summary) {
    if (!this.connected) return;
    this._broadcast({ t: 'task', id: this.myId, by: this.myName, summary });
  }

  leave(silentStatus = false) {
    this._turn++;
    for (const conn of this.conns.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    this.conns.clear();
    for (const pid of this.peers.keys()) this.hooks.onPeerLeft?.(pid);
    this.peers.clear();
    this._peerRate.clear();
    this._buckets.clear();
    this._told.clear();
    this._said = {};
    this.hostId = null;
    this._welcomed = false;
    this._helloT = 1;
    this._names.clear();
    this._seen.clear();
    this._setPvp(false, false);
    this._prizeAt.clear();
    this._prizeHeld.clear();
    this._claims.length = 0;
    this._pinOut = null;
    this._pinAt = -Infinity;
    if (this.peer) {
      try { this.peer.destroy(); } catch { /* ignore */ }
      this.peer = null;
    }
    this.connected = false;
    this.isHost = false;
    this.roomCode = '';
    this.hooks.onRoster?.([]);
    if (!silentStatus) {
      this._status('⚪ Chơi một mình (Chưa vào phòng)');
    }
  }

  /**
   * V_32: a prize claim counts only if it could be true: that player stands at the prize, and
   * claims at most one every 2 s. The host relays only what it accepted. Returns whether it counted.
   */
  _tryPrize(pid, idx, fromId) {
    const now = this.now();
    const ok = remotePrizeAllowed({
      peer: this.peers.get(pid),
      prize: this.hooks.getPrizeSpot?.(idx),
      nowS: now,
      lastAt: this._prizeAt.get(pid),
    });
    if (!ok) return false;
    this._prizeAt.set(pid, now);
    this._prizeHeld.delete(pid);
    const byName = this.peers.get(pid)?.name || 'Bạn chơi';
    this.hooks.onPrizeUnlock?.(idx, byName, false);
    if (this.isHost) this._broadcast({ t: 'prize', id: pid, index: idx, by: byName }, fromId);
    return true;
  }

  /** Guest side: forget a remote player (they left, or a long-silent one made room). */
  _dropRemote(pid) {
    const had = this.peers.delete(pid);
    this._forgetPeer(pid);
    this.hooks.onPeerLeft?.(pid);
    if (had) this.hooks.onRoster?.(this.getPlayerList());
  }

  _status(msg) {
    this.hooks.onStatus?.(msg);
  }
}
