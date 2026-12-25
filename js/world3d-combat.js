// V_23: combat at runtime. The rules are pure in world3d-combat-logic.js; this file fires weapons,
// moves fighting / fleeing NPCs, draws tracers, bolts, rockets, bars, damage numbers and deaths,
// and runs the gun vendor and the player's respawn. The world calls it from a few hooks.

import * as THREE from '../vendor/three.module.min.js';
import { loadJSON, saveJSON } from './storage.js?v=122';
import * as audio from './audio.js?v=122';
import { buildNpc3D, crayonMat } from './world3d-art.js?v=122';
import { BUILDINGS, resolveBuildingCollisions, lerpAngle, SHAKE_KICK, blastShake, getGroundHeight } from './world3d-logic.js?v=122';
import { buildingColliders } from './world3d-city-logic.js?v=122';
import * as A from './world3d-aim-logic.js?v=122';
import { pvpHit, pvpKiller } from './world3d-mp-logic.js?v=122';
import * as C from './world3d-combat-logic.js?v=122';
import { stepNpcBubble, stepNpcHop } from './world3d-npc-step.js?v=122';
import { buildGunModel, gunIconUrl } from './world3d-guns.js?v=122';
import * as G from './world3d-gear-logic.js?v=122';
import * as C_FX from './world3d-wreck-logic.js?v=122';
import { CROWD } from './world3d-crowd-logic.js?v=122';
import { VIETNAM_COLLIDERS, VIETNAM_WALL_COLLIDERS } from './world3d-vietnam-logic.js?v=122';
import { npcFoe } from './world3d-npcsync-logic.js?v=122';
import { wantedTarget } from './world3d-worldsync-logic.js?v=122';
import { kickOpen } from './world3d-look-logic.js?v=122';
import { policeMayFire, POLICE_RESPONSE } from './world3d-police-logic.js?v=122';

const R = C.COMBAT_RULES;
const DIR = new THREE.Vector3();
const PROJ = new THREE.Vector3();
const ASH_GREY = new THREE.Color('#9b9b9b');
const ASH_BLACK = new THREE.Color('#1d1c1b');
// V_55: the aimed body glows red (no lock ring): cached red copies of its materials, swapped in.
const GLOW_RED = new THREE.Color('#ff2a2a');
const GLOW_LINE = new THREE.LineBasicMaterial({ color: '#ff3030' });

const LINE_POOL_MAX = 48;

function lineObj(color, opacity = 1) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 6), 3));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const l = new THREE.Line(geo, mat);
  l.frustumCulled = false;
  l.renderOrder = 5;
  return l;
}

function setLine(l, pts) {
  const a = l.geometry.attributes.position;
  for (let i = 0; i < 6; i++) {
    const p = pts[Math.min(i, pts.length - 1)];
    a.setXYZ(i, p.x, p.y, p.z);
  }
  a.needsUpdate = true;
  l.geometry.setDrawRange(0, Math.min(6, pts.length));
}

/** V_24: the voxel model built from the weapon's pixel art (barrel along +z, origin on the grip). */
// V_51: the boxes that stop bullets (walls with their door gaps, roofs), built once on first use.
let bulletGrid = null;
function bulletGridOnce() {
  if (!bulletGrid) {
    const boxes = [
      ...A.bulletBoxes(BUILDINGS, buildingColliders),
      ...[...VIETNAM_COLLIDERS, ...VIETNAM_WALL_COLLIDERS].map((c) => ({ minX: c.minX, maxX: c.maxX, minY: 0, maxY: c.h, minZ: c.minZ, maxZ: c.maxZ })),
    ];
    bulletGrid = A.boxGrid(boxes);
  }
  return bulletGrid;
}
const CAM_POS = new THREE.Vector3();

function buildGun(w) {
  return buildGunModel(w);
}

const VENDOR_DEFS = {
  park: { id: 'gun-vendor', title: '🏮 Quầy Đèn Lồng', spec: C.VENDOR, spots: C.VENDOR_SPOTS, faceTo: [56, 56] },
  pier: { id: 'gun-vendor-pier', title: '🎪 Lều Mặt Nạ', spec: C.PIER_VENDOR, spots: C.PIER_VENDOR_SPOTS, faceTo: [220, -126] },
  armor: { id: 'armor-seller', title: '💪 Ki-ốt Giáp Neon', spec: G.ARMOR_SELLER, spots: G.ARMOR_SELLER_SPOTS, faceTo: [56, -40] },
};

/** V_54: how tall a character model stands above its root (head to toe, hat on), 1.9 to 3 m. */
const MODEL_BOX = new THREE.Box3();
function modelHeight(root) {
  if (!root) return A.BODY_H;
  root.updateWorldMatrix(true, true);
  MODEL_BOX.setFromObject(root);
  const top = MODEL_BOX.max.y - root.matrixWorld.elements[13];
  return Number.isFinite(top) ? Math.max(A.BODY_H, Math.min(3, top)) : A.BODY_H;
}

export class Combat {
  constructor(world, { isSpotClear = () => true } = {}) {
    this.w = world;
    this.isSpotClear = isSpotClear;
    this.f = C.newFighter();
    this.lo = C.cleanLoadout(loadJSON('w3d-loadout', null));
    // V_25: worn armor piece (perks) and stamina
    this.gear = G.cleanGear(loadJSON('w3d-gear', null));
    this.st = G.newStamina();
    this.canSprint = true;
    this._swung = false;
    this.vestFor = null;
    this._applyGear(true);
    this.cd = 0;
    this.reloadT = 0;
    this.trigger = false;
    this.edge = false;
    this.holdT = 0;
    this.spin = 0;
    this.burstLeft = 0;
    this.burstCd = 0;
    this.aimT = 0;       // arm stays raised for a moment after a shot
    this.punchT = 0;
    this.aimTarget = null;
    this.dead = false;
    this.deadT = 0;
    this.fx = [];
    this.rockets = [];
    this.floaters = [];
    this.hitMarkT = 0;
    this.hurtT = 0;
    this.stats = { shots: 0, hits: 0, kills: 0, deaths: 0, playerHits: 0 };
    this.group = new THREE.Group();
    world.scene.add(this.group);
    this.beam = lineObj('#bff6ff', 0.9);
    this.beam.visible = false;
    this.group.add(this.beam);
    for (const npc of world.npcs) this._initNpc(npc);
    this._buildSpawnPad();
    this.vendors = [this._buildVendor('park'), this._buildPierVendor(), this._buildArmorSeller()];
    this.vendor = this.vendors[0];
    this.scoped = false;
    this.zoom = 0; // V_55: current scope zoom while scoped
    this.gunMesh = null;
    this.gunFor = null;
    this.layer = document.getElementById('w3d-fx-layer');
    this._glowMats = new WeakMap(); // V_55: source material -> its red copy
    this._glow = null; // { root, saved: [[obj, material]] } for the body that glows now
    this.crosshair = document.getElementById('w3d-crosshair');
    this.onCrosshair = false;
    this.aimHead = false; // V_54: the crosshair is on a head
  }

  // ---- setup ----

  _initNpc(npc) {
    const police = npc.job === 'police';
    npc.dead = false;
    npc.r = 0.35;
    npc.h = modelHeight(npc.mesh?.root); // V_54: the hit body is as tall as the model (head to toe, hat on)
    npc.cs = {
      f: C.newFighter(police ? R.policeHp : R.npcHp),
      temper: npc.resident ? 'flee' : C.npcTemperament(npc.job, npc.index), // V_102: neighbours never fight you
      aggro: 0, fleeT: 0, atkCd: 0.6 + (npc.index % 5) * 0.15, barT: 0, respawnT: 0, puffed: false, ash: null, saved: null, gun: null, bar: null,
    };
  }

