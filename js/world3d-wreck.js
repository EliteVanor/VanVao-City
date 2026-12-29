// V_26: vehicle damage (dents, white then black smoke, fire, explosion, wreck respawn), small street
// props that a car knocks flying, police cars that shoot at 3 stars, and the explosion effects.
// The rules are pure in world3d-wreck-logic.js; world3d.js and world3d-combat.js call the hooks.

import * as THREE from '../vendor/three.module.min.js';
import * as audio from './audio.js?v=134';
import * as W from './world3d-wreck-logic.js?v=134';
import { wakeStatic } from './world3d-batch.js?v=134';
import * as PL from './world3d-police-logic.js?v=134';
import { wreckChange, carBoomAllowed } from './world3d-carsync-logic.js?v=134';
import { PROP_COLLIDERS, VEHICLE_PROP_RADIUS, vehicleGetsNpcDriver, blastShake } from './world3d-logic.js?v=134';

const WR = W.WRECK_RULES;
export const CHAR_MAT = new THREE.MeshLambertMaterial({ color: '#2d2926' });
const SMOKE_GEO = new THREE.IcosahedronGeometry(0.5, 0);
const FLAME_GEO = new THREE.ConeGeometry(0.32, 1.1, 6);
FLAME_GEO.translate(0, 0.55, 0);
const FLASH_GEO = new THREE.SphereGeometry(1, 12, 8);
const RING_GEO = new THREE.RingGeometry(0.8, 1, 28);
RING_GEO.rotateX(-Math.PI / 2);
const M = new THREE.Matrix4();
const M2 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const P = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const BOX = new THREE.Box3();

const isGround = (car) => car.kind !== 'heli' && car.kind !== 'plane' && car.kind !== 'boat';

export class Wrecks {
  constructor(world, { lite = false } = {}) {
    this.w = world;
    this.lite = lite;
    this.group = new THREE.Group();
    this.group.name = 'wrecks';
    world.exteriorGroup.add(this.group);
    this.props = [];
    this.smoke = [];
    this.flashes = [];
    this.maxSmoke = lite ? 22 : 44;
    this.stats = { carHits: 0, booms: 0, lit: 0, knocked: 0, resets: 0, respawns: 0, policeShots: 0, policeHits: 0, heliShots: 0 };
    for (const car of world.cars) this.initCar(car);
  }

  initCar(car) {
    car.wk = W.newWreck(car);
    car.wkHome = { x: car.homeX ?? car.x, z: car.homeZ ?? car.z, y: car.y || 0, yaw: car.yaw || 0 };
    car.pcd = 1 + Math.random();
  }

  // ---------- vehicles ----------

  /** Ray and blast targets: vehicles others can damage (not the one I drive, not a friend's). */
  shootables(origin, range = 95) {
    const out = [];
    for (const car of this.w.cars) {
      if (!car.wk || car === this.w.inCar || car.remoteDriverId || car.wk.state === 'wreck') continue;
      if (Math.abs(car.x - origin.x) > range || Math.abs(car.z - origin.z) > range) continue;
      out.push({ x: car.x, z: car.z, y: car.y || 0, r: car.kind === 'bus' || car.firetruck ? 1.9 : car.kind === 'bike' ? 0.6 : 1.3, car, isCar: true });
    }
    return out;
  }

  /** Engine damage. `byPlayer` counts toward wanted stars and the blame for the blast. */
  damageCar(car, dmg, { byPlayer = false, quiet = false, remote = false } = {}) {
    if (this.w.party?.lends(car)) return false; // V_98: a race is no demolition
    if (!car?.wk) return false;
    // A friend's car takes hits only with PvP on (V_56: it then goes to them, they own it).
    if (car.remoteDriverId && !remote && !this.w.mp?.pvp) return false;
    // V_56: someone else owns this car: send them the damage; their copy (rows or state) updates ours.
    const owner = this.w._carOwner ? this.w._carOwner(car) : 'me';
    if (owner !== 'me') {
      if (car.wk.state !== 'ok' || !(dmg > 0)) return false;
      this.w.mp?.sendCarDmg?.(car.id, Math.round(dmg * 10) / 10, owner);
      this.stats.carHits++;
      if (!quiet) audio.play('clang');
      if (byPlayer && car.police) this._policeStars(car);
      car.wk = { ...car.wk, barT: WR.barS };
      this._drawBar(car);
      return true;
    }
    const r = W.damageVehicle(car.wk, dmg);
    if (r.w === car.wk) return false;
    car.wk = r.w;
    if (byPlayer) car.wk.byPlayer = true;
    this.stats.carHits++;
    if (!quiet) audio.play('clang');
    if (byPlayer && car.police) this._policeStars(car);
    this._applyDents(car);
    this._drawBar(car);
    if (r.lit) this._ignite(car);
    return true;
  }

