// V_98: players in a few draws. A player is about 31 draws (body, arms, knees, ink lines, shadows), so five friends next to you
// cost as much as the whole street. They go into a batch of their own, made with the city's (world3d-city-batch.js),
// because they come and go while the city's is built once. Name tags, hats put on later and what a player holds draw themselves.
import { CityBatch } from './world3d-city-batch.js?v=114';

const CALM = 12; // frames without a change before it is built again: a room fills up at once

export class PlayerBatch {
  constructor(world) {
    this.w = world;
    this.batch = null;
    this.roots = []; // who is in it
    this.want = [];
    this.calm = 0;
  }

  /** Once a drawn frame, after the matrices are fresh. */
  sync() {
    const { w, want } = this;
    let n = 0;
    let same = true;
    const see = (root) => { if (want[n] !== root) { want[n] = root; same = false; } n += 1; };
    if (w.playerMesh) see(w.playerMesh.root);
    for (const rp of w.remotePlayers.values()) see(rp.mesh.root);
    if (want.length !== n) { want.length = n; same = false; }
    this.calm = same ? this.calm + 1 : 0;
    if (this.calm === CALM && !this._isBuilt()) this._build();
    this.batch?.sync();
  }

  _isBuilt() { return this.roots.length === this.want.length && this.want.every((r, i) => r === this.roots[i]); }

  _build() {
    this.clear();
    this.roots = [...this.want];
    const batch = new CityBatch(this.w.scene, { movers: this.roots, renderer: this.w.renderer, like: this.w.cityBatch });
    const steps = batch.build();
    while (!steps.next().done);
    this.batch = batch;
  }

  /** Everyone draws themselves again. */
  clear() {
    if (!this.batch) return;
    for (const g of this.batch.groups) for (const p of g.parts) { p.o.inBatch = false; p.o.layers.enable(0); }
    for (const root of this.roots) root.drawers = null;
    for (const m of this.batch.meshes) { this.w.scene.remove(m); m.dispose(); m.material.dispose(); }
    for (const t of this.batch.textures()) t.dispose();
    this.batch.paints.texture?.dispose();
    this.batch = null;
    this.roots = [];
  }
}
