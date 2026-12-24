// V_96: the festival in the world: the square, Santa, presents on roofs, the present run, hats and foam snow.
// Rules: world3d-festival-logic.js. How it looks: world3d-festival-build.js. Off or far away it draws nothing.
import * as THREE from '../vendor/three.module.min.js';
import * as audio from './audio.js?v=106';
import { loadJSON, saveJSON } from './storage.js?v=106';
import {
  GIFTS, GIFT_RULES, MIDNIGHT, NOEL, NOEL_SOLIDS, RUN, cleanNoel, dropPoint, festivalOn, giftAt, nextGift, packNoel, placeGifts,
  planRun, seasonOf, startRun, stepRun, strikesTwelve, throwGift,
} from './world3d-festival-logic.js?v=106';
import { CHOIR, choirPose, choirView } from './world3d-choir-logic.js?v=106';
import { FESTIVAL_BUILDERS, choirPieces, giftPieces, hatPieces } from './world3d-festival-build.js?v=106';
import { BUILDINGS, ROOF_PLATFORMS, earnCash } from './world3d-logic.js?v=106';
import { NPC_JOBS } from './world3d-city-logic.js?v=106';
import { INK_LINE_MAT, getKitMat, getSignMat } from './world3d-art.js?v=106';
import { freezeStatic } from './world3d-batch.js?v=106';
import { mergePieces, mergeWork } from './world3d-kit.js?v=106';

const KEY = 'w3d-noel';
const BUILD_MS = 3;      // building takes this much of a frame at most
const LEAVE_M = 15;      // hidden this much farther out than shown, so it does not blink at the edge
const GIFT_SEE_M = 170;
const GIFT_TURN_M = 60;  // the one present near you turns
const HATS = 24;
const HAT_M = 70;
const FLAKES = { high: 110, low: 60 };
const SNOW_BOX = { xz: 40, y: 14 };
const BARE = new Set(Object.entries(NPC_JOBS).filter(([, j]) => j.hatShape === 'none').map(([id]) => id)); // nobody takes off a work hat
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);
const AT = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const GONE = new THREE.Matrix4().makeScale(0, 0, 0);
const WHITE = new THREE.Color('#ffffff');