  _policeStars(car) {
    const stars = this.w.combat?.logic.wantedStarsFor({ police: true, killed: false, firstHit: !car.wkHitByPlayer }) || 0;
    car.wkHitByPlayer = true;
    for (let i = 0; i < stars; i++) this.w._triggerWanted?.();
  }

  /**
   * V_56: the owner's engine state for a car this screen does not own (host rows, or the driver's
   * state). Fires, blasts and respawns happen here when the owner's state changes.
   * `boom`: the owner's blast message: show the blast even if the fire was missed.
   */
  applyOwnerWreck(car, o, { boom = false } = {}) {
    if (!car?.wk || !o) return;
    if (this.w._ownsCar?.(car)) return;
    const prev = car.wk.state;
    let change = wreckChange(prev, o.state);
    if (boom && prev !== 'wreck') change = 'explode';
    // A respawn puts the car back home. A row that says 'ok' away from home is older than the
    // blast we just saw (the owner changed hands as the driver was thrown out): keep our wreck.
    if (change === 'respawn' && Number.isFinite(o.x) && car.wkHome
      && Math.hypot(o.x - car.wkHome.x, o.z - car.wkHome.z) > 4) return;
    const hp = Math.max(0, Math.min(car.wk.max, o.hp));
    const hit = hp < car.wk.hp;
    const healed = hp > car.wk.hp;
    car.wk = { ...car.wk, hp, state: o.state, fuse: o.fuse || 0, barT: hit ? WR.barS : car.wk.barT, wreckT: change === 'explode' || change === 'wreck' ? 0 : car.wk.wreckT };
    if (change === 'respawn') { this._respawn(car, { keepSpot: true }); return; }
    if (change === 'ignite') this._ignite(car);
    else if (change === 'explode' || change === 'wreck') this._wreckHere(car, change === 'explode');
    if (hit) { this._applyDents(car); if (car.wkBar || hp < car.wk.max) this._drawBar(car); } else if (healed) this._applyDents(car);
  }

  /** V_56: a car another screen owns blew up (or turned out to be a wreck). Only this player gets hurt here. */
  _wreckHere(car, blast) {
    const w = this.w;
    if (car.npcDriver) w._ejectNpcDriver?.(car, { silent: true });
    car.speed = 0;
    car.ai = false;
    if (car.wkFire) car.wkFire.visible = false;
    if (car.wkBar) car.wkBar.visible = false;
    this._char(car, true);
    this._applyDents(car);
    const c = { x: car.x, y: (car.y || 0) + 0.8, z: car.z };
    if (blast) {
      this.stats.booms++;
      const a = w.inCar || w.player;
      this.blastFx(c, WR.blastR, { sound: Math.hypot(a.x - c.x, a.z - c.z) < 110 });
    }
    if (w.inCar === car || w.ridingCar === car) {
      // Inside it: hurt and thrown out (V_56, also when the fire was missed).
      w.combat?.hurtPlayer(WR.driverDmg);
      w.toggleVehicle?.();
    } else if (blast && !w.inCar && !w.activeDoorBuilding) {
      const f = W.blastFalloff(Math.hypot(w.player.x - c.x, w.player.z - c.z));
      if (f > 0) w.combat?.hurtPlayer(WR.blastDmg * f);
    }
  }

