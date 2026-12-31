// Co-op over a real WebRTC data channel: two browser tabs, real game code.
// Only the signaling server is local (the PeerJS cloud is not always reachable, e.g. in CI sandboxes).
// Run once: npm i --no-save peer@1   Then, with npm start running: node tests/coop-p2p.cjs
// Set SHOT_DIR=<folder> to save what the host sees.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const express = require('express');
const { ExpressPeerServer } = require('peer');
const party98 = require('./coop-party.cjs');
const OUT = process.env.SHOT_DIR || null;
const BASE = process.env.BASE_URL || 'http://localhost:8080/';
const init = () => {
  if (!localStorage.getItem('punch-face:comfort')) localStorage.setItem('punch-face:comfort', '{"festival":"off"}'); // V_96: not today's date
  let wrapped;
  let fx26guest = {};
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
  // V_126: the last friend's page is on a public address, and a browser keeps those away from a server on this machine
  // (ours, here). The game's own meeting server is public, so players never meet this rule.
  const off = ['WebRtcHideLocalIpsWithMdns', 'LocalNetworkAccessChecks', 'LocalNetworkAccessChecksWebSockets', 'BlockInsecurePrivateNetworkRequests'];
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', `--disable-features=${off.join(',')}`] });
  const errors = [];
  const open = async (name) => {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: OUT ? 1 : 0.5 });
    await ctx.addInitScript(init);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await p.goto(BASE);
    await p.click('#enter-3d-btn', { force: true });
    await p.waitForFunction(() => window.__punchFace.getWorld3D()?.running, null, { timeout: 90000 });
    return p;
  };
  const host = await open('host');
  const guest = await open('guest');
  const code = await host.evaluate(() => window.__punchFace.getWorld3D().mp.createRoom());
  // Two swiftshader tabs at a few fps starve the WebRTC handshake past the 9 s join timer (main
  // too): pause both worlds for the join (51 ms then), and start them again. Real phones run 30+ fps.
  for (const pg of [host, guest]) await pg.evaluate(() => window.__punchFace.getWorld3D().stop());
  const joined = await guest.evaluate((c) => window.__punchFace.getWorld3D().mp.joinRoom(c), code);
  for (const pg of [host, guest]) await pg.evaluate(() => window.__punchFace.getWorld3D().start());
  await host.waitForFunction(() => window.__punchFace.getWorld3D().remotePlayers.size === 1, null, { timeout: 30000 });
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().remotePlayers.size === 1, null, { timeout: 30000 });

  if (process.env.ONLY === 'party') {
    const o = await party98(host, guest, OUT);
    console.log(JSON.stringify(o));
    party98.check(assert, o);
    assert.deepEqual(errors, [], 'no page errors');
    process.exit(0);
  }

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
    const L = await import('./js/world3d-logic.js?v=137');
    const w = window.__punchFace.getWorld3D();
    let s = null;
    for (let x = 200; x < 260 && !s; x += 2) if (L.isWaterPoint(x, 40) && L.isWaterPoint(x + 8, 40)) s = { x: x + 4, z: 40 };
    w.player.parachute = false; w.player.x = s.x; w.player.z = s.z; w.player.y = 0; w.player.vy = 0;
    return s;
  });
  await host.evaluate((s) => { const w = window.__punchFace.getWorld3D(); w.player.x = s.x - 7; w.player.z = s.z; w.player.y = 0; }, sea);
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().player.swimming, null, { timeout: 15000 });
  await host.waitForFunction(() => [...window.__punchFace.getWorld3D().remotePlayers.values()][0].pose === 'swim', null, { timeout: 10000 });
  // The remote height eases down from the glide (36 m), slower at headless fps: wait for it to settle.
  // The wait hands over what it saw: a second look comes a frame later, and the swimmer bobs.
  const seaView = await host.waitForFunction((late) => {
    const rp = [...window.__punchFace.getWorld3D().remotePlayers.values()][0];
    const y = rp.mesh.root.position.y;
    return (y < -0.7 || performance.now() > late) && { pose: rp.pose, chute: Boolean(rp.chute?.visible), rootY: y };
  }, await host.evaluate(() => performance.now() + 180000), { timeout: 200000 }); // game progress: 180 s
  const swim = await seaView.jsonValue();
  if (OUT) await host.screenshot({ path: OUT + '/coop2-host-sees-swim.png' });

  // V_26: the host sees the guest's gun, their shot tracer, a car they blow up (it is a wreck on
  // the host's screen too) and their death. Visuals only: no PvP, each screen keeps its NPCs.
  await host.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    window.__fx = {};
    const orig = w.combat.remoteFx.bind(w.combat);
    w.combat.remoteFx = (fx, name) => { window.__fx[fx.k] = (window.__fx[fx.k] || 0) + 1; return orig(fx, name); };
    w.player.x = 0; w.player.z = 40; w.player.y = 0;
  });
  const car26 = await guest.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    // V_56: the host owns the parked car and blows it up, so the blast goes host -> guest now.
    window.__fx = {};
    const orig = w.combat.remoteFx.bind(w.combat);
    w.combat.remoteFx = (fx, name) => { window.__fx[fx.k] = (window.__fx[fx.k] || 0) + 1; return orig(fx, name); };
    w.player.swimming = false; w.player.x = 4; w.player.z = 40; w.player.y = 0;
    w.combat.lo = { ...w.combat.lo, owned: [...new Set([...w.combat.lo.owned, 'pocket-pistol'])] };
    w.combat.equip('pocket-pistol');
    const car = w.cars.find((c) => !c.ai && c.kind === 'car' && !c.police && (c.y || 0) < 0.5);
    return car.id;
  });
  await host.waitForFunction(() => [...window.__punchFace.getWorld3D().remotePlayers.values()][0].gunId === 'pocket-pistol', null, { timeout: 15000 });
  await guest.evaluate(() => window.__punchFace.getWorld3D().combat.setTrigger(true));
  await host.waitForFunction(() => window.__fx.shot > 0, null, { timeout: 15000 });
  await guest.evaluate(() => window.__punchFace.getWorld3D().combat.setTrigger(false));
  // The fuse runs on game time (dt is clamped at 0.05 s a frame): at swiftshader's 2 fps a 4 s fuse
  // takes minutes, so cut it short once the car is burning.
  // V_56: the host owns a parked car, so the guest's damage goes to the host, which burns it,
  // blows it up and sends the wreck back.
  await guest.evaluate((id) => { const w = window.__punchFace.getWorld3D(); const c = w.cars.find((x) => x.id === id); w.wrecks.damageCar(c, 999, { byPlayer: true }); }, car26);
  await host.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'burning', car26, { timeout: 30000 });
  await host.evaluate((id) => { const c = window.__punchFace.getWorld3D().cars.find((x) => x.id === id); c.wk.fuse = Math.min(c.wk.fuse, 0.05); }, car26);
  await host.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'wreck', car26, { timeout: 60000 });
  await guest.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'wreck', car26, { timeout: 30000 });
  fx26guest = await guest.waitForFunction(() => window.__fx.carboom > 0, null, { timeout: 30000 }).then(() => guest.evaluate(() => ({ ...window.__fx })), () => guest.evaluate(() => ({ ...window.__fx })));
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.combat.hurtPlayer(9999); });
  await host.waitForFunction(() => window.__fx.die > 0 && [...window.__punchFace.getWorld3D().remotePlayers.values()][0].dead, null, { timeout: 15000 });
  const fx26 = await host.evaluate(() => ({ ...window.__fx, hidden: ![...window.__punchFace.getWorld3D().remotePlayers.values()][0].mesh.root.visible }));
  await guest.evaluate(() => window.__punchFace.getWorld3D().combat._respawn());
  await host.waitForFunction(() => ![...window.__punchFace.getWorld3D().remotePlayers.values()][0].dead, null, { timeout: 15000 });

  // V_56: vehicles. The host runs traffic and lights; the guest's copy follows. A car the guest
  // drives belongs to the guest: the host's blast goes to the guest, who is hurt and thrown out,
  // and both see the wreck. A wreck far from the guest still reaches them. The host respawns it.
  const v56 = {};
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 4; w.player.z = 40; w.player.y = 0; w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp, armor: 0 }; });
  await guest.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return w.cars.some((c) => c.net && w.elapsed - c.net.at < 1.2); }, null, { timeout: 30000 });
  v56.lights = await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { off: w._lightOffset, guestT: (w.elapsed + w._lightOffset) % 16 }; });
  v56.hostLightT = await host.evaluate(() => window.__punchFace.getWorld3D().elapsed % 16);
  // A moving traffic car near the guest: the same spot on both screens (within lag).
  const trafficId = await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); return w.cars.filter((c) => c.ai && c.loop && !c.remoteDriverId).sort((a, b) => Math.hypot(a.x - 4, a.z - 40) - Math.hypot(b.x - 4, b.z - 40))[0].id; });
  await guest.waitForFunction((id) => { const w = window.__punchFace.getWorld3D(); const c = w.cars.find((x) => x.id === id); return c.net && w.elapsed - c.net.at < 1.2; }, trafficId, { timeout: 30000 });
  const posOf = (pg, id) => pg.evaluate((cid) => { const c = window.__punchFace.getWorld3D().cars.find((x) => x.id === cid); return { x: c.x, z: c.z }; }, id);
  const [ph, pgst] = await Promise.all([posOf(host, trafficId), posOf(guest, trafficId)]);
  v56.trafficGap = Math.hypot(ph.x - pgst.x, ph.z - pgst.z);
  // The guest drives a parked car.
  const drive56 = await guest.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const car = w.cars.find((c) => !c.ai && c.kind === 'car' && !c.police && (c.y || 0) < 0.5 && c.wk.state === 'ok' && !c.remoteDriverId && Math.hypot(c.x, c.z) < 140);
    w.player.x = car.x + 2; w.player.z = car.z; w.player.y = 0;
    w.toggleVehicle();
    return { id: car.id, inCar: w.inCar?.id || null, hp0: w.combat.f.hp };
  });
  await host.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).remoteDriverId, drive56.id, { timeout: 30000 }).catch(async (e) => {
    const dump = (pg) => pg.evaluate((id) => { const w = window.__punchFace.getWorld3D(); const c = w.cars.find((x) => x.id === id); return { seats: c.seatsState, rd: c.remoteDriverId, wk: c.wk.state, inCar: w.inCar?.id || null, peers: [...w.remotePlayers.values()].map((r) => [r.inCarId, r.seatIndex]) }; }, drive56.id);
    console.log('V_56 host', JSON.stringify(await dump(host)), 'guest', JSON.stringify(await dump(guest)));
    throw e;
  });
  // A friend's car takes hits only with PvP on (friendly fire stays off otherwise).
  v56.hitSent = await host.evaluate((id) => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 40; w.mp.setPvp(true); const ok = w.wrecks.damageCar(w.cars.find((c) => c.id === id), 999, { byPlayer: true }); w.mp.setPvp(false); return ok; }, drive56.id);
  await guest.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'burning', drive56.id, { timeout: 30000 });
  v56.hostBurnSeen = await host.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'burning', drive56.id, { timeout: 30000 }).then(() => true, () => false);
  await guest.evaluate((id) => { const c = window.__punchFace.getWorld3D().cars.find((x) => x.id === id); c.wk.fuse = Math.min(c.wk.fuse, 0.05); }, drive56.id);
  await guest.waitForFunction((id) => { const w = window.__punchFace.getWorld3D(); return w.cars.find((c) => c.id === id).wk.state === 'wreck' && !w.inCar; }, drive56.id, { timeout: 60000 });
  await host.waitForFunction((id) => { const c = window.__punchFace.getWorld3D().cars.find((x) => x.id === id); return c.wk.state === 'wreck' && !c.remoteDriverId; }, drive56.id, { timeout: 30000 });
  v56.thrown = await guest.evaluate((hp0) => { const w = window.__punchFace.getWorld3D(); return { inCar: Boolean(w.inCar), hurt: w.combat.f.hp < hp0 }; }, drive56.hp0);
  // A car far from the guest blows up on the host: the guest still gets the wreck.
  const far56 = await host.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const car = w.cars.find((c) => c.kind === 'car' && !c.remoteDriverId && c.wk.state === 'ok' && Math.hypot(c.x - 4, c.z - 40) > 200);
    w.wrecks.damageCar(car, 999);
    car.wk.fuse = 0.05;
    return car.id;
  });
  await guest.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'wreck', far56, { timeout: 60000 });
  // The host respawns the first wreck once nobody is near: the guest's copy comes back too.
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = -200; w.player.z = -200; });
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = -210; w.player.z = -200; });
  await host.waitForFunction(() => { const rp = [...window.__punchFace.getWorld3D().remotePlayers.values()][0]; return rp && Math.hypot(rp.x + 200, rp.z + 200) < 3; }, null, { timeout: 30000 });
  await host.evaluate((id) => { const c = window.__punchFace.getWorld3D().cars.find((x) => x.id === id); c.wk.wreckT = 99; }, drive56.id);
  await host.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'ok', drive56.id, { timeout: 60000 });
  await guest.waitForFunction((id) => window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'ok', drive56.id, { timeout: 60000 });
  // Two drivers for one car: the host keeps it, the guest is told to get out.
  const contest = await host.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const car = w.cars.find((c) => !c.ai && c.kind === 'car' && !c.police && c.wk.state === 'ok' && !c.remoteDriverId && Math.hypot(c.x + 200, c.z + 200) < 120)
      || w.cars.find((c) => !c.ai && c.kind === 'car' && c.wk.state === 'ok' && !c.remoteDriverId);
    w.player.x = car.x + 2; w.player.z = car.z; w.player.y = 0;
    w.toggleVehicle();
    return { id: car.id, hostIn: w.inCar?.id === car.id };
  });
  await guest.evaluate((id) => {
    const w = window.__punchFace.getWorld3D();
    const car = w.cars.find((c) => c.id === id);
    // Race: this screen has not heard yet that the host sat down first.
    car.remoteDriverId = null; car.seatsState = car.seatsState.map(() => null);
    w.player.x = car.x - 2; w.player.z = car.z; w.player.y = 0;
    w.toggleVehicle();
  }, contest.id);
  v56.guestTried = await guest.evaluate((id) => window.__punchFace.getWorld3D().inCar?.id === id, contest.id);
  await guest.waitForFunction((id) => window.__punchFace.getWorld3D().inCar?.id !== id, contest.id, { timeout: 30000 });
  v56.hostKept = await host.evaluate((id) => window.__punchFace.getWorld3D().inCar?.id === id, contest.id);
  await host.evaluate(() => window.__punchFace.getWorld3D().toggleVehicle());
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 40; });

  // V_90: a guest's own car keeps its paint and tuning while the guest drives it, and the host sees the paint.
  await guest.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    if (w.inCar) w.toggleVehicle();
    const car = w.garage.car('purple-buggy');
    w.cash = 9999;
    w.garage.do('buy', car.id);
    w.garage.do('paint', car.id, '#ff4fd8');
    w.garage.do('tune', car.id, 'engine');
    Object.assign(w.player, { x: car.x + 2, y: car.y, z: car.z });
    w.toggleVehicle(car);
  });
  await host.waitForFunction(() => { const c = window.__punchFace.getWorld3D().garage.car('purple-buggy'); return c.remoteDriverId && c.customColor === '#ff4fd8'; }, null, { timeout: 60000 });
  const own90 = await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); const c = w.inCar; const out = { id: c?.id, color: c?.customColor, fast: c?.maxSpeed > 27, saved: JSON.parse(localStorage.getItem('punch-face:w3d-garage')).cars }; w.toggleVehicle(); return out; });
  // V_91: the host opens a shift, the guest joins as second cook, makes one dish, and both are paid for it.
  // The shots above left the guest a wanted star, and a wanted player gets no job.
  const cook = (pg) => pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); if (w.inCar) w.toggleVehicle(); w.back91 = { x: w.player.x, y: w.player.y, z: w.player.z }; Object.assign(w.player, { x: -38, y: 0, z: -36 }); w.wanted = { stars: 0, timer: 0 }; return w.kitchen.show('cafe-van'); });
  const kit91 = { host: await cook(host), guest: await cook(guest) };
  await host.evaluate(() => window.__punchFace.getWorld3D().kitchen.start());
  await guest.waitForSelector('#w3d-kitchen [data-menu=help]', { timeout: 30000 });
  await guest.evaluate(() => document.querySelector('#w3d-kitchen [data-menu=help]').click());
  await host.waitForFunction(() => window.__punchFace.getWorld3D().kitchen.run.cooks === 2, null, { timeout: 30000 });
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().kitchen.run.orders.length > 0, null, { timeout: 30000 });
  await guest.evaluate(async () => {
    const k = window.__punchFace.getWorld3D().kitchen;
    const o = k._active();
    for (const s of [...o.steps]) { k.pourT = 0.62 * 1.1; k.tap(s); await new Promise((r) => setTimeout(r, 120)); }
  });
  await host.waitForFunction(() => window.__punchFace.getWorld3D().kitchen.run.served === 1, null, { timeout: 30000 });
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().kitchen.run.served === 1, null, { timeout: 30000 });
  await host.evaluate(() => { window.__punchFace.getWorld3D().kitchen.run.t = 0.01; });
  const done91 = (pg) => pg.waitForFunction(() => !window.__punchFace.getWorld3D().kitchen.run, null, { timeout: 30000 })
    .then(() => pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.kitchen.close(); const paid = document.getElementById('w3d-kit-result').textContent; const { x, y, z } = w.back91; Object.assign(w.player, { x, y, z }); return { paid, shut: document.getElementById('w3d-kitchen').hidden }; }));
  Object.assign(kit91, { hostPay: await done91(host), guestPay: await done91(guest) });
  // V_112: two players in one lion. The guest joins, the host picks the dance, both dance the same one, each moves their half on both screens.
  const lion = (pg) => pg.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    w.back112 = { x: w.player.x, y: w.player.y, z: w.player.z, cash: w.cash };
    w.wanted = { stars: 0, timer: 0 };
    w.setComfort({ festival: 'tet' });
    w.tet.save.told = true;
    Object.assign(w.player, { x: 131.4, y: 0, z: 481.6, vx: 0, vz: 0 });
    for (let i = 0; i < 300 && !w.tet.built; i++) await new Promise((r) => setTimeout(r, 100));
    return w.tet.act();
  });
  const tet112 = { host: await lion(host), guest: await lion(guest) };
  for (const pg of [host, guest]) await pg.waitForFunction(() => window.__punchFace.getWorld3D().tet.mate, null, { timeout: 30000 });
  await host.evaluate(() => document.querySelector('[data-song="lan-xom"][data-level="hard"]').click());
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().karaoke.run, null, { timeout: 30000 });
  tet112.roles = await Promise.all([host, guest].map((pg) => pg.evaluate(() => window.__punchFace.getWorld3D().tet.role)));
  // each plays by a clock of its own, so a slow test machine misses no beat
  const dance = (pg) => pg.evaluate(async () => {
    const { karaoke } = window.__punchFace.getWorld3D();
    let t = 0;
    karaoke.sound.stop();
    karaoke.sound = { now: () => t, sing() {}, stop() {} };
    for (const q of karaoke.run.notes) { t = q.t; karaoke.tap(q.lane); await new Promise((r) => setTimeout(r, 90)); }
    window.__end112 = () => { t = 1e3; };
    return karaoke.run.notes.at(-1).lane;
  });
  tet112.lanes = await Promise.all([dance(host), dance(guest)]);
  const both = (pg, lane) => pg.waitForFunction((l) => window.__punchFace.getWorld3D().tet.half.every((h) => h.to === l), lane, { timeout: 30000 }).then(() => true);
  tet112.moved = [await both(host, tet112.lanes[1]), await both(guest, tet112.lanes[0])];
  await Promise.all([host, guest].map((pg) => pg.evaluate(() => { window.__end112(); })));
  const duo = (pg) => pg.waitForFunction(() => window.__punchFace.getWorld3D().book.p.nums.tetDuos >= 1, null, { timeout: 30000 }).then(() => true);
  tet112.duo = [await duo(host), await duo(guest)];
  await guest.evaluate(() => window.__punchFace.getWorld3D().karaoke.close());
  tet112.alone = await host.waitForFunction(() => { const { tet } = window.__punchFace.getWorld3D(); return !tet.mate && tet.role === 'both'; }, null, { timeout: 30000 }).then(() => true);
  for (const pg of [host, guest]) await pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.karaoke.close(); w.setComfort({ festival: 'off' }); const { cash, ...p } = w.back112; Object.assign(w.player, p); w.cash = cash; });
  assert.deepEqual(tet112, { host: true, guest: true, roles: ['head', 'tail'], lanes: tet112.lanes, moved: [true, true], duo: [true, true], alone: true }, `v112: ${JSON.stringify(tet112)}`);
  // V_116: the host's home. The guest gets it, walks in and sees the same furniture; the host moves a sofa and the guest sees it;
  // a broken layout costs the broken pieces and nothing else; a quick phrase arrives in words.
  await host.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.back116 = { p: { x: w.player.x, y: w.player.y, z: w.player.z }, cash: w.cash, book: w.home.book };
    w.home.book = { homes: new Map([['pink-house', { style: 4, cells: new Map([[0, { id: 'sofa', rot: 0, v: 0 }], [3, { id: 'be-ca', rot: 0, v: 7 }]]) }]]), store: new Map() };
    w.home.dirty = true;
  });
  const hostId = await host.evaluate(() => window.__punchFace.getWorld3D().mp.myId);
  await guest.waitForFunction((id) => window.__punchFace.getWorld3D().home.friends.get(id)?.get('pink-house')?.cells.size === 2, hostId, { timeout: 30000 });
  const inRoom = (pg) => pg.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return w.activeDoorBuilding?.id === 'pink-house' && !w._doorBusy; }, null, { timeout: 30000 });
  await host.evaluate(() => { window.__punchFace.getWorld3D().home.go('pink-house'); });
  await inRoom(host);
  await guest.waitForFunction((id) => /~/.test(window.__punchFace.getWorld3D().remotePlayers.get(id)?.interiorId || ''), hostId, { timeout: 30000 });
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.back116 = { p: { x: w.player.x, y: w.player.y, z: w.player.z }, cash: w.cash }; w.enterDoorBuilding('pink-house'); });
  await inRoom(guest);
  const home116 = {};
  home116.guest = await guest.evaluate((id) => { const w = window.__punchFace.getWorld3D(); return [w.home.at?.owner === id, w.interiorState.layout.style ?? w.home.at?.home.style, w.home.do({ act: 'away', cell: 0 })]; }, hostId);
  home116.meet = await host.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return [...w.remotePlayers.values()][0]?.interiorId === w._roomId() && w.book.p.nums.homeGuests >= 1; }, null, { timeout: 30000 }).then(() => true);
  await host.evaluate(() => { window.__punchFace.getWorld3D().home.do({ act: 'move', cell: 0, to: 5 }); });
  home116.moved = await guest.waitForFunction((id) => { const w = window.__punchFace.getWorld3D(); return w.home.at?.home.cells.get(5)?.id === 'sofa' && w.home.at.home === w.home.friends.get(id).get('pink-house') && w.roomSpots.length > 0; }, hostId, { timeout: 30000 }).then(() => true);
  // two seconds later (a friend's messages have a pace) the broken one
  await host.waitForTimeout(2500);
  await host.evaluate(() => { window.__punchFace.getWorld3D().mp.sendHome({ h: [{ id: 'pink-house', s: 99, f: [[5, 'sofa', 1], [5, 'tivi', 0], [900, 'sofa', 0], [2, '__proto__', 0], [4, 'cay', 'x'], null, 7] }, { id: 'constructor', f: [] }, 'x'] }); });
  home116.broken = await guest.waitForFunction((id) => { const h = window.__punchFace.getWorld3D().home.friends.get(id); return h.size === 1 && h.get('pink-house').cells.get(5)?.rot === 1; }, hostId, { timeout: 30000 })
    .then(() => guest.evaluate((id) => { const w = window.__punchFace.getWorld3D(); const { cells } = w.home.friends.get(id).get('pink-house'); return [cells.has(900), cells.has(2), w.activeDoorBuilding?.id]; }, hostId));
  await host.evaluate(() => { window.__punchFace.getWorld3D().sendEmote('🍜 Đi ăn không?'); });
  home116.said = await guest.waitForFunction((id) => window.__punchFace.getWorld3D().remotePlayers.get(id)?.bubbleTimer > 0, hostId, { timeout: 30000 }).then(() => true);
  for (const pg of [guest, host]) await pg.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    await w.exitDoorBuilding();
    for (let i = 0; i < 200 && (w.activeDoorBuilding || w._doorBusy); i++) await new Promise((r) => setTimeout(r, 50));
    Object.assign(w.player, w.back116.p);
    w.cash = w.back116.cash;
    if (w.back116.book) { w.home.book = w.back116.book; localStorage.removeItem('punch-face:w3d-home'); }
  });
  assert.deepEqual(home116, { guest: [true, 4, false], meet: true, moved: true, broken: [false, false, 'pink-house'], said: true }, `v116: ${JSON.stringify(home116)}`);
  // V_118: a table game over the network. The host opens a table, the guest sits down at it from the list, both play caro to the
  // end, a wrong move changes nothing, and the one who stays hears that the other one left.
  const v118 = {};
  for (const pg of [host, guest]) await pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.back118 = { p: { x: w.player.x, y: w.player.y, z: w.player.z }, cash: w.cash, yaw: w.cameraYaw }; w.wanted.stars = 0; });
  const state118 = (pg) => pg.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const { tables: t, player: p } = w;
    return { me: t.me, host: w.mp.hostId, online: t.online, at: t.at && { i: t.at.i, n: t.at.st.n, left: t.at.left, closed: t.at.closed }, room: [...t.room.values()].map((q) => [q.i, q.p.map((x) => x?.[1]), q.m.length]), seat: Boolean(t.seat), down: w.roomSeat?.spot.prop?.down, open: document.getElementById('w3d-table').open, p: [p.x, p.y, p.z].map(Math.round), dead: w._deadLock(), party: Boolean(w.party.on), stars: w.wanted.stars, log: window.__log118 };
  });
  for (const pg of [host, guest]) await pg.evaluate(() => { // who got up, and why: printed when a wait runs out
    const w = window.__punchFace.getWorld3D(); window.__log118 = [];
    const up = w.standUp;
    w.standUp = function standUp() { if (this.roomSeat) window.__log118.push(['up', new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().split(' ')[1]).join(' < '), { down: this.roomSeat.spot.prop?.down, dead: this._deadLock(), keys: [...this.keys] }]); return up.call(this); };
  });
  const t118 = (pg, fn, a) => pg.waitForFunction(fn, a, { timeout: 30000 }).then(() => true, async (e) => { throw new Error(`v118 ${e.message}\nhost ${JSON.stringify(await state118(host))}\nguest ${JSON.stringify(await state118(guest))}`); });
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.tables.go(); w.tables.act(); document.querySelector('[data-key=friend-caro]').click(); });
  await t118(guest, () => window.__punchFace.getWorld3D().tables.view().waiting.length === 1);
  await guest.evaluate(() => { document.getElementById('w3d-open-table').click(); document.querySelector('[data-key^=join-]').click(); });
  v118.met = [await t118(host, () => { const n = window.__punchFace.getWorld3D().tables.view().now; return n && !n.empty && n.me === 0; }), await t118(guest, () => window.__punchFace.getWorld3D().tables.view().now?.me === 1)];
  // The friend's figure glides to its stool: wait for it (V_126: asked at once, a fast run saw it still on the way).
  v118.near = await t118(guest, () => { const w = window.__punchFace.getWorld3D(); const f = [...w.remotePlayers.values()][0]; return Boolean(w.tables.seat) && Math.hypot(f.x - w.player.x, f.z - w.player.z) < 6; });
  v118.early = await guest.evaluate(() => window.__punchFace.getWorld3D().tables.move(0));
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.mp.sendTable({ k: 'm', i: w.tables.at.i, n: 0, v: 0 }); }); // a guest that does not keep to the rules
  for (let k = 0; k < 9; k++) {
    const pg = k % 2 ? guest : host;
    await t118(pg, (n) => { const v = window.__punchFace.getWorld3D().tables.view().now; return v.n === n && v.st.turn === v.me; }, k);
    await pg.evaluate((v) => window.__punchFace.getWorld3D().tables.move(v), k % 2 ? 15 * 9 + k : 15 * 7 + 3 + k / 2);
  }
  const end118 = () => { const w = window.__punchFace.getWorld3D(); const n = w.tables.view().now; return n.end && [n.end.won, n.st.c[0], w.cash > w.back118.cash, document.querySelector('.table-say').textContent.length > 5]; };
  await t118(guest, () => window.__punchFace.getWorld3D().tables.view().now.st.over);
  v118.end = [await host.evaluate(end118), await guest.evaluate(end118)];
  await guest.evaluate(() => document.querySelector('[data-key=again]').click());
  v118.again = await t118(host, () => { const n = window.__punchFace.getWorld3D().tables.view().now; return n.n === 0 && n.me === 1; });
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); document.getElementById('w3d-table').close(); w.standUp(); });
  v118.left = await t118(host, () => { const n = window.__punchFace.getWorld3D().tables.view().now; return n.left && n.closed; });
  for (const pg of [host, guest]) await pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.tables.leave(); document.getElementById('w3d-table').close(); if (w.roomSeat) w.standUp(); Object.assign(w.player, w.back118.p); w.cash = w.back118.cash; w.cameraYaw = w.back118.yaw; });
  assert.deepEqual(v118, { met: [true, true], near: true, early: false, end: [[true, 0, true, true], [false, 0, true, true]], again: true, left: true }, `v118: ${JSON.stringify(v118)}`);
  const games98 = await party98(host, guest);
  // V_57: the host runs the NPCs. The guest draws them from rows, its hits go to the host, the
  // host's knock-out and crowd keeper reach the guest, and a host NPC can shoot the guest.
  const v57 = {};
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); if (w.inCar) w.toggleVehicle(); w.player.x = 4; w.player.z = 40; w.player.y = 0; });
  await guest.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return w.npcs.filter((n) => n.net && w.elapsed - n.net.at < 1.2).length > 10; }, null, { timeout: 30000 });
  const guestId = await guest.evaluate(() => window.__punchFace.getWorld3D().mp.myId);
  // The host must see the guest there first: an NPC drops a foe who is more than 60 m away.
  await host.waitForFunction((id) => { const r = window.__punchFace.getWorld3D().remotePlayers.get(id); return r && Math.hypot(r.x - 4, r.z - 40) < 5; }, guestId, { timeout: 30000 });
  const npc57 = await guest.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    // V_60: a sidewalk walker (the keeper brings walkers back anywhere far away; a stall worker only at its own spot).
    const fresh = w.npcs.filter((n) => !n.dead && !n.seatedCarId && n.walk && n.net && w.elapsed - n.net.at < 1.2 && n.job !== 'police');
    fresh.sort((a, b) => Math.hypot(a.x - 4, a.z - 40) - Math.hypot(b.x - 4, b.z - 40));
    return fresh[0].index;
  });
  const npcPos = (pg, i) => pg.evaluate((k) => { const n = window.__punchFace.getWorld3D().npcs[k]; return { x: n.x, z: n.z }; }, i);
  const [nh, ng] = await Promise.all([npcPos(host, npc57), npcPos(guest, npc57)]);
  v57.gap = Math.hypot(nh.x - ng.x, nh.z - ng.z);
  await guest.evaluate((i) => { const w = window.__punchFace.getWorld3D(); w.combat._hitNpc(w.npcs[i], 5, w.combat.logic.WEAPON_BY_ID['pocket-pistol'], 0); }, npc57);
  v57.hit = await host.waitForFunction((i) => { const n = window.__punchFace.getWorld3D().npcs[i]; return n.cs.f.hp < n.cs.f.maxHp && { foe: n.cs.foeId }; }, npc57, { timeout: 30000 }).then((h) => h.jsonValue(), () => null);
  await guest.evaluate((i) => { const w = window.__punchFace.getWorld3D(); w.combat._hitNpc(w.npcs[i], 9999, w.combat.logic.WEAPON_BY_ID['pocket-pistol'], 0); }, npc57);
  await host.waitForFunction((i) => window.__punchFace.getWorld3D().npcs[i].dead, npc57, { timeout: 30000 });
  await guest.waitForFunction((i) => window.__punchFace.getWorld3D().npcs[i].dead, npc57, { timeout: 30000 });
  // The crowd keeper brings it back on the host (out of view, far from both); the guest follows.
  await host.evaluate((i) => { const w = window.__punchFace.getWorld3D(); const n = w.npcs[i]; n.cs.respawnT = 0; n.cs.puffed = true; w.combat.keeperT = 0; }, npc57);
  await host.waitForFunction((i) => !window.__punchFace.getWorld3D().npcs[i].dead, npc57, { timeout: 60000 });
  v57.keeper = await host.evaluate((i) => { const w = window.__punchFace.getWorld3D(); const n = w.npcs[i]; return { far: Math.min(Math.hypot(n.x - w.player.x, n.z - w.player.z), ...[...w.remotePlayers.values()].map((r) => Math.hypot(n.x - r.x, n.z - r.z))) }; }, npc57);
  await guest.waitForFunction((i) => !window.__punchFace.getWorld3D().npcs[i].dead, npc57, { timeout: 60000 });
  // A host NPC with a grudge against the guest shoots them on the guest's screen.
  const hp57 = await guest.evaluate(() => window.__punchFace.getWorld3D().combat.f.hp);
  const shooter = await host.evaluate((gid) => {
    const w = window.__punchFace.getWorld3D();
    const n = w.npcs.find((x) => !x.dead && !x.seatedCarId && x.job !== 'police' && Math.hypot(x.x - 4, x.z - 40) < 60);
    const rp = w.remotePlayers.get(gid);
    n.x = rp.x + 8; n.z = rp.z; n.walk = null; n.role = 'walker';
    n.cs.temper = 'armed'; n.cs.aggro = 60; n.cs.foeId = gid; n.cs.atkCd = 0;
    return n.index;
  }, guestId);
  v57.shotHit = await guest.waitForFunction((hp) => window.__punchFace.getWorld3D().combat.f.hp < hp, hp57, { timeout: 90000 }).then(() => true, () => false);
  await host.evaluate((i) => { const n = window.__punchFace.getWorld3D().npcs[i]; n.cs.aggro = 0; n.cs.foeId = null; }, shooter);
  v57.guestId = guestId;

  // V_102: the neighbours: the same person at the same place on both screens, at every hour.
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); const n = w.neighbours.list[1]; Object.assign(w.player, { x: n.x + 3, y: 0, z: n.z }); });
  await guest.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); const n = w.neighbours.list[1]; return n.net && w.elapsed - n.net.at < 1.2; }, null, { timeout: 60000 });
  const hood = (pg) => pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { phase: w.timePhase, list: w.neighbours.list.map((n) => ({ i: n.index, id: n.resident.id, x: n.x, z: n.z })) }; });
  const [hoodH, hoodG] = await Promise.all([hood(host), hood(guest)]);
  assert.deepEqual(hoodG.list.map((n) => [n.i, n.id]), hoodH.list.map((n) => [n.i, n.id]), 'v102: the same twelve');
  const apart102 = hoodH.list.map((n, i) => Math.hypot(n.x - hoodG.list[i].x, n.z - hoodG.list[i].z));
  assert.ok(Math.max(...apart102) < 6, `v102: a neighbour stands at one place for both (${JSON.stringify({ apart102, hoodH, hoodG })})`);
  // V_104: a story is each player's own: the guest finishes one, the ring, the words and the place stay on their screen.
  const tale = (pg) => pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); const T = w.stories; return { on: T.book.on, ends: T.book.ends.size, stands: T.props.filter((p) => T._stands(p)).map((p) => p.e.id), ring: T.hasRing }; });
  await guest.evaluate(() => {
    const T = window.__punchFace.getWorld3D().stories;
    T.start('hat');
    T.tell('dish');
    const n = T._npc('diem-quynh');
    const w = window.__punchFace.getWorld3D();
    Object.assign(w.player, { x: n.x + 1.4, y: 0, z: n.z });
    for (const pick of [0, 0]) {
      T.meet(n);
      for (let i = 0; i < 9 && T.open; i++) { T.talk.at = 0; const b = [...document.querySelectorAll('#w3d-story-acts button')]; b[Math.min(pick, b.length - 1)].click(); }
      if (T.book.on) { T.tell('sing'); T.tell('ride'); }
    }
  });
  assert.deepEqual(await tale(guest), { on: null, ends: 1, stands: ['hat-a'], ring: false }, 'v104: the guest finished a story');
  assert.deepEqual(await tale(host), { on: null, ends: 0, stands: [], ring: false }, 'v104: and the host has their own');
  await guest.evaluate(() => Object.assign(window.__punchFace.getWorld3D().player, { x: 4, y: 0, z: 40 }));

  // V_107: a friend sees the pose of your photo mode, and it ends with it.
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.enterPhotoMode(); w.photo.setPose('dab'); });
  await host.waitForFunction((id) => { const rp = window.__punchFace.getWorld3D().remotePlayers.get(id); return rp?.shot === 'dab' && rp.mesh.armR.rotation.z > 1.7; }, guestId, { timeout: 60000 });
  await guest.evaluate(() => window.__punchFace.getWorld3D().exitPhotoMode());
  await host.waitForFunction((id) => { const rp = window.__punchFace.getWorld3D().remotePlayers.get(id); return !rp.shot && rp.mesh.armR.rotation.z === 0 && rp.mesh.body.rotation.x === 0; }, guestId, { timeout: 60000 });

  // V_58: the host runs the weather, the street event, the ball and the police for everyone;
  // knocked props replay on every screen; each player's reward stays on their own screen.
  const v58 = {};
  await host.evaluate(() => window.__punchFace.getWorld3D().setWeatherMode('rain'));
  v58.rain = await guest.waitForFunction(() => window.__punchFace.getWorld3D().weatherState.active === 'rain', null, { timeout: 30000 }).then(() => true, () => false);
  await guest.evaluate(() => window.__punchFace.getWorld3D().setWeatherMode('sunny'));
  v58.guestKept = await guest.evaluate(() => window.__punchFace.getWorld3D().weatherState.active);
  await host.evaluate(() => window.__punchFace.getWorld3D().setWeatherMode('auto'));
  // Street event: the guest sees the host's event, finishes it, and only the guest is paid.
  const ev58 = await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); const e = w.triggerStreetEvent('food_truck'); return { id: e.id, x: e.x, z: e.z }; });
  v58.evSeen = await guest.waitForFunction((id) => window.__punchFace.getWorld3D().streetEventState.activeEvent?.id === id, ev58.id, { timeout: 30000 }).then(() => true, () => false);
  const cash58 = await Promise.all([host, guest].map((pg) => pg.evaluate(() => window.__punchFace.getWorld3D().cash)));
  // The spot is random, so a prize, a new district or a board may pay the host on the way: count paid events, not cash.
  const events58 = await host.evaluate(() => window.__punchFace.getWorld3D().streetEventState.completedCount || 0);
  await host.evaluate((e) => { const w = window.__punchFace.getWorld3D(); w.player.x = e.x + 120; w.player.z = e.z; const a = w.streetEventState.activeEvent; a.progress = a.targetProgress - 0.05; a.timeLeft = 60; }, ev58);
  await guest.evaluate((e) => { const w = window.__punchFace.getWorld3D(); w.player.x = e.x + 1; w.player.z = e.z + 1; w.player.y = 0; }, ev58);
  v58.evPaid = await guest.waitForFunction((c) => { const w = window.__punchFace.getWorld3D(); return !w.streetEventState.activeEvent && w.cash > c; }, cash58[1], { timeout: 60000 }).then(() => true, () => false);
  v58.hostPaid = (await host.evaluate(() => window.__punchFace.getWorld3D().streetEventState.completedCount || 0)) - events58;
  // Ball: the guest runs into it; both screens show it in the same place.
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); const b = w.soccerState; w.player.x = b.x - 3; w.player.z = b.z; });
  await guest.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return w.elapsed - (w._hostBallAt ?? -1e9) < 0.5; }, null, { timeout: 30000 });
  const ball0 = await host.evaluate(() => ({ ...window.__punchFace.getWorld3D().soccerState }));
  for (let k = 0; k < 30; k++) {
    await guest.evaluate(({ b, k }) => { const w = window.__punchFace.getWorld3D(); w.player.x = b.x - 3 + k * 0.25; w.player.z = b.z; }, { b: ball0, k }).catch(() => {});
    const moved = await host.evaluate((b) => { const s = window.__punchFace.getWorld3D().soccerState; return Math.hypot(s.x - b.x, s.z - b.z) > 0.5; }, ball0);
    if (moved) break;
    await host.waitForFunction((t) => window.__punchFace.getWorld3D().elapsed > t, (await host.evaluate(() => window.__punchFace.getWorld3D().elapsed)) + 0.15, { timeout: 30000 });
  }
  v58.ballKicked = await host.evaluate((b) => { const s = window.__punchFace.getWorld3D().soccerState; return Math.hypot(s.x - b.x, s.z - b.z); }, ball0);
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 4; w.player.z = 40; });
  await host.waitForFunction(() => { const s = window.__punchFace.getWorld3D().soccerState; return Math.hypot(s.vx, s.vz) < 0.05; }, null, { timeout: 60000 }).catch(() => {});
  await guest.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return w.elapsed - (w._hostBallAt ?? -1e9) < 0.3; }, null, { timeout: 30000 });
  const [bh, bg] = await Promise.all([host, guest].map((pg) => pg.evaluate(() => { const s = window.__punchFace.getWorld3D().soccerState; return { x: s.x, z: s.z }; })));
  v58.ballGap = Math.hypot(bh.x - bg.x, bh.z - bg.z);
  // Props: the guest knocks one over, the host's copy falls too.
  const prop58 = await guest.evaluate(() => { const wr = window.__punchFace.getWorld3D().wrecks; const pr = wr.props.find((p) => !p.st.down); wr._knock(pr, { carX: pr.st.x - 1, carZ: pr.st.z, carYaw: Math.PI / 2, speed: 14 }); return pr.idx; });
  v58.propDown = await host.waitForFunction((i) => window.__punchFace.getWorld3D().wrecks.props[i].st.down, prop58, { timeout: 30000 }).then(() => true, () => false);
  // Police: the guest gets wanted stars; the host's police go after the guest.
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w._triggerWanted(); w._triggerWanted(); });
  await host.evaluate((gid) => {
    const w = window.__punchFace.getWorld3D();
    const rp = w.remotePlayers.get(gid);
    const cop = w.npcs.find((n) => !n.dead && n.job === 'police');
    if (cop) { cop.x = rp.x + 12; cop.z = rp.z; }
  }, guestId);
  v58.copCar = await host.waitForFunction((gid) => window.__punchFace.getWorld3D().cars.some((c) => c.chaseId === gid), guestId, { timeout: 60000 }).then(() => true, () => false);
  v58.copNpc = await host.waitForFunction((gid) => window.__punchFace.getWorld3D().npcs.some((n) => n.job === 'police' && n.cs?.foeId === gid), guestId, { timeout: 60000 }).then(() => true, () => false);
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.wanted = { stars: 0, timer: 0 }; });
  await host.waitForFunction(() => !window.__punchFace.getWorld3D().cars.some((c) => c.chaseId), null, { timeout: 30000 }).catch(() => {});
  await host.evaluate(() => { for (const n of window.__punchFace.getWorld3D().npcs) if (n.job === 'police' && n.cs) { n.cs.foeId = null; n.cs.aggro = 0; } });

  // V_51: PvP. Off by default (the guest cannot target the host); the host switches it on for the
  // room; the guest's crosshair shot lands on the host's screen (the host checks and applies it);
  // a knock-out credits the guest; the host switches it off again.
  // V_117: one shot, so nothing may depend on luck: the police of the step before may have knocked either player
  // out, and whoever walks between the two takes the bullet.
  const alive = () => !window.__punchFace.getWorld3D().combat.dead;
  const guestShoot = () => guest.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const rp = [...w.remotePlayers.values()][0];
    Object.assign(w.player, { x: 0, y: 0, z: 30 });
    for (const o of [...w.npcs, ...w.cars]) if (Math.abs(o.x) < 4 && o.z > 26 && o.z < 44) o.x += 12;
    w.camera.position.set(w.player.x, (w.player.y || 0) + 1.62, w.player.z);
    w.camera.lookAt(rp.x, (rp.y || 0) + 1.2, rp.z);
    w.camera.updateMatrixWorld(true);
    w.combat.cd = 0; w.combat.reloadT = 0;
    w.combat.setTrigger(true);
    w.combat.step(1 / 60);
    w.combat.setTrigger(false);
    return { aim: w.combat.aimTarget?.isPeer || false, hits: w.combat.stats.pvpHits || 0, dead: w.combat.dead, blocked: w.combat.blocked, ammo: w.combat.lo.ammo['pocket-pistol'] };
  });
  for (const pg of [host, guest]) {
    await pg.waitForFunction(alive, null, { timeout: 60000 });
    await pg.evaluate(() => { const c = window.__punchFace.getWorld3D().combat; c.f = { ...c.f, hp: c.f.maxHp }; });
  }
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 40; w.player.y = 0; w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp, armor: 0 }; });
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 30; w.player.y = 0; w.combat.equip('pocket-pistol'); });
  await guest.waitForFunction(() => { const rp = [...window.__punchFace.getWorld3D().remotePlayers.values()][0]; return rp && Math.hypot(rp.x, rp.z - 40) < 1; }, null, { timeout: 15000 });
  const pvpOff = await guestShoot();
  await host.evaluate(() => window.__punchFace.getWorld3D().setRoomPvp(true));
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().mp.pvp === true, null, { timeout: 15000 });
  const pvpBtn = await guest.evaluate(() => { const b = document.getElementById('mp-pvp'); return { hidden: b.hidden, disabled: b.disabled, checked: b.getAttribute('aria-checked') }; });
  const pvpOn = await guestShoot();
  await host.waitForFunction(() => (window.__punchFace.getWorld3D().combat.stats.pvpTaken || 0) > 0, null, { timeout: 15000 }).catch(async () => {
    const saw = await host.evaluate(() => { const { combat: c, player: p } = window.__punchFace.getWorld3D(); return { check: c.lastPvpCheck, dead: c.dead, at: [p.x, p.y, p.z] }; });
    throw new Error(`the guest's shot never reached the host: ${JSON.stringify({ pvpOn, saw })}`);
  });
  const hostHurt = await host.evaluate(() => { const c = window.__punchFace.getWorld3D().combat; return { hp: c.f.hp, maxHp: c.f.maxHp }; });
  await host.evaluate(() => { const c = window.__punchFace.getWorld3D().combat; c.f = { ...c.f, hp: 1, armor: 0 }; });
  await guestShoot();
  await guest.waitForFunction(() => (window.__punchFace.getWorld3D().combat.stats.pvpKills || 0) > 0, null, { timeout: 15000 });
  const pvpKill = await host.evaluate(() => ({ dead: window.__punchFace.getWorld3D().combat.dead }));
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.combat._respawn(); w.setRoomPvp(false); });
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().mp.pvp === false, null, { timeout: 15000 });

  // V_43: a pin the guest drops reaches the host (and clears for both).
  // Pixels come from the game's own map frame: a copy of its numbers here went stale when V_64 grew the map.
  const tapMapAt = (at) => guest.evaluate(async (spot) => {
    const { worldToMap } = await import('./js/world3d-gps-logic.js?v=137');
    const w = window.__punchFace.getWorld3D();
    const { x, z } = spot || w.pin;
    const px = worldToMap(x, z, 260);
    w.mapTap(px.x, px.y, 260);
  }, at);
  await tapMapAt({ x: -40, z: 60 });
  await host.waitForFunction(() => Boolean(window.__punchFace.getWorld3D().pin), null, { timeout: 15000 });
  const pin43 = await host.evaluate(() => window.__punchFace.getWorld3D().pin);
  await tapMapAt(null);
  await host.waitForFunction(() => !window.__punchFace.getWorld3D().pin, null, { timeout: 15000 });
  // V_135: set and cleared at once: the host must not keep it. Then the guest's next pin still comes through.
  const quick135 = await guest.evaluate(async () => {
    const { worldToMap } = await import('./js/world3d-gps-logic.js?v=137');
    const w = window.__punchFace.getWorld3D();
    const at = worldToMap(-40, 60, 260);
    return [w.mapTap(at.x, at.y, 260), w.mapTap(at.x, at.y, 260)].map(Boolean);
  });
  assert.deepEqual(quick135, [true, false], 'v135: a pin set and cleared');
  await host.waitForFunction(() => Boolean(window.__punchFace.getWorld3D().pin), null, { timeout: 3000, polling: 50 }).catch(() => {}); // may be gone already
  await host.waitForFunction(() => !window.__punchFace.getWorld3D().pin, null, { timeout: 15000 });

  // V_45: the guest's Co-Op pane lists the host with a warp chip; warping lands beside the host.
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = -60; w.player.z = 60; w.player.y = 0; });
  await guest.waitForFunction(() => { const rp = [...window.__punchFace.getWorld3D().remotePlayers.values()][0]; return rp && Math.hypot(rp.tx + 60, rp.tz - 60) < 1; }, null, { timeout: 15000 });
  const warp45 = await guest.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const rp = [...w.remotePlayers.values()][0];
    const chips = document.querySelectorAll('#mp-warp button[data-warp]').length;
    document.querySelector('#mp-warp button[data-warp]')?.click();
    return { chips, d: Math.hypot(w.player.x - rp.tx, w.player.z - rp.tz) };
  });

  // V_96: Noel is each player's own setting, a snowball is everyone's: the host sees the guest's hat and is hit by the ball.
  for (const pg of [host, guest]) await pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.setComfort({ festival: 'noel' }); w.festival.save.told = true; });
  await host.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    window.__bubbles = [];
    const real = w._showLocalBubble;
    w._showLocalBubble = function show(text, ...rest) { window.__bubbles.push(text); return real.call(this, text, ...rest); };
    const land = w.toys.effect; // V_121: was w._executeToyEffect
    w.toys.effect = function throwIt(id, ...rest) { const r = land.call(this, id, ...rest); const b = w.activeBalloons.at(-1); if (id === 'balloon' && b) { window.__snow = { snow: b.snow, mine: b.mine }; b.vx = b.vz = 0; Object.assign(b.mesh.position, { x: w.player.x, z: w.player.z }); } return r; };
  });
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.setAccessory('santa_hat', { force: true }); w.selectToy('balloon'); w.useActiveToy(); });
  await host.waitForFunction(() => window.__bubbles.some((t) => t.includes('Trúng')) && [...window.__punchFace.getWorld3D().remotePlayers.values()][0].accessory === 'santa_hat', null, { timeout: 30000 });
  const snow96 = await host.evaluate(() => window.__snow);
  for (const pg of [host, guest]) await pg.evaluate(() => window.__punchFace.getWorld3D().setComfort({ festival: 'off' }));

  // V_32: trust. A guest who claims a prize from far away (a forged packet) unlocks nothing on the
  // host, and a flood of state packets is clipped to about 30 a second.
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 40; w.player.y = 0; });
  await host.waitForFunction(() => { const rp = [...window.__punchFace.getWorld3D().mp.peers.values()][0]; return rp && Math.abs(rp.z - 40) < 1; }, null, { timeout: 15000 });
  await guest.evaluate(() => { const mp = window.__punchFace.getWorld3D().mp; mp._broadcast({ t: 'prize', id: mp.myId, index: 0, by: 'Hacker' }); });
  await host.waitForTimeout(1500);
  const spoof = await host.evaluate(() => window.__punchFace.getWorld3D().prizes[0].collected);
  await host.evaluate(() => {
    const mp = window.__punchFace.getWorld3D().mp;
    window.__states = 0;
    const orig = mp.hooks.onRemoteState;
    mp.hooks.onRemoteState = (id, st) => { window.__states++; return orig(id, st); };
  });
  const flood = await guest.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const t0 = performance.now();
    for (let i = 0; i < 600; i++) w.mp._broadcast({ t: 'state', id: w.mp.myId, name: `Spam${i}`, x: 0, y: 0, z: 40 });
    return performance.now() - t0;
  });
  await host.waitForTimeout(2000);
  const floodSeen = await host.evaluate(() => ({ n: window.__states, name: [...window.__punchFace.getWorld3D().mp.peers.values()][0].name }));

  // V_16: the guest collects all three prizes. The third one plays its video full screen,
  // with sound, on BOTH tabs (the host never touched the prize).
  for (let i = 0; i < 3; i++) {
    await guest.evaluate((idx) => window.__punchFace.getWorld3D().teleportToPrize(idx), i);
    await guest.waitForFunction((n) => window.__punchFace.getWorld3D().prizes.filter((p) => p.collected).length > n, i, { timeout: 20000 });
    if (i < 2) {
      await guest.waitForSelector('#reward-layer:not([hidden])', { timeout: 20000 });
      await guest.click('#reward-ok');
      // The host has it too, and believes the next claim only 2 s later (RATE_RULES.prize.cooldownS): nobody walks from one
      // prize to the next that fast. V_126: at the faster frames this test did, and the third prize never reached the host.
      await host.waitForFunction((n) => window.__punchFace.getWorld3D().prizes.filter((p) => p.collected).length > n, i, { timeout: 20000 });
      await host.waitForTimeout(2200);
    }
  }
  const cinemaState = (p) => p.evaluate(() => {
    const v = document.getElementById('cinema-video');
    const r = document.getElementById('cinema-layer').getBoundingClientRect();
    return { open: !document.getElementById('cinema-layer').hidden, playing: !v.paused, muted: v.muted, t: v.currentTime, cover: r.width === innerWidth && r.height === innerHeight };
  });
  await host.waitForSelector('#cinema-layer:not([hidden])', { timeout: 20000 });
  await guest.waitForSelector('#cinema-layer:not([hidden])', { timeout: 20000 });
  await host.waitForFunction(() => document.getElementById('cinema-video').currentTime > 0.5, null, { timeout: 20000 });
  const hostCinema = await cinemaState(host);
  const guestCinema = await cinemaState(guest);
  if (OUT) await host.screenshot({ path: OUT + '/coop2-host-sees-prize3-video.png' });
  await host.keyboard.press('Escape');
  await guest.keyboard.press('Escape');

  // Guest leaves: host frees the friend and the canopy.
  await guest.evaluate(() => window.__punchFace.getWorld3D().mp.leave());
  await host.waitForFunction(() => window.__punchFace.getWorld3D().remotePlayers.size === 0, null, { timeout: 15000 });

  // V_32: an invite link asks before joining. Nothing connects while the question is open,
  // "Vào phòng" joins, and the link's ?room= is gone so a reload does not ask again.
  const ctx3 = await browser.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: OUT ? 1 : 0.5 });
  await ctx3.addInitScript(init);
  const invited = await ctx3.newPage();
  invited.on('pageerror', (e) => errors.push(`invited: ${e.message}`));
  // Three software-drawn worlds share one graphics process: the third one took 88 s to open beside two running ones.
  for (const pg of [host, guest]) await pg.evaluate(() => window.__punchFace.getWorld3D().stop());
  // V_126: this friend comes in by an old link to the spare copy on GitHub Pages. The links they send lead to the main game.
  const COPY = 'https://elitevanor.github.io/VanVao-City/';
  // Its files come from the disk. V_127: asking the server for each of the 200 again made the opening take up to 47 s instead of
  // 19, and past 90 on a slow CI machine.
  await ctx3.route(`${COPY}**`, (route) => {
    const file = path.join(__dirname, '..', new URL(route.request().url()).pathname.replace('/VanVao-City/', '') || 'index.html');
    return route.fulfill(fs.existsSync(file) ? { path: file } : { status: 404 }).catch(() => {}); // the page may be closing
  });
  await invited.goto(`${COPY}?room=${code.toLowerCase()}&from=zalo`);
  await invited.waitForSelector('#w3d-invite[open]', { timeout: 180000 }); // as long as every other opening (tests/e2e.cjs)
  await host.evaluate(() => window.__punchFace.getWorld3D().start());
  await invited.waitForTimeout(1500);
  const askState = await invited.evaluate(() => ({
    code: document.getElementById('invite-code').textContent,
    connected: window.__punchFace.getWorld3D().mp.connected,
    url: location.search,
  }));
  // Same as the first join: pause both worlds so the handshake is not starved.
  for (const pg of [host, invited]) await pg.evaluate(() => window.__punchFace.getWorld3D().stop());
  await invited.click('#invite-yes');
  await invited.waitForFunction(() => window.__punchFace.getWorld3D().mp.connected, null, { timeout: 30000 });
  for (const pg of [host, invited]) await pg.evaluate(() => window.__punchFace.getWorld3D().start());
  await host.waitForFunction(() => window.__punchFace.getWorld3D().remotePlayers.size === 1, null, { timeout: 30000 });
  const inviteJoined = await invited.evaluate(() => window.__punchFace.getWorld3D().mp.roomCode);
  const links = {
    host: await host.evaluate(() => window.__punchFace.getWorld3D().mp.getShareUrl()),
    copy: await invited.evaluate(() => window.__punchFace.getWorld3D().mp.getShareUrl()),
    told: await invited.evaluate(() => [document.getElementById('w3d-save-copy-site').hidden, document.getElementById('w3d-main-site').href]),
    hostTold: await host.evaluate(() => !document.getElementById('w3d-save-copy-site').hidden),
  };
  // V_129: a friend who closes the tab is gone at once (it took a minute), one who left comes back, and when the host closes
  // the tab the guest is out, with no "copy link" of a room that is gone.
  const gone = (pg, n) => pg.waitForFunction((k) => window.__punchFace.getWorld3D().remotePlayers.size === k, n, { timeout: 30000 });
  const shut = async (pg, left, n) => { const t = Date.now(); await pg.close({ runBeforeUnload: true }); await gone(left, n); return (Date.now() - t) / 1000; };
  const v129 = { friendS: await shut(invited, host, 0) };
  for (const pg of [host, guest]) await pg.evaluate(() => window.__punchFace.getWorld3D().stop());
  v129.back = await guest.evaluate((c) => window.__punchFace.getWorld3D().mp.joinRoom(c), code);
  for (const pg of [host, guest]) await pg.evaluate(() => window.__punchFace.getWorld3D().start());
  await gone(host, 1); await gone(guest, 1);
  await guest.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return w.cars.some((c) => c.net && w.elapsed - c.net.at < 1.2); }, null, { timeout: 30000 });
  const keys = () => guest.evaluate(() => ['mp-copy', 'mp-leave'].map((id) => document.getElementById(id).hidden));
  v129.keysIn = await keys();
  v129.hostS = await shut(host, guest, 0);
  v129.keysOut = await keys();
  v129.said = await guest.evaluate(() => document.getElementById('mp-status').textContent);
  await ctx3.close();
  assert.ok(v129.friendS < 15 && v129.hostS < 15 && v129.back === code && v129.said.includes('rời đi'), `V_129: ${JSON.stringify(v129)}`);
  assert.deepEqual([v129.keysIn, v129.keysOut], [[false, false], [true, true]], 'V_129: the buttons of a room go with it');
  assert.equal(joined, code, 'guest joined the host room');
  assert.deepEqual(snow96, { snow: true, mine: false }, 'v96: the guest\'s snowball is a snowball for the host');
  assert.equal(glide.pose, 'chute');
  assert.ok(glide.chute, "host sees the guest's canopy");
  assert.equal(swim.pose, 'swim');
  assert.equal(swim.chute, false, 'canopy hidden once swimming');
  assert.ok(swim.rootY < -0.7, `guest sits low in the water (y=${swim.rootY.toFixed(3)})`);
  for (const [who, c] of [['host', hostCinema], ['guest', guestCinema]]) {
    assert.ok(c.open && c.playing, `${who} plays the prize-3 video`);
    assert.equal(c.muted, false, `${who} hears the video`);
    assert.ok(c.cover, `${who} video covers the whole window`);
  }
  assert.ok(fx26.shot > 0 && fx26.die > 0, `host saw the guest's shot and death (${JSON.stringify(fx26)})`);
  assert.ok(fx26guest.carboom > 0, `the guest saw the host's car blast (${JSON.stringify(fx26guest)})`);
  assert.equal(pvpOff.aim, false, 'PvP off: the host is not a target');
  assert.equal(pvpOff.hits, 0);
  assert.deepEqual(pvpBtn, { hidden: false, disabled: true, checked: 'true' }, 'the guest sees the room switch on, and cannot flip it');
  assert.ok(pvpOn.aim && pvpOn.hits > 0, `PvP on: the guest aims at and hits the host (${JSON.stringify(pvpOn)})`);
  assert.ok(hostHurt.hp < hostHurt.maxHp && hostHurt.maxHp >= 200, `the host took the hit (${JSON.stringify(hostHurt)})`);
  assert.ok(pvpKill.dead, 'a hit at 1 HP knocks the host out, credited to the guest');
  assert.ok(Math.abs(pin43.x + 40) < 2 && Math.abs(pin43.z - 60) < 2, `host got the guest's pin (${JSON.stringify(pin43)})`);
  assert.ok(warp45.chips >= 1, 'guest sees a warp chip for the host');
  assert.ok(warp45.d < 4, `warp lands beside the host (${warp45.d.toFixed(1)} m)`);
  assert.equal(fx26.hidden, true, "the guest's body is hidden while they are down");
  assert.equal(spoof, false, 'a prize claimed from far away unlocks nothing on the host');
  assert.ok(floodSeen.n <= 40, `a 600-packet state flood is clipped (host drew ${floodSeen.n} in ${flood.toFixed(0)} ms)`);
  assert.ok(floodSeen.n >= 1, 'the flood still updates the player');
  assert.deepEqual(askState, { code, connected: false, url: '?from=zalo' }, 'the invite asks first, connects nothing, and drops ?room=');
  const MAIN = 'https://vanvaocity.elitevanor.workers.dev/';
  assert.deepEqual(links, { host: `${BASE}?room=${code}`, copy: `${MAIN}?room=${code}`, told: [false, MAIN], hostTold: false }, 'V_126: from the copy an invite leads to the main game');
  assert.equal(inviteJoined, code, 'Vào phòng joins the invited room');
  const lightGap = Math.abs(v56.lights.guestT - v56.hostLightT) % 16;
  assert.ok(Math.min(lightGap, 16 - lightGap) < 1.5, `V_56: the guest's lights follow the host's clock (${JSON.stringify(v56)})`);
  assert.ok(v56.trafficGap < 8, `V_56: a traffic car is in the same place on both screens (${v56.trafficGap.toFixed(1)} m apart)`);
  assert.deepEqual(own90, { id: 'purple-buggy', color: '#ff4fd8', fast: true, saved: [{ id: 'purple-buggy', color: '#ff4fd8', tune: 'engine' }] }, 'V_90: the own car keeps paint and tuning in a room');
  assert.ok(kit91.host && kit91.guest && / 1 món, .*\+💵 [1-9]/.test(kit91.hostPay.paid) && kit91.hostPay.paid === kit91.guestPay.paid && kit91.hostPay.shut && kit91.guestPay.shut, `V_91: two cooks, one dish, the same pay (${JSON.stringify(kit91)})`);
  party98.check(assert, games98);
  assert.ok(drive56.inCar === drive56.id, 'V_56: the guest drives the car');
  assert.ok(v56.hitSent, "V_56: with PvP on, the host's hit on a friend's car is sent to them");
  assert.ok(v56.hostBurnSeen, "V_56: the host sees the guest's car burning (the guest owns its engine)");
  assert.deepEqual(v56.thrown, { inCar: false, hurt: true }, "V_56: the host's blast on the guest's car hurts the guest and throws them out");
  assert.ok(v57.gap < 4, `V_57: an NPC stands in the same place on both screens (${v57.gap.toFixed(1)} m apart)`);
  assert.ok(v57.hit && v57.hit.foe === v57.guestId, `V_57: the guest's hit reaches the host's NPC, which now fights the guest (${JSON.stringify(v57)})`);
  assert.ok(v57.keeper.far >= 60, `V_57: the crowd keeper brings the NPC back 60 m+ from both players (${v57.keeper.far.toFixed(0)} m)`);
  assert.ok(v57.shotHit, "V_57: the host's NPC shoots the guest on the guest's screen");
  assert.ok(v58.rain && v58.guestKept === 'rain', `V_58: the host's weather reaches the guest, who cannot change it (${JSON.stringify(v58)})`);
  assert.ok(v58.evSeen && v58.evPaid && v58.hostPaid === 0, `V_58: the guest sees the host's event, finishes it and only the guest is paid (${JSON.stringify(v58)})`);
  assert.ok(v58.ballKicked > 0.5 && v58.ballGap < 1.5, `V_58: the guest kicks the host's ball and both see it in one place (${JSON.stringify(v58)})`);
  assert.ok(v58.propDown, `V_58: a prop the guest knocks over falls on the host's screen`);
  assert.ok(v58.copCar && v58.copNpc, `V_58: the host's police car and officer go after the wanted guest (${JSON.stringify(v58)})`);
  assert.ok(contest.hostIn && v56.guestTried && v56.hostKept, `V_56: the first driver keeps a contested car (${JSON.stringify({ contest, v56 })})`);
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`co-op p2p ok: room ${code}, host saw the guest glide (y=${glide.y}) and swim (y=${swim.rootY.toFixed(2)}), their gun, shot, car blast and death (${JSON.stringify(fx26)}), both played the prize-3 video with sound (host t=${hostCinema.t.toFixed(1)}s), then leave; V_32: far prize refused, flood clipped to ${floodSeen.n}, invite asked then joined; V_43: pin shared and cleared; V_45: warp to friend; V_51: PvP switch, hit (host ${hostHurt.hp}/${hostHurt.maxHp}) and knock-out credit; V_56: lights on the host clock, traffic ${v56.trafficGap.toFixed(1)} m apart, driver owns the engine, far wreck and respawn reach the guest, first driver keeps the car; V_57: NPCs ${v57.gap.toFixed(1)} m apart, guest hit and knock-out reach the host, keeper respawn ${v57.keeper.far.toFixed(0)} m away reaches the guest, host NPC shoots the guest; V_58: weather, street event (guest paid), ball (${v58.ballGap.toFixed(1)} m apart), knocked prop and police chase shared`);
  await browser.close();
  // The signaling server keeps websockets open, so close() alone would leave the process running.
  signal.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
