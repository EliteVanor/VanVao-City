// V_90: the player's own cars. A bought car is the city's own car with that id: it leaves the traffic, waits at the curb,
// keeps its paint and its tuning. Rules: world3d-garage-logic.js. The page side: garage-ui.js.
import * as audio from './audio.js?v=122';
import { loadJSON, saveJSON } from './storage.js?v=122';
import { spendCash, SHOPS } from './world3d-logic.js?v=122';
import { PAINTS, PAINT_PRICE, SALE, TUNES, TUNE_PRICE, bars, cleanGarage, packGarage, paintOpen, quote, saleSpec, tunedSpec } from './world3d-garage-logic.js?v=122';

const KEY = 'w3d-garage';
const HOME = 'mint-garage';

export class Garage {
  constructor(world) {
    this.w = world;
    this.g = cleanGarage(loadJSON(KEY, null));
    for (const id of this.g.cars.keys()) this._ready(id);
  }

  has(id) { return this.g.cars.has(id); }

  /** The car a plain "call my car" brings. */
  get pick() { return this.car(this.g.pick); }

  car(id) { return this.w.cars.find((c) => c.id === id) || null; }

  _save() { saveJSON(KEY, packGarage(this.g)); }

  /** Paint, tuning, and out of the traffic (a guest's cars belong to the host's world). */
  _ready(id) {
    const car = this.car(id);
    const own = this.g.cars.get(id);
    if (!car || !own) return;
    Object.assign(car, tunedSpec(id, own.tune));
    if (own.color) this.w.paintCar(car, own.color);
    if (!this.w._isGuest()) this._park(car);
  }

  /** Nobody else sits at the wheel of your car (an NPC may have taken it while you were a guest). */
  free(car) {
    if (!car.ai && !car.npcDriver) return;
    Object.assign(car, { ai: false, loop: null, entryPt: null, homeRoute: null, speed: 0 });
    this.w._dropNpcDriver(car);
  }

  /** Out of the traffic, to the curb by the garage. */
  _park(car) {
    if (!car.homeLoop) return;
    const home = SHOPS.find((s) => s.id === HOME);
    const spot = this.w.curbSpot(home.x, home.z, car);
    Object.assign(car, { homeLoop: false, homeLoopName: null, idleS: 0 });
    if (car === this.w.inCar || car.remoteDriverId) return;
    this.free(car);
    if (!spot) return;
    Object.assign(car, { x: spot.x, z: spot.z, y: 0, yaw: spot.yaw, homeX: spot.x, homeZ: spot.z });
    if (car.wkHome) car.wkHome = { x: spot.x, z: spot.z, y: 0, yaw: spot.yaw };
  }

  /** The player sat down behind a wheel. */
  drove(car) {
    if (!this.has(car.id)) return;
    this._ready(car.id); // in a room the host or a friend may have changed it
    if (this.g.pick !== car.id) { this.g.pick = car.id; this._save(); }
  }

  /** A shop painted a car: on your own car the colour stays. */
  painted(car, color) {
    const own = this.g.cars.get(car.id);
    if (own && paintOpen(color, Infinity)) { own.color = color; this._save(); }
  }

  /** `act`: 'buy', 'paint' or 'tune'. Returns true when it was paid. */
  do(act, id, value = null) {
    const w = this.w;
    const q = quote(this.g, w.cash, w.boards.found.size, { act, id, value });
    if (!q.ok) {
      if (q.why === 'cash') w.cb.onToast?.(`💸 Còn thiếu 💵 ${q.price - w.cash} nữa!`);
      audio.play('bonk');
      return false;
    }
    w.cash = spendCash(w.cash, q.price).balance;
    saveJSON('w3d-cash', w.cash);
    if (act === 'buy') { this.g.cars.set(id, { color: null, tune: null }); this.g.pick = id; }
    else this.g.cars.get(id)[act === 'paint' ? 'color' : 'tune'] = value;
    this._save();
    const car = this.car(id);
    this._ready(id);
    if (act === 'paint' && value === null) w.paintCar(car, null);
    audio.play(act === 'buy' ? 'stunt' : 'pickup');
    if (act === 'buy') {
      w.note('owned', this.g.cars.size);
      w._valetAt = -Infinity; // it is brought to the door at once
      w.cb.onToast?.(`🔑 ${car.name} là của bạn rồi! Gọi lúc nào cũng tới.`);
      if (!w._isGuest()) w.callMyCar(id, { quiet: true }); // in a room only the host moves parked cars
    }
    w._emitHud();
    return true;
  }

  /** The nearest garage that sells, for the pin. */
  shop() {
    const { x, z } = this.w.player;
    return SHOPS.filter((s) => s.specialAction === 'paint').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  }

  /** Everything the page shows. */
  view() {
    const boards = this.w.boards.found.size;
    return {
      cash: this.w.cash, count: this.g.cars.size, total: SALE.length, pick: this.g.pick, boards,
      cars: SALE.map(({ id, price }) => {
        const own = this.g.cars.get(id) || null;
        const s = saleSpec(id);
        return { id, price, own, name: s.name, kind: s.kind, first: s.color, color: own?.color || s.color, seats: s.seatCount, bars: bars(id, null), tuned: bars(id, own?.tune) };
      }),
      tunes: TUNES, paintPrice: PAINT_PRICE, tunePrice: TUNE_PRICE,
      paints: PAINTS.map((p) => ({ ...p, open: paintOpen(p.hex, boards) })),
    };
  }
}
