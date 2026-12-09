// Zero-server P2P WebRTC co-op multiplayer for the 3D Crayon World using vendored PeerJS.
// Star topology: Host opens peer ID `vanngu-3d-<CODE>`, friends join via code or ?room=<CODE> link.
// Syncs players, outfits, accessories, interiors, multi-seat vehicles, nitro/drift states, parachute and swim poses, toys, confetti, tasks, emotes, time-of-day, and shared 3-prize unlocks!

import { normalizeRoomCode, generateRoomCode } from './world3d-logic.js?v=31';
import { cleanFx, fxAllow } from './world3d-wreck-logic.js?v=31';

const PEER_PREFIX = 'vanngu-3d-';
const ALLOWED_TOYS = new Set(['confetti', 'balloon', 'boombox', 'skate']);
const ALLOWED_ACCESSORIES = new Set([
  'none', 'crown', 'shades', 'cowboy', 'shark', 'halo', 'jetpack', 'cat_ears',
  'butterfly_crown', 'star_wings',
]);
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const PEER_EVENT_COOLDOWN_MS = 300;
let peerJsPromise = null;

function clampNum(v, min, max, fallback = 0) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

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

export class WorldMultiplayer {
  constructor(hooks = {}) {
    // { onStatus, onRoster, onRemoteState, onPeerLeft, onPrizeUnlock, onEmote, onWorldSync, onConfetti, onToy, onRemoteTask, getLocalSnapshot }
    this.hooks = hooks;
    this.peer = null;
    this.isHost = false;
    this.roomCode = '';
    this.myId = '';
    this.myName = 'Văn ngu';
    this.conns = new Map(); // host: peerId -> DataConnection; guest: 'host' -> DataConnection
    this.peers = new Map(); // peerId -> { id, name, skin, ... }
    this._peerRate = new Map();
    this._fxBuckets = new Map();
    this.sendTimer = 0;
    this.worldTimer = 0;
    this.connected = false;
  }

  setName(name) {
    const clean = String(name || '').trim().slice(0, 16) || 'Văn ngu';
    this.myName = clean;
  }

