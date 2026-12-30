// V_90: the small garage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as G from '../js/world3d-garage-logic.js?v=135';
import { VEHICLE_SPECS, WORLD, isPointInsideBuilding, isWaterPoint, SHOPS, stepVehicle } from '../js/world3d-logic.js?v=135';
import { canValet, valetSpot } from '../js/world3d-ride-logic.js?v=135';
import { BOARDS } from '../js/world3d-boards-logic.js?v=135';
import { collectSave, decodeSaveCode, encodeSaveCode } from '../js/save-logic.js?v=135';

const own = (...ids) => G.cleanGarage({ cars: ids.map((id) => ({ id })) });

test('12 cars for sale: all real, none on duty, all can be called, and the first one is cheap', () => {
  assert.equal(G.SALE.length, 12);
  assert.equal(new Set(G.SALE.map((s) => s.id)).size, 12);
  for (const { id, price } of G.SALE) {
    const s = VEHICLE_SPECS.find((v) => v.id === id);
    assert.ok(s && !s.police && !s.taxi && !s.bus && !s.ambulance && !s.firetruck, id);
    assert.ok(canValet({ ...s, seatsState: [null] }), id);
    assert.ok(price >= 300, id);
  }
  assert.ok(Math.min(...G.SALE.map((s) => s.price)) <= 300);
});

test('a broken or hostile save gives a clean garage', () => {
  for (const bad of [null, 5, 'x', [], {}, { cars: 'no' }, { cars: [null, 1, { id: 'constructor' }, { id: '__proto__' }, { id: 'police' }], pick: 'constructor' }]) {
    const g = G.cleanGarage(bad);
    assert.equal(g.cars.size, 0);
    assert.equal(g.pick, null);
  }
  const g = G.cleanGarage({ cars: [{ id: 'garage-gt', color: 'url(x)', tune: 'toString' }, { id: 'garage-gt', color: '#ff4fd8' }], pick: 'garage-gt' });
  assert.deepEqual([...g.cars], [['garage-gt', { color: null, tune: null }]]);
  assert.equal(g.pick, 'garage-gt');
});

test('a painted, tuned car survives the save and a save code', () => {
  const g = G.cleanGarage({ cars: [{ id: 'scooter-mint', color: '#4df5ff', tune: 'tank' }, { id: 'neon-bike' }], pick: 'neon-bike' });
  const store = new Map([['punch-face:w3d-garage', JSON.stringify(G.packGarage(g))]]);
  const like = { length: 1, key: () => [...store.keys()][0], getItem: (k) => store.get(k) };
  const back = decodeSaveCode(encodeSaveCode(collectSave(like)));
  assert.ok(back.ok);
  assert.deepEqual(G.cleanGarage(JSON.parse(back.entries['w3d-garage'])), g);
});

test('what costs money, what is refused, and why', () => {
  const q = (g, cash, boards, act, id, value) => G.quote(g, cash, boards, { act, id, value });
  assert.deepEqual(q(own(), 300, 0, 'buy', 'scooter-mint'), { ok: true, price: 300 });
  assert.equal(q(own(), 299, 0, 'buy', 'scooter-mint').why, 'cash');
  assert.equal(q(own('scooter-mint'), 9999, 0, 'buy', 'scooter-mint').why, 'same');
  assert.equal(q(own(), 9999, 0, 'buy', 'police').why, 'none');
  assert.equal(q(own(), 9999, 0, 'paint', 'garage-gt', '#ff4fd8').why, 'none', 'not yours');
  const g = own('garage-gt');
  assert.ok(q(g, 80, 0, 'paint', 'garage-gt', '#ff4fd8').ok);
  assert.equal(q(g, 9999, 0, 'paint', 'garage-gt', null).why, 'same', 'it has its first colour');
  assert.equal(q(g, 9999, 0, 'paint', 'garage-gt', '#123456').why, 'locked');
  assert.equal(q(g, 9999, 0, 'tune', 'garage-gt', 'rocket').why, 'none');
  assert.ok(q(g, 400, 0, 'tune', 'garage-gt', 'tires').ok);
});

test('every tenth smash board opens a colour, and all of them can be opened', () => {
  const open = (n) => G.PAINTS.filter((p) => G.paintOpen(p.hex, n)).length;
  assert.deepEqual([0, 9, 10, 20, 30].map(open), [8, 8, 9, 10, 11]);
  assert.equal(open(BOARDS.length), G.PAINTS.length);
});

