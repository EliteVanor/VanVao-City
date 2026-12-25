// V_121 (out of world3d.js): the toy wheel at work: confetti, water balloons, boomboxes, the hover skate, fireworks,
// and everything small that flies and fades. Rules: createToyState in world3d-events.js. The lists stay on the world,
// because photos, neighbours and street events read them.
import * as audio from './audio.js?v=121';
import { recordFirework } from './world3d-activities-logic.js?v=121';
import {
  buildBoombox3D, buildConfettiBurst3D, buildHoverSkate3D, buildSplashBurst3D, buildWaterBalloon3D,
} from './world3d-art.js?v=121';
import { disposeTransientGroup } from './world3d-batch.js?v=121';
import { getToyItem, selectToy, triggerToy } from './world3d-events.js?v=121';

export class ToyBox {
  constructor(world) {
    this.w = world;
    this._fireworkCd = 0;
  }

  launchFireworks(originPos = null) {
    const { w } = this;
    const now = performance.now();
    if (now < (this._fireworkCd || 0)) return false;
    this._fireworkCd = now + 450;
    const basePos = originPos || w.getWorldAnchorPos();
    w._fireworkOrigin = { x: basePos.x, y: basePos.y || 0, z: basePos.z };
    w._fireworkSalvoSeq += 1;
    w.note('fireworks');
    const colRes = recordFirework(w.collection);
    w.collection = colRes.state;
    w._saveCollection();
    audio.play('fireworkLaunch');
    setTimeout(() => {
      if (w.running) audio.play('fireworkBoom');
    }, 720);
    w._showLocalBubble('🎆 Pháo hoa!');
    w.cb.onToast?.('🎆 Đã bắn chùm pháo hoa Mèowami rực rỡ!');
    w._emitHud();
    return true;
  }

  select(toyId) {
    const { w } = this;
    w.toyState = selectToy(w.toyState, toyId);
    w._emitHud();
    return this.item(w.toyState.activeId);
  }

  /** V_96: a toy as it is today: in a festival with snow the water balloon is a snowball. */
  item(id) {
    const { w } = this;
    const toy = getToyItem(id);
    return id === 'balloon' && w.festival?.on?.id === 'noel' ? { ...toy, icon: '☃️', name: 'Bóng Tuyết' } : toy;
  }

  use() {
    const { w } = this;
    if (w.photoMode) return { ok: false, reason: 'photoMode' };
    const res = triggerToy(w.toyState, w.elapsed);
    if (!res.ok) {
      w.cb.onToast?.(`⏳ Chờ ${res.remaining}s nữa để dùng ${res.toy.icon} ${res.toy.name}!`);
      return res;
    }
    w.toyState = res.state;
    const origin = {
      x: w.player.x,
      y: w.player.y || 0,
      z: w.player.z,
    };
    const yaw = w.inCar ? w.inCar.yaw : w.player.yaw;
    const interiorId = w._roomId();
    this.effect(res.toy.id, origin, yaw, true);
    w.mp?.sendToy?.(res.toy.id, origin.x, origin.z, { y: origin.y, yaw, interiorId });
    w._emitHud();
    return res;
  }

