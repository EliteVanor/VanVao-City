// V_86: draws no more city than this device can keep smooth. Rules and numbers: world3d-view-logic.js.
// Laptops start with the `smooth` view and step down when frames stay late. Phones have their own view and
// sharpness rule (V_19, V_72: stepAdaptiveRes), and one lighter view below that (V_87).
import { VIEWS, pickView, pixelRatios, fogForView, createKeeper, stepKeeper, shadowDue, phoneLateT, PHONE_LATE_S } from './world3d-view-logic.js?v=125';
import { ADAPTIVE_RES, createAdaptiveRes, stepAdaptiveRes } from './world3d-logic.js?v=125';
import { loadJSON, saveJSON } from './storage.js?v=125';

const SAVE = 'w3d-view';

export class ViewKeeper {
  constructor(world) {
    this.w = world;
    this.phone = world._isMobile;
    this.id = this._pick();
    this.shadow = { frames: 9, at: 0, key: '' };
    this._startRes();
  }

  /** The numbers of the view in use (VIEWS). */
  get v() { return VIEWS[this.id]; }

  _pick() {
    return pickView({ phone: this.phone, quality: this.w.comfort.quality, learned: loadJSON(SAVE, null) });
  }

  _limits() {
    const r = this.w.canvas.getBoundingClientRect();
    return pixelRatios(this.id, { dpr: window.devicePixelRatio || 1, w: r.width, h: r.height });
  }

  _startRes() {
    this._lateT = 0;
    const lim = this._limits();
    this.w._adaptiveRes = this.phone
      ? createAdaptiveRes(lim.max, lim.min)
      : createKeeper(this.id, lim, { fixed: this.w.comfort.quality !== 'auto' });
  }

  /** The player changed the setting. */
  setQuality() {
    if (this.w.comfort.quality === 'auto') saveJSON(SAVE, null); // asked again: measure again
    this.id = this._pick();
    this._startRes();
    this.w.renderer.setPixelRatio(this.w._adaptiveRes.ratio);
    this.apply();
  }

  /** The window changed size: the pixel budget buys another sharpness. */
  resized() {
    const res = this.w._adaptiveRes;
    if (this.phone || res.locked) return;
    const lim = this._limits();
    if (lim.max === this._lastMax) return;
    this._lastMax = lim.max;
    this.w._adaptiveRes = { ...res, maxRatio: lim.max, minRatio: lim.min, ratio: lim.max };
    this.w.renderer.setPixelRatio(lim.max);
  }

  /** Put the view's distances to work: far clip, sky, shadow box, fog, culling. */
  apply() {
    const { w, v } = this;
    w.camera.far = v.far;
    w.camera.updateProjectionMatrix();
    w.skyDome?.dome?.scale.setScalar(v.sky);
    w.skyDome?.stars?.scale.setScalar(v.sky);
    const box = w.sunLight.shadow.camera;
    box.left = -v.half; box.right = v.half; box.top = v.half; box.bottom = -v.half;
    box.updateProjectionMatrix();
    this.shadow.key = '';
    if (!w.buildingLodItems) return; // still building
    w._applyTimeOfDay(true);
    w._updateDetailCull();
    w._updateInkCull();
  }

  fog(near, far) { return fogForView(near, far, this.v); }

  /** Once a frame, before the step. `workMs`: what the last step and draw took on the CPU. */
  frame(frameMs, workMs, resting) {
    const { w } = this;
    const res = w._adaptiveRes;
    const next = resting ? { ...res, changed: false } : this.phone ? stepAdaptiveRes(res, frameMs) : stepKeeper(res, frameMs, workMs);
    w._adaptiveRes = next;
    if (this.id === 'phone' && w.comfort.quality === 'auto' && !resting) {
      this._lateT = phoneLateT(this._lateT, next, frameMs, ADAPTIVE_RES.slowMs);
      if (this._lateT >= PHONE_LATE_S) this._lighter('phoneLight');
    }
    if (!next.changed) return;
    if (next.view && next.view !== this.id) this._lighter(next.view);
    w.renderer.setPixelRatio(next.ratio);
  }

  _lighter(id) {
    this.id = id;
    saveJSON(SAVE, id); // the next visit starts here
    this.apply();
  }

  /** Just before the draw: is it time to redraw the shadows? */
  shadows(now, key) {
    const s = this.shadow;
    s.frames++;
    if (!shadowDue({ frames: s.frames, sinceMs: now - s.at, moved: key !== s.key })) return;
    Object.assign(s, { frames: 0, at: now, key });
    this.w.renderer.shadowMap.needsUpdate = true;
  }
}
