// Which moments of play make a long frame. Run: node tools/hitch.cjs http://localhost:8080/ [laptop|phone]
// Every act is done twice, because the first time is the one that builds, uploads and links.
// Per act: the slowest frame in CPU ms, what the act itself took, and the textures, shapes and shaders it added.
// With --why the profiler names what ran in the frames over 16 ms.
// No real GPU here: draw commands are switched off, uploads and shader links are not. Compare versions on one machine, in turn.
const { chromium, devices } = require('playwright');

const VIEWS = { laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, phone: { ...devices['iPhone 15 Pro Max'] } };

(async () => {
  const why = process.argv.includes('--why');
  const [url = 'http://localhost:8080/', view = 'laptop', only] = process.argv.slice(2).filter((a) => a !== '--why');
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] });
  const ctx = await browser.newContext(VIEWS[view]);
  await ctx.addInitScript(() => {
    localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
    localStorage.setItem('punch-face:w3d-cash', '9000');
    const real = WebGL2RenderingContext.prototype.getExtension;
    const none = () => {};
    WebGL2RenderingContext.prototype.getExtension = function get(n) {
      const e = real.call(this, n);
      return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: none, multiDrawArraysWEBGL: none } : e;
    };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = none;
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.goto(url);
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  const cdp = await ctx.newCDPSession(page);
  if (why) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start'); }
  const { rows, slow } = await page.evaluate(async (pick) => {
    const w = window.__punchFace.getWorld3D();
    cancelAnimationFrame(w.raf);
    w.running = false;
    const { renderer: r } = w;
    const $ = (id) => document.getElementById(id);
    const tick = () => new Promise((q) => { const c = new MessageChannel(); c.port1.onmessage = () => q(); c.port2.postMessage(0); });
    const go = (x, z, yaw = 0) => { Object.assign(w.player, { x, z, y: 0, vy: 0 }); w.cameraYaw = yaw; w._snapCamera(); };
    const count = () => [r.info.memory.textures, r.info.memory.geometries, r.info.programs.length];
    // 1.5 s of play, one frame at a time, with room between them for the work the game puts off.
    const slow = [];
    let doing = '';
    function oneFrame() { w._step(1 / 60); w._render(); }
    const frames = async (n = 90, waitFor = null) => {
      let worst = 0; let at = 0; let over = 0;
      let waiting = Boolean(waitFor);
      waitFor?.finally(() => { waiting = false; });
      for (let i = 0; i < n || (waiting && i < 5000); i++) {
        const a = performance.now();
        oneFrame();
        const ms = performance.now() - a;
        if (ms > 16) slow.push([doing, i, a, ms]);
        if (waiting) { n = i + 60; await new Promise((q) => setTimeout(q, 4)); }
        if (ms > worst) { worst = ms; at = i; }
        if (ms > 16) over += 1;
        await tick();
      }
      return { worst, at, over };
    };
    const car = () => w.cars.find((c) => c.id === 'pink-sports') || w.cars.find((c) => c.kind === 'car');
    const far = (x, z) => () => go(x, z);
    const acts = {
      'teleport to Hanoi': far(-146, 420), 'teleport to Ha Long': far(230, 400), 'teleport to the beach': far(180, 0), 'teleport to the hills': far(-250, -200), 'back to the start': far(0, 14),
      'drive off': () => { const c = car(); go(c.x + 2, c.z); w.toggleVehicle(c); },
      'get out': () => { if (w.inCar) w.toggleVehicle(); },
      'open the phone': () => w.cb.onTogglePhone?.() ?? $('w3d-phone-btn')?.click(),
      'tab: tasks': () => $('tab-tasks').click(), 'tab: feed': () => $('tab-feed').click(), 'tab: radio': () => $('tab-radio').click(), 'tab: map': () => $('tab-map').click(), 'tab: book': () => $('tab-dex').click(),
      'close the phone': () => { document.querySelector('#w3d-phone-panel [data-close], #w3d-phone-close, #phone-close')?.click(); },
      'shoot': () => { go(0, 14); w.setTrigger(true); }, 'stop shooting': () => w.setTrigger(false),
      'blast': () => w.combat.logic && w.combat._explode?.(w.player.x + 12, 1, w.player.z + 12, { radius: 4, damage: 1 }),
      'wreck a car': () => { const c = w.cars.find((q) => q.kind === 'car' && !q.npcDriver && q !== w.inCar); go(c.x + 9, c.z); w.wrecks._char(c, true); },
      'confetti': () => w.fireConfetti(),
      'enter a bakery': () => w.enterDoorBuilding('sunny-bakery'), 'leave it': () => w.exitDoorBuilding(),
      'enter a hotel room': () => w.enterDoorBuilding('pastel-tower'), 'leave the hotel': () => w.exitDoorBuilding(),
      'open a shop': () => { go(-34, -147.6); w._step(1 / 60); w.pressAction(); }, 'close the shop': () => $('w3d-shop').close(),
      'night': () => w.setTimeMode('night'), 'day': () => w.setTimeMode('day'),
    };
    const out = [];
    for (const [name, act] of Object.entries(acts)) if (!pick || name.includes(pick)) out.push({ name, act, runs: [] });
    await frames(120);
    for (let pass = 0; pass < 2; pass++) for (const o of out) {
      const before = count();
      const a = performance.now();
      let error = '';
      doing = `${o.name} ${pass + 1}`;
      let promise = null;
      try { promise = o.act(); } catch (e) { error = e.message; }
      const own = performance.now() - a;
      const f = await frames(90, promise?.then ? promise : null);
      const after = count();
      o.runs.push({ own: +own.toFixed(1), worst: +f.worst.toFixed(1), at: f.at, over: f.over, made: after.map((v, i) => v - before[i]), error });
    }
    return { rows: out.map(({ name, runs }) => ({ name, runs })), slow };
  }, only);
  console.log('first time / second time: act ms, worst frame ms (which), frames over 16 ms, new textures/shapes/shaders');
  for (const { name, runs } of rows) console.log(name.padEnd(22), runs.map((q) => `${String(q.own).padStart(6)} ${String(q.worst).padStart(6)} (#${q.at}) ${q.over}  ${q.made.join('/')}${q.error ? ` ! ${q.error}` : ''}`.padEnd(38)).join(' | '));
  if (why) {
    // Line the two clocks up at the first sample inside a frame, then read the samples of each slow frame.
    const { profile } = await cdp.send('Profiler.stop');
    const node = new Map(profile.nodes.map((n) => [n.id, n]));
    const up = new Map();
    for (const n of profile.nodes) for (const k of n.children || []) up.set(k, n.id);
    const nameOf = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`;
    let t = profile.startTime;
    const samples = profile.samples.map((id, i) => { t += profile.timeDeltas[i]; return [t, id, profile.timeDeltas[i]]; });
    const origin = await page.evaluate(() => performance.now()).then((nowMs) => cdp.send('Performance.enable').then(() => cdp.send('Performance.getMetrics')).then((m) => m.metrics.find((x) => x.name === 'Timestamp').value * 1e6 - nowMs * 1000));
    for (const [name, i, a, ms] of slow) {
      const from = origin + a * 1000; const to = from + ms * 1000;
      const sum = new Map();
      for (const [at, id, d] of samples) {
        if (at < from || at > to) continue;
        const seen = new Set();
        for (let q = id; q; q = up.get(q)) { const k = nameOf(node.get(q)); if (!seen.has(k)) { seen.add(k); sum.set(k, (sum.get(k) || 0) + d / 1000); } }
      }
      const top = [...sum].filter(([k]) => !/^\(root\)|^oneFrame|^frames|evaluate|^_step |^_render |^_draw |^\(anonymous\) :/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 9);
      console.log(`\n${name} #${i}: ${ms.toFixed(1)} ms\n   ${top.map(([k, v]) => `${v.toFixed(1)} ${k}`).join('\n   ')}`);
    }
  }
  await browser.close();
})();
