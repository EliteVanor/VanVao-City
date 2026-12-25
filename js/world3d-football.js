// V_121 (out of world3d.js): the ball at the stadium. Who runs it: you alone, or the host of the room; a guest draws
// the ball of the host. The rules of the ball: stepSoccerBall in world3d-events.js.
import * as audio from './audio.js?v=121';
import { saveJSON } from './storage.js?v=121';
import { SOCCER_GOAL_REWARD, SOCCER_PITCH, stepSoccerBall } from './world3d-events.js?v=121';
import { earnCash } from './world3d-logic.js?v=121';
import { WORLD_SYNC, friendKicker } from './world3d-worldsync-logic.js?v=121';

export class Football {
  constructor(world) {
    this.w = world;
    this._prevKickEntityPos = null;
    this._hostGoals = undefined;
  }

  /** Guest: the host's stadium ball. A goal while I stand by the pitch pays me too. */
  hostBall(b) {
    const { w } = this;
    if (!w._isGuest() || !b) return;
    const s = w.soccerState;
    w._hostBallAt = w.elapsed;
    const far = Math.hypot(b.x - s.x, b.z - s.z) > WORLD_SYNC.ballSnapM;
    const scored = b.goals > (s.goals || 0) && Number.isFinite(this._hostGoals);
    const gained = b.goals - (this._hostGoals ?? b.goals);
    this._hostGoals = b.goals;
    w.soccerState = {
      ...s,
      x: far ? b.x : s.x + (b.x - s.x) * 0.5,
      z: far ? b.z : s.z + (b.z - s.z) * 0.5,
      vx: b.vx, vz: b.vz, goals: b.goals, celebrateTimer: b.celebrateTimer,
    };
    w.soccerBallMesh?.position.set(w.soccerState.x, 0.52, w.soccerState.z);
    if (scored && gained > 0 && w.party.st?.game !== 'ball') {
      audio.play('goal');
      const me = w.inCar || w.player;
      const near = !w.activeDoorBuilding && Math.hypot(me.x - SOCCER_PITCH.cx, me.z - SOCCER_PITCH.cz) <= WORLD_SYNC.goalShareM;
      if (near) {
        const reward = SOCCER_GOAL_REWARD;
        w.cash = earnCash(w.cash, reward);
        w.note('goals');
        saveJSON('w3d-cash', w.cash);
        w.fireConfetti({ x: SOCCER_PITCH.cx, y: 1.8, z: SOCCER_PITCH.cz });
        w.cb.onToast?.(`⚽ VÀO RỒI! Bàn thắng #${b.goals} (+💵 ${reward})!`);
        w._emitHud();
      }
    }
  }

