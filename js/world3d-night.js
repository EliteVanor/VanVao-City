// V_75: the night market and the crowd tide in the world. Rules: world3d-night-logic.js.
import * as THREE from '../vendor/three.module.min.js';
import {
  MARKET, STALLS, TIDE, addLane, marketOpen, stallAt, tideMove,
} from './world3d-night-logic.js?v=103';
import { getDistrictAt, getTimeOfDayPalette } from './world3d-logic.js?v=103';
import { batchStaticMeshes, freezeStatic } from './world3d-batch.js?v=103';
import { mergePieces } from './world3d-kit.js?v=103';
import { buildNpc3D, getKitGlowMat, getKitMat, getSignMat, INK_LINE_MAT } from './world3d-art.js?v=103';

const AWNING = ['#ff5d73', '#ffe14d', '#4da6ff', '#7ce8c8', '#ff944d', '#b892ff', '#ff7eb6'];
const FOOD = ['#d9a441', '#ffd9a0', '#ffe14d', '#fff2c4', '#7cc957', '#59c959', '#8a6b4f', '#ff5d73', '#fff7d6', '#ffb347', '#c8e86b', '#ffcf7a', '#ff944d', '#ffe14d'];

/** The warm light on the ground between the stalls: one see-through sheet, no real lamp. */
function lightPool() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  for (const s of STALLS) {
    const x = ((s.x + 46) / 34) * 256;
    const y = ((s.front.z + 178) / 18) * 128;
    const r = g.createRadialGradient(x, y, 2, x, y, 44);
    r.addColorStop(0, 'rgba(255, 176, 84, 0.5)');
    r.addColorStop(1, 'rgba(255, 140, 60, 0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 18),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-29, 0.18, -169);
  return pool;
}

export class CityNight {
  constructor(world) {
    this.w = world;
    this.tideIn = 0;
    this.puffIn = 0;
    this.lane = [];
    this.places = null;
    this.root = new THREE.Group();
    this.root.name = 'night-market';
    this.lit = new THREE.Group(); // sellers, food and lamps: there only while the market is open
    this.lit.visible = false;
    this.root.add(this.lit);
    this._build();
    world.exteriorGroup.add(this.root);
    for (const s of STALLS) world._propItems.push({ kind: 'stall', x: s.x, z: s.z });
  }

  get open() { return marketOpen(getTimeOfDayPalette(this.w.timePhase).nightFactor); }

  /** The lane joins the sidewalks, so people really walk through the market. */
  joinGraph(graph) {
    this.lane = addLane(graph, MARKET.gate, MARKET.lane);
    this.places = graph.nodes.map((n, i) => (this.lane.includes(i) ? 'market' : getDistrictAt(n.x, n.z)?.id || 'none'));
    this.pull = new Map(this.lane.map((i) => [i, 5]));
  }

  // ---------- buying ----------

  /** The stall you stand at while the market is open. It has the shape of a vendor. */
  near() {
    const w = this.w;
    if (!this.open || w.activeDoorBuilding || w.inCar || w.combat?.dead || (w.player.y || 0) > 2) return null;
    const s = stallAt(w.player.x, w.player.z);
    return s && { kind: `market-${s.dish.id}`, market: true, stall: s, x: s.front.x, z: s.front.z };
  }

  interaction(v = this.near()) {
    const s = v?.stall || STALLS[0];
    return {
      id: MARKET.id, buildingId: MARKET.id, vendorKind: v?.kind || 'market', name: MARKET.name, workerName: s.seller,
      workerQuote: s.dish.line, helpLabel: null,
      items: [{ id: s.dish.id, name: `${s.dish.emoji} ${s.dish.name}`, price: s.dish.price, effect: s.dish.effect }],
    };
  }

  // ---------- per frame ----------

  step(dt) {
    const w = this.w;
    const open = this.open;
    if (open !== this.lit.visible) {
      this.lit.visible = open;
      const graph = w._sidewalkGraph();
      graph.pull = open ? this.pull : null;
    }
    this._smoke(dt, open);
    this.tideIn -= dt;
    if (this.tideIn > 0 || w._isGuest?.()) return; // the host's crowd is everyone's crowd
    this.tideIn = TIDE.everyS;
    this._tide();
  }

  _tide() {
    const w = this.w;
    const movable = w.npcs.filter((n) => n.walk && !n.dead && !n.seatedCarId && !(n.cs && n.cs.intent && n.cs.intent !== 'calm'));
    const move = tideMove(w._sidewalkGraph(), this.places, movable, { time: getTimeOfDayPalette(w.timePhase).mode, ...w._crowdView() });
    if (!move) return;
    const n = move.walker;
    const at = w._sidewalkGraph().nodes[move.node];
    Object.assign(n, { walk: move.walk, x: at.x, z: at.z, crossing: false });
    n.mesh.root.position.set(at.x, n.y || 0, at.z);
  }

  _smoke(dt, open) {
    const w = this.w;
    this.puffIn -= dt;
    if (!open || this.puffIn > 0 || w.activeDoorBuilding) return;
    this.puffIn = 0.45;
    const s = STALLS[Math.floor(Math.random() * STALLS.length)];
    if (Math.hypot(s.x - w.camera.position.x, s.z - w.camera.position.z) > 40) return;
    w._spawnPuff?.(s.x + 0.4, 1.7, s.z, { color: '#fff7ec', vy: 0.9, scale: 0.34, life: 1.4 });
  }

  // ---------- building ----------

  _build() {
    const solid = [];
    const food = [];
    const glow = [];
    const put = (list, s, shape, x, y, z, sx, sy, sz, color) => {
      const c = Math.cos(s.yaw);
      const r = Math.sin(s.yaw);
      list.push([shape, s.x + x * c + z * r, y, s.z - x * r + z * c, sx, sy, sz, color, s.yaw]);
    };
    STALLS.forEach((s, i) => {
      const tint = AWNING[i % AWNING.length];
      put(solid, s, 'b', 0, 0.5, 0.5, 2.9, 0.9, 0.9, i % 2 ? '#8f5d38' : '#a9b4bd');
      put(solid, s, 'b', 0, 0.99, 0.5, 3.0, 0.08, 1.05, '#fbf7ec');
      for (const sx of [-1.4, 1.4]) for (const sz of [-0.85, 0.95]) put(solid, s, 'b', sx, 1.55, sz, 0.09, 3.1, 0.09, '#6b4a30');
      for (let k = 0; k < 5; k++) put(solid, s, 'b', -1.24 + k * 0.62, 3.12, 0.1, 0.62, 0.1, 2.3, k % 2 ? '#fbf7ec' : tint);
      put(solid, s, 'b', 0, 2.98, 1.25, 3.1, 0.24, 0.05, tint);
      for (const sx of [-0.75, 0.75]) put(solid, s, 'c', sx, 0.24, 1.75, 0.4, 0.44, 0.4, i % 2 ? '#ff5d73' : '#4da6ff'); // plastic stools
      // What is on the counter at night: a pan, a pile of food, two bowls.
      put(food, s, 'c', 0.55, 1.09, 0.45, 0.62, 0.12, 0.62, '#2b2f36');
      put(food, s, 'c', 0.55, 1.17, 0.45, 0.5, 0.06, 0.5, FOOD[i]);
      for (let k = 0; k < 5; k++) put(food, s, 'b', -0.95 + (k % 3) * 0.3, 1.11 + (k > 2 ? 0.16 : 0), 0.45, 0.24, 0.15, 0.24, FOOD[(i + k) % FOOD.length]);
      put(glow, s, 'b', 0, 2.84, 1.0, 2.6, 0.09, 0.12, i % 2 ? '#ffe9a8' : '#ffd166');
      put(glow, s, 'c', -1.05, 2.45, 1.05, 0.42, 0.48, 0.42, i % 3 ? '#ff6b57' : '#ffe14d'); // a lantern
    });
    // Bulbs across the lane and the gate on the avenue.
    for (let x = MARKET.x0; x <= -15; x += 4.2) {
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        glow.push(['b', x + 2.1, 4.3 - Math.sin(u * Math.PI) * 0.8, -175 + u * 12, 0.22, 0.26, 0.22, k % 2 ? '#ffe9a8' : '#ff9e6b']);
      }
    }
    for (const z of [-174.6, -163.4]) solid.push(['b', -14.4, 2.2, z, 0.4, 4.4, 0.4, '#b3121f']);
    solid.push(['b', -14.4, 4.5, -169, 0.5, 0.3, 12.2, '#b3121f']);
    const add = (parent, pieces, mat, outlines) => {
      const { geometry, edges } = mergePieces(pieces, { outlines, minOutline: 0.4 });
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.receiveShadow = outlines;
      parent.add(mesh);
      if (!edges) return;
      const lines = new THREE.LineSegments(edges, INK_LINE_MAT);
      lines.userData.ink = true;
      parent.add(lines);
    };
    add(this.root, solid, getKitMat(), true);
    add(this.lit, food, new THREE.MeshBasicMaterial({ vertexColors: true }), true); // lit by the lamp above it
    add(this.lit, glow, getKitGlowMat(this.w.nightGlowList), false);
    this.lit.add(lightPool());
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 7.5), getSignMat('🏮 CHỢ ĐÊM', '#b3121f', '#ffe14d'));
    sign.position.set(-14.4, 3.7, -169);
    this.root.add(sign);
    // The sellers stand still, so all fourteen merge into a handful of draws.
    const sellers = new THREE.Group();
    STALLS.forEach((s, i) => {
      const m = buildNpc3D(AWNING[(i + 2) % AWNING.length], '#2b3a55', i % 2 ? '#d9b36c' : '#fbf7ec', 700 + i, { faceVariant: i % 5, job: i % 2 ? 'vendor' : 'chef' });
      m.root.position.set(s.x - Math.sin(s.yaw) * 0.35, 0, s.z - Math.cos(s.yaw) * 0.35);
      m.root.rotation.y = s.yaw;
      m.armL.rotation.x = -0.7;
      m.armR.rotation.x = -1.0;
      sellers.add(m.root);
    });
    this.lit.add(sellers);
    batchStaticMeshes(sellers, { oneShadow: true });
    freezeStatic(this.root);
  }
}
