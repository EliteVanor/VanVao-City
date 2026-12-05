// 3D Kid/Crayon Open World ("Thành Phố Mèowami — Mèowami City 3D").
// Features: 705m x 620m across 12 Mèowami districts (Bãi Biển Mèo Vàng + Bến Giải Trí + Tàu Lượn,
// Đảo Đôi Mèo Con + Cầu Treo, Cảng Mèowami + Du Thuyền Meo, Sân Bay Meo Air + Bảng Hiệu Đồi,
// Đầm Lầy Cá Sấu Xanh, Đồi Hoàng Hôn + Đài Thiên Văn, Phố Đêm Đèn Lồng, Khu Đại Học + Sân Vận Động,
// Sân Đua & Công Viên Nhào Lộn, Phố Sắc Màu Bút Sáp, Trung Tâm Mèowami),
// 58 interactable buildings (12 walk-in shops + 46 door-enterable 3D interior rooms),
// 18 multi-seat vehicles (2–6 seats with co-op friends & street NPC passengers + confetti),
// endless post-3-prize randomized Mèowami tasks, Day/Sunset/Night cycle, and full P2P Co-Op multiplayer!

import * as THREE from '../vendor/three.module.min.js';
import { SKINS } from './bodies.js';
import { loadJSON, saveJSON } from './storage.js';
import {
  WORLD, BUILDINGS, SHOPS, HOTEL_PLATFORMS, STUNT_RAMPS, VEHICLE_SPECS, PLAYER_RULES,
  getDistrictAt, stepPlayer, stepVehicle, findNearestCar, findInteriorBuilding,
  findNearestShop, findNearestDoorBuilding, getBuildingInteraction,
  getVehicleSeats, assignVehicleSeat, releaseVehicleSeat, getSeatWorldPos, findNearestBoardableCar,
  createWorldPrizes, isPrizeUnlocked, checkPrizePickup, getPrizeHints, compassArrow,
  stepWanted, addWantedStar, lerpAngle, getTimeOfDayPalette, spendCash, earnCash,
  pickNpcFaceVariant,
} from './world3d-logic.js?v=14';
import {
  createTaskState, getTaskRank, getStreakMultiplier,
  generateRandomTask, stepActiveTask, applyTaskResult,
} from './world3d-tasks.js?v=14';
import {
  crayonTexture, crayonMat, addInkOutline, badgeSprite,
  buildPlayer3D, setPlayerAccessory3D, repaintVehicle3D, buildVehicle3D, buildNpc3D, preloadNpcFaces,
  buildPalmTree, buildUmbrella, buildPrize3D, buildBuilding3D, buildInteriorRoom3D,
  buildHotelClimb3D, buildFountain3D, buildFerrisWheel3D, buildRollerCoaster3D,
  buildObservatory3D, buildSuspensionBridge3D, buildLanternGarland3D, buildStadium3D,
  buildStuntRamp3D, buildLifeguardTower3D, buildStreetLamp3D, buildAlligator3D,
  buildFlamingo3D, buildSeagull3D, buildHelipad3D, buildSkyDome3D,
  buildCruiseShip3D, buildPortCrane3D, buildMeowamiSign3D, buildBoardwalkProps3D,
  buildTrafficLight3D, buildStreetBench3D, buildHydrant3D, buildShopWorker3D,
  buildCheckpointRing3D, buildBriefcase3D, buildConfettiBurst3D,
} from './world3d-art.js?v=14';
import { WorldMultiplayer } from './world3d-mp.js?v=14';
import * as audio from './audio.js';

const TRAFFIC_LOOPS = {
  outerCW: [[115.5, 115.5], [3.5, 115.5], [3.5, -115.5], [115.5, -115.5]],
  outerCCW: [[-108.5, -108.5], [108.5, -108.5], [108.5, 108.5], [-108.5, 108.5]],
  innerCW: [[-3.5, -108.5], [108.5, -108.5], [108.5, 3.5], [-3.5, 3.5]],
};

const NPC_PALETTE = [
  ['#ff7eb6', '#3d5a80', '#ffe14d'],
  ['#6ec6ff', '#26221f', '#ff5d73'],
  ['#a3e47d', '#5c4d7d', '#ffb36b'],
  ['#ffd166', '#2b6fd6', '#7ce8c8'],
  ['#b892ff', '#3a2a20', '#ff7eb6'],
  ['#ff8a80', '#2c3e8f', '#ffe14d'],
];

const NPC_LINES = [
  'Văn ngu cút',
  'chim béo',
  'Đức Anh béo múp',
  'bậy',
  'mim',
  'dak',
  'Thành phố Mèowami chill quá!',
  'Ra Đảo Đôi Mèo Con đi!',
  'Tàu lượn Bến Giải Trí cháy vãi!',
  'Phở Béo Đèn Lồng ngon xỉu!',
  'Xe buýt Mèowami 6 chỗ luôn kìa!',
  'Ngắm sao Đồi Hoàng Hôn không?',
  'Đầm lầy có cá sấu xanh kìa!',
  'Khách sạn Meo có quà trên nóc!',
];

const NPC_NAMES = [
  'Bạn Mèo Cam', 'Bé Na', 'Anh Tèo', 'Chị Bảy', 'Cậu Út', 'Cô Tư',
  'Sinh Viên Mèo', 'Khách Du Lịch', 'Cư Dân Bút Sáp', 'Bạn Phố Đêm',
];

const NPC_SPOTS = [
  // Trung Tâm Mèowami
  [12, 12], [12, 32], [12, 62], [46, 22], [46, 62], [68, -14], [96, -14], [58, -56], [98, -56],
  // Bãi Biển Mèo Vàng
  [182, -48], [186, -8], [190, 12], [188, 50], [160, -10], [160, 48],
  // Bến Tàu Giải Trí
  [210, -126], [238, -126], [262, -126],
  // Đảo Đôi Mèo Con
  [266, -12], [312, -12], [298, 35], [286, 60], [316, 98],
  // Cảng Mèowami
  [210, 192], [246, 158], [284, 174],
  // Sân Bay Meo Air
  [-10, -234], [48, -234],
  // Phố Đêm Đèn Lồng
  [-52, -162], [-14, -162], [20, -162], [60, -140],
  // Khu Đại Học & Sân Vận Động
  [-24, 152], [-24, 192], [32, 150], [82, 150],
  // Sân Đua & Đồi Hoàng Hôn & Phố Sắc Màu
  [-234, -148], [-152, -138], [-252, -42], [-252, 42],
];

export class World3D {
  constructor(canvas, minimapCanvas, callbacks = {}) {
    this.canvas = canvas;
    this.minimap = minimapCanvas;
    this.minimapCtx = minimapCanvas?.getContext('2d') || null;
    this.fullMapCanvas = null;
    this.cb = callbacks;

    this.running = false;
    this.raf = 0;
    this.lastNow = 0;
    this.elapsed = 0;

    this.face = null;
    this.tone = '#f2c29b';
    this.skin = null;
    this.accessory = loadJSON('w3d-accessory', 'none');
    this.cash = loadJSON('w3d-cash', PLAYER_RULES.startingCash);
    this.buffs = { speed: 0, jump: 0 };
    this.helpCooldowns = new Map();
    this.specialCooldowns = new Map();

    this.player = { x: 0, y: 0, z: 14, vy: 0, yaw: 0.2, moving: false, speed: 0 };
    this.inCar = null;
    this.lastDrivenCar = null;
    this.ridingCar = null;
    this.ridingSeatIndex = null;
    this.ridingPeerId = null;
    this.localBubble = null;
    this.localBubbleTimer = 0;

    this.activeDoorBuilding = null;
    this.interiorState = null;
    this.exteriorReturnPos = null;
    this._doorBusy = false;
    this._interiorGlowStart = 0;

    this.wanted = { stars: 0, timer: 0 };
    this.prizes = [];
    this.prizeMeshes = [];
    this.cars = [];
    this.npcs = [];
    this.shopWorkers = [];
    this.trafficLights = [];
    this.clouds = [];
    this.seagulls = [];
    this.nightGlowList = [];
    this.nightPuddles = [];
    this.confettiBursts = [];
    this.remotePlayers = new Map();

    this.taskState = createTaskState(loadJSON('w3d-tasks', null));
    this._lastTaskType = null;
    this._taskVisualKey = '';
    this._taskAnimators = [];
    this._taxiVipNpc = null;
    this._taxiFootWarnCooldown = 0;

    this.timeMode = 'auto';
    this.timePhase = 0.14;
    this.lastSkyKey = '';

    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.dragging = false;
    this.dragPointerId = null;
    this.lastPointer = { x: 0, y: 0 };

    this.keys = new Set();
    this.touchMove = { x: 0, y: 0 };
    this.touchDrive = { steer: 0, throttle: 0, climb: 0 };
    this.touchSprint = false;
    this.touchJump = false;
    this.hudTick = 0;
    this.sirenCooldown = 0;

    this._initScene();
    this._initMultiplayer();
    this._bindEvents();
  }

  _initScene() {
    const isMobile = window.matchMedia?.('(pointer: coarse), (max-width: 760px)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !isMobile, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9cd8ff');
    this.scene.fog = new THREE.Fog('#c8e8ff', 180, 480);

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 920);

    this.hemiLight = new THREE.HemisphereLight('#fffdf5', '#7cc96b', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6d6', 1.3);
    this.sunLight.position.set(90, 140, 70);
    this.sunLight.castShadow = true;
    const sm = isMobile ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(sm, sm);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    const d = 150;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.exteriorGroup = new THREE.Group();
    this.scene.add(this.exteriorGroup);

    this.interiorGroup = new THREE.Group();
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);

    this.taskVisualGroup = new THREE.Group();
    this.exteriorGroup.add(this.taskVisualGroup);

