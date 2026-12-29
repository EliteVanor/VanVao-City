// V_93: the small details of the houses near you (windows, balconies, pipes). A house used to be built in one go when
// you came near, 2 to 5 ms in the middle of a drive. Now it is built in slices, starting before you arrive.
import { freezeStatic } from './world3d-batch.js?v=134';
import { runNow } from './world3d-slices.js?v=134';

export const HOUSES = { aheadM: 25 }; // details are made this far before they show

/** The house to work on next: the nearest one without details, shown or soon to be. */
export function nextHouse(items, x, z, reach) {
  let best = null;
  let bestSq = reach * reach;
  for (const it of items) {
    if (it.kit !== null || !it.kitWork) continue;
    const sq = (it.x - x) ** 2 + (it.z - z) ** 2;
    if (sq < bestSq) { best = it; bestSq = sq; }
  }
  return best;
}

export class HouseKits {
  constructor(world, now = () => performance.now()) {
    this.w = world;
    this.now = now;
    this.job = null; // { it, work }
    this.wait = false; // a house is waiting for its turn
  }

  _put(it, kit) {
    it.kit = kit || false; // false: this house has none, never asked again
    if (!kit) return;
    it.detailGroup.add(kit);
    freezeStatic(kit);
  }

  /** Who is near? About 5 times a second, and at once after a warp (`force`: everything now). */
  check(force = false) {
    const { w } = this;
    const items = w.buildingLodItems;
    if (!items?.length || (w.activeDoorBuilding && !force)) return;
    const { x, z } = w.camera?.position ?? w.player;
    const v = w.view.v;
    if (force) this.job = null;
    for (const it of items) {
      const sq = (it.x - x) ** 2 + (it.z - z) ** 2;
      const visible = sq < v.near * v.near;
      it.detailGroup.visible = visible;
      if (force && visible && it.kit === null && it.kitWork) this._put(it, runNow(it.kitWork(v.lite)));
      else if (!visible && it.kit && sq > v.drop * v.drop) {
        it.detailGroup.remove(it.kit);
        it.kit.userData.dispose?.();
        it.kit = null;
      }
      this._near(it, visible && Boolean(it.kit), force);
    }
    this.wait = Boolean(nextHouse(items, x, z, v.near + HOUSES.aheadM));
    if (force) w.cityBatch?.syncStill(); // a warp: right now, not over the next frames
  }

  _near(it, near, quiet = false) {
    if (near === it.near) return;
    it.setNear?.(near);
    it.near = near;
    if (!quiet) this.w.cityBatch?.refresh(it.root);
  }

  /** Once a frame: a slice of `kitMs` on the house in hand. V_131: at 30 frames a second a slice is twice as long, or a fast car arrives first. */
  step(dt = 1 / 60) {
    const { w } = this;
    if (w.activeDoorBuilding || !(this.job || this.wait)) return;
    const { v } = w.view;
    if (!this.job) {
      const { x, z } = w.camera.position;
      const it = nextHouse(w.buildingLodItems, x, z, v.near + HOUSES.aheadM);
      if (!it) { this.wait = false; return; }
      this.job = { it, work: it.kitWork(v.lite) };
    }
    const { it, work } = this.job;
    const until = this.now() + v.kitMs * Math.max(1, Math.min(2, dt * 60));
    let r;
    do r = work.next(); while (!r.done && this.now() < until);
    if (!r.done) return;
    this.job = null;
    if (it.kit !== null) return;
    this._put(it, r.value);
    this._near(it, it.detailGroup.visible && Boolean(it.kit));
  }
}
