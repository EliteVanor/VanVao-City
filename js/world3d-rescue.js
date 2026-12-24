// V_97: runs a rescue shift: the horn of a fire truck, an ambulance or a police car is its siren, and the first press
// takes the calls. Rules: world3d-rescue-logic.js. Nothing is built before the first shift.
import * as THREE from '../vendor/three.module.min.js';
import * as audio from './audio.js?v=108';
import { saveJSON } from './storage.js?v=108';
import { BUILDINGS, earnCash } from './world3d-logic.js?v=108';
import { planRoute } from './world3d-gps-logic.js?v=108';
import { theftStars } from './world3d-police-logic.js?v=108';
import { TRAFFIC_LOOP_CENTERS, trafficLane } from './world3d-city-logic.js?v=108';
import { buildNpc3D } from './world3d-art.js?v=108';
import { mergePieces } from './world3d-kit.js?v=108';
import {
  KINDS, RESCUE, callPay, callStars, kindOf, makesWay, onDuty, openCall, placeThief, planCall, shiftPay, stepCall, stepThief,
} from './world3d-rescue-logic.js?v=108';

const DROPS = 26;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const AT = new THREE.Vector3();
const SIZE = new THREE.Vector3();
const FLAMES = [[0, 0, 1], [0.9, 0.3, 0.72], [-0.85, 0.2, 0.8], [0.25, -0.75, 0.6], [-0.35, 0.8, 0.66]];

export class Rescue {
  constructor(world) {
    this.w = world;
    this.shift = null; // { kind, car, n, stars, cash, call, used, thief, out }
    this.sirenT = 0;
    this.bumped = false;
    this.root = null;
  }

  // ---------- for the world ----------
  get chip() {
    const s = this.shift;
    if (!s) return '';
    const c = s.call;
    const k = KINDS.get(s.kind);
    const what = s.out ? 'lên xe lại đi!' : c.spraying ? `💧 ${Math.max(0, Math.round((c.heat / c.full) * 100))}%`
      : c.kind === 'police' && c.hold > 0 ? `🫳 ${Math.min(99, Math.round((c.hold / RESCUE.catchS) * 100))}%`
        : c.phase === 'back' ? '🏥 về bệnh viện' : k.go;
    return `${k.icon} ${s.n + 1}/${RESCUE.calls} · ${what} · ⏱ ${Math.ceil(c.left)}s`;
  }

  /** Where the arrow leads. The thief's is rounded, so the route is not worked out anew every frame. */
  goal() {
    const s = this.shift;
    if (!s) return null;
    const at = s.thief ? { x: Math.round(s.thief.x / 14) * 14, z: Math.round(s.thief.z / 14) * 14 } : s.call.phase === 'back' ? s.hospital : s.call;
    return { x: at.x, z: at.z, emoji: s.kind === 'fire' ? '🔥' : s.kind === 'police' ? '🏃' : s.call.phase === 'back' ? '🏥' : '🤕' };
  }

  /** In a rescue car without a shift: the prompt offers one. */
  hud() { const k = !this.shift && kindOf(this.w.inCar); return k && this._welcome() ? KINDS.get(k).name : null; }

  /** The dispatcher talks to nobody who is wanted, but a police car taken a moment ago may still be a shift. */
  _welcome() { const { w } = this; const stars = w.wanted?.stars || 0; return !stars || onDuty(this.stole, w.inCar, stars, w.elapsed); }

  /** The player got into `car`. True when it is a theft that the siren can still make good. */
  took(car) {
    const { w } = this;
    this.stole = car.police && kindOf(car) && !(w.wanted?.stars || 0) ? { car, at: w.elapsed, stars: theftStars(car) } : null;
    return Boolean(this.stole);
  }

  /** The horn. True when it was a siren. */
  horn() {
    const { w } = this;
    const kind = kindOf(w.inCar);
    if (!kind) return false;
    audio.play('siren');
    this.sirenT = RESCUE.sirenS;
    if (!this.shift) this._start(kind);
    return true;
  }

  /** Traffic asks: does this car pull over now? */
  clears(car) { return this.sirenT > 0 && Boolean(this.w.inCar) && car !== this.w.inCar && makesWay(this.w.inCar, car); }

