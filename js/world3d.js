// 3D Kid/Crayon GTA 6 Leonida Open World ("Thành Phố Văn Ngu — Leonida 3D").
// Features: 5 Leonida biomes, Day/Sunset/Night cycle, 10 multi-modal vehicles (cars, bike, boats, helicopter),
// living NPCs, P2P co-op multiplayer (shared 3-prize hunt, passenger seats, emotes), and mobile auto-quality.

import * as THREE from '../vendor/three.module.min.js';
import { SKINS } from './bodies.js';
import {
  WORLD, BUILDINGS, HOTEL_PLATFORMS, VEHICLE_SPECS, PLAYER_RULES,
  stepPlayer, stepVehicle, findNearestCar, createWorldPrizes,
  isPrizeUnlocked, checkPrizePickup, getPrizeHints, stepWanted, addWantedStar,
  lerpAngle, getTimeOfDayPalette,
} from './world3d-logic.js?v=11';
import {
  crayonTexture, crayonMat, addInkOutline, badgeSprite,
  buildPlayer3D, buildVehicle3D, buildNpc3D, buildPalmTree,
  buildUmbrella, buildPrize3D, buildBuilding3D, buildHotelClimb3D,
  buildFountain3D, buildFerrisWheel3D, buildLifeguardTower3D,
  buildStreetLamp3D, buildAlligator3D, buildFlamingo3D, buildSeagull3D,
  buildHelipad3D, buildSkyDome3D,
} from './world3d-art.js?v=11';
import { WorldMultiplayer } from './world3d-mp.js?v=11';
import * as audio from './audio.js';

