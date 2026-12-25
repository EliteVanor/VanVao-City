// V_102: the neighbours at work: twelve known people among the walkers, a talk with F, favours, hearts.
// Rules, lines and places: world3d-neighbours-logic.js. Where they stand comes from the hour, so it needs no
// message in a co-op room; hearts and favours belong to the player and stay on this screen.
import * as THREE from '../vendor/three.module.min.js';
import {
  NEIGHBOUR, allHearts, askLine, befriend, canAsk, catSpot, cleanNeighbourBook, dayPart, favourKind, favourName, favoursLeft, greet, heartRow, heartsFor,
  neighbourAt, neighbourLine, openDay, packNeighbourBook, thank, thanksLine,
} from './world3d-neighbours-logic.js?v=120';
import { HOBBIES } from './world3d-hobbies-logic.js?v=120';
import { BUILDINGS, earnCash, lerpAngle, localDayKey } from './world3d-logic.js?v=120';
import { doorPoint } from './world3d-city-logic.js?v=120';
import { FISHING_SPOTS } from './world3d-activities-logic.js?v=120';
import { albumEntry } from './world3d-album-logic.js?v=120';
import { nearestRoadPoint } from './world3d-gps-logic.js?v=120';
import { outOfSight } from './world3d-crowd-logic.js?v=120';
import { badgeSprite, getKitMat } from './world3d-art.js?v=120';
import { mergePieces } from './world3d-kit.js?v=120';
import { loadJSON, saveJSON } from './storage.js?v=120';
import * as audio from './audio.js?v=120';

const KEY = 'w3d-neighbours';
const AT = {}; // where someone should be now, filled for one person at a time
const SLOW_S = 0.2;
const WHITE = new THREE.Color('#ffffff');
const M = new THREE.Matrix4();
const PROP_M = 70; // their things are drawn this near
const CATCH_UP = 4.6; // m/s, for someone who fell behind (a talk, a bump)

/** The lost cat, face to +z, one mesh. */
const CAT = [
  ['b', 0, 0.3, -0.04, 0.3, 0.26, 0.56, '#ff9d4d'], ['b', 0, 0.3, -0.16, 0.31, 0.27, 0.08, '#d9742b'], ['b', 0, 0.3, 0.02, 0.31, 0.27, 0.08, '#d9742b'],
  ['b', 0, 0.52, 0.28, 0.36, 0.3, 0.28, '#ff9d4d'], ['b', 0, 0.45, 0.42, 0.18, 0.12, 0.04, '#fff3dc'], ['b', 0, 0.48, 0.45, 0.05, 0.04, 0.02, '#ff6b8a'],
  ['k', -0.12, 0.74, 0.26, 0.13, 0.16, 0.1, '#ff9d4d'], ['k', 0.12, 0.74, 0.26, 0.13, 0.16, 0.1, '#ff9d4d'],
  ['b', -0.09, 0.56, 0.425, 0.05, 0.07, 0.02, '#26221f'], ['b', 0.09, 0.56, 0.425, 0.05, 0.07, 0.02, '#26221f'],
  ...[[-0.1, 0.16], [0.1, 0.16], [-0.1, -0.24], [0.1, -0.24]].map(([x, z]) => ['b', x, 0.09, z, 0.09, 0.18, 0.09, '#fff3dc']),
  ['b', 0, 0.52, -0.36, 0.08, 0.42, 0.08, '#d9742b'],
];

/** Flowers in a pot: they stand at the home of someone who became a friend. */
function potGeometry() {
  return mergePieces([
    ['c', 0, 0.22, 0, 0.62, 0.44, 0.62, '#c8643c'], ['c', 0, 0.44, 0, 0.7, 0.08, 0.7, '#a94f2c'],
    ['b', 0, 0.62, 0, 0.5, 0.3, 0.5, '#4fa34a'], ['b', 0.05, 0.74, 0.04, 0.34, 0.22, 0.34, '#6cc35b', 0.6],
    ['k', -0.18, 0.88, 0.1, 0.18, 0.16, 0.18, '#ff5d73'], ['k', 0.16, 0.92, 0.12, 0.18, 0.16, 0.18, '#ffe14d'],
    ['k', 0.04, 0.98, -0.14, 0.18, 0.16, 0.18, '#ff7eb6'], ['k', -0.12, 0.9, -0.14, 0.16, 0.14, 0.16, '#fff7d6'],
  ], { outlines: false }).geometry;
}

