// Is version B faster than version A? Run: node tools/pair.cjs http://localhost:8132/ http://localhost:8133/ [laptop|phone] [rounds] [walk|drive|chase] [slow]
// Two servers, two pages, in turn: 60 frames of the same trip on A, then on B, many times. What else this machine
// does hits both, so a difference of about 5% shows (V_127: one version against itself differs by that much), where two runs of measure.cjs in a row differ by 20%.
// Draw commands are off (no real GPU here), uploads are not. Numbers: CPU ms a frame, step and draw.
// walk: on foot along the hotel loop. drive: in a car. chase: in a car with four police stars. slow 4: a processor four times slower.
// With "-" in place of B it lists where the time of A goes, function by function (ms a frame, never slowed).
const { chromium, devices } = require('playwright');

const VIEWS = { laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, phone: { ...devices['iPhone 15 Pro Max'] } };

async function profile(page, frames) {
  await page.evaluate(() => window.batch(300)); // warm
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  await page.evaluate((n) => window.batch(n), frames);
  const { profile: got } = await cdp.send('Profiler.stop');
  const node = new Map(got.nodes.map((n) => [n.id, n]));
  const up = new Map();
  for (const n of got.nodes) for (const k of n.children || []) up.set(k, n.id);
  const name = ({ callFrame: f }) => `${f.functionName || '(no name)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`;
  const self = new Map(); const whole = new Map();
  const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  got.samples.forEach((id, i) => {
    const ms = got.timeDeltas[i] / 1000 / frames; const seen = new Set();
    add(self, name(node.get(id)), ms);
    for (let q = id; q; q = up.get(q)) seen.add(name(node.get(q)));
    for (const k of seen) add(whole, k, ms);
  });
  for (const [title, m] of [['by the function itself', self], ['with what it calls', whole]]) {
    console.log(`\nms a frame, ${title}`);
    for (const [k, v] of [...m].sort((x, y) => y[1] - x[1]).slice(0, 50)) console.log(v.toFixed(3).padStart(7), k);
  }
}

(async () => {
  const [a, b, view = 'laptop', rounds = '30', scene = 'walk', slow = '1'] = process.argv.slice(2);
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
    await page.evaluate((scene) => {
      const w = window.__punchFace.getWorld3D();
      cancelAnimationFrame(w.raf); w.running = false;
      const loop = [[0, 0], [0, -112], [112, -112], [112, 0]];
      let far = 0;
      const car = scene === 'walk' ? null : w.cars.filter((c) => c.kind === 'car' && !c.police).sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0];
      if (car) { Object.assign(w.player, { x: car.x + 1.5, z: car.z, y: 0 }); w.toggleVehicle(); if (!w.inCar) throw new Error('not in a car'); }
      window.batch = async (n) => {
        const step = []; const draw = [];
        for (let i = 0; i < n; i++) {
          far = (far + 0.4) % 448;
          const leg = Math.floor(far / 112); const u = (far % 112) / 112;
          const [ax, az] = loop[leg]; const [bx, bz] = loop[(leg + 1) % 4];
          const yaw = Math.atan2(bx - ax, bz - az);
          Object.assign(w.player, { x: ax + (bx - ax) * u, z: az + (bz - az) * u, yaw, moving: true, health: 100 });
          if (car) { w.inCar ||= car; Object.assign(w.inCar, { x: w.player.x, z: w.player.z, yaw, speed: 24, damage: 0 }); }
          if (scene === 'chase') Object.assign(w.wanted, { stars: 4, timer: 999 });
          w.cameraYaw = w.player.yaw + Math.PI;
          const t0 = performance.now(); w._step(1 / 60);
          const t1 = performance.now(); w._render();
          step.push(t1 - t0); draw.push(performance.now() - t1);
          await new Promise((q) => setTimeout(q, 4));
        }
        return [step, draw];
      };
    }, scene);
    return page;
  };
  if (b === '-') { await profile(await open(a), 900); await browser.close(); return; }
  const pages = [await open(a), await open(b)];
  const got = [[[], []], [[], []]];
  for (const p of pages) await p.evaluate(() => window.batch(300)); // warm
  for (const p of pages) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: Number(slow) });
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
