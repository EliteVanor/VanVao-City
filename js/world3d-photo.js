// V_107: the camera studio at work: photo mode, poses for you and for people near you, the self timer, and the picture.
// Rules: world3d-photo-logic.js. Looks: photo-frames.js. Clips: world3d-clip.js. Buttons: photo-ui.js.
import * as THREE from '../vendor/three.module.min.js';
import {
  FRAMES, POSES, STUDIO, cleanDist, cleanFrame, cleanHigh, cleanPose, cropOf, crowdPose, distOfSlider, fileName, pickCrowd, poseOf, shotSize, sliderOfDist, stepTimer,
} from './world3d-photo-logic.js?v=135';
import { overlayOf, paintShot } from './photo-frames.js?v=135';
import { ClipRecorder } from './world3d-clip.js?v=135';
import { PHOTO_FILTERS, createPhotoPost } from './world3d-events.js?v=135';
import { cameraPitchLimits, getDistrictAt, getTimeOfDayPalette } from './world3d-logic.js?v=135';
import { ALBUM_RULES, inPicture } from './world3d-album-logic.js?v=135';
import { siteName } from './site-logic.js?v=135';
import * as audio from './audio.js?v=135';

const AT = new THREE.Vector3();
const BONES = ['armL', 'armR', 'legL', 'legR', 'head'];
const REST = Object.freeze([0, 0, 0]);

/** Ease a body into a pose (k from 0 to 1). Walking sets only the x angles, so `rest` puts the others back. */
function bend(m, pose, t, k) {
  const p = pose ? pose.at(t) : null;
  for (const b of BONES) {
    const [x, y, z] = p?.[b] || REST;
    const r = m[b].rotation;
    r.set(r.x + (x - r.x) * k, r.y + (y - r.y) * k, r.z + (z - r.z) * k);
  }
  const [up, tx, tz] = p?.body || REST;
  const b = m.body;
  b.position.y += (up - b.position.y) * k;
  b.rotation.x += (tx - b.rotation.x) * k;
  b.rotation.z += (tz - b.rotation.z) * k;
}
function rest(m) {
  for (const b of BONES) m[b].rotation.set(0, 0, 0);
  m.body.rotation.set(0, 0, 0);
  m.body.position.y = 0;
}

export class PhotoStudio {
  constructor(world) {
    this.w = world;
    this.pose = null;
    this.look = false; // turn to the camera
    this.high = 0;
    this.tall = false;
    this.frameId = 'none';
    this.timer = 0; // chosen seconds
    this.left = 0; // running count
    this.crowd = [];
    this.clip = new ClipRecorder(world);
  }

  /** Standing free: in a car, a seat, the water or the air the body already has a pose. */
  get canPose() {
    const w = this.w;
    return !w.inCar && !w.ridingCar && !w.ridingPeerId && !w.activeRide && !w.roomSeat && !w.player.swimming && !w.player.parachute && !w.combat?.dead;
  }

  get aspect() { return this.tall ? 9 / 16 : 16 / 9; }
  // For the buttons (photo-ui.js loads nothing of the world).
  get poses() { return POSES; }
  get frames() { return FRAMES; }
  get nextTimer() { const { timers } = STUDIO; return timers[(timers.indexOf(this.timer) + 1) % timers.length]; }
  get distSlider() { return sliderOfDist(this.w.photoOrbitDist); }
  set distSlider(v) { this.setDist(distOfSlider(v)); }
  crop(vw, vh) { return cropOf(vw, vh, this.tall); }
  preview(w, h) { return overlayOf({ ...this.dress(), w, h }); }
  fileName(kind, ext) { return fileName(kind, ext); }

  /** What a friend sees. */
  get shown() { return this.w.photoMode && this.canPose ? this.pose : null; }

  enter() {
    const w = this.w;
    w.photoMode = true;
    w.keys.clear();
    w.touchMove.x = 0;
    w.touchMove.y = 0;
    Object.assign(w.touchDrive, { throttle: 0, steer: 0, nitro: false, drift: false });
    w.photoOrbitDist = w.activeDoorBuilding ? 5.2 : (w.inCar ? 13.5 : 8.8);
    this.high = 0;
    this.left = 0;
    w.album.theme.tell(); // V_110
    w._syncLocalPlayerVisibility();
    w._emitHud();
    return true;
  }

