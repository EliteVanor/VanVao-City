// What one frame costs, on a laptop and on a phone. Run: node tools/measure.cjs http://localhost:8080/ [laptop|phone ...]
// This machine has no real GPU, so it never says "fps". It counts what a real GPU gets (draws, triangles, pixels)
// and times what the CPU does. The draw commands themselves are switched off, so a slow picture never blurs the times.
// Compare two versions only on the same machine, one after the other.
const { chromium, devices } = require('playwright');

const VIEWS = {
  laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  phone: { ...devices['iPhone 15 Pro Max'] },
};
const PLACES = { spawn: [0, 14], street: [56, -112], park: [56, 44], hanoi: [-146, 420], halong: [230, 400], beach: [180, 0] };

async function measure(browser, url, name) {
  const ctx = await browser.newContext(VIEWS[name]);
  await ctx.addInitScript(() => {
    localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
    const real = WebGL2RenderingContext.prototype.getExtension;
    const one = () => { window.__draws = (window.__draws || 0) + 1; };
    WebGL2RenderingContext.prototype.getExtension = function get(n) {
      const e = real.call(this, n);
      return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: one, multiDrawArraysWEBGL: one } : e;
    };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => { window.__draws = (window.__draws || 0) + 1; };
  });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  const out = await page.evaluate(async (places) => {
    const w = window.__punchFace.getWorld3D();
    cancelAnimationFrame(w.raf);
    w.running = false;
    const { renderer: r } = w;
    const info = r.info.render;
    const size = [r.domElement.width, r.domElement.height];
    const look = (x, z, yaw) => { w.inCar = null; Object.assign(w.player, { x, z, y: 0, vy: 0 }); w.cameraYaw = yaw; w._snapCamera(); w._updateBuildingLod(true); w._updateDetailCull(); w._updateInkCull(); };
    for (let i = 0; i < 180; i++) w._step(1 / 60); // the first seconds still collect their lists
    const calls = {};
    const due = w.view?.shadows; // none before V_86
    if (due) w.view.shadows = () => {}; else r.shadowMap.autoUpdate = false;
    for (const [id, [x, z]] of Object.entries(places)) {
      const all = []; const shade = []; const tris = [];
      for (let a = 0; a < 8; a++) {
        look(x, z, (a / 8) * Math.PI * 2);
        for (let i = 0; i < 3; i++) w._step(1 / 60);
        r.shadowMap.needsUpdate = false; // three's own counter leaves the shadow pass out
        window.__draws = 0; w._render(); const plain = window.__draws;
        r.shadowMap.needsUpdate = true;
        window.__draws = 0; w._render(); all.push(plain); shade.push(window.__draws - plain); tris.push(info.triangles);
      }
      const avg = (v) => Math.round(v.reduce((s, q) => s + q, 0) / v.length);
      calls[id] = { draws: avg(all), max: Math.max(...all), shadowDraws: avg(shade), ktris: Math.round(avg(tris) / 1000) };
    }
    if (due) w.view.shadows = due; else r.shadowMap.autoUpdate = !w._isMobile;
    // A drive down the hotel loop at 25 m/s, 15 s of it, 60 frames a second. Time of every frame on the CPU.
    const loop = [[0, 0], [0, -112], [112, -112], [112, 0], [112, 112], [0, 112], [0, 0], [-112, 0], [-112, -112], [0, -112]];
    const step = []; const draw = []; const whole = [];
    let leg = 0; let [x, z] = loop[0];
    look(x, z, 0);
    for (let i = 0; i < 900; i++) {
      const [tx, tz] = loop[leg + 1]; const d = Math.hypot(tx - x, tz - z);
      if (d < 0.5) { leg = (leg + 1) % (loop.length - 1); if (!leg) [x, z] = loop[0]; } else { const s = Math.min(d, 25 / 60); x += ((tx - x) / d) * s; z += ((tz - z) / d) * s; w.cameraYaw = Math.atan2(tx - x, tz - z) + Math.PI; }
      Object.assign(w.player, { x, z, y: 0, vy: 0 });
      if (due) w.view.shadow.at = i % 2 ? Infinity : 0; // every second frame, as at 60 frames a second
      const a = performance.now(); w._step(1 / 60); const b = performance.now(); w._render(); const c = performance.now();
      if (i > 120) { step.push(b - a); draw.push(c - b); whole.push(c - a); }
      if (i % 60 === 0) await new Promise((q) => setTimeout(q, 0));
    }
    const q = (v, p) => +[...v].sort((a, b) => a - b)[Math.floor((v.length - 1) * p)].toFixed(2);
    const cpu = (v) => ({ median: q(v, 0.5), p95: q(v, 0.95), p99: q(v, 0.99), worst: q(v, 1) });
    return {
      size, mpix: +((size[0] * size[1]) / 1e6).toFixed(1), calls, step: cpu(step), draw: cpu(draw), frame: cpu(whole),
      over8ms: whole.filter((t) => t > 8).length, textures: r.info.memory.textures, geometries: r.info.memory.geometries, programs: r.info.programs.length,
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    };
  }, PLACES);
  await ctx.close();
  return out;
}

(async () => {
  const [url = 'http://localhost:8080/', ...names] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const name of names.length ? names : ['laptop', 'phone']) {
    const m = await measure(browser, url, name);
    console.log(`\n${name} ${m.size.join('x')} = ${m.mpix} Mpix, textures ${m.textures}, geometries ${m.geometries}, programs ${m.programs}, heap ${m.heapMB} MB`);
    for (const [id, c] of Object.entries(m.calls)) console.log(`  ${id.padEnd(7)} draws ${c.draws} (max ${c.max}) + shadow ${c.shadowDraws}, ${c.ktris}k triangles`);
    console.log(`  drive, CPU ms: step ${JSON.stringify(m.step)}\n                 draw ${JSON.stringify(m.draw)}\n                 both ${JSON.stringify(m.frame)}, frames over 8 ms: ${m.over8ms}`);
  }
  await browser.close();
})();