  effect(toyId, origin, yaw = 0, isLocal = true) {
    const { w } = this;
    const inInterior = !!w.activeDoorBuilding;
    const targetGroup = inInterior ? w.interiorGroup : w.exteriorGroup;

    if (toyId === 'confetti') {
      this.confetti({ x: origin.x, y: (origin.y || 0) + 1.2, z: origin.z }, false, targetGroup);
      return;
    }

    if (toyId === 'balloon') {
      while (w.activeBalloons.length >= 12) {
        const old = w.activeBalloons.shift();
        old.parent.remove(old.mesh);
        disposeTransientGroup(old.mesh);
      }
      const snow = w.festival.on?.id === 'noel';
      const mesh = buildWaterBalloon3D(snow ? '#fbf9f2' : Math.random() > 0.5 ? '#4df5ff' : '#ff7eb6');
      if (snow && isLocal) w.note('snowballs');
      mesh.position.set(origin.x + Math.sin(yaw) * 0.9, (origin.y || 0) + 1.6, origin.z + Math.cos(yaw) * 0.9);
      targetGroup.add(mesh);
      w.activeBalloons.push({
        mesh,
        parent: targetGroup,
        vx: Math.sin(yaw) * 18,
        vy: 7.0,
        vz: Math.cos(yaw) * 18,
        age: 0,
        inInterior,
        snow,
        mine: isLocal,
      });
      audio.play('pop');
      return;
    }

    if (toyId === 'boombox') {
      while (w.activeBoomboxes.length >= 4) {
        const old = w.activeBoomboxes.shift();
        old.parent.remove(old.mesh);
        disposeTransientGroup(old.mesh);
      }
      const bx = origin.x + Math.sin(yaw) * 2.1;
      const bz = origin.z + Math.cos(yaw) * 2.1;
      const by = origin.y || 0;
      const mesh = buildBoombox3D(inInterior ? w.interiorGlowList : w.nightGlowList);
      mesh.position.set(bx, by, bz);
      mesh.rotation.y = yaw + Math.PI;
      targetGroup.add(mesh);
      w.activeBoomboxes.push({ mesh, parent: targetGroup, x: bx, z: bz, life: 12.0, pulseCd: 1.6, inInterior });
      audio.play('boombox');
      if (isLocal) {
        w._showLocalBubble('📻 Lên nhạc Mèowami!');
        w.cb.onToast?.('📻 Đã đặt Loa Nhảy Phố (12s) — Cư dân xung quanh sẽ nhảy cùng bạn!');
      }
      return;
    }

    if (toyId === 'skate') {
      if (isLocal) {
        this.syncSkate();
        audio.play('nitro');
        w._showLocalBubble('🛹 Ván Turbo x1.65!');
        w.cb.onToast?.('🛹 Kích hoạt Ván Turbo Bay trong 8 giây!');
      } else {
        audio.play('pop');
      }
    }
  }

  heard(pkt) {
    const { w } = this;
    if (!pkt?.toyId) return;
    if ((pkt.interiorId || null) !== (w._roomId())) return;
    const origin = { x: pkt.x ?? 0, y: pkt.y ?? 0, z: pkt.z ?? 0 };
    this.effect(pkt.toyId, origin, pkt.yaw ?? 0, false);
  }

  syncSkate() {
    const { w } = this;
    if (!w.playerMesh) return;
    const shouldShow = Boolean(w.toyState?.skateActive && !w.inCar && !w.ridingCar && !w.ridingPeerId);
    if (shouldShow) {
      if (!w.hoverSkateMesh) {
        w.hoverSkateMesh = buildHoverSkate3D(w.nightGlowList);
      }
      if (w.hoverSkateMesh.parent !== w.playerMesh.root) {
        w.playerMesh.root.add(w.hoverSkateMesh);
      }
      w.hoverSkateMesh.visible = true;
    } else if (w.hoverSkateMesh) {
      w.hoverSkateMesh.visible = false;
    }
  }

  /** Spawn a joyful crayon confetti burst at player/car location and sync over Co-Op! */
  confetti(atPos = null, broadcast = true, parentGroup = null) {
    const { w } = this;
    while (w.confettiBursts.length >= 10) {
      const old = w.confettiBursts.shift();
      (old.parent || w.scene).remove(old.burst);
      disposeTransientGroup(old.burst);
    }
    const origin = atPos || {
      x: w.player.x,
      y: (w.player.y || 0) + 1.2,
      z: w.player.z,
    };
    const targetParent = parentGroup || (w.activeDoorBuilding ? w.interiorGroup : w.exteriorGroup);
    const burst = buildConfettiBurst3D();
    burst.reset();
    burst.position.set(origin.x, origin.y, origin.z);
    targetParent.add(burst);
    w.confettiBursts.push({ burst, parent: targetParent, life: 1.8 });
    audio.play('confetti');
    if (broadcast) w.mp.sendConfetti(origin);
  }

