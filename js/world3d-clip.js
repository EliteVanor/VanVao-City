// V_107: a 10 second clip of the city: the 3D view only, no buttons, with your frame. It costs nothing until you record.
// Silent on purpose: the sound belongs to a file the 2D game shares, and that part stays as it is.
import { STUDIO, clipDue, clipExt, cropOf, fileName, pickClipType, shotSize, stepTimer } from './world3d-photo-logic.js?v=112';
import { overlayOf, paintShot } from './photo-frames.js?v=112';
import * as audio from './audio.js?v=112';

export class ClipRecorder {
  constructor(world) {
    this.w = world;
    this.on = null; // { phase: 'count' | 'rec' | 'end', ... }
    this.stats = { frames: 0, ms: 0 };
    this.type = typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? '' : pickClipType((t) => MediaRecorder.isTypeSupported(t));
  }

  get can() { return Boolean(this.type); }

  /** Start the count, or stop and keep what there is. `look`: { tall, filter, frame, title, site }. */
  toggle(look) {
    if (this.on) { if (this.on.phase === 'count') this.cancel(); else this._finish(); return; }
    if (!this.can || !this.w.running) return;
    this.on = { phase: 'count', left: STUDIO.clipCountS, look, at: performance.now() };
    this._tell();
  }

  cancel() {
    const on = this.on;
    if (!on) return;
    this.on = null;
    if (on.rec && on.rec.state !== 'inactive') { on.drop = true; on.rec.stop(); }
    on.stream?.getTracks().forEach((t) => t.stop());
    this._tell();
  }

  _tell(done = null) { this.w.cb.onClip?.(this.on ? { phase: this.on.phase, left: Math.ceil(this.on.left) } : null, done); }

  _start(on) {
    const { w, h } = shotSize(on.look.tall, STUDIO.clipLong);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    on.canvas = c;
    on.g = c.getContext('2d', { alpha: false });
    on.over = overlayOf({ ...on.look, w, h });
    this._copy(on); // the first frame is there before the recorder looks
    on.stream = c.captureStream(STUDIO.clipFps);
    on.rec = new MediaRecorder(on.stream, { mimeType: this.type, videoBitsPerSecond: STUDIO.clipBps });
    const parts = [];
    on.rec.ondataavailable = (e) => { if (e.data?.size) parts.push(e.data); };
    on.rec.onerror = () => this.cancel();
    on.rec.onstop = () => {
      on.stream.getTracks().forEach((t) => t.stop());
      if (this.on === on) this.on = null;
      if (on.drop || !parts.length) { this._tell(); return; }
      const blob = new Blob(parts, { type: this.type.split(';')[0] });
      this.w.note('clips');
      this._tell({ blob, tall: Boolean(on.look.tall), seconds: Math.round(on.ran), name: fileName('clip', clipExt(this.type)) });
    };
    on.rec.start(1000);
    on.phase = 'rec';
    on.left = STUDIO.clipS;
    on.last = performance.now();
  }

  _copy(on) {
    const view = this.w.canvas;
    paintShot(on.g, view, cropOf(view.width, view.height, on.look.tall), { w: on.canvas.width, h: on.canvas.height, filter: on.look.filter }, on.over);
  }

  _finish() {
    const on = this.on;
    if (!on || on.phase !== 'rec') return;
    on.ran = STUDIO.clipS - on.left;
    on.phase = 'end';
    on.rec.stop(); // onstop hands the clip over
    this._tell();
  }

  /** Right after the city is drawn (the view can only be read in that moment). */
  frame() {
    const on = this.on;
    if (!on || on.phase === 'end') return;
    const now = performance.now();
    const was = Math.ceil(on.left);
    const t = stepTimer(on.left, Math.min(1, (now - on.at) / 1000));
    on.at = now;
    on.left = t.left;
    try {
      if (on.phase === 'count') {
        if (t.beep) audio.play('pop');
        if (t.fire) this._start(on);
      } else {
        if (clipDue(on.last, now, on.copyMs)) {
          on.last = now;
          this._copy(on);
          const ms = performance.now() - now;
          on.copyMs = on.copyMs === undefined ? ms : on.copyMs * 0.8 + ms * 0.2;
          this.stats.frames++;
          this.stats.ms += ms;
        }
        if (t.fire) { this._finish(); return; }
      }
    } catch (err) { // no encoder left, or a picture the browser will not read: the game goes on
      console.warn('clip', err);
      this.cancel();
      this.w.cb.onToast?.('🎬 Máy này không quay được đoạn phim');
      return;
    }
    if (Math.ceil(on.left) !== was) this._tell();
  }
}
