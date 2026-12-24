// V_101: the shooting stall of a fair, on the square near the start. Rules: world3d-range-logic.js.
// F puts you behind the counter in first person with a cork gun. Mouse, touch and controller fire through
// combat.setTrigger, the crosshair is the one of the guns, and the stars go through challenges.award().
import * as THREE from '../vendor/three.module.min.js';
import {
  RANGE, STALL, TARGETS, aimAt, leftS, shootRange, stallSolids, standing, startRange, stepRange, toStall, toWorld, turnIn,
} from './world3d-range-logic.js?v=112';
import { CHALLENGE_BY_ID } from './world3d-challenge-logic.js?v=112';
import { INK_LINE_MAT, getKitMat, getSignMat } from './world3d-art.js?v=112';
import { freezeStatic } from './world3d-batch.js?v=112';
import { mergePieces } from './world3d-kit.js?v=112';
import * as audio from './audio.js?v=112';

const RED = '#e2414d';
const CREAM = '#fff3dc';
const M = new THREE.Matrix4();
const TIP = new THREE.Quaternion();
const SIDE = new THREE.Vector3(1, 0, 0);
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const AT = new THREE.Vector3();
const SIZE = new THREE.Vector3(1, 1, 1);
const DIR = new THREE.Vector3();
const HOLD = new THREE.Vector3(0.32, -0.34, -1.1); // the cork gun, seen from the eye
const MARK_S = 0.22;
/** Cans that stand there while nobody plays. */
const SHOW = RANGE.shelves.flatMap((_, row) => [-2.4, -1.2, 0, 1.2, 2.4].map((x) => ({ kind: 'can', row, x: x + (row % 2 ? 0.6 : 0) - 0.3, dir: 0, hitAt: -1, age: 1 })));

/** The stall in kit pieces, stall space (see the logic file). */
export function stallPieces() {
  const p = [];
  const steps = ['#ffb347', '#3fb8af', '#7a6bd8'];
  RANGE.shelves.forEach(({ y, z }, i) => {
    const low = i ? RANGE.shelves[i - 1].y - 0.4 : 0;
    p.push(['b', 0, (y + low) / 2, z - 0.42, 7.4, y - low, 0.12, steps[i]]);
    p.push(['b', 0, y - 0.05, z - 0.5, 7.5, 0.12, 0.16, CREAM]);
    p.push(['b', 0, y - 0.03, z + 0.1, 7.4, 0.06, 0.9, '#6b4a33']);
  });
  p.push(['b', 0, 2.5, 10.2, 8.2, 5, 0.2, '#2c3e73']);
  for (const [x, y] of [[-3.2, 4.2], [-1.4, 4.45], [0.7, 4.25], [2.6, 4.5]]) p.push(['s', x, y, 10.05, 0.42, 0.42, 0.1, '#ffe27a']);
  for (const side of [-1, 1]) {
    p.push(['b', side * STALL.w, 2.45, 1.3, 0.24, 4.9, 0.24, RED], ['b', side * STALL.w, 2.5, 10.2, 0.24, 5, 0.24, RED]);
    p.push(['b', side * STALL.w, 0.6, 5.8, 0.14, 1.2, 8.8, CREAM], ['b', side * STALL.w, 1.24, 5.8, 0.22, 0.1, 8.9, RED]);
  }
  for (let i = 0; i < 9; i++) p.push(['b', -4 + i, 5.05, 5.7, 1, 0.14, 9.4, i % 2 ? CREAM : RED]);
  for (let i = 0; i < 9; i++) p.push(['b', -4 + i, 4.78, 1, 0.98, 0.42, 0.1, i % 2 ? RED : CREAM]);
  p.push(['b', 0, 0.48, 1.35, 7, 0.96, 0.6, RED], ['b', 0, 1, 1.32, 7.2, 0.1, 0.8, CREAM]);
  for (let i = 0; i < 7; i++) p.push(['b', -3 + i, 0.5, 1.03, 0.4, 0.7, 0.04, CREAM]);
  // Prizes on both ends of the counter: cats of plush.
  for (const [x, fur, s] of [[-3.1, '#ff9ed8', 1], [-2.62, '#8cd6ff', 0.8], [3.1, '#ffd45e', 1], [2.62, '#a5e88f', 0.8]]) {
    p.push(['c', x, 1.05 + 0.17 * s, 1.35, 0.34 * s, 0.34 * s, 0.3 * s, fur], ['b', x, 1.05 + 0.46 * s, 1.35, 0.32 * s, 0.26 * s, 0.26 * s, fur]);
    for (const e of [-1, 1]) p.push(['k', x + e * 0.1 * s, 1.05 + 0.64 * s, 1.35, 0.12 * s, 0.14 * s, 0.1 * s, fur], ['b', x + e * 0.07 * s, 1.05 + 0.48 * s, 1.35 - 0.135 * s, 0.04 * s, 0.05 * s, 0.01, '#26221f']);
  }
  return p;
}