  /** V_47 (from _step) 7. Toy Projectiles (Water Balloons, Splash Bursts, Boomboxes), Confetti & Drift/Nitro Puffs */
  step(dt) {
    const { w } = this;
    for (let i = w.confettiBursts.length - 1; i >= 0; i--) {
      const item = w.confettiBursts[i];
      item.burst.update(dt);
      item.life -= dt;
      if (item.life <= 0) {
        (item.parent || w.scene).remove(item.burst);
        disposeTransientGroup(item.burst);
        w.confettiBursts.splice(i, 1);
      }
    }

    for (let i = w.activeBalloons.length - 1; i >= 0; i--) {
      const b = w.activeBalloons[i];
      b.age += dt;
      b.vy -= 20 * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.rotation.x += dt * 7;
      if (b.mesh.position.y <= 0.25 || b.age > 2.4) {
        const sx = b.mesh.position.x;
        const sz = b.mesh.position.z;
        b.parent.remove(b.mesh);
        disposeTransientGroup(b.mesh);
        w.activeBalloons.splice(i, 1);

        while (w.splashBursts.length >= 12) {
          const oldSplash = w.splashBursts.shift();
          oldSplash.parent.remove(oldSplash.splash);
          disposeTransientGroup(oldSplash.splash);
        }
        const splash = buildSplashBurst3D();
        splash.reset();
        splash.position.set(sx, 0.08, sz);
        b.parent.add(splash);
        w.splashBursts.push({ splash, parent: b.parent });
        audio.play('splash');

        if (b.snow && !b.mine && Math.hypot(w.player.x - sx, w.player.z - sz) < 3) { // V_96: a friend hit you
          w._showLocalBubble('☃️ Trúng rồi!');
          w.shake(0.2);
          w.buzz('bite');
        }
        if (!b.inInterior) {
          for (const npc of w.npcs) {
            if (npc.seatedCarId) continue;
            if (Math.hypot(npc.x - sx, npc.z - sz) <= 7.5) {
              npc.vy = 7.2;
              w._showNpcBubble(npc, b.snow ? '☃️ Lạnh quá trời!' : '💧 Ướt mát quá!');
            }
          }
        }
      }
    }

    for (let i = w.splashBursts.length - 1; i >= 0; i--) {
      const s = w.splashBursts[i];
      if (!s.splash.update(dt)) {
        s.parent.remove(s.splash);
        disposeTransientGroup(s.splash);
        w.splashBursts.splice(i, 1);
      }
    }

    for (let i = w.activeBoomboxes.length - 1; i >= 0; i--) {
      const bb = w.activeBoomboxes[i];
      bb.life -= dt;
      bb.pulseCd -= dt;
      bb.mesh.update?.(w.elapsed);
      if (bb.pulseCd <= 0 && bb.life > 0.5) {
        bb.pulseCd = 2.4;
        if (Math.hypot(bb.x - w.player.x, bb.z - w.player.z) < 24) audio.play('boombox');
      }
      if (bb.life <= 0) {
        bb.parent.remove(bb.mesh);
        disposeTransientGroup(bb.mesh);
        w.activeBoomboxes.splice(i, 1);
      }
    }

    for (let i = w.vfxPuffs.length - 1; i >= 0; i--) {
      const p = w.vfxPuffs[i];
      p.age += dt;
      const frac = Math.min(1, p.age / p.maxLife);
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(p.baseScale * (1 + frac * 1.4));
      p.mat.opacity = 0.72 * (1 - frac);
      if (p.age >= p.maxLife) {
        p.mesh.visible = false;
        w.vfxPuffs.splice(i, 1);
        (w._puffPool ||= []).push(p);
      }
    }
  }
}
