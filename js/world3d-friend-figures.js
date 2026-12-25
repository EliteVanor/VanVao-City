// V_121 (out of world3d.js): the figures of the friends in your room: who sits where, what they wear, how they move
// between two messages. The messages: world3d-mp.js. The list itself stays on the world (`remotePlayers`).
import { SKINS } from './bodies.js?v=121';
import { badgeSprite, buildPlayer3D, setPlayerAccessory3D } from './world3d-art.js?v=121';
import { disposeTransientGroup } from './world3d-batch.js?v=121';
import { applyLimbPose, applyRoomPose } from './world3d-body-pose.js?v=121';
import { seatTaken } from './world3d-carsync-logic.js?v=121';
import {
  PARACHUTE_SHAPE, assignVehicleSeat, chutePose, getSeatWorldPos, lerpAngle, releaseVehicleSeat, remotePose, swimPose,
} from './world3d-logic.js?v=121';
import { REMOTE_SMOOTH, stepRemote, trackRemote } from './world3d-mp-logic.js?v=121';

export class FriendFigures {
  constructor(world) {
    this.w = world;
  }

  /**
   * Sync remote co-op friend AND multi-seat vehicle state!
   */
  upsert(id, st) {
    const { w } = this;
    let rp = w.remotePlayers.get(id);
    if (!rp) {
      const skinObj = Object.hasOwn(SKINS, st.skin) ? SKINS[st.skin] : w.skin; // V_121: "constructor" is no skin
      const mesh = buildPlayer3D(skinObj, w.face, w.tone);
      setPlayerAccessory3D(mesh, st.accessory || 'none');
      const tag = badgeSprite(st.name || 'Bạn chơi', { bg: '#7ce8c8', size: 1.35, fontSize: 30 });
      tag.position.set(0, 3.35, 0);
      mesh.root.add(tag);
      w.scene.add(mesh.root);
      rp = {
        id,
        name: st.name || 'Bạn chơi',
        skin: st.skin,
        accessory: st.accessory || 'none',
        interiorId: st.interiorId || null,
        x: st.x || 0, y: st.y || 0, z: st.z || 14, yaw: st.yaw || 0,
        tx: st.x || 0, ty: st.y || 0, tz: st.z || 14, tyaw: st.yaw || 0,
        moving: false,
        inCarId: null,
        seatIndex: null,
        pose: 'walk',
        chute: null,
        // Fixed per friend, so two swimmers side by side do not stroke in lockstep.
        phase: [...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) * 0.01,
        mesh, tag, bubble: null, bubbleTimer: 0,
      };
      w.remotePlayers.set(id, rp);
    }

    const nextCarId = st.inCarId || null;
    const nextSeatIndex = nextCarId
      ? (Number.isInteger(st.seatIndex) ? st.seatIndex : 0)
      : null;

    // Release previous vehicle seat if the remote friend exited or switched cars/seats
    if (rp.inCarId && (rp.inCarId !== nextCarId || rp.seatIndex !== nextSeatIndex)) {
      const prevCar = w.cars.find((c) => c.id === rp.inCarId);
      if (prevCar) {
        prevCar.seatsState = releaseVehicleSeat(prevCar.seatsState, id).seatsState;
        if (prevCar.remoteDriverId === id) {
          prevCar.remoteDriverId = null;
          prevCar.remoteTarget = null;
          prevCar.speed = 0;
          prevCar.boosting = false;
          prevCar.drifting = false;
        }
      }
    }

    rp.tx = st.x ?? rp.tx;
    rp.ty = st.y ?? rp.ty;
    rp.tz = st.z ?? rp.tz;
    rp.tyaw = st.yaw ?? rp.tyaw;
    rp.track = trackRemote(rp.track, { x: rp.tx, y: rp.ty, z: rp.tz }, w.elapsed); // V_39
    rp.moving = !!st.moving;
    rp.stars = Number.isInteger(st.stars) ? st.stars : 0; // V_58
    rp.inCarId = nextCarId;
    rp.seatIndex = nextSeatIndex;
    rp.interiorId = st.interiorId || null;
    w.home.saw(rp); // V_116
    w.tables.saw(rp); // V_118
    this._pose(rp, remotePose(st));
    rp.shot = st.shot || null; // V_107
    w.combat?.syncRemoteGear(rp, st);

    // Bind remote peer into their seat & sync driven vehicle if seatIndex === 0
    if (rp.inCarId) {
      const car = w.cars.find((c) => c.id === rp.inCarId);
      if (car) {
        // V_56: the host settles a contested driver's seat: the first driver keeps it.
        const myId = w.mp?.myId;
        if (w.mp?.isHost && nextSeatIndex === 0 && (seatTaken(car.seatsState, id) || car === w.inCar)) {
          const holder = car === w.inCar ? myId : car.seatsState[0];
          if (holder !== id) w.mp.denySeat?.(id, car.id);
        }
        if (nextSeatIndex >= 0 && nextSeatIndex < car.seatsState.length && (car.seatsState[nextSeatIndex] == null || car.seatsState[nextSeatIndex] === id)) {
          car.seatsState[nextSeatIndex] = id;
        } else {
          const seatRes = assignVehicleSeat(car.seatsState, id, nextSeatIndex === 0);
          if (seatRes.ok) {
            car.seatsState = seatRes.seatsState;
            rp.seatIndex = seatRes.seatIndex;
          }
        }

        // V_31: only a peer who really holds seat 0 drives. A failed seat claim kept the asked-for
        // index, so any peer could take over a car someone else was driving and teleport it.
        if (rp.seatIndex === 0 && car.seatsState[0] === id && car !== w.inCar) {
          const firstBind = car.remoteDriverId !== id || !car.remoteTarget;
          const tx = st.carX ?? rp.tx;
          const ty = st.carY ?? rp.ty ?? 0;
          const tz = st.carZ ?? rp.tz;
          const tyaw = st.carYaw ?? rp.tyaw;
          const tspeed = st.carSpeed ?? 0;
          car.remoteDriverId = id;
          car.ai = false;
          if (car.npcDriver) w._ejectNpcDriver(car, { silent: true });
          car.remoteTarget = {
            x: tx, y: ty, z: tz, yaw: tyaw, speed: tspeed,
            boosting: !!st.boosting,
            drifting: !!st.drifting,
            // V_39: the car's own speed and heading say where it is between states.
            track: trackRemote(null, { x: tx, y: ty, z: tz, yaw: tyaw, speed: tspeed }, w.elapsed),
          };
          car.boosting = !!st.boosting;
          car.drifting = !!st.drifting;
          if (firstBind || Math.hypot(tx - car.x, tz - car.z) > 15) {
            car.x = tx;
            car.y = ty;
            car.z = tz;
            car.yaw = tyaw;
            car.speed = tspeed;
            car.mesh.root.position.set(car.x, car.y, car.z);
            car.mesh.root.rotation.y = car.yaw;
          }
          if (st.carColor && car.customColor !== st.carColor) {
            w.paintCar(car, st.carColor);
          }
          if (w.ridingCar === car) w.ridingPeerId = id;
          if (st.carWk) w.wrecks?.applyOwnerWreck(car, st.carWk); // V_56: the driver owns the engine
        } else if (car.remoteDriverId === id && rp.seatIndex !== 0) {
          car.remoteDriverId = null;
          car.remoteTarget = null;
          car.speed = 0;
          car.boosting = false;
          car.drifting = false;
        }
      }
    }

    if (st.accessory && st.accessory !== rp.accessory) {
      rp.accessory = st.accessory;
      setPlayerAccessory3D(rp.mesh, rp.accessory);
    }

    if (st.name && st.name !== rp.name) {
      rp.name = st.name;
      rp.mesh.root.remove(rp.tag);
      rp.tag = badgeSprite(rp.name, { bg: '#7ce8c8', size: 1.35, fontSize: 30 });
      rp.tag.position.set(0, 3.35, 0);
      rp.mesh.root.add(rp.tag);
    }
  }