/** One target, feet at y = 0, the face to the player (-z). */
export const TARGET_PIECES = {
  can: [['c', 0, 0.36, 0, 0.56, 0.72, 0.56, RED], ['c', 0, 0.36, 0, 0.575, 0.26, 0.575, CREAM], ['c', 0, 0.72, 0, 0.5, 0.05, 0.5, '#b9c0c9'], ['c', 0, 0.02, 0, 0.5, 0.05, 0.5, '#8f97a1'], ['s', 0, 0.36, -0.28, 0.2, 0.2, 0.05, '#ffb21a']],
  fish: [['co', 0, 0.36, 0, 0.62, 0.5, 0.16, '#3aa7ff'], ['co', 0.02, 0.3, -0.02, 0.42, 0.26, 0.16, '#bfe6ff'], ['b', -0.36, 0.36, 0, 0.16, 0.42, 0.1, '#1f7fd1'], ['co', 0.17, 0.43, -0.09, 0.11, 0.11, 0.03, '#ffffff'], ['co', 0.185, 0.43, -0.11, 0.05, 0.05, 0.03, '#26221f'], ['b', 0, 0.05, 0.03, 0.05, 0.16, 0.05, '#6b4a33']],
  gold: [['s', 0, 0.24, 0, 0.5, 0.5, 0.12, '#ffd21f'], ['s', 0, 0.24, -0.03, 0.28, 0.28, 0.1, '#fff6b8'], ['b', 0, 0.02, 0.03, 0.05, 0.16, 0.05, '#6b4a33']],
  kitten: [
    ['b', 0, 0.42, 0, 0.56, 0.44, 0.34, '#ff9d4d'], ['b', 0, 0.1, 0.02, 0.4, 0.24, 0.26, '#ff9d4d'], ['b', 0, 0.33, -0.18, 0.26, 0.16, 0.04, CREAM],
    ['k', -0.18, 0.72, 0, 0.2, 0.2, 0.16, '#ff9d4d'], ['k', 0.18, 0.72, 0, 0.2, 0.2, 0.16, '#ff9d4d'],
    ['b', -0.13, 0.48, -0.18, 0.07, 0.1, 0.03, '#26221f'], ['b', 0.13, 0.48, -0.18, 0.07, 0.1, 0.03, '#26221f'], ['b', 0, 0.38, -0.21, 0.07, 0.05, 0.03, '#ff6b8a'],
    ['b', -0.24, 0.16, -0.2, 0.13, 0.2, 0.1, CREAM], ['b', 0.24, 0.16, -0.2, 0.13, 0.2, 0.1, CREAM],
  ],
};

/** The cork gun, muzzle to -z. */
const GUN_PIECES = [
  ['b', 0, 0, -0.05, 0.075, 0.09, 0.62, '#8f5d38'], ['b', 0, 0.045, -0.3, 0.045, 0.045, 0.62, '#5a6270'], ['b', 0, -0.07, 0.28, 0.07, 0.17, 0.24, '#7a4c2c'],
  ['b', 0, -0.09, 0.06, 0.04, 0.09, 0.05, '#26221f'], ['b', 0, 0.045, -0.62, 0.06, 0.06, 0.06, '#e8c48a'],
];