  exit() {
    const w = this.w;
    w.photoMode = false;
    this.left = 0;
    this.setPose(null);
    this.release();
    if (this.bent) { rest(w.playerMesh); this.bent = false; }
    const lim = cameraPitchLimits(w.cameraMode, false, { vehicle: Boolean(w.inCar || w.ridingCar) });
    w.cameraPitch = Math.max(lim.min, Math.min(lim.max, w.cameraPitch));
    w._syncLocalPlayerVisibility();
    w._emitHud();
    return true;
  }

  setPose(id) {
    const next = cleanPose(id);
    if (next && !this.canPose) return false;
    if (next && !this.pose) this.look = true; // most pictures want your face
    this.pose = next;
    if (!next) this.look = false;
    return true;
  }

  nextPose(step = 1) {
    const i = POSES.findIndex((p) => p.id === this.pose);
    this.setPose(POSES[(i + step + POSES.length + (i < 0 && step < 0 ? 1 : 0)) % POSES.length].id);
  }

  setDist(d) { this.w.photoOrbitDist = cleanDist(d); }
  setHigh(h) { this.high = cleanHigh(h); }
  setFrame(id) { this.frameId = cleanFrame(id); }

  /** People near you turn to the camera and wave, or go on with their day. */
  callCrowd() {
    if (this.crowd.length) { this.release(); return 0; }
    const w = this.w;
    if (w.activeDoorBuilding || (w.wanted?.stars || 0) > 0) return 0;
    this.crowd = pickCrowd(w.npcs, w.player).map((n) => ({ n, was: ['armL', 'armR'].map((b) => [n.mesh[b].position.y, n.mesh[b].rotation.z]) }));
    return this.crowd.length;
  }

  release() {
    for (const { n, was } of this.crowd) {
      ['armL', 'armR'].forEach((b, i) => { n.mesh[b].position.y = was[i][0]; n.mesh[b].rotation.z = was[i][1]; });
      n.mesh.root.position.y = n.y || 0;
    }
    this.crowd = [];
  }

  /** Does this person stand still for the picture? (asked by _stepNpcs) */
  holds(n) { return this.crowd.length > 0 && this.crowd.some((c) => c.n === n); }

  /** After everything else moved the bodies. */
  step(dt) {
    const w = this.w;
    if (!w.photoMode) return;
    const t = w.elapsed;
    const cam = w.camera.position;
    const k = Math.min(1, dt / STUDIO.easeS * 2.2);
    if (this.pose && !this.canPose) this.setPose(null);
    if (this.canPose && w.playerMesh && (this.pose || this.look || this.bent)) {
      this.bent = true;
      if (this.look) {
        const want = Math.atan2(cam.x - w.player.x, cam.z - w.player.z);
        w.player.yaw += Math.atan2(Math.sin(want - w.player.yaw), Math.cos(want - w.player.yaw)) * k;
        w.playerMesh.root.rotation.y = w.player.yaw;
      }
      bend(w.playerMesh, poseOf(this.pose), t, k);
    }
    this.crowd.forEach(({ n }, i) => {
      if (n.dead || (n.cs?.intent && n.cs.intent !== 'calm')) return;
      const m = n.mesh;
      const p = crowdPose(i, t);
      const want = Math.atan2(cam.x - n.x, cam.z - n.z);
      n.yaw += Math.atan2(Math.sin(want - n.yaw), Math.cos(want - n.yaw)) * k;
      m.root.rotation.y = n.yaw;
      m.root.position.set(n.x, (n.y || 0) + p.up, n.z);
      m.legL.rotation.x = m.legR.rotation.x = 0;
      for (const b of ['armL', 'armR']) { m[b].rotation.x = 0; m[b].rotation.z += (p[b].z - m[b].rotation.z) * k; m[b].position.y += (p[b].y - m[b].position.y) * k; }
    });
    if (this.left > 0) {
      const s = stepTimer(this.left, dt);
      this.left = s.left;
      if (s.beep) audio.play('pop');
      if (s.fire) this.timed = true;
      if (s.beep || s.fire) w.cb.onShotTimer?.(Math.ceil(s.left), s.fire);
    }
  }