  /** Switch a friend's body pose: build their canopy on first glide, splash when they hit or leave the water. */
  _pose(rp, pose) {
    const { w } = this;
    const prev = rp.pose;
    if (pose === prev) return;
    rp.pose = pose;
    if (pose === 'chute' && !rp.chute) {
      rp.chute = w._buildParachuteMesh();
      w.scene.add(rp.chute);
    }
    const sameRoom = (rp.interiorId || null) === (w._roomId());
    if (sameRoom && (pose === 'swim') !== (prev === 'swim')) {
      const into = pose === 'swim';
      w._spawnPuff?.(rp.tx, into ? 0.2 : 0.3, rp.tz, {
        color: '#e8fbff', vy: into ? 2.2 : 1.4, scale: into ? 1.1 : 0.7, life: into ? 0.45 : 0.3,
      });
    }
  }

  remove(id) {
    const { w } = this;
    w.party?.gone(id); // V_98
    const rp = w.remotePlayers.get(id);
    if (!rp) return;
    w.kitchen?.gone(id);
    w.tet?.gone(id); // V_112
    w.home?.gone(id);
    w.tables?.gone(id);
    if (rp.inCarId) {
      const car = w.cars.find((c) => c.id === rp.inCarId);
      if (car) {
        car.seatsState = releaseVehicleSeat(car.seatsState, id).seatsState;
        if (car.remoteDriverId === id) {
          car.remoteDriverId = null;
          car.remoteTarget = null;
          car.speed = 0;
          car.boosting = false;
          car.drifting = false;
        }
      }
    }
    w.scene.remove(rp.mesh.root);
    disposeTransientGroup(rp.mesh.root);
    if (rp.chute) {
      w.scene.remove(rp.chute);
      disposeTransientGroup(rp.chute);
      rp.chute = null;
    }
    w.remotePlayers.delete(id);
    if (w.ridingPeerId === id) w.ridingPeerId = null;
  }

