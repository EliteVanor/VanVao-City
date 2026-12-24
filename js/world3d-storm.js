// V_79: runs the storm (rules: world3d-storm-logic.js): one bolt mesh, a soft light, thunder, and the wind.
// Nothing here can hurt anyone. Each screen has its own lightning; the weather itself is the host's.
import * as THREE from '../vendor/three.module.min.js';
import * as audio from './audio.js?v=110';
import { segmentBlockedAt } from './world3d-aim-logic.js?v=110';
import { inPicture } from './world3d-album-logic.js?v=110';
import { isPointInsideBuilding } from './world3d-logic.js?v=110';
import { STORM, CALM_WAVE, nextStrikeIn, pickStrike, thunder, flashLevel, boltLevel, boltPath, BOLT_POINTS } from './world3d-storm-logic.js?v=110';

const SKY_Y = 170;
const TRIES = 10;
const P = new THREE.Vector3();

/** A flat zigzag, 1 high: a dark blue edge with a pale core, in one geometry (colours in the vertices). */
function boltGeometry() {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const path = boltPath(9, rand);
  const forks = [[3, 0.2, -0.14], [6, -0.16, -0.12]].map(([i, dx, dy]) => [path[i], { x: path[i].x + dx * 0.6, y: path[i].y + dy * 0.5 }, { x: path[i].x + dx, y: path[i].y + dy }]);
  const pos = [];
  const col = [];
  const strip = (pts, w, z, c) => {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const [wa, wb] = [w * (0.35 + 0.65 * a.y), w * (0.35 + 0.65 * b.y)];
      for (const [p, s, ww] of [[a, -1, wa], [a, 1, wa], [b, 1, wb], [a, -1, wa], [b, 1, wb], [b, -1, wb]]) {
        pos.push(p.x + s * ww, p.y, z);
        col.push(...c);
      }
    }
  };
  for (const pts of [path, ...forks]) {
    strip(pts, 0.022, 0, [0.35, 0.42, 1]);
    strip(pts, 0.011, 0.002, [1, 0.98, 0.8]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export class Storm {
  constructor(world, scene) {
    this.w = world;
    this.strikeIn = 5;
    this.t = Infinity; // seconds since the last strike
    this.at = null;
    this.rumble = null; // { in, vol }: thunder on its way
    this.strikes = 0;
    this.was = this.on;
    this.lit = false;
    this.mesh = new THREE.Mesh(boltGeometry(), new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false,
    }));
    this.mesh.name = 'storm-bolt';
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  get on() { return this.w.weatherState?.active === 'storm'; }

  /** How far boats rock now. */
  get wave() { return this.on ? STORM.wave : CALM_WAVE; }

  /** Where the bolt can be seen right now, for the photo album. */
  bolt() {
    if (!(this.t < STORM.boltS) || !this.at) return [];
    return this._points(this.at);
  }

  _points(at) { return BOLT_POINTS.map((u) => ({ x: at.x, y: at.y + (SKY_Y - at.y) * u, z: at.z })); }

  /** Houses hide most of the sky in a street: look for a place where the player sees the bolt. */
  _pick() {
    const w = this.w;
    const cam = w.camera;
    cam.updateMatrixWorld();
    const eye = { x: cam.position.x, y: cam.position.y, z: cam.position.z };
    let at = null;
    for (let i = 0; i < TRIES; i++) {
      at = pickStrike(w.getWorldAnchorPos(), w.viewYaw());
      const seen = this._points(at).some((p) => {
        P.set(p.x, p.y, p.z).project(cam);
        // A photo is cut to 16:9, so with the camera up the bolt must stand in that part.
        const framed = w.photoMode ? inPicture(P, cam.aspect) : P.z < 1 && Math.abs(P.x) < 0.8 && Math.abs(P.y) < 0.8;
        return framed && segmentBlockedAt(eye, p, w.combat?.grid) == null;
      });
      if (seen) return at;
    }
    return at;
  }

  step(dt) {
    const w = this.w;
    this._light(dt);
    if (this.rumble && (this.rumble.in -= dt) <= 0) {
      if (!w.activeDoorBuilding || this.rumble.vol > 0.6) audio.play('thunder', this.rumble.vol);
      w.hear('thunder', this.at);
      if (this.rumble.vol > 0.75) w.shake(0.12);
      this.rumble = null;
    }
    if (this.on !== this.was) {
      this.was = this.on;
      if (this.on && w.weatherState.mode === 'auto') w.cb.onToast?.('⛈️ Bão tới! Cá to nổi lên, máy ảnh cầm sẵn nha.');
    }
    if (!this.on) return;
    if (!w.activeDoorBuilding) w.note('storm', dt / 60); // minutes
    this._wind(dt);
    this.strikeIn -= dt;
    if (w.photoMode) this.strikeIn = Math.min(this.strikeIn, STORM.photoS[1]);
    if (this.strikeIn <= 0) this.strike();
  }

  strike(at = null) {
    const w = this.w;
    this.strikeIn = nextStrikeIn(w.photoMode);
    this.at = at || this._pick();
    this.t = 0;
    this.strikes += 1;
    const cam = w.camera.position;
    const m = this.mesh;
    m.position.set(this.at.x, this.at.y, this.at.z);
    const h = SKY_Y - this.at.y;
    m.scale.set(this.strikes % 2 ? h : -h, h, 1);
    m.rotation.y = Math.atan2(cam.x - this.at.x, cam.z - this.at.z);
    const th = thunder(Math.hypot(cam.x - this.at.x, cam.z - this.at.z));
    this.rumble = { in: th.delay, vol: th.vol };
  }

  /** The bolt fades and the sky light swells once. No light change for people who turned shake off. */
  _light(dt) {
    if (this.t === Infinity) return;
    this.t += dt;
    const w = this.w;
    const see = boltLevel(this.t);
    this.mesh.visible = see > 0 && !w.activeDoorBuilding;
    this.mesh.material.opacity = see;
    const f = w.comfort.shake === 'off' ? 0 : flashLevel(this.t) * (w.comfort.shake === 'low' ? 0.4 : 1);
    if (f > 0 || this.lit) w.hemiLight.intensity = w.hemiBase * (1 + f * STORM.flashMul);
    this.lit = f > 0;
    if (this.t > STORM.boltS) this.t = Infinity;
  }

  /** The wind carries a parachute sideways, never into a wall. */
  _wind(dt) {
    const p = this.w.player;
    if (!p.parachute || this.w.inCar) return;
    const x = p.x + STORM.wind.x * dt;
    const z = p.z + STORM.wind.z * dt;
    if (!isPointInsideBuilding(x, p.y || 0, z)) { p.x = x; p.z = z; }
  }
}
