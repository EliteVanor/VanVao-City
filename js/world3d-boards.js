// V_83: the smash boards in the world. Rules and places: world3d-boards-logic.js. One draw for all of them.
import * as THREE from '../vendor/three.module.min.js';
import { BOARDS, boardCash, cleanBoards, placeBoards, smashed } from './world3d-boards-logic.js?v=105';
import { DISTRICTS, PLATFORMS, ROOF_PLATFORMS, earnCash, getGroundHeight } from './world3d-logic.js?v=105';
import { mergeParts } from './world3d-challenges.js?v=105';
import { loadJSON, saveJSON } from './storage.js?v=105';
import * as audio from './audio.js?v=105';

const SEE_M = 170;
const WOOD = ['#e8a04c', '#fff3c4', '#ff5d73', '#26221f'];
const M = new THREE.Matrix4();
const GONE = new THREE.Matrix4().makeScale(0, 0, 0);

/** Two posts, three planks and a cat face that dares you. Colours sit in the vertices. */
function boardGeometry() {
  const box = (w, h, d, x, y, z, roll = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(roll).translate(x, y, z);
  const tri = (x) => new THREE.ConeGeometry(0.22, 0.42, 4).translate(x, 2.02, 0.09);
  const sets = [
    [box(0.16, 2.3, 0.16, -1.15, 1.15, -0.06), box(0.16, 2.3, 0.16, 1.15, 1.15, -0.06), box(2.7, 0.5, 0.1, 0, 0.55, 0, 0.03), box(2.6, 0.5, 0.1, 0, 1.1, 0, -0.04), box(2.7, 0.5, 0.1, 0, 1.66, 0, 0.02)],
    [new THREE.CylinderGeometry(0.62, 0.62, 0.08, 18).rotateX(Math.PI / 2).translate(0, 1.4, 0.08), tri(-0.38), tri(0.38), new THREE.CylinderGeometry(0.62, 0.62, 0.08, 18).rotateX(Math.PI / 2).translate(0, 1.4, -0.12)],
    [box(0.62, 0.1, 0.05, 0, 1.18, 0.14), box(1.7, 0.16, 0.06, 0, 0.45, 0.07, 0.35), box(1.7, 0.16, 0.06, 0, 0.45, 0.07, -0.35), box(1.7, 0.2, 0.06, 0, 1.4, -0.18, 0.78), box(1.7, 0.2, 0.06, 0, 1.4, -0.18, -0.78)],
    [box(0.12, 0.2, 0.05, -0.22, 1.52, 0.14), box(0.12, 0.2, 0.05, 0.22, 1.52, 0.14)],
  ];
  const tint = [];
  const c = new THREE.Color();
  const parts = sets.map((list, i) => {
    const g = mergeParts(list);
    c.set(WOOD[i]);
    for (let k = 0; k < g.attributes.position.count; k++) {
      const shade = 0.78 + 0.22 * Math.abs(g.attributes.normal.getZ(k)); // no light on it: the sides are darker
      tint.push(c.r * shade, c.g * shade, c.b * shade);
    }
    return g;
  });
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) out.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((g) => [...g.attributes[name].array]), 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  return out;
}

export class SmashBoards {
  constructor(world) {
    this.w = world;
    this.found = cleanBoards(loadJSON('w3d-boards', null));
    this.list = placeBoards(ROOF_PLATFORMS, (x, z) => getGroundHeight(x, 0.5, z, PLATFORMS) || 0);
    this.last = null;
    this.mesh = new THREE.InstancedMesh(boardGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), this.list.length);
    this.mesh.name = 'smash-boards';
    this.mesh.frustumCulled = false;
    this.list.forEach((b, i) => this._put(b, i));
    world.exteriorGroup.add(this.mesh);
  }

  _put(b, i) {
    this.mesh.setMatrixAt(i, this.found.has(b.id) ? GONE : M.makeRotationY(b.yaw).setPosition(b.x, b.y, b.z));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  get total() { return BOARDS.length; }

  /** For the full map: the boards of the districts the player has been to. */
  marks() {
    const been = new Set(this.w.book.p.sets.districts || []);
    return this.list
      .filter((b) => this.found.has(b.id) || been.has(DISTRICTS.find((d) => b.x >= d.minX && b.x < d.maxX && b.z >= d.minZ && b.z < d.maxZ)?.id))
      .map((b) => ({ x: b.x, z: b.z, found: this.found.has(b.id) }));
  }

  step() {
    const w = this.w;
    if (w.activeDoorBuilding || w.photoMode || w.activeRide) { this.last = null; return; }
    const p = w.inCar || w.player;
    const here = { x: p.x, y: p.y || 0, z: p.z };
    const hit = this.last && smashed(this.list, this.found, this.last, here, Boolean(w.inCar));
    this.last = here;
    this.mesh.visible = this.list.some((b) => Math.abs(b.x - p.x) < SEE_M && Math.abs(b.z - p.z) < SEE_M && !this.found.has(b.id));
    if (hit) this._smash(hit);
  }

  _smash(b) {
    const w = this.w;
    this.found.add(b.id);
    this._put(b, this.list.indexOf(b));
    saveJSON('w3d-boards', [...this.found]);
    const n = this.found.size;
    const cash = boardCash(n);
    w.cash = earnCash(w.cash, cash);
    saveJSON('w3d-cash', w.cash);
    w.note('boards', n);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      w._spawnPuff(b.x + Math.cos(a) * 0.6, b.y + 0.6 + (i % 3) * 0.5, b.z + Math.sin(a) * 0.6, { color: WOOD[i % 3], vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vy: 2.4, scale: 0.55, life: 0.6 });
    }
    audio.play('thud');
    audio.play(cash > 50 ? 'stunt' : 'ding');
    w.buzz('step');
    w.shake(0.25);
    if (cash > 50) w.fireConfetti();
    w.cb.onToast?.(`🪧 Bảng gỗ ${n}/${this.total} • +💵 ${cash}`);
    w._emitHud();
  }
}