  emote(id, text) {
    const { w } = this;
    const rp = w.remotePlayers.get(id);
    if (!rp) return;
    if (rp.bubble) rp.mesh.root.remove(rp.bubble);
    rp.bubble = badgeSprite(text, { bg: '#ffe14d', size: 1.6, fontSize: 32 });
    rp.bubble.position.set(0, 4.15, 0);
    rp.mesh.root.add(rp.bubble);
    rp.bubbleTimer = 3.0;
    if (text.includes(' ')) w.home.farWord(rp, text); // V_116: words, not a lone picture
  }

  /** V_47 (from _step) 4. Interpolate Remote Co-Op Friends (seated neatly inside any seat 0..5!) */
  step(dt) {
    const { w } = this;
    const localInteriorId = w._roomId();
    for (const rp of w.remotePlayers.values()) {
      const k = Math.min(1, dt * REMOTE_SMOOTH.rate);
      const at = stepRemote(rp, rp.track || { x: rp.tx, z: rp.tz, vx: 0, vz: 0, at: w.elapsed }, w.elapsed, dt);
      rp.x = at.x;
      rp.y += (rp.ty - rp.y) * k;
      rp.z = at.z;
      rp.yaw = lerpAngle(rp.yaw, rp.tyaw, Math.min(1, dt * 12));

      // V_26: a friend who is down vanishes (their death puff showed) until they respawn.
      rp.mesh.root.visible = (rp.interiorId || null) === localInteriorId && !rp.dead && !w.party.hides(rp.id);

      const drivenCar = rp.inCarId ? w.cars.find((c) => c.id === rp.inCarId) : null;
      if (drivenCar && !rp.interiorId) {
        const seatIdx = Number.isInteger(rp.seatIndex) ? rp.seatIndex : 0;
        const pos = getSeatWorldPos(drivenCar, seatIdx);
        const bob = drivenCar.kind === 'boat' ? Math.sin(w.elapsed * 3.2 + drivenCar.x) * w.storm.wave : 0;
        rp.mesh.root.position.set(pos.x, pos.y + bob, pos.z);
        rp.mesh.root.rotation.set(0, pos.yaw, 0, 'XYZ');
        rp.mesh.root.scale.set(0.88, 0.88, 0.88);
        rp.mesh.legL.rotation.x = -1.1;
        rp.mesh.legR.rotation.x = -1.1;
        rp.mesh.armL.rotation.x = seatIdx === 0 ? -0.9 : -0.45;
        rp.mesh.armR.rotation.x = seatIdx === 0 ? -0.9 : -0.45;
      } else {
        rp.mesh.root.position.set(rp.x, rp.y, rp.z);
        rp.mesh.root.rotation.set(0, rp.yaw, 0, 'XYZ');
        rp.mesh.root.scale.set(1, 1, 1);
        const t = w.elapsed + rp.phase;
        if (rp.pose === 'swim') {
          const pose = swimPose(t, rp.moving);
          rp.mesh.root.position.y = rp.y + pose.sinkY;
          applyLimbPose(rp.mesh, pose);
        } else if (rp.pose === 'chute') {
          applyLimbPose(rp.mesh, chutePose(t));
        } else if (rp.pose === 'sit' || rp.pose === 'sleep') {
          // V_21: a friend sitting or sleeping in the same room (their y is the seat height).
          // Same room layout on both screens: use the local bed spot for the pillow point.
          const bed = rp.pose === 'sleep'
            ? (w.roomSpots || []).find((s) => s.type === 'sleep' && Math.hypot(s.x - rp.x, s.z - rp.z) < 0.3)
            : null;
          applyRoomPose(rp.mesh, rp.pose, rp.x, rp.y, rp.z, rp.yaw, t, bed);
        } else {
          const sw = rp.moving ? Math.sin(w.elapsed * 11) * 0.65 : 0;
          rp.mesh.legL.rotation.x = sw;
          rp.mesh.legR.rotation.x = -sw;
          rp.mesh.armL.rotation.x = -sw * 0.7;
          rp.mesh.armR.rotation.x = sw * 0.7;
          w.photo.poseFriend(rp, rp.shot, dt); // V_107
        }
      }
      if (rp.chute) {
        const glide = rp.pose === 'chute' && rp.mesh.root.visible;
        rp.chute.visible = glide;
        if (glide) {
          rp.chute.position.set(rp.x, rp.y + PARACHUTE_SHAPE.handY, rp.z);
          rp.chute.rotation.y = rp.yaw;
          rp.chute.rotation.z = Math.sin(w.elapsed * 1.7 + rp.phase) * 0.06;
        }
      }
      if (rp.bubble) {
        rp.bubbleTimer -= dt;
        if (rp.bubbleTimer <= 0) {
          rp.mesh.root.remove(rp.bubble);
          rp.bubble = null;
        }
      }
    }
  }
}
