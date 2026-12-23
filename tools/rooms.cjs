// Does play give back what it takes? Run: node tools/rooms.cjs http://localhost:8080/ [rooms]
// Goes in and out of 50 rooms and lets every street event come and go three times, then counts the shapes, pictures and
// shaders on the graphics chip and the memory of the page against the start. Things seen for the first time add to
// the count (a car, a busker). "left behind" is what matters: on the chip, but nowhere in the world any more.
const { chromium } = require('playwright');

(async () => {
  const [url = 'http://localhost:8080/', rooms = '50'] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
    const none = () => {}; const P = WebGL2RenderingContext.prototype; const real = P.getExtension;
    P.getExtension = function get(n) { const e = real.call(this, n); return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: none, multiDrawArraysWEBGL: none } : e; };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[k] = none;
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.goto(url);
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  const rows = await page.evaluate(async (n) => {
    const w = window.__punchFace.getWorld3D();
    cancelAnimationFrame(w.raf); w.running = false;
    const at = (f) => performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes(f));
    const L = await import(at('/world3d-logic.js'));
    const T = await import(at('/three.module'));
    const doorBuildingIds = L.BUILDINGS.filter((b) => b.doorEnterable).map((b) => b.id);
    const eventIds = (await import(at('/world3d-events.js'))).STREET_EVENT_TYPES;
    // three listens for 'dispose' on every shape and picture it sends to the chip.
    const onChip = new Set();
    for (const C of [T.BufferGeometry, T.Texture]) {
      const { addEventListener: add, dispose } = C.prototype;
      C.prototype.addEventListener = function listen(t, f) { if (t === 'dispose') onChip.add(this); return add.call(this, t, f); };
      C.prototype.dispose = function drop() { onChip.delete(this); return dispose.call(this); };
    }
    const leftBehind = () => {
      const used = new Set();
      w.scene.traverse((o) => { used.add(o.geometry); for (const m of [o.material].flat()) if (m) for (const k of ['map', 'gradientMap', 'alphaMap']) used.add(m[k]); });
      return [...onChip].filter((g) => !used.has(g)).length;
    };
    const tick = () => new Promise((q) => { const c = new MessageChannel(); c.port1.onmessage = () => q(); c.port2.postMessage(0); });
    const play = async (k) => { for (let i = 0; i < k; i++) { w._step(1 / 60); w._render(); if (i % 10 === 0) await tick(); } };
    const home = async () => { Object.assign(w.player, { x: 0, z: 14, y: 0 }); w._snapCamera(); w._updateBuildingLod(true); await play(60); };
    const out = [];
    const count = async (what) => { await home(); await new Promise((q) => setTimeout(q, 1200)); window.gc(); window.gc(); const { memory, programs } = w.renderer.info; out.push({ what, shapes: memory.geometries, pictures: memory.textures, shaders: programs.length, mb: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), dom: document.querySelectorAll('*').length, left: leftBehind(), glow: w.nightGlowList.length }); };
    const visit = async (id) => { w.enterDoorBuilding(id); await new Promise((q) => setTimeout(q, 420)); await play(20); w.exitDoorBuilding(); await new Promise((q) => setTimeout(q, 420)); await play(20); };
    await visit(doorBuildingIds[0]);
    await count('start');
    for (let i = 0; i < n; i++) { await visit(doorBuildingIds[i % doorBuildingIds.length]); if (i === (n >> 1) - 1) await count(`${i + 1} rooms`); }
    await count(`${n} rooms`);
    for (const k of [1, 2, 3]) { for (const id of eventIds) { w.triggerStreetEvent(id); await play(30); w._clearStreetEventMesh(); w.streetEventState.activeEvent = null; await play(10); } await count(`all ${eventIds.length} events, round ${k}`); }
    return { rows: out, doors: doorBuildingIds.length, eventIds };
  }, Number(rooms));
  console.log(`${rows.doors} doors; events: ${rows.eventIds.join(', ') || 'none found'}`);
  for (const r of rows.rows) console.log(`${r.what.padEnd(26)} shapes ${r.shapes}  pictures ${r.pictures}  shaders ${r.shaders}  memory ${r.mb} MB  page nodes ${r.dom}  left behind ${r.left}  night lamps ${r.glow}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