  // ---------- the shift ----------
  _start(kind) {
    const { w } = this;
    const no = (msg) => { w.cb.onToast?.(msg); return false; };
    if (w.fare || w.taxiShift || w.kitchen.drops || w.festival.run || w.party.on) return no('🚕 Xong việc đang làm rồi hẵng nhận ca trực!');
    if (!this._welcome()) return no('🚨 Đang bị truy nã, tổng đài không gọi bạn đâu!');
    if (w.wanted.stars) w.wanted = { stars: 0, timer: 0 };
    this.stole = null;
    const s = { kind, car: w.inCar, n: -1, stars: 0, cash: 0, used: new Set(), out: 0, hospital: { x: w.inCar.x, z: w.inCar.z } };
    if (kind === 'medic') s.hospital = this._hospital() || s.hospital;
    this.shift = s;
    this._build();
    if (!this._nextCall()) { this.shift = null; return no('📞 Quanh đây yên ổn, chạy vào phố rồi bấm còi lại nhé!'); }
    w.setPin(null);
    w._emitHud();
    return true;
  }

  /** The road in front of the ambulance station: where patients are brought. */
  _hospital() {
    const b = BUILDINGS.find((q) => q.civic === 'ambulance');
    return b && this.w.curbSpot(b.x, b.z, this.w.inCar);
  }

  _nextCall() {
    const { w, shift: s } = this;
    const at = s.car;
    const call = planCall(at, BUILDINGS, s.used, (b) => w.curbSpot(b.x, b.z, s.car));
    if (!call) return false;
    s.n += 1;
    s.used.add(call.building);
    const [near, off] = RESCUE.thiefM;
    s.thief = s.kind === 'police' ? placeThief(at, Object.keys(TRAFFIC_LOOP_CENTERS).map((l) => trafficLane(l)), near + Math.random() * (off - near)) : null;
    const to = s.thief || call;
    const road = (a, b) => planRoute(a.x, a.z, b.x, b.z).length || Math.hypot(a.x - b.x, a.z - b.z);
    s.call = openCall(s.kind, s.n, { ...call, x: to.x, z: to.z }, road(at, to), s.kind === 'medic' ? road(to, s.hospital) : 0);
    const k = KINDS.get(s.kind);
    w.cb.onToast?.(`📞 ${k.call} ${call.name}! (${s.n + 1}/${RESCUE.calls})`);
    return true;
  }

  stop(msg) {
    if (!this.shift) return;
    this.shift = null;
    if (this.root) this.root.visible = false;
    if (msg) this.w.cb.onToast?.(msg);
    this.w._emitHud();
  }

  step(dt) {
    const { w } = this;
    if (this.sirenT > 0) this.sirenT = w.inCar ? this.sirenT - dt : 0;
    const s = this.shift;
    const bumped = this.bumped;
    this.bumped = false;
    if (!s || w.photoMode || w.menuOpen) return;
    if (w._deadLock() || (s.car.wk && s.car.wk.state !== 'ok')) { this.stop('🛑 Hết ca trực. Nghỉ chút rồi làm lại nha!'); return; }
    if (w.inCar !== s.car) {
      s.out += dt;
      if (s.out > RESCUE.leaveS) { this.stop(this._sum('🏁 Hết ca trực')); return; }
    } else {
      s.out = 0;
      if (s.thief) stepThief(s.thief, s.car, dt);
      s.hit = { x: s.car.x, z: s.car.z, speed: s.car.speed, bumped };
      const event = stepCall(s.call, s.hit, dt, s);
      if (event === 'picked') { audio.play('door'); w.cb.onToast?.('🚑 Bệnh nhân lên xe rồi. Chạy êm về bệnh viện nhé!'); w._emitHud(); }
      if (event === 'done') this._done();
    }
    if (this.shift) this._draw(dt);
  }

  _sum(head) { const { shift: s } = this; return `${head}: ${s.n} ca · ${'⭐'.repeat(Math.min(9, s.stars))} · 💵 ${s.cash}`; }

  _done() {
    const { w, shift: s } = this;
    const stars = callStars(s.call);
    const last = s.n + 1 >= RESCUE.calls;
    s.stars += stars;
    const cash = callPay(stars) + (last ? shiftPay(s.stars) : 0);
    s.cash += cash;
    w.cash = earnCash(w.cash, cash);
    saveJSON('w3d-cash', w.cash);
    w.note('rescues');
    w.note('work');
    audio.play(last ? 'taskDone' : 'pickup');
    const at = s.thief || (s.kind === 'medic' ? s.car : s.call.spot);
    for (let i = 0; i < 5; i++) w._spawnPuff(at.x + (i - 2) * 0.5, 1, at.z, { color: '#fffdf4', vy: 1.8, scale: 1.3, life: 0.8 });
    if (last) {
      w.note('rescueBest', s.stars);
      w.fireConfetti({ x: s.car.x, y: 2.5, z: s.car.z });
      s.n += 1;
      this.stop(this._sum(s.stars >= RESCUE.calls * 3 ? '🏅 Ca trực hoàn hảo' : '🏁 Xong ca trực'));
      return;
    }
    w.cb.onToast?.(`${KINDS.get(s.kind).done} ${'⭐'.repeat(stars)} +💵 ${cash}`);
    if (!this._nextCall()) { s.n += 1; this.stop(this._sum('🏁 Hết ca trực')); return; }
    w._emitHud();
  }

