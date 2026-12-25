// V_121 (out of world3d.js): how many police come, where each car drives, and the two helicopters. The rules:
// world3d-police-logic.js. The cars themselves move with the traffic (_stepTraffic).
import * as audio from './audio.js?v=120';
import { lineOfSight } from './world3d-aim-logic.js?v=120';
import { disposeTransientGroup } from './world3d-batch.js?v=120';
import { nearestLaneEntry, roadSegments, trafficLanes } from './world3d-city-logic.js?v=120';
import { nearestRoadPoint, planRoute } from './world3d-gps-logic.js?v=120';
import {
  BUILDINGS, PLATFORMS, WORLD, addWantedStar, getGroundHeight, lerpAngle, resolveBuildingCollisions,
} from './world3d-logic.js?v=120';
import {
  CHASE, WANTED_MAX, advanceRoute, assignSlots, chaseAim, chaseAvoid, chaseNeedsReplan, chaserAhead, helisFor, holdAim,
  mayRam, pickStationCars, separateCars, slotBehind, spreadAim, stationCarsFor, stepHeliChase, stepStuck,
  targetAirborne,
} from './world3d-police-logic.js?v=120';
import { wantedTarget } from './world3d-worldsync-logic.js?v=120';
import { vehicleDrivable } from './world3d-wreck-logic.js?v=120';

export class PoliceCars {
  constructor(world) {
    this.w = world;
    this._policeHelis = null;
    this._slotAt = undefined;
  }

  /** V_61 (end of _stepTraffic): police cars on the road never end inside each other (a chase packs them round the player): a few symmetric passes, walls checked each time. */
  separate() {
    const { w } = this;
    // Every ground police car on the road: two that rejoined traffic while packed used to stay merged.
    const list = w.cars.filter((c) => c.police && c.ai
      && c !== w.inCar && !c.remoteDriverId && !c.net && c.kind !== 'heli' && c.kind !== 'plane' && c.kind !== 'boat');
    if (list.length < 2) return;
    for (let pass = 0; pass < 3; pass++) {
      const next = separateCars(list);
      let moved = false;
      list.forEach((c, i) => {
        if (next[i].x === c.x && next[i].z === c.z) return;
        const col = resolveBuildingCollisions(next[i].x, next[i].z, 1.9, BUILDINGS, c.y || 0, { solidEnterable: true });
        c.x = col.x; c.z = col.z; moved = true;
      });
      if (!moved) break;
    }
  }

  /**
   * V_59 (from _step): more police by wanted stars. Station cars join the chase from 3 stars, the
   * helicopter takes off from 4. The car owner (solo or the host) runs them; guests follow the rows.
   */
  step(dt) {
    const { w } = this;
    if (w._isGuest() || !w.cars) return;
    const wanted = w._worldPlayers().filter((p) => p.stars > 0 && !p.dead);
    const top = wanted.reduce((a, p) => (!a || p.stars > a.stars ? p : a), null);
    const stars = top ? top.stars : 0;
    for (const car of pickStationCars(w.cars, top, stationCarsFor(stars))) this._sendOut(car);
    // V_59/V_60: one police helicopter at 4 stars, a second at 5.
    this._policeHelis ||= w.cars.filter((c) => c.policeHeli).sort((a, b) => (a.heliRank || 0) - (b.heliRank || 0));
    const want = helisFor(stars);
    for (const heli of this._policeHelis) {
      if ((heli.heliRank || 0) >= want || heli.heliChase || heli === w.inCar || heli.remoteDriverId
        || !vehicleDrivable(heli.wk) || (heli.seatsState || []).some((o) => o != null)) continue;
      heli.heliChase = true;
      const lead = this._policeHelis.find((h) => h !== heli && h.heliChase);
      heli.heliAng = lead ? lead.heliAng : Math.atan2(heli.z - top.z, heli.x - top.x);
      w._seatNpcDriver(heli);
      if (top.me) w.cb.onToast?.(heli.heliRank ? '🚁🚁 Thêm một trực thăng cảnh sát!' : '🚁 Trực thăng cảnh sát đang tới!');
    }
    // V_60: chasers spread around their target. A chaser keeps its ring slot (a newcomer takes the
    // nearest free one); once a second the nearest few get the right to ram.
    const chasers = w.cars.filter((c) => c.police && c.ai && c.chaseId && !c.policeHeli);
    w._chasers = chasers;
    if (w.elapsed - (this._slotAt ?? -Infinity) < 1) return;
    this._slotAt = w.elapsed;
    const pos = new Map(w._worldPlayers().map((p) => [p.id, p]));
    const byTarget = new Map();
    for (const c of chasers) {
      const t = pos.get(c.chaseId);
      c._slotD = t ? Math.hypot(t.x - c.x, t.z - c.z) : Infinity;
      if (!byTarget.has(c.chaseId)) byTarget.set(c.chaseId, []);
      byTarget.get(c.chaseId).push(c);
    }
    for (const [id, list] of byTarget) {
      const t = pos.get(id);
      if (!t) continue;
      const tv = t.me ? w.inCar : null;
      const slots = assignSlots(list.map((c) => ({ x: c.x, z: c.z, slot: c._slotFor === id ? c.chaseSlot : null })),
        { x: t.x, z: t.z, yaw: tv ? tv.yaw : t.me ? w.player.yaw : (t.rp?.yaw || 0) });
      list.forEach((c, i) => { c.chaseSlot = slots[i]; c._slotFor = id; });
      list.sort((a, b) => a._slotD - b._slotD).forEach((c, i) => { c.ramRank = i; }); // the nearest ram
    }
  }