export class FairRange {
  constructor(world) {
    this.w = world;
    this.st = null;
    this.over = false; // something is under the crosshair
    this.markT = 0;
    this.markWas = '';
    this.back = 0; // how far the gun is pushed back
    this.wasMode = null;
    this.shown = '';
    world._propItems.push(...stallSolids());

    // The house never moves: the city's batch takes it in.
    const { geometry, edges } = mergePieces(stallPieces(), { outlines: true, minOutline: world._isMobile ? 0.6 : 0.35 });
    const house = new THREE.Mesh(geometry, getKitMat());
    house.castShadow = house.receiveShadow = true;
    const ink = new THREE.LineSegments(edges, INK_LINE_MAT);
    ink.userData.ink = true;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.1, 0.14), getSignMat('🎯 BẮN LON TRÚNG QUÀ', '#ffe14d', '#b3121f'));
    sign.position.set(0, 5.7, 1.1);
    this.house = new THREE.Group();
    this.house.name = 'fair-stall';
    this.house.add(house, ink, sign);
    this.house.position.set(STALL.x, 0, STALL.z);
    this.house.rotation.y = STALL.yaw;
    freezeStatic(this.house);
    world.exteriorGroup.add(this.house);

    this.root = new THREE.Group();
    this.root.name = 'fair-range';
    this.meshes = {};
    for (const kind of Object.keys(TARGETS)) {
      const mesh = new THREE.InstancedMesh(mergePieces(TARGET_PIECES[kind], { outlines: false }).geometry, new THREE.MeshBasicMaterial({ vertexColors: true }), SHOW.length);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.meshes[kind] = mesh;
      this.root.add(mesh);
    }
    this.gun = new THREE.Mesh(mergePieces(GUN_PIECES, { outlines: false }).geometry, getKitMat());
    this.gun.frustumCulled = false;
    this.gun.visible = false;
    this.root.add(this.gun);
    world.exteriorGroup.add(this.root);
    this._place(SHOW);
  }

  get on() { return Boolean(this.st); }

  /** The crosshair's mark after a shot: 'hit', 'down' or ''. */
  get mark() { return this.markT > 0 ? this.markWas : ''; }

  get chip() {
    const { st } = this;
    if (!st) return null;
    const times = 1 + Math.min(RANGE.best - 1, Math.floor(st.streak / RANGE.streak));
    return `🎯 ${st.points} điểm${times > 1 ? ` · x${times}` : ''} · ⏱️ ${leftS(st)}`;
  }

  _near(m) {
    const { w } = this;
    return !w.inCar && !w.ridingCar && !w.ridingPeerId && !w.activeDoorBuilding && !w.activeRide && !w.photoMode && !w.party.on && !w._deadLock()
      && Math.abs(w.player.y || 0) < 1.5 && Math.hypot(w.player.x - STALL.x, w.player.z - STALL.z) < m;
  }

  hud() { return this.on ? 'on' : this._near(STALL.reach) && !this.w.karaoke.open ? 'near' : null; }

  act() {
    if (this.on) { this._end(false); return true; }
    if (!this.hud()) return false;
    this._start();
    return true;
  }

  _start() {
    const { w } = this;
    if (w.combat.scoped) w.toggleScope();
    this.wasMode = w.cameraMode;
    Object.assign(w.player, { x: STALL.x, z: STALL.z, yaw: STALL.yaw });
    if (w.cameraMode !== 'firstperson') this._mode('firstperson');
    else w._requestMouseLook();
    w.cameraYaw = STALL.yaw + Math.PI;
    w.cameraPitch = -0.08; // the middle shelf
    this.st = startRange();
    this.markT = this.back = 0;
    audio.play('ding');
    w.cb.onToast?.('🎯 Bắn đổ lon và cá, sao vàng nhiều điểm nhất. Đừng bắn bé mèo!');
    w._emitHud();
  }

  _mode(mode) {
    const { w } = this;
    const was = w.cameraMode;
    w.cameraMode = mode;
    w._onCameraModeChanged(was);
    w._syncLocalPlayerVisibility();
  }

  /** `whole`: the time ran out. Leaving early pays nothing and keeps no result. */
  _end(whole) {
    const { w, st } = this;
    this.st = null;
    this.over = false;
    this.markT = 0;
    this.gun.visible = false;
    if (this.wasMode !== 'firstperson') this._mode(this.wasMode);
    this._place(SHOW);
    if (st.hits) { w.note('cans', st.hits); w.note('canStreak', st.bestStreak); }
    if (whole && st.points > 0) {
      const c = CHALLENGE_BY_ID.get(RANGE.id);
      const old = w.challenges.best.get(c.id);
      const res = w.challenges.award(c, st.points);
      w.challenges.banner(c, st.points, old, res, res.cash);
    } else if (whole) w.cb.onToast?.('🎯 Hết giờ rồi! Thử lại nha, ngắm vô giữa cái lon ấy.');
    w._emitHud();
  }

  // ---------- shots ----------

  _aim() {
    const cam = this.w.camera;
    this.eye = toStall(cam.position);
    this.dir = turnIn(cam.getWorldDirection(DIR));
    const { w } = this;
    this.help = RANGE.helpR[w.pad?.using ? 'pad' : w._coarsePointer ? 'touch' : 'mouse'];
  }

  /** From combat.setTrigger: one press, one cork. */
  fire() {
    const { w, st } = this;
    if (!st || st.t < 0.3) return; // the press that started the game is not a shot
    this._aim();
    const res = shootRange(st, this.eye, this.dir, this.help);
    if (!res) return;
    this.back = 1;
    w.kick(0.16);
    audio.play('pop');
    if (!res.hit) return;
    const u = res.hit;
    const s = RANGE.shelves[u.row];
    const at = toWorld(u.x, s.z);
    this.markT = MARK_S;
    this.markWas = u.kind === 'kitten' ? 'hit' : 'down';
    w.combat._floater(at.x, s.y + 0.8, at.z, u.kind === 'kitten' ? `🙀 ${res.points}` : `+${res.points}`, false, res.points >= 40);
    audio.play(u.kind === 'kitten' ? 'boing' : u.kind === 'gold' ? 'ding' : 'clang');
    w.buzz('bite');
  }

  // ---------- per frame ----------

  step(dt) {
    const { w, st } = this;
    const at = w.getWorldAnchorPos();
    const near = Math.hypot(at.x - STALL.x, at.z - STALL.z) < STALL.seeM;
    if (this.root.visible !== near) this.root.visible = near;
    if (!st) return;
    if (!this._near(STALL.leaveM)) { this._end(false); return; }
    this.markT = Math.max(0, this.markT - dt);
    this.back = Math.max(0, this.back - dt * 7);
    stepRange(st, dt);
    this._place(st.up);
    this._aim();
    this.over = Boolean(aimAt(st, this.eye, this.dir, this.help));
    const { chip } = this;
    if (chip !== this.shown) { this.shown = chip; w._syncFareChip(); }
    if (st.done) { this._end(true); this.shown = ''; }
  }

  _place(list) {
    for (const kind of Object.keys(this.meshes)) this.meshes[kind].count = 0;
    for (const u of list) {
      const mesh = this.meshes[u.kind];
      const s = RANGE.shelves[u.row];
      const up = standing(u);
      const p = toWorld(u.x, s.z);
      const fall = u.hitAt >= 0 ? (1 - up) * 1.3 : 0; // a hit knocks it over backwards
      Q.setFromAxisAngle(UP, STALL.yaw + (u.dir < 0 ? Math.PI : 0));
      if (fall) Q.multiply(TIP.setFromAxisAngle(SIDE, u.dir < 0 ? -fall : fall));
      mesh.setMatrixAt(mesh.count++, M.compose(AT.set(p.x, s.y - (u.hitAt >= 0 ? 0.4 : 0.85) * (1 - up), p.z), Q, SIZE));
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const kind of Object.keys(this.meshes)) this.meshes[kind].visible = this.meshes[kind].count > 0;
  }

  /** After the camera's own step: the gun hangs in front of the eye. */
  frame(cam) {
    const { gun } = this;
    if (!this.on) return;
    gun.visible = true;
    gun.quaternion.copy(cam.quaternion);
    gun.position.copy(HOLD);
    gun.position.x *= Math.min(1, cam.aspect); // an upright phone is narrow
    gun.position.z += this.back * 0.09;
    gun.position.applyQuaternion(cam.quaternion).add(cam.position);
  }
}
