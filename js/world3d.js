// 3D Kid/Crayon GTA 6 Open World ("Văn Ngu Vice City").
// Separate from the 2D face-punching arena, but takes Văn ngu's face, outfit, and 3 prizes from it.

import * as THREE from '../vendor/three.module.min.js';
import {
  WORLD, BUILDINGS, HOTEL_PLATFORMS, VEHICLE_SPECS, PLAYER_RULES,
  stepPlayer, stepVehicle, findNearestCar, createWorldPrizes,
  isPrizeUnlocked, checkPrizePickup, getPrizeHints, stepWanted, addWantedStar, lerpAngle,
} from './world3d-logic.js?v=9';
import {
  crayonTexture, crayonMat, addInkOutline, badgeSprite,
  buildPlayer3D, buildCar3D, buildNpc3D, buildPalmTree,
  buildUmbrella, buildPrize3D, buildBuilding3D, buildHotelClimb3D, buildFountain3D,
} from './world3d-art.js?v=9';
import * as audio from './audio.js';

// Predefined road-loop waypoints for AI traffic cars (following right-hand lane centers)
const TRAFFIC_LOOPS = {
  outerCW: [
    [52.5, -52.5], [52.5, 52.5], [-52.5, 52.5], [-52.5, -52.5],
  ],
  outerCCW: [
    [59.5, 59.5], [59.5, -59.5], [-59.5, -59.5], [-59.5, 59.5],
  ],
  innerCW: [
    [-3.5, -52.5], [52.5, -52.5], [52.5, 3.5], [-3.5, 3.5],
  ],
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
    this.wanted = { stars: 0, timer: 0 };
    this.prizes = [];
    this.prizeMeshes = [];
    this.cars = [];
    this.npcs = [];
    this.clouds = [];

    this.cameraYaw = 0; // 0 = looking toward -Z (North)
    this.cameraPitch = 0.34;
    this.dragging = false;
    this.lastPointer = { x: 0, y: 0 };

    this.keys = new Set();
    this.touchMove = { x: 0, y: 0 };
    this.touchJump = false;
    this.hudTick = 0;
    this.sirenCooldown = 0;

    this._initScene();
    this._bindEvents();
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9cd8ff');
    this.scene.fog = new THREE.Fog('#c8e8ff', 95, 220);

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 340);

    // Bright sunny kid-crayon lighting
    const hemi = new THREE.HemisphereLight('#fffdf5', '#7cc96b', 1.15);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight('#fff6d6', 1.25);
    sunLight.position.set(55, 85, 40);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 240;
    const d = 115;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    this.scene.add(sunLight);

    this._buildCity();
    this._buildSky();
    this._buildTraffic();
    this._buildNpcs();
  }

  _buildCity() {
    // Base lush crayon grass island
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshToonMaterial({ map: crayonTexture('#8fd16a', 1, { border: false, repeat: 18 }) }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Golden crayon sandy beach (East side: X = 66..96)
    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 240),
      new THREE.MeshToonMaterial({ map: crayonTexture('#ffe28a', 2, { border: false, repeat: 8 }) }),
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(82, 0.03, 0);
    beach.receiveShadow = true;
    this.scene.add(beach);

    // Animated turquoise crayon ocean (East of X = 93)
    this.ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 320),
      new THREE.MeshToonMaterial({ map: crayonTexture('#4cc9f0', 3, { border: false, repeat: 16 }) }),
    );
    this.ocean.rotation.x = -Math.PI / 2;
    this.ocean.position.set(173, -0.05, 0);
    this.scene.add(this.ocean);

    // Wooden crayon beach pier extending over the ocean to Prize 1!
    const pierDeck = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.45, 9),
      crayonMat('#d49a6a', 55),
    );
    pierDeck.position.set(98, 0.25, 0);
    pierDeck.receiveShadow = true;
    addInkOutline(pierDeck);
    this.scene.add(pierDeck);

    // Pier posts & railings
    for (let px = 91; px <= 105; px += 3.5) {
      for (const pz of [-4.2, 4.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 0.45), crayonMat('#8f5d38', px));
        post.position.set(px, 0.7, pz);
        addInkOutline(post);
        this.scene.add(post);
      }
    }

    // Road network (asphalt + yellow dashed centerlines)
    const roadMat = new THREE.MeshToonMaterial({ map: crayonTexture('#58555c', 4, { border: false, repeat: 12 }) });
    const dashMat = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
    const sidewalkMat = new THREE.MeshToonMaterial({ map: crayonTexture('#ece6d8', 5, { border: false, repeat: 10 }) });

    // Sidewalk slabs under the 4 city blocks
    for (const bx of [-28, 28]) {
      for (const bz of [-28, 28]) {
        if (bx === 28 && bz === 28) continue; // Keep Central Park green grass!
        const sw = new THREE.Mesh(new THREE.BoxGeometry(40, 0.14, 40), sidewalkMat);
        sw.position.set(bx, 0.07, bz);
        sw.receiveShadow = true;
        this.scene.add(sw);
      }
    }

    // North-South & East-West avenues
    for (const rx of WORLD.roadsX) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.roadWidth, 188), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.04, 0);
      road.receiveShadow = true;
      this.scene.add(road);
      for (let z = -88; z <= 88; z += 7) {
        if (WORLD.roadsZ.some((rz) => Math.abs(z - rz) < 9)) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 3.2), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(rx, 0.06, z);
        this.scene.add(dash);
      }
    }
    for (const rz of WORLD.roadsZ) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(188, WORLD.roadWidth), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.05, rz);
      road.receiveShadow = true;
      this.scene.add(road);
      for (let x = -88; x <= 62; x += 7) {
        if (WORLD.roadsX.some((rx) => Math.abs(x - rx) < 9)) continue;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.45), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.07, rz);
        this.scene.add(dash);
      }
    }

    // VIP Pink Carpet Courtyard at Khách Sạn Meo (Prize 3 spot!)
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(14, 16), crayonMat('#ff8fc8', 77));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(28, 0.16, -26);
    this.scene.add(carpet);

    // Central Park Fountain (Prize 2 spot!)
    this.scene.add(buildFountain3D());

    // All 16 kid-crayon buildings + Khách Sạn Meo zigzag rooftop climb
    BUILDINGS.forEach((b, i) => {
      this.scene.add(buildBuilding3D(b, i));
    });
    this.scene.add(buildHotelClimb3D(HOTEL_PLATFORMS));

    // Vice City Palm Trees lining Ocean Drive & Beach & Park
    const palmCoords = [
      [64.5, -42], [64.5, -24], [64.5, -10], [64.5, 10], [64.5, 24], [64.5, 42],
      [75, -36], [76, -16], [75, 18], [77, 38],
      [14, 14], [42, 14], [14, 42], [42, 42],
      [11, -40], [45, -40], [-10, 10], [-45, -10],
    ];
    palmCoords.forEach(([px, pz], i) => {
      const palm = buildPalmTree(i * 7 + 3, 6.8 + (i % 3) * 1.1);
      palm.position.set(px, 0, pz);
      palm.rotation.y = i * 1.3;
      this.scene.add(palm);
    });

    // Colorful Beach Umbrellas along the sand
    const umbrellaColors = ['#ff7eb6', '#ffe14d', '#7ce8c8', '#ff6b6b', '#b892ff'];
    [[-30, 82], [-12, 85], [14, 83], [28, 86], [42, 82]].forEach(([uz, ux], i) => {
      const umb = buildUmbrella(umbrellaColors[i % umbrellaColors.length], i * 11 + 2);
      umb.position.set(ux, 0, uz);
      this.scene.add(umb);
    });
  }

  _buildSky() {
    // Spinning crayon sun in the sky
    const sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(9, 14, 12),
      new THREE.MeshBasicMaterial({ color: '#ffd84a' }),
    );
    sunGroup.add(sunCore);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const ray = new THREE.Mesh(
        new THREE.ConeGeometry(1.8, 5, 5),
        new THREE.MeshBasicMaterial({ color: '#f0a000' }),
      );
      ray.position.set(Math.cos(a) * 12, Math.sin(a) * 12, 0);
      ray.rotation.z = a - Math.PI / 2;
      sunGroup.add(ray);
    }
    sunGroup.position.set(95, 78, -85);
    this.sunGroup = sunGroup;
    this.scene.add(sunGroup);

    // Fluffy crayon clouds drifting overhead
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
    for (let i = 0; i < 10; i++) {
      const cg = new THREE.Group();
      for (const [cx, cy, cz, r] of [[0, 0, 0, 4.5], [3.8, -0.5, 0.5, 3.5], [-3.8, -0.4, -0.4, 3.6], [1.2, 1.5, 0, 3.2]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 7), cloudMat);
        puff.position.set(cx, cy, cz);
        cg.add(puff);
      }
      cg.position.set(-100 + i * 24, 44 + (i % 3) * 8, -75 + ((i * 37) % 150));
      this.scene.add(cg);
      this.clouds.push(cg);
    }
  }

  _buildTraffic() {
    this.cars = VEHICLE_SPECS.map((spec) => {
      const mesh = buildCar3D(spec);
      mesh.root.position.set(spec.x, 0, spec.z);
      mesh.root.rotation.y = spec.yaw;
      this.scene.add(mesh.root);
      return {
        ...spec,
        speed: 0,
        mesh,
        waypointIdx: 0,
        ai: !spec.parked,
        honkTimer: 0,
      };
    });
  }

  _buildNpcs() {
    const spots = [
      // Sidewalks around central plaza & Ocean Drive
      [10, 12], [10, 28], [10, 42], [46, 18], [46, 36],
      [66, -20], [66, 20], [78, -10], [80, 14], [76, 30],
      [22, -16], [34, -18], [-10, -20], [-10, 25], [-46, 12], [28, 38],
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

  /** Configure the 3D world with the 2D game's face, skin, and 3 rewards. */
  setup({ face, tone, skin, rewards }) {
    this.face = face;
    this.tone = tone || '#f2c29b';
    this.skin = skin;

    this._rebuildPlayerMesh();

    // Clear previous prize meshes if re-setup
    for (const pm of this.prizeMeshes) this.scene.remove(pm.group);
    this.prizes = createWorldPrizes(rewards);
    this.prizeMeshes = this.prizes.map((p) => {
      const pm = buildPrize3D(p);
      this.scene.add(pm.group);
      return pm;
    });

    this.resize();
    this._emitHud();
  }

  /** Update Văn ngu's 3D outfit live when changed in the Wardrobe! */
  setSkin(skin) {
    this.skin = skin;
    this._rebuildPlayerMesh();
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
      if (e.target.closest('input, dialog')) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'f' || k === 'e') {
        e.preventDefault();
        this.toggleVehicle();
      } else if (k === 'h') {
        e.preventDefault();
        this.honk();
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    // Drag to orbit camera
    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      audio.unlockAudio();
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging || !this.running) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.cameraYaw -= dx * 0.0065;
      this.cameraPitch = Math.max(0.14, Math.min(0.85, this.cameraPitch + dy * 0.0045));
    });
    window.addEventListener('pointerup', () => { this.dragging = false; });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.canvas);
  }

  setTouchMove(x, y) { this.touchMove.x = x; this.touchMove.y = y; }
  setTouchJump(on) { this.touchJump = on; }

  /** Enter the nearest car or exit the current car (GTA 'F' button). */
  toggleVehicle() {
    if (this.inCar) {
      const car = this.inCar;
      car.speed = 0;
      // Place Văn ngu safely beside the driver's door
      this.player.x = car.x - Math.cos(car.yaw) * 2.3;
      this.player.z = car.z + Math.sin(car.yaw) * 2.3;
      this.player.y = 0;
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
    near.ai = false; // Player took over this car!
    audio.play('door');
    this.cb.onToast?.(`🚗 Đang lái ${near.name}!`);
    this._emitHud();
  }

  /** Honk car horn (makes nearby NPCs hop and shout!). */
  honk() {
    audio.play('honk');
    const px = this.inCar ? this.inCar.x : this.player.x;
    const pz = this.inCar ? this.inCar.z : this.player.z;
    for (const npc of this.npcs) {
      if (Math.hypot(npc.x - px, npc.z - pz) < 12) {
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

  /** Helper for tests / quick teleport to a prize spot. */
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
    this.camera.aspect = r.width / r.height;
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
    const forward = (up ? 1 : 0) - (down ? 1 : 0) - this.touchMove.y;
    const strafe = (right ? 1 : 0) - (left ? 1 : 0) + this.touchMove.x;
    return {
      forward: Math.max(-1, Math.min(1, forward)),
      right: Math.max(-1, Math.min(1, strafe)),
      sprint: this.keys.has('shift'),
      jump: this.keys.has(' ') || this.touchJump,
    };
  }

  _step(dt) {
    this.elapsed += dt;
    const inp = this._readInput();

    // 1. Player or Driven Car
    if (this.inCar) {
      const car = this.inCar;
      const next = stepVehicle(car, {
        throttle: inp.forward,
        steer: -inp.right,
        handbrake: inp.jump,
        boost: inp.sprint,
      }, dt);
      Object.assign(car, next);
      if (next.hitWall) audio.play('thud');

      this.player.x = car.x;
      this.player.z = car.z;
      this.player.y = 0;
      this.player.yaw = car.yaw;

      // Smoothly follow behind the car when not dragging camera
      if (!this.dragging && Math.abs(car.speed) > 1.5) {
        const behindYaw = car.yaw + Math.PI;
        this.cameraYaw = lerpAngle(this.cameraYaw, behindYaw, Math.min(1, dt * 3.2));
      }

      // Seat Văn ngu visibly inside the car!
      if (this.playerMesh) {
        this.playerMesh.root.position.set(car.x, car.convertible ? 0.5 : 0.35, car.z);
        this.playerMesh.root.rotation.y = car.yaw;
        this.playerMesh.root.scale.set(0.85, 0.85, 0.85);
        this.playerMesh.armL.rotation.x = -0.9;
        this.playerMesh.armR.rotation.x = -0.9;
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

      // Animate walking limbs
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

    // 2. AI Traffic Cars + Visual Wheel & Siren Updates
    for (const car of this.cars) {
      if (car.ai && car.loop && TRAFFIC_LOOPS[car.loop]) {
        const pts = TRAFFIC_LOOPS[car.loop];
        let [tx, tz] = pts[car.waypointIdx];

        // If wanted > 0, the police car playfully chases the player!
        const chasing = car.police && this.wanted.stars > 0;
        if (chasing) {
          tx = this.player.x;
          tz = this.player.z;
        }

        const dx = tx - car.x;
        const dz = tz - car.z;
        const dist = Math.hypot(dx, dz);
        if (!chasing && dist < 4.5) {
          car.waypointIdx = (car.waypointIdx + 1) % pts.length;
        }

        // Slow down if player is right in front of an AI traffic car
        const distToPlayer = Math.hypot(this.player.x - car.x, this.player.z - car.z);
        const blocked = !chasing && distToPlayer < 7.5;
        const targetYaw = Math.atan2(dx, dz);
        car.yaw = lerpAngle(car.yaw, targetYaw, Math.min(1, dt * (chasing ? 3.5 : 4.2)));
        const targetSpd = blocked ? 0 : (chasing ? 15 : 10.5);
        car.speed += (targetSpd - car.speed) * Math.min(1, dt * 4);

        const next = stepVehicle(car, { throttle: 0, steer: 0 }, dt);
        car.x = next.x;
        car.z = next.z;
        if (next.hitWall) car.speed *= 0.3;
      }

      // Sync 3D car mesh
      car.mesh.root.position.set(car.x, 0, car.z);
      car.mesh.root.rotation.y = car.yaw;
      car.mesh.chassis.position.y = Math.abs(car.speed) > 1 ? Math.sin(this.elapsed * 22) * 0.03 : 0;
      for (const w of car.mesh.wheels) w.rotation.x += car.speed * dt * 1.4;

      // Flashing police siren lights!
      if (car.police && car.mesh.sirenL) {
        const flash = Math.floor(this.elapsed * 8) % 2 === 0;
        car.mesh.sirenL.material.color.setHex(flash ? 0xff2244 : 0x551122);
        car.mesh.sirenR.material.color.setHex(flash ? 0x112255 : 0x2288ff);
      }

      // Playful bump between driven car and police car -> +1 Wanted Star!
      if (this.inCar && car !== this.inCar) {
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
        // Gently wander near home spot
        const backAng = Math.atan2(npc.homeX - npc.x, npc.homeZ - npc.z);
        const distHome = Math.hypot(npc.homeX - npc.x, npc.homeZ - npc.z);
        npc.yaw = distHome > 10 ? backAng : npc.yaw + (Math.random() - 0.5) * 2.2;
        npc.turnTimer = 2.2 + Math.random() * 2.5;
      }

      npc.x += Math.sin(npc.yaw) * npc.speed * dt;
      npc.z += Math.cos(npc.yaw) * npc.speed * dt;

      // Hop physics
      if (npc.y > 0 || npc.vy > 0) {
        npc.vy -= 22 * dt;
        npc.y = Math.max(0, npc.y + npc.vy * dt);
        if (npc.y === 0) npc.vy = 0;
      }

      // Player/car bump interaction
      const pd = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
      const bumpR = this.inCar ? 2.8 : 1.4;
      if (pd < bumpR && npc.y < 0.2) {
        npc.vy = 7.5;
        const away = Math.atan2(npc.x - this.player.x, npc.z - this.player.z);
        npc.x += Math.sin(away) * 1.1;
        npc.z += Math.cos(away) * 1.1;
        npc.yaw = away;
        this._showNpcBubble(npc, npc.line);
        audio.play('pop');
        if (this.inCar && Math.abs(this.inCar.speed) > 8) this._triggerWanted();
      }

      // Speech bubble lifetime
      if (npc.bubble) {
        npc.bubbleTimer -= dt;
        if (npc.bubbleTimer <= 0) {
          npc.mesh.root.remove(npc.bubble);
          npc.bubble = null;
        }
      }

      // Animate NPC mesh
      npc.walkPhase += dt * 7;
      const s = Math.sin(npc.walkPhase) * 0.55;
      npc.mesh.root.position.set(npc.x, npc.y, npc.z);
      npc.mesh.root.rotation.y = npc.yaw;
      npc.mesh.legL.rotation.x = s;
      npc.mesh.legR.rotation.x = -s;
      npc.mesh.armL.rotation.x = -s * 0.7;
      npc.mesh.armR.rotation.x = s * 0.7;
    }

    // 4. Prizes: animate beacons + lock state + check 3D pickup!
    this.prizes.forEach((p, i) => {
      const pm = this.prizeMeshes[i];
      if (!pm) return;
      pm.group.visible = !p.collected;
      if (!p.collected) {
        const unlocked = isPrizeUnlocked(p, this.prizes);
        pm.label.visible = unlocked;
        if (pm.lockedLabel) pm.lockedLabel.visible = !unlocked;
        pm.beam.material.opacity = unlocked ? 0.24 : 0.06;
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

    // 5. Wanted stars decay & sky/ocean ambiance
    this.wanted = stepWanted(this.wanted, dt);
    if (this.sirenCooldown > 0) this.sirenCooldown -= dt;
    if (this.sunGroup) this.sunGroup.rotation.z = this.elapsed * 0.25;
    if (this.ocean) this.ocean.position.y = -0.05 + Math.sin(this.elapsed * 2) * 0.08;
    for (const c of this.clouds) {
      c.position.x += dt * 1.2;
      if (c.position.x > 130) c.position.x = -130;
    }

    // 6. Third-person GTA camera follow (follows player up the hotel ramps!)
    const camDist = this.inCar ? 13.5 : 8.5;
    const camTargetY = this.inCar ? 2.2 : 2.3 + this.player.y;
    const desiredX = this.player.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;
    const desiredY = camTargetY + Math.sin(this.cameraPitch) * camDist;
    const desiredZ = this.player.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;
    this.camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, dt * 8));
    this.camera.lookAt(this.player.x, camTargetY, this.player.z);

    // 7. Throttled HUD & minimap refresh (~12 fps for text, every frame for minimap)
    this.hudTick += dt;
    if (this.hudTick >= 0.12) {
      this.hudTick = 0;
      this._emitHud();
    }
    this._drawMinimap();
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
    const nearCar = this.inCar ? null : findNearestCar(this.player.x, this.player.z, this.cars);
    this.cb.onHud?.({
      collected: this.prizes.filter((p) => p.collected).length,
      total: this.prizes.length,
      wanted: this.wanted.stars,
      inCar: this.inCar ? this.inCar.name : null,
      nearCar: nearCar ? nearCar.name : null,
      speedKmh: this.inCar ? Math.round(Math.abs(this.inCar.speed) * 3.6) : 0,
      hints: getPrizeHints(this.player.x, this.player.z, this.prizes),
    });
  }

  /** Draw the GTA-style kid-crayon radar minimap in the bottom-left corner. */
  _drawMinimap() {
    const g = this.minimapCtx;
    if (!g) return;
    const W = this.minimap.width;
    const H = this.minimap.height;
    const scale = W / 215; // fits -105..110
    const mx = (wx) => W / 2 + wx * scale;
    const mz = (wz) => H / 2 + wz * scale;

    g.clearRect(0, 0, W, H);
    // Grass
    g.fillStyle = '#9be077';
    g.fillRect(0, 0, W, H);
    // Beach & Ocean
    g.fillStyle = '#ffe28a';
    g.fillRect(mx(66), 0, W - mx(66), H);
    g.fillStyle = '#56ccf2';
    g.fillRect(mx(93), 0, W - mx(93), H);
    // Pier
    g.fillStyle = '#d49a6a';
    g.fillRect(mx(90), mz(-4.5), 16 * scale, 9 * scale);

    // Roads
    g.fillStyle = '#6b6770';
    for (const rx of WORLD.roadsX) g.fillRect(mx(rx - 7), 0, 14 * scale, H);
    for (const rz of WORLD.roadsZ) g.fillRect(0, mz(rz - 7), mx(66), 14 * scale);

    // Buildings
    g.strokeStyle = '#26221f';
    g.lineWidth = 1.5;
    for (const b of BUILDINGS) {
      g.fillStyle = b.color;
      const x = mx(b.x - b.w / 2);
      const z = mz(b.z - b.d / 2);
      g.fillRect(x, z, b.w * scale, b.d * scale);
      g.strokeRect(x, z, b.w * scale, b.d * scale);
    }

    // Cars (small dots)
    for (const c of this.cars) {
      g.fillStyle = c.police ? '#2288ff' : '#ffffff';
      g.beginPath();
      g.arc(mx(c.x), mz(c.z), 3.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Uncollected Prizes — bright pulsing golden stars!
    const pulse = 5.5 + Math.sin(this.elapsed * 6) * 1.8;
    for (const p of this.prizes) {
      if (p.collected) continue;
      const px = mx(p.x), pz = mz(p.z);
      g.fillStyle = p.beaconColor;
      g.beginPath();
      g.arc(px, pz, pulse, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#26221f';
      g.lineWidth = 2;
      g.stroke();
    }

    // Player arrow
    const px = mx(this.player.x);
    const pz = mz(this.player.z);
    g.save();
    g.translate(px, pz);
    // Player yaw=0 faces +Z (down on minimap)
    g.rotate(-this.player.yaw);
    g.fillStyle = '#e5322d';
    g.strokeStyle = '#26221f';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 7);
    g.lineTo(-5, -5);
    g.lineTo(5, -5);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  _render() {
    this.renderer.render(this.scene, this.camera);
  }
}