  // ---------- what you see ----------
  _build() {
    if (this.root) return;
    const root = new THREE.Group();
    root.name = 'rescue';
    const glow = () => new THREE.MeshBasicMaterial({ vertexColors: true }); // not see-through: a paint the city already has
    const flame = mergePieces([['k', 0, 1.1, 0, 1.5, 2.2, 1.5, '#ff7a2a'], ['k', 0, 0.8, 0, 0.9, 1.5, 0.9, '#ffe14d']], { outlines: false }).geometry;
    this.flames = new THREE.InstancedMesh(flame, glow(), FLAMES.length);
    this.water = new THREE.InstancedMesh(mergePieces([['b', 0, 0, 0, 0.26, 0.26, 0.26, '#8fd8ff']], { outlines: false }).geometry, glow(), DROPS);
    for (const m of [this.flames, this.water]) m.frustumCulled = false;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5d73', transparent: true, opacity: 0.8, depthWrite: false }));
    this.patient = buildNpc3D('#fbf7ec', '#6ec6ff', '#ffb36b', 977, { faceVariant: 71 });
    this.thief = buildNpc3D('#26221f', '#3a3538', '#3a2a20', 978, { faceVariant: 72 });
    root.add(this.flames, this.water, this.ring, this.patient.root, this.thief.root);
    this.w.exteriorGroup.add(root);
    this.root = root;
  }

  _draw(dt) {
    const { w, shift: s } = this;
    const c = s.call;
    const t = w.elapsed;
    this.root.visible = !w.activeDoorBuilding;
    this.flames.visible = s.kind === 'fire';
    if (this.flames.visible) {
      const size = 0.7 + 1.1 * (c.heat / 190);
      FLAMES.forEach(([x, z, big], i) => {
        const k = size * big;
        this.flames.setMatrixAt(i, M.compose(AT.set(c.spot.x + x * size * 1.4, 0.1, c.spot.z + z * size * 1.4), Q.setFromAxisAngle(UP, t * 2 + i), SIZE.set(k, k * (1 + 0.28 * Math.sin(t * 11 + i * 2.1)), k)));
      });
      this.flames.instanceMatrix.needsUpdate = true;
      this.smokeT = (this.smokeT || 0) - dt;
      if (this.smokeT <= 0) { this.smokeT = 0.45; w._spawnPuff(c.spot.x, 2.6 * size, c.spot.z, { color: c.spraying ? '#f4f1ea' : '#5a544e', vy: 2.6, scale: 1.7, life: 1.2 }); }
    }
    this.water.visible = Boolean(c.spraying);
    if (c.spraying) {
      const from = s.car;
      for (let i = 0; i < DROPS; i++) {
        const k = (i / DROPS + t * 1.7) % 1;
        AT.set(from.x + (c.spot.x - from.x) * k, 2.9 + Math.sin(k * Math.PI) * 2.2 - k * 2.2, from.z + (c.spot.z - from.z) * k);
        this.water.setMatrixAt(i, M.makeTranslation(AT.x, AT.y, AT.z));
      }
      this.water.instanceMatrix.needsUpdate = true;
    }
    const goal = s.thief || (c.phase === 'back' ? s.hospital : c);
    this.ring.position.set(goal.x, 0.09, goal.z);
    this.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
    const sick = s.kind === 'medic' && c.phase === 'go';
    this.patient.root.visible = sick;
    if (sick) {
      this.patient.root.position.set(c.spot.x, 0.14, c.spot.z);
      this.patient.root.rotation.y = Math.atan2(c.x - c.spot.x, c.z - c.spot.z);
      this.patient.armR.rotation.x = -2.5 + Math.sin(t * 6) * 0.3;
    }
    this.thief.root.visible = Boolean(s.thief);
    if (s.thief) {
      const m = this.thief;
      m.root.position.set(s.thief.x, Math.abs(Math.sin(t * 9)) * 0.12, s.thief.z);
      m.root.rotation.y = s.thief.yaw;
      const swing = Math.sin(t * 13) * 0.9;
      m.legL.rotation.x = swing;
      m.legR.rotation.x = -swing;
      m.armL.rotation.x = -swing;
      m.armR.rotation.x = c.hold > 0 ? -2.8 : swing;
    }
  }
}
