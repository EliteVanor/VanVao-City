// V_73: the street at work: people near you make remarks, and umbrellas open when it rains.
// Rules and lines: world3d-talk-logic.js. All umbrellas are one InstancedMesh, so one draw call.
import * as THREE from '../vendor/three.module.min.js';
import { TALK, UMBRELLA, nextTalkIn, ownsUmbrella, pickLine, remember, stepUmbrella } from './world3d-talk-logic.js?v=119';
import { isWet } from './world3d-weather-logic.js?v=119';
import { getDistrictAt, getTimeOfDayPalette } from './world3d-logic.js?v=119';

/** Cone and pole in one geometry; the pole's dark vertex colour keeps it dark under any umbrella colour. */
function umbrellaGeometry() {
  const parts = [
    [new THREE.ConeGeometry(1.25, 0.5, 8).toNonIndexed(), [0.1, 3.0, 0], 1, 0],
    [new THREE.CylinderGeometry(0.035, 0.035, 2.05, 5).toNonIndexed(), [0.3, 1.9, 0.04], 0.16, 0.19],
  ];
  const pos = [];
  const nor = [];
  const col = [];
  for (const [g, at, shade, lean] of parts) {
    g.rotateZ(lean);
    g.translate(...at);
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) {
      // Every second panel is a little darker, like cloth between ribs.
      const c = shade === 1 && Math.floor(i / 3) % 2 ? 0.86 : shade;
      col.push(c, c, c);
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const LEAN = new THREE.Quaternion();
const WIND_AXIS = new THREE.Vector3(0.37, 0, -0.93); // across the storm wind (x 3.2, z 1.3)
const AT = new THREE.Vector3();
const SIZE = new THREE.Vector3();
const COLOR = new THREE.Color();

export class StreetPeople {
  constructor(world, scene) {
    this.w = world;
    this.talkIn = nextTalkIn();
    this.recent = [];
    this.open = 0;
    const mesh = new THREE.InstancedMesh(
      umbrellaGeometry(),
      new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      UMBRELLA.max,
    );
    mesh.name = 'umbrellas';
    mesh.frustumCulled = false;
    mesh.setColorAt(0, COLOR.set(UMBRELLA.colors[0])); // V_39: the first colour picks the shader
    mesh.count = 0;
    scene.add(mesh);
    this.mesh = mesh;
  }

  raining() { return isWet(this.w.weatherState?.active); }

  storm() { return this.w.weatherState?.active === 'storm'; }

  /** What there is to talk about now. */
  now() {
    const w = this.w;
    const at = w.getWorldAnchorPos();
    return {
      stars: w.wanted?.stars || 0,
      fire: w.cars.some((c) => c.wk?.state === 'burning' && Math.hypot(c.x - at.x, c.z - at.z) < 30),
      weather: w.weatherState?.active,
      time: getTimeOfDayPalette(w.timePhase).mode,
      district: getDistrictAt(at.x, at.z)?.id || null,
      inCar: Boolean(w.inCar),
      festival: w.festival.on?.id || w.tet.on?.id || null,
    };
  }

  /** What `npc` says if you honk, bump or stand near: news, or their own line. */
  line(npc) {
    if (npc.resident) return this.w.neighbours.line(npc); // V_102
    const line = pickLine(this.now(), npc.line, this.recent);
    this.recent = remember(this.recent, line);
    return line;
  }

  step(dt) {
    this._talk(dt);
    this._umbrellas(dt);
  }

  _talk(dt) {
    this.talkIn -= dt;
    if (this.talkIn > 0) return;
    this.talkIn = nextTalkIn();
    const w = this.w;
    if (w.activeDoorBuilding || w.photoMode || w.combat?.dead) return;
    const p = w.player;
    if ((p.y || 0) > 4) return;
    let best = null;
    let bestD = TALK.nearM;
    for (const npc of w.npcs) {
      if (npc.dead || npc.seatedCarId || npc.bubble || !npc.mesh.root.visible || (npc.cs?.intent && npc.cs.intent !== 'calm')) continue;
      const d = Math.hypot(npc.x - p.x, npc.z - p.z);
      if (d < bestD) { bestD = d; best = npc; }
    }
    if (best) w._showNpcBubble(best, this.line(best));
  }

  _umbrellas(dt) {
    this.open = stepUmbrella(this.open, this.raining(), dt);
    const mesh = this.mesh;
    const storm = this.storm();
    let n = 0;
    if (this.open > 0 && !this.w.activeDoorBuilding) {
      const cam = this.w.camera.position;
      const far = UMBRELLA.farM ** 2;
      for (const npc of this.w.npcs) {
        if (n >= UMBRELLA.max) break;
        const root = npc.mesh.root;
        if (npc.dead || npc.seatedCarId || !root.visible || !ownsUmbrella(npc)) continue;
        if ((root.position.x - cam.x) ** 2 + (root.position.z - cam.z) ** 2 > far) continue;
        AT.copy(root.position);
        SIZE.set(this.open, 0.4 + 0.6 * this.open, this.open);
        Q.setFromAxisAngle(UP, root.rotation.y);
        // V_79: storm wind pulls the umbrella over, each one in its own time.
        if (storm) Q.premultiply(LEAN.setFromAxisAngle(WIND_AXIS, 0.42 + Math.sin(this.w.elapsed * 5 + npc.index) * 0.16));
        mesh.setMatrixAt(n, M.compose(AT, Q, SIZE));
        mesh.setColorAt(n, COLOR.set(UMBRELLA.colors[npc.index % UMBRELLA.colors.length]));
        n += 1;
      }
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
}
