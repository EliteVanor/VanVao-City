// Is version B faster than version A? Run: node tools/pair.cjs http://localhost:8132/ http://localhost:8133/ [laptop|phone] [rounds]
// Two servers, two pages, in turn: 60 frames of the same drive on A, then on B, many times. What else this machine
// does hits both, so a difference of 3% shows, where two runs of measure.cjs in a row differ by 20%.
// Draw commands are off (no real GPU here), uploads are not. Numbers: CPU ms a frame, step and draw.
const { chromium, devices } = require('playwright');

const VIEWS = { laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, phone: { ...devices['iPhone 15 Pro Max'] } };

(async () => {
  const [a, b, view = 'laptop', rounds = '30'] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (url) => {
    const ctx = await browser.newContext(VIEWS[view]);
    await ctx.addInitScript(() => {
      localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
      const none = () => {}; const P = WebGL2RenderingContext.prototype; const real = P.getExtension;
      P.getExtension = function get(n) { const e = real.call(this, n); return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: none, multiDrawArraysWEBGL: none } : e; };
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[k] = none;
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('page error:', url, e.message));
    await page.goto(url);
    await page.click('#enter-3d-btn', { force: true });
    await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
    await page.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      cancelAnimationFrame(w.raf); w.running = false;
      const loop = [[0, 0], [0, -112], [112, -112], [112, 0]];
      let far = 0;
      window.batch = async (n) => {
        const step = []; const draw = [];
        for (let i = 0; i < n; i++) {
          far = (far + 0.4) % 448;
          const leg = Math.floor(far / 112); const u = (far % 112) / 112;
          const [ax, az] = loop[leg]; const [bx, bz] = loop[(leg + 1) % 4];
          Object.assign(w.player, { x: ax + (bx - ax) * u, z: az + (bz - az) * u, yaw: Math.atan2(bx - ax, bz - az), moving: true });
          w.cameraYaw = w.player.yaw + Math.PI;
          const t0 = performance.now(); w._step(1 / 60);
          const t1 = performance.now(); w._render();
          step.push(t1 - t0); draw.push(performance.now() - t1);
          await new Promise((q) => setTimeout(q, 4));
        }
        return [step, draw];
      };
    });
    return page;
  };
  const pages = [await open(a), await open(b)];
  const got = [[[], []], [[], []]];
  for (const p of pages) await p.evaluate(() => window.batch(300)); // warm
  for (let r = 0; r < Number(rounds); r++) {
    for (const i of r % 2 ? [1, 0] : [0, 1]) {
      const [s, d] = await pages[i].evaluate(() => window.batch(60));
      got[i][0].push(...s); got[i][1].push(...d);
    }
  }
  const q = (l, k) => [...l].sort((x, y) => x - y)[Math.floor(k * (l.length - 1))];
  const row = (l) => `median ${q(l, 0.5).toFixed(2)}  mean ${(l.reduce((x, y) => x + y, 0) / l.length).toFixed(2)}  p95 ${q(l, 0.95).toFixed(2)}  p99 ${q(l, 0.99).toFixed(2)}  worst ${q(l, 1).toFixed(1)}`;
  for (const i of [0, 1]) {
    const [s, d] = got[i]; const all = s.map((v, k) => v + d[k]);
    console.log(`${'AB'[i]} ${[a, b][i]} (${all.length} frames)\n  step   ${row(s)}\n  draw   ${row(d)}\n  frame  ${row(all)}  over 16 ms: ${all.filter((v) => v > 16).length}`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