  /** A friend's pose, from their state. */
  poseFriend(rp, id, dt) {
    const pose = poseOf(id);
    if (!pose && !rp.bent) return;
    if (pose) { rp.bent = true; bend(rp.mesh, pose, this.w.elapsed, Math.min(1, dt / STUDIO.easeS * 2.2)); } else { rest(rp.mesh); rp.bent = false; }
  }

  /** The shutter: now, or after the self timer. True when it waits. */
  arm() {
    if (this.left > 0) { this.left = 0; this.w.cb.onShotTimer?.(0, false); return true; }
    if (!this.timer) return false;
    this.left = this.timer;
    this.w.cb.onShotTimer?.(this.timer, false);
    return true;
  }

  /** How the picture or the clip is dressed now. */
  dress(filter = 'none') {
    return {
      tall: this.tall, frame: this.frameId, filter: PHOTO_FILTERS.includes(filter) ? filter : 'none',
      title: this.w.book?.p.title || '', site: this.tall ? siteName(location.href) : '',
    };
  }

  /** What this picture shows, for the city book. */
  _count() {
    const w = this.w;
    w.note('photos');
    if (this.pose) w.note('poses', this.pose);
    if (this.frameId !== 'none') w.note('frames', this.frameId);
    if (this.crowd.length) w.note('crowdPics');
    if (this.timed) w.note('timerPics');
    this.timed = false;
    const friend = this._friendInPicture();
    if (friend) w.note('friendPics');
    if (friend || this.crowd.length) w.tet.photo(); // V_112
  }

  _friendInPicture() {
    const w = this.w;
    const cam = w.camera;
    for (const rp of w.remotePlayers.values()) {
      if (rp.mesh?.root.visible && Math.hypot(rp.x - cam.position.x, rp.z - cam.position.z) < 45
        && inPicture(AT.set(rp.x, (rp.y || 0) + 1.5, rp.z).project(cam), cam.aspect, { ...ALBUM_RULES, aspect: this.aspect })) return true;
    }
    return false;
  }

  /** Take it. The feed keeps a small copy, `post.full` is the one to save or send (a Blob, or null). */
  capture(filter = 'none') {
    const w = this.w;
    const look = this.dress(filter);
    this._count();
    w._draw(w.camera);
    const { w: outW, h: outH } = shotSize(this.tall, STUDIO.shareLong);
    const big = document.createElement('canvas');
    big.width = outW;
    big.height = outH;
    const g = big.getContext('2d');
    try {
      paintShot(g, w.canvas, cropOf(w.canvas.width, w.canvas.height, this.tall), { w: outW, h: outH, filter: look.filter }, overlayOf({ ...look, w: outW, h: outH }));
    } catch {
      g.fillStyle = '#9cd8ff';
      g.fillRect(0, 0, outW, outH);
    }
    const feed = shotSize(this.tall, STUDIO.feedLong);
    const small = document.createElement('canvas');
    small.width = feed.w;
    small.height = feed.h;
    small.getContext('2d').drawImage(big, 0, 0, feed.w, feed.h);
    const imageDataUrl = small.toDataURL('image/jpeg', 0.84);
    audio.play('shutter');
    const at = w.activeDoorBuilding || w.player;
    // V_73: album pictures this shot adds (the caption says so).
    const albumNew = w.album.take(imageDataUrl);
    const post = createPhotoPost({
      districtName: getDistrictAt(at.x, at.z)?.name || 'Trung Tâm Mèowami',
      filter: look.filter, imageDataUrl, timeLabel: getTimeOfDayPalette(w.timePhase).label,
    });
    return Object.assign(post, { albumNew, tall: this.tall, full: new Promise((done) => big.toBlob(done, 'image/jpeg', 0.9)) });
  }
}