/** Warm light on the ground: one see-through sheet, no real lamp (as in the night market). */
function lightPool(spots) {
  const [x0, x1, z0, z1] = [124, 156, 394, 432];
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 152;
  const g = c.getContext('2d');
  for (const [x, z, m] of spots) {
    const [px, py, r] = [(x - x0) * 4, (z - z0) * 4, m * 4];
    const glow = g.createRadialGradient(px, py, 2, px, py, r);
    glow.addColorStop(0, 'rgba(255, 176, 84, 0.42)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, c.width, c.height);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  pool.position.set((x0 + x1) / 2, 0.24, (z0 + z1) / 2);
  return pool;
}

const giftMat = () => new THREE.MeshBasicMaterial({ vertexColors: true });

export class Festival {
  constructor(world) {
    this.w = world;
    this.on = null;
    this.checkIn = 0;
    this.save = cleanNoel(loadJSON(KEY, null), seasonOf(new Date()));
    this.gifts = placeGifts(ROOF_PLATFORMS);
    this.run = null;
    this.show = null;
    this.phase = null;
    this.chuteAt = -Infinity; // when the player last hung on a parachute
    this.playS = 0;
    this.conducting = false;
    this.sang = [0, 1, 2].map(() => ({ at: -Infinity, stray: false }));
    this.root = new THREE.Group(); // empty until the player comes near
    this.root.name = 'festival';
    this.root.visible = false;
    this.solids = NOEL_SOLIDS.map((s) => ({ kind: 'stall', ...s, down: true })); // `down`: you walk through
    world._propItems.push(...this.solids);
    world.exteriorGroup.add(this.root);
  }

  // ---------- on and off ----------
  /** Asked once a second, and at once after a change in MeoOS. */
  refresh() {
    this.checkIn = 1;
    const on = festivalOn(new Date(), this.w.comfort.festival);
    if (on === this.on) return;
    this.on = on;
    if (!on) { this.stopRun(); this.show = null; if (this.conducting) this.w.karaoke.close(); this._clear(); }
    this.w._emitHud();
  }

  _keep() { saveJSON(KEY, packNoel(this.save)); }

  _clear() {
    this.work = null;
    for (const o of [...this.root.children]) {
      this.root.remove(o);
      o.geometry.dispose();
      if (o === this.pool) o.material.map.dispose();
      for (const ink of o.children) ink.geometry.dispose();
      if (!o.material.userData.shared && o.material !== INK_LINE_MAT) o.material.dispose();
      o.dispose?.();
    }
    this.root.visible = false;
    this.built = false;
    this.lights = this.pool = this.snow = this.hats = this.giftMesh = this.choir = null;
    for (const s of this.solids) s.down = true;
  }

  /** The presents alone, for a roof far from the square. */
  _buildGifts() {
    const mesh = new THREE.InstancedMesh(mergePieces(giftPieces(), { outlines: false }).geometry, giftMat(), this.gifts.length);
    mesh.name = 'festival-gifts';
    mesh.frustumCulled = false;
    this.giftMesh = mesh;
    this.gifts.forEach((_, i) => this._putGift(i, 0));
    this.root.add(mesh);
  }

  _putGift(i, turn) {
    const g = this.gifts[i];
    this.giftMesh.setMatrixAt(i, this.save.found.has(g.id) ? GONE : M.makeRotationY(turn).setPosition(g.x, g.y + 0.25, g.z));
    this.giftMesh.instanceMatrix.needsUpdate = true;
  }

  /** The square, a little every frame. Everything goes in hidden and shows at once. */
  * _buildSquare() {
    const look = FESTIVAL_BUILDERS.get(this.on.props);
    const { solid, lit, glow } = look.pieces();
    yield;
    const parts = [];
    for (const [list, mat] of [[solid, getKitMat()], [lit, new THREE.MeshBasicMaterial({ vertexColors: true })]]) {
      const { geometry, edges } = yield* mergeWork(list, { outlines: true, minOutline: this.w._isMobile ? 0.6 : 0.4 });
      const body = new THREE.Mesh(geometry, mat);
      body.castShadow = body.receiveShadow = list === solid;
      const ink = new THREE.LineSegments(edges, INK_LINE_MAT);
      ink.userData.ink = true;
      parts.push(body, ink);
      yield;
    }
    this.lights = [];
    for (const list of glow) {
      yield;
      const mesh = new THREE.Mesh((yield* mergeWork(list, { outlines: false })).geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
      this.lights.push(mesh);
      parts.push(mesh);
    }
    yield;
    this.choir = [];
    for (let i = 0; i < 3; i++) {
      this.choir.push(yield* this._makeGroup(i));
      yield;
    }
    parts.push(...this.choir);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.15, 0.14), getSignMat('🎄 GIÁNG SINH AN LÀNH', '#b3121f', '#fff3c4'));
    sign.position.set(NOEL.gate.x, 6.9, NOEL.gate.z);
    this.pool = lightPool(look.pools);
    parts.push(sign, this.pool, this._makeSnow(), this._makeHats());
    for (const p of parts) p.visible = false;
    this.root.add(...parts);
    freezeStatic(this.root);
    for (const g of this.choir) g.matrixAutoUpdate = true;
    this.square = parts.slice(0, -3).filter((p) => !this.choir.includes(p));
    yield;
    this.built = true;
    for (const s of this.solids) s.down = false;
  }

  /** V_99: three cats that sing one lane of the notes. */
  * _makeGroup(i) {
    const { geometry, edges } = yield* mergeWork(choirPieces(i), { outlines: true, minOutline: this.w._isMobile ? 0.5 : 0.3 });
    const g = new THREE.Mesh(geometry, getKitMat());
    g.name = 'festival-choir';
    g.castShadow = g.receiveShadow = true;
    const ink = new THREE.LineSegments(edges, INK_LINE_MAT);
    ink.userData.ink = true;
    g.add(ink);
    g.position.set(CHOIR.x + (i - 1) * CHOIR.apart, 0, CHOIR.z);
    g.rotation.y = (1 - i) * 0.24; // the sides look at the conductor
    return g;
  }

  _makeSnow() {
    const n = this.w._isMobile ? FLAKES.low : FLAKES.high;
    const mesh = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.06, 5),
      new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false }), n,
    );
    mesh.name = 'festival-snow';
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    this.flakes = [];
    for (let i = 0; i < n; i++) {
      const s = 0.7 + Math.random() * 0.9;
      mesh.setMatrixAt(i, M.compose(AT.set(0, 0, 0), Q.setFromAxisAngle(UP, Math.random() * 3), ONE).scale(AT.set(s, s, s)));
      mesh.setColorAt(i, WHITE);
      this.flakes.push({ x: Math.random() * SNOW_BOX.xz, y: Math.random() * SNOW_BOX.y, z: Math.random() * SNOW_BOX.xz, fall: 0.7 + Math.random() * 0.7, sway: Math.random() * 6 });
    }
    this.snow = mesh;
    return mesh;
  }

  _makeHats() {
    const mesh = new THREE.InstancedMesh(mergePieces(hatPieces(), { outlines: false }).geometry, new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }), HATS);
    mesh.name = 'festival-hats';
    mesh.frustumCulled = false;
    for (let i = 0; i < HATS; i++) mesh.setColorAt(i, WHITE); // the same shader as the umbrellas
    mesh.count = 0;
    this.hats = mesh;
    return mesh;
  }

  // ---------- per frame ----------
  step(dt) {
    const w = this.w;
    this.checkIn -= dt;
    if (this.checkIn <= 0) this.refresh();
    if (!this.on) return;
    const { area } = this.on;
    const at = w.getWorldAnchorPos();
    const far = Math.hypot(at.x - area.x, at.z - area.z);
    const near = far < area.seeM + (this.near ? LEAVE_M : 0);
    this.near = near;
    if (near && !this.built && !this.work) this.work = this._buildSquare();
    if (this.work) this._go();
    const show = near && this.built;
    if (this.built && this.square[0].visible !== show) for (const o of this.square) o.visible = show;
    this._gifts(at, dt);
    if (this.built) this._lively(dt, at, far, show);
    this.root.visible = show || Boolean(this.giftMesh?.visible);
    this._midnight(dt, near);
    if (this.run) this._stepRun(dt);
    this._tell(dt);
  }

  _go() {
    const end = performance.now() + BUILD_MS;
    do { if (this.work.next().done) { this.work = null; return; } } while (performance.now() < end);
  }

  _lively(dt, at, far, show) {
    const w = this.w;
    if (show && !w._reducedMotion) {
      const k = 0.5 + 0.5 * Math.sin(w.elapsed * 2.4);
      this.lights[0].material.color.setScalar(0.62 + 0.38 * k);
      this.lights[1].material.color.setScalar(1 - 0.38 * k);
    }
    this.pool.material.opacity = w.nightFactor; // by day the sun wins
    this.pool.visible = show && w.nightFactor > 0.05;
    this.snow.visible = show && far < NOEL.snowM;
    if (this.snow.visible) this._snowfall(dt, at);
    this._wearHats(show);
    this._stepChoir(show && Math.hypot(at.x - CHOIR.x, at.z - CHOIR.z) < CHOIR.seeM);
  }

  // ---------- V_99: the choir ----------
  _stepChoir(show) {
    const { w } = this;
    if (this.conducting && (!w.karaoke.open || w.karaoke.set !== 'choir')) this.conducting = false;
    this.choir.forEach((g, i) => {
      g.visible = show;
      const last = this.sang[i];
      const { up, tall } = choirPose(w.elapsed - last.at, last.stray, w._reducedMotion);
      g.position.y = up;
      g.scale.y = tall;
    });
    if (this.conducting && (w._deadLock() || w.inCar || w.activeDoorBuilding || !this._near(CHOIR.stand, CHOIR.leaveM))) w.karaoke.close();
  }

  /** After the camera's own step: while conducting it glides to where the cats show above the panel, and back afterwards. */
  frame(cam, dt) {
    const { w } = this;
    const to = this.conducting ? 1 : 0;
    if (!to && !this.viewK) return;
    this.viewK = w._reducedMotion || !to ? to : Math.min(1, (this.viewK || 0) + dt * 2.5);
    if (!this.viewK) return;
    const screen = window.innerWidth * 1e5 + window.innerHeight * 2 + (w.karaoke.run ? 1 : 0); // the panel is taller while they sing
    if (screen !== this.viewFor) {
      this.viewFor = screen;
      this.view = choirView({ aspect: cam.aspect, fov: w.baseFov, free: w.karaoke.box.getBoundingClientRect().top / window.innerHeight });
    }
    const { z, y, down } = this.view;
    const k = this.viewK * this.viewK * (3 - 2 * this.viewK);
    cam.position.lerp(AT.set(CHOIR.x, y, z), k);
    cam.quaternion.slerp(Q.setFromAxisAngle(SIDE, -down), k);
  }

  _conduct() {
    const { w } = this;
    const hop = (i, stray, wait = 0) => { this.sang[i] = { at: w.elapsed + wait, stray }; };
    const heard = (lane, good) => {
      if (lane !== 'end') hop(lane, !good);
      else if (good) for (let i = 0; i < 3; i++) hop(i, false, i * 0.15); // one after another, like a wave
    };
    if (!w.karaoke.show('choir', heard)) return;
    this.conducting = true;
    Object.assign(w.player, { x: CHOIR.stand.x, z: CHOIR.stand.z, yaw: 0 });
    w.cameraYaw = 0;
    w._snapCamera();
  }

  _snowfall(dt, at) {
    const { xz, y: high } = SNOW_BOX;
    const e = this.snow.instanceMatrix.array;
    const { flakes } = this;
    const t = this.w.elapsed;
    const slow = this.w._reducedMotion ? 0.4 : 1;
    const baseY = Math.max(0, (at.y || 0) - 4);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y -= f.fall * dt * slow;
      if (f.y < 0) f.y += high;
      // A box of flakes that wraps around the player, so none has to be made or thrown away.
      const x = f.x + Math.sin(t * 0.7 + f.sway) * 0.8 * slow - at.x;
      const z = f.z - at.z;
      e[i * 16 + 12] = at.x + (x - Math.floor(x / xz) * xz) - xz / 2;
      e[i * 16 + 13] = baseY + f.y;
      e[i * 16 + 14] = at.z + (z - Math.floor(z / xz) * xz) - xz / 2;
    }
    this.snow.instanceMatrix.needsUpdate = true;
  }

  _wearHats(show) {
    const { w, hats } = this;
    let n = 0;
    if (show && !w.activeDoorBuilding) {
      const cam = w.camera.position;
      for (const npc of w.npcs) {
        if (n >= HATS) break;
        const { root, job } = npc.mesh;
        if (npc.dead || npc.seatedCarId || !root.visible || npc.index % 3 === 0 || (job && !BARE.has(job))) continue;
        if ((root.position.x - cam.x) ** 2 + (root.position.z - cam.z) ** 2 > HAT_M ** 2) continue;
        hats.setMatrixAt(n, M.compose(AT.copy(root.position), Q.setFromAxisAngle(UP, root.rotation.y), ONE));
        n += 1;
      }
    }
    hats.count = n;
    hats.visible = n > 0;
    if (n) hats.instanceMatrix.needsUpdate = true;
  }

  // ---------- presents on the roofs ----------
  _gifts(at) {
    const { w, save } = this;
    let close = -1;
    let best = GIFT_SEE_M;
    for (let i = 0; i < this.gifts.length; i++) {
      const g = this.gifts[i];
      if (save.found.has(g.id)) continue;
      const d = Math.hypot(g.x - at.x, g.z - at.z);
      if (d < best) { best = d; close = i; }
    }
    if (close >= 0 && !this.giftMesh) this._buildGifts();
    if (this.giftMesh) this.giftMesh.visible = close >= 0 && !w.activeDoorBuilding;
    if (close < 0) return;
    if (best < GIFT_TURN_M) this._putGift(close, w.elapsed * 0.9);
    const p = w.player;
    if (p.parachute) this.chuteAt = w.elapsed;
    if (best > 6 || w.inCar || w.ridingCar || w.activeDoorBuilding || w._deadLock()) return;
    const g = giftAt(this.gifts, save.found, { x: p.x, y: p.y || 0, z: p.z });
    if (g) this._take(g);
  }

  _take(g) {
    const { w, save } = this;
    save.found.add(g.id);
    this._putGift(this.gifts.indexOf(g), 0);
    const n = save.found.size;
    const style = w.elapsed - this.chuteAt <= GIFT_RULES.styleS;
    const all = n === GIFTS.length;
    const cash = GIFT_RULES.cash + (style ? GIFT_RULES.styleCash : 0) + (all ? GIFT_RULES.allCash : 0);
    this._pay(cash);
    w.note('noelGifts', n);
    w.fireConfetti({ x: g.x, y: g.y + 1.4, z: g.z });
    audio.play(all ? 'stunt' : 'taskDone');
    w.buzz('step');
    w.cb.onToast?.(all
      ? `🎁 Đủ ${n}/${GIFTS.length} món quà trên mái! Ông già Noel thưởng +💵 ${cash}`
      : `🎁 Quà ${n}/${GIFTS.length}${style ? ' • Đáp dù quá đẹp!' : ''} +💵 ${cash}`);
    if (!this._giveHat()) this._keep();
    if (w.pin && Math.hypot(w.pin.x - g.x, w.pin.z - g.z) < 12) w.setPin(null);
    w._emitHud();
  }

  _pay(cash) { const { w } = this; w.cash = earnCash(w.cash, cash); saveJSON('w3d-cash', w.cash); }

  _giveHat() {
    if (this.save.hat) return false;
    this.save.hat = true;
    this._keep();
    this.w.setAccessory('santa_hat', { force: true });
    return true;
  }

  /** Santa lets you go over the nearest present. The camera already looks at it. */
  drop() {
    const { w } = this;
    const no = (msg) => { w.cb.onToast?.(msg); audio.play('bonk'); return false; };
    if (!this.on || w._deadLock()) return false;
    const g = nextGift(this.gifts, this.save.found, w.getWorldAnchorPos());
    if (!g) return no('🎁 Bạn đã lấy hết quà trên mái rồi!');
    if ((w.wanted?.stars || 0) > 0) return no('🚨 Đang bị truy nã, ông già Noel không dám chở!');
    if (this.run) return no('🛵 Giao xong mấy món quà trên xe đã!');
    if (w.elapsed - (this.dropAt ?? -Infinity) < GIFT_RULES.waitS) return false;
    this.dropAt = w.elapsed;
    const at = dropPoint(g);
    w._teleportTo(at);
    w.player.parachute = true;
    w.player.yaw = at.yaw + Math.PI;
    w.cameraYaw = at.yaw;
    w._snapCamera();
    w.setPin(g);
    w.cb.onToast?.(w._ctl(`🪂 Quà ở ${g.hint}! W để lượn tới • Shift để xuống nhanh`, `🪂 Quà ở ${g.hint}! Đẩy cần để lượn tới`));
    return true;
  }

  // ---------- Santa ----------
  _near(spot, m) { const p = this.w.player; return (p.y || 0) < 1.5 && Math.hypot(p.x - spot.x, p.z - spot.z) < m; }

  /** Is the player next to this spot, on foot and free? */
  _at(spot) {
    const { w } = this;
    return Boolean(this.on && this.built && !w.inCar && !w.ridingCar && !w.ridingPeerId && !w.activeDoorBuilding && !w.activeRide && !w.player.parachute && this._near(spot, spot.reach));
  }

  hud() { return this._at(NOEL.santa) ? 'santa' : this._at(CHOIR.stand) ? 'choir' : null; }

  /** F next to Santa: the first time he gives you a hat, then his jobs open in the phone. F in front of the choir: conduct. */
  act() {
    const who = this.hud();
    if (who === 'choir') this._conduct();
    if (who !== 'santa') return Boolean(who);
    if (this._giveHat()) this.w.cb.onToast?.('🎅 "Ho ho ho! Tặng con cái nón. Phụ ông phát quà nha!"');
    audio.play('ding');
    this.w.cb.onFestival?.();
    return true;
  }

  // ---------- the present run ----------
  get ring() { return this.run ? this.run.route[this.run.i] : null; }

  get chip() { const r = this.run; return r ? `🎁 ${r.i}/${r.route.length} · ⏱ ${Math.ceil(r.left)}s` : ''; }

  startRun() {
    const { w } = this;
    const no = (msg) => { w.cb.onToast?.(msg); audio.play('bonk'); return false; };
    if (!this.on || w._deadLock()) return false;
    if (w.activeDoorBuilding || w.activeRide || w.ridingCar) return no('🛵 Ra ngoài đường rồi hẵng đi giao quà nhé!');
    if (w.fare || w.taxiShift || w.bus.shift || w.kitchen.drops || w.rescue.shift || w.party.on) return no('🚕 Xong việc trên xe đã rồi hẵng giao quà!');
    const route = planRun(w.getWorldAnchorPos(), BUILDINGS, (b) => w.curbSpot(b.x, b.z));
    if (!route.length) return no('🎁 Quanh đây ít nhà quá, vào phố rồi thử lại nha!');
    if (!w.inCar) w.callMyCar(null, { quiet: true });
    this.run = startRun(route);
    this.from = { ...w.getWorldAnchorPos() };
    this._giveHat();
    w.setPin(null); // an old pin would hide the way to the first door
    w.cb.onToast?.(`🎅 ${RUN.stops} món quà, chạy ngang nhà là ném vô! Đi xe máy được trả gấp rưỡi.`);
    audio.play('pickup');
    return true;
  }

  stopRun(msg = '🎁 Đã bỏ chuyến giao quà.') {
    if (!this.run) return;
    this.run = null;
    this.w.setPin(this.w.pin);
    this.w.cb.onToast?.(msg);
    this.w._emitHud();
  }

  _stepRun(dt) {
    const { w, run } = this;
    if (w.activeDoorBuilding || w.photoMode || w.activeRide || w.menuOpen) return;
    const car = w.inCar;
    const at = car || w.player;
    run.going ||= Boolean(car) || Math.hypot(at.x - this.from.x, at.z - this.from.z) > 12;
    if (stepRun(run, dt) === 'end') {
      audio.play('bonk');
      this.stopRun(run.i ? `⏰ Hết giờ! Đã giao ${run.i}/${run.route.length} món, được 💵 ${run.cash}. Làm lại không?` : '⏰ Hết giờ! Thử lại nha.');
      return;
    }
    const stop = run.route[run.i];
    if ((at.y || 0) > 4 || Math.hypot(at.x - stop.x, at.z - stop.z) > (car ? RUN.nearM : RUN.footM)) return;
    const { cash, done, bonus } = throwGift(run, car?.kind === 'bike');
    this._pay(cash + bonus);
    w.note('noelDrops');
    audio.play('pickup');
    for (let i = 0; i < 5; i++) w._spawnPuff(stop.x + (i - 2) * 0.35, 1.2, stop.z, { color: i % 2 ? '#ffd84a' : '#d8323c', vy: 2.4, vx: (i - 2) * 0.7, scale: 0.6, life: 0.7 });
    if (!done) {
      w.cb.onToast?.(`🎁 ${stop.who}: "Cảm ơn ông già Noel!" +💵 ${cash}`);
      w.setPin(w.pin);
    } else {
      w.note('noelRuns');
      w.note('work');
      w.fireConfetti({ x: at.x, y: (at.y || 0) + 2, z: at.z });
      audio.play('taskDone');
      this.stopRun(`🎅 Giao đủ ${run.route.length} món! +💵 ${cash + bonus}`);
    }
    w._emitHud();
  }

  // ---------- midnight ----------
  _midnight(dt, near) {
    const { w } = this;
    const struck = strikesTwelve(this.phase, w.timePhase);
    this.phase = w.timePhase;
    if (struck && near && !w.activeDoorBuilding) {
      this.show = { n: 0, wait: 0, boom: null };
      w.note('noelShow');
      w.cb.onToast?.('🎆 Nửa đêm rồi! Giáng sinh an lành!');
    }
    const s = this.show;
    if (!s) return;
    s.wait -= dt;
    if (s.boom != null && (s.boom -= dt) <= 0) { s.boom = null; audio.play('fireworkBoom'); }
    if (s.wait > 0) return;
    if (s.n >= MIDNIGHT.salvos) { this.show = null; return; }
    const a = s.n * 2.4;
    w._fireworkOrigin = { x: NOEL.santa.x + Math.cos(a) * 9, y: 6, z: 404 + Math.sin(a) * 8 };
    w._fireworkSalvoSeq += 1;
    audio.play('fireworkLaunch');
    s.boom = 0.7;
    s.wait = MIDNIGHT.everyS;
    s.n += 1;
  }

  /** Once a season, after the first quiet seconds outdoors. */
  _tell(dt) {
    if (this.save.told || this.w.guide.on) return;
    this.playS += dt;
    if (this.playS < 14 || this.w.menuOpen || this.w.activeDoorBuilding) return;
    this.save.told = true;
    this._keep();
    this.w.cb.onToast?.(`${this.on.icon} ${this.on.name} tới rồi! Ông già Noel đợi bạn ở ${this.on.area.place}, Sài Gòn.`);
  }

  // ---------- for the page ----------
  /** What the phone shows, or null when no festival is on. */
  phone() {
    if (!this.on) return null;
    const { save, run } = this;
    return { icon: this.on.icon, name: this.on.name, found: save.found.size, total: GIFTS.length, hat: save.hat, wears: this.w.accessory === 'santa_hat', run: run ? `${run.i}/${run.route.length}` : null, next: nextGift(this.gifts, save.found, this.w.getWorldAnchorPos())?.hint || null };
  }

  /** Marks for the full map: the square, and the presents still out there. */
  marks() { return this.on ? { area: this.on.area, icon: this.on.icon, gifts: this.gifts.filter((g) => !this.save.found.has(g.id)) } : null; }

  goThere() { const { area } = this.on; this.w.pinPlace({ x: area.x, z: area.z + 14 }); }
}