  /** A crash: speed before and after this frame's hit. `mine`: the player drove into `other` (false: it drove into the player). */
  crash(car, before, after, other = null, mine = true) {
    const dmg = W.crashDamage(before, after);
    if (dmg <= 0) return 0;
    if ((this._crashCd || 0) <= 0) { audio.play('crash'); this._crashCd = 0.35; }
    this.damageCar(car, dmg, { quiet: true });
    if (other) this.damageCar(other, dmg * 0.8, { byPlayer: mine && car === this.w.inCar, quiet: true });
    return dmg;
  }

  _applyDents(car) {
    const ch = car.mesh?.chassis;
    if (!ch) return;
    const d = W.dentAmount(car.wk);
    const wreck = car.wk.state === 'wreck';
    const k = wreck ? 1.25 : d;
    ch.scale.set(1 + 0.03 * k, 1 - 0.1 * k, 1 - 0.05 * k);
    if (!car.wkTilt) car.wkTilt = (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.03);
    car.dentRoll = car.wkTilt * k; // V_89: the lean of a driven car comes on top
    ch.rotation.z = car.dentRoll;
  }

  _ignite(car) {
    this.stats.lit++;
    if (car.npcDriver) this.w._ejectNpcDriver?.(car, { silent: true });
    if (car !== this.w.inCar) { car.ai = false; car.speed *= 0.4; }
    else this.w.cb?.onToast?.('🔥 Xe đang cháy! Bấm F để xuống xe ngay!');
    if (!car.wkFire) {
      const g = new THREE.Group();
      const mats = [new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0.9, depthWrite: false }),
        new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.85, depthWrite: false })];
      const n = this.lite ? 3 : 5;
      for (let i = 0; i < n; i++) {
        const f = new THREE.Mesh(FLAME_GEO, mats[i % 2]);
        f.position.set((i - (n - 1) / 2) * 0.35, this._height(car) * 0.75, 0.9 - (i % 2) * 0.5);
        f.userData.seed = i * 1.7;
        g.add(f);
      }
      car.mesh.root.add(g);
      car.wkFire = g;
    }
    car.wkFire.visible = true;
  }

  _height(car) {
    if (car.wkH == null) {
      const r = car.mesh.root;
      const y = r.position.y;
      BOX.setFromObject(r);
      car.wkH = Math.max(0.9, Math.min(5, BOX.max.y - y));
    }
    return car.wkH;
  }

  _explode(car) {
    this.stats.booms++;
    const c = { x: car.x, y: (car.y || 0) + 0.8, z: car.z };
    const byPlayer = Boolean(car.wk.byPlayer);
    if (byPlayer) this.w.note?.('wrecks');
    this.blastFx(c, WR.blastR);
    this._char(car, true);
    this._applyDents(car);
    car.speed = 0;
    car.ai = false;
    if (car.wkFire) car.wkFire.visible = false;
    if (car.wkBar) car.wkBar.visible = false;
    this.w.mp?.sendFx?.({ k: 'carboom', x: c.x, y: c.y, z: c.z, r: WR.blastR, car: car.id });
    if (byPlayer && car.police) this.w._triggerWanted?.();
    this._blastDamage(c, car, byPlayer);
  }

  /** Hurt everyone and everything around an exploding vehicle. */
  _blastDamage(c, source, byPlayer) {
    const w = this.w;
    const p = w.player;
    if (source && (w.inCar === source || w.ridingCar === source)) {
      // Driver or passenger: hurt and thrown out.
      w.combat?.hurtPlayer(WR.driverDmg);
      w.toggleVehicle?.();
    } else if (w.inCar) {
      const f = W.blastFalloff(Math.hypot(w.inCar.x - c.x, w.inCar.z - c.z));
      if (f > 0) this.damageCar(w.inCar, WR.blastCarDmg * f, { quiet: true });
    } else if (!w.activeDoorBuilding) {
      const f = W.blastFalloff(Math.hypot(p.x - c.x, p.z - c.z));
      if (f > 0) w.combat?.hurtPlayer(WR.blastDmg * f);
    }
    w.combat?.blastNpcs(c, WR.blastDmg, WR.blastR, byPlayer);
    for (const o of w.cars) {
      if (o === source || o === w.inCar || !o.wk) continue;
      const f = W.blastFalloff(Math.hypot(o.x - c.x, o.z - c.z));
      if (f > 0) this.damageCar(o, WR.blastCarDmg * f, { byPlayer, quiet: true });
    }
    for (const pr of this.props) {
      if (pr.st.down) continue;
      const d = Math.hypot(pr.st.x - c.x, pr.st.z - c.z);
      if (d < WR.blastR + 1.5) this._knock(pr, { carX: c.x, carZ: c.z, carYaw: Math.atan2(pr.st.x - c.x, pr.st.z - c.z), speed: 16 * (1 - d / (WR.blastR + 2)) + 4 });
    }
  }

  /** Blast visuals only (also used for rockets and co-op). */
  blastFx(c, r = WR.blastR, { sound = true } = {}) {
    if (sound) { audio.play('blast'); this.w.hear('boom', c); }
    if (!this.w.activeDoorBuilding) {
      const a = this.w.inCar || this.w.player;
      this.w.shake?.(blastShake(Math.hypot(a.x - c.x, a.z - c.z))); // V_39
    }
    const mk = (geo, color, op) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false }));
      m.position.set(c.x, c.y, c.z);
      this.group.add(m);
      return m;
    };
    this.flashes.push({ m: mk(FLASH_GEO, '#fff1a8', 0.95), t: 0, life: 0.32, r0: 0.6, r1: r * 0.55 });
    this.flashes.push({ m: mk(FLASH_GEO, '#ff7a1a', 0.8), t: 0, life: 0.55, r0: 0.8, r1: r * 0.8 });
    const ring = mk(RING_GEO, '#ffe0a0', 0.7);
    ring.position.y = Math.max(0.1, c.y - 0.7);
    this.flashes.push({ m: ring, t: 0, life: 0.45, r0: 0.5, r1: r * 1.1 });
    const n = this.lite ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this._emitSmoke(c.x + Math.sin(a) * 0.8, c.y, c.z + Math.cos(a) * 0.8, {
        color: i % 3 === 0 ? '#ff9a3c' : '#3b3632', vx: Math.sin(a) * 3.2, vy: 2.5 + (i % 3), vz: Math.cos(a) * 3.2, size: 1.3, life: 1.1,
      });
    }
    for (let i = 0; i < 6; i++) {
      this.w._spawnPuff?.(c.x, c.y + 0.3, c.z, { color: '#ffd23f', vx: (Math.random() - 0.5) * 9, vy: 4 + Math.random() * 4, vz: (Math.random() - 0.5) * 9, scale: 0.25, life: 0.6 });
    }
  }

  /**
   * Co-op: a friend's car blew up (their 'carboom'). V_56: the car id says which car, wherever
   * this player is and wherever our copy has drifted; inside it, they are hurt and thrown out.
   */
  remoteCarBoom(fx, sound = true) {
    const car = this.w.cars.find((c) => c.id === fx.car);
    if (!car?.wk || this.w._ownsCar?.(car)) {
      if (!car) this.blastFx({ x: fx.x, y: fx.y, z: fx.z }, fx.r, { sound });
      return;
    }
    // V_62: only the car's owner (its driver, else the host) may blow it up on other screens.
    // The host is accepted too: it settles a car whose driver has just stepped out.
    const mp = this.w.mp;
    if (!carBoomAllowed(fx.id, this.w._carOwner?.(car), { connected: Boolean(mp?.connected), hostId: mp?.hostId })) {
      this.blastFx({ x: fx.x, y: fx.y, z: fx.z }, fx.r, { sound });
      return;
    }
    this.applyOwnerWreck(car, { hp: 0, state: 'wreck', fuse: 0 }, { boom: true });
  }

  _char(car, on) {
    const root = car.mesh?.root;
    if (!root) return;
    // The world recolours lights and sirens every frame through their own material: those keep
    // it (a shared charcoal material would be repainted) and are hidden instead, broken.
    const ud = car.mesh.userData || {};
    const live = new Set([...(ud.headlights || []), ...(ud.taillights || []), ud.nitroFlames, car.mesh.sirenL, car.mesh.sirenR].filter(Boolean));
    if (on) {
      if (car.wkMats) return;
      car.wkMats = new Map();
      car.wkHidden = [...live].filter((o) => o.visible);
      for (const o of car.wkHidden) o.visible = false;
      root.traverse((o) => {
        if (!o.isMesh || o.userData.ink || live.has(o) || o.parent === car.wkFire || o === car.wkBar) return;
        car.wkMats.set(o, o.material);
        o.material = CHAR_MAT;
      });
    } else if (car.wkMats) {
      for (const [o, m] of car.wkMats) o.material = m;
      for (const o of car.wkHidden || []) o.visible = true;
      car.wkMats = null;
      car.wkHidden = null;
    }
  }

  _respawn(car, { keepSpot = false } = {}) {
    this.stats.respawns++;
    this._char(car, false);
    const h = keepSpot && car.net ? { x: car.net.x, z: car.net.z, y: car.net.y || 0, yaw: car.net.yaw } : car.wkHome;
    Object.assign(car, { x: h.x, z: h.z, y: h.y, yaw: h.yaw, speed: 0, vy: 0, grounded: true, idleS: 0, entryPt: null, wkHitByPlayer: false });
    if (car.mesh?.chassis) { car.mesh.chassis.scale.set(1, 1, 1); car.mesh.chassis.rotation.z = 0; }
    car.dentRoll = 0;
    car.body = null;
    car.mesh.root.position.set(h.x, h.y, h.z);
    car.mesh.root.rotation.y = h.yaw;
    if (car.wkFire) car.wkFire.visible = false;
    // V_59: a station car sent out by the wanted level, or the police helicopter, starts over parked.
    if (car.dispatched || car.policeHeli) {
      car.dispatched = false;
      car.heliChase = false;
      if (!car.homeLoop) { car.ai = false; car.loop = null; this.w._dropNpcDriver?.(car); }
    }
    if (car.homeLoop) {
      car.ai = true;
      // V_61: back on its own loop at its first corner (a chase may have moved it to another loop).
      if (car.homeLoopName) Object.assign(car, { loop: car.homeLoopName, waypointIdx: car.homeWaypoint ?? 0 });
      Object.assign(car, { rejoin: false, homeRoute: null, homeStuck: null });
      if (vehicleGetsNpcDriver(car)) this.w._seatNpcDriver?.(car);
    }
  }

  _drawBar(car) {
    if (!car.wkBar) {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 10;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true }));
      sp.scale.set(1.8, 0.26, 1);
      sp.position.y = this._height(car) + 0.7;
      sp.renderOrder = 9;
      car.mesh.root.add(sp);
      car.wkBar = sp;
      car.wkBarCv = cv;
    }
    const ctx = car.wkBarCv.getContext('2d');
    const k = Math.max(0, car.wk.hp / car.wk.max);
    ctx.clearRect(0, 0, 64, 10);
    ctx.fillStyle = 'rgba(20,20,24,0.82)';
    ctx.fillRect(0, 0, 64, 10);
    ctx.fillStyle = k > 0.5 ? '#7fd4ff' : k > 0.25 ? '#ffc93d' : '#ff6b3d';
    ctx.fillRect(2, 2, Math.round(60 * k), 6);
    car.wkBar.material.map.needsUpdate = true;
    car.wkBar.visible = true;
  }

  _nobodyNear(x, z, r) {
    const p = this.w.player;
    if (Math.hypot(p.x - x, p.z - z) < r) return false;
    for (const rp of this.w.remotePlayers?.values?.() || []) {
      if (Math.hypot((rp.x ?? 1e4) - x, (rp.z ?? 1e4) - z) < r) return false;
    }
    return true;
  }

  // ---------- props ----------

  /**
   * Register a smashable prop. `item` is its collider entry in the world's prop grid (it stops
   * blocking while `item.down`). Give `obj` (an Object3D) or `parts` ([[instancedMesh, index]]).
   */
  addProp(kind, item, { obj = null, parts = null, yaw = 0, onDown = null } = {}) {
    if (!W.isSmashable(kind) || !item) return null;
    const pr = {
      kind,
      item,
      obj,
      parts: (parts || []).map(([mesh, idx]) => {
        const base = new THREE.Matrix4();
        mesh.getMatrixAt(idx, base);
        return { mesh, idx, base };
      }),
      st: W.newProp(kind, item.x, item.z, obj ? obj.rotation.y : yaw),
      r: PROP_COLLIDERS[item.kind]?.r ?? 0.6,
      h: PROP_COLLIDERS[item.kind]?.h ?? 1.2,
      onDown,
    };
    if (obj) obj.rotation.order = 'YXZ';
    pr.idx = this.props.length; // V_58: the same index on every screen (props are built in a fixed order)
    this.props.push(pr);
    return pr;
  }

  /** The player's car this frame: knock every prop it touches. Returns the speed multiplier. */
  carHitsProps(car) {
    if (!isGround(car) || Math.abs(car.speed) < W.PROP_RULES.minSpeed) return 1;
    let mul = 1;
    for (const pr of this.props) {
      if (pr.st.down || (car.y || 0) >= pr.h) continue;
      const dx = pr.st.x - car.x;
      const dz = pr.st.z - car.z;
      const min = VEHICLE_PROP_RADIUS + pr.r + 0.25;
      if (dx * dx + dz * dz > min * min) continue;
      const k = this._knock(pr, { carX: car.x, carZ: car.z, carYaw: car.yaw, speed: car.speed });
      if (k) mul *= k.slowMul;
    }
    return mul;
  }

  /** V_58: a friend knocked prop `d.i` over: the same fall here, not sent back. */
  replayKnock(d) {
    const pr = this.props[d.i];
    if (!pr || pr.st.down) return null;
    return this._knock(pr, d, { remote: true });
  }

  _knock(pr, hit, { remote = false } = {}) {
    // V_58: seeded by the prop, so every screen in co-op drops it the same way.
    const k = W.knockProp(pr.st, { ...hit, seed: pr.idx * 13 + 7 });
    if (!k) return null;
    if (!remote) this.w.mp?.sendPropKnock(pr.idx, hit);
    if (!remote) this.w.note?.('props');
    pr.st = k.p;
    pr.item.down = true;
    if (pr.obj?.isAsleep) wakeStatic(pr.obj); // V_86
    pr.onDown?.(true);
    this.stats.knocked++;
    if ((this._knockCd || 0) <= 0) { audio.play(pr.kind === 'kiosk' || pr.kind === 'signal' ? 'crash' : 'bonk'); this._knockCd = 0.12; }
    this.w._spawnPuff?.(pr.st.x, 0.4, pr.st.z, { color: '#e8dcc4', vy: 1.2, scale: 0.8, life: 0.45 });
    return k;
  }

  _placeProp(pr) {
    const s = pr.st;
    if (pr.obj) {
      pr.obj.position.set(s.x, s.y, s.z);
      pr.obj.rotation.set(s.rx, s.yaw, s.rz, 'YXZ');
      return;
    }
    if (!pr.parts.length) return;
    // D = T(pos) * R(yaw, tumble) * R(-homeYaw) * T(-home): moves the parts built at home.
    E.set(s.rx, s.yaw, s.rz, 'YXZ');
    Q.setFromEuler(E);
    M.compose(P.set(s.x, s.y, s.z), Q, ONE);
    M2.makeRotationY(-s.homeYaw);
    M.multiply(M2);
    M2.makeTranslation(-s.homeX, 0, -s.homeZ);
    M.multiply(M2);
    const dirty = new Set();
    for (const part of pr.parts) {
      M2.multiplyMatrices(M, part.base);
      part.mesh.setMatrixAt(part.idx, M2);
      dirty.add(part.mesh);
    }
    for (const m of dirty) m.instanceMatrix.needsUpdate = true;
  }

  _stepProps(dt) {
    for (const pr of this.props) {
      if (!pr.st.down) continue;
      const far = pr.st.t >= W.PROP_RULES.resetS
        && this._nobodyNear(pr.st.x, pr.st.z, W.PROP_RULES.resetClearM)
        && this._nobodyNear(pr.st.homeX, pr.st.homeZ, W.PROP_RULES.resetClearM);
      const settled = !pr.st.airborne && pr.st.t > W.PROP_RULES.settleS;
      const r = W.stepProp(pr.st, dt, { nobodyNear: far });
      pr.st = r.p;
      if (r.reset) {
        pr.item.down = false;
        pr.onDown?.(false);
        this.stats.resets++;
      }
      if (r.reset || !settled) this._placeProp(pr);
    }
  }

  // ---------- police shoot (V_59: at a wanted player's car from 1 star, on foot from 3) ----------

  _stepPolice(dt) {
    const w = this.w;
    const stars = w.wanted?.stars || 0;
    const shooters = [];
    for (const car of w.cars) {
      if (!car.police || !car.wk) continue;
      car.pcd = Math.max(0, (car.pcd || 0) - dt);
      if (car === w.inCar || car.wk.state !== 'ok' || !car.npcDriver) continue;
      // V_59: the helicopter fires from the air (guests see it airborne from the host's rows).
      const heli = car.policeHeli && (car.heliChase || (car.y || 0) > (car.wkHome?.y || 0) + 6);
      if (!car.ai && !heli) continue;
      const tx = w.inCar ? w.inCar.x : w.player.x;
      const tz = w.inCar ? w.inCar.z : w.player.z;
      const dist = Math.hypot(tx - car.x, tz - car.z);
      const ok = heli
        ? PL.helisFor(stars) > (car.heliRank || 0) && dist <= PL.HELI_CHASE.range && car.pcd <= 0 && !w.activeDoorBuilding && !w.combat?.dead
        : W.policeCarCanFire({ stars, dist, cd: car.pcd, inRoom: Boolean(w.activeDoorBuilding), dead: Boolean(w.combat?.dead), inCar: Boolean(w.inCar) });
      if (ok) shooters.push({ car, dist, heli });
    }
    shooters.sort((a, b) => a.dist - b.dist);
    const cars = shooters.filter((s) => !s.heli).slice(0, PL.shootersFor(stars));
    for (const { car, dist, heli } of cars.concat(shooters.filter((s) => s.heli))) {
      const rate = heli ? PL.HELI_CHASE.fireRate[Math.min(PL.WANTED_MAX, stars)] : W.POLICE_FIRE.rate;
      car.pcd = 1 / rate + Math.random() * 0.3;
      const tgt = w.inCar || w.player;
      const from = heli
        ? { x: car.x, y: (car.y || 0) + 0.4, z: car.z }
        : { x: car.x + Math.cos(car.yaw) * 0.9, y: (car.y || 0) + 1.55, z: car.z - Math.sin(car.yaw) * 0.9 };
      const hit = Math.random() < W.policeHitChance(heli ? dist * 0.6 : dist, w.inCar ? w.inCar.speed : 0);
      const miss = hit ? 0 : 1.1;
      w.combat?._tracer(from, { x: tgt.x + miss, y: (tgt.y || 0) + 1.1, z: tgt.z - miss }, '#bfe3ff');
      audio.play('shot');
      w.hear('shot', from);
      this.stats.policeShots++;
      if (heli) this.stats.heliShots++;
      if (!hit) continue;
      this.stats.policeHits++;
      if (w.inCar) this.damageCar(w.inCar, W.POLICE_FIRE.dmgCar);
      else w.combat?.damagePlayer(W.POLICE_FIRE.dmgFoot);
    }
  }

  // ---------- smoke ----------

  _emitSmoke(x, y, z, { color = '#e9e6e1', vx = 0, vy = 1.4, vz = 0, size = 0.8, life = 1.6 } = {}) {
    let s = this.smoke.find((e) => !e.on);
    if (!s) {
      if (this.smoke.length < this.maxSmoke) {
        const m = new THREE.Mesh(SMOKE_GEO, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
        m.frustumCulled = false;
        this.group.add(m);
        s = { m };
        this.smoke.push(s);
      } else {
        s = this.smoke.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
      }
    }
    Object.assign(s, { on: true, t: 0, life, vx, vy, vz, size });
    s.m.material.color.set(color);
    s.m.position.set(x, y, z);
    s.m.visible = true;
  }

  _stepSmoke(dt) {
    for (const s of this.smoke) {
      if (!s.on) continue;
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) { s.on = false; s.m.visible = false; continue; }
      s.m.position.x += s.vx * dt;
      s.m.position.y += s.vy * dt;
      s.m.position.z += s.vz * dt;
      s.vx *= 0.96; s.vz *= 0.96;
      s.m.scale.setScalar(s.size * (0.6 + k * 1.6));
      s.m.material.opacity = 0.7 * (1 - k);
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) {
        this.group.remove(f.m);
        f.m.material.dispose();
        this.flashes.splice(i, 1);
        continue;
      }
      f.m.scale.setScalar(f.r0 + (f.r1 - f.r0) * Math.sqrt(k));
      f.m.material.opacity = (1 - k) * 0.9;
    }
  }

  // ---------- per frame ----------

  step(dt) {
    dt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    const w = this.w;
    this._crashCd = Math.max(0, (this._crashCd || 0) - dt);
    this._knockCd = Math.max(0, (this._knockCd || 0) - dt);
    const cam = w.camera.position;
    const smokeEvery = this.lite ? 0.22 : 0.12;
    for (const car of w.cars) {
      const wk = car.wk;
      if (!wk) continue;
      if (wk.state === 'ok' && wk.barT <= 0 && wk.hp === wk.max) continue;
      const h = car.wkHome;
      const nobodyNear = wk.state === 'wreck' && car !== w.inCar && !car.remoteDriverId
        && this._nobodyNear(car.x, car.z, WR.respawnClearM) && this._nobodyNear(h.x, h.z, WR.respawnClearM);
      // V_56: only the owner burns the fuse down, blows it up and respawns it.
      const owned = this.w._ownsCar ? this.w._ownsCar(car) : true;
      const r = owned ? W.stepWreck(wk, dt, { nobodyNear }) : { w: { ...wk, barT: Math.max(0, (wk.barT || 0) - dt) }, exploded: false, respawn: false };
      car.wk = r.w;
      if (r.exploded) this._explode(car);
      if (r.respawn) { this._respawn(car); continue; }
      if (car.wkBar) car.wkBar.visible = car.wk.barT > 0 && car.wk.state !== 'wreck';
      // Smoke and fire from the engine, only where someone can see it.
      const stage = W.vehicleStage(car.wk);
      const near = (car.x - cam.x) ** 2 + (car.z - cam.z) ** 2 < 130 * 130;
      if (car.wkFire?.visible) {
        for (const f of car.wkFire.children) {
          const s = 0.8 + Math.sin(w.elapsed * 18 + f.userData.seed) * 0.25 + Math.random() * 0.1;
          f.scale.set(s, s * (1.1 + Math.sin(w.elapsed * 11 + f.userData.seed) * 0.2), s);
        }
      }
      const smoky = stage === 'smoke' || stage === 'black' || stage === 'fire' || (stage === 'wreck' && car.wk.wreckT < 18);
      if (!near || !smoky) continue;
      car.wkSmokeT = (car.wkSmokeT || 0) - dt;
      if (car.wkSmokeT > 0) continue;
      car.wkSmokeT = smokeEvery * (stage === 'smoke' ? 1.6 : 1);
      const hood = 1.2;
      const x = car.x + Math.sin(car.yaw) * hood;
      const z = car.z + Math.cos(car.yaw) * hood;
      const y = (car.y || 0) + this._height(car) * 0.8;
      const color = stage === 'smoke' ? '#f1efea' : stage === 'black' ? '#4a4541' : '#2b2724';
      this._emitSmoke(x, y, z, { color, vx: (Math.random() - 0.5) * 0.6, vy: 1.5 + Math.random(), vz: (Math.random() - 0.5) * 0.6, size: stage === 'smoke' ? 0.6 : 0.85, life: stage === 'smoke' ? 1.3 : 1.9 });
    }
    this._stepPolice(dt);
    this._stepProps(dt);
    this._stepSmoke(dt);
  }

  hud() {
    const car = this.w.inCar;
    return { ...this.stats, inCarHp: car?.wk ? Math.round(car.wk.hp) : null, inCarStage: car?.wk ? W.vehicleStage(car.wk) : null, propsDown: this.props.filter((p) => p.st.down).length, props: this.props.length };
  }
}
