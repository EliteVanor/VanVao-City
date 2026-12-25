// V_78: runs the guide of the first five minutes (rules: world3d-guide-logic.js). It lends the purple pin
// marker for its places, so it adds no mesh and no draw call. The page draws the chip and the hand (cb.onGuide).
import { saveJSON, loadJSON } from './storage.js?v=118';
import { earnCash } from './world3d-logic.js?v=118';
import { nearestRoadPoint } from './world3d-gps-logic.js?v=118';
import * as audio from './audio.js?v=118';
import { GUIDE, GUIDE_STEPS, guideWanted, createGuide, stepGuide, guidePlaces } from './world3d-guide-logic.js?v=118';

const KEY = 'w3d-guide';
const TICK_S = 0.2;

export class FirstGuide {
  constructor(world) {
    this.w = world;
    const saved = loadJSON(KEY, null);
    this.seen = Boolean(saved?.done);
    this.state = createGuide();
    if (Number.isInteger(saved?.i) && saved.i > 0 && saved.i < GUIDE_STEPS.length) this.state.i = saved.i; // paid steps stay paid
    this.on = null;      // null until the first tick, when the saved prizes are known
    this.place = null;   // where the purple ring stands now
    this.route = null;   // { ring, stall }
    this.tickT = 0;
    this.walked = 0;
    this.last = null;
    this.snacked = false;
  }

  get step() { return this.on ? GUIDE_STEPS[this.state.i] || null : null; }

  /** The world tells it about a snack bought on the street. */
  snack() { this.snacked = true; }

  tick(dt) {
    if (this.on === false) return;
    this.tickT += dt;
    if (this.tickT < TICK_S) return;
    const passed = this.tickT;
    this.tickT = 0;
    const w = this.w;
    if (this.on === null) {
      this.on = guideWanted({ seen: this.seen, driveM: w.book.p.nums.drive, prizes: w.prizes.filter((p) => p.collected).length });
      if (!this.on) return;
      this._show();
    }
    const p = w.inCar || w.player;
    if (this.last) this.walked += Math.min(4, Math.hypot(p.x - this.last.x, p.z - this.last.z));
    this.last = { x: p.x, z: p.z };
    this._findPlace();
    const dist = this.place ? Math.hypot(this.place.x - p.x, this.place.z - p.z) : null;
    const { state, event } = stepGuide(this.state, {
      walked: this.walked,
      driving: Boolean(w.inCar),
      atRing: this.step.id === 'drive' && dist != null && dist <= GUIDE.ringM,
      snacked: this.snacked,
      phoneOpen: Boolean(w.menuOpen),
      dist,
      busy: performance.now() - (w._lastInputAt || 0) < 4000,
    }, passed);
    const done = this.step;
    this.state = state;
    if (event === 'step' || event === 'end') this._pay(done, event === 'end');
    if (event === 'end' || event === 'quit') this._finish();
    else if (event === 'step') { saveJSON(KEY, { i: state.i }); this._show(); }
  }

  _pay(step, last) {
    const w = this.w;
    w.cash = earnCash(w.cash, step.cash);
    saveJSON('w3d-cash', w.cash);
    audio.play(last ? 'taskDone' : 'ding');
    w.buzz('step');
    if (last) {
      const at = w.inCar || w.player;
      w.fireConfetti({ x: at.x, y: (at.y || 0) + 1.4, z: at.z }, false);
      w.cb.onToast?.(`🎉 Rành phố rồi đó! +💵${step.cash}. Giờ đi đâu cũng được.`);
    } else w.cb.onToast?.(`${step.icon} Hay quá! +💵${step.cash}`);
    w._emitHud();
  }

  _finish() {
    this.on = false;
    this.place = null;
    saveJSON(KEY, { done: true });
    if (!this.w.pin) this.w.pinGroup.visible = false;
    this.w._stepPin(true);
    this.w.cb.onGuide?.(null);
  }

  _show() {
    const step = this.step;
    this.snacked = false;
    this.w.cb.onGuide?.({ ...step, i: this.state.i, n: GUIDE_STEPS.length });
  }

  /** The ring's place for this step. The pin marker shows it unless the player pinned something. */
  _findPlace() {
    const w = this.w;
    const id = this.step.id;
    let at = null;
    if (id === 'car') {
      const pink = w.cars.find((c) => c.id === 'pink-sports');
      if (pink && !pink.wreck && !pink.npcDriver) at = pink;
    } else if (id === 'drive' || id === 'snack') {
      if (!this.route) {
        const from = w.inCar || w.player;
        const road = (x, z) => nearestRoadPoint(x, z);
        const start = { x: from.x, z: from.z, yaw: from.yaw || 0 };
        this.route = guidePlaces(start, w.kiosks, road) || guidePlaces(start, w.kiosks, road, { max: 400, ahead: -1 }) || {};
      }
      at = (id === 'drive' ? this.route.ring : this.route.stall) || null;
    }
    const moved = Boolean(at) !== Boolean(this.place) || (at && Math.hypot(at.x - this.place.x, at.z - this.place.z) > 1);
    if (!moved) return;
    this.place = at ? { x: at.x, z: at.z } : null;
    if (w.pin) return;
    if (this.place) w._placePinMarker(this.place);
    w.pinGroup.visible = Boolean(this.place);
  }
}
