// V_98: all four party games over the real data channel, called by coop-p2p.cjs (ONLY=party runs just this).
// The clock is moved on by hand where a person would only wait: two software-drawn tabs run at a few frames a second.
const W = 'window.__punchFace.getWorld3D()';

module.exports = async function party(host, guest, shot = null) {
  const out = {};
  const both = [host, guest];
  const state = (pg) => pg.evaluate(new Function(`const w = ${W}, p = w.party; return JSON.stringify({ st: p.st, car: w.inCar && [w.inCar.id, w.inCar.x, w.inCar.z], sees: [...w.remotePlayers.values()].map((r) => [r.id, r.tx, r.tz, r.inCarId, r.interiorId]) });`));
  const until = (pg, body, arg) => pg.waitForFunction(new Function('a', `const w = ${W}, p = w.party, s = p.st; ${body}`), arg, { timeout: 60000 }).then((h) => h.jsonValue(), async (e) => { throw new Error(`timed out: ${body}\nhost ${await state(host)}\nguest ${await state(guest)}\n${e.message}`); });
  const run = (pg, body, arg) => pg.evaluate(new Function('a', `const w = ${W}, p = w.party, s = p.st; ${body}`), arg);
  const guestId = await run(guest, 'return w.mp.myId');
  const hostId = await run(host, 'return w.mp.myId');
  const cash = (pg) => run(pg, 'return w.cash');
  for (const pg of both) await run(pg, 'if (w.inCar) w.toggleVehicle(); w.wanted = { stars: 0, timer: 0 };');

  // The room link as a QR code, drawn when the box is opened.
  out.qr = await host.evaluate(async () => { const d = document.getElementById('mp-qr'); d.open = true; for (let i = 0; i < 100 && document.getElementById('mp-qr-code').width < 200; i++) await new Promise((r) => setTimeout(r, 100)); return !d.hidden && document.getElementById('mp-qr-code').width; });

  /** The host picks, the guest's card shows, the guest presses yes, and both stand at the start. */
  const start = async (game) => {
    const before = [await cash(host), await cash(guest)];
    if (!await run(host, 'return p.open(a)', game)) throw new Error(`${game} did not open`);
    await guest.waitForSelector('#party-yes', { state: 'visible', timeout: 60000 });
    if (shot) await guest.screenshot({ path: `${shot}/party-${game}-call.png` });
    await guest.evaluate(() => document.getElementById('party-yes').click());
    for (const pg of both) await until(pg, "return s?.phase === 'ready'");
    await until(guest, 'return p.holds');
    await run(host, 'if (s.phase === "ready") s.t = 3.9; return 1');
    for (const pg of both) await until(pg, "return s?.phase === 'play'");
    return before;
  };
  /** Both screens show the same table, both are paid, and the game closes on both. */
  const finish = async (before) => {
    const rows = [];
    for (const pg of both) rows.push(await until(pg, "return s?.phase === 'podium' && p.rows && !document.getElementById('party-rows').parentElement.parentElement.hidden && { rows: p.rows.map((r) => [r.rank, r.name, r.text]), mine: p.rows.find((r) => r.me).rank, paid: p.paid }"));
    if (shot) await host.screenshot({ path: `${shot}/party-podium.png` });
    await run(host, 's.t = 99; return 1');
    for (const pg of both) await until(pg, 'return !p.st');
    const after = [await cash(host), await cash(guest)];
    return { same: JSON.stringify(rows[0].rows) === JSON.stringify(rows[1].rows), ranks: rows.map((r) => r.mine), rows: rows[0].rows, paid: rows.map((r, i) => r.paid > 0 && after[i] >= before[i] + r.paid) };
  };

  // 1. A race: both sit in a lent car, both drive the gates, the guest first.
  let cashWas = await start('race');
  out.cars = [await run(host, 'return w.inCar?.id'), await run(guest, 'return w.inCar?.id')];
  const drive = async (pg, id, seenOn) => {
    for (;;) {
      const at = await run(pg, 'const g = p.nextGate(); if (!g) return null; Object.assign(w.inCar, { x: g.x, z: g.z, speed: 0 }); return s.players.find((q) => q.id === p.id).next;');
      if (at === null) return;
      await until(seenOn, 'const q = s.players.find((r) => r.id === a.id); return q.done || q.next > a.at', { id, at });
      await until(pg, 'const q = s.players.find((r) => r.id === a.id); return q.done || q.next > a.at', { id, at });
    }
  };
  await drive(guest, guestId, host);
  if (shot) await guest.screenshot({ path: `${shot}/party-race-home.png` });
  await drive(host, hostId, host);
  out.race = await finish(cashWas);
  out.carsBack = await run(host, 'return a.every((id) => { const c = w.cars.find((q) => q.id === id); return !c.partyBot; })', out.cars);
  for (const pg of both) await run(pg, 'if (w.inCar) w.toggleVehicle(); return 1');

  // 2. Football: the host's ball rolls over the line; both screens count it, nobody gets the usual prize for it.
  // A book goal may pay at any moment, so look for the usual prize itself, not at the money.
  for (const pg of both) await run(pg, "window.__goals98 = 0; const real = w.note; w.note = function note(k, ...r) { if (k === 'goals') window.__goals98 += 1; return real.call(this, k, ...r); }; return 1");
  cashWas = await start('ball');
  out.teams = await run(guest, 'return s.players.map((q) => q.team)');
  await until(guest, 'return p.bots.length === 2');
  await run(host, 'Object.assign(w.soccerState, { x: 71.4, z: 180, vx: 14, vz: 0, cooldown: 0 }); return 1');
  out.goal = [await until(host, 'return s.goals[0] + s.goals[1] > 0 && s.goals'), await until(guest, 'return s.goals[0] + s.goals[1] > 0 && s.goals')];
  if (shot) await guest.screenshot({ path: `${shot}/party-ball.png` });
  out.goalPaid = await Promise.all(both.map((pg) => run(pg, 'return window.__goals98')));
  await run(host, 's.t = 119.95; return 1');
  out.ball = await finish(cashWas);

  // 3. Tag: the burning one stands next to the other, and the fire moves over on both screens.
  cashWas = await start('tag');
  const it = await run(host, 'return s.players.find((q) => q.it).id');
  const hot = it === hostId ? host : guest;
  const cold = hot === host ? guest : host;
  const other = it === hostId ? guestId : hostId;
  out.pace = await run(hot, 'return p.pace');
  const at = await run(cold, 'return { x: w.player.x, z: w.player.z }');
  await run(hot, 'Object.assign(w.player, { x: a.x + 0.8, z: a.z }); return 1', at);
  for (const pg of both) await until(pg, 'return s.players.find((q) => q.id === a).it', other);
  if (shot) await cold.screenshot({ path: `${shot}/party-tag.png` });
  await run(host, 's.t = 89.95; return 1');
  out.tag = await finish(cashWas);

  // 4. Hide: the seeker sees nothing at first; the hidden one is a thing on both screens, changes, and is found.
  cashWas = await start('hide');
  const seekerId = await run(host, 'return s.players.find((q) => q.it).id');
  const seeker = seekerId === hostId ? host : guest;
  const hider = seeker === host ? guest : host;
  const hid = seekerId === hostId ? guestId : hostId;
  out.blind = await until(seeker, "return document.getElementById('w3d-party').dataset.mode === 'blind' && p.holds");
  out.body = [await until(seeker, 'return !w.remotePlayers.get(a).mesh.root.visible', hid), await until(hider, 'return !w.playerMesh.root.visible')];
  const kind = await run(hider, 'return s.players.find((q) => q.id === p.id).kind');
  await run(hider, 'w.pressAction(); return 1');
  out.changed = await until(seeker, 'return s.players.find((q) => q.id === a.hid).kind !== a.kind', { hid, kind });
  await run(host, 's.t = 11.95; return 1');
  await until(seeker, 'return !p.holds');
  if (shot) await seeker.screenshot({ path: `${shot}/party-hide.png` });
  const spot = await run(hider, 'return { x: w.player.x, z: w.player.z }');
  await run(seeker, 'Object.assign(w.player, { x: a.x + 0.8, z: a.z }); return 1', spot);
  out.hide = await finish(cashWas);
  for (const pg of both) await until(pg, 'return w.playerMesh.root.visible');

  // 5. The guest goes out of the game in the middle of a race: the host ends alone, with the computer drivers still there.
  await start('race');
  await run(guest, 'return p.leave()');
  out.left = [await until(guest, 'return !p.on'), await until(host, 'return s.players.find((q) => q.id === a).gone', guestId)];
  await run(host, 's.t = 169.95; return 1');
  await until(host, "return s?.phase === 'podium'");
  await run(host, 's.t = 99; return 1');
  for (const pg of both) await until(pg, 'return !p.st');
  for (const pg of both) await run(pg, 'if (w.inCar) w.toggleVehicle(); return 1');
  return out;
};

