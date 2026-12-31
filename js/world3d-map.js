// V_121 (out of world3d.js): the small map and the big one. `_base` draws the streets once and keeps the picture,
// `draw` adds what moves. Distances and shapes: world3d-gps-logic.js.
import * as audio from './audio.js?v=137';
import { STOPS as BUS_STOPS_AT } from './world3d-bus-logic.js?v=137';
import { CHALLENGES, starsFor } from './world3d-challenge-logic.js?v=137';
import { roadSegments } from './world3d-city-logic.js?v=137';
import { MAP_FRAME, NAV_COLORS, RADAR, clampBlip, mapToWorld, mapView, pinTap } from './world3d-gps-logic.js?v=137';
import { BUILDINGS, BUILDING_BY_ID, DISTRICTS, WORLD, goalBearingDeg, isPrizeUnlocked, pickGoal } from './world3d-logic.js?v=137';
import { REGION_BEACONS, getRegionTheme } from './world3d-regions-logic.js?v=137';
import { VIETNAM_KARSTS } from './world3d-vietnam-logic.js?v=137';


export class CityMap {
  constructor(world) {
    this.w = world;
    this._mapBaseCache = null;
  }

  setFull(canvas) {
    const { w } = this;
    w.fullMapCanvas = canvas;
    if (canvas) this.draw(canvas);
  }

  /** V_43: a tap on a map canvas `W` pixels wide at (px, py): set the pin there, or clear it. */
  tap(px, py, W) {
    const { w } = this;
    const p = mapToWorld(px, py, W);
    const next = pinTap(w.pin, p.x, p.z);
    w.setPin(next);
    audio.play(next ? 'pop' : 'door');
    w.cb.onToast?.(next ? '📍 Đã ghim điểm đến: đi theo đường tím trên bản đồ' : '📍 Đã gỡ ghim');
    w.mp?.sendPin?.(next);
    return next;
  }

  goal(refPos) {
    const { w } = this;
    if (w.activeDoorBuilding || w.activeRide || w.photoMode) return null;
    const gate = w.party.nextGate() || w.roads.nextGate() || w.challenges.nextGate();
    if ((w.party.on || w.range?.on) && !gate) return null; // V_98: in a game nothing else asks for your eyes
    const goal = gate
      ? { kind: 'trial', emoji: '⏱️', x: gate.x, z: gate.z }
      : w.pin || w._ringPlace
      ? { kind: 'pin', emoji: '📍', x: (w.pin || w._ringPlace).x, z: (w.pin || w._ringPlace).z }
      : w._jobGoal()
      ? { kind: 'task', emoji: '🚏', ...w._jobGoal() }
      : pickGoal(w.prizes, w.taskState.activeTask, refPos.x, refPos.z);
    if (!goal) return null;
    const dx = goal.x - refPos.x;
    const dz = goal.z - refPos.z;
    return {
      kind: goal.kind,
      emoji: goal.emoji,
      dist: Math.round(Math.hypot(dx, dz)),
      bearing: Math.round(goalBearingDeg(dx, dz, w.cameraYaw)),
    };
  }

