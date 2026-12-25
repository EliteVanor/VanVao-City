// V_73: the photo album at work: what is in the viewfinder, what a shot adds, and the small prints.
// Rules and the list of pictures: world3d-album-logic.js.
import * as THREE from '../vendor/three.module.min.js';
import { ALBUM_RULES, albumMatches, albumPrintKey, cleanAlbum, inPicture } from './world3d-album-logic.js?v=120';
import { cropOf } from './world3d-photo-logic.js?v=120';
import { segmentBlockedAt } from './world3d-aim-logic.js?v=120';
import { earnCash, getGroundHeight, getTimeOfDayPalette, PLATFORMS } from './world3d-logic.js?v=120';
import { PhotoTheme } from './world3d-theme.js?v=120';
import { loadJSON, saveJSON, putBlobAt } from './storage.js?v=120';

const KEY = 'w3d-album';
const P = new THREE.Vector3();

/** A small print of a picture (a data URL) for the album page, kept with the other images in IndexedDB. */
async function savePrint(id, dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 180;
  const cut = cropOf(img.naturalWidth, img.naturalHeight, false); // V_107: a tall picture shows its middle
  c.getContext('2d').drawImage(img, cut.x, cut.y, cut.w, cut.h, 0, 0, c.width, c.height);
  const blob = await new Promise((done) => c.toBlob(done, 'image/jpeg', 0.8));
  if (blob) await putBlobAt(albumPrintKey(id), blob);
}

export class PhotoAlbum {
  constructor(world) {
    this.w = world;
    this.done = cleanAlbum(loadJSON(KEY, null));
    this.t = 0;
    this.shown = '';
    this.theme = new PhotoTheme(world); // V_110
  }

  get count() { return Object.keys(this.done).length; }

  /** The shot the camera would take now, as plain data for the rules. */
  shot() {
    const w = this.w;
    const cam = w.camera;
    cam.updateMatrixWorld();
    const eye = { x: cam.position.x, y: cam.position.y, z: cam.position.z };
    const grid = w.combat?.grid;
    const rules = { ...ALBUM_RULES, aspect: w.photo.aspect }; // V_107: wide or tall
    const see = (p, r = 0) => {
      if (!inPicture(P.set(p.x, p.y, p.z).project(cam), cam.aspect, rules)) return null;
      const dist = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      const u = segmentBlockedAt(eye, p, grid);
      return u == null || (1 - u) * dist <= r ? { dist } : null;
    };
    const chest = (o) => ({ x: o.x, y: (o.y || 0) + 1.2, z: o.z });
    const me = w.getWorldAnchorPos();
    return {
      see,
      indoors: Boolean(w.activeDoorBuilding),
      time: getTimeOfDayPalette(w.timePhase).mode,
      weather: w.weatherState?.active,
      rainbow: (w._lastAtmos?.rainbowAlpha || 0) > 0.35,
      stars: w.wanted?.stars || 0,
      aboveM: (me.y || 0) - (getGroundHeight(me.x, me.y || 0, me.z, PLATFORMS) || 0),
      // V_102: neighbours who became friends
      close: w.neighbours.list.filter((n) => !n.dead && n.mesh.root.visible && w.neighbours.hearts(n) >= 5).map(chest),
      people: w.npcs.filter((n) => !n.dead && n.mesh.root.visible).map(chest),
      friends: [...w.remotePlayers.values()].filter((r) => !r.interiorId && r.mesh.root.visible).map((r) => chest(r.mesh.root.position)),
      cats: w.luckyCats?.left?.() || [],
      police: w.cars.filter((c) => c.police).map(chest),
      bolt: w.storm?.bolt() || [],
      fires: w.cars.filter((c) => c.wk?.state === 'burning').map(chest),
    };
  }

  /** Four times a second in photo mode: tell the viewfinder which missing picture, or which theme, this would be. */
  step(dt) {
    if (!this.w.photoMode) {
      if (this.shown) this._show('');
      return;
    }
    this.t += dt;
    if (this.t < ALBUM_RULES.lookS) return;
    this.t = 0;
    const shot = this.shot();
    const theme = this.theme.look(shot);
    const fresh = theme?.ok ? null : albumMatches(shot).find((e) => !this.done[e.id]);
    this._show(fresh ? `🖼️ Album: ${fresh.name}` : theme?.text || '');
  }

  _show(text) {
    if (text === this.shown) return;
    this.shown = text;
    this.w.cb.onAlbumLook?.(text);
  }

  /** A picture was taken: add what is new, pay for it, keep a print. Returns the new entries. */
  take(imageDataUrl) {
    const shot = this.shot();
    const all = albumMatches(shot);
    this.w.neighbours.photo(all.map((e) => e.id)); // V_102: someone may have asked for this one
    this.w.stories.tell('photo', all.map((e) => e.id)); // V_104
    const fresh = all.filter((e) => !this.done[e.id]);
    const theme = this.theme.take(shot); // V_110
    if (theme) fresh.push(theme);
    if (!fresh.length) return [];
    for (const e of fresh) {
      if (!e.theme) this.done[e.id] = Date.now();
      if (imageDataUrl) savePrint(e.id, imageDataUrl).then(() => this.w.cb.onAlbumPrint?.(e.id)).catch(() => {});
    }
    saveJSON(KEY, this.done);
    this.w.cash = earnCash(this.w.cash, fresh.reduce((n, e) => n + e.cash, 0));
    saveJSON('w3d-cash', this.w.cash);
    if (this.count) this.w.note('album', this.count);
    this._show('');
    return fresh;
  }
}
