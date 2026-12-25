// V_121 (out of world3d.js): the food truck, the golden cat and the street dance: when they come, who gets paid, and
// what a guest sees of the one the host runs. The rules: stepStreetEvent in world3d-events.js.
import * as audio from './audio.js?v=121';
import { saveJSON } from './storage.js?v=121';
import { buildDanceRing3D, buildFoodTruck3D, buildGoldenCat3D } from './world3d-art.js?v=121';
import { disposeTransientGroup } from './world3d-batch.js?v=121';
import { EVENT_CONFIG, STREET_EVENT_TYPES, spawnStreetEvent, stepStreetEvent } from './world3d-events.js?v=121';
import { earnCash } from './world3d-logic.js?v=121';
import { nearestPlayer, sharesEventReward } from './world3d-worldsync-logic.js?v=121';

export class StreetEvents {
  constructor(world) {
    this.w = world;
    this.streetEventMesh = null;
    this._streetEventTimer = 36;
    this._goldenCatPuffCd = 0;
  }

  clear() {
    const { w } = this;
    while (w.streetEventGroup.children.length) {
      const child = w.streetEventGroup.children[0];
      w.streetEventGroup.remove(child);
      disposeTransientGroup(child);
    }
    this.streetEventMesh = null;
  }

  trigger(type = null) {
    const { w } = this;
    this.clear();
    const refPos = w.getWorldAnchorPos();
    const preferredType = STREET_EVENT_TYPES.includes(type) ? type : null;
    const evt = spawnStreetEvent(refPos, { preferredType, lastType: w.streetEventState.lastType });
    w.streetEventState.activeEvent = evt;
    w.streetEventState.lastType = evt.type;
    this._streetEventTimer = 50;

    let mesh = null;
    if (evt.type === 'food_truck') mesh = buildFoodTruck3D(w.nightGlowList);
    else if (evt.type === 'golden_cat') mesh = buildGoldenCat3D();
    else mesh = buildDanceRing3D(w.nightGlowList);

    mesh.position.set(evt.x, evt.y || 0, evt.z);
    w.streetEventGroup.add(mesh);
    this.streetEventMesh = mesh;

    audio.play('event');
    w.hear('event', evt);
    w.cb.onToast?.(`${evt.emoji} ${evt.title} tại ${evt.landmark}!`);
    w.cb.onStreetEvent?.({ status: 'spawned', event: evt });
    w._emitHud();
    return evt;
  }

  /** V_47 (from _step) 6b. Dynamic Random Street Events (auto-spawn ~50s, update fleeing Mèo Vàng, complete/expire!) */
  step(dt) {
    const { w } = this;
    if (this._goldenCatPuffCd > 0) this._goldenCatPuffCd = Math.max(0, this._goldenCatPuffCd - dt);
    // V_58: a guest only draws the host's event (`hostEvent`); the host runs it for everyone.
    if (w._isGuest()) {
      const m = this.streetEventMesh;
      const ev = w.streetEventState.activeEvent;
      if (m && ev) {
        m.update?.(w.elapsed);
        const t = Math.min(1, dt * 8); // the host sends 4 times a second: glide, don't jump (the fleeing cat)
        m.position.x += (ev.x - m.position.x) * t;
        m.position.z += (ev.z - m.position.z) * t;
      }
      return;
    }
    if (!w.streetEventState.activeEvent) {
      if (!w.activeDoorBuilding && !w.photoMode) {
        this._streetEventTimer -= dt;
        if (this._streetEventTimer <= 0) {
          this.trigger();
        }
      }
    } else {
      if (this.streetEventMesh) this.streetEventMesh.update?.(w.elapsed);
      const curEv0 = w.streetEventState.activeEvent;
      // V_58: the event reacts to the nearest player outdoors (me or a friend).
      const who = nearestPlayer(w._worldPlayers(), curEv0);
      if (who) {
        const curEv = curEv0;
        const nearBoom = w.activeBoomboxes.some(
          (bb) => !bb.inInterior && Math.hypot(bb.x - curEv.x, bb.z - curEv.z) <= 16,
        );
        const reachPad = w.accessory === 'cat_ears' ? 1.5 : 0;
        const evInput = reachPad > 0 ? { ...curEv, radius: (curEv.radius || 7) + reachPad } : curEv;
        const evRes = stepStreetEvent(evInput, {
          px: who.me ? w.player.x : who.x,
          pz: who.me ? w.player.z : who.z,
          boomboxActive: nearBoom,
          confetti: w.confettiBursts.some((c) => c.parent === w.exteriorGroup),
        }, dt);

        if (evRes.completed) {
          w.streetEventState.activeEvent = null;
          this.clear();
          this._streetEventTimer = 50;
          w.mp?.sendEventDone(curEv); // V_58: each friend at it gets their own reward
          if (!who.me && !sharesEventReward(w.player, { x: curEv.x, z: curEv.z, r: curEv.radius || 7 })) {
            w.cb.onToast?.(`🎉 Bạn chơi đã xong ${curEv.title}`);
            w.cb.onStreetEvent?.({ status: 'expired', event: null, type: evRes.type, title: evRes.title });
            w._emitHud();
            return;
          }
          w.streetEventState.completedCount = (w.streetEventState.completedCount || 0) + 1;
          w.cash = earnCash(w.cash, evRes.rewardCash);
          w.note('events');
          saveJSON('w3d-cash', w.cash);
          audio.play('event');
          audio.play('stunt');
          w.fireConfetti();
          w.cb.onToast?.(evRes.message);
          w.cb.onStreetEvent?.({ status: 'completed', event: null, rewardCash: evRes.rewardCash, type: evRes.type, title: evRes.title });
          w._emitHud();
        } else if (evRes.expired) {
          w.streetEventState.activeEvent = null;
          this.clear();
          this._streetEventTimer = 50;
          w.cb.onToast?.(evRes.message);
          w.cb.onStreetEvent?.({ status: 'expired', event: null, type: evRes.type, title: evRes.title });
          w._emitHud();
        } else if (evRes.event) {
          if (reachPad > 0) evRes.event.radius = curEv.radius;
          w.streetEventState.activeEvent = evRes.event;
          if (this.streetEventMesh && evRes.event.type === 'golden_cat') {
            this.streetEventMesh.position.set(evRes.event.x, evRes.event.y || 0, evRes.event.z);
            this.streetEventMesh.rotation.y = evRes.event.yaw || 0;
            if (evRes.fleeing && this._goldenCatPuffCd <= 0) {
              this._goldenCatPuffCd = 0.18;
              w._spawnPuff(evRes.event.x, 0.7, evRes.event.z, { color: '#ffe14d', vy: 1.4, scale: 0.78, life: 0.35 });
            }
          }
        }
      }
    }
  }

