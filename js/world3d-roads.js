// V_82: stars on the road, and the drift boost, in the world. Rules: world3d-road-logic.js, world3d-drift-logic.js,
// world3d-trial-logic.js (laps, V_50) and the table in world3d-challenge-logic.js. Saved with the star courses.
import * as THREE from '../vendor/three.module.min.js';
import { CHALLENGES, CHALLENGE_BY_ID, KINDS, formatResult, isBetter, starsFor } from './world3d-challenge-logic.js?v=136';
import { ROAD, TRAPS, JUMP_BY_RAMP, ZONES, isRoadVehicle, stepTraps, stepZone, zoneStart } from './world3d-road-logic.js?v=136';
import { SPEED_LINES, boostMul, boostStart, landRoll, settleRoll, speedLineCount, stepBoost } from './world3d-drift-logic.js?v=136';
import {
  TRIAL_COURSES, TRIAL_RULES, cleanTrialSave, formatLap, ghostAt, stepTrial, trialLegs, trialPoint, trialResult, trialStart,
} from './world3d-trial-logic.js?v=136';
import { mergeParts } from './world3d-challenges.js?v=136';
import { badgeSprite, buildVehicle3D } from './world3d-art.js?v=136';
import { PLATFORMS, VEHICLE_SPECS, getGroundHeight } from './world3d-logic.js?v=136';
import { shakeMul } from './settings-logic.js?v=136';
import { loadJSON, saveJSON } from './storage.js?v=136';
import * as audio from './audio.js?v=136';

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const AT = new THREE.Vector3();
const SIZE = new THREE.Vector3();
const COLOR = new THREE.Color();
const BY_STARS = ['#ffffff', '#e0a070', '#dfe8f0', '#ffd23f'];
const GATE = '#ff944d';
const BADGE_M = 110; // a badge shows within this distance
const LAPS = CHALLENGES.filter((c) => c.kind === 'course');
const SPOTS = CHALLENGES.filter((c) => !c.gates && KINDS[c.kind].vehicles.length); // the stall (V_101) has its own sign
const LEVEL_COLOR = ['#fff8ec', '#4df5ff', '#ff944d'];

/** An arch over the road: two posts and a board. White: the instance colours it by its stars. */
const archGeometry = () => mergeParts([
  ...[-8.7, 8.7].map((x) => new THREE.CylinderGeometry(0.22, 0.3, 7, 8).translate(x, 3.5, 0)),
  new THREE.BoxGeometry(17.4, 0.9, 0.3).translate(0, 7, 0),
  ...[-8.7, 8.7].map((x) => new THREE.BoxGeometry(0.9, 0.7, 0.9).translate(x * 0.82, 6.2, 0)),
]);

export class RoadStars {
  constructor(world) {
    this.w = world;
    this.boost = boostStart();
    this.traps = { last: null, off: null };
    this.zone = zoneStart();
    this.told = new Set(); // traps and zones that already explained themselves
    this.quietUntil = 0; // a star banner is up: the combo that banks now does not cover it
    this.roll = 0;
    this.course = TRIAL_COURSES[0];
    this.lap = trialStart();
    const more = loadJSON('w3d-trials', null);
    this.laps = new Map(TRIAL_COURSES.map((c, i) => [c.id, cleanTrialSave(i === 0 ? loadJSON('w3d-trial', null) : more && typeof more === 'object' && Object.hasOwn(more, c.id) ? more[c.id] : null)]));
    this.chip = '';
    this._build();
    world.exteriorGroup.add(this.root);
  }