  /** V_47 (from _step) 6c. Stadium Soccer Ball Mini-Game at Sân Vận Động (56, 180) */
  step(dt) {
    const { w } = this;
    // V_58: a guest draws the host's ball (`hostBall`) and kicks it through the host.
    if (w.soccerBallMesh && w._isGuest() && w.elapsed - (w._hostBallAt ?? -Infinity) < 1.5) {
      const s = w.soccerState;
      s.x += (s.vx || 0) * dt;
      s.z += (s.vz || 0) * dt;
      w.soccerBallMesh.position.set(s.x, 0.52, s.z);
      w.soccerBallMesh.rotation.z -= (s.vx || 0) * dt * 2.2;
      w.soccerBallMesh.rotation.x += (s.vz || 0) * dt * 2.2;
      return;
    }
    // V_58: the host keeps the ball live while any friend is at the pitch, even from indoors.
    const friendsAtPitch = w.mp?.connected && w.mp.isHost
      ? [...w.remotePlayers.values()].filter((rp) => !rp.interiorId && !rp.dead && Math.hypot((rp.tx ?? rp.x) - SOCCER_PITCH.cx, (rp.tz ?? rp.z) - SOCCER_PITCH.cz) < 26)
      : [];
    if (w.soccerBallMesh && ((!w.activeDoorBuilding && !w.photoMode) || friendsAtPitch.length)) {
      const entity = w.inCar || w.player;
      const meOut = !w.activeDoorBuilding && !w.photoMode;
      const distPitch = meOut ? Math.hypot(entity.x - SOCCER_PITCH.cx, entity.z - SOCCER_PITCH.cz) : Infinity;
      const ballMoving = Math.hypot(w.soccerState.vx || 0, w.soccerState.vz || 0) > 0.05 || (w.soccerState.celebrateTimer || 0) > 0;
      if (distPitch < 26 || ballMoving || friendsAtPitch.length) {
        const kickers = [];
        const prev = this._prevKickEntityPos || { x: entity.x, z: entity.z };
        const invDt = dt > 0.002 ? 1 / dt : 60;
        const evx = Math.max(-30, Math.min(30, (entity.x - prev.x) * invDt));
        const evz = Math.max(-30, Math.min(30, (entity.z - prev.z) * invDt));
        this._prevKickEntityPos = { x: entity.x, z: entity.z };
        if (meOut && (w.player.y || 0) < 2.2) {
          kickers.push({ x: entity.x, z: entity.z, vx: evx, vz: evz, radius: w.inCar ? 1.55 : 0.78 });
        }
        for (const rp of friendsAtPitch) {
          if ((rp.ty ?? rp.y ?? 0) < 2.2) kickers.push(friendKicker({ x: rp.x, z: rp.z, vx: rp.track?.vx, vz: rp.track?.vz }, { inCar: Boolean(rp.inCarId) }));
        }
        for (const k of w.party.kickers()) kickers.push(k); // V_98
        for (const npc of w.npcs) {
          if (npc.seatedCarId || w.party.st?.game === 'ball') continue;
          if (npc.x >= SOCCER_PITCH.minX - 1 && npc.x <= SOCCER_PITCH.maxX + 1 && npc.z >= SOCCER_PITCH.minZ - 1 && npc.z <= SOCCER_PITCH.maxZ + 1) {
            kickers.push({ x: npc.x, z: npc.z, vx: Math.sin(npc.yaw) * (npc.speed || 0), vz: Math.cos(npc.yaw) * (npc.speed || 0), radius: 0.7 });
          }
        }
        const sRes = stepSoccerBall(w.soccerState, kickers, dt);
        w.soccerState = sRes.state;
        w.soccerBallMesh.position.set(w.soccerState.x, 0.52, w.soccerState.z);
        w.soccerBallMesh.rotation.z -= (w.soccerState.vx || 0) * dt * 2.2;
        w.soccerBallMesh.rotation.x += (w.soccerState.vz || 0) * dt * 2.2;
        if (sRes.kicked) audio.play('kickBall');
        if (sRes.scored && w.party.goal(sRes.side)) { // V_98: it counts for a team
        } else if (sRes.scored && !(meOut && distPitch <= WORLD_SYNC.goalShareM) && friendsAtPitch.length) {
          audio.play('goal'); // V_58: a friend's goal while I am away: they get the cash on their screen
        } else if (sRes.scored) {
          audio.play('goal');
          w.cash = earnCash(w.cash, sRes.rewardCash);
          w.note('goals');
          saveJSON('w3d-cash', w.cash);
          w.fireConfetti({ x: SOCCER_PITCH.cx, y: 1.8, z: SOCCER_PITCH.cz });
          w.cb.onStuntJump?.({
            title: '⚽ VÀO RỒI!! SIÊU PHẨM MÈOWAMI!',
            distance: sRes.goals,
            airTime: 0,
            reward: sRes.rewardCash,
            isGoal: true,
          });
          w.cb.onToast?.(`⚽ VÀO RỒI! Bàn thắng #${sRes.goals} tại Sân Vận Động (+💵 ${sRes.rewardCash})!`);
          w._emitHud();
        }
      } else {
        this._prevKickEntityPos = null;
      }
    }
  }
}
