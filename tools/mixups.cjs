// Every start from every state. Run: node tools/mixups.cjs http://localhost:8080/ [word of a state] [word of a start]
// A player sits on a buffalo and picks "Về nhà" on the phone: do they end up in one place only? This puts the player in each
// state, does each thing a button or the phone can do there, plays 1.5 s, and lists what cannot be true together. Then
// it leaves everything and checks that the player can still walk and is seen. It counts nothing twice: what the state alone
// already shows is not blamed on the start.
// node tools/mixups.cjs http://localhost:8080/ --chain 400 7   does 400 of these in a row with dice 7 and cleans up only
// after trouble: what does a child with a phone in hand get to?
// node tools/mixups.cjs http://localhost:8080/ --reload        closes the page in every state and opens it again
const { chromium } = require('playwright');

(async () => {
  const [url = 'http://localhost:8080/', onlyState = '', onlyStart = '', dice = '1'] = process.argv.slice(2);
  const chain = onlyState === '--chain' ? Number(onlyStart) || 400 : 0;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
    const none = () => {}; const P = WebGL2RenderingContext.prototype; const real = P.getExtension;
    P.getExtension = function get(n) { const e = real.call(this, n); return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: none, multiDrawArraysWEBGL: none } : e; };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[k] = none;
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.stack.split('\n').slice(0, 3).join(' | ')));
  const open = async () => {
    await page.goto(url);
    await page.click('#enter-3d-btn', { force: true });
    await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  };
  await open();
  const run = (...args) => page.evaluate(async ([onlyState, onlyStart, chain, dice, step]) => {
    const w = window.__punchFace.getWorld3D();
    cancelAnimationFrame(w.raf);
    const wait = (ms) => new Promise((q) => setTimeout(q, ms));
    const at = (f) => performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes(f));
    const { STALL } = await import(at('/world3d-range-logic.js'));
    const { FISHING_SPOTS, FAST_TRAVEL_SPOTS } = await import(at('/world3d-activities-logic.js'));
    const { REGION_BEACONS } = await import(at('/world3d-regions-logic.js'));
    for (const b of REGION_BEACONS) w.unlockedBeacons.add(b.id);
    const play = (n) => { for (let i = 0; i < n; i++) w._step(1 / 30); w._render(); };
    const door = async () => { for (let i = 0; i < 40 && (i < 1 || w._doorBusy); i++) await wait(25); };
    const photoKey = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', bubbles: true }));
    const press = (key) => { for (const t of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(t, { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, bubbles: true, cancelable: true })); };
    const put = (p) => { Object.assign(w.player, { y: 0, vy: 0 }, p); w._snapCamera(); };
    const parked = () => w.cars.find((c) => c.kind === 'car' && !c.police && !c.npcDriver && !c.ai && c.seatCount >= 4) || w.cars.find((c) => !c.npcDriver && !c.ai && c.kind !== 'boat');
    const byCar = (c) => put({ x: c.x + 2, z: c.z });
    const enter = async (id) => { w.enterDoorBuilding(id); await door(); play(3); };

    const clean = async () => {
      document.getElementById('reward-layer').hidden = true; w.setCinemaOpen(false); // a prize found on the way
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
      if (w.photoMode) document.getElementById('w3d-photo-exit').click();
      if (w.photoMode) w.exitPhotoMode();
      if (w.party.st) { w.party.leave(); play(3); if (w.party.st) w.party._close(); }
      w.kitchen.close(); w.kitchen.stopDrops?.(); w.karaoke.close(); w.stories.close(); w.festival.stopRun(); w.rescue.stop(); w.setTaxiShift(false); if (w.bus.shift) w.bus.stop?.();
      if (w.range.on) w.range._end(false);
      w.tables.leave();
      if (w.timingGame) { w.timingGame = null; w.cb.onTimingGame(null); }
      if (w.combat.dead) w.combat._respawn(); w.wanted = { stars: 0, timer: 0 }; w.combat.selectSlot(1);
      w.leaveAllPlaces(); await door(); w.leaveAllPlaces();
      w.party.on; w.keys.clear(); w.setPin(null); if (w.combat.scoped) w.toggleScope();
      put({ x: 0, z: 14, yaw: 0 }); play(3);
    };

    const states = {
      'on foot': () => {},
      'in a room': () => enter('pink-house'),
      'on a chair in a room': async () => { await enter('pink-house'); const s = w.roomSpots.find((q) => /seat|sofa|chair|bed|sit/.test(q.type)); w.player.x = s.x; w.player.z = s.z; w._nearRoomSpot = s; w.roomAction(); return w.roomSeat; },
      'the small job in a room': async () => { await enter('pink-house'); w._roomCd = new Map(); return w.startTimingGame() || w.timingGame; },
      'at a table, a game open': () => { w.tables.go(); w.tables.solo('caro', 0); return w.roomSeat; },
      'driving a car': () => { const c = parked(); byCar(c); w.toggleVehicle(c); return w.inCar; },
      'getting into a car': () => { byCar(parked()); w.useVehicle(); play(1); return w._boarding; },
      'a passenger on the bus': () => { put({ x: w.bus.bus.x + 2, z: w.bus.bus.z }); w._sitDown(w.bus.bus); return w.ridingCar; },
      'on the big wheel': () => w.boardScenicRide('ferris'),
      'on a buffalo': () => { const b = w.animals.herd[0]; put({ x: b.x, z: b.z, y: b.y || 0 }); play(2); put({ x: b.x, z: b.z, y: b.y || 0 }); w.animals.act(); return w.animals.mounted; },
      'fishing': () => { const s = w.startFishing(FISHING_SPOTS[0]); return s; },
      'high in the air': () => { put({ x: 0, z: 14, y: 60 }); play(5); return w.player.y > 20; },
      'swimming': () => { put({ x: 230, z: 60 }); play(20); return w.player.swimming; },
      'photo mode': () => { photoKey(); return w.photoMode; },
      'at a stove': async () => { await enter('pho-beo'); return w.kitchen.show('pho-beo'); },
      'singing': () => w.karaoke.show('karaoke'),
      'a story talk': () => { w.neighbours.book.total ||= 1; w.stories.later.clear(); const npc = w.neighbours.list.find((n) => w.stories.has(n) === 'offer'); return w.stories.meet(npc) && w.stories.open; },
      'at the cork gun stall': () => { put({ x: STALL.x, z: STALL.z }); play(2); return w.range.act(); },
      'in a race': () => { w.party.open('race'); play(400); return w.party.on; },
      'a taxi shift': () => { const c = parked(); byCar(c); w.toggleVehicle(c); w.setTaxiShift(true); return w.taxiShift; },
      'an ambulance shift': () => { const c = parked(); byCar(c); w.toggleVehicle(c); c.id0 = c.id; w.rescue._start('medic'); return w.rescue.shift; },
      'presents to bring': () => { put({ x: 0, z: 14 }); return w.festival.startRun(); },
      'knocked out': () => { w.combat.hurtPlayer(500); play(2); return w.combat.dead; },
      'looking through a scope': () => { const C = w.combat.logic; const gun = C.WEAPONS.find((q) => C.scopeZoom(q) > 0); w.cash = 90000; w.combat.buy(`buy:${gun.id}`, 'park'); w.combat.buy(`equip:${gun.id}`, 'park'); play(5); for (const k of [1, 2, 3, 4, 5, 6]) { w.combat.selectSlot(k); play(2); if (w.toggleScope()) return true; } return null; },
    };
    const starts = {
      'nothing': () => {},
      'phone: a landmark': () => w.teleportToLandmark(FAST_TRAVEL_SPOTS[3].id),
      'phone: a beacon': () => w.teleportToBeacon(REGION_BEACONS[2].id),
      'phone: home': async () => { w.home.go('pink-house'); await door(); },
      'phone: a table': () => w.tables.go(),
      'phone: my car': () => w.callMyCar(),
      'phone: taxi shift': () => w.setTaxiShift(true),
      'phone: a task': () => w.startRandomTask(),
      'phone: presents': () => w.festival.startRun(),
      'phone: party race': () => { w.party.open('race'); play(300); },
      'phone: big wheel': () => w.boardScenicRide('ferris'),
      'phone: fireworks': () => w.launchFireworks(),
      'phone: a prize': () => w.teleportToPrize(0),
      'phone: photo mode': () => photoKey(),
      'phone: another figure': () => { const was = w.skinKey; w.setSkin(was === 'bale' ? 'neymar' : 'bale'); w.setSkin(was); },
      'phone: Noel': () => { w.setComfort({ festival: 'tet' }); play(5); w.setComfort({ festival: 'noel' }); },
      'fishing button': () => w.startFishing(FISHING_SPOTS[0]),
      'F': () => press('f'),
      'G': () => press('g'),
      'J': () => press('j'),
      'E': () => press('e'),
      'C': () => press('c'),
      'space': () => press(' '),
      ...Object.fromEntries(['Escape', 'Enter', 'h', 'k', 'l', 'm', 'p', 'q', 'r', 't', 'v'].map((key) => [`key ${key}`, () => press(key)])),
      'knocked out': () => { w.combat.hurtPlayer(500); play(10); },
      'knocked out and back': () => { w.combat.hurtPlayer(500); play(260); },
      '4 stars': () => { w.wanted = { stars: 4, timer: 60 }; },
      'the city is left and entered': async () => { document.getElementById('w3d-btn-home').click(); await wait(80); document.getElementById('enter-3d-btn').click(); for (let i = 0; i < 200 && !w.running; i++) await wait(25); cancelAnimationFrame(w.raf); await wait(30); cancelAnimationFrame(w.raf); },
    };

    const troubles = () => {
      const bad = [];
      const is = { room: w.activeDoorBuilding, drives: w.inCar, rides: w.ridingCar || w.ridingPeerId, wheel: w.activeRide, buffalo: w.animals.mounted, seat: w.roomSeat, fishes: w.fishingState.phase !== 'idle', boards: w._boarding, stall: w.range.on, race: w.party.on, swims: w.player.swimming, chute: w.player.parachute, dead: w.combat.dead, stove: w.kitchen.open, sings: w.karaoke.open, talks: w.stories.open, 'small job': w.timingGame, photo: w.photoMode };
      const on = Object.keys(is).filter((k) => is[k]);
      const never = (list, why) => { const both = on.filter((k) => list.includes(k)); if (both.length > 1) bad.push(`${both.join(' + ')}${why ? ` (${why})` : ''}`); };
      const bodies = ['drives', 'rides', 'wheel', 'buffalo', 'seat', 'fishes', 'boards', 'stall', 'swims', 'chute'];
      never(bodies);
      never(['stove', 'sings', 'talks', 'small job', 'stall']);
      for (const k of ['drives', 'rides', 'wheel', 'buffalo', 'fishes', 'boards', 'stall', 'race', 'swims', 'chute']) never(['room', k]);
      for (const k of bodies.filter((b) => !['swims', 'chute'].includes(b))) { if (!['drives', 'rides', 'wheel'].includes(k)) never(['dead', k]); // whoever falls in a car stays in it until they wake up
        if (k !== 'drives') never(['race', k]); }
      for (const k of ['stove', 'sings', 'talks']) for (const b of ['drives', 'rides', 'wheel', 'buffalo', 'fishes', 'boards', 'stall', 'race', 'dead', 'photo']) never([k, b]);
      never(['photo', 'stall']); // a picture of a race, a small job or a fall is fine: the body only stands still
      if (is['small job'] && !is.room) bad.push('small job outside a room');
      const jobs = { taxi: w.taxiShift, bus: w.bus.shift, drops: w.kitchen.drops, presents: w.festival.run, rescue: w.rescue.shift, race: w.party.on };
      const work = Object.keys(jobs).filter((k) => jobs[k]);
      if (work.length > 1) bad.push(`two jobs: ${work.join(' + ')}`);
      if (w.interiorGroup.visible !== Boolean(is.room) || w.exteriorGroup.visible === Boolean(is.room)) bad.push('the wrong side of the door is drawn');
      const mine = w.cars.filter((c) => c.seatsState?.includes('local'));
      if (mine.length > 1 || (mine[0] || null) !== (w.inCar || w.ridingCar || null)) bad.push(`a seat is kept in ${mine.map((c) => c.id)}`);
      if (w.cars.some((c) => c._boardHold) && !w._boarding) bad.push('a car is held still');
      if (![w.player.x, w.player.y, w.player.z, w.player.yaw, w.camera.position.x, w.camera.position.y, w.camera.position.z, w.camera.fov].every(Number.isFinite)) bad.push('a number is broken');
      const far = w.camera.position.distanceTo(w.playerMesh.root.position);
      if (far > 60 && !is.wheel && !is.photo && !is.drives && !is.rides) bad.push(`the camera is ${far.toFixed(0)} m away`);
      if (w._doorBusy) bad.push('the door is still busy');
      if (document.getElementById('w3d-door-fade').classList.contains('active')) bad.push('the screen stays dark');
      return bad;
    };
    const walk = () => {
      const bad = [];
      const from = { ...w.player };
      w.keys.add('w'); for (let i = 0; i < 20; i++) w._step(1 / 30); w.keys.delete('w'); w._render();
      if (Math.hypot(w.player.x - from.x, w.player.z - from.z) < 1) bad.push(`AFTER: walked ${Math.hypot(w.player.x - from.x, w.player.z - from.z).toFixed(2)} m only`);
      if (!w.playerMesh.root.visible && w.cameraMode !== 'firstperson') bad.push('AFTER: not seen');
      if (Math.abs(w.playerMesh.root.rotation.x) > 0.05 || Math.abs(w.playerMesh.root.rotation.z) > 0.05) bad.push('AFTER: leans');
      if (Math.abs(w.camera.fov - w.baseFov) > 8) bad.push(`AFTER: view angle ${w.camera.fov.toFixed(0)}`);
      return [...bad, ...troubles().map((t) => `AFTER: ${t}`)];
    };

    w.setComfort({ festival: 'noel' });
    const rows = [];
    let tried = 0;
    const missed = [];
    if (step === 'names') return Object.keys(states);
    if (step === 'into') { await clean(); const ok = await states[onlyState](); play(20); return { ok: Boolean(ok) || ['on foot', 'in a room'].includes(onlyState), cash: w.cash }; }
    if (step === 'after') {
      play(10);
      const chips = [...document.querySelectorAll('[id$="chip"], #w3d-kitchen, #w3d-karaoke, #w3d-story')].filter((e) => !e.hidden && e.getClientRects().length).map((e) => `${e.id} "${e.textContent.trim().slice(0, 30)}"`);
      return { bad: [...troubles(), ...walk()], chips, cash: w.cash };
    }
    if (chain) {
      let seed = dice;
      const roll = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return Math.floor((seed / 0x7fffffff) * n) % n; };
      const free = () => !w.activeDoorBuilding && !w.inCar && !w.ridingCar && !w.activeRide && !w.animals.mounted && !w.roomSeat && w.fishingState.phase === 'idle' && !w._boarding && w._handsFree() && !w.player.parachute && !w.player.swimming && !w.wanted.stars;
      // a state is put there by force, so only from an empty street
      const all = [...Object.entries(states).filter(([k]) => !['on foot', 'high in the air'].includes(k)).map(([k, f]) => [k, () => free() && f()]), ...Object.entries(starts).filter(([k]) => k !== 'nothing'), ['a walk', () => { w.keys.add('w'); play(40); w.keys.delete('w'); }]];
      const last = [];
      await clean();
      for (; tried < chain; tried++) {
        const [name, go] = all[roll(all.length)];
        last.push(name);
        const bad = [];
        try { await go(); play(5 + roll(60)); if (roll(3)) await door(); if (!w._doorBusy) { play(2); bad.push(...troubles()); } } catch (e) { bad.push(`THROWS ${e.stack.split('\n').slice(0, 3).join(' | ').replace(/http\S*\/js\//g, '')}`); }
        if (bad.length) { rows.push([last.slice(-4, -1).join(' > '), name, bad.join('; ')]); last.length = 0; }
        if (bad.length || tried % 50 === 49) { try { await clean(); const after = walk(); if (after.length) rows.push([last.slice(-4, -1).join(' > '), name, after.join('; ')]); } catch (e) { rows.push(['cleaning', name, e.message]); } last.length = 0; }
        await wait(0);
      }
    } else for (const [state, into] of Object.entries(states)) {
      if (!state.includes(onlyState)) continue;
      let before = null;
      for (const [start, go] of Object.entries(starts)) {
        if (start !== 'nothing' && !start.includes(onlyStart)) continue;
        const bad = [];
        try {
          await clean();
          const ok = await into(); play(2);
          if (ok === false || ok === null || (ok === undefined && !['on foot', 'in a room'].includes(state))) { missed.push(`${state}: ${ok}`); break; }
          await go(); play(45); await door(); play(2);
          bad.push(...troubles());
          await clean();
          bad.push(...walk());
        } catch (e) { bad.push(`THROWS ${e.stack.split('\n').slice(0, 3).join(' | ').replace(/http\S*\/js\//g, '')}`); }
        tried += 1;
        if (start === 'nothing') before = new Set(bad);
        const fresh = start === 'nothing' ? bad : bad.filter((b) => !before.has(b));
        if (fresh.length) rows.push([state, start, fresh.join('; ')]);
        await wait(0);
      }
    }
    return { rows, tried, missed };
  }, args);
  if (onlyState === '--reload') {
    let bad = 0;
    const names = await run('', '', 0, 1, 'names');
    const plain = await run('', '', 0, 1, 'after');
    for (const name of names) {
      const was = await run(name, '', 0, 1, 'into');
      await open();
      const now = await run(name, '', 0, 1, 'after');
      const wrong = [...now.bad, ...now.chips.filter((c) => !plain.chips.some((q) => q.split(' ')[0] === c.split(' ')[0])).map((c) => `still shown: ${c}`)];
      if (!was.ok) wrong.push('could not get into it');
      if (now.cash < was.cash) wrong.push(`cash ${was.cash} became ${now.cash}`);
      if (wrong.length) { bad += 1; console.log(`${name.padEnd(28)} ${wrong.join('; ')}`); }
    }
    console.log(`${names.length} states left by closing the page, ${bad} with trouble`);
    await browser.close();
    return;
  }
  const out = await run(onlyState, onlyStart, chain, Number(dice), '');
  for (const [state, start, bad] of out.rows) console.log(`${state.padEnd(28)} then ${start.padEnd(30)} ${bad}`);
  for (const m of out.missed) console.log(`could not get into the state "${m}"`);
  console.log(`${out.tried} ${chain ? 'in a row' : 'pairs tried'}, ${out.rows.length} with trouble`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
