// V_80: runs the bus line (rules: world3d-bus-logic.js). The host's bus stops by itself; anyone may ride it,
// and whoever takes the wheel drives a shift. The shelters are still props: they merge with the city.
import * as THREE from '../vendor/three.module.min.js';
import { saveJSON } from './storage.js?v=101';
import * as audio from './audio.js?v=101';
import { crayonMat, getSignMat, buildNpc3D } from './world3d-art.js?v=101';
import { segmentBlockedAt } from './world3d-aim-logic.js?v=101';
import { inRange } from './world3d-view-logic.js?v=101';
import { getSeatWorldPos, earnCash, assignVehicleSeat, releaseVehicleSeat } from './world3d-logic.js?v=101';
import {
  BUS, STOPS, ROUTE_M, routeAt, routePoint, metresTo, nextStop, stopNear, stepBus, etaS, startShift, stepShift, wrapS,
} from './world3d-bus-logic.js?v=101';

const RIDER_LOOKS = [
  ['#ffb36b', '#3d5a80', '#ff7eb6'], ['#7ce8c8', '#5c4d7d', '#ffe14d'], ['#ff8a80', '#26221f', '#6ec6ff'],
  ['#b892ff', '#2b6fd6', '#a3e47d'], ['#ffe14d', '#3a2a20', '#ff5d73'],
];
const P = new THREE.Vector3();
const seatId = (i) => `bus-rider-${i}`;

function buildShelter(stop) {
  const g = new THREE.Group();
  g.name = `bus-stop-${stop.id}`;
  const add = (w, h, d, x, y, z, color, mat = null) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || crayonMat(color, 3));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };
  // Local +z looks at the road.
  add(4.2, 0.16, 1.5, 0, 2.75, 0, '#2f7d5b');
  add(0.14, 2.7, 0.14, -1.9, 1.35, -0.55, '#fbf7ec');
  add(0.14, 2.7, 0.14, 1.9, 1.35, -0.55, '#fbf7ec');
  add(2.6, 0.12, 0.5, 0, 0.62, -0.4, '#ffb36b');
  add(0.12, 0.5, 0.4, -1.1, 0.35, -0.4, '#26221f');
  add(0.12, 0.5, 0.4, 1.1, 0.35, -0.4, '#26221f');
  add(2.8, 0.62, 0.1, 0, 3.15, 0.6, null, getSignMat('🚌 TRẠM XE BUÝT', '#2f7d5b', '#ffffff'));
  g.position.set(stop.side.x, 0.14, stop.side.z);
  g.rotation.y = stop.side.yaw;
  return g;
}