  /**
   * V_60: where a chasing police car drives this frame. Far away or behind a building: along the road
   * route (planned again every second). Close with a clear line: its own slot around the target, and
   * into the target (ram) up close. Other chasers push it aside; stuck against something, it backs out.
   * Returns { x, z, speed, reverse, mode }.
   */
  aim(car, chaseT, dt) {
    const { w } = this;
    const veh = chaseT.me ? w.inCar : null;
    const at = chaseT.me ? (veh || w.player) : (chaseT.rp || chaseT);
    const target = {
      x: at.x, z: at.z,
      yaw: veh ? veh.yaw : chaseT.me ? w.player.yaw : (chaseT.rp?.yaw || 0),
      speed: veh ? veh.speed || 0 : 0,
    };
    // V_61: a flying target is out of reach: wait on the road below it (the helicopters chase).
    const air = targetAirborne({
      y: at.y || 0,
      ground: getGroundHeight(at.x, (at.y || 0) + 0.5, at.z, PLATFORMS),
      aircraft: Boolean(veh && (veh.kind === 'plane' || veh.kind === 'heli')),
    });
    let hold = null;
    if (air) {
      const snap = nearestRoadPoint(target.x, target.z, (w._roadSegs ||= roadSegments(WORLD)));
      hold = snap ? { x: snap.x, z: snap.z } : { x: target.x, z: target.z };
    }
    const goal = hold || target;
    const dist = Math.hypot(target.x - car.x, target.z - car.z);
    const grid = w.combat?.grid;
    const clear = !air && dist <= CHASE.directM && (!grid || lineOfSight({ x: car.x, y: (car.y || 0) + 1, z: car.z }, { x: target.x, y: (at.y || 0) + 1, z: target.z }, grid));
    if (!clear) {
      if (chaseNeedsReplan(car.chaseRoute, goal, w.elapsed)) {
        // V_61: roads the chasers ahead of it already take cost more, so they come in from different sides.
        const avoid = chaseAvoid(car, w._chasers || []);
        const spread = avoid.size ? planRoute(car.x, car.z, goal.x, goal.z, { avoid, penalty: CHASE.sharePenalty }) : null;
        const short = !spread || spread.onRoad ? planRoute(car.x, car.z, goal.x, goal.z) : spread;
        const r = spread && spread.length <= short.length * CHASE.maxDetour ? spread : short;
        car.chaseRoute = { points: r.points, i: 1, at: w.elapsed, edges: r.edges || [] };
      }
      car.chaseRoute.i = advanceRoute(car.chaseRoute, car);
    }
    const aim = air ? holdAim(car, hold, car.chaseRoute)
      : chaseAim(car, target, car.chaseSlot || 0, clear, car.chaseRoute, { canRam: mayRam(car.ramRank ?? 0, w.elapsed, car.ramBackUntil) });
    const others = w._chasers || [];
    const p = aim.mode === 'ram' ? aim : spreadAim(aim, car, others);
    const stuck = stepStuck(car.chaseStuck, { speed: car.speed, want: aim.speed, hitWall: car.chaseHitWall, dt });
    car.chaseStuck = stuck.st;
    const ease = aim.mode !== 'ram' && chaserAhead(car, others);
    // V_60: a slot just behind: back into it instead of looping round through the target.
    const tail = !stuck.reverse && aim.mode === 'slot' && slotBehind(car, aim);
    const reverse = stuck.reverse || tail;
    car.chaseMode = reverse ? 'reverse' : aim.mode;
    car.chaseBody = aim.mode === 'ram' ? null : veh; // pushApart keeps a non-rammer off the target car
    return { x: p.x, z: p.z, speed: reverse ? CHASE.reverseSpeed : ease ? aim.speed * 0.45 : aim.speed, reverse: stuck.reverse, tail, mode: car.chaseMode };
  }

