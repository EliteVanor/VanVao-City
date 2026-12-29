// What a full co-op room costs the host: KB a second over the real link, by kind of message, and ms a frame.
// Run: npm i --no-save peer@1 once, npm start, then node tools/room.cjs [url] [friends]
// The host is the whole game. The friends are only the room code (js/world3d-mp.js) in one empty page: half of them
// stand still, half walk around the host.
const http = require('node:http');
const { chromium } = require('playwright');
const express = require('express');
const { ExpressPeerServer } = require('peer');

const BASE = process.argv[2] || 'http://localhost:8080/';
const FRIENDS = Number(process.argv[3] || 5);
const local = () => {
  let P0;
  Object.defineProperty(window, 'Peer', { configurable: true, get: () => P0, set(P) {
    P0 = class extends P { constructor(id, o) { if (id && typeof id === 'object') { o = id; id = undefined; } super(id, { ...o, host: '127.0.0.1', port: 9000, path: '/', secure: false, config: { iceServers: [] } }); } };
  } });
};

(async () => {
  const app = express();
  const door = http.createServer(app);
  app.use('/', ExpressPeerServer(door, { path: '/' }));
  await new Promise((r) => door.listen(9000, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const open = async (url) => {
    const p = await (await browser.newContext({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 0.5 })).newPage();
    p.on('pageerror', (e) => console.log('error:', e.message));
    await p.addInitScript(local);
    await p.goto(url);
    return p;
  };
  const host = await open(BASE);
  await host.click('#enter-3d-btn', { force: true });
  await host.waitForFunction(() => window.__punchFace.getWorld3D()?.running, null, { timeout: 90000 });
  // The clock is ours: 60 steps a second and no drawing, so that a slow machine does not send less.
  const code = await host.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    w.stop();
    Object.assign(w.player, { x: 0, y: 0, z: 40 });
    const c = await w.mp.createRoom();
    window.steps = { n: 0, ms: 0 };
    setInterval(() => {
      const now = performance.now();
      for (window.last ??= now - 16; window.last + 1000 / 60 <= now; window.last += 1000 / 60) { const t = performance.now(); w._step(1 / 60); window.steps.n++; window.steps.ms += performance.now() - t; }
    }, 8);
    return c;
  });
  const crowd = await open(new URL('css/style.css', BASE).href);
  await crowd.addScriptTag({ url: new URL('vendor/peerjs.min.js', BASE).href });
  const measure = async (label) => {
    await host.waitForTimeout(3000);
    const r = await host.evaluate(async () => {
      const { mp } = window.__punchFace.getWorld3D();
      const conns = [...mp.conns.values()];
      const wire = async () => { let up = 0; let down = 0; for (const c of conns) for (const s of (await c.peerConnection.getStats()).values()) if (s.type === 'data-channel') { up += s.bytesSent; down += s.bytesReceived; } return { up, down }; };
      const kinds = {};
      for (const c of conns) { const send = c.send; c.send = function (m) { const k = kinds[m.t] ||= { n: 0, b: 0 }; k.n++; k.b += JSON.stringify(m).length; return send.call(this, m); }; }
      const a = await wire(); const s = { ...window.steps }; const t = performance.now();
      await new Promise((ok) => setTimeout(ok, 8000));
      const b = await wire(); const sec = (performance.now() - t) / 1000;
      for (const c of conns) delete c.send;
      return { up: (b.up - a.up) / 1024 / sec, down: (b.down - a.down) / 1024 / sec, ms: (window.steps.ms - s.ms) / (window.steps.n - s.n), fps: (window.steps.n - s.n) / sec, kinds: Object.entries(kinds).map(([k, v]) => `${k} ${(v.n / sec).toFixed(0)}/s x ${(v.b / v.n).toFixed(0)} letters`).join(', ') };
    });
    console.log(`${label}: host sends ${r.up.toFixed(1)} KB/s, hears ${r.down.toFixed(1)} KB/s, ${r.ms.toFixed(2)} ms a step at ${r.fps.toFixed(0)}/s\n   ${r.kinds}`);
  };
  await measure('alone');
  for (let i = 0; i < FRIENDS; i++) {
    await crowd.evaluate(async ([base, room, n]) => {
      const main = await (await fetch(base)).text();
      const { WorldMultiplayer } = await import(new URL(`js/world3d-mp.js?v=${main.match(/\?v=(\d+)/)[1]}`, base).href);
      const mp = new WorldMultiplayer({});
      mp.setName(`Ban ${n}`);
      await mp.joinRoom(room);
      let t = 0;
      setInterval(() => {
        t += 1 / 60;
        const a = n % 2 ? t * 0.7 : n;
        mp.tick(1 / 60, { x: Math.sin(a) * 6 + n, y: 0, z: 40 + Math.cos(a) * 6, yaw: a, moving: n % 2 === 1, skin: 'bale', roomPose: null, shot: null, wpn: null, dead: false, stars: 0, carHp: null, carSt: null, carFuse: null });
      }, 1000 / 60);
    }, [BASE, code, i]);
    if (i === 0 || i === FRIENDS - 1) await measure(`${i + 1} friend${i ? 's' : ''}`);
  }
  await browser.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