  _instances(geo, n, material) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(material), n);
    mesh.frustumCulled = false;
    mesh.setColorAt(0, COLOR.set('#ffffff')); // V_39: the first colour picks the shader
    mesh.count = 0;
    this.root.add(mesh);
    return mesh;
  }

  _build() {
    this.root = new THREE.Group();
    this.root.name = 'road-stars';
    const soft = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
    this.arches = this._instances(archGeometry(), TRAPS.length, {});
    // Laps (and the gate a lap leads to) have a beam. Laps, the gate and the zones have a ring on the ground.
    this.beams = this._instances(new THREE.CylinderGeometry(0.6, 1.4, 40, 10, 1, true).translate(0, 20, 0), LAPS.length + 1, { ...soft, opacity: 0.28 });
    this.rings = this._instances(new THREE.RingGeometry(0.88, 1, 48).rotateX(-Math.PI / 2), LAPS.length + 1 + ZONES.length, { ...soft, opacity: 0.7 });
    this.badges = SPOTS.map((c) => {
      const b = badgeSprite(KINDS[c.kind].emoji, { bg: '#fff3c4', size: 2.6, fontSize: 42 });
      b.position.set(c.x, c.kind === 'speed' ? 9.4 : c.kind === 'jump' ? 11 : 7, c.z);
      b.visible = false;
      this.root.add(b);
      return b;
    });
    const spec = VEHICLE_SPECS.find((v) => v.id === 'stunt-racer');
    this.ghost = buildVehicle3D({ ...spec, id: 'trial-ghost' }).root;
    const see = new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.38, depthWrite: false });
    this.ghost.traverse((o) => {
      if (o.isMesh || o.isLineSegments || o.isLine) o.material = see;
      if (o.isSprite) o.visible = false;
      o.castShadow = false;
      o.receiveShadow = false;
    });
    this.ghost.name = 'trial-ghost';
    this.ghost.visible = false;
    // Speed lines ride with the camera (see `draw`): thin boxes around the edge of the view.
    this.lines = this._instances(new THREE.BoxGeometry(0.012, 0.012, 1), SPEED_LINES.max, { transparent: true, opacity: 0.4, depthWrite: false });
    this.lines.visible = false;
    this.lineAt = Array.from({ length: SPEED_LINES.max }, (_, i) => ({ a: i * 2.39996, r: 1.25 + ((i * 7) % 5) * 0.16, z: ((i * 13) % 26) / 26 }));
    for (let i = 0; i < SPEED_LINES.max; i++) this.lines.setColorAt(i, COLOR.set('#ffffff'));
    this.root.add(this.ghost);
    this.paint();
  }

  _put(mesh, i, x, y, z, yaw, size, color) {
    M.compose(AT.set(x, y, z), Q.setFromAxisAngle(UP, yaw), SIZE.set(size, 1, size));
    mesh.setMatrixAt(i, M);
    mesh.setColorAt(i, COLOR.set(color));
  }

  /** Place everything and colour it by its stars. Only when a star or the lap's next gate changes. */
  paint() {
    const best = this.w.challenges.best;
    const color = (c) => BY_STARS[starsFor(c, best.get(c.id))];
    const floor = (p) => (getGroundHeight(p.x, 200, p.z, PLATFORMS) || 0) + 0.14;
    TRAPS.forEach((c, i) => this._put(this.arches, i, c.x, 0, c.z, c.yaw, 1, color(c)));
    this.arches.count = TRAPS.length;
    let n = 0;
    const flag = (p, tint) => {
      this._put(this.beams, n, p.x, 0, p.z, 0, 1, tint);
      this._put(this.rings, n, p.x, floor(p), p.z, 0, 9, tint);
      n += 1;
    };
    if (this.lap.running) flag(trialPoint(this.lap.next, this.course), GATE);
    else for (const c of LAPS) flag(c, color(c));
    this.beams.count = n;
    for (const c of ZONES) this._put(this.rings, n++, c.x, floor(c), c.z, 0, ROAD.zoneR, color(c));
    this.rings.count = n;
    for (const m of [this.arches, this.beams, this.rings]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }

  // ---------- what the world asks ----------

  /** The factor on the driven car's top speed. */
  get push() { return boostMul(this.boost); }

  get boosting() { return this.push > 1.04; }

  /** Where the arrow and the GPS lead during a lap. */
  nextGate() { return this.lap.running && this.w.challenges.leads(this.course.id, this.lap.next) ? trialPoint(this.lap.next, this.course) : null; }

  // ---------- per frame ----------

  /** Right after the driven ground car moved: the boost and the drift zone. The V_49 combo has stepped already. */
  slide(dt, car, crashed) {
    const w = this.w;
    const out = stepBoost(this.boost, { drifting: car.drifting, steer: w._steer, speed: car.speed, crashed }, dt);
    this.boost = out.st;
    if (out.event === 'level') {
      audio.play(out.level === 2 ? 'ding' : 'pop');
      w.buzz('drift');
    } else if (out.event === 'boost') {
      audio.play('nitro');
      w.buzz('step');
      w.note('boosts');
    }
    const z = stepZone(this.zone, car, w.driftCombo, dt, { crashed });
    this.zone = z.st;
    if (z.event) this._zone(z);
  }

  /** The smoke of a slide shows the charge. */
  get smoke() { return LEVEL_COLOR[this.boost.level]; }

  /** A landing at `fall` m/s tips the picture a little. */
  landed(fall) {
    const side = this.w._steer < 0 ? -1 : 1;
    this.roll = landRoll(fall, side) * shakeMul(this.w.comfort) || this.roll;
  }

  /** V_82: a long jump ended. True when it earned something, so the plain stunt banner stays away. */
  jumped(ramp, distance) {
    const c = JUMP_BY_RAMP.get(ramp);
    return Boolean(c && isRoadVehicle(this.w.inCar) && this._result(c, distance));
  }

  step(dt) {
    const w = this.w;
    const car = isRoadVehicle(w.inCar) && !w.activeDoorBuilding && !w.photoMode && !w.party.on ? w.inCar : null; // V_98: no lap inside a race
    if (!car) {
      if (this.boost.level || this.boost.left) this.boost = boostStart();
      if (this.zone.id) this.zone = zoneStart();
    }
    const trap = stepTraps(this.traps, car);
    this.traps = trap.st;
    if (trap.hit) this._trap(trap.hit);
    this._lap(w.carJob(this.lap.running) ? null : car, dt);
    this._chip();
    const p = w.player;
    const busy = this.lap.running || Boolean(this.zone.id) || w.party.on;
    this.beams.visible = this.rings.visible = !w.party.on;
    SPOTS.forEach((c, i) => { this.badges[i].visible = !busy && Math.hypot(c.x - p.x, c.z - p.z) < BADGE_M; });
    this.roll = settleRoll(this.roll, dt);
    this._lines(car, dt);
  }

  _lines(car, dt) {
    const w = this.w;
    const n = car ? speedLineCount(car.speed, car.maxSpeed, shakeMul(w.comfort)) : 0;
    this.lines.visible = n > 0;
    this.lines.count = n;
    if (!n) return;
    const fast = Math.min(3, Math.abs(car.speed) / 16);
    for (let i = 0; i < n; i++) {
      const l = this.lineAt[i];
      l.z = (l.z + dt * fast) % 1;
      const long = 0.5 + fast * 0.35;
      M.compose(AT.set(Math.cos(l.a) * l.r * 1.25, Math.sin(l.a) * l.r * 0.8, -5 + l.z * 3.6), Q.identity(), SIZE.set(1, 1, long));
      this.lines.setMatrixAt(i, M);
    }
    this.lines.instanceMatrix.needsUpdate = true;
  }

  /** Once the camera has its place for this frame. */
  follow(camera) {
    if (!this.lines.visible) return;
    this.lines.position.copy(camera.position);
    this.lines.quaternion.copy(camera.quaternion);
  }

  _trap({ id, value }) {
    const w = this.w;
    const c = CHALLENGE_BY_ID.get(id);
    w.note('trapBest', value);
    if (this._result(c, value)) return;
    const first = !this.told.has(id);
    this.told.add(id);
    if (first || value >= c.goals[0]) w.cb.onToast?.(`📸 ${formatResult(c, value)}${first ? ` • 3 sao: ${formatResult(c, c.goals[2])}` : ''}`);
  }

  _zone({ event, id, points }) {
    const w = this.w;
    const c = CHALLENGE_BY_ID.get(id);
    if (event === 'start') {
      if (!this.told.has(id)) w.cb.onToast?.(`🌀 ${c.name}: drift trong vòng, 3 sao từ ${formatResult(c, c.goals[2])}`);
      this.told.add(id);
      return;
    }
    if (event !== 'finish') return;
    w.note('zoneBest', points);
    if (!this._result(c, points) && points >= 30) w.cb.onToast?.(`🌀 ${formatResult(c, points)} • kỷ lục ${formatResult(c, w.challenges.best.get(id) ?? points)}`);
  }

  /** Settle a result with the shared stars. Shows the banner, and returns true, only for a new star or a record with a star. */
  _result(c, value) {
    const w = this.w;
    const old = w.challenges.best.get(c.id);
    const res = w.challenges.award(c, value, 0);
    if (res.gained) this.paint();
    if (!res.stars || !(res.gained || isBetter(c, value, old))) return false;
    this.quietUntil = w.elapsed + 3;
    w.challenges.banner(c, value, old, res, res.cash);
    return true;
  }

  // ---------- laps (V_50, out of world3d.js) ----------

  _lap(car, dt) {
    const w = this.w;
    if (!this.lap.running && car) this.course = TRIAL_COURSES.find((c) => Math.hypot(car.x - c.start.x, car.z - c.start.z) <= TRIAL_RULES.gateR) || this.course;
    const { course } = this;
    const out = stepTrial(this.lap, car, dt, course);
    this.lap = out.st;
    if (out.event) {
      w._pinPlan = null;
      if (out.event === 'start') {
        audio.play('pop');
        w.cb.onToast?.(`🏁 ${course.name}: qua ${course.gates.length} cổng rồi về vạch!`);
      } else if (out.event === 'gate') audio.play('ding');
      else if (out.event === 'abort') w.cb.onToast?.('🏁 Đã hủy vòng đua');
      else {
        this._finish(out);
        if (w.carJob()) this.lap = trialStart(); // V_132: no flying lap with goods on board
      }
      this.paint();
    }
    const best = this.laps.get(course.id);
    const pose = this.lap.running && best?.ghost.length ? ghostAt(best.ghost, this.lap.t) : null;
    this.ghost.visible = Boolean(pose && !pose.done);
    if (!this.ghost.visible) return;
    this.ghost.position.set(pose.x, getGroundHeight(pose.x, 200, pose.z, PLATFORMS) || 0, pose.z);
    this.ghost.rotation.y = pose.yaw;
  }

  _finish({ time, ghost }) {
    const w = this.w;
    const { id } = this.course;
    const old = this.laps.get(id)?.best;
    const pay = trialResult(time, old);
    if (pay.record) {
      this.laps.set(id, { best: time, ghost });
      if (id === TRIAL_COURSES[0].id) saveJSON('w3d-trial', this.laps.get(id));
      else saveJSON('w3d-trials', Object.fromEntries(TRIAL_COURSES.slice(1).filter((c) => this.laps.get(c.id)).map((c) => [c.id, this.laps.get(c.id)])));
    }
    w.note('laps');
    const c = CHALLENGE_BY_ID.get(id);
    const res = w.challenges.award(c, time, pay.cash);
    audio.play(pay.record ? 'stunt' : 'taskDone');
    if (pay.record && !res.gained) w.fireConfetti();
    w.challenges.banner(c, time, old, res, res.cash, { quiet: true });
  }

  _chip() {
    const w = this.w;
    let chip = null;
    if (this.lap.running) {
      const best = this.laps.get(this.course.id)?.best;
      chip = { time: formatLap(this.lap.t), gate: this.lap.next, gates: trialLegs(this.course), best: best ? formatLap(best) : null };
    } else if (this.zone.id) {
      chip = { text: `🌀 ${Math.ceil(ROAD.zoneS - this.zone.t)}s · ${Math.round(this.zone.points)}` };
    }
    const label = chip ? Object.values(chip).join('|') : '';
    if (label === this.chip) return;
    this.chip = label;
    w.cb.onTrial?.(chip);
  }

  /** Laps driven before V_82 count for their stars. */
  seed() {
    const { best } = this.w.challenges;
    for (const c of LAPS) if (!best.has(c.id) && this.laps.get(c.id)) best.set(c.id, this.laps.get(c.id).best);
  }
}
