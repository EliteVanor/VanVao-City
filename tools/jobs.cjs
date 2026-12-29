// Every paid job at the wheel, driven with the keys along the line on the map, from start to end:
// node tools/jobs.cjs http://localhost:8080/ [taxi,missions,medic,fire,police,bus,drops,presents] [rounds]
// Prints what each job pays for the time it really took (money from goals taken out) and every place that was not reached.
// The robot drives like a careful beginner: it stops behind cars and backs out of corners. Two runs differ by a fifth. The police stay home and its car does not break: this is about the way, not about the crashes.
const { chromium } = require('playwright');

const JOBS = ['taxi', 'missions', 'medic', 'fire', 'police', 'bus', 'drops', 'presents'];

/** In the page: a driver that only presses keys. */
function makeRobot(w) {
  const DT = 1 / 30;
  const turnTo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const missed = [];
  let frames = 0;
  let stuckT = 0;
  let backT = 0;
  let side = 1;
  const tick = async () => { w._step(DT); if (++frames % 900 === 0) await new Promise((r) => { setTimeout(r); }); };
  const wait = async (s) => { for (let i = 0; i < s / DT; i++) await tick(); };

  /** A place some metres on along the line of the map, 3 m to the right of it. */
  const aim = (goal) => {
    const c = w.inCar;
    const far = Math.hypot(goal.x - c.x, goal.z - c.z);
    const pts = (w._pinRoute?.points || []).map((p) => (Array.isArray(p) ? { x: p[0], z: p[1] } : p));
    if (pts.length < 2 || far < (w.rescue.shift?.thief ? 45 : 14)) return { ...goal, far, turn: 0 };
    let leg = 0; let on = 0; let best = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]; const dx = pts[i + 1].x - a.x; const dz = pts[i + 1].z - a.z;
      const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(a.x + dx * t - c.x, a.z + dz * t - c.z);
      if (d < best - 0.01) { best = d; leg = i; on = t; }
    }
    const along = (m) => {
      for (let i = leg, t = on, left = m; i + 1 < pts.length; i++, t = 0) {
        const a = pts[i]; const dx = pts[i + 1].x - a.x; const dz = pts[i + 1].z - a.z; const len = Math.hypot(dx, dz) || 0.01;
        if (len * (1 - t) >= left) {
          const k = t + left / len; const off = len > 16 ? 3 : 0;
          return { x: a.x + dx * k - (dz / len) * off, z: a.z + dz * k + (dx / len) * off, yaw: Math.atan2(dx, dz) };
        }
        left -= len * (1 - t);
      }
      return { ...goal, yaw: null };
    };
    const v = Math.abs(c.speed); const now = along(0.01); const next = along(9 + v * 1.1);
    return { ...along(7 + v * 0.4), far, turn: now.yaw === null || next.yaw === null ? 0 : Math.abs(turnTo(next.yaw - now.yaw)) };
  };
  const gapAhead = () => {
    const c = w.inCar; const fx = Math.sin(c.yaw); const fz = Math.cos(c.yaw);
    let gap = 99;
    for (const o of w.cars) {
      const dx = o.x - c.x; const dz = o.z - c.z; const f = dx * fx + dz * fz;
      if (o !== c && f > 0 && f < 24 && Math.abs(dx * fz - dz * fx) < 2) gap = Math.min(gap, f - Math.max(0, Math.abs(c.speed) - Math.abs(o.speed || 0)) * 0.8);
    }
    return gap;
  };

  /** Drive where goal() says until done(). A place that takes longer than maxS goes on the list. */
  const drive = async (name, goal, done, { maxS = 200, top = 20, stopAt = 4 } = {}) => {
    const from = w.elapsed;
    while (!done() && w.elapsed - from < maxS && w.inCar) {
      const c = w.inCar; const g = goal();
      w.keys.clear();
      if (g) {
        const p = aim(g); const off = turnTo(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw); const gap = gapAhead();
        if (backT > 0) {
          backT -= DT;
          w.keys.add('s'); w.keys.add(off * side > 0 ? 'd' : 'a');
        } else {
          let want = Math.min(top, p.turn > 0.5 ? 9 : top, Math.sqrt(Math.max(0, 10 * (p.far - stopAt / 2))), Math.abs(off) > 0.7 ? 7 : top);
          if (gap < 9) want = Math.min(want, gap < 5 ? 0 : 5);
          if (c.speed < want) w.keys.add('w'); else if (c.speed > want + 1.5) w.keys.add('s');
          if (off > 0.06) w.keys.add('a'); else if (off < -0.06) w.keys.add('d');
          stuckT = Math.abs(c.speed) < 0.8 && (want > 1.5 || gap < 5) ? stuckT + DT : 0;
          if (stuckT > (gap < 5 ? 5 : 1.2)) { stuckT = 0; backT = 1.4; side = Math.random() < 0.25 ? -1 : 1; }
        }
      }
      await tick();
    }
    w.keys.clear();
    if (done()) return true;
    const c = w.inCar || w.player; const g = goal();
    missed.push(`${name}: ${w.inCar ? 'not there' : 'out of the car'} after ${(w.elapsed - from).toFixed(0)} s, at ${c.x.toFixed(0)},${c.z.toFixed(0)}, sent to ${g ? `${g.x.toFixed(0)},${g.z.toFixed(0)}` : 'nowhere'}`);
    return false;
  };
  const board = async (car = w.cars.find((q) => q.kind === 'car' && !q.police && !q.npcDriver && !q.ai && q.seatCount >= 2 && (!q.wk || q.wk.state === 'ok'))) => {
    if (w.inCar) w.toggleVehicle();
    Object.assign(w.player, { x: car.x + 2, z: car.z, y: 0, vy: 0 });
    w._snapCamera();
    w.toggleVehicle(car);
    await wait(0.2);
  };
  return { drive, wait, tick, board, missed };
}

