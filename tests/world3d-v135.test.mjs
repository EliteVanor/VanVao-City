// V_135: the graphics chip can go away, a controller reaches everything, a full window scrolls.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WorldMultiplayer } from '../js/world3d-mp.js?v=136';
import { ChipWatch } from '../js/world3d-gpu.js?v=136';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

function city() {
  const said = [];
  const w = { canvas: new EventTarget(), cleared: 0, _clearInputs() { this.cleared++; }, cb: { onToast: (t) => said.push(t) }, renderer: { shadowMap: { needsUpdate: false } } };
  return { w, said };
}

test('a lost chip: inputs let go, a word at once and again while it is gone, the shadows are set up again', () => {
  mock.timers.enable({ apis: ['setInterval'] });
  try {
    const { w, said } = city();
    let redo = 0;
    const stop = new AbortController();
    const chip = new ChipWatch(w, stop.signal, () => { redo++; });
    assert.equal(chip.lost, false);
    w.canvas.dispatchEvent(new Event('webglcontextlost'));
    assert.deepEqual([chip.lost, w.cleared, said.length, redo], [true, 1, 1, 0]);
    mock.timers.tick(12000);
    assert.equal(said.length, 3);
    assert.match(said[2], /Tải lại trang/);
    w.canvas.dispatchEvent(new Event('webglcontextrestored'));
    assert.deepEqual([chip.lost, redo, w.renderer.shadowMap.needsUpdate], [false, 1, true]);
    mock.timers.tick(60000);
    assert.equal(said.length, 3, 'quiet again');
    // gone for good and the player leaves: nobody talks any more
    w.canvas.dispatchEvent(new Event('webglcontextlost'));
    stop.abort();
    mock.timers.tick(60000);
    assert.equal(said.length, 4);
  } finally { mock.timers.reset(); }
});

test('alone the city waits for the chip, with friends it goes on', () => {
  const src = read('js/world3d.js');
  assert.match(src, /const blind = this\.chipWatch\.lost && !this\.mp\?\.connected;/);
  assert.match(src, /new ChipWatch\(this, [^\n]*enableShadowLayer\(this\.renderer, SHADOW_LAYER\)/);
});

test('a controller reaches the fold-out lists and the prize video', () => {
  const src = read('js/comfort-ui.js');
  const list = src.match(/const FOCUSABLE = '([^']+)'/)[1];
  for (const el of ['button', 'a[href]', 'input', 'select', 'textarea', 'summary']) assert.ok(list.split(', ').includes(el), el);
  assert.match(src, /for \(const id of \['cinema-layer', 'reward-layer'\]\)/);
});

test('what stands in a window that scrolls keeps its size', () => {
  const css = read('css/style.css');
  assert.match(css, /\.sheet-body > \* \{ flex-shrink: 0; \}/);
  assert.match(css, /\.armory-grid \{[^}]*grid-auto-rows: max-content;/);
  assert.doesNotMatch(css, /\.armory-main \{[^}]*grid-template-columns: 1fr minmax/, 'a bare 1fr grows with the longest line and pushed the buy button out');
});

test('a pin set and cleared at once is cleared for the friends too', () => {
  let now = 100;
  const pins = [];
  const host = new WorldMultiplayer({ onPin: (id, pin) => pins.push(pin && [pin.x, pin.z]) }, { now: () => now });
  Object.assign(host, { isHost: true, connected: true, myId: 'host' });
  const guest = new WorldMultiplayer({}, { now: () => now });
  Object.assign(guest, { connected: true, myId: 'guest', _broadcast: (m) => host._handleMessage('guest', { ...m }) });
  const play = (s) => { for (let t = 0; t < s; t += 0.1) { now += 0.1; guest.tick(0.1); } };
  guest.sendPin({ x: -40, z: 60 });
  now += 0.1;
  guest.sendPin(null);
  play(1);
  assert.deepEqual(pins, [[-40, 60], null]);
  // many taps: only the last one counts
  for (let i = 1; i <= 5; i++) { now += 0.05; guest.sendPin({ x: i * 10, z: 0 }); }
  play(1);
  assert.deepEqual(pins.at(-1), [50, 0]);
  const n = pins.length;
  play(3);
  assert.equal(pins.length, n, 'told once');
});