  _buildSpawnPad() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 32), new THREE.MeshBasicMaterial({ color: '#7ce8c8', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshBasicMaterial({ color: '#e9fff8', transparent: true, opacity: 0.45, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.04;
    g.add(ring, disc);
    g.position.set(C.SPAWN_POINT.x, 0, C.SPAWN_POINT.z);
    this.spawnRing = ring;
    this.w.exteriorGroup.add(g);
  }

  _vendorSpot(kind) {
    const def = VENDOR_DEFS[kind];
    const [x, z] = def.spots.find(([sx, sz]) => this.isSpotClear(sx, sz)) || def.spots[0];
    return { x, z, yaw: Math.atan2(def.faceTo[0] - x, def.faceTo[1] - z) };
  }

  _buildVendor(kind) {
    const { x, z, yaw } = this._vendorSpot(kind);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const box = (sx, sy, sz, c, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), crayonMat(c, 7));
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    box(2.4, 1.0, 0.8, '#3b2f4a', 0, 0.5, 0.9);        // counter
    box(2.6, 0.12, 1.9, '#2a2233', 0, 2.75, 0.3);      // roof
    for (const sx of [-1.15, 1.15]) box(0.12, 2.7, 0.12, '#1f1a26', sx, 1.35, 1.15);
    box(1.2, 0.18, 0.5, '#5d8fd6', -0.5, 1.09, 0.9);   // guns laid out on the counter
    box(0.8, 0.14, 0.4, '#9aa3ad', 0.6, 1.07, 0.85);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffb347' }));
    lantern.position.set(0.95, 2.35, 1.15);
    g.add(lantern);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ffb347', transparent: true, opacity: 0.35, depthWrite: false }));
    glow.scale.set(1.6, 1.6, 1);
    glow.position.copy(lantern.position);
    g.add(glow);
    this.lantern = { lantern, glow };
    const m = buildNpc3D('#23202b', '#17151c', '#17151c', 991, { faceVariant: 0, skinTone: C.VENDOR.skin });
    m.root.position.set(0, 0, 0.1);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), crayonMat('#23202b', 9));
    hood.position.set(0, 1.92, -0.06);
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.06), new THREE.MeshBasicMaterial({ color: '#0d0d10' }));
    shades.position.set(0, 1.92, 0.36);
    m.root.add(hood, shades);
    g.add(m.root);
    this.w.exteriorGroup.add(g);
    return { kind, x: x + Math.sin(yaw) * 1.6, z: z + Math.cos(yaw) * 1.6, group: g, mesh: m, lineI: 0 };
  }

  /** V_24: the pier vendor's striped carnival tent, carnival half-mask and long coat. */
  _buildPierVendor() {
    const { x, z, yaw } = this._vendorSpot('pier');
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const box = (sx, sy, sz, c, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), crayonMat(c, 7));
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    box(2.6, 1.0, 0.8, '#5a1f3a', 0, 0.5, 0.95);
    box(2.2, 0.16, 0.5, '#ffc93d', 0, 1.08, 0.95);
    for (let i = 0; i < 8; i++) {   // striped cone roof: eight wedges in red and cream
      const wedge = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.3, 8, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), crayonMat(i % 2 ? '#fff4dc' : '#d7263d', 7));
      wedge.position.set(0, 3.35, 0.3);
      wedge.material.side = THREE.DoubleSide;
      g.add(wedge);
    }
    for (const [sx, sz] of [[-1.4, 1.2], [1.4, 1.2], [-1.4, -0.7], [1.4, -0.7]]) box(0.1, 2.7, 0.1, '#3a1a2a', sx, 1.35, sz);
    const flag = box(0.5, 0.3, 0.04, '#ff4fd8', 0.25, 4.25, 0.3);
    void flag;
    const bulbs = [];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffe14d' : '#ff4fd8' }));
      b.position.set(-1.35 + i * 0.45, 2.68, 1.22);
      g.add(b);
      bulbs.push(b);
    }
    const m = buildNpc3D('#2b1630', '#1a0d1d', '#1a0d1d', 992, { faceVariant: 1, skinTone: C.PIER_VENDOR.skin });
    m.root.position.set(0, 0, 0.1);
    const coat = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.9, 0.5), crayonMat('#3a1a40', 8));
    coat.position.set(0, 0.62, 0);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.34, 10), crayonMat('#1a0d1d', 8));
    hat.position.set(0, 2.34, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.05, 12), crayonMat('#1a0d1d', 8));
    brim.position.set(0, 2.18, 0);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.06), new THREE.MeshBasicMaterial({ color: '#ffc93d' }));
    mask.position.set(0, 1.94, 0.36);
    const gem = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.04), new THREE.MeshBasicMaterial({ color: '#ff4fd8' }));
    gem.position.set(0, 2.06, 0.39);
    m.root.add(coat, hat, brim, mask, gem);
    g.add(m.root);
    this.w.exteriorGroup.add(g);
    this.pierBulbs = bulbs;
    return { kind: 'pier', x: x + Math.sin(yaw) * 1.7, z: z + Math.cos(yaw) * 1.7, group: g, mesh: m, lineI: 0 };
  }

  // ---- queries the world uses ----

  get blocked() {
    const w = this.w;
    return Boolean(this.dead || w.activeDoorBuilding || w.inCar || w.ridingCar || w.ridingPeerId || w.photoMode || w.activeRide || w.cinemaOpen || w.range?.on);
  }

  /** V_51: a weapon in hand on foot, not scoped (the crosshair shows, the camera goes over the shoulder). */
  get armedOnFoot() { return !C.handsEmpty(this.lo) && !this.blocked && !this.scoped; }

  blocksMove() { return this.dead || this.f.stun > 0; }

  moveMul() {
    if (this.dead) return 0;
    const held = this.blocked ? 1 : C.weaponMoveMul(C.activeWeapon(this.lo), this.scoped);
    return (C.moveMul(this.f) || 0.0001) * held * this.gearFx.speedMul;
  }

  /** The vendor you stand next to (or null). */
  nearVendor() {
    const w = this.w;
    if (w.activeDoorBuilding || w.inCar || this.dead) return null;
    return this.vendors.find((v) => Math.hypot(w.player.x - v.x, w.player.z - v.z) <= 3.6) || null;
  }

  vendorInteraction(v = this.nearVendor() || this.vendors[0]) {
    const def = VENDOR_DEFS[v.kind];
    const spec = def.spec;
    v.lineI = (v.lineI + 1) % spec.lines.length;
    if (v.kind === 'armor') {
      return {
        id: def.id, buildingId: def.id, vendorKind: v.kind, name: def.title, workerName: spec.name,
        workerQuote: spec.lines[v.lineI], items: G.armorShopItems(this.gear), helpLabel: '💪 Hỏi mẹo tập (không có việc đâu)', helpReward: 0,
      };
    }
    return {
      id: def.id, buildingId: def.id, armory: v.kind, vendorKind: v.kind, name: def.title, workerName: spec.name,
      workerQuote: spec.lines[v.lineI], items: C.vendorItems(this.lo, v.kind), helpLabel: '🤫 Hỏi chuyện (không có việc đâu)', helpReward: 0,
    };
  }

  vendorKindFor(id) {
    return Object.keys(VENDOR_DEFS).find((k) => VENDOR_DEFS[k].id === id) || null;
  }

  get logic() { return C; }

  previewModel(id) { const w = C.WEAPON_BY_ID[id]; return w ? buildGun(w) : null; }

  iconUrl(id, px = 4) {
    const w = C.WEAPON_BY_ID[id];
    return w ? gunIconUrl(w, px) : '';
  }

  /** Armory: put an owned weapon in its slot. */
  equip(id) {
    const before = this.lo;
    this.lo = C.equipWeapon(this.lo, id);
    if (this.lo === before) return false;
    this._afterSwitch();
    return true;
  }

  buy(itemId, kind = 'park') {
    if (kind === 'armor') return this.buyArmor(itemId);
    const row = C.vendorItems(this.lo, kind).find((r) => r.id === itemId);
    if (!row) return false;
    if (this.w.cash < row.price) {
      this.w.cb.onToast?.('💸 Thiếu tiền. Hàng ở đây không bán chịu đâu.');
      audio.play('bonk');
      return false;
    }
    this.w.cash -= row.price;
    saveJSON('w3d-cash', this.w.cash);
    this.lo = row.kind === 'weapon' ? C.buyWeapon(this.lo, row.weapon) : C.buyAmmo(this.lo, row.weapon);
    this._save();
    audio.play('reload');
    if (row.kind === 'weapon') this._afterSwitch();
    this.w.cb.onToast?.(row.kind === 'weapon' ? `🔫 Đã có ${C.WEAPON_BY_ID[row.weapon].name}. Bấm 1-6 hoặc chạm vào ô vũ khí để đổi.` : `📦 ${row.name}`);
    return true;
  }

  /** The police post vest: the basic piece, worn and filled. */
  addArmor() { this.wearArmor('armor-vest', true); }

  /** V_25: wear a piece (one at a time). fill=true tops its armor up to the piece's value. */
  wearArmor(id, fill = false) {
    const a = G.ARMOR_BY_ID[id];
    if (!a) return false;
    this.gear = G.wearArmor(this.gear, id);
    this._applyGear();
    if (fill) this.f = { ...this.f, armor: a.armor };
    else this.f = { ...this.f, armor: Math.min(this.f.armor, a.armor) };
    saveJSON('w3d-gear', this.gear);
    return true;
  }

  buyArmor(itemId) {
    const row = G.armorShopItems(this.gear).find((r) => r.id === itemId);
    if (!row) return false;
    if (this.w.cash < row.price) {
      this.w.cb.onToast?.('💸 Thiếu tiền rồi. Tập thêm vài vòng rồi quay lại nhé.');
      audio.play('bonk');
      return false;
    }
    this.w.cash -= row.price;
    saveJSON('w3d-cash', this.w.cash);
    const a = G.ARMOR_BY_ID[row.armor];
    this.wearArmor(row.armor, row.kind !== 'wear');
    audio.play('reload');
    const perks = G.perkLabels(a).join(', ');
    this.w.cb.onToast?.(row.kind === 'patch' ? `🧵 Đã vá đầy ${a.name}.` : `🛡️ Đang mặc ${a.name}${perks ? ` · ${perks}` : ''}.`);
    return true;
  }

  /** Apply the worn piece's perks to HP cap, armor soak, regen and stamina. */
  _applyGear(first = false) {
    const e = G.armorEffects(this.gear.worn);
    const maxHp = R.playerMaxHp + e.maxHpAdd; // V_51: twice the base HP, same 10 hearts
    const hp = first ? maxHp : Math.min(maxHp, this.f.hp + Math.max(0, maxHp - this.f.maxHp));
    this.f = { ...this.f, maxHp, hp, soak: e.soak, regenMul: e.regenMul };
    this.st = G.withStaminaMax(this.st, G.STAMINA_RULES.max + e.staminaAdd);
    this.gearFx = e;
  }

  get armorMax() { return G.ARMOR_BY_ID[this.gear.worn]?.armor || R.maxArmor; }

  get jumpMul() { return this.dead ? 1 : this.gearFx.jumpMul; }

  /** V_25: one frame of stamina, called by the world on foot (sprint, jump) and by melee swings. */
  stepStamina(dt, { sprinting = false, jumped = false } = {}) {
    const r = G.stepStamina(this.st, { dt, sprinting, jumped, swung: this._swung, refillMul: this.gearFx.staminaRefillMul });
    this._swung = false;
    this._stStepped = true;
    this.st = r.st;
    this.canSprint = r.canSprint;
    return r.canSprint;
  }

  /** Heals are written for a 100 HP pool: they scale with the player's bigger pool (V_51). */
  heal(amount) { if (!this.dead) this.f = { ...this.f, hp: Math.min(this.f.maxHp, this.f.hp + amount * (R.playerMaxHp / R.maxHp)), bleed: 0, burn: 0 }; }

  _save() { saveJSON('w3d-loadout', { owned: this.lo.owned, slots: this.lo.slots, ammo: this.lo.ammo, active: this.lo.active, bare: Boolean(this.lo.bare) }); }

  // ---- input ----

  setTrigger(on) {
    if (on && !this.trigger) { if (this.w.range?.on) this.w.range.fire(); else this.edge = true; } // V_101
    this.trigger = Boolean(on);
    if (!on) this.edge = false;
  }

  selectSlot(n) { this.lo = C.selectSlotByKey(this.lo, n); this._afterSwitch(); }

  cycleWeapon(dir = 1) { this.lo = C.cycleSlot(this.lo, dir); this._afterSwitch(); }

  /** V_24: scope in or out (right click / the touch scope button). Only scoped weapons zoom. */
  setScope(on) {
    const z = C.scopeZoom(C.activeWeapon(this.lo));
    const next = Boolean(on && z > 0 && !this.blocked);
    if (next === this.scoped) return this.scoped;
    this.scoped = next;
    // V_55: every scope-in starts at the weapon's lowest zoom.
    this.zoom = next ? C.scopeRange(C.activeWeapon(this.lo))[0] : 0;
    audio.play('pop');
    return this.scoped;
  }

  /** V_55: [min, max] zoom of the scope in hand, or null. */
  get scopeRange() { return C.scopeRange(C.activeWeapon(this.lo)); }

  /** V_55: one wheel notch or pinch step while scoped (+1 in, -1 out). False when not scoped. */
  stepScope(dir) {
    const r = this.scopeRange;
    if (!this.scoped || !r) return false;
    this._setZoom(C.scopeStep(this.zoom, dir, r));
    return true;
  }

  /** V_55: the touch slider (0 bottom = min zoom, 1 top = max). */
  setScopeSlider(v) {
    const r = this.scopeRange;
    if (!this.scoped || !r) return false;
    this._setZoom(C.scopeFromSlider(v, r));
    return true;
  }

  _setZoom(z) {
    if (z === this.zoom) return;
    this.zoom = z;
    audio.play('scopeTick');
  }

  toggleScope() { return this.setScope(!this.scoped); }

  get hidesPlayer() { return this.scoped || Boolean(this.dead && this._playerAsh?.puffed); }

  get scopeZoom() { return (this.scoped && this.zoom) || C.scopeZoom(C.activeWeapon(this.lo)) || 1; }

  _afterSwitch() {
    this.reloadT = 0; this.holdT = 0; this.spin = 0; this.burstLeft = 0;
    this.scoped = false;
    this._save();
    audio.play('pop');
  }

  reload() {
    const w = C.activeWeapon(this.lo);
    if (this.reloadT > 0 || !C.canReload(this.lo, w)) return false;
    this.reloadT = w.reload;
    this.scoped = false;
    audio.play('reload');
    return true;
  }

  // ---- per frame ----

  /** Called once per frame after the world moved the player and the NPCs. */
  step(dt) {
    dt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    const w = this.w;
    this.hitMarkT = Math.max(0, this.hitMarkT - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.aimT = Math.max(0, this.aimT - dt);
    this.punchT = Math.max(0, this.punchT - dt);
    if (this.dead) this._stepDeath(dt);
    else {
      const s = C.stepFighter(this.f, dt, { safe: this.blocked });
      this.f = s.f;
      if (s.dot > 0 && Math.random() < dt * 6) this._bloodDrop(w.player.x, (w.player.y || 0) + 1.2, w.player.z);
      if (s.killed) this._playerDie();
    }
    this._stepWeapon(dt);
    // V_25: in cars, rooms and rides the world skips the on-foot stamina step: it still refills.
    if (!this._stStepped) this.stepStamina(dt);
    this._stStepped = false;
    this._stepNpcTimers(dt);
    this._stepRockets(dt);
    this._stepFx(dt);
    this._poseArms();
    this._syncGun();
    this._syncVest();
    this._updateDom(dt); // V_62: floaters age by game time, not by frame count
    if (this.scoped && this.blocked) this.scoped = false;
    if (this.lantern) this.lantern.glow.material.opacity = 0.28 + Math.sin(w.elapsed * 3.1) * 0.07;
    if (this.pierBulbs) this.pierBulbs.forEach((b, i) => { b.visible = Math.sin(w.elapsed * 4 + i) > -0.6; });
    if (this.spawnRing) this.spawnRing.material.opacity = 0.55 + Math.sin(w.elapsed * 2.2) * 0.2;
  }

  _aimYaw() {
    this.w.camera.getWorldDirection(DIR);
    return Math.atan2(DIR.x, DIR.z);
  }

  _origin() {
    const p = this.w.player;
    return { x: p.x, y: (p.y || 0) + 1.45, z: p.z, feetY: p.y || 0 };
  }

  /**
   * V_51: the camera's centre ray (where the crosshair points). sMin skips the part of the ray
   * between the camera and the player, so a third-person camera never aims at what is behind them.
   */
  _aimRay() {
    const cam = this.w.camera;
    cam.getWorldPosition(CAM_POS);
    cam.getWorldDirection(DIR);
    const o = this._origin();
    const pos = { x: CAM_POS.x, y: CAM_POS.y, z: CAM_POS.z };
    const dir = { x: DIR.x, y: DIR.y, z: DIR.z };
    const sMin = Math.max(0, (o.x - pos.x) * dir.x + (o.y - pos.y) * dir.y + (o.z - pos.z) * dir.z - 0.3);
    return { pos, dir, sMin };
  }

  /** Bullets, beams and bolts stop at buildings (V_51). */
  get grid() { return bulletGridOnce(); }

  _targets() {
    const out = [];
    const p = this.w.player;
    for (const npc of this.w.npcs) {
      if (npc.dead || npc.seatedCarId || !npc.mesh.root.visible) continue;
      if (Math.abs(npc.x - p.x) > 95 || Math.abs(npc.z - p.z) > 95) continue;
      out.push(npc);
    }
    // V_51: co-op friends are targets too while the host has PvP on (not in cars, rooms or down).
    const mp = this.w.mp;
    if (mp?.connected && mp.pvp && !this.w.comfort?.calm) { // V_78: calm takes no hits from friends and gives none
      for (const rp of this.w.remotePlayers?.values?.() || []) {
        if (rp.dead || rp.inCarId || rp.interiorId || !rp.mesh?.root?.visible) continue;
        if (Math.abs(rp.x - p.x) > 120 || Math.abs(rp.z - p.z) > 120) continue;
        this._peerH ||= modelHeight(this.w.playerMesh?.root); // same rig as ours
        rp.pvpT ||= { isPeer: true, peerId: rp.id, r: 0.4, h: this._peerH, name: rp.name };
        Object.assign(rp.pvpT, { x: rp.x, y: rp.y || 0, z: rp.z, dead: false, name: rp.name, root: rp.mesh.root });
        out.push(rp.pvpT);
      }
    }
    return out;
  }

  /** V_51: what the shot aims at: the body under the crosshair, else the soft lock-on. */
  _pickAim(wpn, o, yaw, targets) {
    this._lineDir = null;
    const t = this._pickAimRaw(wpn, o, yaw, targets);
    if (wpn.mode === 'melee') return t;
    // V_59: the glow must sit on whoever the shot really hits. Bullets leave the gun, not the
    // camera, so someone standing between the gun and the picked body takes the bullet.
    const hit = this._firstOnShotLine(wpn, o, t, targets);
    if (hit === t) return t;
    this.aimHead = false; // a headshot counts only on the body the crosshair is on
    if (!hit || hit.isCar) { this._lineDir = this._shotDir(o, t, C.reachOf(wpn)); return null; }
    return hit;
  }

  /** V_59: the first body (or car) along the line a shot at `t` (or along the crosshair) flies. */
  _firstOnShotLine(wpn, o, t, targets) {
    const reach = C.reachOf(wpn);
    const sd = this._shotDir(o, t, reach);
    const clear = this._clearRange(o, sd, reach);
    const pool = targets.concat(this.w.wrecks?.shootables(o, reach + 5) || []);
    return A.shotLineTarget(o, sd, pool, clear); // null: a wall (or the range) stops the shot first
  }

  _pickAimRaw(wpn, o, yaw, targets) {
    const reach = C.reachOf(wpn);
    const ray = this._aimRay();
    const aim = A.crosshairAim(ray.pos, ray.dir, o, targets, reach, { sMin: ray.sMin, grid: this.grid });
    this.onCrosshair = Boolean(aim);
    // V_54: the crosshair on the head (never a lock from beside it) makes a headshot.
    this.aimHead = Boolean(aim?.head) && wpn.mode !== 'melee';
    if (aim) return aim.t;
    // Melee keeps its short close-range lock (a punch has no crosshair to line up).
    if (wpn.mode === 'melee') return C.pickAimTarget(o, yaw, targets, reach, undefined, { grid: this.grid });
    // V_52: ranged weapons lock only onto a body near the crosshair on screen, never one well off it.
    const cam = this.w.camera;
    const px = this.w.pad?.using ? A.ASSIST_PX.pad : this.w.cb?.isTouchLayout?.() ? A.ASSIST_PX.touch : A.ASSIST_PX.mouse;
    const maxAngle = A.assistAngle(px, cam.fov, this.w.canvas?.clientHeight || innerHeight);
    return A.crosshairAssist(ray.pos, ray.dir, o, targets, reach, { maxAngle, sMin: ray.sMin, grid: this.grid })
      // Point blank (3 m) still locks on whoever is in front: the third-person crosshair sits above
      // the player's head, so someone right in front of them is below it on screen.
      || C.pickAimTarget(o, yaw, targets, Math.min(reach, A.POINT_BLANK_M), undefined, { grid: this.grid });
  }

  /**
   * V_51: the 3D direction a shot leaves the gun: toward the target's chest, else along the
   * crosshair. Crosshair shots on level ground fly flat, as before; from a roof they go down.
   */
  _shotDir(o, t, range) {
    if (!t && this._lineDir) return this._lineDir; // V_59: a car in the way keeps the shot on its line
    if (t) {
      const c = A.aimPointOf(t, this.aimHead); // V_54: a headshot flies to the head
      return A.norm3({ x: c.x - o.x, y: c.y - o.y, z: c.z - o.z });
    }
    const ray = this._aimRay();
    const pt = A.crosshairPoint(ray.pos, ray.dir, range, { sMin: ray.sMin, grid: this.grid, groundY: 0 });
    const dx = pt.x - o.x;
    const dz = pt.z - o.z;
    if (Math.hypot(dx, dz) < 0.5) return A.dirFromYawPitch(this._aimYaw(), 0);
    const flat = Math.abs(pt.y - o.feetY) < 1.0 && ray.dir.y > -0.6;
    return A.norm3({ x: dx, y: flat ? 0 : pt.y - o.y, z: dz });
  }

  /** Distance along a shot before it hits a building (or its full range). */
  _clearRange(o, d, range) {
    const end = A.rayPoint(o, d, range);
    const u = A.segmentBlockedAt(o, end, this.grid);
    return u == null ? range : range * u;
  }

  _stepWeapon(dt) {
    const wpn = C.activeWeapon(this.lo);
    this.cd = Math.max(0, this.cd - dt);
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) { this.reloadT = 0; this.lo = C.finishReload(this.lo, wpn); this._save(); }
    }
    this.beam.visible = false;
    if (this.blocked) { this.holdT = 0; this.spin = 0; this.aimTarget = null; this.edge = false; return; }
    if (C.handsEmpty(this.lo)) { this.holdT = 0; this.spin = 0; this.aimTarget = null; this.edge = false; return; } // V_27: nothing held
    const o = this._origin();
    const yaw = this._aimYaw();
    this.aimTarget = this._pickAim(wpn, o, yaw, this._targets());

    if (this.burstLeft > 0) {
      this.burstCd -= dt;
      if (this.burstCd <= 0) { this.burstLeft--; this.burstCd = 0.075; this._shoot(wpn, wpn.dmg); }
    }
    if (wpn.mode === 'charge') {
      if (this.trigger && this.reloadT <= 0) { this.holdT += dt; this.aimT = 0.4; }
      else if (this.holdT > 0) {
        const held = this.holdT;
        this.holdT = 0;
        if (this.cd <= 0) this._pull(wpn, C.chargeDamage(wpn, held));
      }
      this.edge = false;
      return;
    }
    if (wpn.mode === 'beam') {
      if (this.trigger && this.reloadT <= 0) this._beam(wpn, dt, o, yaw);
      this.edge = false;
      return;
    }
    if (wpn.spinUpS) this.spin = this.trigger ? this.spin + dt : 0;
    const wants = wpn.mode === 'single' ? this.edge : this.trigger;
    if (wants && this.cd <= 0 && this.reloadT <= 0 && (!wpn.spinUpS || this.spin >= wpn.spinUpS)) this._pull(wpn, wpn.dmg);
    this.edge = false;
  }

  /** One trigger pull: ammo, cooldown, then the shot(s). */
  _pull(wpn, dmg) {
    const r = C.spendRound(this.lo, wpn);
    if (r.empty) {
      if (!this.reload()) { audio.play('bonk'); this.w.cb.onToast?.('🔫 Hết đạn. Mua thêm ở Quầy Đèn Lồng.'); }
      this.cd = 0.3;
      return;
    }
    this.lo = r.lo;
    this.cd = 1 / wpn.rate;
    this.stats.shots++;
    if (wpn.mode === 'burst') { this.burstLeft = r.shots - 1; this.burstCd = 0.075; }
    this._shoot(wpn, dmg);
    if (wpn.mag > 0 && this.lo.ammo[wpn.id]?.mag === 0) this.reload();
  }

  _shoot(wpn, dmg) {
    const o = this._origin();
    const targets = this._targets();
    const t = this.aimTarget && !this.aimTarget.dead ? this.aimTarget : null;
    const head = Boolean(t && this.aimHead); // V_54: 1.5x on the target the crosshair is on
    const sd = this._shotDir(o, t, wpn.range); // V_51: in 3D (down from a roof, up to one)
    const yaw = t ? Math.atan2(t.x - o.x, t.z - o.z) : this._aimYaw();
    this.w.player.yaw = yaw;
    this.w.playerMesh.root.rotation.y = yaw;
    this.aimT = 0.9;
    this.w.shake?.(C.shotKick(wpn, SHAKE_KICK) * (this.scoped ? 0.5 : 1)); // V_39: every shot knocks the view a little
    if (wpn.mode !== 'melee') this.w.kick?.(C.shotKick(wpn, SHAKE_KICK) * (this.scoped ? 0.5 : 1)); // V_100
    const muzzle = { x: o.x + Math.sin(yaw) * 0.9, y: o.y, z: o.z + Math.cos(yaw) * 0.9 };
    this._alarmNear(o, wpn.mode === 'melee' ? 6 : 18);

    if (wpn.mode === 'melee') {
      this.punchT = 0.22;
      this._swung = true; // V_25: melee swings cost stamina
      audio.play(wpn.id === 'punch' ? 'punch' : 'bonk');
      for (const n of C.meleeHits(o, yaw, targets, wpn, t)) this._hitNpc(n, dmg, wpn, yaw);
      return;
    }
    if (wpn.mode === 'bolt') {
      audio.play('zap');
      const chain = C.boltChain(t, targets, wpn.chain || 1);
      let from = muzzle;
      if (!chain.length) this._bolt(from, A.rayPoint(o, sd, this._clearRange(o, sd, wpn.range)));
      for (const n of chain) {
        const to = A.chestOf(n);
        this._bolt(from, to);
        this._hitNpc(n, n === t && head ? dmg * A.HEADSHOT_MUL : dmg, wpn, yaw, n === t && head);
        from = to;
      }
      return;
    }
    if (wpn.mode === 'rocket') {
      audio.play('rocket');
      const homing = wpn.attrs.includes('homing');
      const dist = t ? Math.hypot(t.x - o.x, (t.y || 0) - o.feetY, t.z - o.z) + 1 : wpn.range;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.6), new THREE.MeshBasicMaterial({ color: '#ff944d' }));
      mesh.position.set(muzzle.x, muzzle.y, muzzle.z);
      mesh.rotation.set(-Math.asin(sd.y), yaw, 0, 'YXZ');
      this.group.add(mesh);
      this.rockets.push({ mesh, dir: sd, left: homing ? wpn.range : dist, wpn, dmg, target: homing ? t : null });
      return;
    }
    audio.play(wpn.mode === 'shotgun' ? 'shotgun' : wpn.cat === 'sniper' ? 'sniper' : 'shot');
    const offsets = C.pelletOffsets(wpn);
    const pierce = wpn.attrs.includes('piercing') ? 3 : 1;
    const dmgBy = new Map();
    const carDmg = new Map();
    // V_26: bullets hit vehicles too (the first thing along the ray takes the bullet).
    const rayTargets = targets.concat(this.w.wrecks?.shootables(o, wpn.range + 5) || []);
    offsets.forEach((off, i) => {
      // V_51: each pellet is a 3D ray that stops at the first wall or roof.
      const pd = A.yawTurn(sd, off);
      const reach = this._clearRange(o, pd, wpn.range);
      const hits = A.rayHits3(o, pd, rayTargets, reach, { pierce, width: offsets.length > 1 ? 0.3 : 0.45 });
      for (const { t: h } of hits) {
        if (h.isCar) carDmg.set(h.car, (carDmg.get(h.car) || 0) + dmg);
        else dmgBy.set(h, (dmgBy.get(h) || 0) + dmg);
      }
      if (i % 2 === 0 || offsets.length < 4) {
        const tip = A.rayPoint(o, pd, hits[0] ? Math.max(0.5, hits[0].s + 0.2) : reach);
        this._tracer(muzzle, tip, wpn.cat === 'sniper' ? '#ffffff' : '#ffe9a3');
        if (i === 0) this._sendFx({ k: 'shot', x: muzzle.x, y: muzzle.y, z: muzzle.z, x2: tip.x, y2: tip.y, z2: tip.z });
      }
    });
    for (const [car, d] of carDmg) this.w.wrecks?.damageCar(car, d, { byPlayer: true });
    for (const [n, d] of dmgBy) this._hitNpc(n, n === t && head ? d * A.HEADSHOT_MUL : d, wpn, yaw, n === t && head);
    if (wpn.attrs.includes('ricochet') && dmgBy.size) {
      const first = [...dmgBy.keys()][0];
      const next = C.ricochetTarget(first, targets, [...dmgBy.keys()]);
      if (next) {
        this._tracer(A.chestOf(first), A.chestOf(next), '#ffe14d');
        this._hitNpc(next, dmg * R.ricochetMul, wpn, yaw);
      }
    }
  }

  _beam(wpn, dt, o, yaw) {
    const t = this.aimTarget;
    const by = t ? Math.atan2(t.x - o.x, t.z - o.z) : yaw;
    const m = { x: o.x + Math.sin(by) * 0.9, y: o.y, z: o.z + Math.cos(by) * 0.9 };
    // V_51: the beam runs in 3D to the target's chest, or along the crosshair to the first wall.
    const sd = this._shotDir(o, t, wpn.range);
    const end = t ? A.chestOf(t) : A.rayPoint(o, sd, this._clearRange(o, sd, wpn.range));
    this.beam.visible = true;
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      const wob = i === 0 || i === 5 ? 0 : Math.sin(this.w.elapsed * 40 + i * 2) * 0.08;
      pts.push({ x: m.x + (end.x - m.x) * k + wob, y: m.y + (end.y - m.y) * k + wob, z: m.z + (end.z - m.z) * k });
    }
    setLine(this.beam, pts);
    this.w.player.yaw = by;
    this.w.playerMesh.root.rotation.y = by;
    this.aimT = 0.4;
    if (this.cd > 0) return;
    const r = C.spendRound(this.lo, wpn);
    if (r.empty) { this.reload(); this.cd = 0.3; return; }
    this.lo = r.lo;
    this.cd = 1 / wpn.rate;
    if (Math.random() < 0.3) audio.play('beam');
    if (t) this._hitNpc(t, (wpn.dmg / wpn.rate) * (this.aimHead ? A.HEADSHOT_MUL : 1), wpn, by, this.aimHead);
    if (this.lo.ammo[wpn.id]?.mag === 0) this.reload();
  }

  _stepRockets(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const step = r.wpn.rocketSpeed * dt;
      const p = r.mesh.position;
      // V_51: rockets fly in 3D; homing ones turn toward the target's chest (height too).
      if (r.target && !r.target.dead) {
        const c = A.chestOf(r.target);
        const want = A.norm3({ x: c.x - p.x, y: c.y - p.y, z: c.z - p.z });
        const k = Math.min(1, 3 * dt);
        r.dir = A.norm3({ x: r.dir.x + (want.x - r.dir.x) * k, y: r.dir.y + (want.y - r.dir.y) * k, z: r.dir.z + (want.z - r.dir.z) * k });
        r.mesh.rotation.set(-Math.asin(r.dir.y), Math.atan2(r.dir.x, r.dir.z), 0, 'YXZ');
      }
      const from = { x: p.x, y: p.y, z: p.z };
      p.x += r.dir.x * step;
      p.y += r.dir.y * step;
      p.z += r.dir.z * step;
      r.left -= step;
      if (Math.random() < 0.6) this.w._spawnPuff?.(p.x, p.y, p.z, { color: '#d9d4cc', vy: 0.4, scale: 0.4, life: 0.4 });
      const inBody = (n, pad) => Math.hypot(n.x - p.x, n.z - p.z) < pad + (n.r || 0) && p.y > (n.y || 0) - 0.3 && p.y < (n.y || 0) + A.bodyHeight(n) + 0.3;
      const close = this._targets().some((n) => inBody(n, 0.8))
        || (this.w.wrecks?.shootables(p, 4) || []).some((c) => inBody(c, 1.1));
      const wallAt = A.segmentBlockedAt(from, { x: p.x, y: p.y, z: p.z }, this.grid);
      if (wallAt != null) { p.x = from.x + (p.x - from.x) * wallAt; p.y = from.y + (p.y - from.y) * wallAt; p.z = from.z + (p.z - from.z) * wallAt; }
      const ground = p.y <= getGroundHeight(p.x, p.y + 0.5, p.z) + 0.05;
      if (r.left <= 0 || close || wallAt != null || ground) {
        this._explode({ x: p.x, y: p.y, z: p.z }, r.wpn, r.dmg);
        this.group.remove(r.mesh);
        r.mesh.geometry.dispose();
        this.rockets.splice(i, 1);
      }
    }
  }

  _explode(c, wpn, dmg) {
    audio.play('boom');
    this.w.hear('boom', c);
    this._sendFx({ k: 'boom', x: c.x, y: c.y, z: c.z, r: wpn.radius });
    // V_26: rockets and grenades hurt vehicles in the blast too.
    for (const { t, falloff } of C.areaHits(c, this.w.wrecks?.shootables(c, wpn.radius + 3) || [], wpn.radius + 1)) {
      this.w.wrecks.damageCar(t.car, dmg * falloff * 1.4, { byPlayer: true, quiet: true });
    }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      this.w._spawnPuff?.(c.x, c.y, c.z, { color: k % 2 ? '#ff944d' : '#4a4642', vx: Math.sin(a) * 3, vy: 2 + (k % 3), vz: Math.cos(a) * 3, scale: 1.4, life: 0.7 });
    }
    for (const { t, falloff } of C.areaHits(c, this._targets(), wpn.radius)) {
      this._hitNpc(t, dmg * falloff, wpn, Math.atan2(t.x - c.x, t.z - c.z));
    }
    const p = this.w.player;
    const d = Math.hypot(p.x - c.x, Math.max(0, Math.abs((p.y || 0) + 0.9 - c.y) - 0.9), p.z - c.z); // V_51: 3D
    this.w.shake?.(blastShake(d)); // V_39
    if (d < wpn.radius) this.damagePlayer(dmg * 0.35 * (1 - d / wpn.radius), [], null);
  }

  // ---- hits ----

  _hitNpc(npc, dmg, wpn, yaw, head = false) {
    if (npc?.isPeer) { this._hitPeer(npc, dmg, wpn, head); return; }
    const cs = npc.cs;
    if (!cs || npc.dead) return;
    const amount = Math.max(1, Math.round(dmg));
    // V_57 (guest): the host runs the NPCs. Send the hit; show it here at once (its rows correct the bar).
    const guest = this.w._isGuest?.();
    if (guest) this.w.mp?.sendNpcDmg?.({ i: npc.index, n: amount, w: C.WEAPON_BY_ID[wpn.id] ? wpn.id : null, head });
    const r = C.applyDamage(cs.f, amount, wpn.attrs, wpn);
    cs.f = r.f;
    cs.barT = R.npcBarS;
    cs.aggro = R.npcAggroS;
    if (cs.temper === 'flee') cs.fleeT = R.npcFleeS;
    this.stats.hits++;
    this.hitMarkT = 0.18;
    this.hitWas = r.killed ? 'down' : 'hit'; // V_100: what the crosshair shows
    // V_39: hit confirm. One tick per frame however many pellets landed; a knock-out gets the ding.
    if (r.killed) audio.play('killDing');
    else if (this._tickAt !== this.w.elapsed) audio.play('hitTick');
    this._tickAt = this.w.elapsed;
    if (wpn.mode === 'melee') this.w.shake?.(SHAKE_KICK.meleeHit);
    if (head) this.stats.headshots = (this.stats.headshots || 0) + 1;
    this._floater(npc.x, (npc.y || 0) + 2.4, npc.z, amount, r.killed, head);
    this._sendFx({ k: 'hit', x: npc.x, y: (npc.y || 0) + 1.3, z: npc.z, n: amount });
    const heal = C.lifestealHeal(wpn, r.lost);
    if (heal > 0 && !this.dead) this.f = { ...this.f, hp: Math.min(this.f.maxHp, this.f.hp + heal) };
    this._drawBar(npc);
    const push = r.killed ? 0 : C.flinchPush(wpn);
    if (push > 0) {
      // V_39: every hit pushes the target back a little (knockback guns far more, with a hop).
      if (wpn.attrs.includes('knockback')) npc.vy = Math.max(npc.vy || 0, 3.5);
      const col = resolveBuildingCollisions(npc.x + Math.sin(yaw) * push, npc.z + Math.cos(yaw) * push, 0.6, BUILDINGS, 0, { solidEnterable: true });
      npc.x = col.x; npc.z = col.z;
      cs.flinchT = C.COMBAT_RULES.flinchS;
    }
    if (wpn.attrs.includes('bleeding') || Math.random() < 0.5) this._bloodDrop(npc.x, (npc.y || 0) + 1.3, npc.z);
    const stars = C.wantedStarsFor({ police: npc.job === 'police', killed: r.killed, firstHit: !cs.hitByPlayer });
    cs.hitByPlayer = true;
    for (let i = 0; i < stars; i++) this.w._triggerWanted?.();
    if (r.killed && guest) { this.stats.kills++; cs.f = { ...cs.f, hp: 1 }; return; } // the host's row knocks it out
    if (r.killed) this._npcDie(npc);
    else if (Math.random() < 0.25) this.w._showNpcBubble?.(npc, cs.temper === 'flee' ? 'Cứu với!' : 'Dám đánh tôi hả?!');
  }

  /**
   * V_51: a hit on a co-op friend (PvP on). Their screen checks it and applies the damage
   * (combat.remoteFx 'pvp'); here we only show the hit. No wanted stars for hitting a friend.
   */
  _hitPeer(t, dmg, wpn, head = false) {
    if (!C.WEAPON_BY_ID[wpn.id]) return; // car blasts and other non-weapon damage stay on each screen
    const amount = Math.max(1, Math.round(dmg));
    this.w.mp?.sendFx?.({ k: 'pvp', to: t.peerId, n: amount, w: wpn.id, x: t.x, y: (t.y || 0) + 1.3, z: t.z });
    this.stats.hits++;
    this.stats.pvpHits = (this.stats.pvpHits || 0) + 1;
    this.hitMarkT = 0.18;
    this.hitWas = 'hit';
    if (this._tickAt !== this.w.elapsed) audio.play('hitTick');
    this._tickAt = this.w.elapsed;
    if (wpn.mode === 'melee') this.w.shake?.(SHAKE_KICK.meleeHit);
    this._floater(t.x, (t.y || 0) + 2.4, t.z, amount, false, head);
    this._bloodDrop(t.x, (t.y || 0) + 1.3, t.z);
    const heal = C.lifestealHeal(wpn, amount);
    if (heal > 0 && !this.dead) this.f = { ...this.f, hp: Math.min(this.f.maxHp, this.f.hp + heal) };
  }

  /** V_51: a friend's hit on us. Checked here (range, PvP on, safe places) before it counts. */
  _remotePvp(fx) {
    const w = this.w;
    const rp = w.remotePlayers?.get(fx.id);
    const wpn = C.WEAPON_BY_ID[fx.w];
    const p = w.player;
    const r = pvpHit({
      fx, myId: w.mp?.myId, pvpOn: Boolean(w.mp?.pvp), weapon: wpn, reach: wpn ? C.reachOf(wpn) : 0,
      me: { x: p.x, y: p.y || 0, z: p.z, dead: this.dead, indoors: Boolean(w.activeDoorBuilding || w.cinemaOpen) },
      shooter: rp ? { x: rp.tx ?? rp.x, y: rp.ty ?? rp.y ?? 0, z: rp.tz ?? rp.z, dead: Boolean(rp.dead), indoors: Boolean(rp.interiorId) } : null,
    });
    this.lastPvpCheck = r;
    if (!r.ok) return false;
    this._lastPvp = { by: fx.id, at: w.elapsed || 0 };
    this.stats.pvpTaken = (this.stats.pvpTaken || 0) + 1;
    this.damagePlayer(r.dmg, wpn.attrs, wpn);
    return true;
  }

  _alarmNear(o, radius) {
    this.w.festival?.people.scare(o, radius); // V_113
    this.w.tet?.people.scare(o, radius);
    for (const npc of this.w.npcs) {
      const cs = npc.cs;
      if (!cs || npc.dead || cs.temper !== 'flee') continue;
      if (Math.abs(npc.x - o.x) < radius && Math.abs(npc.z - o.z) < radius) cs.fleeT = Math.max(cs.fleeT, R.npcFleeS * 0.6);
    }
  }

  damagePlayer(dmg, attrs = [], weapon = null) {
    if (this.dead || this.w.activeDoorBuilding || this.w.cinemaOpen || this.w.comfort?.calm) return; // V_78: calm: nothing hurts
    // V_26: in a car the car takes the hits (its engine, then fire, then the blast).
    if (this.w.inCar) { this.w.wrecks?.damageCar(this.w.inCar, dmg * 0.8); return; }
    const r = C.applyDamage(this.f, Math.max(1, Math.round(dmg)), attrs, weapon);
    this.f = r.f;
    this.stats.playerHits++;
    this.hurtT = 0.35;
    this.w.shake?.(SHAKE_KICK.hurt);
    audio.play('hurt');
    if (r.killed) this._playerDie();
  }

  /** V_26: an explosion hurts the player wherever they are (even a car they sit in); rooms stay safe. */
  hurtPlayer(dmg) {
    if (this.dead || this.w.party?.on || this.w.activeDoorBuilding || this.w.cinemaOpen || this.w.comfort?.calm || !(dmg > 0)) return;
    const r = C.applyDamage(this.f, Math.max(1, Math.round(dmg)), [], null);
    this.f = r.f;
    this.stats.playerHits++;
    this.hurtT = 0.5;
    audio.play('hurt');
    if (r.killed) this._playerDie();
  }

  /** V_26: a vehicle blast hurts NPCs around it; stars only when the player caused it. */
  blastNpcs(c, dmg, radius, byPlayer = false) {
    const boom = { id: 'car-blast', attrs: ['burning', 'knockback'], radius };
    for (const { t, falloff } of C.areaHits(c, this._targets(), radius)) {
      const yaw = Math.atan2(t.x - c.x, t.z - c.z);
      if (byPlayer) { this._hitNpc(t, dmg * falloff, boom, yaw); continue; }
      const cs = t.cs;
      if (!cs) continue;
      // V_57 (guest): my car's blast still hurts the host's NPCs: the host applies it.
      if (this.w._isGuest?.()) {
        if (!t.isPeer) this.w.mp?.sendNpcDmg?.({ i: t.index, n: Math.max(1, Math.round(dmg * falloff)), w: null, head: false });
        continue;
      }
      const r = C.applyDamage(cs.f, Math.max(1, Math.round(dmg * falloff)), boom.attrs, boom);
      cs.f = r.f;
      cs.barT = R.npcBarS;
      if (cs.temper === 'flee' || cs.temper === 'fists') cs.fleeT = R.npcFleeS;
      this._drawBar(t);
      t.vy = Math.max(t.vy || 0, 4.5);
      if (r.killed) this._npcDie(t);
    }
  }

  /** V_26: co-op. Friends see shots, hits, explosions and deaths (visuals only, each screen keeps its NPCs). */
  _sendFx(fx) {
    const mp = this.w.mp;
    if (!mp?.connected || !mp.sendFx) return;
    const now = (this.w.elapsed || 0);
    const r = C_FX.fxAllow(this._fxBucket, now);
    this._fxBucket = r.bucket;
    if (r.ok) mp.sendFx(fx);
  }

  /** A peer's combat effect: draw it here. */
  remoteFx(fx, peer = null) {
    if (fx?.k === 'pvp') { this._remotePvp(fx); return; }
    if (!fx || this.w.activeDoorBuilding) return;
    const p = this.w.player;
    const far = Math.hypot(fx.x - p.x, fx.z - p.z);
    if (far > 160) return;
    if (fx.k === 'shot') {
      this._tracer({ x: fx.x, y: fx.y, z: fx.z }, { x: fx.x2, y: fx.y2, z: fx.z2 }, '#ffe9a3');
      if (far < 60) { audio.play('shot'); this.w.hear('shot', fx); }
    } else if (fx.k === 'hit') {
      this._bloodDrop(fx.x, fx.y, fx.z);
      this._floater(fx.x, fx.y + 0.8, fx.z, fx.n, false);
    } else if (fx.k === 'boom') {
      this.w.wrecks?.blastFx({ x: fx.x, y: fx.y, z: fx.z }, fx.r, { sound: far < 90 });
    } else if (fx.k === 'carboom') {
      this.w.wrecks?.remoteCarBoom(fx, far < 110);
    } else if (fx.k === 'die') {
      this._deathPuff(fx.x, fx.y, fx.z);
      const mp = this.w.mp;
      const killer = fx.by ? (fx.by === mp?.myId ? 'me' : (this.w.remotePlayers?.get(fx.by)?.name || 'Bạn chơi')) : null;
      if (killer === 'me') { this.stats.pvpKills = (this.stats.pvpKills || 0) + 1; audio.play('killDing'); this.w.cb.onToast?.(`🎯 Bạn đã hạ ${peer || 'bạn chơi'}!`); }
      else if (killer && peer) this.w.cb.onToast?.(`⚔️ ${killer} đã hạ ${peer}.`);
      else if (peer) this.w.cb.onToast?.(`💀 ${peer} vừa gục. Sẽ hồi sinh ở điểm xuất phát.`);
    }
  }

  // ---- NPC behaviour ----

  /** From the world's NPC loop: true when combat moves this NPC this frame (fighting, fleeing, dead). */
  ownsNpc(npc, dt) {
    dt = Math.max(0, dt || 0);
    const cs = npc.cs;
    if (!cs) return false;
    if (npc.dead) return true;
    const w = this.w;
    // V_58 (host): police go after the nearest wanted player, a friend included.
    if (npc.job === 'police' && !cs.foeId && w.mp?.connected && w.mp.isHost) {
      const t = wantedTarget(w._worldPlayers(), npc);
      if (t && !t.me && Math.hypot(t.x - npc.x, t.z - npc.z) < 60) cs.foeId = t.id;
    }
    // V_57 (host): an NPC a friend hit fights that friend (their screen takes the blows), else me.
    const foeId = cs.foeId ? npcFoe(cs.foeId, this._foes(), { from: npc }) : null;
    if (cs.foeId && !foeId) cs.foeId = null;
    const rp = foeId ? w.remotePlayers.get(foeId) : null;
    const p = rp ? { x: rp.x, y: rp.y || 0, z: rp.z } : (w.inCar || w.player); // V_59: a car's spot, not the seat left behind
    const dist = Math.hypot(p.x - npc.x, p.z - npc.z);
    const playerHere = rp ? true : !this.dead && !w.activeDoorBuilding && !w.inCar && !w.ridingCar;
    let intent = C.npcCombatIntent({ temperament: cs.temper, aggro: cs.aggro, dist, stars: rp ? rp.stars || 0 : w.wanted?.stars || 0, fleeT: cs.fleeT });
    // V_59: an officer shoots at a wanted player's car that comes close.
    const atCar = !rp && npc.job === 'police' && Boolean(w.inCar) && !this.dead && !w.activeDoorBuilding
      && dist < POLICE_RESPONSE.officerCarRange && policeMayFire({ stars: w.wanted?.stars || 0, inCar: true });
    if (atCar) intent = 'shoot';
    else if (!playerHere && intent !== 'flee') intent = 'calm';
    if (!rp && w.comfort?.calm && intent !== 'flee') intent = 'calm'; // V_78: nobody hits back
    cs.intent = intent; // V_57: guests draw it from the rows
    if (intent === 'calm' && cs.f.stun <= 0) { this._endFlinch(npc); return false; }
    const mul = C.moveMul(cs.f);
    const face = Math.atan2(p.x - npc.x, p.z - npc.z);
    let speed = 0;
    if (cs.f.stun > 0) {
      npc.yaw += Math.sin(w.elapsed * 20) * 0.05;
    } else if (intent === 'flee') {
      npc.yaw = lerpAngle(npc.yaw, face + Math.PI, Math.min(1, dt * 6));
      speed = R.npcFleeSpeed * mul;
    } else if (intent === 'chase') {
      npc.yaw = lerpAngle(npc.yaw, face, Math.min(1, dt * 8));
      speed = R.npcChaseSpeed * mul;
    } else {
      npc.yaw = lerpAngle(npc.yaw, face, Math.min(1, dt * 10));
      if (intent === 'shoot' && dist > 12) speed = R.npcChaseSpeed * 0.5 * mul;
      cs.atkCd -= dt;
      if (cs.atkCd <= 0) {
        if (intent === 'punch') {
          cs.atkCd = 1 / R.npcFistRate;
          cs.punchT = 0.22;
          audio.play('punch');
          if (Math.abs((p.y || 0) - (npc.y || 0)) <= 1.8) { // V_51: fists only reach the same level
            if (rp) w.mp?.sendNpcAtk?.(foeId, { i: npc.index, n: R.npcFistDmg, kind: 'punch', hit: true });
            else this.damagePlayer(R.npcFistDmg);
          }
        } else {
          cs.atkCd = 1 / R.npcGunRate;
          this._npcShoot(npc, dist, rp ? { id: foeId, at: p } : null);
        }
      }
    }
    npc.netMoving = speed > 0;
    if (speed > 0) {
      const col = resolveBuildingCollisions(npc.x + Math.sin(npc.yaw) * speed * dt, npc.z + Math.cos(npc.yaw) * speed * dt, 0.6, BUILDINGS, 0, { solidEnterable: true });
      npc.x = col.x; npc.z = col.z;
      if (col.hit) npc.yaw += 0.9;
    }
    stepNpcHop(npc, dt);
    stepNpcBubble(npc, dt);
    // pose
    npc.walkPhase += dt * (speed > 0 ? 12 : 3);
    const m = npc.mesh;
    m.root.position.set(npc.x, npc.y, npc.z);
    m.root.rotation.y = npc.yaw;
    // V_39: a hit rocks the body back for a moment (flinchT counts down from flinchS).
    cs.flinchT = Math.max(0, (cs.flinchT || 0) - dt);
    m.root.rotation.x = -C.flinchLean(cs.flinchT);
    const swing = speed > 0 ? Math.sin(npc.walkPhase) * 0.8 : 0;
    m.legL.rotation.x = swing;
    m.legR.rotation.x = -swing;
    if (intent === 'flee') {
      m.armL.rotation.x = -2.6 + Math.sin(npc.walkPhase * 1.3) * 0.4;
      m.armR.rotation.x = -2.6 - Math.sin(npc.walkPhase * 1.3) * 0.4;
    } else if (intent === 'shoot' || intent === 'shoot-back') {
      this._npcGun(npc);
      m.armR.rotation.x = -1.5;
      m.armL.rotation.x = -swing * 0.5;
    } else {
      const jab = (cs.punchT || 0) > 0 ? -1.6 : -0.6;
      cs.punchT = Math.max(0, (cs.punchT || 0) - dt);
      m.armR.rotation.x = jab;
      m.armL.rotation.x = -0.9;
    }
    if (cs.temper === 'flee' && intent === 'flee' && Math.random() < dt * 0.4) w._showNpcBubble?.(npc, 'Á á á!');
    return true;
  }

  /** V_39: a flinch must not outlive combat's hold on the NPC (the world loop never resets the lean). */
  _endFlinch(npc) {
    npc.cs.flinchT = 0;
    if (npc.mesh.root.rotation.x) npc.mesh.root.rotation.x = 0;
  }

  _npcGun(npc) {
    if (npc.cs.gun) return;
    const g = buildGun(C.WEAPON_BY_ID['pocket-pistol']);
    g.rotation.x = Math.PI / 2;
    g.position.set(0, -0.36, 0);
    npc.mesh.armR.add(g);
    npc.cs.gun = g;
  }

  _npcShoot(npc, dist, remote = null) {
    const p = remote ? remote.at : (this.w.inCar || this.w.player);
    const from = { x: npc.x + Math.sin(npc.yaw) * 0.6, y: (npc.y || 0) + 1.25, z: npc.z + Math.cos(npc.yaw) * 0.6 };
    // V_51: walls and roofs stop NPC bullets too: no shot without a clear line.
    if (!A.lineOfSight(from, { x: p.x, y: (p.y || 0) + 1.2, z: p.z }, this.grid)) return;
    const hit = Math.random() < Math.max(0.25, Math.min(0.85, 0.9 - dist / 35));
    const miss = hit ? 0 : 0.8;
    this._tracer(from, { x: p.x + miss, y: (p.y || 0) + 1.2, z: p.z - miss }, '#ffd0a0');
    audio.play('shot');
    this.w.hear('shot', from);
    // V_57: a friend's screen draws the shot and takes the hit.
    if (remote) this.w.mp?.sendNpcAtk?.(remote.id, { i: npc.index, n: R.npcGunDmg, kind: 'shot', hit });
    else if (hit && this.w.inCar) this.w.wrecks?.damageCar(this.w.inCar, C_FX.POLICE_FIRE.dmgCar); // V_59: the car takes it
    else if (hit) this.damagePlayer(R.npcGunDmg);
  }

  /** V_57: the friends an NPC can fight, as npcFoe reads them. */
  _foes() {
    const out = new Map();
    for (const [id, rp] of this.w.remotePlayers || []) {
      out.set(id, { x: rp.x, z: rp.z, dead: Boolean(rp.dead), inCar: Boolean(rp.inCarId), indoors: Boolean(rp.interiorId) });
    }
    return out;
  }

  /** V_57 (guest): an NPC of the host's attacked me. My own copy of it says where from. */
  npcAttackedMe(d) {
    const npc = this.w.npcs[d.i];
    if (!npc || npc.dead) return;
    const p = this.w.player;
    const dist = Math.hypot(npc.x - p.x, npc.z - p.z);
    if (d.kind === 'punch') {
      if (dist > 4) return; // too far on this screen: no punch lands
      npc.cs && (npc.cs.punchT = 0.22);
      audio.play('punch');
      this.damagePlayer(d.n);
      return;
    }
    if (dist > 70) return;
    const from = { x: npc.x + Math.sin(npc.yaw) * 0.6, y: (npc.y || 0) + 1.25, z: npc.z + Math.cos(npc.yaw) * 0.6 };
    const miss = d.hit ? 0 : 0.8;
    this._tracer(from, { x: p.x + miss, y: (p.y || 0) + 1.2, z: p.z - miss }, '#ffd0a0');
    audio.play('shot');
    this.w.hear('shot', from);
    if (d.hit) this.damagePlayer(d.n);
  }

  /** V_57 (host): a friend hit one of my NPCs. Same rules as my own hits, without my score or stars. */
  remoteNpcHit(d, pid) {
    const npc = this.w.npcs[d.i];
    const cs = npc?.cs;
    if (!cs || npc.dead || npc.seatedCarId) return;
    const wpn = C.WEAPON_BY_ID[d.w] || { id: 'blast', attrs: [], mode: 'blast' };
    const r = C.applyDamage(cs.f, Math.max(1, Math.round(d.n)), wpn.attrs, wpn);
    cs.f = r.f;
    cs.barT = R.npcBarS;
    cs.aggro = R.npcAggroS;
    cs.foeId = pid;
    if (cs.temper === 'flee') cs.fleeT = R.npcFleeS;
    cs.flinchT = C.COMBAT_RULES.flinchS;
    this._drawBar(npc);
    if (Math.random() < 0.5) this._bloodDrop(npc.x, (npc.y || 0) + 1.3, npc.z);
    if (r.killed) this._npcDie(npc, { count: false });
  }

  /** V_57 (guest): the host says this NPC is down. */
  netDie(npc) {
    if (npc.dead) return;
    this._npcDie(npc, { count: false });
  }

  /** V_57 (guest): the host brought this NPC back (the crowd keeper picked the spot). */
  netRespawn(npc, row) {
    if (!npc.dead) return;
    this._npcRespawn(npc, { x: row.x, z: row.z, walk: null });
  }

  _stepNpcTimers(dt) {
    const p = this.w.player;
    this.keeperT = Math.max(0, (this.keeperT || 0) - dt); // V_57: the crowd keeper's next comeback
    const guest = this.w._isGuest?.();
    for (const npc of this.w.npcs) {
      const cs = npc.cs;
      if (!cs) continue;
      if (npc.dead) { this._stepNpcDeath(npc, dt); continue; }
      if (cs.aggro > 0) cs.aggro = Math.max(0, cs.aggro - dt);
      if (cs.fleeT > 0) cs.fleeT = Math.max(0, cs.fleeT - dt);
      if (cs.barT > 0) {
        cs.barT -= dt;
        if (cs.bar) cs.bar.visible = cs.barT > 0;
      }
      const f = cs.f;
      if (guest) continue; // V_57: the host ticks bleed, burn and poison; its rows bring the hp
      if (f.bleed > 0 || f.burn > 0 || f.poison > 0 || f.stun > 0 || f.slow > 0) {
        const s = C.stepFighter(f, dt, { regen: false });
        cs.f = s.f;
        if (s.dot > 0) {
          this._drawBar(npc);
          if (Math.random() < dt * 5) {
            if (f.poison > 0) this.w._spawnPuff?.(npc.x, (npc.y || 0) + 1.4, npc.z, { color: '#7cff6b', vy: 0.8, scale: 0.3, life: 0.5 });
            else if (f.burn > 0) this.w._spawnPuff?.(npc.x, (npc.y || 0) + 1.4, npc.z, { color: '#ff944d', vy: 1.2, scale: 0.3, life: 0.4 });
            else this._bloodDrop(npc.x, (npc.y || 0) + 1.2, npc.z);
          }
        }
        if (s.killed) this._npcDie(npc);
      }
    }
    void p;
  }

  _npcDie(npc, { count = true } = {}) {
    const cs = npc.cs;
    npc.dead = true;
    npc.crossing = false;
    cs.puffed = false;
    cs.respawnT = CROWD.respawnS; // V_57: the crowd keeper brings people back sooner
    cs.aggro = 0;
    cs.fleeT = 0;
    this._endFlinch(npc);
    if (cs.bar) cs.bar.visible = false;
    if (count) this.stats.kills++;
    audio.play('thud');
    if (npc.bubble) { npc.mesh.root.remove(npc.bubble); npc.bubble = null; }
    this._ashify(npc.mesh.root, cs);
  }

  _stepNpcDeath(npc, dt) {
    const cs = npc.cs;
    cs.f = { ...cs.f, deathT: cs.f.deathT + dt };
    const pose = C.deathPose(cs.f.deathT);
    const root = npc.mesh.root;
    if (!cs.puffed) {
      root.scale.set(pose.scaleXZ, pose.scaleY, pose.scaleXZ);
      root.rotation.z = pose.tilt;
      this._tintAsh(cs, pose);
      if (pose.puff) {
        cs.puffed = true;
        this._deathPuff(npc.x, npc.y || 0, npc.z);
        root.visible = false;
      }
      return;
    }
    root.visible = false;
    if (this.w._isGuest?.()) return; // V_57: the host's keeper brings them back (netRespawn)
    cs.respawnT -= dt;
    // V_57 crowd keeper: one person back every CROWD.respawnS, 60 m+ from every player, out of view.
    if (cs.respawnT > 0 || this.keeperT > 0) return;
    const spot = this.w.crowdSpotFor ? this.w.crowdSpotFor(npc) : { x: npc.homeX, z: npc.homeZ, walk: npc.walk };
    if (!spot) return;
    this.keeperT = CROWD.respawnS;
    this._npcRespawn(npc, spot);
  }

  _npcRespawn(npc, spot = { x: npc.homeX, z: npc.homeZ, walk: npc.walk }) {
    const cs = npc.cs;
    this._unashify(npc.mesh.root, cs);
    npc.mesh.root.scale.set(1, 1, 1);
    npc.mesh.root.rotation.z = 0;
    npc.x = spot.x; npc.z = spot.z; npc.y = 0; npc.vy = 0;
    if (spot.walk) npc.walk = spot.walk;
    npc.crossing = false;
    npc.mesh.root.position.set(npc.x, 0, npc.z);
    npc.dead = false;
    cs.f = C.newFighter(cs.f.maxHp);
    cs.puffed = false;
    cs.hitByPlayer = false;
    if (cs.gun) { cs.gun.parent?.remove(cs.gun); cs.gun = null; }
    npc.mesh.root.visible = true;
  }

  // ---- aim glow (V_55) ----

  /** The red copy of a material: emissive red for lit ones, a red tint for flat ones, red ink lines. */
  _glowMat(m) {
    if (!m) return m;
    if (m.isLineBasicMaterial) return GLOW_LINE;
    let g = this._glowMats.get(m);
    if (!g) {
      g = m.clone();
      if (g.emissive) { g.emissive.copy(GLOW_RED); g.emissiveIntensity = C.glowLevel(0); }
      else if (g.color) g.color.lerp(GLOW_RED, C.AIM_GLOW.tint);
      g.userData = { ...g.userData, glow: true, shared: true };
      this._glowMats.set(m, g);
    }
    return g;
  }

  /** Make `root` the one glowing body (null: none). Restores the last body's own materials. */
  _setGlow(root) {
    if ((this._glow?.root || null) === root) return;
    if (this._glow) for (const [o, m] of this._glow.saved) o.material = m;
    this._glow = null;
    if (!root) return;
    const saved = [];
    root.traverse((o) => {
      if (!o.material || o.isSprite || o.userData?.noGlow) return;
      saved.push([o, o.material]);
      o.material = Array.isArray(o.material) ? o.material.map((m) => this._glowMat(m)) : this._glowMat(o.material);
    });
    this._glow = { root, saved, level: -1 };
  }

  _glowLevel(v) {
    if (this._glow.level === v) return;
    this._glow.level = v;
    for (const [o] of this._glow.saved) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m?.emissive && m.userData?.glow) m.emissiveIntensity = v;
    }
  }

  // ---- death look ----

  _ashify(root, holder) {
    if (this._glow?.root === root) this._setGlow(null); // never save the red copies as its own look
    const mat = new THREE.MeshToonMaterial({ color: ASH_GREY.clone() });
    const saved = [];
    root.traverse((o) => {
      if (o.isMesh && !o.isLine && !o.isSprite) { saved.push([o, o.material]); o.material = mat; }
    });
    holder.ash = mat;
    holder.saved = saved;
  }

  _tintAsh(holder, pose) {
    if (!holder.ash) return;
    holder.ash.color.copy(ASH_GREY).lerp(ASH_BLACK, pose.dark);
  }

  _unashify(root, holder) {
    for (const [o, m] of holder.saved || []) o.material = m;
    holder.ash?.dispose();
    holder.ash = null;
    holder.saved = null;
  }

  _deathPuff(x, y, z) {
    audio.play('poof');
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      this.w._spawnPuff?.(x + Math.sin(a) * 0.3, y + 0.3, z + Math.cos(a) * 0.3, { color: k % 2 ? '#5a5652' : '#8a8580', vx: Math.sin(a) * 1.2, vy: 1.4, vz: Math.cos(a) * 1.2, scale: 0.9, life: 0.8 });
    }
  }

  _playerDie() {
    const w = this.w;
    this.dead = true;
    this.deadT = 0;
    this.trigger = false;
    this.stats.deaths++;
    this.f = { ...this.f, hp: 0, dead: true, deathT: 0, bleed: 0, burn: 0 };
    if (w.fishingState?.phase !== 'idle') w.cancelFishing?.({ silent: true }); // V_121
    this._playerAsh = {};
    this._ashify(w.playerMesh.root, this._playerAsh);
    audio.play('thud');
    // V_51: a friend who hit us in the last few seconds gets the knock-out.
    const by = pvpKiller(this._lastPvp, w.elapsed || 0);
    this._lastPvp = null;
    const byName = by ? (w.remotePlayers?.get(by)?.name || 'Bạn chơi') : null;
    w.cb.onToast?.(byName ? `💀 ${byName} đã hạ bạn!` : '💀 Bạn gục ngã rồi...');
    this._sendFx(by ? { k: 'die', x: w.player.x, y: (w.player.y || 0) + 0.8, z: w.player.z, by } : { k: 'die', x: w.player.x, y: (w.player.y || 0) + 0.8, z: w.player.z });
  }

  _stepDeath(dt) {
    const w = this.w;
    this.deadT += dt;
    const pose = C.deathPose(this.deadT);
    const root = w.playerMesh.root;
    if (!this._playerAsh.puffed) {
      root.scale.set(pose.scaleXZ, pose.scaleY, pose.scaleXZ);
      root.rotation.z = pose.tilt;
      this._tintAsh(this._playerAsh, pose);
      if (pose.puff) {
        this._playerAsh.puffed = true;
        this._deathPuff(w.player.x, w.player.y || 0, w.player.z);
        root.visible = false;
      }
    }
    if (this.deadT >= R.deathS + 1.4) this._respawn();
  }

  _respawn() {
    const w = this.w;
    const pen = C.respawnPenalty(w.cash);
    w.cash = pen.cash;
    saveJSON('w3d-cash', w.cash);
    w.wanted = { stars: 0, timer: 0 };
    // V_31: leave the car, seat, ride or room first, or the player came back sitting where they died.
    w.leaveAllPlaces?.();
    this._unashify(w.playerMesh.root, this._playerAsh);
    this._playerAsh = null;
    const root = w.playerMesh.root;
    root.scale.set(1, 1, 1);
    root.rotation.z = 0;
    root.visible = w.cameraMode !== 'firstperson';
    w.player.x = C.SPAWN_POINT.x;
    w.player.z = C.SPAWN_POINT.z;
    w.player.y = 0;
    w.player.vy = 0;
    w.player.yaw = C.SPAWN_POINT.yaw;
    this.f = C.newFighter();
    this._applyGear(true);
    this.st = { ...this.st, v: this.st.max, exhausted: false };
    this.dead = false;
    for (const npc of w.npcs) if (npc.cs) { npc.cs.aggro = 0; }
    w._snapCamera?.();
    w.cb.onToast?.(pen.lose > 0 ? `🏥 Hồi sinh ở Điểm Hồi Sinh. Viện phí 💵 ${pen.lose}.` : '🏥 Hồi sinh ở Điểm Hồi Sinh.');
    w._emitHud?.();
  }

  // ---- visuals ----

  _poseArms() {
    if (this.dead || this.blocked || C.handsEmpty(this.lo)) return;
    const m = this.w.playerMesh;
    if (!m?.armR) return;
    const wpn = C.activeWeapon(this.lo);
    if (wpn.mode === 'melee') {
      if (this.punchT > 0) {
        m.armR.rotation.x = wpn.id === 'punch' ? -1.65 : -2.6 + (0.22 - this.punchT) * 9;
        m.armL.rotation.x = -0.6;
      }
      return;
    }
    if (this.aimT > 0 || this.trigger) {
      m.armR.rotation.x = -1.5;
      if (wpn.cat === 'primary' || wpn.cat === 'heavy' || wpn.cat === 'sniper') m.armL.rotation.x = -1.3;
    }
  }

  /** V_25: the worn armor piece shows as a vest over the torso, in its colours. */
  _syncVest() {
    const pm = this.w.playerMesh;
    if (!pm?.torso) return;
    const want = this.gear.worn || null;
    if (this.vestFor === want && this.vestMesh?.parent === pm.torso) return;
    if (this.vestMesh) {
      this.vestMesh.parent?.remove(this.vestMesh);
      // V_62: its boxes and the plate's material are its own: free them (crayon materials are shared).
      this.vestMesh.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.material && !o.material.userData?.shared) o.material.dispose();
      });
      this.vestMesh = null;
    }
    this.vestFor = want;
    const a = G.ARMOR_BY_ID[want];
    if (!a) return;
    const p = pm.torso.geometry?.parameters || { width: 0.7, height: 0.95, depth: 0.52 };
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(p.width * 1.08, p.height * 0.78, p.depth * 1.12), crayonMat(a.colors[0], 7));
    shell.position.y = p.height * 0.06;
    const band = new THREE.Mesh(new THREE.BoxGeometry(p.width * 1.1, p.height * 0.14, p.depth * 1.14), crayonMat(a.colors[1], 7));
    band.position.y = -p.height * 0.18;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(p.width * 0.42, p.height * 0.3, 0.04), new THREE.MeshBasicMaterial({ color: a.colors[1] }));
    plate.position.set(0, p.height * 0.14, p.depth * 0.58);
    g.add(shell, band, plate);
    g.userData.vest = want;
    pm.torso.add(g);
    this.vestMesh = g;
  }

  _buildArmorSeller() {
    const { x, z, yaw } = this._vendorSpot('armor');
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const box = (sx, sy, sz, c, px, py, pz, basic = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), basic ? new THREE.MeshBasicMaterial({ color: c }) : crayonMat(c, 7));
      m.position.set(px, py, pz);
      m.castShadow = !basic;
      g.add(m);
      return m;
    };
    box(2.4, 1.0, 0.8, '#2b2f36', 0, 0.5, 0.95);            // counter
    box(2.4, 0.08, 0.8, '#ff4fd8', 0, 1.04, 0.95, true);     // neon edge
    box(2.8, 0.14, 2.0, '#ff9ebb', 0, 2.8, 0.3);             // roof
    box(2.6, 0.08, 0.08, '#ffe14d', 0, 2.68, 1.32, true);    // neon strip
    for (const sx of [-1.25, 1.25]) box(0.12, 2.75, 0.12, '#1c1b40', sx, 1.37, 1.2);
    // three vests on a rail behind the seller, in the colours of real pieces
    G.ARMOR_PIECES.filter((a) => !a.police).slice(-3).forEach((a, i) => {
      box(0.55, 0.62, 0.18, a.colors[0], -0.9 + i * 0.9, 1.95, -0.55);
      box(0.56, 0.1, 0.19, a.colors[1], -0.9 + i * 0.9, 1.78, -0.55);
    });
    box(2.4, 0.05, 0.05, '#55606b', 0, 2.3, -0.55);
    const m = buildNpc3D('#ff4fd8', '#1c1b40', '#2b2f36', 993, { faceVariant: 2, skinTone: G.ARMOR_SELLER.skin });
    m.root.position.set(0, 0, 0.1);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.62), new THREE.MeshBasicMaterial({ color: '#4df5ff' }));
    band.position.set(0, 2.12, 0);
    m.root.add(band);
    g.add(m.root);
    this.w.exteriorGroup.add(g);
    return { kind: 'armor', x: x + Math.sin(yaw) * 1.7, z: z + Math.cos(yaw) * 1.7, group: g, mesh: m, lineI: 0 };
  }

  _syncGun() {
    const m = this.w.playerMesh;
    if (!m?.armR) return;
    const id = (this.blocked && !this.dead) || C.handsEmpty(this.lo) ? null : C.activeWeapon(this.lo).id;
    if (this.gunFor === id && this.gunMesh?.parent === m.armR) return;
    if (this.gunMesh) this.gunMesh.parent?.remove(this.gunMesh);
    this.gunMesh = null;
    this.gunFor = id;
    if (!id) return;
    const g = buildGun(C.WEAPON_BY_ID[id]);
    if (!g) return;
    g.rotation.x = Math.PI / 2;
    g.position.set(0, -0.82, 0.04);
    m.armR.add(g);
    this.gunMesh = g;
  }

  /** V_26: a friend's gun in their hand (only real weapon ids; fists and melee show nothing). */
  syncRemoteGear(rp, st) {
    const w = st.wpn ? C.WEAPON_BY_ID[st.wpn] : null;
    const id = w && w.mode !== 'melee' ? w.id : null;
    rp.dead = Boolean(st.dead);
    if (rp.gunId === id && (!id || rp.gun?.parent === rp.mesh.armR)) return;
    if (rp.gun) rp.gun.parent?.remove(rp.gun);
    rp.gun = null;
    rp.gunId = id;
    if (!id || !rp.mesh?.armR) return;
    const g = buildGun(w);
    if (!g) return;
    g.rotation.x = Math.PI / 2;
    g.position.set(0, -0.82, 0.04);
    rp.mesh.armR.add(g);
    rp.gun = g;
  }

  /**
   * V_31: tracers and bolts reuse lines from a pool. Fast guns used to build and free a GPU buffer
   * and a material for every shot (18+ a second).
   */
  _line(color, opacity) {
    let l = this._linePool?.pop();
    if (!l) { l = lineObj(color, opacity); this.group.add(l); }
    l.material.color.set(color);
    l.material.opacity = opacity;
    l.visible = true;
    return l;
  }

  _tracer(a, b, color) {
    const l = this._line(color, 0.95);
    setLine(l, [a, b]);
    this.fx.push({ obj: l, life: 0.07, max: 0.07 });
  }

  _bolt(a, b) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      const j = i === 0 || i === 5 ? 0 : 0.35;
      pts.push({ x: a.x + (b.x - a.x) * k + (Math.random() - 0.5) * j, y: a.y + (b.y - a.y) * k + (Math.random() - 0.5) * j, z: a.z + (b.z - a.z) * k + (Math.random() - 0.5) * j });
    }
    for (const c of ['#fffbd1', '#ffe14d']) {
      const l = this._line(c, 1);
      setLine(l, pts);
      this.fx.push({ obj: l, life: 0.18, max: 0.18 });
    }
  }

  _bloodDrop(x, y, z) {
    this.w._spawnPuff?.(x, y, z, { color: '#c0262d', vx: (Math.random() - 0.5) * 1.6, vy: 1.2, vz: (Math.random() - 0.5) * 1.6, scale: 0.28, life: 0.45 });
  }

  _stepFx(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const e = this.fx[i];
      e.life -= dt;
      e.obj.material.opacity = Math.max(0, e.life / e.max);
      if (e.life <= 0) {
        this.fx.splice(i, 1);
        const pool = (this._linePool ||= []);
        if (pool.length < LINE_POOL_MAX) { e.obj.visible = false; pool.push(e.obj); continue; }
        this.group.remove(e.obj);
        e.obj.geometry.dispose();
        e.obj.material.dispose();
      }
    }
  }

  _drawBar(npc) {
    const cs = npc.cs;
    if (!cs.bar) {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 10;
      const tex = new THREE.CanvasTexture(cv);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
      sp.scale.set(1.3, 0.2, 1);
      sp.position.y = 2.75;
      sp.renderOrder = 9;
      npc.mesh.root.add(sp);
      cs.bar = sp;
      cs.barCv = cv;
    }
    const k = Math.max(0, cs.f.hp / cs.f.maxHp);
    cs.bar.visible = cs.barT > 0;
    // V_31: redraw and re-upload only when the bar's 60 px fill changes. Bleeding or burning NPCs
    // used to upload a new texture every frame.
    const w60 = Math.round(60 * k);
    const band = k > 0.5 ? '#5ad16a' : k > 0.25 ? '#ffc93d' : '#ff4d4d';
    if (cs.barW === w60 && cs.barBand === band) return;
    cs.barW = w60;
    cs.barBand = band;
    const ctx = cs.barCv.getContext('2d');
    ctx.clearRect(0, 0, 64, 10);
    ctx.fillStyle = 'rgba(20,20,24,0.8)';
    ctx.fillRect(0, 0, 64, 10);
    ctx.fillStyle = band;
    ctx.fillRect(2, 2, w60, 6);
    cs.bar.material.map.needsUpdate = true;
  }

  _floater(x, y, z, amount, kill, head = false) {
    if (!this.layer) return;
    if (this.floaters.length > 18) { const old = this.floaters.shift(); old.el.remove(); }
    const el = document.createElement('span');
    el.className = `w3d-dmg${kill ? ' kill' : ''}${head ? ' head' : ''}`;
    el.textContent = kill ? `💀 ${amount}` : String(amount);
    this.layer.append(el);
    this.floaters.push({ el, x, y, z, t: 0 });
  }

  _project(x, y, z) {
    const cam = this.w.camera;
    PROJ.set(x, y, z).project(cam);
    if (PROJ.z > 1) return null;
    const cv = this.w.canvas;
    return { x: (PROJ.x + 1) * 0.5 * cv.clientWidth, y: (1 - PROJ.y) * 0.5 * cv.clientHeight };
  }

  _updateDom(dt = 1 / 60) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      const s = this._project(f.x, f.y + f.t * 1.4, f.z);
      if (!s || f.t > 0.85) { f.el.remove(); this.floaters.splice(i, 1); continue; }
      f.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%)`;
      f.el.style.opacity = String(Math.min(1, (0.85 - f.t) * 4));
    }
    // V_55: the aimed body glows red (brighter for a moment on a hit) instead of a ring over it.
    const t = this.aimTarget;
    const root = t && !t.dead && !this.blocked ? (t.mesh?.root || t.root || null) : null;
    this._setGlow(root);
    if (this._glow) this._glowLevel(C.glowLevel(this.hitMarkT));
    if (this.crosshair) {
      // V_51: centre crosshair while a weapon is in hand on foot (the scope draws its own).
      const w = this.w;
      const fair = w.range?.on ? w.range : null; // V_101: the cork gun borrows it
      const show = (fair || (!C.handsEmpty(this.lo) && !this.blocked && !this.scoped)) && Boolean(w.running ?? true);
      if (this.crosshair.hidden === show) {
        this.crosshair.hidden = !show;
        this.crosshair.parentElement?.classList.toggle('w3d-armed', show);
      }
      const on = show && (fair ? fair.over : this.onCrosshair && Boolean(this.aimTarget));
      if (this.crosshair.classList.contains('on') !== on) this.crosshair.classList.toggle('on', on);
      const head = on && this.aimHead; // V_54: gold on a head
      if (this.crosshair.classList.contains('head') !== head) this.crosshair.classList.toggle('head', head);
      // V_100: a hit turns the four lines into an X for a moment, a shot opens them.
      const mark = fair ? fair.mark : this.hitMarkT > 0 ? this.hitWas : '';
      if (mark !== this._markShown) { this._markShown = mark; this.crosshair.dataset.mark = mark; }
      const open = kickOpen(w._kick || 0);
      if (open !== this._openShown) { this._openShown = open; this.crosshair.style.setProperty('--open', `${open}px`); }
    }
  }

  /** What the HUD shows. */
  hud() {
    const wpn = C.activeWeapon(this.lo);
    const a = this.lo.ammo[wpn.id];
    return {
      hp: Math.round(this.f.hp), maxHp: this.f.maxHp, armor: Math.round(this.f.armor), maxArmor: this.armorMax,
      hearts: G.heartRow(this.f.hp, this.f.maxHp), vests: G.vestRow(this.f.armor), bolts: G.boltRow(this.st),
      blocked: this.blocked, stamina: Math.round(this.st.v), staminaMax: this.st.max, exhausted: this.st.exhausted, worn: this.gear.worn,
      weapon: C.handsEmpty(this.lo) ? null : wpn.id, weaponName: C.handsEmpty(this.lo) ? 'Tay không' : wpn.name, mode: wpn.mode, cat: wpn.cat,
      empty: C.handsEmpty(this.lo), mag: a && !C.handsEmpty(this.lo) ? a.mag : null, reserve: a && !C.handsEmpty(this.lo) ? a.reserve : null, reloading: this.reloadT > 0,
      charge: wpn.mode === 'charge' ? Math.min(1, this.holdT / (wpn.chargeS || 1)) : 0,
      adrenaline: C.isAdrenaline(this.f), bleeding: this.f.bleed > 0, hurt: this.hurtT > 0, dead: this.dead,
      slots: C.filledSlots(this.lo).map((c) => ({ cat: c, id: this.lo.slots[c], active: c === this.lo.active })),
      hotbar: C.CATEGORIES.map((c, i) => {
        const id = this.lo.slots[c];
        const sw = id ? C.WEAPON_BY_ID[id] : null;
        const am = id ? this.lo.ammo[id] : null;
        return { key: i + 1, cat: c, id: id || null, name: sw?.name || '', icon: sw ? gunIconUrl(sw, 2) : '', rarity: sw?.rarity || '', ammo: am ? am.mag + am.reserve : null, active: C.slotLit(this.lo, c) };
      }),
      nearVendor: Boolean(this.nearVendor()),
      scoped: this.scoped, scope: C.scopeZoom(wpn), zoom: this.scoped ? this.zoom : 0, scopeRange: C.scopeRange(wpn), rarity: wpn.rarity, icon: gunIconUrl(wpn, 3),
    };
  }
}
