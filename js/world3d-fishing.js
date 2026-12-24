// V_74: fishing with a fight, rods and the fish buyer's stall. Rules: world3d-fishing-logic.js.
import * as THREE from '../vendor/three.module.min.js';
import { FISH_SPECIES, reelFishing, stepFishing } from './world3d-activities-logic.js?v=109';
import {
  FISHMONGER, RODS, buyRod, cleanAngler, createFight, dailyOrder, deliver, fishHint, pullFight, rodOf, stepFight,
} from './world3d-fishing-logic.js?v=109';
import { getTimeOfDayPalette, localDayKey, spendCash } from './world3d-logic.js?v=109';
import { buildNpc3D, crayonMat } from './world3d-art.js?v=109';
import { loadJSON, saveJSON } from './storage.js?v=109';
import { STORM } from './world3d-storm-logic.js?v=109';
import * as audio from './audio.js?v=109';

const KEY = 'w3d-angler';
const FISH = new Map(FISH_SPECIES.map((f) => [f.id, f]));
/** Places for the stall, by the pier to Đảo Đôi: the first clear one is used. */
const STALL_SPOTS = [[202, 13], [201, 15], [202, -13], [200, 17]]; // checked free of umbrellas and loungers
const FACE_TO = [198, 0];

export class Angler {
  constructor(world, { isSpotClear = () => true } = {}) {
    this.w = world;
    this.lineI = 0;
    this.save = cleanAngler(loadJSON(KEY, null), localDayKey());
    this.stall = this._buildStall(STALL_SPOTS.find(([x, z]) => isSpotClear(x, z)) || STALL_SPOTS[0]);
  }

  get rod() { return rodOf(this.save.rod); }

  /** Today's save (a new day clears the finished orders). */
  today() {
    const day = localDayKey();
    if (this.save.day !== day) this._keep(cleanAngler(this.save, day));
    return this.save;
  }

  _keep(next) {
    this.save = next;
    saveJSON(KEY, next);
  }

  // ---------- the line in the water ----------

  /** The button: hook the fish at the bite, or pull it in a fight. Returns { ok, event, fish, ... }. */
  reel() {
    const w = this.w;
    const st = w.fishingState;
    if (st.phase === 'fight') {
      const fight = pullFight(st.fight, this.rod);
      w.fishingState = { ...st, fight };
      audio.play(fight.surging ? 'bonk' : 'pop');
      return fight.end ? this._endFight(fight) : { ok: false, event: 'pull' };
    }
    const res = reelFishing(st, getTimeOfDayPalette(w.timePhase).mode, Math.random, { luck: this.rod.luck * (w.storm?.on ? STORM.luck : 1) });
    const fight = res.ok ? createFight(res.fish, res.sizeCm) : null;
    if (!fight) { w.fishingState = res.state; return res; }
    // Hooked, not landed: the catch counts only when the fight is won.
    w.fishingState = { ...st, phase: 'fight', biteTimer: 0, event: 'hooked', fight };
    return { ok: false, event: 'hooked', fish: res.fish };
  }

  /** Per frame. Returns the event that ended the wait or the fight, if any. */
  step(dt) {
    const w = this.w;
    const st = w.fishingState;
    if (st.phase !== 'fight') {
      w.fishingState = stepFishing(st, dt, Math.random, { biteS: this.rod.biteS });
      return null;
    }
    const fight = stepFight(st.fight, dt);
    w.fishingState = { ...st, fight };
    return fight.end ? this._endFight(fight) : null;
  }

  _endFight(fight) {
    const w = this.w;
    const st = w.fishingState;
    const won = fight.end === 'landed';
    const { fish, sizeCm } = fight;
    w.fishingState = {
      ...st, phase: 'idle', spot: null, fight: null, event: won ? 'caught' : 'escaped',
      ...(won ? { lastCatch: { fish, sizeCm, reward: fish.reward }, catchesCount: (st.catchesCount || 0) + 1 } : {}),
    };
    return won ? { ok: true, event: 'caught', fish, sizeCm, reward: fish.reward } : { ok: false, event: fight.end, fish };
  }

  // ---------- the buyer ----------

