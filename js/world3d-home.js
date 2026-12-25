// V_116: the player's homes at work: the room behind the door, moving furniture about, visits in co-op, the cat that moved
// in. Rules: world3d-home-logic.js. The page side: home-ui.js.
import * as THREE from '../vendor/three.module.min.js';
import * as audio from './audio.js?v=122';
import { getBlob, loadJSON, saveJSON } from './storage.js?v=122';
import { BUILDINGS, spendCash } from './world3d-logic.js?v=122';
import { ALBUM, albumPrintKey } from './world3d-album-logic.js?v=122';
import { getCollectionSummary } from './world3d-activities-logic.js?v=122';
import { starTotal } from './world3d-challenge-logic.js?v=122';
import { ENDINGS, hasEnding } from './world3d-story-logic.js?v=122';
import { buildPetCompanion3D } from './world3d-activities.js?v=122';
import { exitPose } from './world3d-city-logic.js?v=122';
import { doorLocked } from './world3d-police-logic.js?v=122';
import { ROOM } from './world3d-interior-logic.js?v=122';
import {
  HOME, HOMES, PIECES, STYLES, cellAt, cleanHomeBook, homeById, homeDo, homeLayout, homeOwner, homeSpotHud, homeSpots, homeTag, newHomeCat,
  packHomeBook, packHomeMsg, pieceById, stepHomeCat,
} from './world3d-home-logic.js?v=122';

const KEY = 'w3d-home';
const SEND_GAP_S = 2.2; // a friend's rate limit lets one through every 2 s
const FAR_M = 26; // from here on a bubble over a head is too small to read
const WHY = new Map([
  ['max', '🙈 Tầng này đủ món đó rồi!'], ['album', '📸 Chưa có ảnh nào trong album. Mở máy ảnh chụp một tấm đã nha!'],
  ['gifts', '🎁 Chưa có quà nào. Làm xong một chuyện của hàng xóm là có!'], ['same', '🙂 Đang như vậy rồi.'],
]);
const SOUNDS = new Map([['loa', 'boombox'], ['dan', 'ding'], ['be-ca', 'splash'], ['game', 'pickup'], ['cup', 'taskDone']]);
const DECOR = { type: 'decor' };

export class Home {
  constructor(world) {
    this.w = world;
    this.book = cleanHomeBook(loadJSON(KEY, null));
    this.friends = new Map(); // peer id -> Map(house id -> home)
    this.at = null; // whose home we are in: { id, owner: 'me' | peer id, home }
    this.edit = -1; // the chosen spot while the owner moves things about
    this.cat = null;
    this.catSpot = { type: 'cat', x: 0, z: 0, yaw: 0, y: 0 };
    this.dirty = false;
    this.since = 0; // since the last change
    this.sentAgo = SEND_GAP_S;
    this._prints = 0;
  }

  get mine() { return this.at?.owner === 'me'; }
  get tag() { return homeTag(this.w.mp?.myId); }

  // ---------- the door ----------

  /** Called on the way in: decides whose home is behind this door, if it is a home at all. */
  open(b) {
    this.at = null;
    if (!homeById(b.id)) return;
    const owner = homeOwner(b.id, { mine: this.book.homes, friends: this.friends, inside: this._inside(b.id) });
    if (owner) this.at = { id: b.id, owner, home: (owner === 'me' ? this.book.homes : this.friends.get(owner)).get(b.id) };
    if (this.at && owner !== 'me') this.w.note('homeVisits');
  }

  /** What the door says when you come in, or null for any other building. */
  hello(b) {
    if (this.at) return this.mine ? '🏡 Về tới nhà rồi!' : `🫖 Ghé ${this.name().replace('Nhà', 'nhà')} chơi!`;
    return this.sale(b.id) ? `🏡 Nhà này đang bán: 💵 ${homeById(b.id).price}. Lại quầy hỏi chủ nhà nha!` : null;
  }

  /** Whose homes behind this door have a friend in them now. */
  _inside(id) {
    const tags = new Map([[this.tag, 'me'], ...[...this.friends.keys()].map((pid) => [homeTag(pid), pid])]);
    const out = [];
    for (const rp of this.w.remotePlayers.values()) {
      const [room, tag] = String(rp.interiorId || '').split('~');
      if (tag && room.split('#')[0] === id && tags.has(tag)) out.push(tags.get(tag));
    }
    return out;
  }

  name(owner = this.at?.owner) { return owner === 'me' ? 'Nhà của bạn' : `Nhà của ${this.w.remotePlayers.get(owner)?.name || 'bạn chơi'}`; }

  /** The door's name in the prompt: whose home it is. */
  door(b) {
    if (!b || !homeById(b.id)) return b;
    const owner = homeOwner(b.id, { mine: this.book.homes, friends: this.friends, inside: this._inside(b.id) });
    return owner ? { ...b, label: this.name(owner).replace('Nhà', 'nhà') } : b;
  }