  getShareUrl() {
    if (!this.roomCode) return '';
    const url = new URL(window.location.href);
    url.searchParams.set('room', this.roomCode);
    return url.toString();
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
    const Peer = await loadPeerJS();
    const code = normalizeRoomCode(customCode) || generateRoomCode();
    this.isHost = true;
    this.roomCode = code;
    this._status(`⏳ Đang tạo phòng ${code}…`);

    return new Promise((resolve, reject) => {
      const peer = new Peer(PEER_PREFIX + code, { debug: 0 });
      this.peer = peer;

      peer.on('open', (id) => {
        this.myId = id;
        this.connected = true;
        this._status(`🟢 Phòng ${code} đã mở! (Chủ phòng)`);
        this.hooks.onRoster?.(this.getPlayerList());
        resolve(code);
      });

      peer.on('connection', (conn) => this._attachHostConn(conn));

      peer.on('error', (err) => {
        if (!this.connected) {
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
    const Peer = await loadPeerJS();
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
        const conn = peer.connect(PEER_PREFIX + code, { reliable: true });

        conn.on('open', () => {
          if (settled || this.peer !== peer) return;
          settled = true;
          clearTimeout(timeout);
          this.connected = true;
          this.conns.set('host', conn);
          this._status(`🟢 Đã vào phòng ${code}!`);
          this.hooks.onRoster?.(this.getPlayerList());
          resolve(code);
        });

        conn.on('data', (msg) => this._handleMessage('host', msg));
        conn.on('close', () => {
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
      this.conns.set(conn.peer, conn);
      // Gửi gói chào mừng kèm tiến độ quà & thời gian hiện tại!
      const snap = this.hooks.getLocalSnapshot?.();
      if (snap) {
        conn.send({
          t: 'welcome',
          hostId: this.myId,
          prizes: Array.isArray(snap.collectedPrizes) ? snap.collectedPrizes : [],
          timePhase: clampNum(snap.timePhase, 0, 1, 0.15),
        });
      }
      this.hooks.onRoster?.(this.getPlayerList());
    });

    conn.on('data', (msg) => this._handleMessage(conn.peer, msg));
    const cleanupConn = () => {
      this.conns.delete(conn.peer);
      this.peers.delete(conn.peer);
      this._peerRate.delete(conn.peer);
      this.hooks.onPeerLeft?.(conn.peer);
      this._broadcast({ t: 'left', id: conn.peer }, conn.peer);
      this.hooks.onRoster?.(this.getPlayerList());
    };
    conn.on('close', cleanupConn);
    conn.on('error', cleanupConn);
  }

  _allowPeerEvent(pid, type) {
    const key = `${pid}:${type}`;
    const now = Date.now();
    const prev = this._peerRate.get(key) || 0;
    if (now - prev < PEER_EVENT_COOLDOWN_MS) return false;
    this._peerRate.set(key, now);
    if (this._peerRate.size > 256) {
      const oldestKey = this._peerRate.keys().next().value;
      if (oldestKey) this._peerRate.delete(oldestKey);
    }
    return true;
  }

  _handleMessage(fromId, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'welcome') {
      if (this.isHost) return;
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
      return;
    }

    if (msg.t === 'state') {
      const pid = this.isHost ? String(fromId) : cleanStr(msg.id, 64, String(fromId));
      if (pid === this.myId) return;
      const prev = this.peers.get(pid);
      const seatRaw = msg.seatIndex;
      const seatIndex = Number.isInteger(seatRaw) && seatRaw >= 0 && seatRaw <= 5 ? seatRaw : null;
      const hasCarPos = typeof msg.carX === 'number' && Number.isFinite(msg.carX) &&
        typeof msg.carZ === 'number' && Number.isFinite(msg.carZ);
      const hasSeat = typeof msg.inCarId === 'string' && msg.inCarId.trim() !== '';
      const cleanState = {
        t: 'state',
        id: pid,
        name: cleanStr(msg.name, 16, 'Bạn chơi'),
        isHost: this.isHost ? false : Boolean(msg.isHost),
        x: clampNum(msg.x, -420, 440, 0),
        y: clampNum(msg.y, -5, 120, 0),
        z: clampNum(msg.z, -420, 420, 0),
        yaw: clampNum(msg.yaw, -100, 100, 0),
        moving: Boolean(msg.moving),
        skin: cleanStr(msg.skin, 20, 'bale'),
        accessory: ALLOWED_ACCESSORIES.has(msg.accessory) ? msg.accessory : 'none',
        inCarId: typeof msg.inCarId === 'string' ? cleanStr(msg.inCarId, 32, null) : null,
        seatIndex,
        interiorId: typeof msg.interiorId === 'string' ? cleanStr(msg.interiorId, 40, null) : null,
        carX: hasCarPos ? clampNum(msg.carX, -420, 440, 0) : null,
        carY: hasCarPos ? clampNum(msg.carY, -5, 120, 0) : null,
        carZ: hasCarPos ? clampNum(msg.carZ, -420, 420, 0) : null,
        carYaw: hasCarPos ? clampNum(msg.carYaw, -100, 100, 0) : null,
        carSpeed: hasCarPos ? clampNum(msg.carSpeed, -100, 100, 0) : 0,
        carColor: cleanHex(msg.carColor),
        boosting: Boolean(msg.boosting),
        drifting: Boolean(msg.drifting),
        // Body pose: one at a time, and none while seated in a vehicle.
        parachute: !hasSeat && Boolean(msg.parachute),
        swimming: !hasSeat && !msg.parachute && Boolean(msg.swimming),
        // V_21: sitting on a chair or napping on a bed inside a room.
        roomPose: !hasSeat && (msg.roomPose === 'sit' || msg.roomPose === 'sleep') ? msg.roomPose : null,
        // V_26: the weapon in hand (the receiver checks it is a real one) and whether they are down.
        wpn: !hasSeat && typeof msg.wpn === 'string' ? cleanStr(msg.wpn, 32, null) : null,
        dead: Boolean(msg.dead),
      };
      this.peers.set(pid, cleanState);
      this.hooks.onRemoteState?.(pid, cleanState);
      if (!prev || prev.name !== cleanState.name) this.hooks.onRoster?.(this.getPlayerList());
      if (this.isHost) this._broadcast(cleanState, fromId);
      return;
    }

    if (msg.t === 'left') {
      if (this.isHost) return;
      const pid = cleanStr(msg.id, 64, '');
      if (!pid) return;
      this.peers.delete(pid);
      this._peerRate.delete(pid);
      this.hooks.onPeerLeft?.(pid);
      this.hooks.onRoster?.(this.getPlayerList());
      return;
    }

    if (msg.t === 'prize') {
      const idx = msg.index;
      if (!Number.isInteger(idx) || idx < 0 || idx > 2) return;
      const pid = this.isHost ? String(fromId) : cleanStr(msg.id, 64, String(fromId));
      const byName = cleanStr(msg.by, 16, 'Bạn chơi');
      const packet = { t: 'prize', id: pid, index: idx, by: byName };
      this.hooks.onPrizeUnlock?.(idx, byName, false);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'emote') {
      const pid = this.isHost ? String(fromId) : cleanStr(msg.id, 64, String(fromId));
      if (!this._allowPeerEvent(pid, 'emote')) return;
      const text = cleanStr(msg.text, 40, '');
      if (!text) return;
      const packet = { t: 'emote', id: pid, text };
      this.hooks.onEmote?.(pid, text);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'confetti') {
      const pid = this.isHost ? String(fromId) : cleanStr(msg.id, 64, String(fromId));
      if (pid === this.myId || !this._allowPeerEvent(pid, 'confetti')) return;
      const packet = {
        t: 'confetti',
        id: pid,
        x: clampNum(msg.x, -420, 440, 0),
        y: clampNum(msg.y, -5, 120, 1),
        z: clampNum(msg.z, -420, 420, 0),
        interiorId: typeof msg.interiorId === 'string' ? cleanStr(msg.interiorId, 40, null) : null,
      };
      this.hooks.onConfetti?.(packet);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'toy') {
      const pid = this.isHost ? String(fromId) : cleanStr(msg.id, 64, String(fromId));
      if (pid === this.myId || !this._allowPeerEvent(pid, 'toy')) return;
      const rawToy = String(msg.toyId || 'confetti');
      const toyId = ALLOWED_TOYS.has(rawToy) ? rawToy : 'confetti';
      const packet = {
        t: 'toy',
        id: pid,
        toyId,
        x: clampNum(msg.x, -420, 440, 0),
        y: clampNum(msg.y, -5, 120, 0),
        z: clampNum(msg.z, -420, 420, 0),
        yaw: clampNum(msg.yaw, -100, 100, 0),
        interiorId: typeof msg.interiorId === 'string' ? cleanStr(msg.interiorId, 40, null) : null,
      };
      this.hooks.onToy?.(packet);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'task') {
      const pid = this.isHost ? String(fromId) : cleanStr(msg.id, 64, String(fromId));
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

    // V_26: combat effects (shots, hits, explosions, deaths). Visuals only: no PvP.
    if (msg.t === 'fx') {
      const pid = this.isHost ? String(fromId) : cleanStr(msg.id, 64, String(fromId));
      if (pid === this.myId) return;
      const fx = cleanFx(msg);
      if (!fx) return;
      const r = fxAllow(this._fxBuckets.get(pid), Date.now() / 1000);
      this._fxBuckets.set(pid, r.bucket);
      if (!r.ok) return;
      const packet = { ...fx, id: pid };
      this.hooks.onFx?.(packet, this.peers.get(pid)?.name || null);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'world') {
      if (this.isHost) return;
      if (typeof msg.timePhase === 'number' && Number.isFinite(msg.timePhase)) {
        this.hooks.onWorldSync?.({ timePhase: ((msg.timePhase % 1) + 1) % 1 });
      }
    }
  }

  _broadcast(payload, exceptId = null) {
    for (const [id, conn] of this.conns.entries()) {
      if (id === exceptId) continue;
      if (conn.open) {
        try { conn.send(payload); } catch { /* ignore transient send error */ }
      }
    }
  }

  /** Broadcast local player state at ~18 Hz (and host world sync at ~4 Hz). */
  tick(dt, localState = {}, hostWorld = null) {
    if (!this.connected) return;
    this.sendTimer += dt;
    if (this.sendTimer >= 0.055) {
      this.sendTimer = 0;
      this._broadcast({
        t: 'state',
        id: this.myId,
        name: this.myName,
        isHost: this.isHost,
        inCarId: null,
        seatIndex: null,
        interiorId: null,
        accessory: 'none',
        carX: null,
        carY: null,
        carZ: null,
        carYaw: null,
        carSpeed: 0,
        carColor: null,
        boosting: false,
        drifting: false,
        parachute: false,
        swimming: false,
        ...localState,
      });
    }
    if (this.isHost && hostWorld) {
      this.worldTimer += dt;
      if (this.worldTimer >= 0.25) {
        this.worldTimer = 0;
        this._broadcast({ t: 'world', ...hostWorld });
      }
    }
  }

  broadcastPrize(index) {
    if (!this.connected) return;
    this._broadcast({ t: 'prize', id: this.myId, index, by: this.myName });
  }

  sendEmote(text) {
    if (!this.connected) return;
    this._broadcast({ t: 'emote', id: this.myId, text });
  }

  sendConfetti(pos = {}) {
    if (!this.connected) return;
    this._broadcast({ t: 'confetti', id: this.myId, ...pos });
  }

  sendToy(toyId, x = 0, z = 0, extra = {}) {
    if (!this.connected) return;
    const payload = (toyId && typeof toyId === 'object')
      ? { t: 'toy', id: this.myId, ...toyId }
      : { t: 'toy', id: this.myId, toyId: String(toyId || 'confetti'), x, z, ...extra };
    this._broadcast(payload);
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
    for (const conn of this.conns.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    this.conns.clear();
    for (const pid of this.peers.keys()) this.hooks.onPeerLeft?.(pid);
    this.peers.clear();
    this._peerRate.clear();
    this._fxBuckets.clear();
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

  _status(msg) {
    this.hooks.onStatus?.(msg);
  }
}