const TRAFFIC_LOOPS = {
  outerCW: [[52.5, -52.5], [52.5, 52.5], [-52.5, 52.5], [-52.5, -52.5]],
  outerCCW: [[59.5, 59.5], [59.5, -59.5], [-59.5, -59.5], [-59.5, 59.5]],
  innerCW: [[-3.5, -52.5], [52.5, -52.5], [52.5, 3.5], [-3.5, 3.5]],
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
  'Văn ngu kìa!!',
  'Lái ghê quá!',
  'Ra cầu biển đi!',
  'Công viên có quà!',
  'Khách sạn Meo!',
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

    this.player = { x: 0, y: 0, z: 14, vy: 0, yaw: 0.2, moving: false, speed: 0 };
    this.inCar = null;
    this.ridingPeerId = null; // Passenger seat in a friend's car!
    this.localBubble = null;
    this.localBubbleTimer = 0;

    this.wanted = { stars: 0, timer: 0 };
    this.prizes = [];
    this.prizeMeshes = [];
    this.cars = [];
    this.npcs = [];
    this.clouds = [];
    this.seagulls = [];
    this.nightGlowList = [];
    this.remotePlayers = new Map();

    // Time of Day: 'auto' cycles Day -> Sunset -> Neon Night every 2.5 minutes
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
    this.scene.fog = new THREE.Fog('#c8e8ff', 105, 255);

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 420);

    this.hemiLight = new THREE.HemisphereLight('#fffdf5', '#7cc96b', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6d6', 1.3);
    this.sunLight.position.set(60, 95, 45);
    this.sunLight.castShadow = true;
    const sm = isMobile ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(sm, sm);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    const d = 135;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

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
    this.scene.add(this.skyDome.dome, this.skyDome.stars);

    // Spinning crayon sun
    const sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(9, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffd84a', fog: false }));
    sunGroup.add(sunCore);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(1.8, 5, 5), new THREE.MeshBasicMaterial({ color: '#f0a000', fog: false }));
      ray.position.set(Math.cos(a) * 12, Math.sin(a) * 12, 0);
      ray.rotation.z = a - Math.PI / 2;
      sunGroup.add(ray);
    }
    sunGroup.position.set(110, 88, -95);
    this.sunGroup = sunGroup;
    this.scene.add(sunGroup);

    // Fluffy drifting crayon clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
    for (let i = 0; i < 12; i++) {
      const cg = new THREE.Group();
      for (const [cx, cy, cz, r] of [[0, 0, 0, 4.8], [4.0, -0.5, 0.5, 3.6], [-4.0, -0.4, -0.4, 3.8], [1.4, 1.6, 0, 3.4]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 7), cloudMat);
        puff.position.set(cx, cy, cz);
        cg.add(puff);
      }
      cg.position.set(-125 + i * 26, 48 + (i % 3) * 9, -90 + ((i * 41) % 180));
      this.scene.add(cg);
      this.clouds.push(cg);
    }

    // Circling Ocean Beach Seagulls!
    for (let i = 0; i < 6; i++) {
      const gull = buildSeagull3D();
      this.scene.add(gull.group);
      this.seagulls.push({ ...gull, angle: i * 1.05, radius: 18 + (i % 3) * 8, height: 18 + (i % 3) * 4, cx: 92, cz: -8 + i * 6 });
    }
  }

  _buildCity() {
    // Base lush crayon grass island
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(250, 250),
      new THREE.MeshToonMaterial({ map: crayonTexture('#8fd16a', 1, { border: false, repeat: 20 }) }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Grassrivers Everglades Swamp (SW: x = -116..-64, z = 62..116)
    const swampWater = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 56),
      new THREE.MeshToonMaterial({ map: crayonTexture('#3b8f6e', 18, { border: false, repeat: 6 }) }),
    );
    swampWater.rotation.x = -Math.PI / 2;
    swampWater.position.set(-90, 0.04, 89);
    this.scene.add(swampWater);

    // Swamp wooden dock + mangroves + cute alligators!
    const swampDock = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 6), crayonMat('#b57b45', 71));
    swampDock.position.set(-66, 0.22, 74);
    addInkOutline(swampDock);
    this.scene.add(swampDock);

    for (const [gx, gz, yaw] of [[-86, 80, 0.8], [-98, 96, -1.2], [-78, 102, 2.3]]) {
      const gator = buildAlligator3D(Math.abs(gx));
      gator.position.set(gx, 0.05, gz);
      gator.rotation.y = yaw;
      this.scene.add(gator);
    }

    // Golden crayon Ocean Beach sand (East: X = 66..95)
    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 250),
      new THREE.MeshToonMaterial({ map: crayonTexture('#ffe28a', 2, { border: false, repeat: 9 }) }),
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(81, 0.03, 0);
    beach.receiveShadow = true;
    this.scene.add(beach);

    // Animated turquoise crayon ocean (East of X = 93)
    this.ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 340),
      new THREE.MeshToonMaterial({ map: crayonTexture('#4cc9f0', 3, { border: false, repeat: 18 }) }),
    );
    this.ocean.rotation.x = -Math.PI / 2;
    this.ocean.position.set(182, -0.05, 0);
    this.scene.add(this.ocean);

    // Leonida Keys Tropical Island across the wooden pier! (X = 116..148, Z = -24..24)
    const keysSand = new THREE.Mesh(
      new THREE.BoxGeometry(34, 0.5, 48),
      crayonMat('#ffe599', 82),
    );
    keysSand.position.set(132, 0.02, 0);
    keysSand.receiveShadow = true;
    addInkOutline(keysSand);
    this.scene.add(keysSand);

    const keysGrass = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.12, 36),
      crayonMat('#8fd16a', 83),
    );
    keysGrass.position.set(133, 0.28, 0);
    this.scene.add(keysGrass);

    // Wooden crayon pier connecting Ocean Beach to Leonida Keys (Prize 1 spot!)
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(28, 0.45, 9), crayonMat('#d49a6a', 55));
    pierDeck.position.set(104, 0.25, 0);
    pierDeck.receiveShadow = true;
    addInkOutline(pierDeck);
    this.scene.add(pierDeck);

    for (let px = 91; px <= 116; px += 4) {
      for (const pz of [-4.2, 4.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 0.45), crayonMat('#8f5d38', px));
        post.position.set(px, 0.7, pz);
        addInkOutline(post);
        this.scene.add(post);
      }
    }

    // Road network + dashed centerlines + sidewalks
    const roadMat = new THREE.MeshToonMaterial({ map: crayonTexture('#58555c', 4, { border: false, repeat: 14 }) });
    const dashMat = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
    const sidewalkMat = new THREE.MeshToonMaterial({ map: crayonTexture('#ece6d8', 5, { border: false, repeat: 10 }) });

    for (const bx of [-28, 28]) {
      for (const bz of [-28, 28]) {
        if (bx === 28 && bz === 28) continue;
        const sw = new THREE.Mesh(new THREE.BoxGeometry(40, 0.14, 40), sidewalkMat);
        sw.position.set(bx, 0.07, bz);
        sw.receiveShadow = true;
        this.scene.add(sw);
      }
    }

    for (const rx of WORLD.roadsX) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.roadWidth, 210), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.04, 0);
      road.receiveShadow = true;
      this.scene.add(road);
      for (let z = -96; z <= 96; z += 7) {
        if (WORLD.roadsZ.some((rz) => Math.abs(z - rz) < 9)) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 3.2), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(rx, 0.06, z);
        this.scene.add(dash);
      }
    }
    for (const rz of WORLD.roadsZ) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(196, WORLD.roadWidth), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(-14, 0.05, rz);
      road.receiveShadow = true;
      this.scene.add(road);
      for (let x = -102; x <= 62; x += 7) {
        if (WORLD.roadsX.some((rx) => Math.abs(x - rx) < 9)) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.45), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.07, rz);
        this.scene.add(dash);
      }
    }

    // VIP Pink Carpet Courtyard at Khách Sạn Meo
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), crayonMat('#ff8fc8', 77));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(28, 0.16, -26);
    this.scene.add(carpet);

    // Central Park Fountain (Prize 2 spot!)
    this.scene.add(buildFountain3D());

    // All Leonida Buildings + Khách Sạn Meo zigzag rooftop climb
    BUILDINGS.forEach((b, i) => {
      this.scene.add(buildBuilding3D(b, i, this.nightGlowList));
    });
    this.scene.add(buildHotelClimb3D(HOTEL_PLATFORMS));

    // Giant Vice City Ferris Wheel overlooking Ocean Beach!
    this.ferris = buildFerrisWheel3D(this.nightGlowList);
    this.ferris.group.position.set(78, 0, -56);
    this.ferris.group.rotation.y = Math.PI / 2;
    this.scene.add(this.ferris.group);

    // Ocean Beach Lifeguard Tower + Helipad
    const lg = buildLifeguardTower3D();
    lg.position.set(82, 0, 24);
    this.scene.add(lg);

    const hpad = buildHelipad3D();
    hpad.position.set(76, 0, 52);
    this.scene.add(hpad);

    // Crayon Street Lamps along Ocean Drive & Central Avenues (glow at night!)
    const lampSpots = [
      [8, -28], [8, 28], [-8, -28], [-8, 28],
      [48, -28], [48, 28], [64, -30], [64, 30],
    ];
    for (const [lx, lz] of lampSpots) {
      const lamp = buildStreetLamp3D(this.nightGlowList);
      lamp.position.set(lx, 0, lz);
      if (lx > 0) lamp.rotation.y = Math.PI;
      this.scene.add(lamp);
    }

    // Vice City Palm Trees (Ocean Drive, Beach, Leonida Keys, Park, Grassrivers)
    const palmCoords = [
      [64.5, -42], [64.5, -24], [64.5, -10], [64.5, 10], [64.5, 24], [64.5, 42],
      [75, -36], [76, -16], [75, 18], [77, 38],
      [122, -16], [125, 16], [142, 12], [140, -18], // Leonida Keys island!
      [-70, 68], [-94, 70], [-104, 90], [-74, 108], // Grassrivers swamp!
      [14, 14], [42, 14], [14, 42], [42, 42],
      [11, -40], [45, -40], [-10, 10], [-45, -10],
    ];
    palmCoords.forEach(([px, pz], i) => {
      const palm = buildPalmTree(i * 7 + 3, 6.8 + (i % 3) * 1.1);
      palm.position.set(px, 0, pz);
      palm.rotation.y = i * 1.3;
      this.scene.add(palm);
    });

    // Pink Vice City Flamingos by the beach & Keys!
    for (const [fx, fz, rot] of [[86, -18, 0.5], [88, -15, -0.4], [124, 9, 1.1], [126, 12, -0.9]]) {
      const fl = buildFlamingo3D(Math.abs(fx));
      fl.position.set(fx, 0, fz);
      fl.rotation.y = rot;
      this.scene.add(fl);
    }

    // Beach Umbrellas
    const umbrellaColors = ['#ff7eb6', '#ffe14d', '#7ce8c8', '#ff6b6b', '#b892ff'];
    [[-30, 82], [-12, 85], [14, 83], [32, 86], [122, 128]].forEach(([uz, ux], i) => {
      const umb = buildUmbrella(umbrellaColors[i % umbrellaColors.length], i * 11 + 2);
      umb.position.set(ux > 100 ? 128 : ux, 0, uz > 100 ? 10 : uz);
      this.scene.add(umb);
    });
  }

  _buildTraffic() {
    this.cars = VEHICLE_SPECS.map((spec) => {
      const mesh = buildVehicle3D(spec);
      mesh.root.position.set(spec.x, spec.y || 0, spec.z);
      mesh.root.rotation.y = spec.yaw;
      this.scene.add(mesh.root);
      return {
        ...spec,
        y: spec.y || 0,
        speed: 0,
        mesh,
        waypointIdx: 0,
        ai: !spec.parked,
      };
    });
  }

  _buildNpcs() {
    const spots = [
      [10, 12], [10, 28], [10, 42], [46, 18], [46, 36],
      [66, -20], [66, 20], [78, -10], [80, 14], [76, 30],
      [22, -16], [34, -18], [-10, -20], [-10, 25], [-46, 12], [28, 38],
      [126, 4], [132, -4], // Leonida Keys tourists!
    ];
    this.npcs = spots.map(([x, z], i) => {
      const [shirt, pants, hat] = NPC_PALETTE[i % NPC_PALETTE.length];
      const mesh = buildNpc3D(shirt, pants, hat, i * 17 + 5);
      mesh.root.position.set(x, 0, z);
      this.scene.add(mesh.root);
      return {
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
      };
    });
  }

  setup({ face, tone, skin, rewards }) {
    this.face = face;
    this.tone = tone || '#f2c29b';
    this.skin = skin;
    this._rebuildPlayerMesh();

    for (const pm of this.prizeMeshes) this.scene.remove(pm.group);
    this.prizes = createWorldPrizes(rewards);
    this.prizeMeshes = this.prizes.map((p) => {
      const pm = buildPrize3D(p);
      this.scene.add(pm.group);
      return pm;
    });

    this.resize();
    this._snapCamera();
    this._emitHud();
  }

  _snapCamera() {
    const camDist = this.inCar ? (this.inCar.kind === 'heli' ? 18 : 13.5) : 9.0;
    const camTargetY = (this.inCar ? 2.2 : 2.3) + this.player.y;
    const desiredX = this.player.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;
    const desiredY = camTargetY + Math.sin(this.cameraPitch) * camDist;
    const desiredZ = this.player.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;
    this.camera.position.set(desiredX, desiredY, desiredZ);
    this.camera.lookAt(this.player.x, camTargetY, this.player.z);
  }

  setSkin(skin) {
    this.skin = skin;
    this._rebuildPlayerMesh();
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
    this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
    this.playerMesh.root.rotation.y = this.player.yaw;
    this.scene.add(this.playerMesh.root);
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (!this.running) return;
      if (e.target.closest('input, textarea, dialog')) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'f' || k === 'e') {
        e.preventDefault();
        this.toggleVehicle();
      } else if (k === 'g') {
        e.preventDefault();
        this.togglePassenger();
      } else if (k === 'h') {
        e.preventDefault();
        this.honk();
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    // Drag anywhere on the 3D canvas to orbit camera (multi-touch safe!)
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

  /** Enter or exit nearest vehicle (car, bike, boat, airboat, or helicopter). */
  toggleVehicle() {
    if (this.ridingPeerId) {
      this.ridingPeerId = null;
      audio.play('door');
      this._emitHud();
      return;
    }

    if (this.inCar) {
      const car = this.inCar;
      car.speed = 0;
      this.player.x = car.x - Math.cos(car.yaw) * 2.5;
      this.player.z = car.z + Math.sin(car.yaw) * 2.5;
      this.player.y = Math.max(0, car.y || 0);
      this.player.vy = 0;
      this.inCar = null;
      if (this.playerMesh) {
        this.playerMesh.root.scale.set(1, 1, 1);
        this.playerMesh.root.visible = true;
      }
      audio.play('door');
      this._emitHud();
      return;
    }

    const near = findNearestCar(this.player.x, this.player.z, this.cars);
    if (!near) return;
    this.inCar = near;
    near.ai = false;
    audio.play('door');
    const icon = near.kind === 'heli' ? '🚁' : near.kind === 'boat' ? '🚤' : near.kind === 'bike' ? '🏍️' : '🚗';
    this.cb.onToast?.(`${icon} Đang lái ${near.name}!`);
    this._emitHud();
  }

  /** Hop into/out of a nearby friend's car as a passenger (Co-Op)! */
  togglePassenger() {
    if (this.ridingPeerId) {
      this.ridingPeerId = null;
      audio.play('door');
      this._emitHud();
      return;
    }
    if (this.inCar) return;
    const friend = this._findNearestDrivingPeer();
    if (!friend) return;
    this.ridingPeerId = friend.id;
    audio.play('door');
    this.cb.onToast?.(`🪑 Đang ngồi nhờ xe của ${friend.name}!`);
    this._emitHud();
  }

  _findNearestDrivingPeer() {
    let best = null;
    let bestD = 6.0;
    for (const rp of this.remotePlayers.values()) {
      if (!rp.inCarId) continue;
      const d = Math.hypot(rp.x - this.player.x, rp.z - this.player.z);
      if (d < bestD) { bestD = d; best = rp; }
    }
    return best;
  }

  /** Show a playful Vietnamese emote bubble above Văn ngu and broadcast to co-op friends! */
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
    const px = this.inCar ? this.inCar.x : this.player.x;
    const pz = this.inCar ? this.inCar.z : this.player.z;
    for (const npc of this.npcs) {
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

  /** Co-Op shared prize unlock received from a friend! */
  unlockPrizeFromRemote(index, byName, silent = false) {
    const p = this.prizes[index];
    if (!p || p.collected) return;
    p.collected = true;
    const count = this.prizes.filter((x) => x.collected).length;
    if (!silent) {
      audio.play('pickup');
      this.cb.onToast?.(`🎉 ${byName} vừa tìm thấy Quà ${index + 1} cho cả nhóm!`);
      this.cb.onPrize?.({
        reward: p.reward,
        at: p.reward.score || (count * 300),
        label: `🏆 Co-Op (${count}/${this.prizes.length}) • ${byName}`,
      });
    }
    this._emitHud();
  }

  _upsertRemotePlayer(id, st) {
    let rp = this.remotePlayers.get(id);
    if (!rp) {
      const skinObj = SKINS[st.skin] || this.skin;
      const mesh = buildPlayer3D(skinObj, this.face, this.tone);
      const tag = badgeSprite(st.name || 'Bạn chơi', { bg: '#7ce8c8', size: 1.35, fontSize: 30 });
      tag.position.set(0, 3.25, 0);
      mesh.root.add(tag);
      this.scene.add(mesh.root);
      rp = {
        id,
        name: st.name || 'Bạn chơi',
        skin: st.skin,
        x: st.x || 0, y: st.y || 0, z: st.z || 14, yaw: st.yaw || 0,
        tx: st.x || 0, ty: st.y || 0, tz: st.z || 14, tyaw: st.yaw || 0,
        moving: false, inCarId: null,
        mesh, tag, bubble: null, bubbleTimer: 0,
      };
      this.remotePlayers.set(id, rp);
    }
    rp.tx = st.x ?? rp.tx;
    rp.ty = st.y ?? rp.ty;
    rp.tz = st.z ?? rp.tz;
    rp.tyaw = st.yaw ?? rp.tyaw;
    rp.moving = !!st.moving;
    rp.inCarId = st.inCarId || null;
    if (st.name && st.name !== rp.name) {
      rp.name = st.name;
      rp.mesh.root.remove(rp.tag);
      rp.tag = badgeSprite(rp.name, { bg: '#7ce8c8', size: 1.35, fontSize: 30 });
      rp.tag.position.set(0, 3.25, 0);
      rp.mesh.root.add(rp.tag);
    }
  }

  _removeRemotePlayer(id) {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    this.scene.remove(rp.mesh.root);
    this.remotePlayers.delete(id);
    if (this.ridingPeerId === id) this.ridingPeerId = null;
  }

  _showRemoteEmote(id, text) {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    if (rp.bubble) rp.mesh.root.remove(rp.bubble);
    rp.bubble = badgeSprite(text, { bg: '#ffe14d', size: 1.6, fontSize: 32 });
    rp.bubble.position.set(0, 4.1, 0);
    rp.mesh.root.add(rp.bubble);
    rp.bubbleTimer = 3.0;
  }

  teleportToPrize(index) {
    const p = this.prizes[index];
    if (!p) return;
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
  }

  _step(dt) {
    this.elapsed += dt;
    const inp = this._readInput();

    // Dynamic Day -> Golden Sunset -> Neon Night cycle (150s full loop in 'auto')
    if (this.timeMode === 'auto') {
      this.timePhase = (this.timePhase + dt / 150) % 1;
      this._applyTimeOfDay(false);
    }

    // 1. Player, Passenger, or Driven Vehicle
    if (this.ridingPeerId) {
      const rp = this.remotePlayers.get(this.ridingPeerId);
      if (rp && rp.inCarId) {
        this.player.x = rp.x + Math.cos(rp.yaw) * 0.8;
        this.player.y = rp.y + 0.45;
        this.player.z = rp.z - Math.sin(rp.yaw) * 0.8;
        this.player.yaw = rp.yaw;
        if (this.playerMesh) {
          this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
          this.playerMesh.root.rotation.y = this.player.yaw;
          this.playerMesh.root.scale.set(0.85, 0.85, 0.85);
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

      this.player.x = car.x;
      this.player.z = car.z;
      this.player.y = car.y || 0;
      this.player.yaw = car.yaw;

      if (!this.dragging && (Math.abs(car.speed) > 1.5 || car.kind === 'heli')) {
        const behindYaw = car.yaw + Math.PI;
        this.cameraYaw = lerpAngle(this.cameraYaw, behindYaw, Math.min(1, dt * 3.2));
      }

      if (this.playerMesh) {
        const seatY = car.kind === 'heli' ? 0.85 : car.kind === 'bike' ? 0.65 : car.convertible ? 0.5 : 0.35;
        this.playerMesh.root.position.set(car.x, (car.y || 0) + seatY, car.z);
        this.playerMesh.root.rotation.y = car.yaw;
        this.playerMesh.root.scale.set(0.85, 0.85, 0.85);
        this.playerMesh.armL.rotation.x = -0.9;
        this.playerMesh.armR.rotation.x = -0.9;
      }
      // Lean motorcycle into turns!
      if (car.kind === 'bike') {
        car.mesh.chassis.rotation.z = inp.right * 0.28 * Math.min(1, Math.abs(car.speed) / 10);
      }
    } else {
      const next = stepPlayer(this.player, {
        forward: inp.forward,
        right: inp.right,
        sprint: inp.sprint,
        jump: inp.jump,
        cameraYaw: this.cameraYaw,
      }, dt);
      if (next.jumped) audio.play('jump');
      this.player = next;

      if (this.playerMesh) {
        this.playerMesh.root.position.set(this.player.x, this.player.y, this.player.z);
        this.playerMesh.root.rotation.y = this.player.yaw;
        const swing = this.player.moving ? Math.sin(this.elapsed * (inp.sprint ? 15 : 10)) * 0.7 : 0;
        this.playerMesh.legL.rotation.x = swing;
        this.playerMesh.legR.rotation.x = -swing;
        this.playerMesh.armL.rotation.x = -swing * 0.8;
        this.playerMesh.armR.rotation.x = swing * 0.8;
        this.playerMesh.body.position.y = this.player.moving ? Math.abs(Math.sin(this.elapsed * 10)) * 0.08 : 0;
      }
    }

    // Local emote bubble lifetime
    if (this.localBubble) {
      this.localBubbleTimer -= dt;
      if (this.localBubbleTimer <= 0) {
        this.playerMesh?.root.remove(this.localBubble);
        this.localBubble = null;
      }
    }

    // 2. AI Traffic & All Vehicle Visuals (wheels, boat bobbing, heli/airboat rotors, sirens)
    for (const car of this.cars) {
      if (car.ai && car.loop && TRAFFIC_LOOPS[car.loop]) {
        const pts = TRAFFIC_LOOPS[car.loop];
        let [tx, tz] = pts[car.waypointIdx];
        const chasing = car.police && this.wanted.stars > 0;
        if (chasing) { tx = this.player.x; tz = this.player.z; }
        const dx = tx - car.x;
        const dz = tz - car.z;
        const dist = Math.hypot(dx, dz);
        if (!chasing && dist < 4.5) car.waypointIdx = (car.waypointIdx + 1) % pts.length;
        const blocked = !chasing && Math.hypot(this.player.x - car.x, this.player.z - car.z) < 7.5;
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
        const spin = car === this.inCar || (car.y || 0) > 0.2 ? 18 : 2.5;
        if (car.kind === 'heli') car.mesh.rotor.rotation.y += dt * spin;
        else car.mesh.rotor.rotation.z += dt * spin;
      }

      if (car.police && car.mesh.sirenL) {
        const flash = Math.floor(this.elapsed * 8) % 2 === 0;
        car.mesh.sirenL.material.color.setHex(flash ? 0xff2244 : 0x551122);
        car.mesh.sirenR.material.color.setHex(flash ? 0x112255 : 0x2288ff);
      }

      if (this.inCar && car !== this.inCar && (car.y || 0) < 2 && (this.inCar.y || 0) < 2) {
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

    // 3. Living NPCs
    for (const npc of this.npcs) {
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

    // 4. Interpolate Remote Co-Op Friends
    for (const rp of this.remotePlayers.values()) {
      rp.x += (rp.tx - rp.x) * Math.min(1, dt * 12);
      rp.y += (rp.ty - rp.y) * Math.min(1, dt * 12);
      rp.z += (rp.tz - rp.z) * Math.min(1, dt * 12);
      rp.yaw = lerpAngle(rp.yaw, rp.tyaw, Math.min(1, dt * 12));
      rp.mesh.root.position.set(rp.x, rp.y, rp.z);
      rp.mesh.root.rotation.y = rp.yaw;
      const sw = rp.moving ? Math.sin(this.elapsed * 11) * 0.65 : 0;
      rp.mesh.legL.rotation.x = sw;
      rp.mesh.legR.rotation.x = -sw;
      if (rp.bubble) {
        rp.bubbleTimer -= dt;
        if (rp.bubbleTimer <= 0) {
          rp.mesh.root.remove(rp.bubble);
          rp.bubble = null;
        }
      }
    }

    // 5. Prizes: animate beacons + lock state + check 3D pickup + Co-Op broadcast!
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

    const collected = checkPrizePickup(this.player.x, this.player.z, this.prizes, PLAYER_RULES.prizePickupRadius, this.player.y);
    if (collected) {
      audio.play('pickup');
      const count = this.prizes.filter((p) => p.collected).length;
      this.mp.broadcastPrize(collected.index);
      this.cb.onPrize?.({
        reward: collected.reward,
        at: collected.reward.score || (count * 300),
        label: `🏆 Kho báu 3D (${count}/${this.prizes.length})`,
      });
      if (count === 2 && this.prizes[2] && !this.prizes[2].collected) {
        this.cb.onToast?.('🔓 Khách Sạn Meo đã mở khóa! Leo cầu thang lên sân thượng lấy Quà 3 nào! 🏨');
      }
      this._emitHud();
    }

    // 6. Ambient World Animations (Ferris Wheel, Seagulls, Sun, Ocean, Clouds, Wanted)
    this.wanted = stepWanted(this.wanted, dt);
    if (this.sirenCooldown > 0) this.sirenCooldown -= dt;
    if (this.ferris) this.ferris.wheel.rotation.z = this.elapsed * 0.22;
    if (this.sunGroup) this.sunGroup.rotation.z = this.elapsed * 0.25;
    if (this.ocean) this.ocean.position.y = -0.05 + Math.sin(this.elapsed * 2) * 0.08;
    for (const c of this.clouds) {
      c.position.x += dt * 1.1;
      if (c.position.x > 165) c.position.x = -145;
    }
    for (const g of this.seagulls) {
      g.angle += dt * 0.42;
      g.group.position.set(g.cx + Math.cos(g.angle) * g.radius, g.height + Math.sin(this.elapsed * 2 + g.angle) * 1.2, g.cz + Math.sin(g.angle) * g.radius);
      g.group.rotation.y = -g.angle;
      const flap = Math.sin(this.elapsed * 9 + g.angle) * 0.45;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }

    // 7. Co-Op Network Tick
    this.mp.tick(dt, {
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yaw: this.player.yaw,
      moving: this.player.moving,
      skin: this.skin?.id || 'bale',
      inCarId: this.inCar?.id || null,
    }, { timePhase: this.timePhase });

    // 8. Third-Person GTA Camera Follow
    const camDist = this.inCar ? (this.inCar.kind === 'heli' ? 18 : 13.5) : 8.5;
    const camTargetY = (this.inCar ? 2.2 : 2.3) + this.player.y;
    const desiredX = this.player.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;
    const desiredY = camTargetY + Math.sin(this.cameraPitch) * camDist;
    const desiredZ = this.player.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;
    this.camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, dt * 8));
    this.camera.lookAt(this.player.x, camTargetY, this.player.z);

    // 9. HUD & Minimap Refresh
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
    const nearCar = (this.inCar || this.ridingPeerId) ? null : findNearestCar(this.player.x, this.player.z, this.cars);
    const nearPeerCar = (this.inCar || this.ridingPeerId) ? null : this._findNearestDrivingPeer();
    this.cb.onHud?.({
      collected: this.prizes.filter((p) => p.collected).length,
      total: this.prizes.length,
      wanted: this.wanted.stars,
      inCar: this.inCar ? this.inCar.name : null,
      vehicleKind: this.inCar ? this.inCar.kind : null,
      ridingPeer: this.ridingPeerId ? (this.remotePlayers.get(this.ridingPeerId)?.name || 'Bạn chơi') : null,
      nearCar: nearCar ? nearCar.name : null,
      nearPeerCar: nearPeerCar ? nearPeerCar.name : null,
      speedKmh: this.inCar ? Math.round(Math.abs(this.inCar.speed) * 3.6) : 0,
      timeLabel: getTimeOfDayPalette(this.timePhase).label,
      peersCount: this.remotePlayers.size,
      hints: getPrizeHints(this.player.x, this.player.z, this.prizes),
    });
  }

  _drawMap(targetCanvas) {
    if (!targetCanvas) return;
    const g = targetCanvas.getContext('2d');
    if (!g) return;
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    const scale = W / 285; // fits -120..165
    const mx = (wx) => (wx + 122) * scale;
    const mz = (wz) => (wz + 122) * scale;

    g.clearRect(0, 0, W, H);
    // Grass
    g.fillStyle = '#9be077';
    g.fillRect(0, 0, W, H);
    // Grassrivers Swamp (SW)
    g.fillStyle = '#4ea885';
    g.fillRect(mx(WORLD.swamp.minX), mz(WORLD.swamp.minZ), (WORLD.swamp.maxX - WORLD.swamp.minX) * scale, (WORLD.swamp.maxZ - WORLD.swamp.minZ) * scale);
    // Beach & Ocean
    g.fillStyle = '#ffe28a';
    g.fillRect(mx(66), 0, W - mx(66), H);
    g.fillStyle = '#56ccf2';
    g.fillRect(mx(93), 0, W - mx(93), H);
    // Pier & Leonida Keys Island
    g.fillStyle = '#d49a6a';
    g.fillRect(mx(90), mz(-4.5), 28 * scale, 9 * scale);
    g.fillStyle = '#ffe599';
    g.fillRect(mx(116), mz(-24), 32 * scale, 48 * scale);

    // Roads
    g.fillStyle = '#6b6770';
    for (const rx of WORLD.roadsX) g.fillRect(mx(rx - 7), 0, 14 * scale, H);
    for (const rz of WORLD.roadsZ) g.fillRect(0, mz(rz - 7), mx(66), 14 * scale);

    // Buildings
    g.strokeStyle = '#26221f';
    g.lineWidth = 1.2;
    for (const b of BUILDINGS) {
      g.fillStyle = b.color;
      const x = mx(b.x - b.w / 2);
      const z = mz(b.z - b.d / 2);
      g.fillRect(x, z, b.w * scale, b.d * scale);
      g.strokeRect(x, z, b.w * scale, b.d * scale);
    }

    // Vehicles
    for (const c of this.cars) {
      g.fillStyle = c.kind === 'heli' ? '#ffe14d' : c.kind === 'boat' ? '#ff5d73' : c.police ? '#2288ff' : '#ffffff';
      g.beginPath();
      g.arc(mx(c.x), mz(c.z), 2.8, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Remote Co-Op Friends (bright mint dots!)
    for (const rp of this.remotePlayers.values()) {
      g.fillStyle = '#4df5ff';
      g.beginPath();
      g.arc(mx(rp.x), mz(rp.z), 4.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Uncollected Prizes
    const pulse = 5 + Math.sin(this.elapsed * 6) * 1.6;
    for (const p of this.prizes) {
      if (p.collected) continue;
      const unlocked = isPrizeUnlocked(p, this.prizes);
      g.fillStyle = unlocked ? p.beaconColor : '#b5b0a8';
      g.beginPath();
      g.arc(mx(p.x), mz(p.z), unlocked ? pulse : 4.2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#26221f';
      g.lineWidth = 1.8;
      g.stroke();
    }

    // Local Player Arrow
    g.save();
    g.translate(mx(this.player.x), mz(this.player.z));
    g.rotate(-this.player.yaw);
    g.fillStyle = '#e5322d';
    g.strokeStyle = '#26221f';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, 6.5);
    g.lineTo(-4.5, -4.5);
    g.lineTo(4.5, -4.5);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  _render() {
    this.renderer.render(this.scene, this.camera);
  }
}