  /** The room of this floor, or null when the building is no home of anybody here. */
  room(b, floor) {
    if (this.at?.id !== b.id) return null;
    if (this.mine) this._count();
    const layout = homeLayout(b, this.at.home, floor, { lite: this.w._isMobile, edit: this.edit });
    return { layout, title: this.name().toUpperCase() };
  }

  /** Friends stand in the same room only when they are in the same person's home. */
  roomId(id) {
    if (!id || !this.at || id.split('#')[0] !== this.at.id) return id;
    const [b, floor = 1] = id.split('#');
    return `${b}#${floor}~${this.mine ? this.tag : homeTag(this.at.owner)}`;
  }

  /** The room stands: pictures on their easels, the cat by its house. */
  dressed(state) {
    this._dropCat();
    if (!this.at || state.layout.kind !== 'home' || !state.layout.pictures) return;
    if (this.mine) this._hang(state);
    const bed = state.layout.cat;
    if (!bed) return;
    const old = this._lastCat;
    this.cat = old && old.home === this.at.home && old.floor === state.layout.floor && Math.hypot(old.bedX - bed.x, old.bedZ - bed.z) < 0.01 ? old
      : Object.assign(newHomeCat(bed), { home: this.at.home, floor: state.layout.floor });
    this._lastCat = this.cat;
    this.cat.mesh = buildPetCompanion3D('cat');
    this.w.interiorGroup.add(this.cat.mesh);
    this.w.roomSpots.push(this.catSpot);
    this._poseCat();
  }

  _dropCat() {
    const mesh = this.cat?.mesh;
    this.cat = null;
    if (!mesh) return;
    mesh.parent?.remove(mesh);
    mesh.userData.disposeOwned?.();
  }

  left() {
    this._dropCat();
    this._lastCat = null;
    this.at = null;
    this.edit = -1;
  }

