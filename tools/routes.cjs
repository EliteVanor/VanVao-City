// Routes: a robot walks every sidewalk and drives every lane as the player would, in an empty street.
// It lists each spot where you get stuck or hit something. Then it checks that you can get to every door (on foot
// or swimming), that F opens that door and not another one, and that every room lets you out again.
// Run: node tools/routes.cjs http://localhost:8080/ [walk|drive|doors]
// Run it after placing anything near a road (stalls, trees, a festival).
const { chromium } = require('playwright');

const [url, only] = process.argv.slice(2);

async function route(browser, mode) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log('error', e.message));
  await page.addInitScript(() => localStorage.setItem('punch-face:w3d-guide', '{"done":true}'));
  await page.goto(url);
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  const rows = await page.evaluate(async (how) => {
    const w = window.__punchFace.getWorld3D();
    w.stop();
    const input = { forward: 1, right: 0, climb: 0, sprint: false, jump: false, nitro: false, drift: false };
    w._readInput = () => input;
    const dt = 1 / 30;
    const step = () => { w.wanted = { stars: 0, timer: 0 }; if (w.combat?.f) w.combat.f.hp = w.combat.f.maxHp; w._step(dt); };
    // An empty street: only what is built counts.
    for (const c of w.cars) if (c.ai) { c.ai = false; c.x += 3000; }
    for (const n of w.npcs) n.x += 3000;
    w._stepNpcs = () => {};
    w._stepTraffic = () => {};
    const out = [];
    const at = (o) => `${o.x.toFixed(1)}, ${o.z.toFixed(1)}`;
    let m = 0;
    if (how === 'walk') {
      const { nodes } = w._sidewalkGraph();
      const me = () => w.player;
      nodes.forEach((a, i) => {
        for (const e of a.edges) {
          if (e.to < i) continue;
          const to = nodes[e.to];
          Object.assign(me(), { x: a.x, z: a.z, y: 0, vx: 0, vz: 0, vy: 0 });
          m += e.len;
          for (let t = 0, still = 0; t < e.len / 3 + 8; t += dt) {
            const dx = to.x - me().x;
            const dz = to.z - me().z;
            if (Math.hypot(dx, dz) < 0.8) break;
            w.cameraYaw = Math.atan2(-dx, -dz);
            const { x, z } = me();
            step();
            still = Math.hypot(me().x - x, me().z - z) / dt < 1 ? still + dt : 0;
            if (still > 1) { out.push(`stuck on foot at ${at(me())} on the way ${at(a)} → ${at(to)}`); break; }
          }
        }
      });
      return [...out, `walked ${Math.round(m)} m`];
    }
    const v = document.querySelector('script[type=module]').src.match(/v=\d+/)[0];
    const { TRAFFIC_LOOP_CENTERS, trafficLane, doorPoint } = await import(`/js/world3d-city-logic.js?${v}`);
    if (how === 'doors') {
      const L = await import(`/js/world3d-logic.js?${v}`);
      const cell = 0.5;
      const N = 2400; // 1200 m wide, the whole map
      const mid = N / 2;
      const free = (x, z) => {
        const c = L.resolveBuildingCollisions(x, z, L.PLAYER_RULES.radius, L.BUILDINGS, 0, { solidEnterable: true, allowWater: true });
        return Math.hypot(c.x - x, c.z - z) < 0.05 && !L.resolvePropCollisions(x, z, L.PLAYER_RULES.radius, w.propGrid, 0).hit;
      };
      // Everywhere you can get to from the start: 1 = yes, 2 = blocked.
      const seen = new Uint8Array(N * N);
      const todo = [(mid + 40) * N + mid];
      seen[todo[0]] = 1;
      while (todo.length) {
        const k = todo.pop();
        const i = k % N;
        const j = (k - i) / N;
        for (const [x, y] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          if (x < 0 || y < 0 || x >= N || y >= N || seen[y * N + x]) continue;
          const ok = free((x - mid) * cell, (y - mid) * cell);
          seen[y * N + x] = ok ? 1 : 2;
          if (ok) todo.push(y * N + x);
        }
      }
      const real = window.setTimeout;
      window.setTimeout = (f, ms, ...a) => real(f, ms === 180 ? 0 : ms, ...a); // the door's fade
      w.running = true;
      const doors = L.BUILDINGS.filter((b) => b.doorEnterable);
      for (const b of doors) {
        const d = doorPoint(b, 1.4);
        let near = Infinity;
        for (let a = -6; a <= 6; a++) for (let c = -6; c <= 6; c++) {
          const x = Math.round(d.x / cell) + mid + a;
          const y = Math.round(d.z / cell) + mid + c;
          if (seen[y * N + x] === 1) near = Math.min(near, Math.hypot((x - mid) * cell - d.x, (y - mid) * cell - d.z));
        }
        if (near > 3) out.push(`no way to the door of ${b.id} at ${at(d)}`);
        const opens = L.findNearestDoorBuilding(d.x, d.z, 0);
        if (opens !== b) out.push(`the door of ${b.id} opens ${opens?.id}`);
        Object.assign(w.player, { x: d.x, z: d.z, y: 0, vx: 0, vz: 0, vy: 0 });
        await w.enterDoorBuilding(b);
        if (w.activeDoorBuilding !== b) { out.push(`cannot go into ${b.id}`); continue; }
        await w.exitDoorBuilding();
        if (w.activeDoorBuilding) { out.push(`no way out of ${b.id}`); break; }
        if (!free(w.player.x, w.player.z)) out.push(`${b.id} puts you in a wall or a post at ${at(w.player)}`);
      }
      return [...out, `tried ${doors.length} doors`];
    }
    const car = w.cars.find((c) => c.id === 'red-coupe');
    w.inCar = car;
    for (const name of Object.keys(TRAFFIC_LOOP_CENTERS)) {
      const pts = trafficLane(name, 'car');
      Object.assign(car, { x: pts[0][0], z: pts[0][1], y: 0, speed: 0, yaw: Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), vx: 0, vz: 0 });
      let i = 1;
      for (let t = 0, still = 0, hits = 0; t < 220 && i <= pts.length && hits < 12; t += dt) {
        const q = pts[i % pts.length];
        const dx = q[0] - car.x;
        const dz = q[1] - car.z;
        const d = Math.hypot(dx, dz);
        if (d < 7) { i++; continue; }
        const turn = Math.atan2(dx, dz) - car.yaw;
        input.right = Math.max(-1, Math.min(1, -Math.atan2(Math.sin(turn), Math.cos(turn)) * 2.5));
        input.forward = d < 26 && car.speed > 9 ? -0.4 : car.speed > 17 ? 0 : 1;
        const was = { x: car.x, z: car.z, speed: car.speed };
        step();
        m += Math.hypot(car.x - was.x, car.z - was.z);
        if (was.speed - car.speed > 3) { out.push(`${name}: hit something at ${at(car)}, ${was.speed.toFixed(0)} to ${car.speed.toFixed(0)} m/s`); hits++; }
        still = Math.abs(car.speed) < 1 ? still + dt : 0;
        if (still > 3) { out.push(`${name}: stuck at ${at(car)}`); car.x += (dx / d) * 16; car.z += (dz / d) * 16; still = 0; hits++; }
      }
      if (i <= pts.length) out.push(`${name}: not finished, leg ${i}`);
    }
    return [...out, `drove ${Math.round(m)} m`];
  }, mode);
  console.log(rows.join('\n'));
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const mode of only ? [only] : ['walk', 'drive', 'doors']) await route(browser, mode);
  await browser.close();
})();