export class BusLine {
  constructor(world) {
    this.w = world;
    this.bus = world.cars.find((c) => c.id === BUS.id);
    this.plan = null; // the NPC driver's
    this.shift = null; // the player's
    this.chip = null;
    this.waitT = 0;
    this.rideStop = -1;
    this.goalXZ = null;
    for (const stop of STOPS) world.exteriorGroup.add(buildShelter(stop));
    this.root = new THREE.Group();
    this.root.name = 'bus-line';
    this.figures = RIDER_LOOKS.map(([a, b, c], i) => {
      const m = buildNpc3D(a, b, c, 900 + i * 17, { faceVariant: 60 + i });
      m.root.visible = false;
      this.root.add(m.root);
      return m;
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.8, depthWrite: false }));
    this.ring.visible = false;
    this.root.add(this.ring);
    world.exteriorGroup.add(this.root);
  }

  /** Where the arrow and the GPS lead during a shift. */
  goal() { return this.goalXZ; }

  /** The bus stands (or crawls) next to a player on foot, with its driver and a free seat. */
  boardable() {
    const { w, bus } = this;
    if (!bus?.ai || !bus.npcDriver || (bus.wk && bus.wk.state !== 'ok') || Math.abs(bus.speed || 0) > 4) return false;
    if (Math.abs((bus.y || 0) - w.player.y) > 3 || !bus.seatsState.some((o, i) => i >= 1 && o == null)) return false;
    return Math.hypot(bus.x - w.player.x, bus.z - w.player.z) <= BUS.boardM;
  }

  /** The driver hands over the wheel while the bus stands. */
  canTakeWheel() {
    const { w, bus } = this;
    return Boolean(w.ridingCar === bus && bus.ai && bus.npcDriver && !bus.remoteDriverId && Math.abs(bus.speed || 0) < 1);
  }

  takeWheel() {
    const { w, bus } = this;
    if (!this.canTakeWheel()) {
      if (w.ridingCar === bus && bus.npcDriver) w.cb.onToast?.('🚌 Chờ xe dừng ở trạm rồi hẵng xin lái nha!');
      return false;
    }
    w.toggleVehicle();
    w._ejectNpcDriver(bus, { silent: true });
    w.toggleVehicle(bus);
    if (w.inCar === bus) w.cb.onToast?.(`🚌 Bác tài: "Lái giùm nha, tui đi uống cà phê!"${this._taxiBusy() ? '' : ' Ghé vòng xanh ở mỗi trạm để đón khách.'}`);
    return w.inCar === bus;
  }

  /** For the HUD: the stop the player stands at and when the bus comes, or null. */
  hud() {
    const { w, bus } = this;
    if (!bus || w.inCar || w.activeDoorBuilding || w.ridingPeerId) return null;
    if (w.ridingCar) return w.ridingCar === bus ? { ride: true, wheel: this.canTakeWheel() } : null;
    if (this.boardable()) return { board: true };
    const i = stopNear(w.player.x, w.player.z);
    if (i < 0) return null;
    const on = bus.ai && bus.npcDriver && !bus.entryPt;
    return { stop: STOPS[i].name, eta: on ? etaS(routeAt(bus.x, bus.z).s, i) : null };
  }

  // ---------- per frame ----------

  step(dt) {
    const { w, bus } = this;
    if (!bus) return;
    const s = routeAt(bus.x, bus.z).s;
    if (w._ownsCar(bus) && bus.ai && bus.npcDriver && !bus.entryPt && !bus.rejoin) {
      const st = this.plan && STOPS[this.plan.next];
      const someoneNear = Boolean(st) && w.ridingCar !== bus && w._worldPlayers().some((p) => Math.hypot(p.x - st.side.x, p.z - st.side.z) < BUS.nearM);
      this.plan = stepBus(this.plan, s, dt, { someoneNear });
      bus._busHold = this.plan.hold > 0;
      this._shortCut(dt, s);
    } else {
      this.plan = null;
      bus._busHold = false;
    }
    this._ride(s);
    this._drive(dt, s);
  }

  /** Someone waits at a stop and the bus is far: it comes round the corner sooner, while nobody looks. */
  _shortCut(dt, s) {
    const { w, bus } = this;
    const people = w._worldPlayers();
    let stop = -1;
    for (const p of people) { stop = stopNear(p.x, p.z); if (stop >= 0) break; }
    this.waitT = stop >= 0 ? this.waitT + dt : 0;
    if (this.waitT < BUS.waitS || metresTo(s, stop) < BUS.farM) return;
    if (bus.seatsState.some((o, i) => i >= 1 && o != null)) return; // somebody is riding
    const far = (x, z) => people.every((p) => Math.hypot(p.x - x, p.z - z) > BUS.hideM);
    if (!far(bus.x, bus.z) || this._seen(bus.x, bus.z)) return;
    for (const m of BUS.jumpM) {
      const at = routePoint(wrapS(STOPS[stop].s - m));
      if (!far(at.x, at.z) || this._seen(at.x, at.z)) continue;
      if (w.cars.some((c) => c !== bus && Math.hypot(c.x - at.x, c.z - at.z) < 12)) continue;
      Object.assign(bus, { x: at.x, z: at.z, y: 0, yaw: at.yaw, waypointIdx: at.waypointIdx, loop: BUS.loop, speed: 8 });
      this.plan = { next: nextStop(wrapS(STOPS[stop].s - m)), hold: 0 };
      this.waitT = 0;
      return;
    }
  }

  _seen(x, z) {
    const cam = this.w.camera;
    if (!inRange((x - cam.position.x) ** 2 + (z - cam.position.z) ** 2, this.w.view.v.cars)) return false; // not drawn that far
    P.set(x, 1.5, z).project(cam);
    if (P.z > 1 || Math.abs(P.x) > 1.1 || Math.abs(P.y) > 1.1) return false;
    return segmentBlockedAt(cam.position, { x, y: 1.5, z }, this.w.combat?.grid) == null;
  }

  /** Riding along: the chip names the next stop, and every stop counts for the city book. */
  _ride(s) {
    const { w, bus } = this;
    if (w.ridingCar !== bus) { this.rideStop = -1; if (!this.shift) this.chip = null; return; }
    const at = STOPS.findIndex((_, i) => { const d = metresTo(s, i); return d < 8 || d > ROUTE_M - 8; });
    if (at >= 0 && at !== this.rideStop && Math.abs(bus.speed || 0) < 1) {
      this.rideStop = at;
      audio.play('ding');
      w.note('busStops', STOPS[at].id);
      w.cb.onToast?.(`🚏 ${STOPS[at].name}`);
    }
    const i = nextStop(wrapS(s + 8));
    this.chip = `🚌 ${STOPS[i].name} · ${Math.round(metresTo(s, i) / 10) * 10} m`;
  }

  /** A taxi shift or a taxi passenger on board keeps the bus shift off. A taxi job still waiting does not. */
  _taxiBusy() { return Boolean(this.w.taxiShift || this.w.fare); }

  _drive(dt, s) {
    const { w, bus } = this;
    if (w.inCar !== bus || this._taxiBusy()) { if (this.shift) this._endShift(); return; }
    const free = () => bus.seatsState.filter((o, i) => i >= 1 && (o == null || String(o).startsWith('bus-rider-'))).length;
    if (!this.shift) this.shift = startShift(s, free());
    const bay = STOPS[this.shift.next].bay;
    const bumped = this.bumped;
    this.bumped = false;
    const { st, event } = stepShift(this.shift, { d: Math.hypot(bus.x - bay.x, bus.z - bay.z), speed: bus.speed, bumped, seats: free() }, dt);
    if (bumped && this.shift.calm && !st.calm) w.cb.onToast?.('😱 Khách: "Từ từ thôi bác tài!" (chặng này mất tiền thưởng)');
    this.shift = st;
    if (event) this._served(event);
    this._draw();
  }

  _served({ stop, off, on, pay, calm, loop }) {
    const { w, bus } = this;
    this._seat();
    if (pay > 0) { w.cash = earnCash(w.cash, pay); saveJSON('w3d-cash', w.cash); }
    if (off) w.note('busFares', off);
    audio.play(pay ? 'pickup' : 'door');
    const parts = [off ? `${off} khách xuống` : '', on ? `${on} khách lên` : '', pay ? `+💵 ${pay}${off && calm ? ' (lái êm!)' : ''}` : ''].filter(Boolean);
    w.cb.onToast?.(`${loop ? '🎉 Trọn một vòng! ' : '🚏 '}${STOPS[stop].name}: ${parts.join(' · ') || 'không có khách'}`);
    if (off) w._spawnPuff(bus.x, 2.4, bus.z, { color: '#ffe14d', vy: 1.6, scale: 1.2, life: 0.5 });
    w._emitHud();
  }

  /** The seats in the shared table follow the riders, so a friend never sits on one. */
  _seat() {
    const { bus, shift } = this;
    const have = (i) => bus.seatsState.includes(seatId(i));
    for (let i = 0; i < this.figures.length; i++) {
      const want = i < (shift?.riders.length || 0);
      if (want && !have(i)) bus.seatsState = assignVehicleSeat(bus.seatsState, seatId(i), false).seatsState;
      else if (!want && have(i)) bus.seatsState = releaseVehicleSeat(bus.seatsState, seatId(i)).seatsState;
    }
  }

  _endShift() {
    this.shift = null;
    this.chip = null;
    this.goalXZ = null;
    this._seat();
    this.ring.visible = false;
    for (const f of this.figures) f.root.visible = false;
  }

  _draw() {
    const { w, bus, shift } = this;
    const stop = STOPS[shift.next];
    this.goalXZ = stop.bay;
    this.ring.visible = true;
    this.ring.position.set(stop.bay.x, 0.09, stop.bay.z);
    this.ring.scale.setScalar(1 + Math.sin(w.elapsed * 4) * 0.06);
    const aboard = shift.riders.length;
    this.figures.forEach((f, i) => {
      const seat = bus.seatsState.indexOf(seatId(i));
      const k = i - aboard;
      f.root.visible = seat >= 0 || (k >= 0 && k < shift.waiting);
      if (!f.root.visible) return;
      const legs = seat >= 0 ? -1.1 : 0;
      f.legL.rotation.x = legs;
      f.legR.rotation.x = legs;
      f.armL.rotation.x = seat >= 0 ? -0.45 : 0;
      f.armR.rotation.x = seat >= 0 ? -0.45 : -2.5 + Math.sin(w.elapsed * 6 + i) * 0.3; // waving at the bus
      if (seat >= 0) {
        const at = getSeatWorldPos(bus, seat);
        f.root.position.set(at.x, at.y, at.z);
        f.root.rotation.y = at.yaw;
        f.root.scale.setScalar(0.84);
      } else {
        const { x, z, yaw } = stop.side;
        const along = (k - 1) * 1.1;
        f.root.position.set(x + Math.cos(yaw) * along + Math.sin(yaw) * 0.3, 0.14, z - Math.sin(yaw) * along + Math.cos(yaw) * 0.3);
        f.root.rotation.y = yaw;
        f.root.scale.setScalar(1);
      }
    });
    const d = Math.hypot(bus.x - stop.bay.x, bus.z - stop.bay.z);
    this.chip = d <= BUS.bayM ? `🚌 ${stop.name} · ${Math.abs(bus.speed) > BUS.stillMps ? 'dừng lại!' : 'đang đón khách…'}`
      : `🚌 ${stop.name} · ${Math.round(d / 10) * 10} m · 🧍 ${aboard}`;
  }
}