  /** Your own album pictures, from the small prints on this device. Friends see the frame and its name. */
  async _hang(state) {
    const turn = ++this._prints;
    for (const p of state.layout.pictures) {
      try {
        const blob = await getBlob(albumPrintKey(p.id));
        if (!blob) continue;
        const img = await createImageBitmap(blob, { imageOrientation: 'flipY' });
        if (turn !== this._prints || this.w.interiorState !== state) { img.close(); return; }
        const tex = new THREE.Texture(img);
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ map: tex }));
        mesh.position.set(p.x, p.y, p.z);
        mesh.rotation.y = p.rot;
        // the plane lies a hair in front of the frame, whichever way that looks
        mesh.position.x += Math.sin(p.rot) * 0.012;
        mesh.position.z += Math.cos(p.rot) * 0.012;
        state.group.add(mesh); // leaves with the room (disposeTransientGroup)
      } catch { /* a print this browser cannot read: the frame stays */ }
    }
  }

  // ---------- what the player owns ----------

  /** Fish and cups are counted again each time. */
  _count() {
    const n = new Map([['be-ca', getCollectionSummary(this.w.collection).fishCaughtSpecies || 0], ['cup', starTotal(this.w.challenges.best)]]);
    for (const h of this.book.homes.values()) for (const p of h.cells.values()) if (n.has(p.id)) p.v = Math.min(99, n.get(p.id));
  }

  _have() {
    const { album, stories } = this.w;
    return new Map([
      ['album', ALBUM.flatMap((e, i) => (album.done[e.id] ? [i] : []))],
      ['gifts', ENDINGS.flatMap((e, i) => (hasEnding(stories.book, e.id) ? [i] : []))],
    ]);
  }

  /** One wish of the home window (homeDo in the rules). True when it was done. */
  do(wish) {
    const w = this.w;
    const id = wish.id || this.at?.id;
    if (wish.act !== 'buy' && !this.mine) return false;
    const r = homeDo(this.book, { ...wish, id }, { cash: w.cash, have: this._have() });
    if (!r.ok) {
      w.cb.onToast?.(r.why === 'cash' ? `💸 Còn thiếu 💵 ${r.price - w.cash} nữa!` : WHY.get(r.why) || '🤔 Chỗ này chưa được.');
      audio.play('bonk');
      return false;
    }
    if (r.price) {
      w.cash = spendCash(w.cash, r.price).balance;
      saveJSON('w3d-cash', w.cash);
    }
    if (wish.act === 'move') this.edit = wish.to;
    this._count();
    saveJSON(KEY, packHomeBook(this.book));
    this.dirty = true;
    this.since = 0;
    w.note('homes', this.book.homes.size);
    w.note('homePieces', [...this.book.homes.values()].reduce((n, h) => n + h.cells.size, 0));
    if (wish.act === 'buy') {
      audio.play('goal');
      w.cb.onToast?.(`🔑 ${homeById(id).name} là của bạn rồi! Bấm "Sắp nhà" để bày đồ nha.`);
      if (w.activeDoorBuilding?.id === id && !this.at) this.at = { id, owner: 'me', home: this.book.homes.get(id) };
    } else audio.play(wish.act === 'away' ? 'pop' : wish.act === 'put' ? 'thud' : 'pop');
    this.refresh();
    return true;
  }

  /** The spot the window works on. -1 when it closes. */
  choose(cell) {
    const next = this.mine && cell >= 0 && cell < homeSpots(this.at.id) ? cell : -1;
    if (next === this.edit) return;
    this.edit = next;
    this.refresh();
  }

  /** Build the room again where we stand. */
  refresh() {
    const w = this.w;
    if (!this.at || w.activeDoorBuilding?.id !== this.at.id || w._doorBusy) return;
    if (w.roomSeat) w.standUp();
    if (w.timingGame) { w.timingGame = null; w.cb.onTimingGame?.(null); }
    w.rebuildRoom();
    w._emitHud();
  }

  /** Straight to your own door and in. */
  go(id) {
    const w = this.w;
    const b = BUILDINGS.find((x) => x.id === id);
    if (!b || !this.book.homes.has(id) || w._deadLock() || w.party.on) return false;
    if (w.activeDoorBuilding?.id === id && this.mine) return true;
    if (doorLocked(w.wanted?.stars)) { // no way out of a chase
      w.cb.onToast?.('🚨 Cảnh sát đang truy đuổi, chưa về nhà được! Cắt đuôi trước đã.');
      audio.play('bonk');
      return false;
    }
    w.getOff();
    const door = exitPose(b);
    w._teleportTo({ x: door.x, y: 0, z: door.z });
    w.player.yaw = door.yaw ?? 0;
    w.enterDoorBuilding(b);
    return true;
  }

  /** The other floor, with the plan still open. */
  async climb() {
    this.edit = -1;
    await this.w.changeFloor(this.w.roomFloor === 1 ? 2 : 1);
    this.begin();
  }

  /** The plan opens: the first free spot, else the first one. */
  begin() {
    if (!this.mine) return;
    const first = ((this.w.roomFloor || 1) - 1) * HOME.spots;
    const free = Array.from({ length: HOME.spots }, (_, i) => first + i).find((c) => !this.at.home.cells.has(c));
    this.choose(free ?? first);
  }

  /** Is this house for sale? (It has a price until it is yours.) */
  sale(id) { return homeById(id) && !this.book.homes.has(id) ? homeById(id) : null; }

  way(id) {
    const b = BUILDINGS.find((x) => x.id === id);
    if (b) this.w.setPin(exitPose(b));
  }

  // ---------- friends ----------

  heard(pid, homes) {
    this.friends.set(pid, homes);
    if (this.at?.owner !== pid || !homes.has(this.at.id)) return;
    this.at.home = homes.get(this.at.id);
    this.refresh();
  }

  /** A friend's state came in: somebody new, or a guest at your door. Runs 18 times a second for each friend. */
  saw(rp) {
    if (!rp.homeMet) { rp.homeMet = true; if (this.book.homes.size) { this.dirty = true; this.since = 0; } }
    if (rp.homeRoom === rp.interiorId) return;
    const was = this._mineIs(rp.homeRoom);
    rp.homeRoom = rp.interiorId;
    if (was || !this._mineIs(rp.interiorId)) return;
    this.w.note('homeGuests');
    this.w.cb.onToast?.(`🫖 ${rp.name || 'Bạn chơi'} ghé nhà bạn chơi!`);
    audio.play('ding');
  }

  _mineIs(room) { return Boolean(room) && room.endsWith(`~${this.tag}`); }

  gone(pid) { this.friends.delete(pid); }

  // ---------- F, and the prompt ----------

  /** With nothing nearer, the owner can move furniture from anywhere but the door mat. */
  spotFor(near, z) {
    if (near || !this.mine || z >= ROOM.exit.z - 1.5) return near;
    return DECOR;
  }

  hud(spot) { return spot && (spot === DECOR || spot.type === 'cat' || spot.type === 'use') ? homeSpotHud(spot) : null; }

  /** True when the spot was one of a home's. */
  use(spot) {
    const w = this.w;
    if (spot === DECOR) { w.cb.onHomeDecor?.(); return true; }
    if (spot.type !== 'use' && spot.type !== 'cat') return false;
    if (w.elapsed < (this._again || 0)) return true;
    this._again = w.elapsed + 1.2;
    if (spot.type === 'cat') {
      w.note('homeCat');
      audio.play('petHappy');
      w._showLocalBubble('😻');
      w.fireConfetti({ x: this.cat.x, y: 0.8, z: this.cat.z }, false, w.interiorGroup);
      if (this.cat.phase === 'nap') this.cat.t = 0;
      return true;
    }
    const p = pieceById(spot.act);
    const v = this.at?.home.cells.get(spot.cell)?.v ?? 0;
    audio.play(SOUNDS.get(p.id) || 'pop');
    w._showLocalBubble(p.icon);
    w.mp?.sendEmote?.(p.icon);
    w.cb.onToast?.(p.id === 'be-ca' ? `🐠 ${v ? `${v} loài cá đang bơi.` : 'Bể còn trống.'} ${p.line}` : p.id === 'cup' ? `🏆 ${v} ngôi sao thử thách. ${p.line}` : `${p.icon} ${p.line}`);
    return true;
  }

  /** One of the twelve quick phrases (say-logic.js). */
  say(id, text) {
    this.w.sendEmote(text);
    this.w.note('phrases', id);
  }

  /** A phrase from a friend too far away to read over their head. */
  farWord(rp, text) {
    const w = this.w;
    const me = w.getWorldAnchorPos();
    const sameRoom = (rp.interiorId || null) === w._roomId();
    if (sameRoom && Math.hypot((rp.tx ?? rp.x) - me.x, (rp.tz ?? rp.z) - me.z) < FAR_M) return;
    w.cb.onToast?.(`💬 ${rp.name || 'Bạn chơi'}: ${text}`);
  }

  // ---------- each frame ----------

  step(dt) {
    this.sentAgo += dt;
    if (this.dirty) {
      this.since += dt;
      if (this.since >= HOME.sendS && this.sentAgo >= SEND_GAP_S) {
        this.dirty = false;
        this.sentAgo = 0;
        if (this.w.mp?.connected) this.w.mp.sendHome(packHomeMsg(this.book.homes));
      }
    }
    if (!this.cat) return;
    stepHomeCat(this.cat, dt, this.w.player, this.w.interiorState?.colliders || []);
    this._poseCat();
  }

  _poseCat() {
    const c = this.cat;
    const g = c.mesh;
    const { legs, body, tail } = g.userData;
    const t = this.w.elapsed;
    const walks = c.phase === 'walk';
    g.position.set(c.x, 0, c.z);
    g.rotation.y = c.yaw;
    if (legs) for (let i = 0; i < legs.length; i++) legs[i].rotation.x = walks ? Math.sin(t * 14 + (i % 2) * Math.PI) * 0.6 : 0;
    if (body) body.scale.set(c.phase === 'nap' ? 1.05 : 1, c.phase === 'nap' ? 0.72 + Math.sin(t * 2.2) * 0.03 : 1, 1);
    if (tail) tail.rotation.z = Math.sin(t * (walks ? 8 : 2.5)) * 0.5;
    this.catSpot.x = c.x;
    this.catSpot.z = c.z;
  }

  /** While you move things about, the camera looks at the chosen spot from above. The window covers the right side or the bottom. */
  camera(cam, dt) {
    const at = cellAt(this.edit);
    const wide = cam.aspect > 1;
    const tx = at.x + (wide ? 1.6 : 0);
    const tz = at.z + (wide ? 0 : 1.7);
    const eye = this._eye || (this._eye = new THREE.Vector3());
    eye.set(Math.max(-8, Math.min(8, tx)), 5.7, Math.min(8.4, at.z + (wide ? 5.2 : 5.6)));
    cam.position.lerp(eye, Math.min(1, dt * 7));
    cam.lookAt(tx + (cam.position.x - eye.x), 0.5, tz + (cam.position.z - eye.z));
  }

  /** Everything the page shows. */
  view() {
    const w = this.w;
    const at = this.mine ? this.at : null;
    const floor = at ? w.roomFloor || 1 : 1;
    return {
      cash: w.cash, here: w.activeDoorBuilding?.id || null, stylePrice: HOME.stylePrice,
      list: HOMES.map((h) => ({ ...h, own: this.book.homes.has(h.id), pieces: this.book.homes.get(h.id)?.cells.size || 0, spots: homeSpots(h.id) })),
      now: at && {
        name: homeById(at.id).name, floor, floors: homeById(at.id).floors, style: at.home.style, edit: this.edit, first: (floor - 1) * HOME.spots,
        cells: Array.from({ length: HOME.spots }, (_, i) => { const p = at.home.cells.get((floor - 1) * HOME.spots + i); return p ? { ...p, icon: pieceById(p.id).icon, name: pieceById(p.id).name, pick: pieceById(p.id).pick || null } : null; }),
      },
      styles: STYLES,
      pieces: PIECES.map((p) => ({ id: p.id, icon: p.icon, name: p.name, price: p.price, kept: this.book.store.get(p.id) || 0 })),
    };
  }
}