  /** V_59: a station police car leaves its bay with an officer and joins the closest lane (then the chase). */
  _sendOut(car) {
    const { w } = this;
    const route = nearestLaneEntry(trafficLanes(car.kind), car.x, car.z);
    if (!route) return;
    Object.assign(car, { dispatched: true, loop: route.loop, waypointIdx: route.waypointIdx, entryPt: route.pt, idleS: 0, speed: 0, ai: true });
    w._seatNpcDriver(car);
  }

  /** V_59: the police helicopter circles the nearest wanted player, or flies home and lands. */
  stepHeli(car, dt) {
    const { w } = this;
    if (!vehicleDrivable(car.wk)) { car.heliChase = false; return; }
    const players = w._worldPlayers();
    const stars = Math.max(0, ...players.filter((p) => !p.dead).map((p) => p.stars || 0));
    const t = helisFor(stars) > (car.heliRank || 0) ? wantedTarget(players, car) : null;
    let target = null;
    if (t) {
      const at = t.me ? (w.inCar || w.player) : t;
      target = { x: at.x, z: at.z, ground: t.me ? (at.y || 0) : (t.rp?.y || 0) };
    }
    const home = car.wkHome || { x: car.x, y: car.y, z: car.z };
    // V_60: the second helicopter keeps the first one's angle and circles opposite it.
    const lead = car.heliRank ? this._policeHelis?.find((h) => h !== car && h.heliChase) : null;
    if (lead && target) car.heliAng = lead.heliAng;
    const next = stepHeliChase({ x: car.x, y: car.y || 0, z: car.z, yaw: car.yaw, ang: car.heliAng }, target, home, dt, car.heliRank ? Math.PI : 0);
    car.x = next.x; car.y = next.y; car.z = next.z;
    car.heliAng = next.ang;
    car.yaw = lerpAngle(car.yaw, next.yaw, Math.min(1, dt * 3));
    car.speed = 0;
    car.vy = 0;
    car.grounded = false;
    car.boosting = false; car.drifting = false; car.braking = false;
    if (next.landed) {
      car.heliChase = false;
      car.grounded = true;
      car.yaw = home.yaw ?? car.yaw;
      this.dropDriver(car);
    }
  }

  /** V_59: the pilot of a landed police helicopter goes back inside (no walker left on the roof). */
  dropDriver(car) {
    const { w } = this;
    const drv = car.npcDriver;
    if (!drv) return;
    car.npcDriver = null;
    w.exteriorGroup.remove(drv.mesh.root);
    disposeTransientGroup(drv.mesh.root); // V_62: a new pilot is built for every chase
  }

  raiseStars() {
    const { w } = this;
    if (w.comfort.calm || w.party.on) return; // V_78: calm mode has no police. V_98: neither has a party game
    w.wanted = addWantedStar(w.wanted, WANTED_MAX); // V_59: up to 5 stars
    if (w.sirenCooldown <= 0) {
      audio.play('siren');
      w.sirenCooldown = 3.5;
    }
    w._emitHud();
  }
}
