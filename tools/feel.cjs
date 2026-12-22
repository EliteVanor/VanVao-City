// How many frames pass from a key to the first thing you can see move. Run: node tools/feel.cjs http://localhost:8080/
// It steps the city frame by frame (60 a second) and reads what is drawn: bodies, cars and the camera.
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('punch-face:w3d-guide', '{"done":true}'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error', e.message));
  await page.goto(process.argv[2] || 'http://localhost:8080/');
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  const rows = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    cancelAnimationFrame(w.raf);
    w.running = false;
    const DT = 1 / 60;
    const none = { forward: 0, right: 0, climb: 0, sprint: false, dive: false, jump: false, nitro: false, drift: false };
    let inp = none;
    w._readInput = () => ({ ...none, ...inp });
    const run = (n, i = {}) => { inp = i; for (let k = 0; k < n; k++) w._step(DT); };
    const q = w.camera.quaternion;
    const dir = () => Math.atan2(-2 * (q.x * q.z + q.w * q.y), -(1 - 2 * (q.x * q.x + q.y * q.y)));
    const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    /** Frames until `read()` moved by `first`, and until it made 90% of what it does in `span` frames. */
    const time = (i, read, first, span = 45, before = null) => {
      const from = read();
      before?.();
      inp = i;
      const seen = [];
      for (let k = 0; k < span; k++) { w._step(DT); seen.push(Math.abs(read() - from)); }
      const end = seen.at(-1);
      return { first: seen.findIndex((v) => v >= first) + 1, most: seen.findIndex((v) => v >= end * 0.9) + 1 };
    };
    const out = {};
    const foot = () => { w.inCar = null; Object.assign(w.player, { x: 0, y: 0, z: 20, vx: 0, vz: 0, vy: 0, yaw: Math.PI }); w.cameraYaw = 0; w.cameraPitch = 0.3; w._snapCamera(); run(40); };
    const me = w.playerMesh.root.position;
    foot(); out['walk: the body moves'] = time({ forward: 1 }, () => me.z, 0.02, 6);
    foot(); out['jump: the body rises'] = time({ jump: true }, () => me.y, 0.02, 12);
    foot(); let sum = 0; let last = dir(); const total = () => { sum += turn(dir(), last); last = dir(); return sum; };
    out['look: the view turns 30°'] = time({}, total, 0.02, 45, () => { w.cameraYaw += Math.PI / 6; });
    const car = w.cars.find((c) => c.id === 'pink-sports');
    const drive = (speed) => { w.inCar = car; w._steer = 0; Object.assign(car, { x: 0, y: 0, z: 200, yaw: Math.PI, speed, vy: 0, grounded: true, drifting: false, ai: false }); w.cameraYaw = 0; w._snapCamera(); run(30, { forward: speed > 5 ? 0.6 : 0 }); if (speed > 5) car.speed = speed; };
    const root = car.mesh.root; const body = car.mesh.chassis; const wheel = car.mesh.wheels[0];
    drive(0); out['gas: the car moves'] = time({ forward: 1 }, () => root.position.z, 0.005, 6);
    drive(20); out['steer: car or wheels turn'] = time({ forward: 0.6, right: 1 }, () => Math.max(turn(root.rotation.y, Math.PI), Math.abs(wheel.rotation.y)), 0.008, 30);
    drive(20); const start = dir(); out['steer: the view turns'] = time({ forward: 0.6, right: 1 }, () => turn(dir(), start), 0.008, 30);
    drive(25); out['brake: the body dives'] = time({ forward: -1 }, () => body.rotation.x, 0.008, 12);
    drive(20); inp = { forward: 0.6, right: 1 }; let lag = 0;
    for (let k = 0; k < 90; k++) { Object.assign(car, { x: 0, z: 200 }); w._step(DT); if (k > 30) lag = Math.max(lag, turn(w.cameraYaw, car.yaw + Math.PI)); }
    return { out, lag: Math.round((lag * 180) / Math.PI) };
  });
  for (const [k, v] of Object.entries(rows.out)) console.log(`${k.padEnd(28)} first frame ${String(v.first || 'never').padStart(5)}   90% after ${v.most} frames`);
  console.log(`view behind the car in a full turn: ${rows.lag}°`);
  await browser.close();
})();