(async () => {
  const url = process.argv[2] || 'http://localhost:8080/';
  const picked = (process.argv[3] || JOBS.join(',')).split(',');
  const rounds = Number(process.argv[4]) || 3;
  for (const j of picked) if (!JOBS.includes(j)) throw new Error(`no job "${j}" (${JOBS.join(', ')})`);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  for (const job of picked) {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
    page.on('pageerror', (e) => { bad += 1; console.log('ERROR', e.stack); });
    await page.addInitScript(() => {
      localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; // nobody looks
    });
    await page.goto(url);
    await page.click('#enter-3d-btn', { force: true });
    await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
    await page.addScriptTag({ content: `window.makeRobot = ${makeRobot}` });
    const out = await page.evaluate(async ([job, rounds]) => {
      const w = window.__punchFace.getWorld3D();
      w.stop(); w.running = true; cancelAnimationFrame(w.raf);
      const R = window.makeRobot(w);
      const v = document.querySelector('script[type=module]').src.match(/v=\d+/)[0];
      const { kindOf } = await import(`/js/world3d-rescue-logic.js?${v}`);
      const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
      const nav = () => w._navGoal(w._pinRef());
      w._triggerWanted = () => {};
      const hurt = w.wrecks.damageCar;
      w.wrecks.damageCar = function safe(car, ...a) { return car === w.inCar ? false : hurt.call(this, car, ...a); };
      let goals = 0;
      const purse = (name) => { const f = w.book[name]; w.book[name] = function counted(...a) { const was = w.cash; const r = f.apply(this, a); goals += w.cash - was; return r; }; };
      purse('_pay'); purse('_noteWeek');
      const lines = []; let cash = 0; let secs = 0;
      const round = async (play) => {
        const c0 = w.cash; const g0 = goals; const t0 = w.elapsed;
        await play();
        const got = w.cash - c0 - (goals - g0); const s = w.elapsed - t0;
        cash += got; secs += s;
        lines.push(`${got} in ${s.toFixed(0)} s`);
      };
      const rescue = (kind) => round(async () => {
        await R.board(w.cars.find((c) => kindOf(c) === kind && !c.npcDriver));
        w.rescue.horn();
        while (w.rescue.shift) {
          const { call } = w.rescue.shift;
          const goal = () => {
            const thief = w.rescue.shift?.thief;
            if (thief && Math.hypot(thief.x - w.inCar.x, thief.z - w.inCar.z) < 45) return { x: thief.x, z: thief.z };
            return call.spraying ? null : w.rescue.goal();
          };
          if (!await R.drive(kind, goal, () => w.rescue.shift?.call !== call, { stopAt: 3, top: 24 })) break;
        }
        w.rescue.stop();
      });
      const play = {
        async taxi() {
          await R.board();
          w.setTaxiShift(true);
          await round(async () => {
            for (let i = 0; i < rounds * 3; i++) {
              for (let k = 0; k < 150 && !w.taskState.activeTask; k++) await R.tick();
              const { id } = w.taskState.activeTask || {};
              if (!await R.drive('taxi', nav, () => w.taskState.activeTask?.id !== id)) break;
            }
          });
        },
        async missions() {
          for (const p of w.prizes) p.collected = true; // missions open after the first story
          for (let i = 0; i < rounds; i++) {
            for (const type of ['delivery', 'checkpoint', 'treasure', 'secret_drop']) {
              await R.board();
              w.startRandomTask(type);
              const { id } = w.taskState.activeTask;
              await round(() => R.drive(type, nav, () => w.taskState.activeTask?.id !== id));
              if (w.taskState.activeTask?.id === id) w.taskState = { ...w.taskState, activeTask: null };
            }
          }
        },
        async medic() { for (let i = 0; i < rounds; i++) await rescue('medic'); },
        async fire() { for (let i = 0; i < rounds; i++) await rescue('fire'); },
        async police() { for (let i = 0; i < rounds; i++) await rescue('police'); },
        async bus() {
          const { bus } = w.bus;
          Object.assign(w.player, { x: bus.x + 2, z: bus.z, y: 0 });
          w._sitDown(bus);
          for (let i = 0; i < 9000 && !w.bus.canTakeWheel(); i++) await R.tick();
          w.bus.takeWheel();
          await R.wait(0.2);
          await round(async () => {
            for (let i = 0; i < rounds * 8 && w.bus.shift; i++) {
              const { next } = w.bus.shift;
              if (!await R.drive(`bus stop ${next}`, () => w.bus.goal(), () => w.bus.shift?.next !== next, { stopAt: 2, top: 15 })) break;
            }
          });
        },
        async drops() {
          for (let i = 0; i < rounds; i++) {
            if (w.inCar) w.toggleVehicle();
            Object.assign(w.player, { x: -34, z: -136, y: 0 });
            w.kitchen.show('pho-beo');
            w.kitchen.startDrops();
            w.kitchen.close();
            await round(async () => {
              await R.board();
              while (w.kitchen.drops) {
                const at = w.kitchen.drops.i;
                if (!await R.drive(`bowl ${at}`, () => w.kitchen.ring, () => w.kitchen.drops?.i !== at, { stopAt: 3, top: 17 })) return;
              }
            });
          }
        },
        async presents() {
          w.setComfort({ festival: 'noel' });
          for (let i = 0; i < rounds; i++) {
            await R.board();
            if (!w.festival.startRun()) { lines.push('no presents to hand out'); return; }
            await round(() => R.drive('presents', () => w.festival.ring, () => !w.festival.run, { stopAt: 3, maxS: 400 }));
          }
        },
      };
      await R.wait(20); // the goals of the first seconds
      await play[job]();
      await pause(0);
      return { lines, missed: R.missed, perMin: secs ? Math.round(cash / secs * 60) : 0 };
    }, [job, rounds]);
    console.log(`${job.padEnd(9)} ${String(out.perMin).padStart(4)} a minute   ${out.lines.join(', ')}`);
    for (const m of out.missed) { bad += 1; console.log(`          ${m}`); }
    await page.close();
  }
  console.log(`${picked.length} jobs, ${bad} with trouble`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
