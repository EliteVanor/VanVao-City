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
  // Two swiftshader tabs at a few fps starve the WebRTC handshake past the 9 s join timer (main
  // too): pause both worlds for the join (51 ms then), and start them again. Real phones run 30+ fps.
  for (const pg of [host, guest]) await pg.evaluate(() => window.__punchFace.getWorld3D().stop());
  const joined = await guest.evaluate((c) => window.__punchFace.getWorld3D().mp.joinRoom(c), code);
  for (const pg of [host, guest]) await pg.evaluate(() => window.__punchFace.getWorld3D().start());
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
    const L = await import('./js/world3d-logic.js?v=51');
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
  await host.waitForFunction(() => [...window.__punchFace.getWorld3D().remotePlayers.values()][0].mesh.root.position.y < -0.7, null, { timeout: 10000 }).catch(() => {});
  const swim = await host.evaluate(() => { const rp = [...window.__punchFace.getWorld3D().remotePlayers.values()][0]; return { pose: rp.pose, chute: Boolean(rp.chute?.visible), rootY: +rp.mesh.root.position.y.toFixed(2) }; });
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
  await guest.evaluate((id) => { const w = window.__punchFace.getWorld3D(); const c = w.cars.find((x) => x.id === id); w.wrecks.damageCar(c, 999, { byPlayer: true }); if (c.wk?.state === 'burning') c.wk.fuse = Math.min(c.wk.fuse, 0.05); }, car26);
  await host.waitForFunction((id) => window.__fx.carboom > 0 && window.__punchFace.getWorld3D().cars.find((c) => c.id === id).wk.state === 'wreck', car26, { timeout: 60000 });
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.combat.hurtPlayer(9999); });
  await host.waitForFunction(() => window.__fx.die > 0 && [...window.__punchFace.getWorld3D().remotePlayers.values()][0].dead, null, { timeout: 15000 });
  const fx26 = await host.evaluate(() => ({ ...window.__fx, hidden: ![...window.__punchFace.getWorld3D().remotePlayers.values()][0].mesh.root.visible }));
  await guest.evaluate(() => window.__punchFace.getWorld3D().combat._respawn());
  await host.waitForFunction(() => ![...window.__punchFace.getWorld3D().remotePlayers.values()][0].dead, null, { timeout: 15000 });

  // V_51: PvP. Off by default (the guest cannot target the host); the host switches it on for the
  // room; the guest's crosshair shot lands on the host's screen (the host checks and applies it);
  // a knock-out credits the guest; the host switches it off again.
  const guestShoot = () => guest.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const rp = [...w.remotePlayers.values()][0];
    w.camera.position.set(w.player.x, (w.player.y || 0) + 1.62, w.player.z);
    w.camera.lookAt(rp.x, (rp.y || 0) + 1.2, rp.z);
    w.camera.updateMatrixWorld(true);
    w.combat.cd = 0; w.combat.reloadT = 0;
    w.combat.setTrigger(true);
    w.combat.step(1 / 60);
    w.combat.setTrigger(false);
    return { aim: w.combat.aimTarget?.isPeer || false, hits: w.combat.stats.pvpHits || 0 };
  });
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 40; w.player.y = 0; w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp, armor: 0 }; });
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 30; w.player.y = 0; w.combat.equip('pocket-pistol'); });
  await guest.waitForFunction(() => { const rp = [...window.__punchFace.getWorld3D().remotePlayers.values()][0]; return rp && Math.hypot(rp.x, rp.z - 40) < 1; }, null, { timeout: 15000 });
  const pvpOff = await guestShoot();
  await host.evaluate(() => window.__punchFace.getWorld3D().setRoomPvp(true));
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().mp.pvp === true, null, { timeout: 15000 });
  const pvpBtn = await guest.evaluate(() => { const b = document.getElementById('mp-pvp'); return { hidden: b.hidden, disabled: b.disabled, checked: b.getAttribute('aria-checked') }; });
  const pvpOn = await guestShoot();
  await host.waitForFunction(() => (window.__punchFace.getWorld3D().combat.stats.pvpTaken || 0) > 0, null, { timeout: 15000 });
  const hostHurt = await host.evaluate(() => { const c = window.__punchFace.getWorld3D().combat; return { hp: c.f.hp, maxHp: c.f.maxHp }; });
  await host.evaluate(() => { const c = window.__punchFace.getWorld3D().combat; c.f = { ...c.f, hp: 1, armor: 0 }; });
  await guestShoot();
  await guest.waitForFunction(() => (window.__punchFace.getWorld3D().combat.stats.pvpKills || 0) > 0, null, { timeout: 15000 });
  const pvpKill = await host.evaluate(() => ({ dead: window.__punchFace.getWorld3D().combat.dead }));
  await host.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.combat._respawn(); w.setRoomPvp(false); });
  await guest.waitForFunction(() => window.__punchFace.getWorld3D().mp.pvp === false, null, { timeout: 15000 });

  // V_43: a pin the guest drops reaches the host (and clears for both).
  await guest.evaluate(() => window.__punchFace.getWorld3D().mapTap(((-40 + 325) * 260) / 720, ((60 + 315) * 260) / 720, 260));
  await host.waitForFunction(() => Boolean(window.__punchFace.getWorld3D().pin), null, { timeout: 15000 });
  const pin43 = await host.evaluate(() => window.__punchFace.getWorld3D().pin);
  await guest.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.mapTap(((w.pin.x + 325) * 260) / 720, ((w.pin.z + 315) * 260) / 720, 260); });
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
  const ctx3 = await browser.newContext({ viewport: { width: 960, height: 600 } });
  await ctx3.addInitScript(init);
  const invited = await ctx3.newPage();
  invited.on('pageerror', (e) => errors.push(`invited: ${e.message}`));
  await invited.goto(`http://localhost:8080/?room=${code.toLowerCase()}`);
  await invited.waitForSelector('#w3d-invite[open]', { timeout: 90000 });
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
  await ctx3.close();
  assert.equal(joined, code, 'guest joined the host room');
  assert.equal(glide.pose, 'chute');
  assert.ok(glide.chute, "host sees the guest's canopy");
  assert.equal(swim.pose, 'swim');
  assert.equal(swim.chute, false, 'canopy hidden once swimming');
  assert.ok(swim.rootY < -0.7, `guest sits low in the water (y=${swim.rootY})`);
  for (const [who, c] of [['host', hostCinema], ['guest', guestCinema]]) {
    assert.ok(c.open && c.playing, `${who} plays the prize-3 video`);
    assert.equal(c.muted, false, `${who} hears the video`);
    assert.ok(c.cover, `${who} video covers the whole window`);
  }
  assert.ok(fx26.shot > 0 && fx26.carboom > 0 && fx26.die > 0, `host saw the guest's shot, car blast and death (${JSON.stringify(fx26)})`);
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
  assert.deepEqual(askState, { code, connected: false, url: '' }, 'the invite asks first, connects nothing, and drops ?room=');
  assert.equal(inviteJoined, code, 'Vào phòng joins the invited room');
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`co-op p2p ok: room ${code}, host saw the guest glide (y=${glide.y}) and swim (y=${swim.rootY}), their gun, shot, car blast and death (${JSON.stringify(fx26)}), both played the prize-3 video with sound (host t=${hostCinema.t.toFixed(1)}s), then leave; V_32: far prize refused, flood clipped to ${floodSeen.n}, invite asked then joined; V_43: pin shared and cleared; V_45: warp to friend; V_51: PvP switch, hit (host ${hostHurt.hp}/${hostHurt.maxHp}) and knock-out credit`);
  await browser.close();
  // The signaling server keeps websockets open, so close() alone would leave the process running.
  signal.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
