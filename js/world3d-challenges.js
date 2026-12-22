// V_77: the star courses in the world: rings in the sky, buoys on the water. Rules: world3d-challenge-logic.js.
import * as THREE from '../vendor/three.module.min.js';
import {
  CHALLENGES, CHALLENGE_BY_ID, KINDS, STAR_MAX, cleanStars, gateYaw, newRun, settle, starTotal, starsFor, stepRun,
} from './world3d-challenge-logic.js?v=77';
import { badgeSprite } from './world3d-art.js?v=77';
import { formatLap } from './world3d-trial-logic.js?v=77';
import { earnCash } from './world3d-logic.js?v=77';
import { loadJSON, saveJSON } from './storage.js?v=77';
import * as audio from './audio.js?v=77';

const GATES_MAX = Math.max(...CHALLENGES.map((c) => c.gates.length));
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const AT = new THREE.Vector3();
const SIZE = new THREE.Vector3();
const COLOR = new THREE.Color();
const NEXT = '#ffe14d';
const LATER = '#ffffff';
const START = { ring: '#4df5ff', buoy: '#ff7b54' };
const BADGE_M = 260; // a start's badge shows within this distance

/** Two buoys and a banner between them, for a gate 14 m wide. White: the instance colours it. */
function buoyGeometry() {
  const parts = [];
  for (const x of [-7, 7]) {
    parts.push(new THREE.CylinderGeometry(0.9, 1.1, 1, 10).translate(x, 0.4, 0));
    parts.push(new THREE.ConeGeometry(0.75, 2.2, 10).translate(x, 2, 0));
    parts.push(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 5).translate(x, 4.6, 0));
  }
  parts.push(new THREE.BoxGeometry(14, 0.7, 0.1).translate(0, 6, 0));
  const pos = [];
  const nor = [];
  for (const part of parts) {
    const g = part.toNonIndexed();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    part.dispose();
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

export class StarCourses {
  constructor(world) {
    this.w = world;
    this.run = newRun();
    this.best = cleanStars(loadJSON('w3d-stars', null));
    this.shown = '';
    this.root = new THREE.Group();
    this.root.name = 'star-courses';
    const geo = { ring: new THREE.TorusGeometry(7.4, 0.55, 8, 28), buoy: buoyGeometry() };
    // One mesh for all starts of a kind, one for the gates of the course being flown.
    this.starts = {};
    this.gates = {};
    for (const kind of Object.keys(geo)) {
      const list = CHALLENGES.filter((c) => c.kind === kind);
      const starts = this._instances(geo[kind], list.length, 1);
      list.forEach((c, i) => this._put(starts, i, c, 0, START[kind]));
      starts.count = list.length;
      this.starts[kind] = starts;
      this.gates[kind] = this._instances(geo[kind], GATES_MAX, 0.9);
    }
    this.badges = CHALLENGES.map((c) => {
      const b = badgeSprite(KINDS[c.kind].emoji, { bg: '#fff3c4', size: 3.4, fontSize: 42 });
      b.position.set(c.gates[0].x, c.gates[0].y + (c.kind === 'ring' ? 11 : 9), c.gates[0].z);
      b.visible = false;
      this.root.add(b);
      return b;
    });
    world.exteriorGroup.add(this.root);
  }

  _instances(geo, n, opacity) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: opacity < 1, opacity }), n);
    mesh.frustumCulled = false;
    mesh.setColorAt(0, COLOR.set(NEXT)); // V_39: the first colour picks the shader
    mesh.count = 0;
    this.root.add(mesh);
    return mesh;
  }

  _put(mesh, i, c, gate, color, size = 1) {
    const g = c.gates[gate];
    M.compose(AT.set(g.x, g.y, g.z), Q.setFromAxisAngle(UP, gateYaw(c.gates, gate)), SIZE.setScalar(size));
    mesh.setMatrixAt(i, M);
    mesh.setColorAt(i, COLOR.set(color));
  }

  get active() { return this.run.id ? CHALLENGE_BY_ID.get(this.run.id) : null; }

  /** Where the arrow and the GPS lead while a course runs. */
  nextGate() { return this.active?.gates[this.run.next] || null; }

  /** The rows for the map screen. */
  list() {
    return {
      stars: starTotal(this.best),
      max: STAR_MAX,
      rows: CHALLENGES.map((c) => ({
        id: c.id, name: c.name, emoji: KINDS[c.kind].emoji, need: KINDS[c.kind].need, x: c.x, z: c.z,
        stars: starsFor(c, this.best.get(c.id)), best: this.best.has(c.id) ? formatLap(this.best.get(c.id)) : null, goal: formatLap(c.goals[2]),
      })),
    };
  }

  /** Pin a course's start on the map. */
  pin(id) {
    const c = CHALLENGE_BY_ID.get(id);
    if (!c) return false;
    this.w.pinPlace({ x: c.x, z: c.z });
    this.w.cb.onToast?.(`${KINDS[c.kind].emoji} ${c.name}: ${KINDS[c.kind].need} qua cổng đầu tiên`);
    return true;
  }

  // ---------- per frame ----------

  step(dt) {
    const w = this.w;
    const v = w.inCar && !w.activeDoorBuilding && !w.photoMode ? w.inCar : null;
    const out = stepRun(this.run, v, dt);
    this.run = out.st;
    if (out.event) this._tell(out);
    this._draw();
    const chip = this.run.id ? { time: formatLap(this.run.t), gate: this.run.next, gates: this.active.gates.length, best: this.best.has(this.run.id) ? formatLap(this.best.get(this.run.id)) : null } : null;
    const label = chip ? Object.values(chip).join('|') : '';
    if (label === this.shown) return;
    this.shown = label;
    w.cb.onTrial?.(chip);
  }

  _tell({ event, id, time }) {
    const w = this.w;
    const c = CHALLENGE_BY_ID.get(id);
    const { emoji } = KINDS[c.kind];
    w._pinPlan = null; // the GPS line now leads somewhere else
    if (event === 'start') {
      audio.play('pop');
      w.cb.onToast?.(`${emoji} ${c.name}: ${c.gates.length} cổng, 3 sao dưới ${formatLap(c.goals[2])}`);
    } else if (event === 'gate') audio.play('ding');
    else if (event === 'drop') w.cb.onToast?.(`${emoji} Rớt vòng rồi, quay lại cổng đầu nha!`);
    else if (event === 'finish') this._finish(c, time);
    this._gatesFor = null;
  }

  _finish(c, time) {
    const w = this.w;
    const old = this.best.get(c.id);
    const res = settle(c, time, old);
    this.best.set(c.id, res.best);
    saveJSON('w3d-stars', Object.fromEntries(this.best));
    w.cash = earnCash(w.cash, res.cash);
    saveJSON('w3d-cash', w.cash);
    w.note('stars', starTotal(this.best));
    w.note('courses');
    if (res.gained) w.fireConfetti();
    audio.play(res.gained || res.record ? 'stunt' : 'taskDone');
    const next = c.goals[res.stars];
    w.cb.onStuntJump?.({
      title: `${'⭐'.repeat(res.stars)}${'☆'.repeat(3 - res.stars)} ${c.name}`,
      statsText: `${formatLap(time)}${old && res.record ? ' • kỷ lục mới' : ''}${next ? ` • sao tới: ${formatLap(next)}` : ''} • +💵 ${res.cash}`,
      reward: res.cash,
    });
    w._emitHud();
  }

  _draw() {
    const c = this.active;
    const key = c ? `${c.id}|${this.run.next}` : '';
    const p = this.w.player;
    CHALLENGES.forEach((q, i) => { this.badges[i].visible = !c && Math.hypot(q.x - p.x, q.z - p.z) < BADGE_M; });
    if (key === this._gatesFor) return;
    this._gatesFor = key;
    for (const kind of Object.keys(this.gates)) {
      const mesh = this.gates[kind];
      this.starts[kind].visible = !c;
      let n = 0;
      if (c?.kind === kind) {
        for (let i = this.run.next; i < c.gates.length; i++) this._put(mesh, n++, c, i, i === this.run.next ? NEXT : LATER, i === this.run.next ? 1.08 : 0.8);
      }
      mesh.count = n;
      if (!n) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
}
