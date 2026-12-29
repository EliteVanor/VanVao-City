// Does play give back what it takes? Run: node tools/rooms.cjs http://localhost:8080/ [rooms] [only trips with this in their name]
// Goes in and out of 50 rooms and lets every street event come and go three times, then counts the shapes, pictures and
// shaders on the graphics chip and the memory of the page against the start. Things seen for the first time add to
// the count (a car, a busker). "left behind" is what matters: on the chip, but nowhere in the world any more.
const { chromium } = require('playwright');

(async () => {
  const [url = 'http://localhost:8080/', rooms = '50', only = ''] = process.argv.slice(2);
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
  const rows = await page.evaluate(async ([n, pick]) => {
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
      w.scene.traverse((o) => { used.add(o.geometry); for (const m of [o.material].flat()) if (m) for (const k of ['map', 'gradientMap', 'alphaMap']) used.add(m[k]); for (const k of ['_matricesTexture', '_indirectTexture', '_colorsTexture']) used.add(o[k]); });
      for (const b of [w.cityBatch, w.playerBatch.batch]) for (const t of b ? [...b.tables, ...b.textures(), b.paints.texture] : []) used.add(t);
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
    // V_121: everything else that builds something for a while. Twice each: the first time may keep what it needs again.
    const listeners = { n: 0 };
    for (const [k, by] of [['addEventListener', 1], ['removeEventListener', -1]]) { const real = EventTarget.prototype[k]; EventTarget.prototype[k] = function count(t, f, o) { if (this === window || this === document || this === w.canvas) listeners.n += by; return real.call(this, t, f, o); }; }
    const trips = {
      'left the city 10 times': async () => { for (let i = 0; i < 10; i++) { document.getElementById('w3d-btn-home').click(); await new Promise((q) => setTimeout(q, 60)); document.getElementById('enter-3d-btn').click(); for (let k = 0; k < 100 && !w.running; k++) await new Promise((q) => setTimeout(q, 50)); cancelAnimationFrame(w.raf); w.running = false; await play(5); } },
      'Noel and Tet': async () => { for (const f of ['noel', 'tet', 'off']) { w.setComfort({ festival: f }); await play(60); if (f !== 'off') { const a = f === 'noel' ? { x: w.festival.on.area.x, z: w.festival.on.area.z + 14 } : { x: 140, z: 462 }; Object.assign(w.player, a, { y: 0 }); w._updateBuildingLod(true); await play(400); } } await play(200); },
      'home': async () => { const was = w.home.book.homes; w.home.book.homes = new Map([['pink-house', { style: 4, cells: new Map([[0, { id: 'sofa', rot: 0, v: 0 }], [3, { id: 'be-ca', rot: 0, v: 7 }]]) }]]); w.home.go('pink-house'); await new Promise((q) => setTimeout(q, 420)); await play(60); w.home.do({ act: 'turn', cell: 0 }); await play(10); await w.exitDoorBuilding(); w.home.book.homes = was; await play(10); },
      'party games': async () => { for (const g of ['race', 'ball']) { if (!w.party.open(g)) throw new Error(`no ${g}`); await play(700); w.party.leave(); await play(300); } },
      'a table and photo mode': async () => { w.tables.go(); w.tables.solo('oaq', 0); await play(60); w.tables.leave(); if (w.roomSeat) w.standUp(); w.enterPhotoMode(); await play(30); w.capturePhoto(); await play(10); w.exitPhotoMode(); await play(10); },
      'every skin': async () => { const was = w.skin; for (let i = 0; i < 6; i++) { w._rebuildPlayerMesh(); await play(5); } w.setSkin(was); await play(5); },
      // V_130: a room that fills up and empties five times, with new names, and then ten minutes in ten places.
      'friends come and go': async () => { for (let k = 0; k < 5; k++) { for (let i = 0; i < 5; i++) w.friendFigures.upsert(`f${i}`, { name: `Bạn ${i}`, skin: w.skin?.id, accessory: ['none', 'non-la', 'crown'][i % 3], x: w.player.x + i, z: w.player.z + 3, y: 0, yaw: 0 }); await play(30); w.friendFigures.emote('f1', '👋'); await play(10); for (let i = 0; i < 5; i++) w.friendFigures.remove(`f${i}`); await play(30); } },
      'ten minutes of play': async () => { for (const [x, z] of [[0, 14], [56, -112], [56, 44], [-146, 420], [230, 400], [180, 0], [-60, 60], [120, 120], [16, 180], [60, 240]]) { w.getOff(); Object.assign(w.player, { x, z, y: 0, vy: 0 }); w._snapCamera(); for (let i = 0; i < 1800; i++) { if (w.combat?.f) w.combat.f.hp = w.combat.f.maxHp; w._step(1 / 30); if (i % 20 === 0) { w._render(); await tick(); } } } },
    };
    for (const [what, go] of Object.entries(trips)) for (const k of [1, 2]) {
      if (!what.includes(pick)) continue; try { await go(); } catch (e) { out.push({ what: `${what} FAILED ${e.message}` }); } await count(`${what} (${k}) L${listeners.n}`); }
    return { rows: out, doors: doorBuildingIds.length, eventIds };
  }, [Number(rooms), only]);
  console.log(`${rows.doors} doors; events: ${rows.eventIds.join(', ') || 'none found'}`);
  for (const r of rows.rows) console.log(`${r.what.padEnd(26)} shapes ${r.shapes}  pictures ${r.pictures}  shaders ${r.shaders}  memory ${r.mb} MB  page nodes ${r.dom}  left behind ${r.left}  night lamps ${r.glow}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
