// V_117: many small copies of one thing (parked scooters, stools, birds on a wire) spread over the whole city. Only the
// ones near the camera go to the graphics chip. Everything else works as with a plain InstancedMesh: `setMatrixAt`,
// `getMatrixAt` and `setColorAt` take the number a copy was built with, seen or not.
import * as THREE from '../vendor/three.module.min.js';

export class NearInstances extends THREE.InstancedMesh {
  constructor(geometry, material, count) {
    super(geometry, material, Math.max(1, count));
    this.all = count;
    this.count = count;
    this.home = new Float32Array(this.instanceMatrix.array); // every copy, by its own number
    this.tint = null;
    this.slot = Int32Array.from({ length: Math.max(1, count) }, (_, i) => i); // where a copy lies in the buffer now, -1: not drawn
    this.frustumCulled = false;
  }

  setMatrixAt(i, m) {
    if (!this.home) { super.setMatrixAt(i, m); return; } // three.js fills it while it is being built
    m.toArray(this.home, i * 16);
    if (this.slot[i] >= 0) m.toArray(this.instanceMatrix.array, this.slot[i] * 16);
  }

  getMatrixAt(i, m) { m.fromArray(this.home, i * 16); }

  setColorAt(i, c) {
    if (!this.tint) {
      this.tint = new Float32Array(this.slot.length * 3).fill(1);
      this.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.tint), 3);
    }
    c.toArray(this.tint, i * 3);
    if (this.slot[i] >= 0) c.toArray(this.instanceColor.array, this.slot[i] * 3);
  }

  /** Draw the copies within `r` metres of (x, z). True when the list changed. */
  near(x, z, r) {
    const { home, slot, tint } = this;
    const rr = r * r;
    let n = 0;
    let changed = false;
    for (let i = 0; i < this.all; i++) {
      const dx = home[i * 16 + 12] - x;
      const dz = home[i * 16 + 14] - z;
      const at = dx * dx + dz * dz < rr ? n++ : -1;
      if (slot[i] !== at) { slot[i] = at; changed = true; }
    }
    if (!changed) return false;
    const mats = this.instanceMatrix.array;
    const cols = this.instanceColor?.array;
    for (let i = 0; i < this.all; i++) {
      const s = slot[i];
      if (s < 0) continue;
      for (let k = 0; k < 16; k++) mats[s * 16 + k] = home[i * 16 + k];
      if (tint) for (let k = 0; k < 3; k++) cols[s * 3 + k] = tint[i * 3 + k];
    }
    this.count = n;
    this.visible = n > 0;
    this.instanceMatrix.needsUpdate = true;
    if (tint) this.instanceColor.needsUpdate = true;
    return true;
  }
}

/** A set of them with one step: looks again only when the camera has gone `moveM` metres, one mesh a call. */
export class NearSet {
  constructor(moveM = 5) {
    this.moveM = moveM;
    this.list = []; // { mesh, far, x, z, r }
    this.at = 0;
  }

  /** `far`: how many times the detail distance of the view this one is drawn. */
  add(mesh, far = 1) { this.list.push({ mesh, far, x: Infinity, z: Infinity, r: 0 }); return mesh; }

  _look(it, x, z, detail) {
    const r = detail * it.far;
    if (Math.hypot(it.x - x, it.z - z) < this.moveM && it.r === r) return;
    it.x = x; it.z = z; it.r = r;
    it.mesh.near(x, z, r + this.moveM);
  }

  /** After a jump all at once, else one mesh a call. */
  step(x, z, detail) {
    if (!this.list.length) return;
    const it = this.list[this.at = (this.at + 1) % this.list.length];
    if (Math.hypot(it.x - x, it.z - z) > 30) for (const o of this.list) this._look(o, x, z, detail);
    else this._look(it, x, z, detail);
  }
}
