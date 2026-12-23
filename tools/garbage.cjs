// How much memory the game makes and throws away every frame, and which function makes it.
// Run: node tools/garbage.cjs http://localhost:8080/ [walk|drive|still]
// The less there is, the less often the browser stops the game to clean up. Objects already collected count too.
// "drive" moves the player over the roads at 25 m/s. Compare two versions on one machine, one after the other.
const { chromium } = require('playwright');

const FRAMES = 1200;
const SPEED = { still: 0, walk: 5 / 60, drive: 25 / 60 };
const LOOP = [[0, 0], [0, -112], [112, -112], [112, 0], [112, 112], [0, 112], [0, 0], [-112, 0], [-112, -112], [0, -112]];

(async () => {
  const [url = 'http://localhost:8080/', mode = 'drive'] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
    const none = () => {};
    const real = WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension = function get(n) {
      const e = real.call(this, n);
      return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: none, multiDrawArraysWEBGL: none } : e;
    };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = none;
  });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.running = false;
    cancelAnimationFrame(w.raf);
    for (let i = 0; i < 300; i++) { w._step(1 / 60); w._render(); }
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await page.evaluate(async ([loop, speed, frames]) => {
    const w = window.__punchFace.getWorld3D();
    let leg = 0;
    let [x, z] = loop[0];
    for (let i = 0; i < frames; i++) {
      if (speed) {
        const [tx, tz] = loop[leg + 1];
        const d = Math.hypot(tx - x, tz - z);
        if (d < 0.5) leg = (leg + 1) % (loop.length - 1);
        else {
          const go = Math.min(d, speed);
          x += ((tx - x) / d) * go;
          z += ((tz - z) / d) * go;
          w.cameraYaw = Math.atan2(tx - x, tz - z) + Math.PI;
        }
        Object.assign(w.player, { x, z, y: 0, vy: 0 });
      }
      w.view.shadow.at = i % 2 ? Infinity : 0;
      w._step(1 / 60);
      w._render();
      if (i % 60 === 0) await new Promise((q) => setTimeout(q, 0));
    }
  }, [LOOP, SPEED[mode], FRAMES]);
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const self = new Map();
  const whole = new Map();
  let all = 0;
  const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  (function walk(n, path) {
    const f = n.callFrame;
    const k = `${f.functionName || '(anonymous)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`;
    const here = path.includes(k) ? path : [...path, k];
    if (n.selfSize) { all += n.selfSize; add(self, k, n.selfSize); for (const q of here) add(whole, q, n.selfSize); }
    for (const c of n.children) walk(c, here);
  }(profile.head, []));
  const kb = (v) => (v / FRAMES / 1024).toFixed(1);
  const show = (title, m) => { console.log(`\n${title}`); for (const [k, v] of [...m].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(kb(v).padStart(8), k); };
  console.log(`${mode}: ${kb(all)} KB a frame`);
  show('KB a frame, by the function itself', self);
  show('KB a frame, with what it calls', whole);
  await browser.close();
})();