const buildingDoor = (id) => doorPoint(BUILDINGS.find((b) => b.id === id));

export class Neighbours {
  constructor(world) {
    this.w = world;
    this.list = world.npcs.filter((n) => n.resident);
    this.book = cleanNeighbourBook(loadJSON(KEY, null));
    this.job = null; // { npc, kind, stage: 'go' | 'ride' | 'back', x, z }
    this.met = null; // who you are talking to: the next press asks what they need
    this.recent = new Map();
    this.tag = null;
    this.tagText = '';
    this.slowT = 0;
    this.later = null; // { t, words }: a toast that waits its turn
    this.root = new THREE.Group();
    this.root.name = 'neighbours';
    this.cat = new THREE.Mesh(mergePieces(CAT, { outlines: false }).geometry, getKitMat());
    this.cat.visible = false;
    this.pots = new THREE.InstancedMesh(potGeometry(), new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }), NEIGHBOUR.count);
    this.pots.name = 'friend-flowers';
    this.pots.frustumCulled = false; // shown only near one
    for (let i = 0; i < NEIGHBOUR.count; i++) this.pots.setColorAt(i, WHITE); // the same shader as the umbrellas
    this.pots.visible = false;
    this.root.add(this.cat, this.pots);
    for (const npc of this.list) {
      npc.hobby = HOBBIES[npc.resident.id];
      npc.prop = new THREE.Mesh(mergePieces(npc.hobby.pieces, { outlines: false }).geometry, getKitMat());
      npc.prop.position.set(npc.resident.at[0][0], 0, npc.resident.at[0][1]); // apart from the start, so the city batch paces each on its own
      npc.prop.visible = false;
      npc.busy = false; // at their place, doing their thing
      this.root.add(npc.prop);
    }
    world.exteriorGroup.add(this.root);
    this._plant();
    if (openDay(this.book, localDayKey())) this._save();
  }

  _save() { saveJSON(KEY, packNeighbourBook(this.book)); }

  hearts(npc) { return heartsFor(this.book, npc.resident.id); }

  // ---------- where they stand ----------

  /** From _stepNpcs, in place of a walker's step: a pure function of the hour, with a way back to it. */
  walk(npc, dt) {
    const w = this.w;
    const r = npc.resident;
    if (npc.waitT > 0) npc.waitT -= dt;
    const p = w.player;
    const close = !w.activeDoorBuilding && Math.hypot(p.x - npc.x, p.z - npc.z) < NEIGHBOUR.nearM * 2;
    neighbourAt(r, w.timePhase, AT);
    npc.busy = false;
    const dx = AT.x - npc.x;
    const dz = AT.z - npc.z;
    const off = Math.hypot(dx, dz);
    let yaw = AT.yaw;
    if (npc.errand) {
      // V_104: out of the car and over to the sidewalk.
      const ex = npc.errand.x - npc.x;
      const ez = npc.errand.z - npc.z;
      const d = Math.hypot(ex, ez);
      const go = Math.min(1, (NEIGHBOUR.speed * 1.4 * dt) / (d || 1));
      npc.x += ex * go;
      npc.z += ez * go;
      npc.standing = go >= 1;
      yaw = d > 0.05 ? Math.atan2(ex, ez) : npc.yaw;
      if (go >= 1) npc.errand = null;
    } else if (npc.waitT > 0 || npc.held) {
      npc.standing = true;
      yaw = close ? Math.atan2(p.x - npc.x, p.z - npc.z) : npc.yaw;
    } else if (off <= 0.4 + CATCH_UP * dt) {
      npc.x = AT.x;
      npc.z = AT.z;
      npc.standing = !AT.moving;
      npc.busy = npc.standing && AT.part < 3;
      // Whoever sits stays seated, the rest turn to you and leave their work for a moment.
      if (npc.standing && close && !npc.hobby.sit) { yaw = Math.atan2(p.x - npc.x, p.z - npc.z); npc.busy = false; }
    } else if (off < 12 || ((Math.abs(dx) < 0.6 || Math.abs(dz) < 0.6) && off < 60)) {
      // A straight way along their side of the block.
      npc.x += (dx / off) * CATCH_UP * dt;
      npc.z += (dz / off) * CATCH_UP * dt;
      npc.standing = false;
      yaw = Math.atan2(dx, dz);
    } else {
      // The hour was changed, or a car left them far off: they wait until nobody looks.
      npc.standing = true;
      yaw = npc.yaw;
      npc.lookT = (npc.lookT || 0) - dt; // asked twice a second, it makes a list each time
      if (npc.lookT <= 0) {
        npc.lookT = 0.5;
        if (this._unseen(npc.x, npc.z) && this._unseen(AT.x, AT.z)) { npc.x = AT.x; npc.z = AT.z; }
      }
    }
    npc.netMoving = !npc.standing;
    npc.yaw = lerpAngle(npc.yaw, yaw, Math.min(1, dt * 7));
  }

  /** From _stepNpcs, for the picture: hands at work. False: they stand or walk like anyone. */
  pose(npc) {
    if (!npc.busy) return false;
    const { arms: [rest, move, speed, left], sit = 0, bob = 0 } = npc.hobby;
    const { mesh } = npc;
    const s = Math.sin(npc.walkPhase * 0.6 * speed);
    mesh.root.position.set(npc.x, (npc.y || 0) - sit + Math.abs(s) * bob, npc.z);
    mesh.root.rotation.y = npc.yaw;
    mesh.legL.rotation.x = sit ? -1.35 : 0;
    mesh.legR.rotation.x = sit ? -1.35 : 0;
    mesh.armL.rotation.x = rest * left - s * move * left;
    mesh.armR.rotation.x = npc.waveT > 0 ? -2.7 + Math.sin(npc.walkPhase * 2.4) * 0.35 : rest + s * move;
    return true;
  }

  /** A guest's screen gets the place from the host: at work when that is where the hour puts them, looking at it. */
  netPose(npc) {
    neighbourAt(npc.resident, this.w.timePhase, AT);
    npc.busy = !AT.moving && AT.part < 3 && Math.hypot(AT.x - npc.x, AT.z - npc.z) < 0.6 && Math.cos(AT.yaw - npc.yaw) > 0.8;
    return this.pose(npc);
  }

  /** Their things stand at the place of the hour, while they are due there. */
  _props(cam, inside) {
    for (const npc of this.list) {
      const { prop } = npc;
      neighbourAt(npc.resident, this.w.timePhase, AT);
      prop.visible = !inside && !AT.moving && AT.part < 3 && Math.hypot(AT.x - cam.x, AT.z - cam.z) < PROP_M;
      if (!prop.visible) continue;
      prop.position.set(AT.x, 0.07, AT.z); // on top of the pavement
      prop.rotation.y = AT.yaw;
    }
  }

  /** Out of everyone's reach (140 m and more): just be there. */
  far(npc) {
    if (npc.held) return;
    neighbourAt(npc.resident, this.w.timePhase, AT);
    npc.x = AT.x;
    npc.z = AT.z;
    npc.yaw = AT.yaw;
    npc.standing = !AT.moving;
    npc.mesh.root.position.set(npc.x, npc.y || 0, npc.z);
  }

  _unseen(x, z) {
    const { players, cam } = this.w._crowdView();
    return outOfSight(x, z, players, cam);
  }

  /** The crowd keeper asks where a knocked-out neighbour comes back. */
  backSpot(npc) {
    neighbourAt(npc.resident, this.w.timePhase, AT);
    return this._unseen(AT.x, AT.z) ? { x: AT.x, z: AT.z, walk: null } : null;
  }

  // ---------- talking ----------

  line(npc) {
    const { id } = npc.resident;
    const recent = this.recent.get(id) || [];
    const line = neighbourLine(npc.resident, this.w.people.now(), { hearts: this.hearts(npc), last: this.book.last.get(id), recent });
    this.recent.set(id, [...recent, line].slice(-NEIGHBOUR.remember));
    return line;
  }

  _say(npc, text) {
    this.w._showNpcBubble(npc, text);
    npc.bubbleTimer = 3.6; // someone who talks to you stays readable a little longer
  }

  near() {
    const { w } = this;
    if (w.inCar || w.ridingCar || w.ridingPeerId || w.activeDoorBuilding || w.activeRide || w.photoMode || w.party.on || w.range.on
      || w.fishingState.phase !== 'idle' || w._deadLock() || (w.player.y || 0) > 1.5) return null;
    let best = null;
    let bestD = NEIGHBOUR.nearM;
    for (const npc of this.list) {
      if (npc.dead || npc.seatedCarId || (npc.cs?.intent && npc.cs.intent !== 'calm')) continue;
      const d = Math.hypot(npc.x - w.player.x, npc.z - w.player.z);
      if (d < bestD) { bestD = d; best = npc; }
    }
    return best;
  }

  /** What F does with `npc` now. The prompt, the touch button and the press all ask here. */
  _next(npc) {
    if (this.job?.npc === npc) return this.job.stage === 'back' ? 'give' : 'wait';
    const tale = this.w.stories.has(npc); // V_104: a story you are in comes first, a new one after hello
    if (tale && tale !== 'offer') return tale;
    if (this.w.tet.canWish(npc)) return 'wish'; // V_112
    if (this.met !== npc) return 'greet';
    if (tale) return tale;
    return !this.job && canAsk(this.book, npc.resident.id) && !this.w.stories.busyWith(npc) ? 'ask' : 'chat';
  }

  _kindName(npc, kind) { return favourName(npc.resident, kind, kind === 'photo' ? albumEntry(npc.resident.photo).name : ''); }

  hud() {
    const npc = this.w.stories.open ? null : this.near();
    if (!npc) return null;
    const act = this._next(npc);
    const what = act === 'ask' ? this._kindName(npc, favourKind(this.book, npc.resident.id)) : act === 'give' || act === 'wait' ? this._kindName(npc, this.job.kind) : act === 'offer' || act === 'story' ? this.w.stories.nameFor(npc) : '';
    return { name: npc.name, act, what };
  }

  act() {
    const npc = this.near();
    if (!npc) return false;
    const { w, book } = this;
    const { id } = npc.resident;
    if (openDay(book, localDayKey())) this._save();
    npc.waitT = 7;
    npc.waveT = 0;
    const act = this._next(npc);
    this.met = npc;
    if ((act === 'story' || act === 'sing' || act === 'offer') && w.stories.meet(npc)) { w._emitHud(); return true; }
    if (act === 'wish') { w.tet.wish(npc); w._emitHud(); return true; }
    audio.play('pop');
    if (act === 'give') this._finish(npc);
    else if (act === 'ask') this._start(npc);
    else if (act === 'wait') this._say(npc, 'Tui đợi ở đây nha!');
    else {
      this._say(npc, this.line(npc));
      npc.waveT = act === 'greet' ? 1.4 : 0;
      const was = this.hearts(npc);
      if (greet(book, id)) {
        this._save();
        this._heartsUp(npc, was);
      }
    }
    w._emitHud();
    return true;
  }

  /** V_104: a story brings you closer. */
  closer(npc, points) {
    const was = this.hearts(npc);
    befriend(this.book, npc.resident.id, points);
    this._save();
    this._heartsUp(npc, was);
    if (this.hearts(npc) >= NEIGHBOUR.friendAt) this._plant();
  }

  _heartsUp(npc, was) {
    const n = this.hearts(npc);
    this.w.note('hearts', allHearts(this.book));
    if (n > was) this.w.cb.onToast?.(`${heartRow(n)} ${npc.name} quý bạn hơn rồi!`);
  }

  // ---------- favours ----------

  get ring() { const j = this.job; return j ? { x: j.x, z: j.z } : null; }

  get chip() {
    const j = this.job;
    if (!j) return '';
    if (j.stage === 'ride') return `🚗 Chở ${j.npc.name} tới ${j.npc.resident.ride.name}`;
    if (j.kind === 'ride') return `🚗 Lái xe tới đón ${j.npc.name}`;
    return j.stage === 'back' ? `${j.kind === 'cat' ? '🐈' : j.npc.resident.dish.emoji} Đem về cho ${j.npc.name}` : `${this._kindName(j.npc, j.kind)} cho ${j.npc.name}`;
  }

  _marker() { this.w.setPin(this.w.pin); }

  _go(x, z) {
    this.job.x = x;
    this.job.z = z;
    this._marker();
  }

  _start(npc) {
    const { w, book } = this;
    const r = npc.resident;
    const kind = favourKind(book, r.id);
    let at = npc;
    if (kind === 'dish') at = buildingDoor(r.dish.from);
    else if (kind === 'photo') at = albumEntry(r.photo).at;
    else if (kind === 'cat') at = catSpot(r, npc.x, npc.z, book.total * 7 + r.id.length + (book.total ? Number(book.day.slice(-2)) : 0));
    else if (kind === 'fish') at = FISHING_SPOTS.reduce((a, b) => (Math.hypot(b.x - npc.x, b.z - npc.z) < Math.hypot(a.x - npc.x, a.z - npc.z) ? b : a));
    this.job = { npc, kind, stage: 'go', x: at.x, z: at.z };
    npc.held = kind !== 'photo' && kind !== 'fish'; // they wait where you met
    if (w.pin) w.setPin(null);
    this._marker();
    if (kind === 'cat') this._cat(at.x, at.z);
    this._say(npc, askLine(r, kind));
    audio.play('ding');
    w.cb.onToast?.({
      dish: `${r.dish.emoji} Ghé quán theo vòng tím lấy ${r.dish.name}, tiền trả rồi!`,
      ride: `🚗 Lái một chiếc xe tới đón ${npc.name} nha!`,
      photo: '📸 Tới vòng tím rồi bấm máy ảnh, lấy nguyên cảnh vào khung!',
      cat: '🐈 Mèo cam ở vòng tím đó, lại gần là nó theo bạn!',
      fish: '🐟 Câu một con cá, con nào cũng được!',
    }[kind]);
  }

  /** Not now: nothing is lost, they ask again whenever you come by. */
  drop() {
    if (!this.job) return;
    const { npc } = this.job;
    this._end();
    if (npc.seatedCarId) this.letOut(npc);
    this.w._emitHud();
  }

  _end() {
    this.job.npc.held = false;
    this.job = null;
    this.cat.visible = false;
    this._marker();
  }

  _finish(npc) {
    const { w, book } = this;
    const { kind } = this.job;
    const r = npc.resident;
    this._end();
    const done = thank(book, r.id, kind);
    if (!done) return;
    this._save();
    w.cash = earnCash(w.cash, done.cash);
    saveJSON('w3d-cash', w.cash);
    w.note('favours');
    w.note('hearts', allHearts(book));
    const thanks = thanksLine();
    npc.waveT = 2;
    this._say(npc, thanks);
    audio.play(done.gift || done.friend ? 'taskDone' : 'pickup');
    const here = w.inCar || w.player;
    if (done.gift || done.friend) w.fireConfetti({ x: here.x, y: (here.y || 0) + 1.4, z: here.z }, false);
    if (done.friend) this._plant();
    const words = done.friend ? `${heartRow(5)} Bạn thân! ${npc.name} trồng hoa trước nhà, chụp chung một tấm nha`
      : done.gift ? `🎁 ${npc.name} tặng bạn: ${r.gift.icon} ${r.gift.name} (+💵 ${done.cash})`
        : `${heartRow(done.hearts)} ${npc.name}: "${thanks}" +💵 ${done.cash}`;
    // A photo and a fish have words of their own at this moment: the thanks come after them.
    if (kind === 'photo' || kind === 'fish') this.later = { t: 2.6, words };
    else w.cb.onToast?.(words);
    w.buzz?.('step');
    w._emitHud();
  }

  /** The album looked at a picture: `seen` are the ids of the places in it. */
  photo(seen) { if (this.job?.kind === 'photo' && seen.includes(this.job.npc.resident.photo)) this._finish(this.job.npc); }

  caught() { if (this.job?.kind === 'fish') this._finish(this.job.npc); }

  _cat(x, z) {
    this.cat.position.set(x, 0, z);
    this.cat.visible = true;
  }

  step(dt) {
    const { w, job: j } = this;
    for (const npc of this.list) {
      if (npc.waveT > 0) npc.waveT -= dt;
      // Whoever rides with you gets out when you do.
      if (npc.seatedCarId && npc.seatedCarId !== w.inCar?.id) this.letOut(npc);
    }
    if (j) this._stepJob(j, dt);
    if (this.later && (this.later.t -= dt) <= 0) { w.cb.onToast?.(this.later.words); this.later = null; }
    this.slowT -= dt;
    if (this.slowT > 0) return;
    this.slowT = SLOW_S;
    this._slow();
  }

  _stepJob(j, dt) {
    const { w } = this;
    const { npc } = j;
    if (w.activeDoorBuilding || w.party.on) return;
    const car = w.inCar;
    const me = car || w.player;
    const stopped = !car || Math.abs(car.speed || 0) < NEIGHBOUR.stopMps;
    if (j.kind === 'cat') {
      this.cat.position.y = Math.abs(Math.sin(w.elapsed * (j.stage === 'back' ? 9 : 3))) * 0.06;
      if (j.stage === 'back') this._catFollows(me, car, dt);
    }
    if (w._deadLock()) return;
    const d = Math.hypot(me.x - j.x, me.z - j.z);
    if (j.kind === 'cat' || j.kind === 'dish') {
      if (j.stage === 'go') {
        if (d > (car ? 7 : j.kind === 'cat' ? 2.6 : NEIGHBOUR.itemM) || !stopped) return;
        j.stage = 'back';
        this._go(npc.x, npc.z);
        audio.play(j.kind === 'cat' ? 'petHappy' : 'pickup');
        w._showLocalBubble(j.kind === 'cat' ? '😻 Theo tui nè!' : `${npc.resident.dish.emoji} Lấy rồi!`);
        w._emitHud();
      } else if (Math.hypot(npc.x - j.x, npc.z - j.z) > 4) this._go(npc.x, npc.z); // a guest's neighbour may walk on
    } else if (j.kind === 'ride') {
      if (j.stage === 'go') {
        if (this.board(npc)) {
          j.stage = 'ride';
          const { ride } = npc.resident;
          const door = ride.at ? { x: ride.at[0], z: ride.at[1] } : buildingDoor(ride.to);
          const road = nearestRoadPoint(door.x, door.z);
          this._go(road.x, road.z);
        } else if (Math.hypot(npc.x - j.x, npc.z - j.z) > 4) this._go(npc.x, npc.z);
      } else if (!npc.seatedCarId) {
        j.stage = 'go';
        this._go(npc.x, npc.z);
      } else if (stopped && d < NEIGHBOUR.rideM) {
        this.letOut(npc);
        this._finish(npc);
      }
    }
  }

  /** They get in when your car stops next to them. True: they sit in it. */
  board(npc) {
    const { inCar: car } = this.w;
    if (!npc.seatedCarId && car && !npc.dead && Math.abs(car.speed || 0) < NEIGHBOUR.stopMps && Math.hypot(npc.x - car.x, npc.z - car.z) < 7) this.w.seatNpc(npc);
    return Boolean(npc.seatedCarId);
  }

  letOut(npc) {
    this.w.unseatNpc(npc);
    npc.waitT = 6;
  }

  _catFollows(me, car, dt) {
    const { cat } = this;
    cat.visible = !car;
    const yaw = me.yaw || 0;
    const tx = me.x - Math.sin(yaw) * 1.3;
    const tz = me.z - Math.cos(yaw) * 1.3;
    const dx = tx - cat.position.x;
    const dz = tz - cat.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 14 || car) { cat.position.x = tx; cat.position.z = tz; return; }
    if (d < 0.35) return;
    const k = Math.min(1, dt * 4.5);
    cat.position.x += dx * k;
    cat.position.z += dz * k;
    cat.rotation.y = Math.atan2(dx, dz);
  }

  /** Five times a second: the name over the nearest one, and a wave when you come by (to a new player from everyone). */
  _slow() {
    const { w } = this;
    const p = w.inCar || w.player;
    let best = null;
    let bestD = NEIGHBOUR.tagM;
    for (const npc of this.list) {
      const d = Math.hypot(npc.x - p.x, npc.z - p.z);
      if (d > 20) npc.waved = false;
      if (d > NEIGHBOUR.tagM || npc.dead || npc.seatedCarId || !npc.mesh.root.visible) continue;
      if (d < bestD) { bestD = d; best = npc; }
      if (d < NEIGHBOUR.waveM && !npc.waved && (this.hearts(npc) || !this.book.total)) { npc.waved = true; npc.waveT = 1.6; }
    }
    if (this.met && Math.hypot(this.met.x - p.x, this.met.z - p.z) > 12) this.met = null;
    if (w.activeDoorBuilding || w.photoMode || w.range.on || w.party.on || best?.bubble || bestD < NEIGHBOUR.nearM) best = null; // in talking range the prompt says the name
    this._tag(best);
    const cam = w.camera.position;
    this.pots.visible = !w.activeDoorBuilding && this.potAt.some((q) => Math.hypot(q.x - cam.x, q.z - cam.z) < 90);
    this._props(cam, Boolean(w.activeDoorBuilding));
    w._syncFareChip();
  }

  _tag(npc) {
    const mark = npc && !this.job && canAsk(this.book, npc.resident.id) ? '❗ ' : '';
    const text = npc ? `${mark}${npc.name}|${this.hearts(npc)}` : '';
    if (text === this.tagText && this.tag?.parent === npc?.mesh.root) return;
    this.tagText = text;
    this.tag?.parent?.remove(this.tag);
    this.tag = null;
    if (!npc) return;
    this.tag = badgeSprite(`hood|${text}`, { bg: '#ffe9ef', size: 0.95, fontSize: 32, rows: [`${mark}${npc.name}`, '❤️'.repeat(this.hearts(npc)) + '🤍'.repeat(NEIGHBOUR.hearts.length - this.hearts(npc))] });
    this.tag.position.set(0, 3.05, 0);
    npc.mesh.root.add(this.tag);
  }

  /** Flowers at the homes of your friends: one mesh for all of them. */
  _plant() {
    this.potAt = this.list.filter((n) => this.hearts(n) >= NEIGHBOUR.friendAt).map((n) => {
      const [x, z] = n.resident.at[3];
      const [x0, z0, x1, z1] = n.resident.block;
      const [cx, cz] = [(x0 + x1) / 2 - x, (z0 + z1) / 2 - z];
      // A step into the block from the sidewalk line, and one aside.
      const inX = Math.abs(cx) > Math.abs(cz);
      return { x: x + (inX ? Math.sign(cx) * 1.6 : 1.3), z: z + (inX ? 1.3 : Math.sign(cz) * 1.6) };
    });
    this.potAt.forEach((q, i) => this.pots.setMatrixAt(i, M.makeTranslation(q.x, 0, q.z)));
    this.pots.count = this.potAt.length;
    this.pots.instanceMatrix.needsUpdate = true;
  }

  // ---------- the phone ----------

  phone() {
    const part = dayPart(this.w.timePhase);
    return {
      left: favoursLeft(this.book),
      job: this.job ? this.chip : '',
      total: this.book.total,
      people: this.list.map((npc) => {
        const r = npc.resident;
        const hearts = this.hearts(npc);
        return {
          id: r.id, icon: r.icon, name: r.name, hearts, row: heartRow(hearts), where: npc.seatedCarId ? 'đang đi xe với bạn' : r.spots[part],
          likes: hearts ? `${r.dish.emoji} ${r.dish.name}, ${r.hobby}` : '', gift: hearts >= NEIGHBOUR.giftAt ? `${r.gift.icon} ${r.gift.name}` : '',
          asks: !this.job && canAsk(this.book, r.id),
        };
      }),
    };
  }

  /** Pin where someone is now. */
  find(id) {
    const npc = this.list.find((n) => n.resident.id === id);
    if (!npc) return;
    this.w.setPin({ x: npc.x, z: npc.z });
    this.w.cb.onToast?.(`📍 ${npc.name} đang ở vòng tím đó!`);
  }
}
