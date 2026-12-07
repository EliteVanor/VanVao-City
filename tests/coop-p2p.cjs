// Co-op over a real WebRTC data channel: two browser tabs, real game code.
// Only the signaling server is local (the PeerJS cloud is not always reachable, e.g. in CI sandboxes).
// Run once: npm i --no-save peer@1   Then, with npm start running: node tests/coop-p2p.cjs
// Set SHOT_DIR=<folder> to save what the host sees.
const assert = require('node:assert/strict');
const http = require('node:http');
const { chromium } = require('playwright');
const express = require('express');
const { ExpressPeerServer } = require('peer');
const OUT = process.env.SHOT_DIR || null;
const init = () => {
  let wrapped;
  Object.defineProperty(window, 'Peer', {
    configurable: true,
    get() { return wrapped; },
    set(P) {
      wrapped = class extends P {
        constructor(id, opts) {
          if (id && typeof id === 'object') { opts = id; id = undefined; }
          super(id, { ...(opts || {}), host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } });
        }
      };
    },
  });
};
(async () => {
  const app = express();
  const signal = http.createServer(app);
  app.use('/', ExpressPeerServer(signal, { path: '/' }));
  await new Promise((r) => signal.listen(9000, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const errors = [];
  const open = async (name) => {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } });
    await ctx.addInitScript(init);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await p.goto('http://localhost:8080/');
    await p.click('#enter-3d-btn', { force: true });
    await p.waitForFunction(() => window.__punchFace.getWorld3D()?.running, null, { timeout: 90000 });
    return p;
  };
  const host = await open('host');
  const guest = await open('guest');
  const code = await host.evaluate(() => window.__punchFace.getWorld3D().mp.createRoom());
  const joined = await guest.evaluate((c) => window.__punchFace.getWorld3D().mp.joinRoom(c), code);
  await host.waitForFunction(() => window.__punchFace.getWorld3D().remotePlayers.size === 1, null, { timeout: 30000 });
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().remotePlayers.size === 1, null, { timeout: 30000 });

  // Guest glides: high up, falling, so the game itself opens the parachute.
  await guest.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.player.x = 6; w.player.z = 30; w.player.y = 40; w.player.vy = -12;
    return w.player.x;
  });
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 40; w.player.y = 0; });
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().player.parachute, null, { timeout: 15000 });
  await host.waitForFunction(() => [...window.__punchFace.getWorld3D().remotePlayers.values()][0].pose === 'chute', null, { timeout: 10000 });
  const glide = await host.evaluate(() => { const rp = [...window.__punchFace.getWorld3D().remotePlayers.values()][0]; return { pose: rp.pose, chute: rp.chute?.visible, y: +rp.y.toFixed(1) }; });
  if (OUT) await host.screenshot({ path: OUT + '/coop2-host-sees-glide.png' });

  // Guest walks into the sea, so the game itself switches to swimming.
  const sea = await guest.evaluate(async () => {
    const L = await import('./js/world3d-logic.js?v=22');
    const w = window.__punchFace.getWorld3D();
    let s = null;
    for (let x = 200; x < 260 && !s; x += 2) if (L.isWaterPoint(x, 40) && L.isWaterPoint(x + 8, 40)) s = { x: x + 4, z: 40 };
    w.player.parachute = false; w.player.x = s.x; w.player.z = s.z; w.player.y = 0; w.player.vy = 0;
    return s;
  });
  await host.evaluate((s) => { const w = window.__punchFace.getWorld3D(); w.player.x = s.x - 7; w.player.z = s.z; w.player.y = 0; }, sea);
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().player.swimming, null, { timeout: 15000 });
  await host.waitForFunction(() => [...window.__punchFace.getWorld3D().remotePlayers.values()][0].pose === 'swim', null, { timeout: 10000 });
  await host.waitForTimeout(1200);
  const swim = await host.evaluate(() => { const rp = [...window.__punchFace.getWorld3D().remotePlayers.values()][0]; return { pose: rp.pose, chute: Boolean(rp.chute?.visible), rootY: +rp.mesh.root.position.y.toFixed(2) }; });
  if (OUT) await host.screenshot({ path: OUT + '/coop2-host-sees-swim.png' });

  // Guest leaves: host frees the friend and the canopy.
  await guest.evaluate(() => window.__punchFace.getWorld3D().mp.leave());
  await host.waitForFunction(() => window.__punchFace.getWorld3D().remotePlayers.size === 0, null, { timeout: 15000 });
  assert.equal(joined, code, 'guest joined the host room');
  assert.equal(glide.pose, 'chute');
  assert.ok(glide.chute, "host sees the guest's canopy");
  assert.equal(swim.pose, 'swim');
  assert.equal(swim.chute, false, 'canopy hidden once swimming');
  assert.ok(swim.rootY < -0.7, `guest sits low in the water (y=${swim.rootY})`);
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`co-op p2p ok: room ${code}, host saw the guest glide (y=${glide.y}) and swim (y=${swim.rootY}), then leave`);
  await browser.close();
  // The signaling server keeps websockets open, so close() alone would leave the process running.
  signal.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
