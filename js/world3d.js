// 3D Kid/Crayon GTA 6 Leonida Open World ("Thành Phố Văn Ngu — Leonida 3D").
// Features: 7 Leonida districts (Vice Beach + Boardwalk, Leonida Keys, Vice City Port + Cruise Ship,
// VCI Mini Airport + Hilltop Sign, Grassrivers Swamp, Wynwood Graffiti, Downtown),
// 5 seamless walk-in enterable shops with NPC workers & Crayon Cash (💵),
// 12 multi-modal vehicles (cars, bike, boats, helicopter, airplane),
// Day/Sunset/Night cycle, street-level details, and full P2P Co-Op multiplayer with synced friend vehicles!

import * as THREE from '../vendor/three.module.min.js';
import { SKINS } from './bodies.js';
import { loadJSON, saveJSON } from './storage.js';
import {
  WORLD, BUILDINGS, SHOPS, HOTEL_PLATFORMS, VEHICLE_SPECS, PLAYER_RULES,
  stepPlayer, stepVehicle, findNearestCar, findInteriorBuilding, findNearestShop,
  createWorldPrizes, isPrizeUnlocked, checkPrizePickup, getPrizeHints,
  stepWanted, addWantedStar, lerpAngle, getTimeOfDayPalette, spendCash, earnCash,
} from './world3d-logic.js?v=12';
import {
  crayonTexture, crayonMat, addInkOutline, badgeSprite,
  buildPlayer3D, setPlayerAccessory3D, repaintVehicle3D, buildVehicle3D, buildNpc3D,
  buildPalmTree, buildUmbrella, buildPrize3D, buildBuilding3D, buildHotelClimb3D,
  buildFountain3D, buildFerrisWheel3D, buildLifeguardTower3D, buildStreetLamp3D,
  buildAlligator3D, buildFlamingo3D, buildSeagull3D, buildHelipad3D, buildSkyDome3D,
  buildCruiseShip3D, buildPortCrane3D, buildViceCitySign3D, buildBoardwalkProps3D,
  buildTrafficLight3D, buildStreetBench3D, buildHydrant3D, buildShopWorker3D,
} from './world3d-art.js?v=12';
import { WorldMultiplayer } from './world3d-mp.js?v=12';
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
    this.accessory = loadJSON('w3d-accessory', 'none');
    this.cash = loadJSON('w3d-cash', PLAYER_RULES.startingCash);
    this.buffs = { speed: 0, jump: 0 };
    this.helpCooldowns = new Map();

    this.player = { x: 0, y: 0, z: 14, vy: 0, yaw: 0.2, moving: false, speed: 0 };
    this.inCar = null;
    this.lastDrivenCar = null;
    this.ridingPeerId = null;
    this.localBubble = null;
    this.localBubbleTimer = 0;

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
    this.remotePlayers = new Map();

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
    this.scene.fog = new THREE.Fog('#c8e8ff', 135, 340);

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 520);

    this.hemiLight = new THREE.HemisphereLight('#fffdf5', '#7cc96b', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6d6', 1.3);
    this.sunLight.position.set(70, 110, 55);
    this.sunLight.castShadow = true;
    const sm = isMobile ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(sm, sm);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    const d = 170;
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
    this.skyDome.dome.scale.set(1.35, 1.35, 1.35);
    this.scene.add(this.skyDome.dome, this.skyDome.stars);

    const sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(10, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffd84a', fog: false }));
    sunGroup.add(sunCore);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(2.0, 5.5, 5), new THREE.MeshBasicMaterial({ color: '#f0a000', fog: false }));
      ray.position.set(Math.cos(a) * 13.5, Math.sin(a) * 13.5, 0);
      ray.rotation.z = a - Math.PI / 2;
      sunGroup.add(ray);
    }
    sunGroup.position.set(130, 105, -125);
    this.sunGroup = sunGroup;
    this.scene.add(sunGroup);

    const cloudMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
    for (let i = 0; i < 15; i++) {
      const cg = new THREE.Group();
      for (const [cx, cy, cz, r] of [[0, 0, 0, 5.2], [4.2, -0.5, 0.5, 3.8], [-4.2, -0.4, -0.4, 4.0], [1.4, 1.6, 0, 3.5]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 7), cloudMat);
        puff.position.set(cx, cy, cz);
        cg.add(puff);
      }
      cg.position.set(-155 + i * 24, 54 + (i % 3) * 10, -135 + ((i * 53) % 270));
      this.scene.add(cg);
      this.clouds.push(cg);
    }

    for (let i = 0; i < 7; i++) {
      const gull = buildSeagull3D();
      this.scene.add(gull.group);
      this.seagulls.push({ ...gull, angle: i * 0.9, radius: 18 + (i % 3) * 9, height: 18 + (i % 3) * 4, cx: 95, cz: -14 + i * 7 });
    }
  }

  _buildCity() {
    // 1. Expanded Mainland Grass (340 x 340)
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340),
      new THREE.MeshToonMaterial({ map: crayonTexture('#8fd16a', 1, { border: false, repeat: 26 }) }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(-28, 0, 0);
    grass.receiveShadow = true;
    this.scene.add(grass);

    // 2. Grassrivers Everglades Swamp (SW: x = -156..-64, z = 64..156)
    const swampWater = new THREE.Mesh(
      new THREE.PlaneGeometry(92, 92),
      new THREE.MeshToonMaterial({ map: crayonTexture('#3b8f6e', 18, { border: false, repeat: 9 }) }),
    );
    swampWater.rotation.x = -Math.PI / 2;
    swampWater.position.set(-110, 0.04, 110);
    this.scene.add(swampWater);

    const swampDock = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 6), crayonMat('#b57b45', 71));
    swampDock.position.set(-66, 0.22, 74);
    addInkOutline(swampDock);
    this.scene.add(swampDock);

    for (const [gx, gz, yaw] of [[-86, 80, 0.8], [-102, 96, -1.2], [-78, 108, 2.3], [-126, 120, 0.2]]) {
      const gator = buildAlligator3D(Math.abs(gx));
      gator.position.set(gx, 0.05, gz);
      gator.rotation.y = yaw;
      this.scene.add(gator);
    }

    // 3. VCI Mini Airport Runway (Far North: x = -102..46, z = -132)
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(148, 22),
      new THREE.MeshToonMaterial({ map: crayonTexture('#4a4850', 22, { border: false, repeat: 10 }) }),
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(-28, 0.06, -132);
    runway.receiveShadow = true;
    this.scene.add(runway);
    const whiteMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
    for (let rx = -92; rx <= 38; rx += 10) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.7), whiteMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(rx, 0.08, -132);
      this.scene.add(stripe);
    }

    // Giant Hollywood-style "★ VICE CITY LEONIDA ★" Hilltop Sign behind VCI Airport!
    const vcSign = buildViceCitySign3D(this.nightGlowList);
    vcSign.position.set(-86, 0, -168);
    this.scene.add(vcSign);

    // 4. Golden Ocean Beach + Animated White Shore Foam + Turquoise Ocean
    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 340),
      new THREE.MeshToonMaterial({ map: crayonTexture('#ffe28a', 2, { border: false, repeat: 12 }) }),
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(80, 0.03, 0);
    beach.receiveShadow = true;
    this.scene.add(beach);

    this.shoreFoam = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 340),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72 }),
    );
    this.shoreFoam.rotation.x = -Math.PI / 2;
    this.shoreFoam.position.set(93.5, 0.06, 0);
    this.scene.add(this.shoreFoam);

    this.ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(210, 420),
      new THREE.MeshToonMaterial({ map: crayonTexture('#4cc9f0', 3, { border: false, repeat: 22 }) }),
    );
    this.ocean.rotation.x = -Math.PI / 2;
    this.ocean.position.set(198, -0.05, 0);
    this.scene.add(this.ocean);

    // 5. Leonida Keys Tropical Island + Wooden Causeway Pier (Prize 1!)
    const keysSand = new THREE.Mesh(new THREE.BoxGeometry(44, 0.5, 56), crayonMat('#ffe599', 82));
    keysSand.position.set(138, 0.02, 0);
    keysSand.receiveShadow = true;
    addInkOutline(keysSand);
    this.scene.add(keysSand);

    const keysGrass = new THREE.Mesh(new THREE.BoxGeometry(32, 0.12, 42), crayonMat('#8fd16a', 83));
    keysGrass.position.set(139, 0.28, 0);
    this.scene.add(keysGrass);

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

    // 6. Vice City Port Pier + Shipping Containers + Crane + Giant Cruise Ship ("DU THUYỀN MEO")!
    const portDeck = new THREE.Mesh(new THREE.BoxGeometry(52, 0.6, 40), crayonMat('#c9c5bc', 88));
    portDeck.position.set(116, 0.22, 88);
    portDeck.receiveShadow = true;
    addInkOutline(portDeck);
    this.scene.add(portDeck);

    const crane = buildPortCrane3D();
    crane.position.set(112, 0.52, 84);
    this.scene.add(crane);

    this.cruiseShip = buildCruiseShip3D(this.nightGlowList);
    this.cruiseShip.position.set(154, 0.1, 88);
    this.scene.add(this.cruiseShip);

    // 7. Expanded 4x4 Road Grid + Dashed Lines + Crosswalks + Neon Night Puddles!
    const roadMat = new THREE.MeshToonMaterial({ map: crayonTexture('#58555c', 4, { border: false, repeat: 18 }) });
    const dashMat = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
    const sidewalkMat = new THREE.MeshToonMaterial({ map: crayonTexture('#ece6d8', 5, { border: false, repeat: 10 }) });

    for (const bx of [-84, -28, 28]) {
      for (const bz of [-82, -28, 28, 82]) {
        if ((bx === 28 && bz === 28) || (bx === -84 && bz === 82)) continue;
        const sw = new THREE.Mesh(new THREE.BoxGeometry(40, 0.14, 40), sidewalkMat);
        sw.position.set(bx, 0.07, bz);
        sw.receiveShadow = true;
        this.scene.add(sw);
      }
    }

    for (const rx of WORLD.roadsX) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.roadWidth, 276), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.04, 0);
      road.receiveShadow = true;
      this.scene.add(road);
      for (let z = -128; z <= 128; z += 7) {
        if (WORLD.roadsZ.some((rz) => Math.abs(z - rz) < 9)) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 3.2), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(rx, 0.06, z);
        this.scene.add(dash);
      }
    }
    for (const rz of WORLD.roadsZ) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(236, WORLD.roadWidth), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(-48, 0.05, rz);
      road.receiveShadow = true;
      this.scene.add(road);
      for (let x = -152; x <= 62; x += 7) {
        if (WORLD.roadsX.some((rx) => Math.abs(x - rx) < 9)) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.45), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.07, rz);
        this.scene.add(dash);
      }
    }

    // White Crosswalks + Working Traffic Lights at Major Central Intersections!
    for (const [ix, iz] of [[0, 0], [56, 0], [0, -56], [-56, 0]]) {
      for (let k = -4; k <= 4; k += 2) {
        const cw1 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.0), whiteMat);
        cw1.rotation.x = -Math.PI / 2;
        cw1.position.set(ix + k, 0.075, iz + 8.5);
        const cw2 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.1), whiteMat);
        cw2.rotation.x = -Math.PI / 2;
        cw2.position.set(ix + 8.5, 0.075, iz + k);
        this.scene.add(cw1, cw2);
      }
      const tl = buildTrafficLight3D();
      tl.group.position.set(ix + 8.5, 0, iz - 8.5);
      this.scene.add(tl.group);
      this.trafficLights.push(tl);
    }

    // Glowing Neon Puddles on the road (shimmer pink & cyan at Sunset & Night!)
    const puddleCoords = [[4, -14, '#ff4fd8'], [-4, 18, '#4df5ff'], [52, -32, '#ff4fd8'], [58, 12, '#4df5ff'], [-52, -16, '#ffe14d']];
    for (const [px, pz, col] of puddleCoords) {
      const pMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08 });
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(2.6, 12), pMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(px, 0.072, pz);
      this.scene.add(puddle);
      this.nightPuddles.push(pMat);
    }

    // 8. VIP Pink Carpet, Central Park Fountain, All 26 Buildings + 5 Walk-In Shop Workers + Hotel Climb!
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), crayonMat('#ff8fc8', 77));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(28, 0.16, -26);
    this.scene.add(carpet);

    this.scene.add(buildFountain3D());

    BUILDINGS.forEach((b, i) => {
      this.scene.add(buildBuilding3D(b, i, this.nightGlowList));
    });
    this.scene.add(buildHotelClimb3D(HOTEL_PLATFORMS));

    // Spawn the 5 Animated NPC Shop Workers inside their shops!
    this.shopWorkers = SHOPS.map((shop, i) => {
      const w = buildShopWorker3D(shop, i);
      this.scene.add(w.root);
      return { shop, mesh: w };
    });

    // 9. Ocean Beach Boardwalk Upgrade (Gym, Basketball Court, Neon Arches, Ferris Wheel, Lifeguard, Helipad)
    this.scene.add(buildBoardwalkProps3D(this.nightGlowList));

    this.ferris = buildFerrisWheel3D(this.nightGlowList);
    this.ferris.group.position.set(78, 0, -56);
    this.ferris.group.rotation.y = Math.PI / 2;
    this.scene.add(this.ferris.group);

    const lg = buildLifeguardTower3D();
    lg.position.set(84, 0, 26);
    this.scene.add(lg);

    const hpad = buildHelipad3D();
    hpad.position.set(76, 0, 52);
    this.scene.add(hpad);

    // 10. Street Lamps, Park Benches, Fire Hydrants, Palm Trees, Flamingos & Beach Umbrellas!
    const lampSpots = [
      [8, -28], [8, 28], [-8, -28], [-8, 28],
      [48, -28], [48, 28], [64, -30], [64, 30], [-48, -28], [-48, 28],
    ];
    for (const [lx, lz] of lampSpots) {
      const lamp = buildStreetLamp3D(this.nightGlowList);
      lamp.position.set(lx, 0, lz);
      if (lx > 0) lamp.rotation.y = Math.PI;
      this.scene.add(lamp);
    }

    for (const [bx, bz, rot] of [[20, 20, 0.8], [36, 20, -0.8], [20, 36, 2.3], [36, 36, -2.3], [65, -14, -Math.PI / 2], [65, 16, -Math.PI / 2]]) {
      const bench = buildStreetBench3D(Math.abs(bx) + Math.abs(bz));
      bench.position.set(bx, 0, bz);
      bench.rotation.y = rot;
      this.scene.add(bench);
    }

    for (const [hx, hz] of [[8.5, -10], [-8.5, 10], [47.5, -10], [-47.5, 10], [8.5, 46]]) {
      const hyd = buildHydrant3D(Math.abs(hx));
      hyd.position.set(hx, 0, hz);
      this.scene.add(hyd);
    }

    const palmCoords = [
      [64.5, -42], [64.5, -24], [64.5, -10], [64.5, 10], [64.5, 24], [64.5, 42],
      [78, -38], [82, -14], [82, 38],
      [122, -18], [125, 18], [150, 12], [150, -18], // Leonida Keys!
      [-70, 68], [-94, 70], [-116, 94], [-82, 124], [-138, 134], // Grassrivers swamp!
      [14, 14], [42, 14], [14, 42], [42, 42],
      [11, -40], [45, -40], [-10, 10], [-45, -10], [-102, -16], [-102, 16],
    ];
    palmCoords.forEach(([px, pz], i) => {
      const palm = buildPalmTree(i * 7 + 3, 6.8 + (i % 3) * 1.1);
      palm.position.set(px, 0, pz);
      palm.rotation.y = i * 1.3;
      this.scene.add(palm);
    });

    for (const [fx, fz, rot] of [[86, -18, 0.5], [88, -15, -0.4], [124, 9, 1.1], [126, 12, -0.9]]) {
      const fl = buildFlamingo3D(Math.abs(fx));
      fl.position.set(fx, 0, fz);
      fl.rotation.y = rot;
      this.scene.add(fl);
    }

    const umbrellaColors = ['#ff7eb6', '#ffe14d', '#7ce8c8', '#ff6b6b', '#b892ff'];
    [[-30, 84], [-10, 86], [14, 86], [34, 84], [128, 12]].forEach(([a, b], i) => {
      const ux = a > 100 ? a : b;
      const uz = a > 100 ? b : a;
      const umb = buildUmbrella(umbrellaColors[i % umbrellaColors.length], i * 11 + 2);
      umb.position.set(ux, 0, uz);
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
        remoteDriverId: null,
        remoteTarget: null,
        customColor: null,
      };
    });
  }

  _buildNpcs() {
    const spots = [
      [10, 12], [10, 28], [10, 42], [46, 18], [46, 36],
      [66, -20], [66, 20], [78, -10], [80, 14], [76, 30],
      [22, -16], [34, -18], [-10, -20], [-10, 25], [-46, 12], [28, 38],
      [126, 4], [132, -4], [-74, -10], [-74, 18], [108, 86],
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
    const camDist = this.inCar ? (this.inCar.kind === 'heli' || this.inCar.kind === 'plane' ? 18 : 13.5) : 9.0;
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

  /** Buy an item at an enterable shop using Crayon Cash (💵)! */
  buyShopItem(shopId, itemId) {
    const shop = SHOPS.find((s) => s.id === shopId);
    const item = shop?.items.find((it) => it.id === itemId);
    if (!item) return false;
    const res = spendCash(this.cash, item.price);
    if (!res.ok) {
      this.cb.onToast?.(`💸 Thiếu tiền rồi! Phụ quán để kiếm thêm 💵 nhé!`);
      audio.play('bonk');
      return false;
    }
    this.cash = res.balance;
    saveJSON('w3d-cash', this.cash);
    audio.play('pickup');

    if (item.effect === 'speed') {
      this.buffs.speed = 25;
      this.cb.onToast?.('🧋 Uống Trà Sữa Siêu Tốc! Chạy nhanh x1.5 trong 25s!');
    } else if (item.effect === 'jump') {
      this.buffs.jump = 25;
      this.cb.onToast?.('☕ Uống Cà Phê Nhảy Cao! Nhảy siêu cao trong 25s!');
    } else if (item.effect === 'vip') {
      this.buffs.speed = 30;
      this.buffs.jump = 30;
      this.cb.onToast?.('✨ Combo VIP! Chạy nhanh + Nhảy cao 30s!');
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

  /** Help a shop NPC worker to earn Crayon Cash (+💵 50)! */
  helpShopWorker(shopId) {
    const shop = SHOPS.find((s) => s.id === shopId);
    if (!shop) return false;
    const now = performance.now();
    const readyAt = this.helpCooldowns.get(shopId) || 0;
    if (now < readyAt) {
      const wait = Math.ceil((readyAt - now) / 1000);
      this.cb.onToast?.(`⏳ Chờ ${wait}s nữa rồi phụ quán tiếp nhé!`);
      return false;
    }
    this.helpCooldowns.set(shopId, now + 15000);
    this.cash = earnCash(this.cash, shop.helpReward || 50);
    saveJSON('w3d-cash', this.cash);
    audio.play('pickup');
    this.cb.onToast?.(`💵 Cảm ơn Văn ngu! +💵 ${shop.helpReward || 50} tiền công!`);
    this._emitHud();
    return true;
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (!this.running) return;
      if (e.target.closest('input, textarea, dialog')) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'f' || k === 'e') {
        e.preventDefault();
        // If inside a shop and not in a car, open the shop dialog!
        const nearShop = (!this.inCar && !this.ridingPeerId) ? findNearestShop(this.player.x, this.player.z, this.player.y) : null;
        if (nearShop) {
          this.cb.onOpenShop?.(nearShop);
        } else {
          this.toggleVehicle();
        }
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
    this.lastDrivenCar = near;
    near.ai = false;
    audio.play('door');
    const icon = near.kind === 'plane' ? '✈️' : near.kind === 'heli' ? '🚁' : near.kind === 'boat' ? '🚤' : near.kind === 'bike' ? '🏍️' : '🚗';
    this.cb.onToast?.(`${icon} Đang lái ${near.name}!`);
    this._emitHud();
  }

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
    let bestD = 6.5;
    for (const rp of this.remotePlayers.values()) {
      if (!rp.inCarId) continue;
      const d = Math.hypot(rp.x - this.player.x, rp.z - this.player.z);
      if (d < bestD) { bestD = d; best = rp; }
    }
    return best;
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
    this._emitHud();
  }

  /**
   * Sync remote co-op friend AND the vehicle they are driving!
   * Fixes the bug where remote friends appeared floating without their car.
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
        x: st.x || 0, y: st.y || 0, z: st.z || 14, yaw: st.yaw || 0,
        tx: st.x || 0, ty: st.y || 0, tz: st.z || 14, tyaw: st.yaw || 0,
        moving: false, inCarId: null,
        mesh, tag, bubble: null, bubbleTimer: 0,
      };
      this.remotePlayers.set(id, rp);
    }

    // Release previous vehicle if the remote friend exited or switched vehicles
    if (rp.inCarId && rp.inCarId !== st.inCarId) {
      const prevCar = this.cars.find((c) => c.id === rp.inCarId);
      if (prevCar && prevCar.remoteDriverId === id) {
        prevCar.remoteDriverId = null;
        prevCar.remoteTarget = null;
      }
    }

    rp.tx = st.x ?? rp.tx;
    rp.ty = st.y ?? rp.ty;
    rp.tz = st.z ?? rp.tz;
    rp.tyaw = st.yaw ?? rp.tyaw;
    rp.moving = !!st.moving;
    rp.inCarId = st.inCarId || null;

    // Bind & move the actual 3D vehicle the remote friend is driving!
    if (rp.inCarId) {
      const car = this.cars.find((c) => c.id === rp.inCarId);
      if (car && car !== this.inCar) {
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
      if (car && car.remoteDriverId === id) {
        car.remoteDriverId = null;
        car.remoteTarget = null;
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

      if (!this.dragging && (Math.abs(car.speed) > 1.5 || car.kind === 'heli' || car.kind === 'plane')) {
        const behindYaw = car.yaw + Math.PI;
        this.cameraYaw = lerpAngle(this.cameraYaw, behindYaw, Math.min(1, dt * 3.2));
      }

      if (this.playerMesh) {
        const seatY = car.kind === 'plane' ? 1.15 : car.kind === 'heli' ? 0.85 : car.kind === 'bike' ? 0.65 : car.convertible ? 0.5 : 0.35;
        this.playerMesh.root.position.set(car.x, (car.y || 0) + seatY, car.z);
        this.playerMesh.root.rotation.y = car.yaw;
        this.playerMesh.root.scale.set(0.85, 0.85, 0.85);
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

    // 2. AI Traffic, Remote-Driven Co-Op Vehicles & All Vehicle Visuals!
    for (const car of this.cars) {
      if (car.remoteDriverId && car.remoteTarget) {
        // Smoothly interpolate vehicle driven by a co-op friend!
        const t = Math.min(1, dt * 12);
        car.x += (car.remoteTarget.x - car.x) * t;
        car.y += ((car.remoteTarget.y || 0) - (car.y || 0)) * t;
        car.z += (car.remoteTarget.z - car.z) * t;
        car.yaw = lerpAngle(car.yaw, car.remoteTarget.yaw, t);
        car.speed = car.remoteTarget.speed || 0;
      } else if (car.ai && car.loop && TRAFFIC_LOOPS[car.loop]) {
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

    // 3. Living NPCs & Shop Workers waving gently
    for (const sw of this.shopWorkers) {
      sw.mesh.armR.rotation.x = -0.5 + Math.sin(this.elapsed * 3.5 + sw.shop.x) * 0.35;
    }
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

    // 4. Interpolate Remote Co-Op Friends (seated neatly inside their car if driving!)
    for (const rp of this.remotePlayers.values()) {
      rp.x += (rp.tx - rp.x) * Math.min(1, dt * 12);
      rp.y += (rp.ty - rp.y) * Math.min(1, dt * 12);
      rp.z += (rp.tz - rp.z) * Math.min(1, dt * 12);
      rp.yaw = lerpAngle(rp.yaw, rp.tyaw, Math.min(1, dt * 12));

      const drivenCar = rp.inCarId ? this.cars.find((c) => c.id === rp.inCarId) : null;
      if (drivenCar) {
        const seatY = drivenCar.kind === 'plane' ? 1.15 : drivenCar.kind === 'heli' ? 0.85 : drivenCar.kind === 'bike' ? 0.65 : drivenCar.convertible ? 0.5 : 0.35;
        rp.mesh.root.position.set(drivenCar.x, (drivenCar.y || 0) + seatY, drivenCar.z);
        rp.mesh.root.rotation.y = drivenCar.yaw;
        rp.mesh.root.scale.set(0.85, 0.85, 0.85);
        rp.mesh.armL.rotation.x = -0.9;
        rp.mesh.armR.rotation.x = -0.9;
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

    // 5. Prizes: animate beacons + lock state + check 3D pickup + Crayon Cash + Co-Op broadcast!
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
      this._emitHud();
    }

    // 6. Ambient World Animations (Traffic Lights, Ferris Wheel, Shore Foam, Cruise Ship, Seagulls, Clouds)
    this.wanted = stepWanted(this.wanted, dt);
    if (this.sirenCooldown > 0) this.sirenCooldown -= dt;
    if (this.ferris) this.ferris.wheel.rotation.z = this.elapsed * 0.22;
    if (this.sunGroup) this.sunGroup.rotation.z = this.elapsed * 0.25;
    if (this.ocean) this.ocean.position.y = -0.05 + Math.sin(this.elapsed * 2) * 0.08;
    if (this.shoreFoam) this.shoreFoam.position.x = 93.2 + Math.sin(this.elapsed * 2.3) * 0.85;
    if (this.cruiseShip) this.cruiseShip.position.y = 0.1 + Math.sin(this.elapsed * 1.4) * 0.18;

    const tlPhase = Math.floor(this.elapsed / 4) % 3;
    for (const tl of this.trafficLights) {
      tl.red.material.color.setHex(tlPhase === 0 ? 0xff2244 : 0x3b1118);
      tl.yellow.material.color.setHex(tlPhase === 1 ? 0xffe14d : 0x3b3511);
      tl.green.material.color.setHex(tlPhase === 2 ? 0x44ff66 : 0x113b1a);
    }

    for (const c of this.clouds) {
      c.position.x += dt * 1.1;
      if (c.position.x > 185) c.position.x = -165;
    }
    for (const g of this.seagulls) {
      g.angle += dt * 0.42;
      g.group.position.set(g.cx + Math.cos(g.angle) * g.radius, g.height + Math.sin(this.elapsed * 2 + g.angle) * 1.2, g.cz + Math.sin(g.angle) * g.radius);
      g.group.rotation.y = -g.angle;
      const flap = Math.sin(this.elapsed * 9 + g.angle) * 0.45;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }

    // 7. Co-Op Network Tick (includes full vehicle transform + custom paint color!)
    this.mp.tick(dt, {
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yaw: this.player.yaw,
      moving: this.player.moving,
      skin: this.skin?.id || 'bale',
      accessory: this.accessory,
      inCarId: this.inCar?.id || null,
      carX: this.inCar ? this.inCar.x : null,
      carY: this.inCar ? (this.inCar.y || 0) : null,
      carZ: this.inCar ? this.inCar.z : null,
      carYaw: this.inCar ? this.inCar.yaw : null,
      carSpeed: this.inCar ? this.inCar.speed : 0,
      carColor: this.inCar?.customColor || null,
    }, { timePhase: this.timePhase });

    // 8. Third-Person GTA Camera Follow (gently zooms in inside enterable shops so walls never block!)
    const indoors = !this.inCar && !!findInteriorBuilding(this.player.x, this.player.z, this.player.y);
    const camDist = indoors ? 5.2 : this.inCar ? (this.inCar.kind === 'heli' || this.inCar.kind === 'plane' ? 18 : 13.5) : 9.0;
    const camTargetY = (indoors ? 1.9 : this.inCar ? 2.2 : 2.3) + this.player.y;
    const pitch = indoors ? Math.min(this.cameraPitch, 0.28) : this.cameraPitch;
    const desiredX = this.player.x + Math.sin(this.cameraYaw) * Math.cos(pitch) * camDist;
    const desiredY = camTargetY + Math.sin(pitch) * camDist;
    const desiredZ = this.player.z + Math.cos(this.cameraYaw) * Math.cos(pitch) * camDist;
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
    const nearShop = (this.inCar || this.ridingPeerId) ? null : findNearestShop(this.player.x, this.player.z, this.player.y);
    this.cb.onHud?.({
      collected: this.prizes.filter((p) => p.collected).length,
      total: this.prizes.length,
      cash: this.cash,
      wanted: this.wanted.stars,
      inCar: this.inCar ? this.inCar.name : null,
      vehicleKind: this.inCar ? this.inCar.kind : null,
      ridingPeer: this.ridingPeerId ? (this.remotePlayers.get(this.ridingPeerId)?.name || 'Bạn chơi') : null,
      nearCar: nearCar ? nearCar.name : null,
      nearPeerCar: nearPeerCar ? nearPeerCar.name : null,
      nearShop,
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
    const scale = W / 360; // fits -162..198
    const mx = (wx) => (wx + 162) * scale;
    const mz = (wz) => (wz + 162) * scale;

    g.clearRect(0, 0, W, H);
    g.fillStyle = '#9be077';
    g.fillRect(0, 0, W, H);
    // Swamp (SW)
    g.fillStyle = '#4ea885';
    g.fillRect(mx(WORLD.swamp.minX), mz(WORLD.swamp.minZ), (WORLD.swamp.maxX - WORLD.swamp.minX) * scale, (WORLD.swamp.maxZ - WORLD.swamp.minZ) * scale);
    // VCI Airport Runway (North)
    g.fillStyle = '#4a4850';
    g.fillRect(mx(-102), mz(-143), 148 * scale, 22 * scale);
    // Beach & Ocean
    g.fillStyle = '#ffe28a';
    g.fillRect(mx(66), 0, W - mx(66), H);
    g.fillStyle = '#56ccf2';
    g.fillRect(mx(93), 0, W - mx(93), H);
    // Pier, Leonida Keys, Vice City Port & Cruise Ship
    g.fillStyle = '#d49a6a';
    g.fillRect(mx(90), mz(-4.5), 28 * scale, 9 * scale);
    g.fillStyle = '#ffe599';
    g.fillRect(mx(116), mz(-28), 44 * scale, 56 * scale);
    g.fillStyle = '#c9c5bc';
    g.fillRect(mx(90), mz(68), 52 * scale, 40 * scale);
    g.fillStyle = '#fbf7ec';
    g.fillRect(mx(146), mz(66), 16 * scale, 44 * scale);

    // Roads
    g.fillStyle = '#6b6770';
    for (const rx of WORLD.roadsX) g.fillRect(mx(rx - 7), mz(-130), 14 * scale, 260 * scale);
    for (const rz of WORLD.roadsZ) g.fillRect(mx(-156), mz(rz - 7), 222 * scale, 14 * scale);

    // Buildings (enterable shops highlighted with golden border!)
    for (const b of BUILDINGS) {
      g.fillStyle = b.color;
      g.strokeStyle = b.enterable ? '#ffe14d' : '#26221f';
      g.lineWidth = b.enterable ? 2 : 1;
      const x = mx(b.x - b.w / 2);
      const z = mz(b.z - b.d / 2);
      g.fillRect(x, z, b.w * scale, b.d * scale);
      g.strokeRect(x, z, b.w * scale, b.d * scale);
    }

    // Vehicles
    g.strokeStyle = '#26221f';
    g.lineWidth = 1;
    for (const c of this.cars) {
      g.fillStyle = c.kind === 'plane' || c.kind === 'heli' ? '#ffe14d' : c.kind === 'boat' ? '#ff5d73' : c.police ? '#2288ff' : '#ffffff';
      g.beginPath();
      g.arc(mx(c.x), mz(c.z), 2.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Remote Co-Op Friends
    for (const rp of this.remotePlayers.values()) {
      g.fillStyle = '#4df5ff';
      g.beginPath();
      g.arc(mx(rp.x), mz(rp.z), 4.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Uncollected Prizes
    const pulse = 4.8 + Math.sin(this.elapsed * 6) * 1.4;
    for (const p of this.prizes) {
      if (p.collected) continue;
      const unlocked = isPrizeUnlocked(p, this.prizes);
      g.fillStyle = unlocked ? p.beaconColor : '#b5b0a8';
      g.beginPath();
      g.arc(mx(p.x), mz(p.z), unlocked ? pulse : 3.8, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#26221f';
      g.lineWidth = 1.6;
      g.stroke();
    }

    // Local Player Arrow
    g.save();
    g.translate(mx(this.player.x), mz(this.player.z));
    g.rotate(-this.player.yaw);
    g.fillStyle = '#e5322d';
    g.strokeStyle = '#26221f';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, 6);
    g.lineTo(-4.2, -4.2);
    g.lineTo(4.2, -4.2);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  _render() {
    this.renderer.render(this.scene, this.camera);
  }
}
