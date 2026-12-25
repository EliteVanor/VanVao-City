// V_112: a festival's place, whatever the festival: nothing exists until the player comes near, then it is built a
// little every frame and shown at once; off or far away it draws nothing. Noel (world3d-festival.js) and Tết
// (world3d-tet.js) stand on this. Also the view over a music panel, which both the choir and the lion need.
import * as THREE from '../vendor/three.module.min.js';
import { INK_LINE_MAT, getKitMat } from './world3d-art.js?v=122';
import { mergeWork } from './world3d-kit.js?v=122';
import { earnCash } from './world3d-logic.js?v=122';
import { saveJSON } from './storage.js?v=122';

const BUILD_MS = 3;  // building takes this much of a frame at most
const LEAVE_M = 15;  // hidden this much farther out than shown, so it does not blink at the edge
const AT = new THREE.Vector3();
const Q = new THREE.Quaternion();
const TURN = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);

/** Warm light on the ground: one see-through sheet, no real lamp (as in the night market). `box`: [x0, x1, z0, z1]. */
export function lightPool([x0, x1, z0, z1], spots) {
  const c = document.createElement('canvas');
  c.width = (x1 - x0) * 4;
  c.height = (z1 - z0) * 4;
  const g = c.getContext('2d');
  for (const [x, z, m] of spots) {
    const [px, py, r] = [(x - x0) * 4, (z - z0) * 4, m * 4];
    const glow = g.createRadialGradient(px, py, 2, px, py, r);
    glow.addColorStop(0, 'rgba(255, 176, 84, 0.42)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, c.width, c.height);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  pool.position.set((x0 + x1) / 2, 0.24, (z0 + z1) / 2);
  return pool;
}

const inked = (edges) => { const ink = new THREE.LineSegments(edges, INK_LINE_MAT); ink.userData.ink = true; return ink; };

export class Stage {
  constructor(world, name, solids) {
    this.w = world;
    this.on = null;
    this.root = new THREE.Group(); // empty until the player comes near
    this.root.name = name;
    this.root.visible = false;
    this.solids = solids.map((s) => ({ kind: 'stall', ...s, down: true })); // `down`: you walk through
    this._zero();
    world._propItems.push(...this.solids);
    world.exteriorGroup.add(this.root);
  }

  /** What stands there, as a generator: puts hidden things in `root`, and what shows and hides with the place in `square`. */
  * _build() { /* each festival has its own */ }

  _zero() {
    this.work = null;
    this.built = false;
    this.near = false;
    this.square = [];
    this.lights = [];
    this.pool = null;
  }

  _clear() {
    for (const o of [...this.root.children]) {
      this.root.remove(o);
      o.traverse((m) => {
        m.geometry?.dispose();
        if (!m.material || m.material.userData.shared || m.material === INK_LINE_MAT) return;
        m.material.map?.dispose();
        m.material.dispose();
      });
      o.dispose?.();
    }
    this.root.visible = false;
    this._zero();
    for (const s of this.solids) s.down = true;
  }

  /** Is the player within `area.seeM`? Builds the place when they come, and shows or hides it. True: it is there to see. */
  _come(area, far) {
    const near = far < area.seeM + (this.near ? LEAVE_M : 0);
    this.near = near;
    if (near && !this.built && !this.work) this.work = this._make();
    if (this.work) this._go();
    const show = near && this.built;
    if (this.built && this.square[0].visible !== show) for (const o of this.square) o.visible = show;
    return show;
  }

  * _make() {
    yield* this._build();
    this.built = true;
    for (const s of this.solids) s.down = false;
  }

  _go() {
    const end = performance.now() + BUILD_MS;
    do { if (this.work.next().done) { this.work = null; return; } } while (performance.now() < end);
  }

  /** Lists of kit pieces to meshes with their ink: `solid` stands in the sun, `lit` needs none, `glow` twinkles. */
  * _meshes({ solid, lit = [], glow = [] }) {
    const parts = [];
    for (const [list, mat] of [[solid, getKitMat()], [lit, null]]) {
      if (!list.length) continue;
      const { geometry, edges } = yield* mergeWork(list, { outlines: true, minOutline: this.w._isMobile ? 0.6 : 0.4 });
      const body = new THREE.Mesh(geometry, mat || new THREE.MeshBasicMaterial({ vertexColors: true }));
      body.castShadow = body.receiveShadow = list === solid;
      parts.push(body, inked(edges));
      yield;
    }
    for (const list of glow) {
      yield;
      const mesh = new THREE.Mesh((yield* mergeWork(list, { outlines: false })).geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
      this.lights.push(mesh);
      parts.push(mesh);
    }
    yield;
    return parts;
  }

  /** One thing that moves on its own: a mesh with its ink as a child. */
  * _mover(pieces, name) {
    const { geometry, edges } = yield* mergeWork(pieces, { outlines: true, minOutline: this.w._isMobile ? 0.5 : 0.3 });
    const m = new THREE.Mesh(geometry, getKitMat());
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    m.add(inked(edges));
    return m;
  }

  /** The two chains of lamps take turns, and the warm sheet comes with the night. */
  _shine(show) {
    const w = this.w;
    if (show && !w._reducedMotion) {
      const k = 0.5 + 0.5 * Math.sin(w.elapsed * 2.4);
      this.lights[0]?.material.color.setScalar(0.62 + 0.38 * k);
      this.lights[1]?.material.color.setScalar(1 - 0.38 * k);
    }
    if (!this.pool) return;
    this.pool.material.opacity = w.nightFactor; // by day the sun wins
    this.pool.visible = show && w.nightFactor > 0.05;
  }

  _pay(cash) { const { w } = this; w.cash = earnCash(w.cash, cash); saveJSON('w3d-cash', w.cash); }

  _near(spot, m) { const p = this.w.player; return (p.y || 0) < 1.5 && Math.hypot(p.x - spot.x, p.z - spot.z) < m; }

  /** Is the player next to this spot, on foot and free? */
  _at(spot) {
    const { w } = this;
    return Boolean(this.on && this.built && !w.inCar && !w.ridingCar && !w.ridingPeerId && !w.activeDoorBuilding && !w.activeRide && !w.player.parachute && this._near(spot, spot.reach));
  }
}

/**
 * While a music panel is open the camera glides to where the performers show above it, and back afterwards.
 * `yaw` 0 looks toward -z, Math.PI toward +z. `view` works the place out: { away (m from z), y, down (radians) }.
 */
export class PanelView {
  constructor(world, { x, z, yaw = 0, view }) { Object.assign(this, { w: world, x, z, yaw, view, k: 0, seen: null, at: null }); }

  frame(cam, dt, on) {
    const { w } = this;
    if (!on && !this.k) return;
    this.k = w._reducedMotion || !on ? Number(on) : Math.min(1, this.k + dt * 2.5);
    if (!this.k) return;
    const screen = window.innerWidth * 1e5 + window.innerHeight * 2 + (w.karaoke.run ? 1 : 0); // the panel is taller while they sing
    if (screen !== this.seen) {
      this.seen = screen;
      this.at = this.view({ aspect: cam.aspect, fov: w.baseFov, free: w.karaoke.box.getBoundingClientRect().top / window.innerHeight });
    }
    const { away, y, down } = this.at;
    const k = this.k * this.k * (3 - 2 * this.k);
    cam.position.lerp(AT.set(this.x + Math.sin(this.yaw) * away, y, this.z + Math.cos(this.yaw) * away), k);
    cam.quaternion.slerp(TURN.setFromAxisAngle(UP, this.yaw).multiply(Q.setFromAxisAngle(SIDE, -down)), k);
  }
}