    preloadNpcFaces();
    this._buildSky();
    this._buildCity();
    this._buildTraffic();
    this._buildNpcs();
    this._applyTimeOfDay(true);
  }

  _initMultiplayer() {
    this.mp = new WorldMultiplayer({
      onStatus: (msg) => this.cb.onMpStatus?.(msg),
      onRoster: (list) => this.cb.onMpRoster?.(list),
      onRemoteState: (id, st) => this._upsertRemotePlayer(id, st),
      onPeerLeft: (id) => this._removeRemotePlayer(id),
      onPrizeUnlock: (idx, by, silent) => this.unlockPrizeFromRemote(idx, by, silent),
      onEmote: (id, text) => this._showRemoteEmote(id, text),
      onConfetti: (pkt) => {
        const pos = {
          x: pkt?.x ?? this.player.x,
          y: pkt?.y ?? ((this.player.y || 0) + 1.2),
          z: pkt?.z ?? this.player.z,
        };
        this.fireConfetti(pos, false);
      },
      onRemoteTask: (pkt) => {
        const who = pkt?.by || 'Bạn chơi';
        const summary = pkt?.summary || 'Nhiệm vụ Mèowami';
        this.cb.onToast?.(`🎯 ${who} vừa hoàn thành ${summary}!`);
      },
      onWorldSync: (w) => {
        if (typeof w.timePhase === 'number' && this.timeMode === 'auto') this.timePhase = w.timePhase;
      },
      getLocalSnapshot: () => ({
        collectedPrizes: this.prizes.filter((p) => p.collected).map((p) => p.index),
        timePhase: this.timePhase,
      }),
    });
  }

  _buildSky() {
    this.skyDome = buildSkyDome3D();
    this.skyDome.dome.scale.set(2.4, 2.4, 2.4);
    this.skyDome.stars.scale.set(2.3, 2.3, 2.3);
    this.scene.add(this.skyDome.dome, this.skyDome.stars);

    const sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(14, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffd84a', fog: false }));
    sunGroup.add(sunCore);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(2.8, 7.5, 5), new THREE.MeshBasicMaterial({ color: '#f0a000', fog: false }));
      ray.position.set(Math.cos(a) * 18.5, Math.sin(a) * 18.5, 0);
      ray.rotation.z = a - Math.PI / 2;
      sunGroup.add(ray);
    }
    sunGroup.position.set(210, 145, -210);
    this.sunGroup = sunGroup;
    this.scene.add(sunGroup);

    const cloudMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
    const puffGeo1 = new THREE.SphereGeometry(5.6, 8, 7);
    const puffGeo2 = new THREE.SphereGeometry(4.0, 8, 7);
    for (let i = 0; i < 20; i++) {
      const cg = new THREE.Group();
      for (const [cx, cy, cz, geo] of [[0, 0, 0, puffGeo1], [4.5, -0.5, 0.5, puffGeo2], [-4.5, -0.4, -0.4, puffGeo2], [1.4, 1.8, 0, puffGeo2]]) {
        const puff = new THREE.Mesh(geo, cloudMat);
        puff.position.set(cx, cy, cz);
        cg.add(puff);
      }
      cg.position.set(-340 + i * 38, 62 + (i % 3) * 12, -260 + ((i * 79) % 520));
      this.exteriorGroup.add(cg);
      this.clouds.push(cg);
    }

    for (let i = 0; i < 10; i++) {
      const gull = buildSeagull3D();
      this.exteriorGroup.add(gull.group);
      this.seagulls.push({
        ...gull,
        angle: i * 0.7,
        radius: 20 + (i % 4) * 10,
        height: 18 + (i % 3) * 5,
        cx: 215 + (i % 3) * 38,
        cz: -120 + i * 32,
      });
    }
  }

  _buildCity() {
    const ext = this.exteriorGroup;

    // 1. Expanded Mainland Grass (500m x 620m: x = -320..180, z = -310..310)
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 620),
      new THREE.MeshToonMaterial({ map: crayonTexture('#8fd16a', 1, { border: false, repeat: 44 }) }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(-70, 0, 0);
    grass.receiveShadow = true;
    ext.add(grass);

    // 2. Đầm Lầy Cá Sấu Xanh (SW: x = -320..-120, z = 120..310)
    const swampWater = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 190),
      new THREE.MeshToonMaterial({ map: crayonTexture('#3b8f6e', 18, { border: false, repeat: 18 }) }),
    );
    swampWater.rotation.x = -Math.PI / 2;
    swampWater.position.set(-220, 0.04, 215);
    ext.add(swampWater);

    // Wooden swamp decks & docks so swamp buildings and airboat sit cleanly above the marsh
    for (const [dx, dz, dw, dd] of [
      [-166, 148, 22, 20],
      [-166, 190, 24, 20],
      [-268, 166, 22, 20],
      [-142, 132, 18, 12],
    ]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.38, dd), crayonMat('#b57b45', 71));
      deck.position.set(dx, 0.19, dz);
      deck.receiveShadow = true;
      addInkOutline(deck);
      ext.add(deck);
    }

    for (const [gx, gz, yaw] of [
      [-145, 185, 0.8], [-195, 165, -1.2], [-210, 210, 2.3],
      [-240, 235, 0.2], [-160, 250, -0.7], [-285, 220, 1.5],
    ]) {
      const gator = buildAlligator3D(Math.abs(gx));
      gator.position.set(gx, 0.05, gz);
      gator.rotation.y = yaw;
      ext.add(gator);
    }

    // 3. Đồi Hoàng Hôn (Sunset Hills, Far West) + Raised Hill Terrace + Rotating Observatory!
    const hillBase = new THREE.Mesh(
      new THREE.CylinderGeometry(13, 17, 2.4, 14),
      crayonMat('#78c858', 770, { border: false }),
    );
    hillBase.position.set(-252, 1.2, -88);
    hillBase.receiveShadow = true;
    addInkOutline(hillBase, 35);
    ext.add(hillBase);

    this.observatory = buildObservatory3D(this.nightGlowList);
    this.observatory.position.set(-252, 2.4, -88);
    ext.add(this.observatory);

    for (const [hx, hz, r, h] of [[-312, -92, 16, 7], [-312, 12, 18, 8], [-312, 92, 15, 6]]) {
      const mound = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r, h, 12), crayonMat('#78c858', 770, { border: false }));
      mound.position.set(hx, h / 2, hz);
      mound.receiveShadow = true;
      addInkOutline(mound, 35);
      ext.add(mound);
    }

    // 4. Meo Air Runway (North: x = -175..105, z = -296..-248) + Giant Hilltop Sign!
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 34),
      new THREE.MeshToonMaterial({ map: crayonTexture('#4a4850', 22, { border: false, repeat: 18 }) }),
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(-35, 0.06, -272);
    runway.receiveShadow = true;
    ext.add(runway);

    const whiteMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
    const whiteQuads = [];
    for (let rx = -162; rx <= 92; rx += 12) {
      whiteQuads.push([rx, 0.08, -272, 6.0, 0.75]);
    }
    for (const tx of [-170, 100]) {
      for (let tz = -284; tz <= -260; tz += 6) {
        whiteQuads.push([tx, 0.08, tz, 5.5, 1.4]);
      }
    }

    // Giant "★ MÈOWAMI CITY ★" Hilltop Sign behind Meo Air Runway
    const meowamiSign = buildMeowamiSign3D(this.nightGlowList);
    meowamiSign.position.set(-35, 0, -315);
    ext.add(meowamiSign);

    // 5. Golden Ocean Beach (x = 178..208) + Animated White Shore Foam + Turquoise Ocean!
    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 620),
      new THREE.MeshToonMaterial({ map: crayonTexture('#ffe28a', 2, { border: false, repeat: 24 }) }),
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(193, 0.03, 0);
    beach.receiveShadow = true;
    ext.add(beach);

    this.shoreFoam = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 620),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72 }),
    );
    this.shoreFoam.rotation.x = -Math.PI / 2;
    this.shoreFoam.position.set(205, 0.06, 0);
    ext.add(this.shoreFoam);

    this.ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 760),
      new THREE.MeshToonMaterial({ map: crayonTexture('#4cc9f0', 3, { border: false, repeat: 36 }) }),
    );
    this.ocean.rotation.x = -Math.PI / 2;
    this.ocean.position.set(334, -0.05, 0);
    ext.add(this.ocean);

    // 6. Bến Tàu Giải Trí (Amusement Pier: x = 200..292, z = -158..-96) + Ferris Wheel + Roller Coaster!
    const amuseDeck = new THREE.Mesh(new THREE.BoxGeometry(96, 0.6, 62), crayonMat('#f2b5d4', 86));
    amuseDeck.position.set(246, 0.15, -127);
    amuseDeck.receiveShadow = true;
    addInkOutline(amuseDeck);
    ext.add(amuseDeck);

    this.rollerCoaster = buildRollerCoaster3D(this.nightGlowList);
    this.rollerCoaster.position.set(232, 0.45, -112);
    ext.add(this.rollerCoaster);

    this.ferris = buildFerrisWheel3D(this.nightGlowList);
    this.ferris.group.position.set(274, 0.45, -112);
    this.ferris.group.rotation.y = Math.PI / 2;
    ext.add(this.ferris.group);

    // 7. Cầu Gỗ + Đảo Đôi Mèo Con (North & South Islands + Suspension Bridge!)
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(52, 0.45, 12), crayonMat('#d49a6a', 55));
    pierDeck.position.set(226, 0.22, 0);
    pierDeck.receiveShadow = true;
    addInkOutline(pierDeck);
    ext.add(pierDeck);

    const pierPostGeo = new THREE.BoxGeometry(0.5, 1.9, 0.5);
    const pierPostMat = crayonMat('#8f5d38', 1);
    for (let px = 202; px <= 248; px += 6) {
      for (const pz of [-5.4, 5.4]) {
        const post = new THREE.Mesh(pierPostGeo, pierPostMat);
        post.position.set(px, 0.72, pz);
        addInkOutline(post);
        ext.add(post);
      }
    }

    // North Island (keysNorth: x = 248..348, z = -58..22)
    const northSand = new THREE.Mesh(new THREE.BoxGeometry(100, 0.5, 80), crayonMat('#ffe599', 82));
    northSand.position.set(298, 0.02, -18);
    northSand.receiveShadow = true;
    addInkOutline(northSand);
    const northGrass = new THREE.Mesh(new THREE.BoxGeometry(84, 0.14, 64), crayonMat('#8fd16a', 83));
    northGrass.position.set(298, 0.28, -18);
    ext.add(northSand, northGrass);

    // Suspension Bridge (keysBridge: x = 292..308, z = 18..52)
    const bridge = buildSuspensionBridge3D(this.nightGlowList);
    bridge.position.set(300, 0, 35);
    ext.add(bridge);

    // South Island (keysSouth: x = 256..352, z = 48..120)
    const southSand = new THREE.Mesh(new THREE.BoxGeometry(96, 0.5, 72), crayonMat('#ffe599', 84));
    southSand.position.set(304, 0.02, 84);
    southSand.receiveShadow = true;
    addInkOutline(southSand);
    const southGrass = new THREE.Mesh(new THREE.BoxGeometry(80, 0.14, 56), crayonMat('#8fd16a', 85));
    southGrass.position.set(304, 0.28, 84);
    ext.add(southSand, southGrass);

    // 8. Cảng Mèowami (portPier: x = 200..296, z = 148..218) + Harbor Cranes + Cruise Ship ("DU THUYỀN MEO")!
    const portDeck = new THREE.Mesh(new THREE.BoxGeometry(100, 0.6, 70), crayonMat('#c9c5bc', 88));
    portDeck.position.set(246, 0.22, 183);
    portDeck.receiveShadow = true;
    addInkOutline(portDeck);
    ext.add(portDeck);

    const crane1 = buildPortCrane3D();
    crane1.position.set(282, 0.52, 182);
    ext.add(crane1);

    const crane2 = buildPortCrane3D();
    crane2.position.set(222, 0.52, 206);
    crane2.rotation.y = -Math.PI / 2;
    ext.add(crane2);

    this.cruiseShip = buildCruiseShip3D(this.nightGlowList);
    this.cruiseShip.position.set(324, 0.1, 183);
    ext.add(this.cruiseShip);

    // 9. Sân Đua & Công Viên Nhào Lộn + 4 Stunt Ramps + Khu Đại Học Stadium!
    const stuntPad = new THREE.Mesh(
      new THREE.PlaneGeometry(93, 93),
      new THREE.MeshToonMaterial({ map: crayonTexture('#68646e', 24, { border: false, repeat: 8 }) }),
    );
    stuntPad.rotation.x = -Math.PI / 2;
    stuntPad.position.set(-168.5, 0.05, -168.5);
    stuntPad.receiveShadow = true;
    ext.add(stuntPad);

    for (const ramp of STUNT_RAMPS) {
      ext.add(buildStuntRamp3D(ramp));
    }

    const stadium = buildStadium3D(this.nightGlowList);
    stadium.position.set(56, 0, 180);
    ext.add(stadium);

    // 10. Expanded City Road Grid + Sidewalks + Instanced Dashes & Crosswalks + Traffic Lights + Night Puddles!
    const roadMat = new THREE.MeshToonMaterial({ map: crayonTexture('#58555c', 4, { border: false, repeat: 28 }) });
    const dashMat = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
    const sidewalkMat = new THREE.MeshToonMaterial({ map: crayonTexture('#ece6d8', 5, { border: false, repeat: 12 }) });
    const swGeo = new THREE.BoxGeometry(92, 0.14, 92);

    for (const bx of [-168, -56, 56]) {
      for (const bz of [-168, -56, 56, 168]) {
        if ((bx === 56 && bz === 56) || (bx === 56 && bz === 168)) continue;
        if (bx === -168 && (bz === -168 || bz === 168)) continue;
        const sw = new THREE.Mesh(swGeo, sidewalkMat);
        sw.position.set(bx, 0.07, bz);
        sw.receiveShadow = true;
        ext.add(sw);
      }
    }
    const swEastGeo = new THREE.BoxGeometry(36, 0.14, 92);
    for (const bz of [-56, 56]) {
      const swEast = new THREE.Mesh(swEastGeo, sidewalkMat);
      swEast.position.set(140, 0.07, bz);
      swEast.receiveShadow = true;
      ext.add(swEast);
    }

    const dashQuads = [];

    // North-South Avenues (`WORLD.roadsX`)
    for (const rx of WORLD.roadsX) {
      const zMin = rx === 168 ? -276 : -232;
      const zMax = rx === -224 ? 120 : rx === 168 ? 232 : 296;
      const len = zMax - zMin;
      const cz = (zMin + zMax) / 2;
      const road = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.roadWidth, len), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.04, cz);
      road.receiveShadow = true;
      ext.add(road);

      for (let z = zMin + 6; z <= zMax - 6; z += 9) {
        if (WORLD.roadsZ.some((rz) => Math.abs(z - rz) < 10)) continue;
        dashQuads.push([rx, 0.06, z, 0.45, 3.6]);
      }
    }

    // East-West Streets (`WORLD.roadsZ`)
    for (const rz of WORLD.roadsZ) {
      const xMin = rz === 224 ? -120 : -300;
      const xMax = 176;
      const len = xMax - xMin;
      const cx = (xMin + xMax) / 2;
      const road = new THREE.Mesh(new THREE.PlaneGeometry(len, WORLD.roadWidth), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(cx, 0.05, rz);
      road.receiveShadow = true;
      ext.add(road);

      for (let x = xMin + 6; x <= xMax - 6; x += 9) {
        if (WORLD.roadsX.some((rx) => Math.abs(x - rx) < 10)) continue;
        dashQuads.push([x, 0.07, rz, 3.6, 0.45]);
      }
    }

    // White Crosswalks + Working Traffic Lights at Major Intersections!
    const intersections = [
      [0, 0], [112, 0], [-112, 0], [0, -112], [0, 112],
      [112, -112], [112, 112], [-112, -112], [168, 0], [-224, 0],
    ];
    for (const [ix, iz] of intersections) {
      for (let k = -4; k <= 4; k += 2) {
        whiteQuads.push([ix + k, 0.075, iz + 9.0, 1.1, 3.0]);
        whiteQuads.push([ix + 9.0, 0.075, iz + k, 3.0, 1.1]);
      }
      const tl = buildTrafficLight3D();
      tl.group.position.set(ix + 9.2, 0, iz - 9.2);
      ext.add(tl.group);
      this.trafficLights.push(tl);
    }

    const addInstancedQuads = (quads, mat) => {
      if (!quads.length) return;
      const geo = new THREE.PlaneGeometry(1, 1);
      geo.rotateX(-Math.PI / 2);
      const inst = new THREE.InstancedMesh(geo, mat, quads.length);
      const dummy = new THREE.Object3D();
      quads.forEach(([x, y, z, w, d], i) => {
        dummy.position.set(x, y, z);
        dummy.scale.set(w, 1, d);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      ext.add(inst);
    };
    addInstancedQuads(dashQuads, dashMat);
    addInstancedQuads(whiteQuads, whiteMat);

    // Glowing Night Puddles across Central, Lantern Market & Beach Avenues
    const puddleGeo = new THREE.CircleGeometry(2.8, 12);
    const puddleCoords = [
      [4, -14, '#ff4fd8'], [-4, 18, '#4df5ff'], [108, -32, '#ff4fd8'],
      [116, 12, '#4df5ff'], [-108, -16, '#ffe14d'], [4, -152, '#ff4fd8'],
      [164, -16, '#4df5ff'], [4, 152, '#7cff6b'],
    ];
    for (const [px, pz, col] of puddleCoords) {
      const pMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08 });
      const puddle = new THREE.Mesh(puddleGeo, pMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(px, 0.072, pz);
      ext.add(puddle);
      this.nightPuddles.push(pMat);
    }

    // Phố Đêm Đèn Lồng Overhead Red/Gold Lantern Garlands!
    for (const [lx, lz, rot] of [
      [0, -196, 0], [0, -168, 0], [0, -140, 0],
      [-56, -168, 0], [56, -168, 0], [-56, -112, Math.PI / 2], [56, -112, Math.PI / 2],
    ]) {
      const garland = buildLanternGarland3D(18, this.nightGlowList);
      garland.position.set(lx, 0, lz);
      garland.rotation.y = rot;
      ext.add(garland);
    }

    // 11. VIP Pink Carpet, Central Park Fountain at (56, 56), All 58 Buildings + 12 Walk-In Shop Workers + Hotel Climb!
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), crayonMat('#ff8fc8', 77));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(28, 0.16, -26);
    ext.add(carpet);

    ext.add(buildFountain3D(56, 56));

    BUILDINGS.forEach((b, i) => {
      ext.add(buildBuilding3D(b, i, this.nightGlowList));
    });
    ext.add(buildHotelClimb3D(HOTEL_PLATFORMS));

    this.shopWorkers = SHOPS.map((shop, i) => {
      const w = buildShopWorker3D(shop, i);
      ext.add(w.root);
      return { shop, mesh: w };
    });

    // 12. Beach Boardwalk Props (shifted onto Bãi Biển Mèo Vàng), Lifeguard Towers & Helipad!
    const bw = buildBoardwalkProps3D(this.nightGlowList);
    bw.position.set(112, 0, -6);
    ext.add(bw);

    for (const [lx, lz] of [[194, 42], [194, -56]]) {
      const lg = buildLifeguardTower3D();
      lg.position.set(lx, 0, lz);
      ext.add(lg);
    }

    const hpad = buildHelipad3D();
    hpad.position.set(186, 0, 70);
    ext.add(hpad);

    // 13. Street Lamps, Park Benches, Fire Hydrants, Palms, Flamingos & Beach Umbrellas!
    const lampSpots = [
      [9, -56], [-9, -56], [9, 56], [-9, 56],
      [103, -56], [121, -56], [103, 56], [121, 56],
      [159, -40], [159, 40], [9, -168], [-9, -168],
      [9, 168], [-9, 168], [-121, -56], [-121, 56],
    ];
    for (const [lx, lz] of lampSpots) {
      const lamp = buildStreetLamp3D(this.nightGlowList);
      lamp.position.set(lx, 0, lz);
      if (lx > 0) lamp.rotation.y = Math.PI;
      ext.add(lamp);
    }

    for (const [bx, bz, rot] of [
      [44, 44, 0.8], [68, 44, -0.8], [44, 68, 2.3], [68, 68, -2.3],
      [178, -28, -Math.PI / 2], [178, 30, -Math.PI / 2], [290, -10, 0.4], [296, 68, -0.4],
    ]) {
      const bench = buildStreetBench3D(Math.abs(bx) + Math.abs(bz));
      bench.position.set(bx, 0, bz);
      bench.rotation.y = rot;
      ext.add(bench);
    }

    for (const [hx, hz] of [
      [9.5, -18], [-9.5, 18], [102.5, -18], [-102.5, 18],
      [9.5, 86], [158.5, -24], [9.5, -134], [-9.5, 134],
    ]) {
      const hyd = buildHydrant3D(Math.abs(hx));
      hyd.position.set(hx, 0, hz);
      ext.add(hyd);
    }

    const palmCoords = [
      // Bãi Biển Mèo Vàng Promenade
      [176, -84], [176, -52], [176, -18], [176, 18], [176, 52], [176, 84],
      [194, -84], [194, -22], [194, 88],
      // Đảo Đôi Mèo Con (North & South)
      [256, -46], [284, -48], [340, -46], [260, 8], [336, 8],
      [264, 58], [340, 58], [266, 108], [340, 108],
      // Đầm Lầy Cá Sấu Xanh
      [-136, 138], [-192, 134], [-224, 154], [-146, 224], [-244, 210],
      // Công Viên Bút Sáp & Thành Phố
      [34, 34], [78, 34], [34, 78], [78, 78],
      [12, -40], [44, -40], [-14, 14], [-100, -14], [-242, -52], [-242, 52],
    ];
    palmCoords.forEach(([px, pz], i) => {
      const palm = buildPalmTree(i * 7 + 3, 6.8 + (i % 3) * 1.1);
      palm.position.set(px, 0, pz);
      palm.rotation.y = i * 1.3;
      ext.add(palm);
    });

    for (const [fx, fz, rot] of [
      [196, -16, 0.5], [198, -12, -0.4],
      [256, -8, 1.1], [258, -4, -0.9],
      [318, 96, 0.6], [322, 100, -0.8],
    ]) {
      const fl = buildFlamingo3D(Math.abs(fx));
      fl.position.set(fx, 0, fz);
      fl.rotation.y = rot;
      ext.add(fl);
    }

    const umbrellaColors = ['#ff7eb6', '#ffe14d', '#7ce8c8', '#ff6b6b', '#b892ff'];
    [[196, -70], [196, -34], [196, 10], [196, 56], [284, -8], [292, 98]].forEach(([ux, uz], i) => {
      const umb = buildUmbrella(umbrellaColors[i % umbrellaColors.length], i * 11 + 2);
      umb.position.set(ux, 0, uz);
      ext.add(umb);
    });
  }

  _buildTraffic() {
    this.cars = VEHICLE_SPECS.map((spec) => {
      const mesh = buildVehicle3D(spec);
      mesh.root.position.set(spec.x, spec.y || 0, spec.z);
      mesh.root.rotation.y = spec.yaw;
      this.exteriorGroup.add(mesh.root);

      const seats = getVehicleSeats(spec);
      let waypointIdx = 0;
      if (!spec.parked && spec.loop && TRAFFIC_LOOPS[spec.loop]) {
        const pts = TRAFFIC_LOOPS[spec.loop];
        const fx = Math.sin(spec.yaw || 0);
        const fz = Math.cos(spec.yaw || 0);
        let bestScore = -Infinity;
        pts.forEach(([px, pz], idx) => {
          const dx = px - spec.x;
          const dz = pz - spec.z;
          const d = Math.hypot(dx, dz) || 1;
          const dot = (dx * fx + dz * fz) / d;
          if (dot > bestScore) { bestScore = dot; waypointIdx = idx; }
        });
      }

      return {
        ...spec,
        y: spec.y || 0,
        speed: 0,
        mesh,
        waypointIdx,
        ai: !spec.parked,
        seats,
        seatCount: seats.length,
        seatsState: new Array(seats.length).fill(null),
        npcPassengers: [],
        remoteDriverId: null,
        remoteTarget: null,
        customColor: null,
      };
    });
  }

  _buildNpcs() {
    this.npcs = NPC_SPOTS.map(([x, z], i) => {
      const palette = NPC_PALETTE[i % NPC_PALETTE.length];
      const [shirt, pants, hat] = palette;
      const faceVariant = pickNpcFaceVariant(i);
      const mesh = buildNpc3D(shirt, pants, hat, i * 17 + 5, { faceVariant });
      mesh.root.position.set(x, 0, z);
      this.exteriorGroup.add(mesh.root);
      return {
        index: i,
        name: NPC_NAMES[i % NPC_NAMES.length],
        palette,
        faceVariant,
        faceId: faceVariant.id,
        x, z, y: 0, vy: 0,
        homeX: x, homeZ: z,
        yaw: (i * 1.7) % (Math.PI * 2),
        speed: 2.2 + (i % 3) * 0.6,
        walkPhase: i * 1.1,
        turnTimer: 2 + (i % 4),
        mesh,
        bubble: null,
        bubbleTimer: 0,
        line: NPC_LINES[i % NPC_LINES.length],
        seatedCarId: null,
      };
    });
  }

  setup({ face, tone, skin, rewards }) {
    this.face = face;
    this.tone = tone || '#f2c29b';
    this.skin = skin;
    this._rebuildPlayerMesh();

    for (const pm of this.prizeMeshes) this.exteriorGroup.remove(pm.group);
    this.prizes = createWorldPrizes(rewards);
    this.prizeMeshes = this.prizes.map((p) => {
      const pm = buildPrize3D(p);
      this.exteriorGroup.add(pm.group);
      return pm;
    });

    this._syncTaskVisuals(true);
    this.resize();
    this._snapCamera();
    this._emitHud();
  }

  _snapCamera() {
    const indoors = !!this.activeDoorBuilding || (!this.inCar && !this.ridingCar && !!findInteriorBuilding(this.player.x, this.player.z, this.player.y));
    const activeCar = this.inCar || this.ridingCar;
    const camDist = indoors ? 5.4 : activeCar ? (activeCar.kind === 'heli' || activeCar.kind === 'plane' ? 18 : 13.5) : 9.0;
    const camTargetY = (indoors ? 1.9 : activeCar ? 2.2 : 2.3) + (this.player.y || 0);
    const pitch = indoors ? Math.min(this.cameraPitch, 0.32) : this.cameraPitch;
    let desiredX = this.player.x + Math.sin(this.cameraYaw) * Math.cos(pitch) * camDist;
    let desiredY = camTargetY + Math.sin(pitch) * camDist;
    let desiredZ = this.player.z + Math.cos(this.cameraYaw) * Math.cos(pitch) * camDist;
    if (this.activeDoorBuilding) {
      desiredX = Math.max(-7.0, Math.min(7.0, desiredX));
      desiredY = Math.max(1.4, Math.min(5.0, desiredY));
      desiredZ = Math.max(-6.0, Math.min(6.1, desiredZ));
    }
    this.camera.position.set(desiredX, desiredY, desiredZ);
    this.camera.lookAt(this.player.x, camTargetY, this.player.z);
  }

  setSkin(skin) {
    this.skin = skin;
    this._rebuildPlayerMesh();
  }

  setAccessory(acc) {
    this.accessory = acc || 'none';
    saveJSON('w3d-accessory', this.accessory);
    setPlayerAccessory3D(this.playerMesh, this.accessory);
  }

  setTimeMode(mode) {
    this.timeMode = mode;
    if (mode === 'day') this.timePhase = 0.14;
    else if (mode === 'sunset') this.timePhase = 0.55;
    else if (mode === 'night') this.timePhase = 0.85;
    this._applyTimeOfDay(true);
    this._emitHud();
  }

  setFullMapCanvas(canvas) {
    this.fullMapCanvas = canvas;
    if (canvas) this._drawMap(canvas);
  }

  _rebuildPlayerMesh() {
    if (this.playerMesh) this.scene.remove(this.playerMesh.root);
    this.playerMesh = buildPlayer3D(this.skin, this.face, this.tone);
    setPlayerAccessory3D(this.playerMesh, this.accessory);
    this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
    this.playerMesh.root.rotation.y = this.player.yaw;
    this.scene.add(this.playerMesh.root);
  }

  /** Enter a door-enterable building into its dedicated 3D interior room. */
  async enterDoorBuilding(buildingOrId) {
    const b = typeof buildingOrId === 'string'
      ? BUILDINGS.find((x) => x.id === buildingOrId)
      : buildingOrId;
    if (!b || !b.doorEnterable || this.activeDoorBuilding || this._doorBusy) return false;

    if (this.inCar || this.ridingCar || this.ridingPeerId) {
      this.toggleVehicle();
    }

    this._doorBusy = true;
    this.exteriorReturnPos = {
      x: b.x,
      y: 0,
      z: b.z + b.d / 2 + 2.2,
      yaw: 0,
    };

    this.cb.onDoorFade?.(true);
    audio.play('door');
    await new Promise((r) => setTimeout(r, 180));

    while (this.interiorGroup.children.length) {
      this.interiorGroup.remove(this.interiorGroup.children[0]);
    }
    this._interiorGlowStart = this.nightGlowList.length;

    const interaction = getBuildingInteraction(b.id) || {};
    this.interiorState = buildInteriorRoom3D(b.roomTheme || 'shop', b, interaction, this.nightGlowList);
    this.interiorGroup.add(this.interiorState.group);
    this.activeDoorBuilding = b;

    this.exteriorGroup.visible = false;
    this.interiorGroup.visible = true;

    this.player = {
      ...this.player,
      x: 0,
      y: 0,
      z: 2.4,
      vy: 0,
      yaw: Math.PI,
      moving: false,
      speed: 0,
    };
    if (this.playerMesh) {
      this.playerMesh.root.position.set(0, 0, 2.4);
      this.playerMesh.root.rotation.y = Math.PI;
      this.playerMesh.root.scale.set(1, 1, 1);
      this.playerMesh.legL.rotation.x = 0;
      this.playerMesh.legR.rotation.x = 0;
    }

    this.cameraYaw = 0;
    this.cameraPitch = Math.min(this.cameraPitch, 0.28);
    this._applyTimeOfDay(true);
    this._snapCamera();

    this.cb.onDoorFade?.(false);
    this._doorBusy = false;
    this.cb.onToast?.(`🚪 Chào mừng vào ${interaction.name || b.label}!`);
    this._emitHud();
    return true;
  }

  /** Exit the active interior room back to the exterior Mèowami street. */
  async exitDoorBuilding() {
    if (!this.activeDoorBuilding || this._doorBusy) return false;
    this._doorBusy = true;
    this.cb.onCloseShop?.();
    this.cb.onDoorFade?.(true);
    audio.play('door');
    await new Promise((r) => setTimeout(r, 180));

    this._resetInteriorImmediate();
    this._snapCamera();
    this.cb.onDoorFade?.(false);
    this._doorBusy = false;
    this._emitHud();
    return true;
  }

  _resetInteriorImmediate() {
    if (!this.activeDoorBuilding) return;
    const b = this.activeDoorBuilding;
    while (this.interiorGroup.children.length) {
      this.interiorGroup.remove(this.interiorGroup.children[0]);
    }
    if (this._interiorGlowStart >= 0 && this.nightGlowList.length > this._interiorGlowStart) {
      this.nightGlowList.length = this._interiorGlowStart;
    }
    this.interiorGroup.visible = false;
    this.exteriorGroup.visible = true;

    const ret = this.exteriorReturnPos || {
      x: b.x,
      y: 0,
      z: b.z + b.d / 2 + 2.2,
      yaw: 0,
    };
    this.player = {
      ...this.player,
      x: ret.x,
      y: ret.y || 0,
      z: ret.z,
      vy: 0,
      yaw: ret.yaw ?? 0,
      moving: false,
      speed: 0,
    };
    if (this.playerMesh) {
      this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
      this.playerMesh.root.rotation.y = this.player.yaw;
      this.playerMesh.root.scale.set(1, 1, 1);
    }

    this.activeDoorBuilding = null;
    this.interiorState = null;
    this.exteriorReturnPos = null;
  }

  /** Buy an item at any of the 58 Mèowami buildings using Bút Sáp Cash (💵)! */
  buyShopItem(buildingId, itemId) {
    const shop = getBuildingInteraction(buildingId);
    const item = shop?.items?.find((it) => it.id === itemId);
    if (!item) return false;

    const res = spendCash(this.cash, item.price);
    if (!res.ok) {
      this.cb.onToast?.('💸 Thiếu tiền rồi! Phụ việc hoặc làm nhiệm vụ để kiếm thêm 💵 nhé!');
      audio.play('bonk');
      return false;
    }
    this.cash = res.balance;
    saveJSON('w3d-cash', this.cash);
    audio.play('pickup');

    if (item.effect === 'speed') {
      this.buffs.speed = 25;
      this.cb.onToast?.(`⚡ ${item.name} — Chạy nhanh x1.5 trong 25s!`);
    } else if (item.effect === 'jump') {
      this.buffs.jump = 25;
      this.cb.onToast?.(`🦘 ${item.name} — Nhảy siêu cao trong 25s!`);
    } else if (item.effect === 'vip') {
      this.buffs.speed = 30;
      this.buffs.jump = 30;
      this.cb.onToast?.(`✨ ${item.name} — Chạy nhanh + Nhảy cao 30s!`);
    } else if (item.effect === 'heal') {
      this.buffs.speed = Math.max(this.buffs.speed, 18);
      this.buffs.jump = Math.max(this.buffs.jump, 18);
      this.cb.onToast?.(`💖 ${item.name} — Hồi đầy năng lượng Mèowami!`);
    } else if (item.effect === 'clearWanted') {
      this.wanted = { stars: 0, timer: 0 };
      this.cb.onToast?.('⭐ Đã bảo lãnh xóa sạch sao truy nã!');
    } else if (item.effect === 'accessory') {
      this.setAccessory(item.accessory);
      this.cb.onToast?.(`🛍️ Đã trang bị ${item.name}!`);
    } else if (item.effect === 'paint') {
      const target = this.inCar || this.lastDrivenCar || findNearestCar(this.player.x, this.player.z, this.cars, 26) || this.cars[0];
      if (target) {
        target.customColor = item.color;
        repaintVehicle3D(target.mesh, item.color);
        this.cb.onToast?.(`🎨 Đã sơn ${target.name} màu mới cực cháy!`);
      }
    }
    this._emitHud();
    return true;
  }

  /** Help a building NPC worker to earn Bút Sáp Cash (+💵 45..90)! */
  helpShopWorker(buildingId) {
    const shop = getBuildingInteraction(buildingId);
    if (!shop) return false;
    const now = performance.now();
    const readyAt = this.helpCooldowns.get(buildingId) || 0;
    if (now < readyAt) {
      const wait = Math.ceil((readyAt - now) / 1000);
      this.cb.onToast?.(`⏳ Chờ ${wait}s nữa rồi phụ việc tiếp nhé!`);
      return false;
    }
    this.helpCooldowns.set(buildingId, now + 15000);
    const reward = shop.helpReward || 50;
    this.cash = earnCash(this.cash, reward);
    saveJSON('w3d-cash', this.cash);
    audio.play('pickup');
    this.cb.onToast?.(`💵 Cảm ơn Văn ngu! +💵 ${reward} tiền công!`);
    this._emitHud();
    return true;
  }

  /** Run a building's special action ('clearWanted', 'healRest', 'megaCash', 'paint', 'accessory'). */
  runBuildingSpecial(buildingId) {
    const inter = getBuildingInteraction(buildingId);
    if (!inter?.specialAction) return false;

    const now = performance.now();
    if (inter.specialAction === 'clearWanted') {
      this.wanted = { stars: 0, timer: 0 };
      audio.play('pickup');
      this.cb.onToast?.('🚓 Đã xóa sạch sao truy nã! Thành phố Mèowami yên bình trở lại!');
      this._emitHud();
      return true;
    }

    if (inter.specialAction === 'healRest') {
      this.buffs.speed = Math.max(this.buffs.speed, 20);
      this.buffs.jump = Math.max(this.buffs.jump, 20);
      audio.play('pickup');
      this.cb.onToast?.('💖 Nghỉ ngơi hồi sức! Chạy nhanh & nhảy cao trong 20s!');
      this._emitHud();
      return true;
    }

    if (inter.specialAction === 'megaCash') {
      const readyAt = this.specialCooldowns.get(buildingId) || 0;
      if (now < readyAt) {
        const wait = Math.ceil((readyAt - now) / 1000);
        this.cb.onToast?.(`⏳ Chờ ${wait}s nữa rồi làm ca VIP tiếp nhé!`);
        return false;
      }
      this.specialCooldowns.set(buildingId, now + 25000);
      this.cash = earnCash(this.cash, 80);
      saveJSON('w3d-cash', this.cash);
      audio.play('pickup');
      this.cb.onToast?.(`💼 Hoàn thành ca VIP tại ${inter.name}! +💵 80!`);
      this._emitHud();
      return true;
    }

    if (inter.specialAction === 'paint') {
      const target = this.inCar || this.lastDrivenCar || findNearestCar(this.player.x, this.player.z, this.cars, 26) || this.cars[0];
      if (!target) return false;
      const cols = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b', '#b892ff'];
      const nextCol = cols[Math.floor(Math.random() * cols.length)];
      target.customColor = nextCol;
      repaintVehicle3D(target.mesh, nextCol);
      audio.play('pickup');
      this.cb.onToast?.(`🎨 Sơn nhanh neon cho ${target.name}!`);
      this._emitHud();
      return true;
    }

    if (inter.specialAction === 'accessory') {
      const choices = ['shades', 'crown', 'cowboy', 'shark'];
      const nextAcc = choices[(choices.indexOf(this.accessory) + 1) % choices.length];
      this.setAccessory(nextAcc);
      audio.play('pickup');
      this.cb.onToast?.(`🛍️ Đã thử phụ kiện Mèowami mới cực ngầu!`);
      this._emitHud();
      return true;
    }

    return false;
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (!this.running) return;
      if (e.target.closest('input, textarea, dialog')) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'f' || k === 'e') {
        e.preventDefault();
        if (this.activeDoorBuilding && this.interiorState) {
          const npcPos = this.interiorState.npcPos || { x: 0, z: -2.0 };
          const exitPos = this.interiorState.exitPos || { x: 0, z: 5.4 };
          const nearNpc = Math.hypot(this.player.x - npcPos.x, this.player.z - npcPos.z) <= 3.8;
          if (nearNpc) {
            this.cb.onOpenShop?.(getBuildingInteraction(this.activeDoorBuilding.id));
          } else if (this.player.z >= exitPos.z - 1.5) {
            this.exitDoorBuilding();
          } else {
            this.cb.onToast?.('🚶 Lại gần quầy nói chuyện hoặc ra thảm xanh để rời phòng!');
          }
          return;
        }

        if (!this.inCar && !this.ridingCar && !this.ridingPeerId) {
          const nearShop = findNearestShop(this.player.x, this.player.z, this.player.y);
          if (nearShop) {
            this.cb.onOpenShop?.(getBuildingInteraction(nearShop.id) || nearShop);
            return;
          }
          const nearDoor = findNearestDoorBuilding(this.player.x, this.player.z, this.player.y);
          if (nearDoor) {
            this.enterDoorBuilding(nearDoor);
            return;
          }
        }
        this.toggleVehicle();
      } else if (k === 'g') {
        e.preventDefault();
        this.togglePassenger();
      } else if (k === 'h') {
        e.preventDefault();
        this.honk();
      } else if (k === 'c') {
        e.preventDefault();
        this.fireConfetti();
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.dragPointerId !== null) return;
      this.dragging = true;
      this.dragPointerId = e.pointerId;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      audio.unlockAudio();
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging || e.pointerId !== this.dragPointerId || !this.running) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.cameraYaw -= dx * 0.0065;
      this.cameraPitch = Math.max(0.14, Math.min(0.88, this.cameraPitch + dy * 0.0045));
    });
    const endDrag = (e) => {
      if (e.pointerId === this.dragPointerId) {
        this.dragging = false;
        this.dragPointerId = null;
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.canvas);
  }

  setTouchMove(x, y) { this.touchMove.x = x; this.touchMove.y = y; }
  setTouchDrive(patch) { Object.assign(this.touchDrive, patch); }
  setTouchSprint(on) { this.touchSprint = on; }
  setTouchJump(on) { this.touchJump = on; }

  toggleVehicle() {
    if (this.activeDoorBuilding) return;

    if (this.ridingCar || this.ridingPeerId) {
      const car = this.ridingCar;
      if (car) {
        car.seatsState = releaseVehicleSeat(car.seatsState, 'local').seatsState;
        this.player.x = car.x + Math.cos(car.yaw) * 2.5;
        this.player.z = car.z - Math.sin(car.yaw) * 2.5;
        this.player.y = Math.max(0, car.y || 0);
        this.player.vy = 0;
      }
      this.ridingCar = null;
      this.ridingSeatIndex = null;
      this.ridingPeerId = null;
      if (this.playerMesh) {
        this.playerMesh.root.scale.set(1, 1, 1);
        this.playerMesh.root.visible = true;
        this.playerMesh.legL.rotation.x = 0;
        this.playerMesh.legR.rotation.x = 0;
      }
      audio.play('door');
      this._emitHud();
      return;
    }

    if (this.inCar) {
      const car = this.inCar;
      car.speed = 0;
      car.seatsState = releaseVehicleSeat(car.seatsState, 'local').seatsState;
      this.player.x = car.x - Math.cos(car.yaw) * 2.5;
      this.player.z = car.z + Math.sin(car.yaw) * 2.5;
      this.player.y = Math.max(0, car.y || 0);
      this.player.vy = 0;
      this.inCar = null;
      this.ridingSeatIndex = null;
      if (this.playerMesh) {
        this.playerMesh.root.scale.set(1, 1, 1);
        this.playerMesh.root.visible = true;
        this.playerMesh.legL.rotation.x = 0;
        this.playerMesh.legR.rotation.x = 0;
      }
      audio.play('door');
      this._emitHud();
      return;
    }

    const near = findNearestCar(this.player.x, this.player.z, this.cars);
    if (!near) return;
    const seatRes = assignVehicleSeat(near.seatsState, 'local', true);
    if (!seatRes.ok || seatRes.seatIndex !== 0) return;
    near.seatsState = seatRes.seatsState;

    this.inCar = near;
    this.lastDrivenCar = near;
    this.ridingSeatIndex = 0;
    near.ai = false;
    audio.play('door');
    const icon = near.kind === 'plane' ? '✈️' : near.kind === 'heli' ? '🚁' : near.kind === 'boat' ? '🚤' : near.kind === 'bike' ? '🏍️' : '🚗';
    this.cb.onToast?.(`${icon} Đang lái ${near.name} (${near.seatCount} chỗ)!`);
    this._emitHud();
  }

  togglePassenger() {
    if (this.activeDoorBuilding) return;

    if (this.ridingCar || this.ridingPeerId) {
      this.toggleVehicle();
      return;
    }

    // Case B: Driving local car with open passenger seat -> invite nearest walking NPC aboard!
    if (this.inCar) {
      const car = this.inCar;
      const hasOpen = car.seatsState.some((occ, idx) => idx >= 1 && occ == null);
      if (!hasOpen) {
        this.cb.onToast?.(`🪑 Xe ${car.name} đã kín ${car.seatCount}/${car.seatCount} chỗ rồi!`);
        return;
      }
      const npc = this._findNearestNpcForRide();
      if (!npc) {
        this.cb.onToast?.('👀 Lại gần người đi bộ (≤ 8m) rồi bấm G để mời lên xe!');
        return;
      }
      const occId = `npc-${npc.index}`;
      const res = assignVehicleSeat(car.seatsState, occId, false);
      if (!res.ok) return;
      car.seatsState = res.seatsState;
      npc.seatedCarId = car.id;
      npc.mesh.root.visible = false;

      const pMesh = buildNpc3D(npc.palette[0], npc.palette[1], npc.palette[2], npc.index * 17 + 5, {
        faceVariant: npc.faceVariant,
      });
      pMesh.root.scale.set(0.84, 0.84, 0.84);
      const pos = getSeatWorldPos(car, res.seatIndex);
      pMesh.root.position.set(pos.x, pos.y, pos.z);
      pMesh.root.rotation.y = pos.yaw;
      pMesh.legL.rotation.x = -1.1;
      pMesh.legR.rotation.x = -1.1;
      this.exteriorGroup.add(pMesh.root);

      car.npcPassengers.push({
        npcIndex: npc.index,
        mesh: pMesh,
        seatIndex: res.seatIndex,
        line: npc.line,
        isTaxiVip: false,
      });

      audio.play('pop');
      this._showLocalBubble('Lên xe đi Mèowami!');
      this.cb.onToast?.(`🪑 ${npc.name}: "${npc.line}" (Ghế ${res.seatIndex + 1}/${car.seatCount})`);
      this._emitHud();
      return;
    }

    // Case A: On foot -> find nearest boardable car (peer-driven OR parked multi-seat vehicle)
    const car = findNearestBoardableCar(this.player.x, this.player.z, this.cars);
    if (!car) return;
    const res = assignVehicleSeat(car.seatsState, 'local', false);
    if (!res.ok) return;
    car.seatsState = res.seatsState;

    this.ridingCar = car;
    this.ridingSeatIndex = res.seatIndex;
    this.ridingPeerId = car.remoteDriverId || null;
    audio.play('door');
    const driverLabel = this.ridingPeerId
      ? (this.remotePlayers.get(this.ridingPeerId)?.name || 'Bạn chơi')
      : car.name;
    this.cb.onToast?.(`🪑 Đang ngồi ghế ${res.seatIndex + 1}/${car.seatCount} trên ${driverLabel}!`);
    this._emitHud();
  }

  _findNearestNpcForRide() {
    const px = this.inCar ? this.inCar.x : this.player.x;
    const pz = this.inCar ? this.inCar.z : this.player.z;
    let best = null;
    let bestD = 8.0;
    for (const npc of this.npcs) {
      if (npc.seatedCarId) continue;
      const d = Math.hypot(npc.x - px, npc.z - pz);
      if (d < bestD) { bestD = d; best = npc; }
    }
    return best;
  }

  _findNearestDrivingPeer() {
    let best = null;
    let bestD = 6.5;
    for (const rp of this.remotePlayers.values()) {
      if (!rp.inCarId) continue;
      const d = Math.hypot(rp.x - this.player.x, rp.z - this.player.z);
      if (d < bestD) { bestD = d; best = rp; }
    }
    return best;
  }

  /** Spawn a joyful crayon confetti burst at player/car location and sync over Co-Op! */
  fireConfetti(atPos = null, broadcast = true) {
    const origin = atPos || {
      x: this.player.x,
      y: (this.player.y || 0) + 1.2,
      z: this.player.z,
    };
    const burst = buildConfettiBurst3D();
    burst.reset();
    burst.position.set(origin.x, origin.y, origin.z);
    this.scene.add(burst);
    this.confettiBursts.push({ burst, life: 1.8 });
    audio.play('confetti');
    if (broadcast) this.mp.sendConfetti(origin);
  }

  sendEmote(text) {
    this._showLocalBubble(text);
    this.mp.sendEmote(text);
    audio.play('pop');
  }

  _showLocalBubble(text) {
    if (!this.playerMesh) return;
    if (this.localBubble) this.playerMesh.root.remove(this.localBubble);
    this.localBubble = badgeSprite(text, { bg: '#ffe14d', size: 1.6, fontSize: 32 });
    this.localBubble.position.set(0, 3.6, 0);
    this.playerMesh.root.add(this.localBubble);
    this.localBubbleTimer = 3.0;
  }

  honk() {
    audio.play('honk');
    if (this.activeDoorBuilding) return;
    const px = this.inCar ? this.inCar.x : this.player.x;
    const pz = this.inCar ? this.inCar.z : this.player.z;
    for (const npc of this.npcs) {
      if (npc.seatedCarId) continue;
      if (Math.hypot(npc.x - px, npc.z - pz) < 13) {
        npc.vy = 6.5;
        this._showNpcBubble(npc, npc.line);
      }
    }
  }

  _showNpcBubble(npc, text) {
    if (npc.bubble) npc.mesh.root.remove(npc.bubble);
    npc.bubble = badgeSprite(text, { bg: '#fff7d6', size: 1.5, fontSize: 30 });
    npc.bubble.position.set(0, 3.3, 0);
    npc.mesh.root.add(npc.bubble);
    npc.bubbleTimer = 2.6;
  }

  unlockPrizeFromRemote(index, byName, silent = false) {
    const p = this.prizes[index];
    if (!p || p.collected) return;
    p.collected = true;
    const count = this.prizes.filter((x) => x.collected).length;
    if (!silent) {
      this.cash = earnCash(this.cash, 300);
      saveJSON('w3d-cash', this.cash);
      audio.play('pickup');
      this.cb.onToast?.(`🎉 ${byName} vừa tìm thấy Quà ${index + 1} cho cả nhóm (+💵 300)!`);
      this.cb.onPrize?.({
        reward: p.reward,
        at: p.reward.score || (count * 300),
        label: `🏆 Co-Op (${count}/${this.prizes.length}) • ${byName}`,
      });
    }
    this._unlockEndlessTasksIfReady(silent);
    this._emitHud();
  }

  _unlockEndlessTasksIfReady(silent = false) {
    if (!this.prizes.length) return;
    const allCollected = this.prizes.every((p) => p.collected);
    if (allCollected && !this.taskState.unlocked) {
      this.taskState.unlocked = true;
      this._saveTaskState();
      if (!silent) {
        this.cb.onToast?.('🎯 Đã mở khóa Nhiệm Vụ Bất Tận Mèowami! Hoàn thành chuỗi nhiệm vụ nhận phụ kiện hiếm!');
      }
      if (!this.taskState.activeTask) {
        this.startRandomTask(null, { silent: true });
      }
    }
  }

  _saveTaskState() {
    saveJSON('w3d-tasks', {
      unlocked: this.taskState.unlocked,
      completedCount: this.taskState.completedCount,
      streak: this.taskState.streak,
      bestStreak: this.taskState.bestStreak,
      unlockedAccessories: this.taskState.unlockedAccessories,
    });
  }

  startRandomTask(preferredType = null, opts = {}) {
    if (!this.taskState.unlocked) {
      if (this.prizes.length > 0 && this.prizes.every((p) => p.collected)) {
        this.taskState.unlocked = true;
      } else {
        const left = this.prizes.filter((p) => !p.collected).length;
        if (!opts.silent) {
          this.cb.onToast?.(`🔒 Tìm thêm ${left} phần thưởng chính để mở khóa Nhiệm Vụ Bất Tận Mèowami!`);
        }
        return null;
      }
    }

    this._clearTaskVipFromCars();
    const origin = this.activeDoorBuilding && this.exteriorReturnPos ? this.exteriorReturnPos : this.player;
    const task = generateRandomTask(origin, { preferredType, lastType: this._lastTaskType });
    this._lastTaskType = task.type;
    this.taskState.activeTask = task;
    this._saveTaskState();
    this._syncTaskVisuals(true);
    if (!opts.silent) {
      this.cb.onToast?.(`${task.emoji} ${task.title}: ${task.description}`);
    }
    this._emitHud();
    return task;
  }

  skipTask() {
    if (!this.taskState.unlocked) return null;
    this._clearTaskVipFromCars();
    if (this.taskState.activeTask) {
      const res = applyTaskResult(this.taskState, 'skipped', 0);
      this.taskState = res.state;
      this._saveTaskState();
    }
    return this.startRandomTask();
  }

  getTaskSnapshot() {
    const activeTask = this.taskState.activeTask;
    const refPos = this.activeDoorBuilding && this.exteriorReturnPos ? this.exteriorReturnPos : this.player;
    const dx = activeTask?.target ? activeTask.target.x - refPos.x : 0;
    const dz = activeTask?.target ? activeTask.target.z - refPos.z : 0;
    return {
      ...this.taskState,
      rank: getTaskRank(this.taskState.completedCount),
      mult: getStreakMultiplier(this.taskState.streak),
      activeTargetArrow: activeTask?.target ? compassArrow(dx, dz) : null,
      activeTargetDist: activeTask?.target ? Math.round(Math.hypot(dx, dz)) : 0,
    };
  }

  _clearTaskVipFromCars() {
    for (const car of this.cars) {
      for (let i = car.npcPassengers.length - 1; i >= 0; i--) {
        const p = car.npcPassengers[i];
        if (!p.isTaxiVip) continue;
        this.exteriorGroup.remove(p.mesh.root);
        car.npcPassengers.splice(i, 1);
      }
      car.seatsState = releaseVehicleSeat(car.seatsState, 'taxi-vip').seatsState;
    }
  }

  _syncTaskVisuals(force = false) {
    const t = this.taskState.activeTask;
    const key = t ? `${t.id}|${t.stage}|${t.currentCheckpoint ?? 0}` : '';
    if (!force && key === this._taskVisualKey) return;
    this._taskVisualKey = key;

    while (this.taskVisualGroup.children.length) {
      this.taskVisualGroup.remove(this.taskVisualGroup.children[0]);
    }
    this._taskAnimators = [];
    this._taxiVipNpc = null;

    if (!t || !t.target) return;

    const tx = t.target.x;
    const ty = t.target.y || 0;
    const tz = t.target.z;
    const beamColor = t.type === 'secret_drop' ? '#ff4fd8' : t.type === 'treasure' ? '#ffe14d' : '#4df5ff';

    // Tall GPS target beam + ground ring
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 1.15, 44, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.set(tx, ty + 22, tz);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 24),
      new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(tx, ty + 0.1, tz);
    const label = badgeSprite(`${t.emoji} ${t.stage === 'pickup' ? 'ĐÓN/NHẬN' : 'ĐÍCH'}`, { bg: '#ffe14d', size: 1.65, fontSize: 34 });
    label.position.set(tx, ty + 4.8, tz);
    this.taskVisualGroup.add(beam, ring, label);

    if (t.type === 'checkpoint' && Array.isArray(t.checkpoints)) {
      const idx = t.currentCheckpoint || 0;
      const curr = t.checkpoints[idx];
      if (curr) {
        const cpRing = buildCheckpointRing3D('#4df5ff');
        cpRing.position.set(curr.x, (curr.y || 0) + 3.2, curr.z);
        this.taskVisualGroup.add(cpRing);
        this._taskAnimators.push(cpRing);
      }
      const next = t.checkpoints[idx + 1];
      if (next) {
        const nextRing = buildCheckpointRing3D('#ffe14d');
        nextRing.position.set(next.x, (next.y || 0) + 3.2, next.z);
        nextRing.scale.set(0.78, 0.78, 0.78);
        this.taskVisualGroup.add(nextRing);
        this._taskAnimators.push(nextRing);
      }
    } else if (t.type === 'treasure') {
      const briefcase = buildBriefcase3D();
      briefcase.position.set(tx, ty, tz);
      this.taskVisualGroup.add(briefcase);
      this._taskAnimators.push(briefcase);
    } else if (t.type === 'taxi' && t.stage === 'pickup' && t.pickup) {
      const vip = buildNpc3D('#ff4fd8', '#26221f', '#ffe14d', 99, {
        faceVariant: pickNpcFaceVariant(t.id || 99),
      });
      vip.root.position.set(t.pickup.x, t.pickup.y || 0, t.pickup.z);
      const vipTag = badgeSprite('🙋 VIP', { bg: '#ff9ebb', size: 1.25, fontSize: 34 });
      vipTag.position.set(0, 3.15, 0);
      vip.root.add(vipTag);
      this.taskVisualGroup.add(vip.root);
      this._taxiVipNpc = vip;
    }
  }

  /**
   * Sync remote co-op friend AND multi-seat vehicle state!
   */
  _upsertRemotePlayer(id, st) {
    let rp = this.remotePlayers.get(id);
    if (!rp) {
      const skinObj = SKINS[st.skin] || this.skin;
      const mesh = buildPlayer3D(skinObj, this.face, this.tone);
      setPlayerAccessory3D(mesh, st.accessory || 'none');
      const tag = badgeSprite(st.name || 'Bạn chơi', { bg: '#7ce8c8', size: 1.35, fontSize: 30 });
      tag.position.set(0, 3.35, 0);
      mesh.root.add(tag);
      this.scene.add(mesh.root);
      rp = {
        id,
        name: st.name || 'Bạn chơi',
        skin: st.skin,
        accessory: st.accessory || 'none',
        interiorId: st.interiorId || null,
        x: st.x || 0, y: st.y || 0, z: st.z || 14, yaw: st.yaw || 0,
        tx: st.x || 0, ty: st.y || 0, tz: st.z || 14, tyaw: st.yaw || 0,
        moving: false,
        inCarId: null,
        seatIndex: null,
        mesh, tag, bubble: null, bubbleTimer: 0,
      };
      this.remotePlayers.set(id, rp);
    }

    const nextCarId = st.inCarId || null;
    const nextSeatIndex = nextCarId
      ? (Number.isInteger(st.seatIndex) ? st.seatIndex : 0)
      : null;

    // Release previous vehicle seat if the remote friend exited or switched cars/seats
    if (rp.inCarId && (rp.inCarId !== nextCarId || rp.seatIndex !== nextSeatIndex)) {
      const prevCar = this.cars.find((c) => c.id === rp.inCarId);
      if (prevCar) {
        prevCar.seatsState = releaseVehicleSeat(prevCar.seatsState, id).seatsState;
        if (prevCar.remoteDriverId === id) {
          prevCar.remoteDriverId = null;
          prevCar.remoteTarget = null;
        }
      }
    }

    rp.tx = st.x ?? rp.tx;
    rp.ty = st.y ?? rp.ty;
    rp.tz = st.z ?? rp.tz;
    rp.tyaw = st.yaw ?? rp.tyaw;
    rp.moving = !!st.moving;
    rp.inCarId = nextCarId;
    rp.seatIndex = nextSeatIndex;
    rp.interiorId = st.interiorId || null;

    // Bind remote peer into their seat & sync driven vehicle if seatIndex === 0
    if (rp.inCarId) {
      const car = this.cars.find((c) => c.id === rp.inCarId);
      if (car) {
        if (nextSeatIndex >= 0 && nextSeatIndex < car.seatsState.length && (car.seatsState[nextSeatIndex] == null || car.seatsState[nextSeatIndex] === id)) {
          car.seatsState[nextSeatIndex] = id;
        } else {
          const seatRes = assignVehicleSeat(car.seatsState, id, nextSeatIndex === 0);
          if (seatRes.ok) {
            car.seatsState = seatRes.seatsState;
            rp.seatIndex = seatRes.seatIndex;
          }
        }

        if (rp.seatIndex === 0 && car !== this.inCar) {
          const firstBind = car.remoteDriverId !== id || !car.remoteTarget;
          const tx = st.carX ?? rp.tx;
          const ty = st.carY ?? rp.ty ?? 0;
          const tz = st.carZ ?? rp.tz;
          const tyaw = st.carYaw ?? rp.tyaw;
          const tspeed = st.carSpeed ?? 0;
          car.remoteDriverId = id;
          car.ai = false;
          car.remoteTarget = { x: tx, y: ty, z: tz, yaw: tyaw, speed: tspeed };
          if (firstBind || Math.hypot(tx - car.x, tz - car.z) > 15) {
            car.x = tx;
            car.y = ty;
            car.z = tz;
            car.yaw = tyaw;
            car.speed = tspeed;
            car.mesh.root.position.set(car.x, car.y, car.z);
            car.mesh.root.rotation.y = car.yaw;
          }
          if (st.carColor && car.customColor !== st.carColor) {
            car.customColor = st.carColor;
            repaintVehicle3D(car.mesh, st.carColor);
          }
          if (this.ridingCar === car) this.ridingPeerId = id;
        } else if (car.remoteDriverId === id && rp.seatIndex !== 0) {
          car.remoteDriverId = null;
          car.remoteTarget = null;
        }
      }
    }

    if (st.accessory && st.accessory !== rp.accessory) {
      rp.accessory = st.accessory;
      setPlayerAccessory3D(rp.mesh, rp.accessory);
    }

    if (st.name && st.name !== rp.name) {
      rp.name = st.name;
      rp.mesh.root.remove(rp.tag);
      rp.tag = badgeSprite(rp.name, { bg: '#7ce8c8', size: 1.35, fontSize: 30 });
      rp.tag.position.set(0, 3.35, 0);
      rp.mesh.root.add(rp.tag);
    }
  }

  _removeRemotePlayer(id) {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    if (rp.inCarId) {
      const car = this.cars.find((c) => c.id === rp.inCarId);
      if (car) {
        car.seatsState = releaseVehicleSeat(car.seatsState, id).seatsState;
        if (car.remoteDriverId === id) {
          car.remoteDriverId = null;
          car.remoteTarget = null;
        }
      }
    }
    this.scene.remove(rp.mesh.root);
    this.remotePlayers.delete(id);
    if (this.ridingPeerId === id) this.ridingPeerId = null;
  }

  _showRemoteEmote(id, text) {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    if (rp.bubble) rp.mesh.root.remove(rp.bubble);
    rp.bubble = badgeSprite(text, { bg: '#ffe14d', size: 1.6, fontSize: 32 });
    rp.bubble.position.set(0, 4.15, 0);
    rp.mesh.root.add(rp.bubble);
    rp.bubbleTimer = 3.0;
  }

  teleportToPrize(index) {
    const p = this.prizes[index];
    if (!p) return;
    if (this.activeDoorBuilding) this._resetInteriorImmediate();
    if (this.ridingCar) this.toggleVehicle();
    if (this.inCar && (p.y || 0) > 0) this.toggleVehicle();
    if (this.inCar) {
      this.inCar.x = p.x;
      this.inCar.z = p.z;
      this.inCar.speed = 0;
    }
    this.player.x = p.x;
    this.player.z = p.z;
    this.player.y = p.y || 0;
    this.player.vy = 0;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setSize(r.width, r.height, false);
    const aspect = r.width / r.height;
    this.camera.fov = aspect < 0.78 ? 68 : 58;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    this.lastNow = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min((now - this.lastNow) / 1000, 0.05);
      this.lastNow = now;
      this._step(dt);
      this._render();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.keys.clear();
  }

  _readInput() {
    const up = this.keys.has('w') || this.keys.has('arrowup');
    const down = this.keys.has('s') || this.keys.has('arrowdown');
    const left = this.keys.has('a') || this.keys.has('arrowleft');
    const right = this.keys.has('d') || this.keys.has('arrowright');
    const forward = (up ? 1 : 0) - (down ? 1 : 0) - this.touchMove.y + this.touchDrive.throttle;
    const strafe = (right ? 1 : 0) - (left ? 1 : 0) + this.touchMove.x + this.touchDrive.steer;
    const climb = (this.keys.has(' ') ? 1 : 0) - (this.keys.has('shift') ? 1 : 0) + this.touchDrive.climb;
    return {
      forward: Math.max(-1, Math.min(1, forward)),
      right: Math.max(-1, Math.min(1, strafe)),
      climb: Math.max(-1, Math.min(1, climb)),
      sprint: this.keys.has('shift') || this.touchSprint,
      jump: this.keys.has(' ') || this.touchJump,
    };
  }

  _applyTimeOfDay(force = false) {
    const pal = getTimeOfDayPalette(this.timePhase);
    const key = `${pal.mode}|${pal.skyTop}|${pal.skyHorizon}`;
    if (!force && key === this.lastSkyKey) return;
    this.lastSkyKey = key;

    this.skyDome.updateGradient(pal.skyTop, pal.skyHorizon);
    this.skyDome.starMat.opacity = pal.nightFactor * 0.9;
    this.scene.fog.color.set(pal.fog);
    this.sunLight.color.set(pal.sunColor);
    this.sunLight.intensity = pal.sunIntensity;
    this.hemiLight.color.set(pal.hemiSky);
    this.hemiLight.groundColor.set(pal.hemiGround);
    this.hemiLight.intensity = pal.hemiIntensity;
    if (this.sunGroup) this.sunGroup.visible = pal.mode !== 'night';
    for (const m of this.nightGlowList) {
      if ('opacity' in m && m.transparent) m.opacity = 0.25 + pal.nightFactor * 0.75;
    }
    for (const p of this.nightPuddles) {
      p.opacity = 0.06 + pal.nightFactor * 0.42;
    }
  }

  _step(dt) {
    this.elapsed += dt;
    const inp = this._readInput();

    if (this.buffs.speed > 0) this.buffs.speed = Math.max(0, this.buffs.speed - dt);
    if (this.buffs.jump > 0) this.buffs.jump = Math.max(0, this.buffs.jump - dt);
    if (this._taxiFootWarnCooldown > 0) this._taxiFootWarnCooldown = Math.max(0, this._taxiFootWarnCooldown - dt);

    if (this.timeMode === 'auto') {
      this.timePhase = (this.timePhase + dt / 150) % 1;
      this._applyTimeOfDay(false);
    }

    // 1. Player (Door Interior Room, Passenger Seat, Driven Vehicle, or Exterior Foot)
    if (this.activeDoorBuilding && this.interiorState) {
      const next = stepPlayer(this.player, {
        forward: inp.forward,
        right: inp.right,
        sprint: inp.sprint,
        jump: inp.jump,
        cameraYaw: this.cameraYaw,
        speedMul: this.buffs.speed > 0 ? 1.35 : 1,
        jumpMul: this.buffs.jump > 0 ? 1.3 : 1,
      }, dt, [], []);
      if (next.jumped) audio.play('jump');

      const bounds = this.interiorState.bounds || { minX: -7, maxX: 7, minZ: -6, maxZ: 6 };
      next.x = Math.max(bounds.minX, Math.min(bounds.maxX, next.x));
      next.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, next.z));
      this.player = next;

      if (this.playerMesh) {
        this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
        this.playerMesh.root.rotation.y = this.player.yaw;
        this.playerMesh.root.scale.set(1, 1, 1);
        const swing = this.player.moving ? Math.sin(this.elapsed * 11) * 0.65 : 0;
        this.playerMesh.legL.rotation.x = swing;
        this.playerMesh.legR.rotation.x = -swing;
        this.playerMesh.armL.rotation.x = -swing * 0.8;
        this.playerMesh.armR.rotation.x = swing * 0.8;
        this.playerMesh.body.position.y = this.player.moving ? Math.abs(Math.sin(this.elapsed * 10)) * 0.06 : 0;
      }

      if (this.interiorState.worker) {
        this.interiorState.worker.armR.rotation.x = -0.5 + Math.sin(this.elapsed * 3.5) * 0.35;
      }

      if (!this._doorBusy && this.player.z > 5.75 && Math.abs(this.player.x) < 2.6) {
        this.exitDoorBuilding();
      }
    } else if (this.ridingCar) {
      const car = this.ridingCar;
      const seatIdx = this.ridingSeatIndex ?? 1;
      const pos = getSeatWorldPos(car, seatIdx);
      const bob = car.kind === 'boat' ? Math.sin(this.elapsed * 3.2 + car.x) * 0.14 : 0;
      this.player.x = pos.x;
      this.player.y = pos.y;
      this.player.z = pos.z;
      this.player.yaw = pos.yaw;
      this.ridingPeerId = car.remoteDriverId || null;

      if (!this.dragging && (Math.abs(car.speed) > 1.5 || car.kind === 'heli' || car.kind === 'plane')) {
        this.cameraYaw = lerpAngle(this.cameraYaw, car.yaw + Math.PI, Math.min(1, dt * 3.2));
      }

      if (this.playerMesh) {
        this.playerMesh.root.position.set(pos.x, pos.y + bob, pos.z);
        this.playerMesh.root.rotation.y = pos.yaw;
        this.playerMesh.root.scale.set(0.88, 0.88, 0.88);
        this.playerMesh.legL.rotation.x = -1.1;
        this.playerMesh.legR.rotation.x = -1.1;
        this.playerMesh.armL.rotation.x = -0.45;
        this.playerMesh.armR.rotation.x = -0.45;
      }
    } else if (this.ridingPeerId) {
      const rp = this.remotePlayers.get(this.ridingPeerId);
      if (rp && rp.inCarId) {
        this.player.x = rp.x + Math.cos(rp.yaw) * 0.8;
        this.player.y = rp.y + 0.45;
        this.player.z = rp.z - Math.sin(rp.yaw) * 0.8;
        this.player.yaw = rp.yaw;
        if (this.playerMesh) {
          this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
          this.playerMesh.root.rotation.y = this.player.yaw;
          this.playerMesh.root.scale.set(0.88, 0.88, 0.88);
        }
      } else {
        this.ridingPeerId = null;
      }
    } else if (this.inCar) {
      const car = this.inCar;
      const next = stepVehicle(car, {
        throttle: inp.forward,
        steer: -inp.right,
        handbrake: inp.jump,
        boost: inp.sprint,
        climb: inp.climb,
      }, dt);
      Object.assign(car, next);
      if (next.hitWall) audio.play('thud');

      const pos = getSeatWorldPos(car, 0);
      const bob = car.kind === 'boat' ? Math.sin(this.elapsed * 3.2 + car.x) * 0.14 : 0;
      this.player.x = pos.x;
      this.player.y = pos.y;
      this.player.z = pos.z;
      this.player.yaw = pos.yaw;

      if (!this.dragging && (Math.abs(car.speed) > 1.5 || car.kind === 'heli' || car.kind === 'plane')) {
        const behindYaw = car.yaw + Math.PI;
        this.cameraYaw = lerpAngle(this.cameraYaw, behindYaw, Math.min(1, dt * 3.2));
      }

      if (this.playerMesh) {
        this.playerMesh.root.position.set(pos.x, pos.y + bob, pos.z);
        this.playerMesh.root.rotation.y = pos.yaw;
        this.playerMesh.root.scale.set(0.88, 0.88, 0.88);
        this.playerMesh.legL.rotation.x = -1.1;
        this.playerMesh.legR.rotation.x = -1.1;
        this.playerMesh.armL.rotation.x = -0.9;
        this.playerMesh.armR.rotation.x = -0.9;
      }
      if (car.kind === 'bike' || car.kind === 'plane') {
        car.mesh.chassis.rotation.z = inp.right * 0.28 * Math.min(1, Math.abs(car.speed) / 10);
      }
    } else {
      const next = stepPlayer(this.player, {
        forward: inp.forward,
        right: inp.right,
        sprint: inp.sprint,
        jump: inp.jump,
        cameraYaw: this.cameraYaw,
        speedMul: this.buffs.speed > 0 ? 1.5 : 1,
        jumpMul: this.buffs.jump > 0 ? 1.5 : 1,
      }, dt);
      if (next.jumped) audio.play('jump');
      this.player = next;

      if (this.playerMesh) {
        this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
        this.playerMesh.root.rotation.y = this.player.yaw;
        this.playerMesh.root.scale.set(1, 1, 1);
        const swing = this.player.moving ? Math.sin(this.elapsed * (inp.sprint || this.buffs.speed > 0 ? 16 : 10)) * 0.7 : 0;
        this.playerMesh.legL.rotation.x = swing;
        this.playerMesh.legR.rotation.x = -swing;
        this.playerMesh.armL.rotation.x = -swing * 0.8;
        this.playerMesh.armR.rotation.x = swing * 0.8;
        this.playerMesh.body.position.y = this.player.moving ? Math.abs(Math.sin(this.elapsed * 10)) * 0.08 : 0;
      }
    }

    if (this.localBubble) {
      this.localBubbleTimer -= dt;
      if (this.localBubbleTimer <= 0) {
        this.playerMesh?.root.remove(this.localBubble);
        this.localBubble = null;
      }
    }

    // 2. AI Traffic, Remote-Driven Co-Op Vehicles, Multi-Seat NPC Passengers & Visuals
    for (const car of this.cars) {
      if (car.remoteDriverId && car.remoteTarget) {
        const t = Math.min(1, dt * 12);
        car.x += (car.remoteTarget.x - car.x) * t;
        car.y += ((car.remoteTarget.y || 0) - (car.y || 0)) * t;
        car.z += (car.remoteTarget.z - car.z) * t;
        car.yaw = lerpAngle(car.yaw, car.remoteTarget.yaw, t);
        car.speed = car.remoteTarget.speed || 0;
      } else if (car.ai && car.loop && TRAFFIC_LOOPS[car.loop]) {
        const pts = TRAFFIC_LOOPS[car.loop];
        let [tx, tz] = pts[car.waypointIdx];
        const chasing = !this.activeDoorBuilding && car.police && this.wanted.stars > 0;
        if (chasing) { tx = this.player.x; tz = this.player.z; }
        const dx = tx - car.x;
        const dz = tz - car.z;
        const dist = Math.hypot(dx, dz);
        if (!chasing && dist < 5.5) car.waypointIdx = (car.waypointIdx + 1) % pts.length;
        const blocked = !chasing && !this.activeDoorBuilding && Math.hypot(this.player.x - car.x, this.player.z - car.z) < 7.5;
        car.yaw = lerpAngle(car.yaw, Math.atan2(dx, dz), Math.min(1, dt * (chasing ? 3.5 : 4.2)));
        car.speed += ((blocked ? 0 : (chasing ? 15 : 10.5)) - car.speed) * Math.min(1, dt * 4);
        const next = stepVehicle(car, { throttle: 0, steer: 0 }, dt);
        car.x = next.x;
        car.z = next.z;
        if (next.hitWall) car.speed *= 0.3;
      }

      const bob = car.kind === 'boat' ? Math.sin(this.elapsed * 3.2 + car.x) * 0.14 : 0;
      car.mesh.root.position.set(car.x, (car.y || 0) + bob, car.z);
      car.mesh.root.rotation.y = car.yaw;
      if (car.kind === 'car') {
        car.mesh.chassis.position.y = Math.abs(car.speed) > 1 ? Math.sin(this.elapsed * 22) * 0.03 : 0;
      }
      for (const w of car.mesh.wheels) w.rotation.x += car.speed * dt * 1.4;
      if (car.mesh.rotor) {
        const active = car === this.inCar || !!car.remoteDriverId || (car.y || 0) > 0.2;
        const spin = active ? 20 : 2.5;
        if (car.kind === 'heli') car.mesh.rotor.rotation.y += dt * spin;
        else car.mesh.rotor.rotation.z += dt * spin;
      }

      if (car.police && car.mesh.sirenL) {
        const flash = Math.floor(this.elapsed * 8) % 2 === 0;
        car.mesh.sirenL.material.color.setHex(flash ? 0xff2244 : 0x551122);
        car.mesh.sirenR.material.color.setHex(flash ? 0x112255 : 0x2288ff);
      }

      // Position seated NPC/VIP passengers visibly inside their vehicle seats
      if (car.npcPassengers.length) {
        for (const p of car.npcPassengers) {
          const seatPos = getSeatWorldPos(car, p.seatIndex);
          p.mesh.root.position.set(seatPos.x, seatPos.y + bob, seatPos.z);
          p.mesh.root.rotation.y = seatPos.yaw;
          p.mesh.legL.rotation.x = -1.1;
          p.mesh.legR.rotation.x = -1.1;
          p.mesh.armL.rotation.x = -0.45;
          p.mesh.armR.rotation.x = -0.45 + Math.sin(this.elapsed * 3 + p.seatIndex) * 0.15;
        }
      }

      if (!this.activeDoorBuilding && this.inCar && car !== this.inCar && (car.y || 0) < 2 && (this.inCar.y || 0) < 2) {
        const d = Math.hypot(car.x - this.inCar.x, car.z - this.inCar.z);
        if (d < 3.4) {
          const push = (3.4 - d) * 0.5;
          const ang = Math.atan2(this.inCar.x - car.x, this.inCar.z - car.z);
          this.inCar.x += Math.sin(ang) * push;
          this.inCar.z += Math.cos(ang) * push;
          this.inCar.speed *= -0.35;
          audio.play('bonk');
          if (car.police) this._triggerWanted();
        }
      }
    }

    // 3. Living NPCs & Shop Workers waving gently
    for (const sw of this.shopWorkers) {
      sw.mesh.armR.rotation.x = -0.5 + Math.sin(this.elapsed * 3.5 + sw.shop.x) * 0.35;
    }
    for (const npc of this.npcs) {
      if (npc.seatedCarId) continue;
      npc.turnTimer -= dt;
      if (npc.turnTimer <= 0) {
        const backAng = Math.atan2(npc.homeX - npc.x, npc.homeZ - npc.z);
        const distHome = Math.hypot(npc.homeX - npc.x, npc.homeZ - npc.z);
        npc.yaw = distHome > 10 ? backAng : npc.yaw + (Math.random() - 0.5) * 2.2;
        npc.turnTimer = 2.2 + Math.random() * 2.5;
      }
      npc.x += Math.sin(npc.yaw) * npc.speed * dt;
      npc.z += Math.cos(npc.yaw) * npc.speed * dt;
      if (npc.y > 0 || npc.vy > 0) {
        npc.vy -= 22 * dt;
        npc.y = Math.max(0, npc.y + npc.vy * dt);
        if (npc.y === 0) npc.vy = 0;
      }
      if (!this.activeDoorBuilding) {
        const pd = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
        const bumpR = this.inCar ? 2.8 : 1.4;
        if (pd < bumpR && npc.y < 0.2 && this.player.y < 2) {
          npc.vy = 7.5;
          const away = Math.atan2(npc.x - this.player.x, npc.z - this.player.z);
          npc.x += Math.sin(away) * 1.1;
          npc.z += Math.cos(away) * 1.1;
          npc.yaw = away;
          this._showNpcBubble(npc, npc.line);
          audio.play('pop');
          if (this.inCar && Math.abs(this.inCar.speed) > 8) this._triggerWanted();
        }
      }
      if (npc.bubble) {
        npc.bubbleTimer -= dt;
        if (npc.bubbleTimer <= 0) {
          npc.mesh.root.remove(npc.bubble);
          npc.bubble = null;
        }
      }
      npc.walkPhase += dt * 7;
      const s = Math.sin(npc.walkPhase) * 0.55;
      npc.mesh.root.position.set(npc.x, npc.y, npc.z);
      npc.mesh.root.rotation.y = npc.yaw;
      npc.mesh.legL.rotation.x = s;
      npc.mesh.legR.rotation.x = -s;
      npc.mesh.armL.rotation.x = -s * 0.7;
      npc.mesh.armR.rotation.x = s * 0.7;
    }

    // 4. Interpolate Remote Co-Op Friends (seated neatly inside any seat 0..5!)
    const localInteriorId = this.activeDoorBuilding?.id || null;
    for (const rp of this.remotePlayers.values()) {
      rp.x += (rp.tx - rp.x) * Math.min(1, dt * 12);
      rp.y += (rp.ty - rp.y) * Math.min(1, dt * 12);
      rp.z += (rp.tz - rp.z) * Math.min(1, dt * 12);
      rp.yaw = lerpAngle(rp.yaw, rp.tyaw, Math.min(1, dt * 12));

      rp.mesh.root.visible = (rp.interiorId || null) === localInteriorId;

      const drivenCar = rp.inCarId ? this.cars.find((c) => c.id === rp.inCarId) : null;
      if (drivenCar && !rp.interiorId) {
        const seatIdx = Number.isInteger(rp.seatIndex) ? rp.seatIndex : 0;
        const pos = getSeatWorldPos(drivenCar, seatIdx);
        const bob = drivenCar.kind === 'boat' ? Math.sin(this.elapsed * 3.2 + drivenCar.x) * 0.14 : 0;
        rp.mesh.root.position.set(pos.x, pos.y + bob, pos.z);
        rp.mesh.root.rotation.y = pos.yaw;
        rp.mesh.root.scale.set(0.88, 0.88, 0.88);
        rp.mesh.legL.rotation.x = -1.1;
        rp.mesh.legR.rotation.x = -1.1;
        rp.mesh.armL.rotation.x = seatIdx === 0 ? -0.9 : -0.45;
        rp.mesh.armR.rotation.x = seatIdx === 0 ? -0.9 : -0.45;
      } else {
        rp.mesh.root.position.set(rp.x, rp.y, rp.z);
        rp.mesh.root.rotation.y = rp.yaw;
        rp.mesh.root.scale.set(1, 1, 1);
        const sw = rp.moving ? Math.sin(this.elapsed * 11) * 0.65 : 0;
        rp.mesh.legL.rotation.x = sw;
        rp.mesh.legR.rotation.x = -sw;
        rp.mesh.armL.rotation.x = -sw * 0.7;
        rp.mesh.armR.rotation.x = sw * 0.7;
      }
      if (rp.bubble) {
        rp.bubbleTimer -= dt;
        if (rp.bubbleTimer <= 0) {
          rp.mesh.root.remove(rp.bubble);
          rp.bubble = null;
        }
      }
    }

    // 5. Prizes: animate beacons + lock state + check 3D pickup + unlock Endless Tasks at 3/3!
    this.prizes.forEach((p, i) => {
      const pm = this.prizeMeshes[i];
      if (!pm) return;
      pm.group.visible = !p.collected;
      if (!p.collected) {
        const unlocked = isPrizeUnlocked(p, this.prizes);
        pm.label.visible = unlocked;
        if (pm.lockedLabel) pm.lockedLabel.visible = !unlocked;
        pm.beam.material.opacity = unlocked ? 0.26 : 0.06;
        pm.gift.rotation.y = this.elapsed * (unlocked ? 1.8 : 0.4) + i;
        pm.gift.position.y = 2.0 + Math.sin(this.elapsed * 3.2 + i) * (unlocked ? 0.35 : 0.1);
        const pulse = 1 + Math.sin(this.elapsed * 4 + i) * 0.14;
        pm.ring.scale.set(pulse, pulse, 1);
      }
    });

    if (!this.activeDoorBuilding) {
      const collected = checkPrizePickup(this.player.x, this.player.z, this.prizes, PLAYER_RULES.prizePickupRadius, this.player.y);
      if (collected) {
        audio.play('pickup');
        this.cash = earnCash(this.cash, 300);
        saveJSON('w3d-cash', this.cash);
        const count = this.prizes.filter((p) => p.collected).length;
        this.mp.broadcastPrize(collected.index);
        this.cb.onPrize?.({
          reward: collected.reward,
          at: collected.reward.score || (count * 300),
          label: `🏆 Kho báu 3D (${count}/${this.prizes.length}) • +💵 300`,
        });
        if (count === 2 && this.prizes[2] && !this.prizes[2].collected) {
          this.cb.onToast?.('🔓 Khách Sạn Meo đã mở khóa! Leo cầu thang lên sân thượng lấy Quà 3 nào! 🏨');
        }
        this._unlockEndlessTasksIfReady(false);
        this._emitHud();
      }
    }

    // 6. Active Endless Randomized Task Tick + 3D Task Visuals
    if (this.taskState.activeTask) {
      const curTask = this.taskState.activeTask;
      const nearBldg = this.activeDoorBuilding
        ? this.activeDoorBuilding
        : (findNearestDoorBuilding(this.player.x, this.player.z, this.player.y) || findInteriorBuilding(this.player.x, this.player.z, this.player.y));

      if (curTask.type === 'taxi' && curTask.stage === 'pickup' && !this.inCar && !this.activeDoorBuilding && curTask.target) {
        if (Math.hypot(this.player.x - curTask.target.x, this.player.z - curTask.target.z) <= 6.5 && this._taxiFootWarnCooldown <= 0) {
          this._taxiFootWarnCooldown = 4.0;
          this.cb.onToast?.('🚕 Nhiệm vụ Taxi cần lái xe có ghế khách tới đón VIP!');
        }
      }

      const activeCar = this.inCar || this.ridingCar;
      const stepRes = stepActiveTask(curTask, {
        px: this.activeDoorBuilding && this.exteriorReturnPos ? this.exteriorReturnPos.x : this.player.x,
        py: this.activeDoorBuilding ? 0 : this.player.y,
        pz: this.activeDoorBuilding && this.exteriorReturnPos ? this.exteriorReturnPos.z : this.player.z,
        inCar: this.inCar || null,
        passengerCount: activeCar ? activeCar.seatsState.filter((occ, idx) => idx >= 1 && occ != null).length : 0,
        nearBuildingId: nearBldg?.id || null,
        activeDoorBuildingId: this.activeDoorBuilding?.id || null,
        speed: this.inCar ? Math.abs(this.inCar.speed) : (this.player.speed || 0),
      }, dt);

      this.taskState.activeTask = stepRes.task;

      if (stepRes.event === 'checkpoint') {
        audio.play('pop');
        this.cb.onToast?.(`🏁 Checkpoint ${stepRes.checkpointIndex}/${curTask.checkpoints?.length || 4}!`);
      } else if (stepRes.event === 'picked_up') {
        audio.play('pickup');
        if (curTask.type === 'taxi') {
          if (this.inCar) {
            const vipRes = assignVehicleSeat(this.inCar.seatsState, 'taxi-vip', false);
            if (vipRes.ok) {
              this.inCar.seatsState = vipRes.seatsState;
              const vipMesh = buildNpc3D('#ff4fd8', '#26221f', '#ffe14d', 99, {
                faceVariant: pickNpcFaceVariant(curTask.id || 99),
              });
              vipMesh.root.scale.set(0.84, 0.84, 0.84);
              const sPos = getSeatWorldPos(this.inCar, vipRes.seatIndex);
              vipMesh.root.position.set(sPos.x, sPos.y, sPos.z);
              vipMesh.root.rotation.y = sPos.yaw;
              this.exteriorGroup.add(vipMesh.root);
              this.inCar.npcPassengers.push({
                mesh: vipMesh,
                seatIndex: vipRes.seatIndex,
                line: 'Cảm ơn bác tài Mèowami!',
                isTaxiVip: true,
              });
            }
          }
          this.cb.onToast?.(`🚕 Đã đón khách VIP! Chở tới ${curTask.dropoff.landmark}!`);
        } else if (curTask.type === 'secret_drop') {
          const targetStars = stepRes.wantedStars || curTask.wantedOnPickup || 2;
          while (this.wanted.stars < targetStars) this._triggerWanted();
          this.cb.onToast?.(`🕶️ Đã lấy mật thư! Cắt đuôi cảnh sát giao tới ${curTask.dropoff.landmark}!`);
        } else {
          this.cb.onToast?.(`📦 Đã nhận hàng! Giao ngay tới ${curTask.dropoff.landmark}!`);
        }
      } else if (stepRes.event === 'completed') {
        this._clearTaskVipFromCars();
        const applied = applyTaskResult(this.taskState, 'completed', stepRes.rewardCash);
        this.taskState = applied.state;
        this.cash = earnCash(this.cash, applied.finalReward);
        saveJSON('w3d-cash', this.cash);
        this._saveTaskState();
        audio.play('taskDone');
        this.fireConfetti();
        this.mp.broadcastTaskDone(`${curTask.title} (+💵 ${applied.finalReward})`);

        if (applied.newlyUnlockedAccessory) {
          this.setAccessory(applied.newlyUnlockedAccessory.accessory);
          this.cb.onToast?.(`🎁 Mốc ${applied.newlyUnlockedAccessory.at} nhiệm vụ! Mở khóa & đeo ${applied.newlyUnlockedAccessory.name}! (+💵 ${applied.finalReward})`);
        } else {
          this.cb.onToast?.(`🎉 Hoàn thành ${curTask.title}! +💵 ${applied.finalReward} (Chuỗi ${this.taskState.streak}🔥)!`);
        }
        this.startRandomTask(null, { silent: true });
      } else if (stepRes.event === 'failed') {
        this._clearTaskVipFromCars();
        const applied = applyTaskResult(this.taskState, 'failed', 0);
        this.taskState = applied.state;
        this._saveTaskState();
        audio.play('bonk');
        this.cb.onToast?.('⌛ Hết giờ nhiệm vụ rồi! Mở 📱 Nhiệm vụ để nhận kèo mới nhé!');
      }

      this._syncTaskVisuals(false);
    }

    for (const anim of this._taskAnimators) {
      anim.update?.(this.elapsed);
    }
    if (this._taxiVipNpc) {
      this._taxiVipNpc.armR.rotation.x = -2.4 + Math.sin(this.elapsed * 6) * 0.4;
      this._taxiVipNpc.armL.rotation.x = -2.4 - Math.sin(this.elapsed * 6) * 0.4;
    }

    // 7. Confetti Burst Particle Updates
    for (let i = this.confettiBursts.length - 1; i >= 0; i--) {
      const item = this.confettiBursts[i];
      item.burst.update(dt);
      item.life -= dt;
      if (item.life <= 0) {
        this.scene.remove(item.burst);
        this.confettiBursts.splice(i, 1);
      }
    }

    // 8. Ambient World Animations (Roller Coaster, Observatory, Ferris Wheel, Shore Foam, Cruise Ship, Seagulls, Clouds)
    this.wanted = stepWanted(this.wanted, dt);
    if (this.sirenCooldown > 0) this.sirenCooldown -= dt;
    if (this.ferris) this.ferris.wheel.rotation.z = this.elapsed * 0.22;
    if (this.rollerCoaster) this.rollerCoaster.update(this.elapsed);
    if (this.observatory) this.observatory.update(this.elapsed);
    if (this.sunGroup) this.sunGroup.rotation.z = this.elapsed * 0.25;
    if (this.ocean) this.ocean.position.y = -0.05 + Math.sin(this.elapsed * 2) * 0.08;
    if (this.shoreFoam) this.shoreFoam.position.x = 205 + Math.sin(this.elapsed * 2.3) * 0.85;
    if (this.cruiseShip) this.cruiseShip.position.y = 0.1 + Math.sin(this.elapsed * 1.4) * 0.18;

    const tlPhase = Math.floor(this.elapsed / 4) % 3;
    for (const tl of this.trafficLights) {
      tl.red.material.color.setHex(tlPhase === 0 ? 0xff2244 : 0x3b1118);
      tl.yellow.material.color.setHex(tlPhase === 1 ? 0xffe14d : 0x3b3511);
      tl.green.material.color.setHex(tlPhase === 2 ? 0x44ff66 : 0x113b1a);
    }

    for (const c of this.clouds) {
      c.position.x += dt * 1.2;
      if (c.position.x > 400) c.position.x = -360;
    }
    for (const g of this.seagulls) {
      g.angle += dt * 0.42;
      g.group.position.set(g.cx + Math.cos(g.angle) * g.radius, g.height + Math.sin(this.elapsed * 2 + g.angle) * 1.2, g.cz + Math.sin(g.angle) * g.radius);
      g.group.rotation.y = -g.angle;
      const flap = Math.sin(this.elapsed * 9 + g.angle) * 0.45;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }

    // 9. Co-Op Network Tick (multi-seat, interiors, accessories, driven vehicle state)
    const activeVeh = this.inCar || this.ridingCar;
    const mySeatIndex = this.inCar ? 0 : (this.ridingCar ? this.ridingSeatIndex : null);
    this.mp.tick(dt, {
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yaw: this.player.yaw,
      moving: this.player.moving,
      skin: this.skin?.id || 'bale',
      accessory: this.accessory,
      inCarId: activeVeh?.id || null,
      seatIndex: mySeatIndex,
      interiorId: this.activeDoorBuilding?.id || null,
      carX: this.inCar ? this.inCar.x : null,
      carY: this.inCar ? (this.inCar.y || 0) : null,
      carZ: this.inCar ? this.inCar.z : null,
      carYaw: this.inCar ? this.inCar.yaw : null,
      carSpeed: this.inCar ? this.inCar.speed : 0,
      carColor: this.inCar?.customColor || null,
    }, { timePhase: this.timePhase });

    // 10. Third-Person Mèowami Camera Follow + Shadow Tracking
    const indoors = !!this.activeDoorBuilding || (!this.inCar && !this.ridingCar && !!findInteriorBuilding(this.player.x, this.player.z, this.player.y));
    const camVeh = this.inCar || this.ridingCar;
    const camDist = indoors ? 5.4 : camVeh ? (camVeh.kind === 'heli' || camVeh.kind === 'plane' ? 18 : 13.5) : 9.0;
    const camTargetY = (indoors ? 1.9 : camVeh ? 2.2 : 2.3) + (this.player.y || 0);
    const pitch = indoors ? Math.min(this.cameraPitch, 0.32) : this.cameraPitch;
    let desiredX = this.player.x + Math.sin(this.cameraYaw) * Math.cos(pitch) * camDist;
    let desiredY = camTargetY + Math.sin(pitch) * camDist;
    let desiredZ = this.player.z + Math.cos(this.cameraYaw) * Math.cos(pitch) * camDist;
    if (this.activeDoorBuilding) {
      desiredX = Math.max(-7.0, Math.min(7.0, desiredX));
      desiredY = Math.max(1.4, Math.min(5.0, desiredY));
      desiredZ = Math.max(-6.0, Math.min(6.1, desiredZ));
    }
    this.camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, dt * 8));
    this.camera.lookAt(this.player.x, camTargetY, this.player.z);

    // Keep shadow frustum snapped cleanly around the player across the 705m city
    const sx = Math.round(this.player.x / 8) * 8;
    const sz = Math.round(this.player.z / 8) * 8;
    this.sunLight.position.set(sx + 90, 140, sz + 70);
    this.sunLight.target.position.set(sx, 0, sz);
    this.sunLight.target.updateMatrixWorld();

    // 11. HUD & Minimap Refresh
    this.hudTick += dt;
    if (this.hudTick >= 0.12) {
      this.hudTick = 0;
      this._emitHud();
    }
    this._drawMap(this.minimap);
    if (this.fullMapCanvas) this._drawMap(this.fullMapCanvas);
  }

  _triggerWanted() {
    this.wanted = addWantedStar(this.wanted, 3);
    if (this.sirenCooldown <= 0) {
      audio.play('siren');
      this.sirenCooldown = 3.5;
    }
    this._emitHud();
  }

  _emitHud() {
    const onFoot = !this.inCar && !this.ridingCar && !this.ridingPeerId;
    const nearCar = (onFoot && !this.activeDoorBuilding)
      ? findNearestCar(this.player.x, this.player.z, this.cars)
      : null;

    let nearPeerCar = null;
    if (onFoot && !this.activeDoorBuilding) {
      const peer = this._findNearestDrivingPeer();
      if (peer) {
        nearPeerCar = peer.name;
      } else {
        const boardable = findNearestBoardableCar(this.player.x, this.player.z, this.cars);
        if (boardable && boardable.seatsState?.[0] != null) {
          nearPeerCar = boardable.name;
        }
      }
    }

    let nearShop = null;
    if (onFoot) {
      if (this.activeDoorBuilding && this.interiorState) {
        const npcPos = this.interiorState.npcPos || { x: 0, z: -2.0 };
        if (Math.hypot(this.player.x - npcPos.x, this.player.z - npcPos.z) <= 3.8) {
          nearShop = getBuildingInteraction(this.activeDoorBuilding.id);
        }
      } else {
        const s = findNearestShop(this.player.x, this.player.z, this.player.y);
        if (s) nearShop = getBuildingInteraction(s.id) || s;
      }
    }

    const nearDoor = (onFoot && !this.activeDoorBuilding)
      ? findNearestDoorBuilding(this.player.x, this.player.z, this.player.y)
      : null;

    const nearInteriorExit = Boolean(
      this.activeDoorBuilding && this.interiorState && this.player.z >= (this.interiorState.exitPos?.z ?? 5.4) - 1.5,
    );

    const activeVeh = this.inCar || this.ridingCar;
    const hasOpenPassSeat = Boolean(this.inCar && this.inCar.seatsState?.some((occ, idx) => idx >= 1 && occ == null));
    const nearNpcObj = hasOpenPassSeat ? this._findNearestNpcForRide() : null;
    const nearNpcForRide = nearNpcObj ? { name: nearNpcObj.name, line: nearNpcObj.line } : null;

    const passengerCount = activeVeh
      ? activeVeh.seatsState.filter((occ, idx) => idx >= 1 && occ != null).length
      : 0;
    const seatCount = activeVeh ? (activeVeh.seatCount || activeVeh.seatsState?.length || 2) : 0;

    const refPos = this.activeDoorBuilding && this.exteriorReturnPos ? this.exteriorReturnPos : this.player;
    const district = this.activeDoorBuilding
      ? getDistrictAt(this.activeDoorBuilding.x, this.activeDoorBuilding.z)
      : getDistrictAt(this.player.x, this.player.z);

    this.cb.onHud?.({
      collected: this.prizes.filter((p) => p.collected).length,
      total: this.prizes.length,
      cash: this.cash,
      wanted: this.wanted.stars,
      inCar: this.inCar ? this.inCar.name : null,
      vehicleKind: activeVeh ? activeVeh.kind : null,
      ridingPeer: this.ridingPeerId ? (this.remotePlayers.get(this.ridingPeerId)?.name || 'Bạn chơi') : null,
      ridingCar: this.ridingCar ? this.ridingCar.name : null,
      nearCar: nearCar ? nearCar.name : null,
      nearPeerCar,
      nearShop,
      nearDoor,
      activeInterior: this.activeDoorBuilding
        ? { id: this.activeDoorBuilding.id, label: this.activeDoorBuilding.label, theme: this.activeDoorBuilding.roomTheme }
        : null,
      nearInteriorExit,
      nearNpcForRide,
      passengerCount,
      seatCount,
      speedKmh: activeVeh ? Math.round(Math.abs(activeVeh.speed) * 3.6) : 0,
      timeLabel: getTimeOfDayPalette(this.timePhase).label,
      district,
      peersCount: this.remotePlayers.size,
      hints: getPrizeHints(refPos.x, refPos.z, this.prizes),
      tasks: this.getTaskSnapshot(),
    });
  }

  _drawMap(targetCanvas) {
    if (!targetCanvas) return;
    const g = targetCanvas.getContext('2d');
    if (!g) return;
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    const scale = W / 720; // fits -320..385 X and -310..310 Z
    const mx = (wx) => (wx + 325) * scale;
    const mz = (wz) => (wz + 315) * scale;

    g.clearRect(0, 0, W, H);

    // Ocean base
    g.fillStyle = '#56ccf2';
    g.fillRect(0, 0, W, H);

    // Mainland Grass
    g.fillStyle = '#9be077';
    g.fillRect(mx(WORLD.minX), mz(WORLD.minZ), (WORLD.beachStartX - WORLD.minX) * scale, (WORLD.maxZ - WORLD.minZ) * scale);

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

    // Sân Vận Động Mèowami
    g.fillStyle = '#59c959';
    g.fillRect(mx(39), mz(169), 34 * scale, 22 * scale);

    // Roads
    g.fillStyle = '#6b6770';
    for (const rx of WORLD.roadsX) {
      const zMin = rx === 168 ? -276 : -232;
      const zMax = rx === -224 ? 120 : rx === 168 ? 232 : 296;
      g.fillRect(mx(rx - 8), mz(zMin), 16 * scale, (zMax - zMin) * scale);
    }
    for (const rz of WORLD.roadsZ) {
      const xMin = rz === 224 ? -120 : -300;
      g.fillRect(mx(xMin), mz(rz - 8), (176 - xMin) * scale, 16 * scale);
    }

    // All 58 Buildings (walk-in enterable highlighted in gold!)
    for (const b of BUILDINGS) {
      g.fillStyle = b.color;
      g.strokeStyle = b.enterable ? '#ffe14d' : '#26221f';
      g.lineWidth = b.enterable ? 1.8 : 0.85;
      const x = mx(b.x - b.w / 2);
      const z = mz(b.z - b.d / 2);
      g.fillRect(x, z, b.w * scale, b.d * scale);
      g.strokeRect(x, z, b.w * scale, b.d * scale);
    }

    // 18 Vehicles
    g.strokeStyle = '#26221f';
    g.lineWidth = 0.8;
    for (const c of this.cars) {
      g.fillStyle = c.kind === 'plane' || c.kind === 'heli' ? '#ffe14d' : c.kind === 'boat' ? '#ff5d73' : c.police ? '#2288ff' : '#ffffff';
      g.beginPath();
      g.arc(mx(c.x), mz(c.z), 2.1, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Remote Co-Op Friends
    for (const rp of this.remotePlayers.values()) {
      g.fillStyle = '#4df5ff';
      g.beginPath();
      g.arc(mx(rp.x), mz(rp.z), 3.6, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Uncollected Prizes
    const pulse = 4.2 + Math.sin(this.elapsed * 6) * 1.2;
    for (const p of this.prizes) {
      if (p.collected) continue;
      const unlocked = isPrizeUnlocked(p, this.prizes);
      g.fillStyle = unlocked ? p.beaconColor : '#b5b0a8';
      g.beginPath();
      g.arc(mx(p.x), mz(p.z), unlocked ? pulse : 3.2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#26221f';
      g.lineWidth = 1.4;
      g.stroke();
    }

    // Active Task Target (Pulsing Cyan Marker!)
    const activeTarget = this.taskState.activeTask?.target;
    if (activeTarget) {
      const tPulse = 4.6 + Math.sin(this.elapsed * 8) * 1.6;
      g.strokeStyle = '#00f5ff';
      g.lineWidth = 2.0;
      g.beginPath();
      g.arc(mx(activeTarget.x), mz(activeTarget.z), tPulse, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#00f5ff';
      g.beginPath();
      g.arc(mx(activeTarget.x), mz(activeTarget.z), 2.3, 0, Math.PI * 2);
      g.fill();
    }

    // Local Player Arrow
    const pos = this.activeDoorBuilding && this.exteriorReturnPos ? this.exteriorReturnPos : this.player;
    g.save();
    g.translate(mx(pos.x), mz(pos.z));
    g.rotate(-pos.yaw);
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

  _render() {
    this.renderer.render(this.scene, this.camera);
  }
}
