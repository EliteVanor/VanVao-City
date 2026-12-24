// V_81: runs the countryside (rules: world3d-animals-logic.js). Five draws when you are there, none when you are not.
import * as THREE from '../vendor/three.module.min.js';
import * as audio from './audio.js?v=104';
import { setPlayerAccessory3D, crayonTexture, crayonMat } from './world3d-art.js?v=104';
import { earnCash, isWaterPoint } from './world3d-logic.js?v=104';
import { saveJSON } from './storage.js?v=104';
import {
  DUCKS, FLOCKS, duckAt, onDuckRoad, stepYield, BUFFALO, stepBuffalo, buffaloLost, MONKEY, newMonkey, stepMonkey,
} from './world3d-animals-logic.js?v=104';

const SHOW_M = 130;
const M = new THREE.Matrix4();
const L = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const AT = new THREE.Vector3();
const SIZE = new THREE.Vector3(1, 1, 1);
const C = new THREE.Color();

const ball = (r, sx, sy, sz, x, y, z) => new THREE.SphereGeometry(r, 9, 7).scale(sx, sy, sz).translate(x, y, z);
const block = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** One geometry from [geometry, colour] parts, with the colours in the vertices. */
function paint(parts) {
  const pos = [];
  const nor = [];
  const uv = [];
  const col = [];
  for (const [geo, color] of parts) {
    const g = geo.toNonIndexed();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    uv.push(...g.attributes.uv.array);
    C.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(C.r, C.g, C.b);
    geo.dispose();
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// Every animal looks along +z and stands on y = 0.
const duckGeometry = () => paint([
  [ball(0.3, 0.8, 0.72, 1.25, 0, 0.33, 0), '#ffffff'],
  [new THREE.ConeGeometry(0.13, 0.3, 6).rotateX(-0.9).translate(0, 0.46, -0.38), '#f1ead8'],
  [ball(0.13, 0.9, 1.5, 0.9, 0, 0.55, 0.26), '#ffffff'],
  [ball(0.17, 1, 1, 1, 0, 0.74, 0.28), '#ffffff'],
  [block(0.13, 0.05, 0.2, 0, 0.71, 0.48), '#ff944d'],
  [block(0.05, 0.05, 0.05, -0.1, 0.8, 0.39), '#26221f'],
  [block(0.05, 0.05, 0.05, 0.1, 0.8, 0.39), '#26221f'],
  [block(0.09, 0.1, 0.16, -0.1, 0.05, 0.05), '#ff944d'],
  [block(0.09, 0.1, 0.16, 0.1, 0.05, 0.05), '#ff944d'],
]);
const buffaloGeometry = () => paint([
  [ball(0.8, 0.82, 0.78, 1.45, 0, 1.18, 0), '#6d6570'],
  [ball(0.42, 0.95, 0.95, 1.2, 0, 1.36, 1.32), '#6d6570'],
  [ball(0.25, 1.1, 0.8, 1, 0, 1.2, 1.76), '#a8939a'],
  [new THREE.TorusGeometry(0.52, 0.085, 6, 12, Math.PI * 1.05).rotateZ(-0.08).rotateX(-0.5).translate(0, 1.56, 1.2), '#2b2430'],
  [block(0.36, 0.1, 0.2, -0.5, 1.46, 1.16), '#5a535e'],
  [block(0.36, 0.1, 0.2, 0.5, 1.46, 1.16), '#5a535e'],
  [block(0.08, 0.1, 0.06, -0.24, 1.5, 1.72), '#17131a'],
  [block(0.08, 0.1, 0.06, 0.24, 1.5, 1.72), '#17131a'],
  [block(0.07, 0.75, 0.07, 0, 1.05, -1.2), '#4c4650'],
  [block(1.02, 0.09, 0.8, 0, 1.79, -0.1), '#e5322d'], // a red cloth to sit on
]);
const buffaloLegGeometry = () => paint([
  [block(0.28, 0.72, 0.3, 0, -0.36, 0), '#5a535e'],
  [block(0.3, 0.12, 0.33, 0, -0.68, 0.01), '#2b2430'],
]);
const monkeyGeometry = () => paint([
  [ball(0.3, 0.9, 1.15, 0.8, 0, 0.55, 0), '#a0703c'],
  [ball(0.19, 1, 1.2, 0.5, 0, 0.53, 0.17), '#f2d2a4'],
  [ball(0.27, 1, 0.95, 0.95, 0, 1.06, 0.04), '#a0703c'],
  [ball(0.19, 1, 0.85, 0.6, 0, 1.02, 0.2), '#f2d2a4'],
  [ball(0.1, 0.5, 1, 1, -0.28, 1.08, 0.02), '#f2d2a4'],
  [ball(0.1, 0.5, 1, 1, 0.28, 1.08, 0.02), '#f2d2a4'],
  [block(0.05, 0.07, 0.04, -0.08, 1.09, 0.32), '#26221f'],
  [block(0.05, 0.07, 0.04, 0.08, 1.09, 0.32), '#26221f'],
  [block(0.1, 0.46, 0.1, -0.3, 0.62, 0.08), '#8a5d30'],
  [block(0.1, 0.46, 0.1, 0.3, 0.62, 0.08), '#8a5d30'],
  [block(0.13, 0.3, 0.16, -0.14, 0.15, 0.03), '#8a5d30'],
  [block(0.13, 0.3, 0.16, 0.14, 0.15, 0.03), '#8a5d30'],
  [new THREE.TorusGeometry(0.28, 0.045, 5, 10, Math.PI * 1.4).rotateY(Math.PI / 2).translate(0, 0.62, -0.42), '#8a5d30'],
]);
const riceGeometry = () => paint([
  [new THREE.ConeGeometry(0.09, 0.75, 4).rotateZ(0.2).translate(-0.08, 0.36, 0), '#6fbf4a'],
  [new THREE.ConeGeometry(0.09, 0.85, 4).translate(0, 0.42, 0.05), '#8fd05c'],
  [new THREE.ConeGeometry(0.09, 0.7, 4).rotateZ(-0.24).translate(0.09, 0.34, 0), '#a3d85f'],
]);

const LEGS = [[-0.42, 0.78], [0.42, 0.78], [-0.42, -0.72], [0.42, -0.72]];
const RICE = { x: -74, z: 299, cols: 16, rows: 14, dx: 1.35, dz: 1.6 };

export class Countryside {
  constructor(world) {
    this.w = world;
    this.root = new THREE.Group();
    this.root.name = 'countryside';
    this.mat = new THREE.MeshToonMaterial({ map: crayonTexture('#f6f4ee', 3, { border: false }), vertexColors: true });
    this.flocks = FLOCKS.map((f) => {
      const mesh = this._instances(duckGeometry(), DUCKS.perFlock);
      for (let i = 0; i < DUCKS.perFlock; i++) mesh.setColorAt(i, C.set(i ? '#ffe14d' : '#ffffff'));
      return { f, mesh, yield: { t: 0, scared: false }, fright: 0 };
    });
    this.field = new THREE.Group();
    this.root.add(this.field);
    this.herd = BUFFALO.homes.map(([x, z], i) => ({ x, z, yaw: i * 2, tx: x, tz: z, wait: 3 + i * 4, moving: false, step: 0 }));
    this.bodies = this._instances(buffaloGeometry(), this.herd.length, this.field, true);
    this.legs = this._instances(buffaloLegGeometry(), this.herd.length * 4, this.field);
    this.monkey = newMonkey();
    this.monkeyMesh = new THREE.Mesh(monkeyGeometry(), this.mat);
    this.monkeyMesh.castShadow = true;
    this.hatSlot = new THREE.Group();
    this.hatSlot.position.set(0, 1.05, 0.02);
    this.hatSlot.scale.setScalar(0.62);
    this.monkeyMesh.add(this.hatSlot);
    this.field.add(this.monkeyMesh);
    this.field.add(this._rice());
    this.rider = -1; // the buffalo under the player
    this.stolen = false;
    world.exteriorGroup.add(this.root);
  }

  _instances(geo, n, parent = this.root, shadow = false) {
    const mesh = new THREE.InstancedMesh(geo, this.mat, n);
    mesh.frustumCulled = false; // shown only near the player
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  }

  _rice() {
    const g = new THREE.Group();
    const { x, z, cols, rows, dx, dz } = RICE;
    const mud = new THREE.Mesh(new THREE.PlaneGeometry(cols * dx + 1.5, rows * dz + 1.5).rotateX(-Math.PI / 2), crayonMat('#8c7a4e', 81));
    mud.position.set(x, 0.16, z);
    const rice = this._instances(riceGeometry(), cols * rows, g);
    for (let i = 0; i < cols * rows; i++) {
      const [c, r] = [i % cols, Math.floor(i / cols)];
      Q.setFromAxisAngle(AT.set(0, 1, 0), i * 1.7);
      M.compose(AT.set(x + (c - (cols - 1) / 2) * dx + Math.sin(i * 5.1) * 0.18, 0.15, z + (r - (rows - 1) / 2) * dz), Q, SIZE.setScalar(0.85 + (i % 5) * 0.08));
      rice.setMatrixAt(i, M);
    }
    SIZE.setScalar(1);
    g.add(mud);
    return g;
  }

  get mounted() { return this.rider >= 0; }

  // ---------- what the F key and the HUD ask ----------

  _nearBuffalo() {
    const p = this.w.player;
    if ((p.y || 0) > 1.2 || p.swimming || p.parachute) return -1;
    return this.herd.findIndex((b) => Math.hypot(b.x - p.x, b.z - p.z) <= BUFFALO.rideM);
  }

  hud() {
    if (this.mounted) return { off: true };
    return this._nearBuffalo() >= 0 ? { on: true } : null;
  }

  /** F: get on, or off. Returns true when it did something. */
  act() {
    const w = this.w;
    if (this.mounted) { this.dismount(); w._emitHud(); return true; }
    const i = this._nearBuffalo();
    if (i < 0) return false;
    if (w.fishingState.phase !== 'idle') w.cancelFishing({ silent: true });
    this.rider = i;
    audio.play('moo');
    w.cb.onToast?.('🐃 Nghé ọ! Đi dạo một vòng nào.');
    w._emitHud();
    return true;
  }

  dismount() {
    if (!this.mounted) return;
    const b = this.herd[this.rider];
    this.rider = -1;
    Object.assign(b, { wait: 6, tx: b.x, tz: b.z, moving: false });
  }

  // ---------- per frame ----------

  step(dt) {
    const w = this.w;
    this._ducks(dt);
    const p = w.getWorldAnchorPos();
    const seen = (x, z) => !w.activeDoorBuilding && Math.hypot(p.x - x, p.z - z) < SHOW_M;
    this.herd.forEach((b, i) => { // left far away: home again once nobody is near it
      if (i === this.rider || !buffaloLost(b) || seen(b.x, b.z)) return;
      const [x, z] = BUFFALO.homes[i];
      Object.assign(b, { x, z, tx: x, tz: z });
    });
    const near = seen(-60, 299) || this.mounted || this.herd.some((b) => seen(b.x, b.z));
    if (this.field.visible !== near) this.field.visible = near;
    this._herd(dt);
    if (near || this.monkey.mode !== 'home') this._monkey(dt);
  }

  _ducks(dt) {
    const w = this.w;
    const t = w.elapsed + (w._lightOffset || 0); // the host's clock, like the traffic lights
    const p = w.getWorldAnchorPos();
    const car = w.inCar && w.inCar.kind !== 'boat' && (w.inCar.y || 0) < 2 ? w.inCar : null;
    for (const k of this.flocks) {
      const show = !w.activeDoorBuilding && Math.hypot(p.x - k.f.roadX, p.z - k.f.a[1]) < SHOW_M;
      k.mesh.visible = show;
      k.fright = Math.max(0, k.fright - dt);
      let crossing = false;
      let nearCar = Infinity;
      const jump = k.fright > 0 ? Math.abs(Math.sin(k.fright * 9)) * 0.7 : 0;
      for (let i = 0; i < DUCKS.perFlock; i++) {
        const d = duckAt(k.f, i, t);
        if (d.walking && onDuckRoad(k.f, d.x)) {
          crossing = true;
          w._crossers?.push(d); // every driver brakes for them
          if (car) nearCar = Math.min(nearCar, Math.hypot(car.x - d.x, car.z - d.z));
        }
        if (!show) continue;
        const side = k.fright > 0 ? (i % 2 ? 1 : -1) * Math.sin((k.fright / DUCKS.frightS) * Math.PI) * 1.6 : 0;
        const ground = isWaterPoint(d.x, d.z) ? -0.12 : onDuckRoad(k.f, d.x) ? 0.07 : 0.15; // some of them swim
        const y = ground + jump + (d.walking ? Math.abs(Math.sin(t * 9 + i)) * 0.05 : 0);
        Q.setFromEuler(E.set(0, d.yaw, d.walking ? Math.sin(t * 9 + i) * 0.13 : 0));
        k.mesh.setMatrixAt(i, M.compose(AT.set(d.x, y, d.z + side), Q, SIZE.setScalar(i ? 0.62 : 1.15)));
      }
      if (show) k.mesh.instanceMatrix.needsUpdate = true;
      const scared = nearCar < DUCKS.frightM && Math.abs(car?.speed || 0) > DUCKS.frightMps;
      if (scared && k.fright <= 0) { k.fright = DUCKS.frightS; audio.play('quack'); w.cb.onToast?.('🦆 Cạp cạp cạp! Từ từ thôi bác tài!'); }
      const waiting = Boolean(car) && Math.abs(car.speed || 0) < 1 && nearCar < DUCKS.nearM;
      const out = stepYield(k.yield, { crossing, waiting, scared }, dt);
      k.yield = out.st;
      if (out.thanks) this._thanks();
    }
    SIZE.setScalar(1);
  }

  _thanks() {
    const w = this.w;
    w.cash = earnCash(w.cash, DUCKS.cash);
    saveJSON('w3d-cash', w.cash);
    w.note('ducks');
    audio.play('quack');
    w.cb.onToast?.(`🦆 Đàn vịt qua đường an toàn, cảm ơn bác tài! +💵 ${DUCKS.cash}`);
    w._emitHud();
  }

  _herd(dt) {
    const w = this.w;
    if (this.mounted) this._ride();
    if (!this.field.visible) return;
    this.herd.forEach((b, i) => {
      const ridden = i === this.rider;
      // One left outside the field stays there and waits until nobody is around.
      if (!ridden && !buffaloLost(b)) Object.assign(b, stepBuffalo(b, dt));
      if (b.moving) b.step += dt * (ridden ? 11 : 4.5);
      const base = ridden ? w.player.y || 0 : 0.14;
      Q.setFromEuler(E.set(!ridden && b.wait > 0 ? 0.07 : 0, b.yaw, 0));
      M.compose(AT.set(b.x, base + (b.moving ? Math.abs(Math.sin(b.step)) * 0.05 : 0), b.z), Q, SIZE);
      this.bodies.setMatrixAt(i, M);
      LEGS.forEach(([x, z], k) => {
        L.makeRotationX(b.moving ? Math.sin(b.step + (k === 1 || k === 2 ? Math.PI : 0)) * 0.45 : 0).setPosition(x, 0.72, z);
        this.legs.setMatrixAt(i * 4 + k, L.premultiply(M));
      });
    });
    this.bodies.instanceMatrix.needsUpdate = true;
    this.legs.instanceMatrix.needsUpdate = true;
  }

  _ride() {
    const w = this.w;
    const p = w.player;
    if (w.inCar || w.ridingCar || w.ridingPeerId || w.activeRide || w.activeDoorBuilding || w.roomSeat || p.swimming || p.parachute || w.combat?.dead) { this.dismount(); return; }
    const b = this.herd[this.rider];
    const moved = Math.hypot(p.x - b.x, p.z - b.z);
    if (moved > 0.001 && moved < 3) w.note('buffalo', moved);
    Object.assign(b, { x: p.x, z: p.z, yaw: p.yaw, moving: Boolean(p.moving) });
    const m = w.playerMesh;
    if (!m) return;
    m.root.position.y = (p.y || 0) + 1.2;
    m.legL.rotation.x = -1.15;
    m.legR.rotation.x = -1.15;
    m.body.position.y = p.moving ? Math.abs(Math.sin(b.step)) * 0.05 : 0;
  }

  _monkey(dt) {
    const w = this.w;
    if (this.monkey.mode === 'run' && !this.stolen) this.monkey = { ...this.monkey, mode: 'back', cool: MONKEY.coolS }; // the player put on another hat
    const foot = !w.inCar && !w.ridingCar && !w.ridingPeerId && !w.activeDoorBuilding && !w.activeRide && !this.mounted && !w.combat?.dead && (w.player.y || 0) < 1.5;
    const { m, event } = stepMonkey(this.monkey, { x: w.player.x, z: w.player.z, foot: foot && !w.photoMode, hat: MONKEY.hats.has(w.accessory), calm: w.comfort.calm }, dt);
    this.monkey = m;
    if (event) this._monkeyTells(event);
    const run = m.mode !== 'home';
    this.monkeyMesh.position.set(m.x, 0.14 + (run ? Math.abs(Math.sin(w.elapsed * 13)) * 0.35 : Math.max(0, Math.sin(w.elapsed * 2.2) - 0.7) * 0.6), m.z);
    this.monkeyMesh.rotation.set(run ? 0.35 : 0, m.yaw, 0);
  }

  _monkeyTells(event) {
    const w = this.w;
    if (event === 'steal') {
      // Only the look changes: the saved hat stays the player's, whatever happens to the page.
      this.stolen = true;
      setPlayerAccessory3D({ accessorySlot: this.hatSlot }, w.accessory);
      setPlayerAccessory3D(w.playerMesh, 'none');
      audio.play('petHappy');
      w.cb.onToast?.(w._ctl('🐒 Khỉ giật nón của bạn rồi! Giữ Shift chạy theo!', '🐒 Khỉ giật nón của bạn rồi! Đẩy hết cần chạy theo!'));
    } else if (event === 'beg') {
      w.cb.onToast?.('🐒 Khỉ nhìn đầu bạn, lắc đầu: "Không có nón hả?"');
      return;
    } else {
      this.giveBack();
      if (event === 'caught') {
        w.cash = earnCash(w.cash, MONKEY.cash);
        saveJSON('w3d-cash', w.cash);
        w.note('monkey');
        audio.play('pickup');
      }
      w.cb.onToast?.(event === 'caught' ? `🐒 Bắt được rồi! Khỉ trả nón, tặng thêm 💵 ${MONKEY.cash}.` : '🐒 Khỉ chán rồi, ném trả bạn cái nón.');
    }
    w._emitHud();
  }

  giveBack() {
    if (!this.stolen) return;
    this.stolen = false;
    setPlayerAccessory3D({ accessorySlot: this.hatSlot }, 'none');
    setPlayerAccessory3D(this.w.playerMesh, this.w.accessory);
  }
}