  /** Guest: the host's street event (null when none). */
  hostEvent(ev) {
    const { w } = this;
    if (!w._isGuest()) return;
    const cur = w.streetEventState.activeEvent;
    if (!ev) {
      if (cur) {
        w.streetEventState.activeEvent = null;
        this.clear();
        w._emitHud();
      }
      return;
    }
    if (!cur || cur.id !== ev.id) {
      this.clear();
      let mesh = null;
      if (ev.type === 'food_truck') mesh = buildFoodTruck3D(w.nightGlowList);
      else if (ev.type === 'golden_cat') mesh = buildGoldenCat3D();
      else mesh = buildDanceRing3D(w.nightGlowList);
      mesh.position.set(ev.x, 0, ev.z);
      w.streetEventGroup.add(mesh);
      this.streetEventMesh = mesh;
      w.streetEventState.lastType = ev.type;
      audio.play('event');
      w.hear('event', ev);
      w.cb.onToast?.(`${ev.emoji} ${ev.title}!`);
      w.cb.onStreetEvent?.({ status: 'spawned', event: ev });
    }
    w.streetEventState.activeEvent = ev;
    if (this.streetEventMesh) this.streetEventMesh.rotation.y = ev.yaw || 0; // position glides in step
    w._emitHud();
  }

  /** Guest: the host's event was finished. A guest standing at it gets the reward too. */
  hostDone(d) {
    const { w } = this;
    if (!w._isGuest()) return;
    w.streetEventState.activeEvent = null;
    this.clear();
    const me = w.inCar || w.player;
    const title = EVENT_CONFIG[d.type]?.title || '';
    if (!w.activeDoorBuilding && sharesEventReward(me, d)) {
      w.streetEventState.completedCount = (w.streetEventState.completedCount || 0) + 1;
      w.cash = earnCash(w.cash, d.reward);
      w.note('events');
      saveJSON('w3d-cash', w.cash);
      audio.play('event');
      audio.play('stunt');
      w.fireConfetti();
      w.cb.onToast?.(`🎉 ${title} xong! +💵 ${d.reward}`);
      w.cb.onStreetEvent?.({ status: 'completed', event: null, rewardCash: d.reward, type: d.type, title });
    } else {
      w.cb.onToast?.(`🎉 Bạn chơi đã xong ${title}`);
      w.cb.onStreetEvent?.({ status: 'expired', event: null, type: d.type, title });
    }
    w._emitHud();
  }
}
