// City watch: plays the city by itself and lists what no player would accept. Run: node tools/watch.cjs http://localhost:8080/ [minutes] [seed] [stars]
// Game minutes, not real ones: one takes about ten seconds here. The player stands at a new place every two minutes.
// With stars (1 to 5) the police are after you the whole time, and their cars are watched too.
// It reports: a car or a walker that stands too long, two cars in one place, somebody inside a wall, a position
// that is no number, errors, and lists that grow. A report is a question, not a verdict: look at the place first.
const { chromium } = require('playwright');

const [url, minutes = '20', seed = '1', stars = '0'] = process.argv.slice(2);
const PLACES = [[0, 14], [56, -112], [56, 44], [-146, 420], [230, 400], [180, 0], [-60, 60], [120, 120], [-120, -60], [16, 180], [-16, -180], [60, 240]];

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = new Map();
  const err = (m) => errors.set(m, (errors.get(m) || 0) + 1);
  page.on('pageerror', (e) => err(e.message));
  page.on('console', (m) => { if (m.type() === 'error') err(m.text().slice(0, 300)); });
  await page.addInitScript((n) => {
    localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
    let a = n >>> 0; // the same luck for the same seed
    Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }, Number(seed) || 1);
  await page.goto(url);
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    w.stop();
    const v = document.querySelector('script[type=module]').src.match(/v=\d+/)[0];
    const { resolveBuildingCollisions, BUILDINGS } = await import(`/js/world3d-logic.js?${v}`);
    const inWall = (o, r) => { const c = resolveBuildingCollisions(o.x, o.z, r, BUILDINGS, o.y || 0, { solidEnterable: true }); return Math.hypot(c.x - o.x, c.z - o.z) > r * 0.6; };
    const seen = new Map(); // problem → { n, first, worst }
    const since = new Map(); // key → seconds it lasts
    const tell = (kind, id, o, s, more = '') => {
      const k = `${kind} @ ${Math.round(o.x / 12) * 12},${Math.round(o.z / 12) * 12}`;
      const e = seen.get(k) || { ids: new Set(), worst: 0, at: `${o.x.toFixed(1)},${o.z.toFixed(1)}`, t: Math.round(w.elapsed), more };
      e.ids.add(id);
      if (s > e.worst) { e.worst = s; e.at = `${o.x.toFixed(1)},${o.z.toFixed(1)}`; e.more = more; }
      seen.set(k, e);
    };
    const lasts = (key, on, dt) => { const s = on ? (since.get(key) || 0) + dt : 0; if (s) since.set(key, s); else since.delete(key); return s; };
    window.__watch = (seconds, x, z, stars) => {
      Object.assign(w.player, { x, z, y: 0, vx: 0, vz: 0 });
      since.clear();
      const dt = 1 / 30;
      for (let i = 0; i < seconds * 30; i++) {
        if (w.combat?.f) w.combat.f.hp = w.combat.f.maxHp;
        w.wanted = { stars, timer: stars ? 999 : 0 };
        w._step(dt);
        if (i % 6) continue;
        const d = dt * 6;
        const cars = w.cars.filter((c) => c.ai && c.loop && (stars || !c.police) && !['heli', 'plane', 'boat'].includes(c.kind));
        for (const c of cars) {
          if (!Number.isFinite(c.x + c.z + c.yaw)) { tell('car: no number', c.id, { x: 0, z: 0 }, 1); continue; }
          const s = lasts(`s${c.id}`, Math.abs(c.speed) < 0.5 && c.wk?.state !== 'wreck' && !c.police, d);
          if (s > 45) tell('car stands', c.id, c, s, `${c.kind} yaw ${c.yaw.toFixed(1)} ${c._busHold ? 'at a stop' : ''} ${c.pass?.phase || ''} player ${Math.hypot(c.x - w.player.x, c.z - w.player.z).toFixed(0)} m away`);
          const wall = lasts(`w${c.id}`, inWall(c, 1), d);
          if (wall > 1) tell('car in a wall', c.id, c, wall, c.kind);
          for (const o of cars) {
            if (o.id <= c.id || Math.abs(o.x - c.x) > 2 || Math.abs(o.z - c.z) > 2) continue;
            const fx = Math.sin(c.yaw); const fz = Math.cos(c.yaw); const dx = o.x - c.x; const dz = o.z - c.z;
            const wide = (q) => (q.kind === 'bike' ? 0.4 : 1); // side by side at a red light is fine, one inside the other is not
            const two = lasts(`t${c.id}|${o.id}`, Math.abs(dx * fx + dz * fz) < 1.7 && Math.abs(dx * fz - dz * fx) < wide(c) + wide(o), d);
            if (two > 1) tell('two cars in one place', `${c.id}+${o.id}`, c, two, `${c.kind} ${o.kind}`);
          }
        }
        for (const n of w.npcs) {
          if (n.dead || n.seatedCarId || !n.mesh?.root) continue;
          if (!Number.isFinite(n.x + n.z)) { tell('walker: no number', n.index, { x: 0, z: 0 }, 1); continue; }
          if (n.y < -0.6) tell('walker under the ground', n.index, n, -n.y);
          const at = since.get(`p${n.index}`);
          if (n.walk && !n.job && !n.role) {
            const moved = !at || Math.hypot(at.x - n.x, at.z - n.z) > 0.4;
            if (moved) since.set(`p${n.index}`, { x: n.x, z: n.z, s: 0 }); else { at.s += d; if (at.s > 60) tell('walker stands', n.index, n, at.s, `${n.walk.waiting ? 'waits' : ''} ${n.crossing ? 'on a zebra' : ''} ${n.cs?.intent || ''}`); }
          }
          const wall = lasts(`n${n.index}`, inWall(n, 0.35), d);
          if (wall > 2) tell('walker in a wall', n.index, n, wall, `${n.job || n.role || ''}`);
        }
      }
      return [...seen].map(([k, e]) => [k, e.ids.size, +e.worst.toFixed(1), e.at, e.t, e.more]);
    };
    window.__size = () => ({ cars: w.cars.length, npcs: w.npcs.length, scene: (() => { let n = 0; w.scene.traverse(() => { n++; }); return n; })(), geos: w.renderer.info.memory.geometries, tex: w.renderer.info.memory.textures });
  });
  const size0 = await page.evaluate(() => window.__size());
  let rows = [];
  for (let k = 0; k < Number(minutes) / 2; k++) rows = await page.evaluate(([x, z, s]) => window.__watch(120, x, z, s), [...PLACES[k % PLACES.length], Number(stars)]);
  const size1 = await page.evaluate(() => window.__size());
  rows.sort((a, b) => a[0].localeCompare(b[0]) || b[2] - a[2]);
  console.log(`${minutes} game minutes, seed ${seed}, ${stars} stars`);
  for (const [k, n, worst, at, t, more] of rows) console.log(`${k}  ×${n}  longest ${worst} s  at ${at}  t=${t}  ${more}`);
  if (!rows.length) console.log('nothing stands, overlaps or hides in a wall');
  console.log('size', JSON.stringify(size0), '→', JSON.stringify(size1));
  for (const [m, n] of errors) console.log(`error ×${n}: ${m}`);
  await browser.close();
})();