  _base(W, H) {
    if (!this._mapBaseCache) this._mapBaseCache = new Map();
    const key = `${W}x${H}`;
    if (this._mapBaseCache.has(key)) return this._mapBaseCache.get(key);

    const base = document.createElement('canvas');
    base.width = W;
    base.height = H;
    const g = base.getContext('2d');
    const scale = W / MAP_FRAME.span;
    const mx = (wx) => (wx + MAP_FRAME.ox) * scale;
    const mz = (wz) => (wz + MAP_FRAME.oz) * scale;

    // Ocean base
    g.fillStyle = '#56ccf2';
    g.fillRect(0, 0, W, H);

    // Mainland Grass
    g.fillStyle = '#9be077';
    g.fillRect(mx(WORLD.minX), mz(WORLD.minZ), (WORLD.beachStartX - WORLD.minX) * scale, (WORLD.maxZ - WORLD.minZ) * scale);

    // V_67: Subtle regional biome tint & dashed sector border for all 16 districts
    g.save();
    g.setLineDash([Math.max(3, 6 * scale), Math.max(2, 4 * scale)]);
    g.lineWidth = Math.max(1.0, 1.5 * scale);
    for (const d of DISTRICTS) {
      const rt = getRegionTheme(d.id);
      g.fillStyle = rt.mapFill;
      g.fillRect(mx(d.minX), mz(d.minZ), (d.maxX - d.minX) * scale, (d.maxZ - d.minZ) * scale);
      g.strokeStyle = rt.mapBorder;
      g.strokeRect(mx(d.minX), mz(d.minZ), (d.maxX - d.minX) * scale, (d.maxZ - d.minZ) * scale);
    }
    g.restore();

    // Đồi Hoàng Hôn (West)
    g.fillStyle = '#7ec85c';
    g.fillRect(mx(WORLD.sunsetHills.minX), mz(WORLD.sunsetHills.minZ), (WORLD.sunsetHills.maxX - WORLD.sunsetHills.minX) * scale, (WORLD.sunsetHills.maxZ - WORLD.sunsetHills.minZ) * scale);

    // Đầm Lầy Cá Sấu Xanh (SW)
    g.fillStyle = '#4ea885';
    g.fillRect(mx(WORLD.swamp.minX), mz(WORLD.swamp.minZ), (WORLD.swamp.maxX - WORLD.swamp.minX) * scale, (WORLD.swamp.maxZ - WORLD.swamp.minZ) * scale);

    // Công Viên Nhào Lộn (NW)
    g.fillStyle = '#68646e';
    g.fillRect(mx(WORLD.stuntPark.minX), mz(WORLD.stuntPark.minZ), (WORLD.stuntPark.maxX - WORLD.stuntPark.minX) * scale, (WORLD.stuntPark.maxZ - WORLD.stuntPark.minZ) * scale);

    // Đường Băng Meo Air (North)
    g.fillStyle = '#4a4850';
    g.fillRect(mx(WORLD.airport.minX), mz(WORLD.airport.minZ), (WORLD.airport.maxX - WORLD.airport.minX) * scale, (WORLD.airport.maxZ - WORLD.airport.minZ) * scale);

    // Bãi Biển Mèo Vàng
    g.fillStyle = '#ffe28a';
    g.fillRect(mx(WORLD.beachStartX), mz(WORLD.minZ), (WORLD.oceanStartX - WORLD.beachStartX) * scale, (WORLD.maxZ - WORLD.minZ) * scale);

    // Bến Tàu Giải Trí
    g.fillStyle = '#f2b5d4';
    g.fillRect(mx(WORLD.amusementPier.minX), mz(WORLD.amusementPier.minZ), (WORLD.amusementPier.maxX - WORLD.amusementPier.minX) * scale, (WORLD.amusementPier.maxZ - WORLD.amusementPier.minZ) * scale);

    // Cầu Gỗ, Đảo Đôi Mèo Con + Cầu Treo
    g.fillStyle = '#d49a6a';
    g.fillRect(mx(WORLD.pier.minX), mz(WORLD.pier.minZ), (WORLD.pier.maxX - WORLD.pier.minX) * scale, (WORLD.pier.maxZ - WORLD.pier.minZ) * scale);

    g.fillStyle = '#ffe599';
    g.fillRect(mx(WORLD.keysNorth.minX), mz(WORLD.keysNorth.minZ), (WORLD.keysNorth.maxX - WORLD.keysNorth.minX) * scale, (WORLD.keysNorth.maxZ - WORLD.keysNorth.minZ) * scale);
    g.fillRect(mx(WORLD.keysSouth.minX), mz(WORLD.keysSouth.minZ), (WORLD.keysSouth.maxX - WORLD.keysSouth.minX) * scale, (WORLD.keysSouth.maxZ - WORLD.keysSouth.minZ) * scale);
    g.fillStyle = '#9be077';
    g.fillRect(mx(WORLD.keysNorth.minX + 8), mz(WORLD.keysNorth.minZ + 8), (WORLD.keysNorth.maxX - WORLD.keysNorth.minX - 16) * scale, (WORLD.keysNorth.maxZ - WORLD.keysNorth.minZ - 16) * scale);
    g.fillRect(mx(WORLD.keysSouth.minX + 8), mz(WORLD.keysSouth.minZ + 8), (WORLD.keysSouth.maxX - WORLD.keysSouth.minX - 16) * scale, (WORLD.keysSouth.maxZ - WORLD.keysSouth.minZ - 16) * scale);

    g.fillStyle = '#ff7eb6';
    g.fillRect(mx(WORLD.keysBridge.minX), mz(WORLD.keysBridge.minZ), (WORLD.keysBridge.maxX - WORLD.keysBridge.minX) * scale, (WORLD.keysBridge.maxZ - WORLD.keysBridge.minZ) * scale);

    // Cảng Mèowami + Du Thuyền Meo
    g.fillStyle = '#c9c5bc';
    g.fillRect(mx(WORLD.portPier.minX), mz(WORLD.portPier.minZ), (WORLD.portPier.maxX - WORLD.portPier.minX) * scale, (WORLD.portPier.maxZ - WORLD.portPier.minZ) * scale);
    g.fillStyle = '#fbf7ec';
    g.fillRect(mx(316), mz(161), 16 * scale, 44 * scale);

    // V_64: Hồ Hoàn Kiếm, Đảo Ngọc Sơn, Tháp Rùa, Cầu Thê Húc & Sông Hoài
    g.fillStyle = '#2f9e84';
    g.fillRect(mx(WORLD.hoanKiemLake.minX), mz(WORLD.hoanKiemLake.minZ), (WORLD.hoanKiemLake.maxX - WORLD.hoanKiemLake.minX) * scale, (WORLD.hoanKiemLake.maxZ - WORLD.hoanKiemLake.minZ) * scale);
    g.fillStyle = '#7ec85c';
    g.fillRect(mx(-204), mz(376), 28 * scale, 32 * scale);
    g.fillRect(mx(-242), mz(388), 20 * scale, 20 * scale);
    g.fillStyle = '#e03a2e';
    g.fillRect(mx(-178), mz(389), 30 * scale, 6 * scale);
    g.fillStyle = '#d4b986';
    g.fillRect(mx(-236), mz(394), 8 * scale, 8 * scale);
    // Chùa Một Cột + Khuê Văn Các
    g.fillStyle = '#46b8b0';
    g.fillRect(mx(-285), mz(491), 26 * scale, 26 * scale);
    g.fillStyle = '#c9342b';
    g.fillRect(mx(-277), mz(499), 10 * scale, 10 * scale);
    g.fillStyle = '#d8ccb8';
    g.fillRect(mx(-192), mz(487), 48 * scale, 46 * scale);
    g.fillStyle = '#d43428';
    g.fillRect(mx(-173), mz(499), 10 * scale, 10 * scale);
    // Ngọ Môn Huế & Sông Hoài Hội An
    g.fillStyle = '#b55343';
    g.fillRect(mx(-78), mz(382), 44 * scale, 20 * scale);
    g.fillStyle = '#f1c40f';
    g.fillRect(mx(-64), mz(387), 16 * scale, 10 * scale);
    g.fillStyle = '#2b8fa8';
    g.fillRect(mx(-95), mz(497), 78 * scale, 14 * scale);
    g.fillStyle = '#a84232';
    g.fillRect(mx(-60), mz(491), 8 * scale, 26 * scale);
    // Chợ Bến Thành, Landmark 81, Nhà Thờ Đức Bà, Tháp Bitexco
    g.fillStyle = '#f5dca0';
    g.fillRect(mx(36), mz(378), 40 * scale, 28 * scale);
    g.fillStyle = '#5ba4d9';
    g.fillRect(mx(43), mz(495), 26 * scale, 26 * scale);
    g.fillStyle = '#b84432';
    g.fillRect(mx(129), mz(375), 22 * scale, 34 * scale);
    g.fillStyle = '#4f9fe0';
    g.fillRect(mx(132), mz(496), 16 * scale, 16 * scale);
    g.fillStyle = '#ffe14d';
    g.beginPath();
    g.arc(mx(128), mz(504), 8 * scale, 0, Math.PI * 2);
    g.fill();
    // V_66: Viền tường bao quần thể di tích trên bản đồ (Hoàng Thành Huế, Văn Miếu, Chùa Một Cột, Công Trường Đức Bà)
    g.save();
    g.lineWidth = Math.max(1.2, 1.4 * scale);
    g.strokeStyle = '#9e2620';
    g.strokeRect(mx(-83.5), mz(353.5), 55 * scale, 79 * scale);
    g.strokeStyle = '#b54534';
    g.strokeRect(mx(-195.5), mz(481.5), 54 * scale, 58 * scale);
    g.strokeStyle = '#a86b3a';
    g.strokeRect(mx(-291), mz(483.5), 40 * scale, 44 * scale);
    g.strokeStyle = '#4c494d';
    g.strokeRect(mx(124.5), mz(353), 31 * scale, 78 * scale);
    g.restore();
    // Cầu Vàng, Đảo Hạ Long, Cầu Tàu & Hòn Trống Mái / núi đá vôi
    g.fillStyle = '#ffd84a';
    g.fillRect(mx(WORLD.goldenBridge.minX), mz(WORLD.goldenBridge.minZ + 2), (WORLD.goldenBridge.maxX - WORLD.goldenBridge.minX) * scale, 12 * scale);
    g.fillStyle = '#ffe599';
    g.fillRect(mx(WORLD.haLongIsland.minX), mz(WORLD.haLongIsland.minZ), (WORLD.haLongIsland.maxX - WORLD.haLongIsland.minX) * scale, (WORLD.haLongIsland.maxZ - WORLD.haLongIsland.minZ) * scale);
    g.fillStyle = '#84d168';
    g.fillRect(mx(WORLD.haLongIsland.minX + 7), mz(WORLD.haLongIsland.minZ + 7), (WORLD.haLongIsland.maxX - WORLD.haLongIsland.minX - 14) * scale, (WORLD.haLongIsland.maxZ - WORLD.haLongIsland.minZ - 14) * scale);
    g.fillStyle = '#b57b45';
    g.fillRect(mx(WORLD.haLongDock.minX), mz(WORLD.haLongDock.minZ), (WORLD.haLongDock.maxX - WORLD.haLongDock.minX) * scale, (WORLD.haLongDock.maxZ - WORLD.haLongDock.minZ) * scale);
    g.fillStyle = '#4ca852';
    for (const k of VIETNAM_KARSTS) {
      g.beginPath();
      g.arc(mx(k.x), mz(k.z), k.r * scale, 0, Math.PI * 2);
      g.fill();
    }

    // V_137: Tây Bắc (Mù Cang Chải, Bản Cát Cát, Fansipan), Đà Lạt, Miền Tây & Phú Quốc
    // Mù Cang Chải stepped rice terraces
    g.fillStyle = '#92d65e';
    g.fillRect(mx(-282), mz(588), 80 * scale, 56 * scale);
    g.fillStyle = '#cbe068';
    g.fillRect(mx(-250), mz(592), 28 * scale, 48 * scale);
    g.fillStyle = '#e5cf5e';
    g.fillRect(mx(-282), mz(596), 26 * scale, 40 * scale);
    // Fansipan mountain peak & stairway
    g.fillStyle = '#6c7c73';
    g.fillRect(mx(-282), mz(708), 80 * scale, 80 * scale);
    g.fillStyle = '#d8e0d8';
    g.fillRect(mx(-236), mz(740), 52 * scale, 16 * scale);
    g.fillStyle = '#f2ede0';
    g.fillRect(mx(-268), mz(732), 32 * scale, 32 * scale);
    // Quảng Trường Lâm Viên Đà Lạt (Artichoke green + Sunflower yellow)
    g.fillStyle = '#e8e2d8';
    g.fillRect(mx(-92), mz(598), 72 * scale, 50 * scale);
    g.fillStyle = '#2fa875';
    g.beginPath(); g.arc(mx(-76), mz(616), 8 * scale, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd12e';
    g.beginPath(); g.arc(mx(-36), mz(616), 8 * scale, 0, Math.PI * 2); g.fill();
    // Ga Đà Lạt 1938
    g.fillStyle = '#e8dec8';
    g.fillRect(mx(-86), mz(696), 60 * scale, 64 * scale);
    g.fillStyle = '#e0b84c';
    g.fillRect(mx(-74), mz(712), 36 * scale, 18 * scale);
    g.fillStyle = '#4c494d';
    g.fillRect(mx(-78), mz(746), 44 * scale, 4 * scale);
    // Sông Hậu (Chợ Nổi Cái Răng), Bến Ninh Kiều & Cầu Đi Bộ
    g.fillStyle = '#3c9e9a';
    g.fillRect(mx(WORLD.mekongRiver.minX), mz(WORLD.mekongRiver.minZ), (WORLD.mekongRiver.maxX - WORLD.mekongRiver.minX) * scale, (WORLD.mekongRiver.maxZ - WORLD.mekongRiver.minZ) * scale);
    g.fillStyle = '#b57b45';
    g.fillRect(mx(24), mz(578), 64 * scale, 12 * scale);
    g.fillStyle = '#fbf7ec';
    g.fillRect(mx(52), mz(588), 8 * scale, 60 * scale);
    // Rừng Tràm Trà Sư & cầu tre
    g.fillStyle = '#3ea861';
    g.fillRect(mx(WORLD.traSuCanal.minX), mz(WORLD.traSuCanal.minZ), (WORLD.traSuCanal.maxX - WORLD.traSuCanal.minX) * scale, (WORLD.traSuCanal.maxZ - WORLD.traSuCanal.minZ) * scale);
    g.fillStyle = '#d4a65a';
    g.fillRect(mx(50), mz(698), 12 * scale, 72 * scale);
    g.fillRect(mx(44), mz(724), 24 * scale, 20 * scale);
    // Cầu Hôn Phú Quốc, Đảo Ngọc, Cầu Bãi Sao, Đảo Bãi Sao & Cầu Tàu
    g.fillStyle = '#ff9468';
    g.fillRect(mx(WORLD.kissBridge.minX), mz(WORLD.kissBridge.minZ), (WORLD.kissBridge.maxX - WORLD.kissBridge.minX) * scale, (WORLD.kissBridge.maxZ - WORLD.kissBridge.minZ) * scale);
    g.fillStyle = '#ffe599';
    g.fillRect(mx(WORLD.phuQuocIsland.minX), mz(WORLD.phuQuocIsland.minZ), (WORLD.phuQuocIsland.maxX - WORLD.phuQuocIsland.minX) * scale, (WORLD.phuQuocIsland.maxZ - WORLD.phuQuocIsland.minZ) * scale);
    g.fillStyle = '#f2c89b';
    g.fillRect(mx(WORLD.phuQuocIsland.minX + 6), mz(WORLD.phuQuocIsland.minZ + 6), (WORLD.phuQuocIsland.maxX - WORLD.phuQuocIsland.minX - 12) * scale, (WORLD.phuQuocIsland.maxZ - WORLD.phuQuocIsland.minZ - 12) * scale);
    g.fillStyle = '#c44b36';
    g.fillRect(mx(319), mz(599), 10 * scale, 10 * scale);
    g.fillStyle = '#d49a6a';
    g.fillRect(mx(WORLD.phuQuocSouthBridge.minX), mz(WORLD.phuQuocSouthBridge.minZ), (WORLD.phuQuocSouthBridge.maxX - WORLD.phuQuocSouthBridge.minX) * scale, (WORLD.phuQuocSouthBridge.maxZ - WORLD.phuQuocSouthBridge.minZ) * scale);
    g.fillStyle = '#fff3d4';
    g.fillRect(mx(WORLD.baiSaoIsland.minX), mz(WORLD.baiSaoIsland.minZ), (WORLD.baiSaoIsland.maxX - WORLD.baiSaoIsland.minX) * scale, (WORLD.baiSaoIsland.maxZ - WORLD.baiSaoIsland.minZ) * scale);
    g.fillStyle = '#8ad67a';
    g.fillRect(mx(WORLD.baiSaoIsland.minX + 8), mz(WORLD.baiSaoIsland.minZ + 8), (WORLD.baiSaoIsland.maxX - WORLD.baiSaoIsland.minX - 16) * scale, (WORLD.baiSaoIsland.maxZ - WORLD.baiSaoIsland.minZ - 16) * scale);
    g.fillStyle = '#c44b36';
    g.fillRect(mx(318), mz(740), 18 * scale, 16 * scale);
    g.fillStyle = '#b57b45';
    g.fillRect(mx(WORLD.phuQuocDock.minX), mz(WORLD.phuQuocDock.minZ), (WORLD.phuQuocDock.maxX - WORLD.phuQuocDock.minX) * scale, (WORLD.phuQuocDock.maxZ - WORLD.phuQuocDock.minZ) * scale);
    // Viền tường bao mới (Bản Cát Cát, Lâm Viên, Ga Đà Lạt)
    g.save();
    g.lineWidth = Math.max(1.1, 1.3 * scale);
    g.strokeStyle = '#5c6b5e';
    g.strokeRect(mx(-190), mz(582), 32 * scale, 68 * scale);
    g.strokeStyle = '#b8427d';
    g.strokeRect(mx(-92), mz(598), 72 * scale, 50 * scale);
    g.strokeStyle = '#8f5a2e';
    g.strokeRect(mx(-86), mz(696), 60 * scale, 64 * scale);
    g.restore();

    // Sân Vận Động Mèowami
    g.fillStyle = '#59c959';
    g.fillRect(mx(39), mz(169), 34 * scale, 22 * scale);

    // Roads (single source of truth: roadSegments(WORLD))
    g.fillStyle = '#6b6770';
    for (const seg of roadSegments(WORLD)) {
      if (seg.axis === 'x') {
        g.fillRect(mx(seg.at - 8), mz(seg.min), 16 * scale, (seg.max - seg.min) * scale);
      } else {
        g.fillRect(mx(seg.min), mz(seg.at - 8), (seg.max - seg.min) * scale, 16 * scale);
      }
    }

    // All 216 Buildings (walk-in enterable highlighted in gold!)
    for (const b of BUILDINGS) {
      g.fillStyle = b.color;
      g.strokeStyle = b.enterable ? '#ffe14d' : '#26221f';
      g.lineWidth = b.enterable ? 1.6 : 0.7;
      const x = mx(b.x - b.w / 2);
      const z = mz(b.z - b.d / 2);
      g.fillRect(x, z, b.w * scale, b.d * scale);
      g.strokeRect(x, z, b.w * scale, b.d * scale);
    }

    this._mapBaseCache.set(key, base);
    return base;
  }

  draw(targetCanvas) {
    const { w } = this;
    if (!targetCanvas) return;
    const g = targetCanvas.getContext('2d');
    if (!g) return;
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    // V_43: the minimap is a radar centred on the player; the full map shows the whole world.
    const pos = w.activeDoorBuilding && w.exteriorReturnPos ? w.exteriorReturnPos : w.player;
    const radar = targetCanvas === w.minimap;
    const view = mapView(W, H, radar ? RADAR.zoom : 1, pos.x, pos.z);
    const mx = (wx) => (wx + MAP_FRAME.ox) * view.k + view.offX;
    const mz = (wz) => (wz + MAP_FRAME.oz) * view.k + view.offY;
    // Blips for goals and friends stay on the radar's rim when they are off it.
    const blip = (wx, wz) => (radar ? clampBlip(mx(wx), mz(wz), W, H) : { x: mx(wx), y: mz(wz), clamped: false });
    const dot = radar ? 1.35 : 1;

    g.clearRect(0, 0, W, H);
    g.fillStyle = '#56ccf2';
    g.fillRect(0, 0, W, H);
    g.drawImage(this._base(Math.round(W * view.zoom), Math.round(H * view.zoom)), view.offX, view.offY);

    // 18 Vehicles
    g.strokeStyle = '#26221f';
    g.lineWidth = 0.8;
    for (const c of w.cars) {
      // V_79: every marker has its own shape, so nobody needs the colours. Police: square. Aircraft: triangle.
      g.fillStyle = c.kind === 'plane' || c.kind === 'heli' ? '#ffe14d' : c.kind === 'boat' ? '#ff5d73' : c.police ? '#2288ff' : '#ffffff';
      const cx = mx(c.x);
      const cy = mz(c.z);
      const cr = 2.1 * dot;
      g.beginPath();
      if (c.police && c.kind === 'car') g.rect(cx - cr, cy - cr, cr * 2, cr * 2);
      else if (c.kind === 'plane' || c.kind === 'heli') { g.moveTo(cx, cy - cr * 1.5); g.lineTo(cx + cr * 1.3, cy + cr); g.lineTo(cx - cr * 1.3, cy + cr); g.closePath(); } else g.arc(cx, cy, cr, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Remote Co-Op Friends (map indoor peers to their building exterior position!)
    for (const rp of w.remotePlayers.values()) {
      if (w.party.hides(rp.id)) continue; // V_98: no peeking at the map
      const b = rp.interiorId ? BUILDING_BY_ID.get(rp.interiorId.split('#')[0]) : null;
      const rx = b ? b.x : rp.x;
      const rz = b ? b.z : rp.z;
      g.fillStyle = '#4df5ff';
      g.beginPath();
      const fb = blip(rx, rz);
      g.arc(fb.x, fb.y, 3.6 * dot, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Uncollected Prizes
    const pulse = 4.2 + Math.sin(w.elapsed * 6) * 1.2;
    for (const p of w.prizes) {
      if (p.collected) continue;
      const unlocked = isPrizeUnlocked(p, w.prizes);
      g.fillStyle = unlocked ? p.beaconColor : '#b5b0a8';
      g.beginPath();
      const pb = blip(p.x, p.z);
      // V_79: a gift box: a square with a ribbon.
      const ps = (unlocked ? pulse : 3.2) * dot * 0.95;
      g.rect(pb.x - ps, pb.y - ps, ps * 2, ps * 2);
      g.fill();
      g.strokeStyle = '#26221f';
      g.lineWidth = 1.4;
      g.moveTo(pb.x, pb.y - ps); g.lineTo(pb.x, pb.y + ps);
      g.moveTo(pb.x - ps, pb.y); g.lineTo(pb.x + ps, pb.y);
      g.stroke();
    }

    // Active Dynamic Street Event (Pulsing Gold/Pink Marker!)
    const activeEvt = w.streetEventState?.activeEvent;
    if (activeEvt) {
      const ePulse = 5.0 + Math.sin(w.elapsed * 9) * 1.8;
      g.strokeStyle = '#ff4fd8';
      g.lineWidth = 2.0;
      const eb = blip(activeEvt.x, activeEvt.z);
      g.beginPath();
      // V_79: a burst with eight points (the task keeps the ring).
      for (let i = 0; i < 16; i++) {
        const er = ePulse * dot * (i % 2 ? 0.55 : 1.15);
        const ea = (i / 16) * Math.PI * 2;
        if (i) g.lineTo(eb.x + Math.cos(ea) * er, eb.y + Math.sin(ea) * er); else g.moveTo(eb.x + er, eb.y);
      }
      g.closePath();
      g.fillStyle = '#ffe14d';
      g.fill();
      g.stroke();
    }

    // Active Task Target (Pulsing Cyan Marker!)
    const activeTarget = w.taskState.activeTask?.target;
    if (activeTarget) {
      const tPulse = 4.6 + Math.sin(w.elapsed * 8) * 1.6;
      g.strokeStyle = '#00f5ff';
      g.lineWidth = 2.0;
      const tb = blip(activeTarget.x, activeTarget.z);
      g.beginPath();
      g.arc(tb.x, tb.y, tPulse * dot, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#00f5ff';
      g.beginPath();
      g.arc(tb.x, tb.y, 2.3 * dot, 0, Math.PI * 2);
      g.fill();
    }

    // V_43: GPS route to the goal (V_48: pin, task or prize, by colour), then the pin itself.
    const route = w._pinRoute?.points;
    if (route && route.length > 1) {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const lw = Math.max(2.6, W / 60);
      for (const [col, wdt] of [['#26221f', lw + 2.4], [NAV_COLORS[w._pinRoute.kind] || NAV_COLORS.pin, lw]]) {
        g.strokeStyle = col;
        g.lineWidth = wdt;
        g.beginPath();
        route.forEach((p, i) => (i ? g.lineTo(mx(p.x), mz(p.z)) : g.moveTo(mx(p.x), mz(p.z))));
        g.stroke();
      }
      g.restore();
    }
    if (w.pin) {
      const r = Math.max(3.5, W / 40) * (radar ? 1.3 : 1);
      // The pin's head sits above its point: keep the whole teardrop inside the radar.
      const pp = radar ? clampBlip(mx(w.pin.x), mz(w.pin.z) + r * 1.6, W, H, r * 1.6 + 4) : { x: mx(w.pin.x), y: mz(w.pin.z) + r * 1.6 };
      pp.y -= r * 1.6;
      g.fillStyle = '#b45cff';
      g.strokeStyle = '#26221f';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(pp.x, pp.y);
      g.arc(pp.x, pp.y - r * 1.6, r, Math.PI * 0.8, Math.PI * 0.2);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(pp.x, pp.y - r * 1.6, r * 0.4, 0, Math.PI * 2);
      g.fill();
    }

    // V_67: All 16 Waypoint / Protocol Beacons (diamond markers) + full-map region sector labels
    if (!radar) {
      g.save();
      g.setLineDash([4, 3]);
      g.lineWidth = 1.1;
      g.font = 'bold 10px Pangolin, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const d of DISTRICTS) {
        const rt = getRegionTheme(d.id);
        const rx = mx(d.minX);
        const rz = mz(d.minZ);
        const rw = (d.maxX - d.minX) * view.k;
        const rh = (d.maxZ - d.minZ) * view.k;
        g.strokeStyle = rt.mapBorder;
        g.strokeRect(rx, rz, rw, rh);
        const label = `${d.icon} ${rt.code}`;
        const lx = rx + rw * 0.5;
        const ly = rz + Math.min(12, rh * 0.22);
        g.lineWidth = 2.6;
        g.lineJoin = 'round';
        g.miterLimit = 2;
        g.strokeStyle = 'rgba(251, 247, 236, 0.92)';
        g.setLineDash([]);
        g.strokeText(label, lx, ly);
        g.fillStyle = rt.badgeFg;
        g.fillText(label, lx, ly);
        g.setLineDash([4, 3]);
        g.lineWidth = 1.1;
      }
      g.restore();
    }
    // V_80: bus stops on the full map.
    if (!radar) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '11px sans-serif';
      for (const st of BUS_STOPS_AT) g.fillText('🚏', mx(st.side.x), mz(st.side.z));
    }
    // V_83: smash boards of the districts you know: a hollow board to find, a filled one with a cross when smashed.
    if (!radar) {
      g.lineWidth = 1.4;
      g.strokeStyle = '#26221f';
      for (const b of w.boards.marks()) {
        const [x, y] = [mx(b.x), mz(b.z)];
        g.fillStyle = b.found ? '#b9874a' : '#fff3c4';
        g.fillRect(x - 4, y - 3, 8, 6);
        g.strokeRect(x - 4, y - 3, 8, 6);
        if (b.found) { g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x + 4, y + 3); g.moveTo(x + 4, y - 3); g.lineTo(x - 4, y + 3); g.stroke(); }
      }
    }
    // V_96: the festival's square, and the presents that still wait on a roof.
    const fair = !radar && (w.festival.marks() || w.tet.marks());
    if (fair) {
      g.font = '10px sans-serif';
      for (const q of fair.gifts) g.fillText('🎁', mx(q.x), mz(q.z));
      g.font = '20px sans-serif';
      g.fillText(fair.icon, mx(fair.area.x), mz(fair.area.z));
    }
    // V_77: star courses: a star at each start, gold once it has a star.
    if (!radar) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 15px Pangolin, sans-serif';
      g.lineWidth = 3;
      g.strokeStyle = '#26221f';
      for (const c of CHALLENGES) {
        const won = starsFor(c, w.challenges.best.get(c.id)) > 0;
        g.fillStyle = won ? '#ffd84a' : '#ffffff';
        g.strokeText(won ? '★' : '☆', mx(c.x), mz(c.z));
        g.fillText(won ? '★' : '☆', mx(c.x), mz(c.z));
      }
    }
    for (const b of REGION_BEACONS) {
      const rt = getRegionTheme(b.district);
      const on = w.unlockedBeacons.has(b.id);
      const bb = blip(b.x, b.z);
      const sz = (radar ? 4.2 : 4.8) * (on ? 1.15 : 0.92);
      g.save();
      g.translate(bb.x, bb.y);
      g.beginPath();
      g.moveTo(0, -sz);
      g.lineTo(sz * 0.78, 0);
      g.lineTo(0, sz);
      g.lineTo(-sz * 0.78, 0);
      g.closePath();
      g.fillStyle = on ? rt.accent : '#eef2f6';
      g.fill();
      g.lineWidth = on ? 1.5 : 1.1;
      g.strokeStyle = '#26221f';
      g.stroke();
      if (on) { g.fillStyle = '#26221f'; g.beginPath(); g.arc(0, 0, sz * 0.28, 0, Math.PI * 2); g.fill(); } // V_79: connected has a dot
      g.restore();
    }

    // Local Player Arrow
    g.save();
    g.translate(mx(pos.x), mz(pos.z));
    g.rotate(-pos.yaw);
    if (radar) g.scale(1.6, 1.6);
    g.fillStyle = '#e5322d';
    g.strokeStyle = '#26221f';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 5.5);
    g.lineTo(-3.8, -3.8);
    g.lineTo(3.8, -3.8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}