module.exports.check = function check(assert, o) {
  const text = JSON.stringify(o);
  assert.ok(o.cars[0] && o.cars[1] && o.cars[0] !== o.cars[1], `V_98: each racer sits in a car of their own (${text})`);
  for (const g of ['race', 'ball', 'tag', 'hide']) assert.ok(o[g].same && o[g].paid.every(Boolean), `V_98: ${g} ends the same on both screens and pays both (${text})`);
  assert.deepEqual(o.race.ranks, [2, 1], `V_98: the guest came home first (${text})`);
  assert.ok(o.qr >= 200, `V_98: the room link has a QR code (${text})`);
  assert.ok(o.carsBack, 'V_98: the lent cars go back to the traffic');
  assert.deepEqual(o.goal[0], o.goal[1], 'V_98: the same score');
  assert.deepEqual(o.goalPaid, [0, 0], 'V_98: a goal in a match pays at the end, not at once');
  assert.deepEqual([...o.teams].sort(), [0, 0, 1, 1], 'V_98: two against two');
  assert.equal(o.pace, 1.05, 'V_98: who burns is a little faster');
  assert.ok(o.blind && o.body.every(Boolean) && o.changed, `V_98: the seeker counts, the hidden one is a thing (${text})`);
  assert.ok(o.left.every(Boolean), 'V_98: a guest who leaves blocks nobody');
};
