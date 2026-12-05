// Zero-server P2P WebRTC co-op multiplayer for the 3D Crayon World using vendored PeerJS.
// Star topology: Host opens peer ID `vanngu-3d-<CODE>`, friends join via code or ?room=<CODE> link.
// Syncs players, outfits, accessories, interiors, multi-seat vehicles, nitro/drift states, toys, confetti, tasks, emotes, time-of-day, and shared 3-prize unlocks!

import { normalizeRoomCode, generateRoomCode } from './world3d-logic.js?v=15';

const PEER_PREFIX = 'vanngu-3d-';
let peerJsPromise = null;

function loadPeerJS() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerJsPromise) {
    peerJsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/peerjs.min.js';
      s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('PeerJS missing')));
      s.onerror = () => reject(new Error('Could not load PeerJS'));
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
    this._status(`⏳ Đang tạo phòng ${code}...`);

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
          this._status(`🔴 Lỗi tạo phòng: ${err.type || 'mất mạng'}`);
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
    this._status(`⏳ Đang vào phòng ${code}...`);

    return new Promise((resolve, reject) => {
      const peer = new Peer({ debug: 0 });
      this.peer = peer;

      peer.on('open', (id) => {
        this.myId = id;
        const conn = peer.connect(PEER_PREFIX + code, { reliable: false });
        const timeout = setTimeout(() => {
          if (!this.connected) {
            this._status(`🔴 Không tìm thấy phòng ${code}`);
            reject(new Error('timeout'));
          }
        }, 9000);

        conn.on('open', () => {
          clearTimeout(timeout);
          this.connected = true;
          this.conns.set('host', conn);
          this._status(`🟢 Đã vào phòng ${code}!`);
          this.hooks.onRoster?.(this.getPlayerList());
          resolve(code);
        });

        conn.on('data', (msg) => this._handleMessage('host', msg));
        conn.on('close', () => {
          this._status('⚪ Chủ phòng đã rời đi');
          this.leave();
        });
        conn.on('error', (err) => {
          clearTimeout(timeout);
          this._status(`🔴 Không kết nối được phòng ${code}`);
          reject(err);
        });
      });

      peer.on('error', (err) => {
        if (!this.connected) {
          this._status(`🔴 Lỗi kết nối: ${err.type || 'mất mạng'}`);
          reject(err);
        }
      });
    });
  }

  _attachHostConn(conn) {
    conn.on('open', () => {
      this.conns.set(conn.peer, conn);
      // Send welcome packet with current co-op prize progress & time-of-day!
      const snap = this.hooks.getLocalSnapshot?.();
      if (snap) {
        conn.send({
          t: 'welcome',
          hostId: this.myId,
          prizes: snap.collectedPrizes || [],
          timePhase: snap.timePhase ?? 0.15,
        });
      }
      this.hooks.onRoster?.(this.getPlayerList());
    });

    conn.on('data', (msg) => this._handleMessage(conn.peer, msg));
    conn.on('close', () => {
      this.conns.delete(conn.peer);
      this.peers.delete(conn.peer);
      this.hooks.onPeerLeft?.(conn.peer);
      this._broadcast({ t: 'left', id: conn.peer }, conn.peer);
      this.hooks.onRoster?.(this.getPlayerList());
    });
  }

  _handleMessage(fromId, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'welcome') {
      if (Array.isArray(msg.prizes)) {
        for (const idx of msg.prizes) this.hooks.onPrizeUnlock?.(idx, 'Chủ phòng', true);
      }
      if (typeof msg.timePhase === 'number') this.hooks.onWorldSync?.({ timePhase: msg.timePhase });
      return;
    }

    if (msg.t === 'state') {
      const pid = msg.id || fromId;
      if (pid === this.myId) return;
      const cleanState = {
        ...msg,
        id: pid,
        inCarId: msg.inCarId ?? null,
        seatIndex: Number.isInteger(msg.seatIndex) ? msg.seatIndex : (msg.seatIndex ?? null),
        interiorId: msg.interiorId ?? null,
        accessory: msg.accessory || 'none',
        carX: msg.carX ?? null,
        carY: msg.carY ?? null,
        carZ: msg.carZ ?? null,
        carYaw: msg.carYaw ?? null,
        carSpeed: msg.carSpeed ?? 0,
        carColor: msg.carColor ?? null,
        boosting: !!msg.boosting,
        drifting: !!msg.drifting,
      };
      const isNew = !this.peers.has(pid);
      this.peers.set(pid, cleanState);
      this.hooks.onRemoteState?.(pid, cleanState);
      if (isNew) this.hooks.onRoster?.(this.getPlayerList());
      if (this.isHost) this._broadcast(cleanState, fromId);
      return;
    }

    if (msg.t === 'left') {
      this.peers.delete(msg.id);
      this.hooks.onPeerLeft?.(msg.id);
      this.hooks.onRoster?.(this.getPlayerList());
      return;
    }

    if (msg.t === 'prize') {
      this.hooks.onPrizeUnlock?.(msg.index, msg.by || 'Bạn chơi', false);
      if (this.isHost) this._broadcast(msg, fromId);
      return;
    }

    if (msg.t === 'emote') {
      this.hooks.onEmote?.(msg.id || fromId, msg.text);
      if (this.isHost) this._broadcast(msg, fromId);
      return;
    }

    if (msg.t === 'confetti') {
      const pid = msg.id || fromId;
      if (pid && pid === this.myId) return;
      const packet = { ...msg, id: pid };
      this.hooks.onConfetti?.(packet);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'toy') {
      const pid = msg.id || fromId;
      if (pid && pid === this.myId) return;
      const packet = {
        ...msg,
        id: pid,
        toyId: String(msg.toyId || 'confetti'),
        x: typeof msg.x === 'number' ? msg.x : 0,
        y: typeof msg.y === 'number' ? msg.y : 0,
        z: typeof msg.z === 'number' ? msg.z : 0,
      };
      this.hooks.onToy?.(packet);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'task') {
      const pid = msg.id || fromId;
      if (pid && pid === this.myId) return;
      const packet = { ...msg, id: pid, by: msg.by || 'Bạn chơi' };
      this.hooks.onRemoteTask?.(packet);
      if (this.isHost) this._broadcast(packet, fromId);
      return;
    }

    if (msg.t === 'world') {
      this.hooks.onWorldSync?.(msg);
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
    this._broadcast({ t: 'prize', index, by: this.myName });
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

  broadcastTaskDone(summary) {
    if (!this.connected) return;
    this._broadcast({ t: 'task', id: this.myId, by: this.myName, summary });
  }

  leave() {
    for (const conn of this.conns.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    this.conns.clear();
    for (const pid of this.peers.keys()) this.hooks.onPeerLeft?.(pid);
    this.peers.clear();
    if (this.peer) {
      try { this.peer.destroy(); } catch { /* ignore */ }
      this.peer = null;
    }
    this.connected = false;
    this.isHost = false;
    this.roomCode = '';
    this.hooks.onRoster?.([]);
    this._status('⚪ Chơi một mình (Chưa vào phòng)');
  }

  _status(msg) {
    this.hooks.onStatus?.(msg);
  }
}