  /** A caught fish against today's order. Returns the extra cash. */
  sell(fish) {
    const res = deliver(this.today(), fish.id, fish.reward);
    if (!res.bonus) return 0;
    this._keep(res.state);
    this.w.note('orders');
    this.w.cb.onToast?.(res.all ? `🐟 Đủ đơn hôm nay! ${FISHMONGER.name} trả thêm +💵 ${res.bonus}` : `🐟 Đúng món ${FISHMONGER.name} cần: +💵 ${res.bonus}`);
    return res.bonus;
  }

  near() {
    const w = this.w;
    if (w.activeDoorBuilding || w.inCar || w.combat?.dead) return false;
    return Math.hypot(w.player.x - this.stall.x, w.player.z - this.stall.z) <= 3.6;
  }

  /** The shop dialog: today's order in the quote, one row per rod. */
  interaction() {
    const st = this.today();
    const order = dailyOrder(st.day).map((id) => {
      const f = FISH.get(id);
      return `${st.done.includes(id) ? '✅' : '▫️'} ${f.emoji} ${f.name} (${fishHint(f)}) +💵 ${f.reward * FISHMONGER.pay}`;
    });
    this.lineI = (this.lineI + 1) % FISHMONGER.lines.length;
    return {
      id: FISHMONGER.id, buildingId: FISHMONGER.id, vendorKind: 'fish', name: FISHMONGER.title, workerName: FISHMONGER.name,
      workerQuote: FISHMONGER.lines[this.lineI],
      order: { title: `📋 Hôm nay cần (đủ ba con: +💵 ${FISHMONGER.all})`, rows: order },
      items: RODS.map((r) => {
        const mine = st.rods.includes(r.id);
        return { id: r.id, name: `🎣 ${r.name}: ${r.tip}`, price: mine ? 0 : r.price, note: st.rod === r.id ? 'Đang dùng' : mine ? 'Dùng cần này' : null };
      }),
      helpLabel: null,
    };
  }

  buy(rodId) {
    const w = this.w;
    const res = buyRod(this.today(), rodId, w.cash);
    if (!res.ok) {
      if (res.reason === 'cash') w.cb.onToast?.('💸 Chưa đủ tiền. Câu thêm vài con nữa đi!');
      audio.play('bonk');
      return false;
    }
    if (res.cost) {
      w.cash = spendCash(w.cash, res.cost).balance;
      saveJSON('w3d-cash', w.cash);
    }
    this._keep(res.state);
    audio.play('pickup');
    w.cb.onToast?.(`🎣 Đang dùng ${this.rod.name}. ${this.rod.tip}`);
    w._emitHud();
    return true;
  }

  _buildStall([x, z]) {
    const yaw = Math.atan2(FACE_TO[0] - x, FACE_TO[1] - z);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const box = (sx, sy, sz, color, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), crayonMat(color, 7));
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    box(2.8, 0.9, 0.9, '#4da6ff', 0, 0.45, 0.95);
    box(2.9, 0.1, 1.0, '#fbf7ec', 0, 0.94, 0.95);
    for (const sx of [-1.35, 1.35]) box(0.12, 2.7, 0.12, '#8f5d38', sx, 1.35, 1.3);
    for (let i = 0; i < 6; i++) box(0.5, 0.1, 2.1, i % 2 ? '#fbf7ec' : '#4da6ff', -1.25 + i * 0.5, 2.75, 0.45).rotation.x = 0.12; // striped awning
    for (const [i, c] of ['#ff944d', '#7ce8c8', '#ff7eb6', '#ffe14d'].entries()) { // fish on ice
      box(0.46, 0.12, 0.2, c, -0.95 + i * 0.62, 1.05, 1.0).rotation.y = 0.35;
      box(0.12, 0.1, 0.24, c, -1.2 + i * 0.62, 1.05, 1.1).rotation.y = 0.35;
    }
    for (const [i, c] of ['#d9a441', '#2b2f36', '#ff5d73'].entries()) box(0.06, 2.3, 0.06, c, 1.05 - i * 0.16, 1.2, 0.35).rotation.z = 0.1; // the three rods
    const m = buildNpc3D('#ff944d', '#2b5d8a', '#ffe14d', 994, { faceVariant: 1 });
    m.root.position.set(-0.2, 0, 0.1);
    g.add(m.root);
    this.w.exteriorGroup.add(g);
    return { kind: 'fish', x: x + Math.sin(yaw) * 1.8, z: z + Math.cos(yaw) * 1.8, group: g, mesh: m };
  }
}
