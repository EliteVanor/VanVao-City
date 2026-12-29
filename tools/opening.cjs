// How long the city takes to open. Run: node tools/opening.cjs http://localhost:8080/ [slower] [times]
// `slower` 4 makes the processor four times slower, like a cheap phone. Every time is a new browser with a first and a
// second visit. Per visit in ms: load (the code, already fetched ahead by js/preload.js), build, setup, prepare, the
// whole wait from the press to the lifted screen, and the longest freeze in it. Pictures are not drawn here, only
// prepared. Compare versions in turn on one quiet machine: this one swings by 5 to 10%.
const { chromium } = require('playwright');

(async () => {
  const [url = 'http://localhost:8080/', slower = '1', times = '3'] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (let i = 0; i < Number(times); i++) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(() => {
      const P = WebGL2RenderingContext.prototype; const real = P.getExtension; const none = () => {};
      P.getExtension = function get(n) { const e = real.call(this, n); return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: none, multiDrawArraysWEBGL: none } : e; };
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[k] = none;
      window.freezes = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.freezes.push(e.duration); }).observe({ type: 'longtask', buffered: true });
    });
    for (const visit of ['first', 'second']) {
      const page = await ctx.newPage();
      page.on('pageerror', (e) => console.log('page error:', e.message));
      await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(slower) });
      await page.goto(url);
      await page.waitForTimeout(4000); // the code is fetched ahead in this time
      const t = await page.evaluate(async () => {
        const out = {};
        let from = performance.now();
        const { World3D } = await import(document.querySelector('script[type=module]').src.replace('main.js', 'world3d.js'));
        out.load = performance.now() - from;
        for (const k of ['build', 'setup', 'prepare']) {
          const real = World3D.prototype[k];
          World3D.prototype[k] = function timed(...a) {
            const t0 = performance.now();
            const r = real.apply(this, a);
            const end = (v) => { out[k] = performance.now() - t0; return v; };
            return r?.then ? r.then(end) : end(r);
          };
        }
        window.freezes.length = 0;
        from = performance.now();
        document.getElementById('enter-3d-btn').click();
        const lifted = () => document.getElementById('w3d-opening').classList.contains('done') && window.__punchFace.getWorld3D()?.running;
        while (!lifted()) await new Promise((ok) => { setTimeout(ok, 5); });
        out.wait = performance.now() - from;
        out.freeze = Math.max(0, ...window.freezes);
        return out;
      });
      console.log(visit.padEnd(6), Object.entries(t).map(([k, v]) => `${k} ${String(Math.round(v)).padStart(5)}`).join('  '));
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