test('one tuning step: each changes its own thing and never adds up twice', () => {
  for (const { id } of G.SALE) {
    const s = VEHICLE_SPECS.find((v) => v.id === id);
    assert.deepEqual(G.tunedSpec(id), { maxSpeed: s.maxSpeed, accel: s.accel, turnSpeed: s.turnSpeed, nitroUse: 1 });
    assert.ok(G.tunedSpec(id, 'engine').maxSpeed <= s.maxSpeed * 1.1, 'a step, not another car');
    for (const v of Object.values(G.bars(id, 'engine')).concat(Object.values(G.bars(id, 'tires')))) assert.ok(v > 0 && v <= 1, `${id}: ${v}`);
  }
  const drive = (tune) => {
    let car = { ...VEHICLE_SPECS.find((v) => v.id === 'garage-gt'), ...G.tunedSpec('garage-gt', tune), x: 0, z: 500, yaw: 0, speed: 0, nitro: 100 };
    let s = 0;
    while (car.nitro > 20 && s < 20) { car = { ...car, ...stepVehicle(car, { throttle: 1, steer: 0, nitro: true, drift: false }, 1 / 60, []), x: 0, z: 400 }; s += 1 / 60; }
    return s;
  };
  assert.ok(drive('tank') > drive(null) * 1.4, `${drive('tank')} s against ${drive(null)} s`);
});

test('cars bought out of the traffic find a place by the curb at the garage, side by side', () => {
  const home = SHOPS.find((s) => s.id === 'mint-garage');
  const cars = VEHICLE_SPECS.filter((s) => s.parked).map((s) => ({ x: s.x, z: s.z }));
  for (const { id } of G.SALE.filter((c) => !VEHICLE_SPECS.find((v) => v.id === c.id).parked)) {
    const spot = valetSpot(home.x, home.z, { cars, blocked: (x, z) => isPointInsideBuilding(x, 1, z) || isWaterPoint(x, z) });
    assert.ok(spot, id);
    assert.ok(spot.x > WORLD.minX);
    cars.push(spot);
  }
});

test('the page does not load the rules, and one function paints a car', () => {
  const read = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  assert.doesNotMatch(read('garage-ui.js'), /^import .*world3d/m); // js/dom.js is no rules (V_134)
  assert.equal(read('world3d.js').match(/repaintVehicle3D\(/g).length, 1);
});

test('every name a module imports from another one is exported there', () => {
  const dir = new URL('../js/', import.meta.url);
  const text = new Map(readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));
  const names = (list) => list.replace(/\/\/.*$/gm, '').split(',').map((n) => n.trim()).filter(Boolean);
  const exported = new Map([...text].map(([f, src]) => {
    const out = new Set([...src.matchAll(/^export\s+(?:async\s+)?(?:const|let|function\*?|class)\s+([\w$]+)/gm)].map((m) => m[1]));
    for (const m of src.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const n of names(m[1])) out.add(n.split(/\s+as\s+/).pop());
    return [f, out];
  }));
  let seen = 0;
  for (const [f, src] of text) {
    for (const m of src.matchAll(/^import\s*\{([^}]*)\}\s*from\s*'\.\/([\w-]+\.js)/gm)) {
      for (const n of names(m[1])) {
        seen++;
        assert.ok(exported.get(m[2])?.has(n.split(/\s+as\s+/)[0]), `${f} imports ${n} from ${m[2]}`);
      }
    }
  }
  // V_134: also through `import * as X`: `X.gone` is no error before that line runs (a knock-out in co-op would have been it).
  let through = 0;
  for (const [f, src] of text) {
    for (const [, as, from] of src.matchAll(/^import\s*\*\s*as\s+([\w$]+)\s+from\s*'\.\/([\w-]+\.js)/gm)) {
      for (const [, n] of src.replace(/^import .*$|\/\/.*$/gm, '').matchAll(new RegExp(`(?<![\\w$.'])${as.replace(/\$/g, '\\$')}\\.([\\w$]+)`, 'g'))) {
        through++;
        assert.ok(exported.get(from)?.has(n), `${f} uses ${as}.${n} of ${from}`);
      }
    }
  }
  assert.ok(seen > 500 && through > 300, `${seen} names, ${through} through a namespace`);
});
