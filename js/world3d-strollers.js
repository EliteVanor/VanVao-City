// V_113: draws the people of a festival (rules: world3d-strollers-logic.js): one instanced mesh for each look, no
// lights, no skeletons, no shadows. They are paper: nobody can hit or push them, they step aside and run from a shot.
import * as THREE from '../vendor/three.module.min.js';
import { mergeWork } from './world3d-kit.js?v=122';
import { STROLL, leaveSeats, linkSpots, scare, startStrollers, stepStroller, strollPose, takeSeats } from './world3d-strollers-logic.js?v=122';
import { STROLLER_LOOKS } from './world3d-strollers-build.js?v=122';

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const AT = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const POSE = {};
const HOW = { cheer: false, calm: false };

export class Strollers {
  /** `looks`: a key of STROLLER_LOOKS. `crowd`: { n, floor, seeM, box, spots, solids, seats }. `solids`: of the place itself. */
  constructor(world, looks, crowd, solids) {
    this.w = world;
    this.looks = looks;
    this.crowd = crowd;
    this.you = { x: 0, z: 0, r: 0 };
    this.where = { links: null, solids: [...solids, ...crowd.solids], box: crowd.box, you: null, cam: null, show: null };
    this.clear();
  }

  clear() { this.meshes = []; this.list = []; this.show = null; this.cheerT = 0; }

  /** The meshes, a little each frame: the place that owns them adds and disposes them. */
  * build() {
    const all = STROLLER_LOOKS.get(this.looks);
    const { n, spots } = this.crowd;
    this.where.links ||= linkSpots(spots, this.where.solids);
    yield;
    const list = startStrollers(this.w._isMobile ? n.phone : n.laptop, this.where.links);
    const meshes = [];
    for (let i = 0; i < all.length; i++) {
      const { geometry } = yield* mergeWork(all[i](), { outlines: false });
      const count = list.filter((_, k) => k % all.length === i).length;
      const m = new THREE.InstancedMesh(geometry, new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }), count);
      m.name = 'strollers';
      m.frustumCulled = false;
      for (let k = 0; k < count; k++) m.setColorAt(k, new THREE.Color('#ffffff')); // the same shader as the umbrellas
      m.visible = false;
      meshes.push(m);
      yield;
    }
    this.list = list;
    this.meshes = meshes;
    return meshes;
  }

  /** Somebody performs at `at` ({x, z}) or stops (null). `good`: they liked it. */
  watch(at, good = false) {
    if (at && !this.show) takeSeats(this.list, this.crowd.seats, this.where);
    if (!at && this.show) { if (good) this.cheerT = STROLL.cheerS; else leaveSeats(this.list); }
    this.show = at;
  }

  cheer() { this.cheerT = STROLL.cheerS; }

  scare(o, m) { scare(this.list, o, m); }

  step(dt, far) {
    if (!this.meshes.length) return;
    const { w, where, you } = this;
    const on = far < this.crowd.seeM;
    for (const m of this.meshes) m.visible = on;
    if (!on) return;
    if (this.cheerT > 0 && (this.cheerT -= dt) <= 0 && !this.show) leaveSeats(this.list);
    const v = w.inCar || w.ridingCar;
    const at = v || w.player;
    where.you = null;
    if (!w.activeDoorBuilding && (at.y || 0) < 2) { you.x = at.x; you.z = at.z; you.r = v ? STROLL.carM : STROLL.footM; where.you = you; }
    const eye = w.camera.position;
    where.cam = eye.y < 3.4 ? eye : null;
    where.show = this.show;
    HOW.calm = Boolean(w._reducedMotion);
    const { meshes, list } = this;
    const { floor } = this.crowd;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      stepStroller(s, dt, where);
      HOW.cheer = this.cheerT > 0 && Boolean(s.seat);
      const { up, lean } = strollPose(s, w.elapsed, HOW, POSE);
      const m = meshes[i % meshes.length];
      E.set(0, s.yaw, lean);
      m.setMatrixAt((i / meshes.length) | 0, M.compose(AT.set(s.x, floor + up, s.z), Q.setFromEuler(E), ONE));
    }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  }
}
