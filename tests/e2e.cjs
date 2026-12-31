// End-to-end check of the 2D punch game and 3D Mèowami City open world (v17).
// Run: npm start (in another terminal), then: node tests/e2e.cjs [url]
// Needs Playwright with Chromium installed. Works offline too: if the face model's CDN
// is unreachable, the game uses the saved crop, and this test still passes.
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');

const URL = process.argv[2] || 'http://localhost:8080/';
// V_63: game steps per drawn frame during long waits on game progress (see waitForFunction below).
const TURBO = Number(process.env.E2E_TURBO) || 6;
// V_126: this browser paints every pixel in software, and most of a run was waiting for pictures. At half the
// sharpness a frame takes 0.4 of the time; layout, taps and game code are the same. The bench phone
// (?perf=1) keeps its real scale, so the real sharpness runs too. Pictures for a person (SHOT_DIR) are sharp.
const SCALE = process.env.SHOT_DIR ? 1 : 0.5;
const DESK = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE };
const quick = (dev) => ({ ...dev, deviceScaleFactor: process.env.SHOT_DIR ? dev.deviceScaleFactor : SCALE });

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: ['--enable-unsafe-swiftshader', ...(process.env.CHROMIUM_PATH ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'] : [])],
  });
  let page = await browser.newPage(DESK);
  // V_40: CI prints nothing until the end, so a job that hits its time limit left no clue where.
  // Every wait over 20 s (and every wait that times out) logs its time and what it waited for.
  const T0 = Date.now();
  const pageProto = Object.getPrototypeOf(page);
  const waitFn = pageProto.waitForFunction;
  // V_63: a wait on game progress may pass { steps: TURBO }: the world then runs that many game steps
  // per drawn frame (world.simSteps) until the wait ends. Swiftshader spends ~700 ms drawing a frame and
  // ~4 ms stepping it, so game time runs about TURBO times faster. Only for waits whose check reads game
  // state that every step keeps (not wall-time UI waits).
  // V_87: the opening screen lies over the world until its first pictures are drawn.
  const worldOpen = async (pg) => {
    await pg.waitForSelector('#screen-3d.active', { timeout: 180000 });
    await pg.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.running && document.getElementById('w3d-opening').hidden, null, { timeout: 180000 });
    // V_130: the first pictures used to link six more (shadows, guns), one after the other, while everything stood still.
    const [warmed, linked] = await pg.evaluate(() => { const w = window.__punchFace.getWorld3D(); return [w._shadersWarmed, w.renderer.info.programs.length]; });
    assert.equal(linked, warmed, 'V_130: every shader is linked before the first picture');
    // V_131: the ground and the sky are painted last. Solid paint that leaves no depth would vanish under them.
    const lost = await pg.evaluate(() => {
      const w = window.__punchFace.getWorld3D(); const out = [];
      const sky = w.skyDome.dome.renderOrder; const ground = Math.max(...w.cityBatch.meshes.map((m) => (m.groundFrom < Infinity ? m.renderOrder : 0)));
      if (!(ground > 0 && sky > ground)) out.push(`order: ground ${ground}, sky ${sky}`);
      w.scene.traverse((o) => { for (const m of [o.material || []].flat()) if (!m.transparent && !m.depthWrite && m.colorWrite && o.renderOrder <= ground) out.push(o.name || o.parent?.name || o.type); });
      return out;
    });
    assert.deepEqual(lost, [], 'V_131: nothing solid is painted over by the ground or the sky');
  };
  const setSteps = (pg, n) => pg.evaluate((k) => { const w = window.__punchFace?.getWorld3D?.(); if (w) w.simSteps = k; }, n).catch(() => {});
  pageProto.waitForFunction = async function (fn, arg, opts) {
    const s = Date.now();
    let ok = false;
    const { steps = 1, ...rest } = opts || {};
    if (steps > 1) await setSteps(this, steps);
    try { const r = await waitFn.call(this, fn, arg, opts ? rest : undefined); ok = true; return r; } finally {
      if (steps > 1) await setSteps(this, 1);
      const d = Date.now() - s;
      if (d > 20000 || !ok) console.log(`[e2e ${Math.round((Date.now() - T0) / 1000)} s] ${ok ? 'slow' : 'failed'} wait ${Math.round(d / 1000)} s: ${String(fn).replace(/\s+/g, ' ').slice(0, 140)}`);
    }
  };
  // V_60: a wait on a game state that takes many game-seconds. Each try is a 180 s wait on game
  // progress; it tries again only while game time keeps moving, so a slow runner passes and a stalled game fails.
  const waitGameState = async (pg, fn, arg) => {
    for (let k = 0; ; k++) {
      const e0 = await pg.evaluate(() => window.__punchFace.getWorld3D().elapsed);
      try { return await pg.waitForFunction(fn, arg, { steps: TURBO, timeout: 180000 }); } catch (err) {
        const e1 = await pg.evaluate(() => window.__punchFace.getWorld3D().elapsed);
        if (k >= 3 || e1 - e0 < 2) throw err;
      }
    }
  };
  // V_111: stand at the driver's door of a car somebody drives. A car on its way home from an earlier check can be
  // right beside a house: the door is then inside the wall, the game moves you out, and that counts as walking off.
  // And the key takes the nearest car, which need not be the one meant. So it waits for a car whose door is free and
  // that is the nearest one, then runs `act(w, car)` in the same frame and gives back what that returns.
  const atDriversDoor = async (pg, act) => {
    await pg.evaluate(async () => { window.__doorLogic = await import('/js/world3d-logic.js?v=137'); });
    const got = await pg.waitForFunction((src) => {
      const w = window.__punchFace.getWorld3D(); const L = window.__doorLogic;
      for (const car of w.cars) {
        if (car.kind !== 'car' || !car.ai || !car.npcDriver || car.police || car.bus || car.wk?.state !== 'ok') continue;
        const x = car.x + Math.cos(car.yaw) * 2.5; const z = car.z - Math.sin(car.yaw) * 2.5; const y = car.y || 0;
        if (L.resolveBuildingCollisions(x, z, L.PLAYER_RULES.radius + 0.3, L.BUILDINGS, y, { solidEnterable: true }).hit) continue;
        if (L.resolvePropCollisions(x, z, L.PLAYER_RULES.radius + 0.3, w.propGrid, y).hit) continue;
        if (L.findNearestCar(x, z, w.cars, undefined, y) !== car) continue;
        Object.assign(w.player, { x, z, y });
        return { res: (0, eval)(`(${src})`)(w, car) };
      }
      return null;
    }, String(act), { timeout: 180000 });
    return (await got.jsonValue()).res;
  };
  const errors = [];
  const consoleErrors = [];
  // V_115: a browser without a window that holds a real mouse lock sends itself mouse moves without end (590,000 in 7 s,
  // against 5 in a normal window). On a slow frame they pile up until the machine is out of memory. So the page gets a
  // lock of its own with the browser's rules: it needs a click or a key first, and both ways fire the event.
  const lockStandIn = () => {
    let held = null; let allowed = false;
    const set = (el) => { if (held === el) return; held = el; queueMicrotask(() => document.dispatchEvent(new Event('pointerlockchange', { bubbles: true }))); };
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => held });
    Element.prototype.requestPointerLock = async function () {
      if (!allowed && !navigator.userActivation.isActive) throw new DOMException('no click or key before the lock', 'NotAllowedError');
      allowed = true;
      set(this);
    };
    Document.prototype.exitPointerLock = () => set(null);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && held) { allowed = false; set(null); } }, true);
  };
  // V_72: the city book pays cash for almost anything, which would shift every check that counts money.
  // These players have finished every goal already; the book's own check (v72) starts from an empty one.
  const { GOALS } = await import('../js/world3d-progress-logic.js?v=137');
  const doneBook = JSON.stringify({ steps: Object.fromEntries(GOALS.map((g) => [g.id, g.steps.length])) });
  const quietBook = (target) => target.addInitScript((book) => {
    if (!localStorage.getItem('punch-face:w3d-progress')) localStorage.setItem('punch-face:w3d-progress', book);
    if (!localStorage.getItem('punch-face:w3d-guide')) localStorage.setItem('punch-face:w3d-guide', '{"done":true}'); // V_78: nor does the paid guide
    if (!localStorage.getItem('punch-face:comfort')) localStorage.setItem('punch-face:comfort', '{"festival":"off"}'); // V_96: nor the calendar; its own check turns Noel on
  }, doneBook).then(() => target.addInitScript(lockStandIn));
  // Each part starts on its own fresh page, so a part never depends on what another one left behind.
  const openPage = async () => {
    page = await browser.newPage(DESK);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        // Ignore offline external CDN fetch logs when running without internet
        if (/cdn\.jsdelivr|mediapipe|ERR_NAME_NOT_RESOLVED|Failed to load resource/i.test(txt)) return;
        consoleErrors.push(txt);
      }
    });
    // count any attempt to speak: the game must stay voice-free
    await page.addInitScript(() => {
      window.__spoken = 0;
      if (window.speechSynthesis) window.speechSynthesis.speak = () => { window.__spoken++; };
    });
    await quietBook(page);
    await page.goto(URL);
  };
  // A page in the 3D city with all 3 prizes found, for a part that starts there.
  const openCity = async () => {
    await openPage();
    await page.click('#enter-3d-btn', { force: true });
    await worldOpen(page);
    await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.combat, null, { timeout: 180000 });
    await page.evaluate(() => { for (const z of window.__punchFace.getWorld3D().prizes) z.collected = true; });
  };
  // V_72: the run has parts that need nothing from each other, so CI runs them side by side: `city` (the 2D game, the 3D
  // city, photos, fishing, tables, a home, Noel), `jobs` (Tết, sirens, the race, kitchen, karaoke, bus, animals, traffic;
  // V_128: it was the second half of `city`), `combat` (weapons, police, driving) and `phone` (iPhone, iPad).
  // E2E_PART picks one or more (E2E_PART=phone); without it every part runs, one after the other.
  const PARTS = ['city', 'jobs', 'combat', 'phone'];
  const wanted = (process.env.E2E_PART || PARTS.join(',')).split(',').map((s) => s.trim()).filter(Boolean);
  for (const p of wanted) if (!PARTS.includes(p)) throw new Error(`unknown E2E_PART "${p}" (${PARTS.join(', ')})`);
  const summary = {};

  const cityPart = async () => {
    await openPage();

  // entrance: no words on screen, two icon buttons (2D play & 3D world), animals drawing
  const entranceText = (await page.textContent('#screen-entrance')).trim();
  assert.equal(entranceText, '', `entrance shows no words (saw "${entranceText}")`);
  assert.equal(await page.locator('#screen-entrance button').count(), 2, 'entrance has 2 icon buttons (2D and 3D)');
  assert.equal(await page.getAttribute('html', 'lang'), 'vi');

  // tools: the flip-flop is gone, the lamp is there, grab is selected by default
  const tools = await page.$$eval('.tool', (bs) => bs.map((b) => b.dataset.tool));
  assert.deepEqual(tools, ['punch', 'kick', 'lamp', 'bonk', 'grab']);

  await page.click('#enter-btn', { force: true }); // the button gently pulses
  await page.waitForSelector('#screen-game.active');
  await page.waitForTimeout(800);
  assert.equal(await page.getAttribute('.tool[data-tool="grab"]', 'aria-pressed'), 'true', 'hand (grab) is selected by default');
  assert.equal(await page.evaluate(() => window.__punchFace.game.tool), 'grab', 'game.tool starts as grab');
  // V_76: a tap with the hand slaps; holding a tool winds up a bigger hit, released on the head.
  const feel = await page.evaluate(async () => {
    const { game } = window.__punchFace;
    const c = game.canvas;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const at = () => { const h = game.partScreenPos('head'); const r = c.getBoundingClientRect(); return { clientX: h.x + r.left, clientY: h.y + r.top }; };
    const send = (type) => c.dispatchEvent(new PointerEvent(type, { pointerId: 77, bubbles: true, cancelable: true, ...at() }));
    const capture = c.setPointerCapture;
    c.setPointerCapture = () => {}; // a made-up finger cannot be captured
    const done = async (hits) => { for (let i = 0; i < 200 && game.state.hits < hits; i++) await wait(50); };
    send('pointerdown'); send('pointerup');
    await done(1);
    const slap = game.state.maxHp - game.state.hp;
    game.setTool('punch');
    send('pointerdown');
    for (let i = 0; i < 400 && !(game.press?.level >= 1); i++) await wait(50);
    const level = game.press?.level;
    const before = game.state.hp;
    send('pointermove'); send('pointerup');
    const left = game.press;
    for (let i = 0; i < 200 && game.state.hp === before; i++) await wait(50);
    const big = before - game.state.hp;
    c.setPointerCapture = capture;
    game.setTool('grab');
    game.state = { ...game.state, hp: game.state.maxHp, score: 0, combo: 0, hits: 0 };
    game.emitState();
    return { slap, level, big, left };
  });
  assert.ok(feel.slap > 0, `v76: a tap with the hand slaps (${JSON.stringify(feel)})`);
  assert.ok(feel.level === 1 && feel.big >= 20 && feel.left === null, `v76: the wound-up hit is big (${JSON.stringify(feel)})`);
  await page.click('.tool[data-tool="punch"]');

  await page.evaluate(() => {
    const { game } = window.__punchFace;
    const rewards = game.rewards.map((r) => ({ ...r }));
    rewards[0].score = 20;
    rewards[1].score = 40;
    rewards[1].repeatEvery = 40;
    game.setRewards(rewards);
  });

  const head = () => page.evaluate(() => window.__punchFace.game.partScreenPos('head'));
  const state = () => page.evaluate(() => ({ ...window.__punchFace.game.state, mode: window.__punchFace.game.mode }));

  const s0 = await state();
  assert.equal(s0.maxHp, 360, 'each life has 360 HP');
  assert.equal(await page.textContent('#hud-life'), 'văn ngu 1');

  const h = await head();
  await page.mouse.click(h.x, h.y);
  await page.waitForTimeout(250);
  const s1 = await state();
  assert.ok(s1.hp < s1.maxHp, `a punch should lower HP (hp=${s1.hp})`);
  assert.ok(s1.score > 0, 'a punch should raise the score');
  const bruises = await page.evaluate(() => window.__punchFace.game.bruises.length);
  assert.ok(bruises >= 1, 'a punch to the head leaves a bruise');

  let popups = 0;
  for (let i = 0; i < 150 && (await state()).phase !== 'ko'; i++) {
    if (await page.isVisible('#reward-layer')) { popups++; await page.click('#reward-ok'); await page.waitForTimeout(300); continue; }
    if (await page.isVisible('#cinema-layer')) { popups++; await page.keyboard.press('Escape'); await page.waitForTimeout(300); continue; }
    const p = await head();
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(110);
  }
  while (await page.isVisible('#reward-layer')) { popups++; await page.click('#reward-ok'); await page.waitForTimeout(300); }

  const ko = await state();
  assert.equal(ko.phase, 'ko', 'enough hits should K.O.');
  assert.equal(await page.textContent('#hud-hp'), 'K.O.');
  assert.ok(popups >= 2, `milestone rewards should pop up (saw ${popups})`);

  await page.waitForFunction(() => window.__punchFace.game.mode === 'alive', null, { timeout: 180000 }); // K.O. -> soul -> heaven -> respawn
  const back = await state();
  assert.equal(back.mode, 'alive', 'should respawn');
  assert.equal(back.hp, back.maxHp, 'respawn refills HP');
  assert.equal(back.score, ko.score, 'score carries over after respawn');
  assert.equal(await page.textContent('#hud-life'), 'văn ngu 2', 'second life is labeled văn ngu 2');
  assert.equal(await page.evaluate(() => window.__punchFace.game.bruises.length), 0, 'bruises heal on respawn');

  // V_33: the 1000-point prize is a video: it plays full screen with sound, not in the small card.
  // Set the score just under 1000 (lower if the run already passed it) so the crossing always happens here.
  const scoreBefore = (await state()).score;
  await page.evaluate(() => { const g = window.__punchFace.game; g.state = { ...g.state, score: 990 }; });
  {
    for (let i = 0; i < 20 && !(await page.isVisible('#cinema-layer')); i++) {
      if (await page.isVisible('#reward-layer')) { await page.click('#reward-ok'); continue; }
      const p = await head();
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(150);
    }
    await page.waitForSelector('#cinema-layer:not([hidden])', { timeout: 20000 });
    await page.waitForFunction(() => document.getElementById('cinema-video').currentTime > 0.3, null, { timeout: 20000 });
    const cine2d = await page.evaluate(() => {
      const v = document.getElementById('cinema-video');
      const r = document.getElementById('cinema-layer').getBoundingClientRect();
      const top = document.elementFromPoint(innerWidth / 2, innerHeight * 0.75);
      return { muted: v.muted, paused: v.paused, w: r.width, h: r.height, onTop: Boolean(top?.closest('#cinema-layer')), caption: document.getElementById('cinema-caption').textContent };
    });
    assert.equal(cine2d.paused, false, '2D 1000-point video plays');
    assert.equal(cine2d.muted, false, '2D 1000-point video plays with sound');
    assert.ok(cine2d.w === 1280 && cine2d.h === 720, `2D video covers the window (${cine2d.w}x${cine2d.h})`);
    assert.equal(cine2d.onTop, true, 'the video sits above any reward card (e2e repeats the 600 prize, so one fires at 1000 too)');
    assert.match(cine2d.caption, /1000/, 'the caption names the 1000-point prize');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#cinema-layer', { state: 'hidden', timeout: 20000 });
    while (await page.isVisible('#reward-layer')) { await page.click('#reward-ok'); await page.waitForTimeout(300); }
    await page.evaluate((sc) => { const g = window.__punchFace.game; g.state = { ...g.state, score: Math.max(g.state.score, sc) }; }, scoreBefore);
  }

  // 3D Mèowami City v64 world check: return home, enter 3D world, verify 200 buildings, >= 85 NPCs, cars, toys, photo mode, mobile controls, 3/3 prizes + tasks, and V_9/V_64 features
  await page.click('#btn-home');
  await page.waitForSelector('#screen-entrance.active');
  await page.click('#enter-3d-btn', { force: true });
  await worldOpen(page);
  await page.waitForTimeout(1000);
  // V_46: the first open of the day pays the daily gift and saves the streak.
  {
    const daily = await page.evaluate(() => JSON.parse(localStorage.getItem('punch-face:w3d-daily') || 'null'));
    assert.equal(daily?.streak, 1, `daily gift claimed on the first open (${JSON.stringify(daily)})`);
    assert.equal(await page.evaluate(() => window.__punchFace.getWorld3D()._claimDailyGift().reward), 0, 'only once a day');
  }

  const w3dInfo = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const [{ BUILDINGS, INTERIOR_THEMES, hasForbiddenNpcPrefix, VEHICLE_SPECS }, artMod, audioMod] = await Promise.all([
      import('./js/world3d-logic.js?v=137'),
      import('./js/world3d-art.js?v=137'),
      import('./js/audio.js?v=137'),
    ]);
    const bus = w?.cars?.find((c) => c.id === 'meowami-bus');
    const badNpcNames = (w?.npcs || []).map((n) => n.name).filter((n) => hasForbiddenNpcPrefix(n));
    return {
      running: w?.running,
      cars: w?.cars?.length,
      carSpecs: VEHICLE_SPECS.length,
      busSeats: bus?.seatCount,
      npcs: w?.npcs?.length,
      npcFaceIds: [...new Set((w?.npcs || []).map((n) => n.faceId).filter(Boolean))].sort(),
      badNpcNames,
      shopWorkers: w?.shopWorkers?.length,
      workerFaceIds: [...new Set((w?.shopWorkers || []).map((sw) => sw.mesh?.faceId).filter(Boolean))].sort(),
      buildings: BUILDINGS.length,
      enterableBuildings: BUILDINGS.filter((b) => b.enterable).length,
      doorBuildings: BUILDINGS.filter((b) => b.doorEnterable).length,
      interiorThemes: INTERIOR_THEMES.length,
      prizes: w?.prizes?.length,
      taskUnlockedInitially: w?.getTaskSnapshot?.()?.unlocked,
      hasViceSignExport: 'buildViceCitySign3D' in artMod,
      friendBillboards: w?.friendBillboards?.length || 0,
      kiosks: w?.kiosks?.length || 0,
      hasSoccerBall: Boolean(w?.soccerBallMesh),
      radioStation: audioMod.getRadioStation(),
      nowPlayingLabel: audioMod.getNowPlayingLabel(),
      vistaStats: w?.getOutsideVistaStats?.() || null,
    };
  });
  assert.equal(w3dInfo.running, true, '3D world should be running');
  assert.equal(w3dInfo.hasViceSignExport, false, 'world3d-art should not export removed buildViceCitySign3D');
  assert.equal(w3dInfo.friendBillboards, 5, 'should have 5 friend-face rooftop billboards');
  assert.ok(w3dInfo.kiosks >= 18, `should track >= 18 interactive kiosks (saw ${w3dInfo.kiosks})`);
  assert.equal(w3dInfo.hasSoccerBall, true, 'stadium should have interactive soccer ball');
  // V_60: the world builds one vehicle per spec (the unit test pins the spec count), so adding a vehicle no longer breaks e2e.
  assert.equal(w3dInfo.cars, w3dInfo.carSpecs, `3D world builds every vehicle spec (saw ${w3dInfo.cars} of ${w3dInfo.carSpecs})`);
  assert.equal(w3dInfo.busSeats, 6, 'Meowami bus should have 6 seats');
  assert.ok(w3dInfo.npcs >= 160, `3D world should have >= 160 lively NPCs (V_57 crowd) (saw ${w3dInfo.npcs})`);
  // V_57: walkers follow the sidewalks and cross only on the zebras, on the cars' red. Steps the
  // NPCs and lights 30 s of game time directly (swiftshader is too slow to wait for it).
  const cross57 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const t0 = w.elapsed;
    const out = { starts: 0, badStart: 0, lateOnGreen: 0, walkers: w.npcs.filter((n) => (n.walk || n.resident)).length, crossers: 0 };
    const was = new Map();
    for (let k = 0; k < 300; k++) {
      w.elapsed += 0.1;
      w._stepTrafficLights(0.1);
      w._stepNpcs(0.1);
      for (const n of w.npcs) {
        if (!n.walk || n.dead) continue;
        const light = n.walk.light === 'ns' ? w.trafficCycle.ns : w.trafficCycle.ew;
        if (n.crossing && !was.get(n)) { out.starts++; if (light !== 'red') out.badStart++; }
        if (n.crossing && light === 'green') out.lateOnGreen++;
        was.set(n, n.crossing);
      }
      out.crossers = Math.max(out.crossers, (w._crossers || []).length);
    }
    w.elapsed = t0;
    w._stepTrafficLights(0);
    return out;
  });
  assert.ok(cross57.walkers >= 100, `V_57: most of the crowd walks the sidewalks (${cross57.walkers})`);
  assert.ok(cross57.starts > 0, `V_57: walkers cross at the zebras (${JSON.stringify(cross57)})`);
  assert.equal(cross57.badStart, 0, `V_57: nobody steps onto a crossing unless the cars have red (${JSON.stringify(cross57)})`);
  assert.equal(cross57.lateOnGreen, 0, `V_57: nobody is still on a crossing when the cars get green (${JSON.stringify(cross57)})`);
  assert.deepEqual(
    w3dInfo.npcFaceIds,
    ['default', 'npc-1', 'npc-2', 'npc-3', 'npc-4', 'npc-5', 'npc-6', 'npc-7'],
    '3D street NPCs should include default face plus all 7 friend faces',
  );
  assert.deepEqual(w3dInfo.badNpcNames, [], `NPC names must have zero kinship/title prefixes (saw ${w3dInfo.badNpcNames.join(', ')})`);
  assert.equal(w3dInfo.shopWorkers, 12, '3D world should have 12 walk-in shop workers');
  assert.ok(w3dInfo.workerFaceIds.includes('default'), 'shop workers should include default face');
  assert.ok(
    w3dInfo.workerFaceIds.some((id) => id.startsWith('npc-')),
    'shop workers should include friend photo faces',
  );
  assert.ok(w3dInfo.buildings >= 174, `3D world should have >= 174 buildings (saw ${w3dInfo.buildings})`);
  assert.equal(w3dInfo.buildings, 216, '3D world should have 216 interactable buildings');
  assert.equal(w3dInfo.enterableBuildings, 12, '12 walk-in buildings');
  assert.equal(w3dInfo.doorBuildings, 204, '204 door-enterable buildings');
  assert.equal(w3dInfo.interiorThemes, 14, '14 themed 3D interiors');
  assert.equal(w3dInfo.prizes, 3, '3D world should have 3 prizes');
  assert.equal(w3dInfo.taskUnlockedInitially, false, 'endless tasks start locked until 3/3 prizes');
  assert.equal(await page.locator('#w3d-hint-list li').count(), 3, '3 prize hints should be listed');

  // V_9: Default Animal Crossing-inspired BGM & Outside Vista stats
  assert.equal(w3dInfo.radioStation, 'ac', `default radio station should be 'ac' (saw "${w3dInfo.radioStation}")`);
  assert.ok(
    w3dInfo.nowPlayingLabel.includes('Làng Mèo'),
    `getNowPlayingLabel() should include 'Làng Mèo' (saw "${w3dInfo.nowPlayingLabel}")`,
  );
  const vs = w3dInfo.vistaStats;
  assert.ok(vs, 'getOutsideVistaStats() should return stats');
  assert.ok(vs.mountainPeaks >= 60, `mountainPeaks >= 60 (saw ${vs.mountainPeaks})`);
  assert.ok(vs.waterfalls >= 1, `waterfalls >= 1 (saw ${vs.waterfalls})`);
  assert.ok(vs.lighthouses >= 1, `lighthouses >= 1 (saw ${vs.lighthouses})`);
  assert.ok(vs.volcanicIslands >= 1, `volcanicIslands >= 1 (saw ${vs.volcanicIslands})`);
  assert.ok(vs.sailboats >= 4, `sailboats >= 4 (saw ${vs.sailboats})`);
  assert.ok(vs.hotAirBalloons >= 4, `hotAirBalloons >= 4 (saw ${vs.hotAirBalloons})`);
  assert.ok(vs.clouds >= 20, `clouds >= 20 (saw ${vs.clouds})`);
  assert.ok(vs.airships >= 1, `airships >= 1 (saw ${vs.airships})`);
  assert.ok(vs.rainbowArcs >= 6, `rainbowArcs >= 6 (saw ${vs.rainbowArcs})`);
  assert.ok(vs.monorailCars >= 1, `monorailCars >= 1 (saw ${vs.monorailCars})`);

  // Verify Mèowami district HUD & zero Vice/Leonida/GTA branding leak
  const districtText = (await page.textContent('#w3d-district-pill')).trim();
  assert.ok(districtText.includes('Trung Tâm Mèowami'), `expected Mèowami district pill (saw "${districtText}")`);
  const screen3dText = await page.textContent('#screen-3d');
  assert.equal(/\b(vice|leonida|gta)\b/i.test(screen3dText || ''), false, 'no Vice/Leonida/GTA branding in 3D UI');

  // Verify Gangstar Vegas touch control nodes are present in DOM (including #w3d-touch-act)
  for (const sel of ['#w3d-joy-zone', '#w3d-steer-mode-btn', '#w3d-touch-nitro', '#w3d-touch-drift', '#w3d-touch-act']) {
    assert.equal(await page.locator(sel).count(), 1, `expected mobile control element ${sel}`);
  }

  // Verify Crayon Toy Wheel overlay (#w3d-toy-wheel)
  await page.click('#w3d-btn-toy');
  await page.waitForSelector('#w3d-toy-wheel:not([hidden])', { timeout: 20000 });
  assert.equal(await page.locator('#w3d-toy-wheel [data-toy]').count(), 4, 'Toy Wheel has 4 crayon toys');
  await page.click('#w3d-toy-wheel [data-toy="skate"]');
  await page.waitForSelector('#w3d-toy-wheel[hidden]', { state: 'attached', timeout: 20000 });

  // Verify MeoGram Photo Mode overlay (#w3d-photo-ui), Polaroid snap preview, and feed upload
  await page.click('#w3d-btn-photo');
  await page.waitForSelector('#w3d-photo-ui:not([hidden])', { timeout: 20000 });
  assert.equal(await page.locator('#w3d-photo-ui [data-photo-filter]').count(), 4, 'Photo Mode has 4 filters');
  await page.click('#w3d-photo-snap');
  await page.waitForSelector('#w3d-polaroid:not([hidden])', { timeout: 20000 });
  assert.ok((await page.locator('#w3d-feed-list .meogram-photo').count()) >= 1, 'MeoGram feed should show captured photo');
  // V_107: the camera studio: a pose, people near you, a tall framed picture, the self timer, save and share, a clip.
  await page.click('#w3d-polaroid-close');
  await page.click('[data-photo-pose="cheer"]');
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w._v107 = w.npcs.filter((n) => n.walk && !n.crossing && !n.dead).slice(0, 2).map((n, i) => {
      const was = { n, x: n.x, z: n.z };
      Object.assign(n, { x: w.player.x + 2.5 * (i ? 1 : -1), z: w.player.z + 1 });
      return was;
    });
  });
  await page.click('#w3d-photo-crowd');
  await page.waitForFunction(() => {
    const w = window.__punchFace.getWorld3D();
    const p = w.photo;
    return p.crowd.length >= 2 && p.crowd.every((c) => p.holds(c.n)) && w.playerMesh.armR.rotation.z > 1.8 && p.shown === 'cheer';
  }, null, { timeout: 180000 });
  await page.click('[data-photo-panel="frame"]');
  await page.click('[data-photo-frame-id="tet"]');
  const wide = await page.evaluate(() => window.__punchFace.getWorld3D().photo.tall);
  if (!wide) await page.click('#w3d-photo-shape');
  await page.click('#w3d-photo-timer');
  const v107at = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); return [w.book.p.nums.photos, w.book.p.nums.timerPics || 0]; });
  await page.click('#w3d-photo-snap');
  await page.waitForFunction((n) => window.__punchFace.getWorld3D().book.p.nums.timerPics === n + 1, v107at[1], { timeout: 180000 });
  await page.waitForSelector('#w3d-polaroid:not([hidden])', { timeout: 20000 });
  const v107shot = await page.evaluate(async () => {
    const img = document.querySelector('#w3d-polaroid-img');
    await img.decode();
    const s = window.__punchFace.getWorld3D().book.p.nums;
    return { w: img.naturalWidth, h: img.naturalHeight, crowd: s.crowdPics, share: !document.querySelector('#w3d-polaroid-share').hidden };
  });
  assert.deepEqual([v107shot.w, v107shot.h], [360, 640], 'V_107: a tall picture');
  assert.ok(v107shot.crowd >= 1, 'V_107: people near you count');
  const [photoFile] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#w3d-polaroid-save')]);
  assert.match(photoFile.suggestedFilename(), /^meowami-anh-\d{8}-\d{6}\.jpg$/);
  await page.click('#w3d-polaroid-close');
  await page.click('#w3d-photo-timer');
  await page.click('#w3d-photo-timer'); // off again
  await page.click('#w3d-photo-clip');
  await page.waitForSelector('#w3d-clip-chip.rec', { timeout: 180000 });
  await page.click('#w3d-photo-exit'); // it goes on while you play, and covers nothing when it is done
  await page.evaluate(() => { const { on } = window.__punchFace.getWorld3D().photo.clip; if (on) on.left = Math.min(on.left, 3); });
  await page.waitForSelector('#w3d-clip-chip:not(.rec):not([hidden])', { timeout: 180000 });
  assert.equal(await page.locator('#w3d-clip-card').isVisible(), false, 'V_107: no card over the road');
  await page.click('#w3d-clip-chip');
  await page.waitForSelector('#w3d-clip-card:not([hidden])', { timeout: 20000 });
  await page.waitForFunction(() => { const v = document.querySelector('#w3d-clip-video'); return v.readyState >= 2 && v.videoWidth === 720 && v.videoHeight === 1280; }, null, { timeout: 20000 });
  const shared = await page.evaluate(async () => { // a browser with a share sheet gets the file itself
    const real = [navigator.canShare, navigator.share];
    let got = null;
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { got = d.files[0]; } });
    document.querySelector('#w3d-clip-share').click();
    await new Promise((r) => setTimeout(r, 50));
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: real[0] });
    Object.defineProperty(navigator, 'share', { configurable: true, value: real[1] });
    const w = window.__punchFace.getWorld3D();
    // V_124: it carries what the player heard, and the card says so.
    const heard = await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(await got.arrayBuffer()).then((a) => a.duration, () => 0);
    return { name: got?.name, size: got?.size, clips: w.book.p.nums.clips, on: w.photo.clip.on, heard, says: document.querySelector('#w3d-clip-meta').textContent };
  });
  assert.match(shared.name || '', /^meowami-clip-\d{8}-\d{6}\.(mp4|webm)$/);
  assert.ok(shared.size > 5000 && shared.size < 12e6 && shared.clips === 1 && shared.on === null, `V_107: a clip (${JSON.stringify(shared)})`);
  assert.ok(shared.heard > 1 && /, có tiếng$/.test(shared.says), `V_124: a clip has sound (${JSON.stringify(shared)})`);
  await page.click('#w3d-clip-close');
  await page.waitForSelector('#w3d-photo-ui[hidden]', { state: 'attached', timeout: 20000 });
  assert.deepEqual(await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    for (const o of w._v107) Object.assign(o.n, { x: o.x, z: o.z });
    delete w._v107;
    const m = w.playerMesh;
    return [w.photo.crowd.length, w.photo.pose, m.armR.rotation.z, m.legL.rotation.z, m.body.position.y];
  }), [0, null, 0, 0, 0], 'V_107: out of photo mode nothing stays bent');

  // Collect all 3 prizes and verify the shared RewardPopup displays each one
  const foundTitles = [];
  for (let i = 0; i < 2; i++) {
    await page.evaluate((idx) => window.__punchFace.getWorld3D().teleportToPrize(idx), i);
    await page.waitForSelector('#reward-layer:not([hidden])', { timeout: 20000 });
    foundTitles.push((await page.textContent('#reward-title')).trim());
    await page.click('#reward-ok');
    await page.waitForTimeout(300);
  }
  // V_16: the third prize plays its video full screen with sound instead of the small card
  await page.evaluate(() => window.__punchFace.getWorld3D().teleportToPrize(2));
  await page.waitForSelector('#cinema-layer:not([hidden])', { timeout: 20000 });
  await page.waitForFunction(() => document.getElementById('cinema-video').currentTime > 0.3, null, { timeout: 20000 });
  const cinema = await page.evaluate(() => {
    const v = document.getElementById('cinema-video');
    const r = document.getElementById('cinema-layer').getBoundingClientRect();
    return { muted: v.muted, paused: v.paused, w: r.width, h: r.height, caption: document.getElementById('cinema-caption').textContent };
  });
  assert.equal(cinema.paused, false, 'prize-3 video plays');
  assert.equal(cinema.muted, false, 'prize-3 video plays with sound');
  assert.equal(cinema.w, 1280, 'video covers the window width');
  assert.equal(cinema.h, 720, 'video covers the window height');
  foundTitles.push(cinema.caption.includes('Văn ngu vãi') ? 'Văn ngu vãi' : cinema.caption);
  await page.click('#cinema-close');
  await page.waitForSelector('#cinema-layer[hidden]', { state: 'attached', timeout: 20000 });
  assert.deepEqual(foundTitles, ['+1 Hắt sáng của meo', '+1 Đèn của meo', 'Văn ngu vãi']);
  assert.equal((await page.textContent('#w3d-prizes-count')).trim(), '🎁 3/3');

  // Verify Endless Randomized Tasks auto-unlock after 3/3 prizes
  // V_19: the task card lives in the side dock, which starts closed; the chip sums it up.
  await page.waitForSelector('#w3d-task-card:not([hidden])', { state: 'attached', timeout: 20000 });
  assert.equal(await page.getAttribute('#w3d-dock-toggle', 'aria-expanded'), 'false', 'dock starts closed');
  assert.ok(await page.isHidden('#w3d-task-card'), 'task card hidden while the dock is closed');
  assert.match(await page.textContent('#w3d-dock-summary'), /\d+s/, 'closed dock chip shows the task timer');
  await page.click('#w3d-dock-toggle');
  await page.waitForSelector('#w3d-task-card:not([hidden])', { timeout: 20000 });
  const taskSnap = await page.evaluate(() => window.__punchFace.getWorld3D().getTaskSnapshot());
  assert.equal(taskSnap.unlocked, true, 'tasks should unlock after collecting 3/3 prizes');
  assert.ok(taskSnap.activeTask && taskSnap.activeTask.type, 'an active randomized task should auto-start');

  // Open MeoOS phone Tasks tab and verify unlocked Mèowami task UI
  await page.click('#w3d-btn-phone');
  await page.waitForSelector('#w3d-phone:not([hidden])', { timeout: 20000 });
  await page.click('#w3d-phone .w3d-tab[data-tab="tasks"]');
  const lockNote = (await page.textContent('#task-lock-note')).trim();
  assert.ok(lockNote.includes('Mèowami'), `task lock note should reference Mèowami (saw "${lockNote}")`);
  assert.equal(await page.locator('#task-lock-note.unlocked').count(), 1, 'task lock note should show unlocked state');
  // V_125: the owner's laptop fell to 33 pictures a second with the phone open. The game must not slow itself down there.
  assert.deepEqual(await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); return [w.menuOpen, w._restFrameMs(performance.now())]; }), [true, 0], 'V_125: an open phone keeps the full frame rate on a computer');
  await page.click('#w3d-phone-close');
  await page.waitForSelector('#w3d-phone[hidden]', { state: 'attached', timeout: 20000 });

  // V_9: Weather modes + post-rain rainbow activation
  const weatherRes = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.setTimeMode('day');
    const modes = ['sunny', 'petals', 'rain', 'fireflies'];
    const switched = modes.map((m) => w.setWeatherMode(m).active);
    w.setWeatherMode('rain');
    const postRain = w.setWeatherMode('sunny');
    const vistaRainbow = w.getOutsideVistaStats()?.rainbowAlpha ?? 0;
    return { switched, postRain, vistaRainbow };
  });
  assert.deepEqual(weatherRes.switched, ['sunny', 'petals', 'rain', 'fireflies'], 'all 4 weather modes should switch cleanly');
  assert.ok(weatherRes.postRain.rainbowAlpha > 0.3, `post-rain rainbowAlpha should be > 0.3 (saw ${weatherRes.postRain.rainbowAlpha})`);
  assert.equal(weatherRes.postRain.rainbowActive, true, 'post-rain rainbowActive should be true');
  assert.ok(weatherRes.vistaRainbow > 0.3, `outsideVista rainbowAlpha should be > 0.3 (saw ${weatherRes.vistaRainbow})`);
  await page.waitForTimeout(200);
  const weatherPillText = (await page.textContent('#w3d-weather-pill')).trim();
  assert.ok(weatherPillText.includes('🌈'), `HUD weather pill should show post-rain rainbow (saw "${weatherPillText}")`);
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.setWeatherMode('auto');
    w.setTimeMode('auto');
  });

  // V_9: Pet switching (cat -> dog -> duck)
  const petRes = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const seq = [w.petId];
    seq.push(w.setPet('dog'));
    seq.push(w.setPet('duck'));
    return {
      seq,
      meshPetId: w.activitiesSys?.getPetMesh?.()?.userData?.petId,
    };
  });
  assert.deepEqual(petRes.seq, ['cat', 'dog', 'duck'], 'pet should switch cat -> dog -> duck');
  assert.equal(petRes.meshPetId, 'duck', '3D pet companion mesh should match active duck pet');

  // V_9 / V_64: Fast-travel across scenic landmarks including southern Vietnam districts
  const travelRes = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { FAST_TRAVEL_SPOTS } = await import('./js/world3d-activities-logic.js?v=137');
    const { getGroundHeight, PLATFORMS } = await import('./js/world3d-logic.js?v=137');
    const order = ['doi-hoang-hon', 'ben-giai-tri', 'ha-noi', 'hue-hoi-an', 'sai-gon', 'ha-long', 'bai-bien'];
    const checks = [];
    for (const id of order) {
      const ok = w.teleportToLandmark(id);
      const spot = FAST_TRAVEL_SPOTS.find((s) => s.id === id);
      checks.push({
        id,
        ok,
        dist: spot ? Math.hypot(w.player.x - spot.x, w.player.z - spot.z) : 999,
      });
    }
    return {
      checks,
      hasAnim: Boolean(w._vietnamAnimGroup),
      junkCount: w._vietnamJunkBoats?.length ?? 0,
      lanternCount: w._vietnamLanterns?.length ?? 0,
      goldenBridgeY: getGroundHeight(230, 10, 400, PLATFORMS),
      bitexcoHelipadY: getGroundHeight(128, 40, 504, PLATFORMS),
    };
  });
  for (const c of travelRes.checks) {
    assert.equal(c.ok, true, `fast-travel to ${c.id} should succeed`);
    assert.ok(c.dist < 1, `player should land at ${c.id} (dist=${c.dist})`);
  }
  assert.equal(travelRes.hasAnim, true, 'V_64: _vietnamAnimGroup present');
  assert.equal(travelRes.junkCount, 2, 'V_64: 2 bobbing Hạ Long junk boats');
  assert.equal(travelRes.lanternCount, 12, 'V_64: 12 floating Hội An lanterns');
  assert.ok(Math.abs(travelRes.goldenBridgeY - 6.2) < 0.2, `V_64: Cầu Vàng deck height ~6.2 (saw ${travelRes.goldenBridgeY})`);
  assert.ok(Math.abs(travelRes.bitexcoHelipadY - 36.2) < 0.2, `V_64: Bitexco helipad height ~36.2 (saw ${travelRes.bitexcoHelipadY})`);

  // V_9: Fishing mini-game (startFishing -> waiting -> bite -> reelFishing)
  const castStarted = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { FISHING_SPOTS } = await import('./js/world3d-activities-logic.js?v=137');
    const spot = FISHING_SPOTS[0];
    w.player.x = spot.x;
    w.player.y = spot.y || 0;
    w.player.z = spot.z;
    return w.startFishing(spot) && w.fishingState.phase === 'waiting';
  });
  assert.equal(castStarted, true, 'fishing should enter waiting phase');
  await page.waitForSelector('#w3d-fish-bar:not([hidden])', { timeout: 20000 });
  await page.waitForFunction(
    () => window.__punchFace.getWorld3D()?.fishingState?.phase === 'bite',
    null,
    { steps: TURBO, timeout: 180000, polling: 40 },
  );
  await page.waitForSelector('#w3d-fish-bar.bite', { timeout: 20000 });
  const fishRes = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    // V_74: anything but a common fish fights. Here it only has to come up: pull while the line is slack.
    let reel = w.reelFishing();
    for (let i = 0; i < 4000 && w.fishingState.phase === 'fight'; i++) {
      const f = w.fishingState.fight;
      if (!f.surging && f.tension < 0.5) reel = w.reelFishing();
      else w.angler.step(0.03);
    }
    return {
      ok: reel.ok,
      event: reel.event,
      hasFish: Boolean(reel.fish && reel.fish.id),
      phaseAfter: w.fishingState.phase,
      fishTotalCount: w.getCollectionSnapshot().fishTotalCount,
    };
  });
  assert.equal(fishRes.ok, true, 'reelFishing during bite should succeed');
  assert.equal(fishRes.event, 'caught', 'reelFishing should return caught event');
  assert.equal(fishRes.hasFish, true, 'caught fish should have species metadata');
  assert.equal(fishRes.phaseAfter, 'idle', 'fishing phase should return to idle');
  assert.ok(fishRes.fishTotalCount >= 1, 'Critterpedia should record caught fish');
  // V_74: the fish buyer's stall can be reached, shows the day's order, and sells a rod.
  const stall74 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const { x, y, z } = w.player;
    const cash = w.cash;
    w.player.x = w.angler.stall.x;
    w.player.z = w.angler.stall.z;
    w.player.y = 0;
    const shop = w.vendorInteraction();
    w.cash = 1000;
    const out = { kind: shop.vendorKind, order: shop.order.rows.length, bought: w.buyShopItem(shop.id, 'carbon'), left: w.cash, rod: w.angler.rod.id };
    w.cash = cash;
    Object.assign(w.player, { x, y, z });
    return out;
  });
  assert.deepEqual(stall74, { kind: 'fish', order: 3, bought: true, left: 100, rod: 'carbon' }, 'v74: the fish stall');
  // V_75: the night market opens after dark, sells at its counters, and sits on the walkers' map.
  const market75 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { STALLS } = await import('./js/world3d-night-logic.js?v=137');
    const { x, y, z } = w.player;
    const { cash, timePhase } = w;
    Object.assign(w.player, { x: STALLS[3].front.x, y: 0, z: STALLS[3].front.z });
    w.timePhase = 0.14;
    w.night.step(0.016);
    const day = [w.night.lit.visible, w.nearVendor()?.kind || null];
    w.timePhase = 0.85;
    w.night.step(0.016);
    const v = w.nearVendor();
    w.cash = 100;
    const out = { day, night: w.night.lit.visible, kind: v?.kind, bought: w.buyShopItem('night-market', STALLS[3].dish.id), left: 100 - w.cash === STALLS[3].dish.price, lane: w.night.lane.length };
    Object.assign(w, { cash, timePhase });
    Object.assign(w.player, { x, y, z });
    w.night.step(0.016);
    return out;
  });
  assert.deepEqual(market75, { day: [false, null], night: true, kind: 'market-bot-chien', bought: true, left: true, lane: 6 }, 'v75: the night market');
  // V_77: a star course runs from the first gate to the last, pays its stars once, and sits on the map screen.
  const course77 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { CHALLENGE_BY_ID } = await import('./js/world3d-challenge-logic.js?v=137');
    const { inCar, cash } = w;
    const c = CHALLENGE_BY_ID.get('sky-coast');
    const heli = w.cars.find((v) => v.kind === 'heli'); // a real one: the HUD reads its seats
    const { x, y, z, speed } = heli;
    const fly = () => {
      Object.assign(heli, { speed: 20 }, c.gates[0]);
      w.inCar = heli;
      w.challenges.run.cool = 0;
      let led = 0; // gates after which the arrow has a next gate to lead to
      for (const g of c.gates) { Object.assign(heli, g); w.challenges.step(0.5); if (w.challenges.nextGate()) led += 1; }
      return led;
    };
    const before = w.challenges.list().stars;
    const led = fly();
    const first = w.cash - cash;
    const mid = w.cash;
    fly();
    const out = { led, stars: w.challenges.list().stars - before, first, again: w.cash - mid, saved: Boolean(JSON.parse(localStorage.getItem('punch-face:w3d-stars'))['sky-coast']) };
    Object.assign(heli, { x, y, z, speed });
    Object.assign(w, { inCar, cash });
    w.challenges.step(0.016);
    return out;
  });
  assert.deepEqual(course77, { led: 13, stars: 3, first: 1090, again: 40, saved: true }, 'v77: a star course');
  // V_82: a real slide charges the boost and lets go faster; a trap gives stars; the phone folds the list by kind.
  const road82 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { CHALLENGE_BY_ID } = await import('./js/world3d-challenge-logic.js?v=137');
    const { inCar, cash } = w;
    const player = { x: w.player.x, y: w.player.y, z: w.player.z };
    const car = w.cars.find((c) => c.id === 'pink-sports');
    const was = { x: car.x, y: car.y, z: car.z, yaw: car.yaw, speed: car.speed, nitro: car.nitro };
    w.inCar = car;
    const out = {};
    const read = w._readInput;
    const drive = (n, inp) => { w._readInput = () => ({ forward: 1, right: 0, climb: 0, sprint: false, jump: false, nitro: false, drift: false, ...inp }); for (let i = 0; i < n; i++) { w._stepPlayer(1 / 30, w._readInput(), {}); w.roads.step(1 / 30); } };
    Object.assign(car, { x: 50, y: 0, z: -272, yaw: 0, speed: 22, vy: 0 }); // the runway
    drive(75, { right: 1, drift: true });
    out.level = w.roads.boost.level;
    out.chip = document.getElementById('w3d-drift-chip').dataset.level;
    drive(12, {});
    out.fast = car.speed > car.maxSpeed * 1.1 && w.roads.push > 1.2;
    const c = CHALLENGE_BY_ID.get('trap-coast');
    w.roads.traps = { last: null, off: null };
    for (const z of [-20, 20]) { Object.assign(car, { x: c.x, y: 0, z: c.z + z, speed: 40 }); w.roads.step(1 / 30); }
    out.stars = w.challenges.list().rows.find((r) => r.id === 'trap-coast').stars;
    out.title = document.getElementById('w3d-stunt-title').textContent;
    w._readInput = read;
    Object.assign(car, was);
    Object.assign(w, { inCar, cash });
    Object.assign(w.player, player);
    w.roads.step(1 / 30);
    out.clean = !w.roads.boosting && !w.roads.lines.visible;
    return out;
  });
  assert.deepEqual({ ...road82, title: road82.title.startsWith('⭐⭐⭐') }, { level: 2, chip: '2', fast: true, stars: 3, title: true, clean: true }, `v82: ${JSON.stringify(road82)}`);
  // V_83: a board breaks once, pays and is saved. The drawn world leaves every board free: no street prop in it,
  // and a roof is drawn where the board stands (a raised block would hide it).
  const boards83 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const THREE = await import('./vendor/three.module.min.js');
    const L = await import('./js/world3d-logic.js?v=137');
    const { inCar, cash } = w;
    const { x, y, z } = w.player;
    const saved = localStorage.getItem('punch-face:w3d-boards');
    w.inCar = null;
    const b = w.boards.list.find((q) => !w.boards.found.has(q.id));
    const pass = () => { for (const d of [-3, 3]) { Object.assign(w.player, { x: b.x + d, y: b.y, z: b.z }); w.boards.step(); } };
    w.boards.last = null;
    const n = w.boards.found.size;
    pass(); pass();
    const out = { broke: w.boards.found.size - n, paid: w.cash - cash, saved: JSON.parse(localStorage.getItem('punch-face:w3d-boards')).includes(b.id), marks: w.boards.marks().some((m) => m.found) };
    out.props = w.boards.list.filter((q) => !q.roof && L.resolvePropCollisions(q.x, q.z, 0.9, w.propGrid, q.y).hit).map((q) => q.id);
    const ray = new THREE.Raycaster();
    ray.camera = w.camera;
    const roofs = w.boards.list.filter((q) => q.roof);
    const drawn = roofs.map(() => -Infinity);
    w.exteriorGroup.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.shadowProxy) return;
      const box = new THREE.Box3().setFromObject(o);
      roofs.forEach((q, i) => {
        if (q.x < box.min.x || q.x > box.max.x || q.z < box.min.z || q.z > box.max.z || box.max.y < q.y - 1) return;
        ray.set(new THREE.Vector3(q.x + 0.3, q.y + 9, q.z + 0.3), new THREE.Vector3(0, -1, 0));
        ray.far = 12;
        const hit = ray.intersectObject(o, false)[0];
        if (hit) drawn[i] = Math.max(drawn[i], hit.point.y - q.y);
      });
    });
    out.hidden = roofs.filter((q, i) => !(Math.abs(drawn[i]) < 0.4)).map((q) => q.id);
    w.boards.found.delete(b.id);
    w.boards._put(b, w.boards.list.indexOf(b));
    if (saved) localStorage.setItem('punch-face:w3d-boards', saved); else localStorage.removeItem('punch-face:w3d-boards');
    Object.assign(w, { inCar, cash });
    Object.assign(w.player, { x, y, z });
    w.boards.last = null;
    return out;
  });
  assert.deepEqual(boards83, { broke: 1, paid: 50, saved: true, marks: true, props: [], hidden: [] }, 'v83: smash boards');
  // V_118: a game at a sidewalk table: F on a stool, ô ăn quan by mouse, caro by keys, undo, kept after closing, a win that pays.
  const table118 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await sleep(50); return Boolean(ok()); };
    const was = { p: { x: w.player.x, y: w.player.y, z: w.player.z }, cash: w.cash, yaw: w.cameraYaw, pitch: w.cameraPitch, saved: localStorage.getItem('punch-face:w3d-tables'), stars: w.wanted.stars };
    const out = {};
    const dlg = document.getElementById('w3d-table');
    const tap = (k) => { const b = dlg.querySelector(`[data-key="${k}"]`); if (!b || b.disabled) return false; b.click(); return true; };
    const now = () => w.tables.view().now;
    if (w.activeDoorBuilding) await w.exitDoorBuilding();
    w.wanted.stars = 4;
    out.chased = w.tables.go();
    w.wanted.stars = 0;
    // V_120: the phone works from a car, a ride and a buffalo too: you get off and sit down.
    out.from = [];
    const car = w.cars.find((c) => !c.ai && c.kind === 'car' && !c.police && !c.wreck);
    const spot = [car.x, car.z];
    Object.assign(w.player, { x: car.x + 2, z: car.z, y: 0 });
    w.toggleVehicle(car);
    out.from.push(await until(() => w.inCar), w.tables.go(), !w.inCar && Math.hypot(car.x - spot[0], car.z - spot[1]) < 5);
    w.standUp();
    w.boardScenicRide('ferris');
    out.from.push(Boolean(w.activeRide), w.tables.go(), !w.activeRide);
    w.standUp();
    w.animals.rider = 0;
    out.from.push(w.animals.mounted, w.tables.go(), !w.animals.mounted);
    w.standUp();
    // V_132: nobody swims in a chair, and who is knocked out there lets go of it
    w.player.swimming = true;
    out.from.push(w.tables.go(), !w.player.swimming);
    const calm = w.comfort.calm;
    w.comfort.calm = false;
    w.combat.hurtPlayer(9999);
    out.from.push(w.combat.dead, !w.roomSeat);
    w.combat._respawn();
    w.comfort.calm = calm;
    w.wanted.stars = 0;
    const programs = w.renderer.info.programs.length;
    out.seat = [w.tables.go(), Boolean(w.roomSeat?.spot.table)];
    w._emitHud();
    out.words = document.getElementById('w3d-prompt').textContent;
    w.pressAction();
    out.open = [dlg.open, dlg.querySelectorAll('.table-game').length];
    w._lastInputAt = performance.now();
    // V_120: on a touch device the city rests behind it. V_125: on a computer it does not.
    const layout = w.cb.isTouchLayout;
    const restAs = (touch) => { w.cb.isTouchLayout = () => touch; const ms = w._restFrameMs(performance.now()); w.cb.isTouchLayout = layout; return ms; };
    out.rest = [restAs(true) > 0, restAs(false), (dlg.close(), restAs(true)), (w.pressAction(), dlg.open)];
    w._render();
    out.programs = w.renderer.info.programs.length - programs;
    out.rules = [tap('rules-oaq'), dlg.querySelectorAll('.table-rule').length, tap('back')];
    // ô ăn quan: a square, a way round; the computer answers; both moves taken back; closed and opened again
    w.tables.turns = 0;
    out.start = [tap('new-oaq-0'), tap('go-1'), tap('sq-2'), tap('go-1')];
    out.answer = await until(() => now().n === 2);
    const kept = [...now().st.b];
    await sleep(100);
    dlg.querySelector('.oaq')?.click(); // to the end of the show
    dlg.close();
    out.kept = JSON.parse(localStorage.getItem('punch-face:w3d-tables')).solo[0].moves.length;
    w.pressAction();
    await until(() => tap('undo'));
    out.undo = [now().n, now().st.b.join() !== kept.join()];
    tap('leave');
    // caro by keys: the ghost starts in the middle
    w.tables.turns = 0;
    tap('new-caro-0');
    const grid = dlg.querySelector('.caro');
    const key = (k) => grid.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    key('ArrowLeft'); key('ArrowLeft'); key('ArrowUp'); key('Enter');
    out.caro = [now().n, now().last];
    // four in a row on the board: the fifth wins and pays by level
    w.tables.at.solo.moves = [48, 100, 49, 102, 50, 104, 51, 160];
    for (const m of [48, 100, 49, 102, 50, 104, 51, 160]) if (!w.tables.at.st.c[m]) w.tables.at.st.c[m] = 1 + (m >= 100 ? 1 : 0);
    Object.assign(w.tables.at.st, { turn: 0, n: 8 });
    const cash = w.cash; const wins = w.book.p.nums.caroWins || 0;
    out.win = [w.tables.move(52), now().end?.won, w.cash > cash, await until(() => w.book.p.nums.caroWins === wins + 1)];
    out.said = /thắng/.test(dlg.querySelector('.table-say').textContent);
    tap('leave');
    // V_119: tiến lên: the hint lifts cards that may go down, three computers answer, a whole game ends with four places
    tap('new-cards-1');
    const { at } = w.tables;
    const mine = await until(() => at.st.turn === 0);
    out.cards = [mine, dlg.querySelectorAll('.card-hand .pcard').length, dlg.querySelectorAll('.card-seat').length];
    out.none = tap('put'); // nothing lifted, nothing to play
    tap('hint');
    const lifted = dlg.querySelectorAll('.card-hand [aria-pressed=true]').length;
    out.put = [tap(lifted ? 'put' : 'pass'), at.st.h[0].length === 13 - lifted];
    for (let i = 0; i < 400 && !at.st.over; i++) { if (at.st.turn === 0 && at.st.h[0].length) w.tables.put(w.tables.hint()); else w.tables.step(9); }
    out.places = [at.st.over, [...at.st.out].sort().join(''), at.end.place === at.st.out.indexOf(0), /Bạn về/.test(dlg.querySelector('.table-say').textContent)];
    tap('leave');
    dlg.close();
    w._keysDown?.clear?.();
    w.standUp();
    Object.assign(w.player, was.p);
    Object.assign(w, { cash: was.cash, cameraYaw: was.yaw, cameraPitch: was.pitch });
    w.wanted.stars = was.stars;
    w.tables.book.solo.clear();
    if (was.saved) localStorage.setItem('punch-face:w3d-tables', was.saved); else localStorage.removeItem('punch-face:w3d-tables');
    w._emitHud();
    return out;
  });
  assert.match(table118.words, /chơi cờ/, `v118: ${table118.words}`);
  delete table118.words;
  assert.deepEqual(table118, {
    chased: false, from: Array(13).fill(true), seat: [true, true], open: [true, 3], rest: [true, 0, 0, true], programs: 0, rules: [true, 5, true], start: [true, false, true, true], answer: true, kept: 2, undo: [0, true], caro: [1, 112 - 1 - 15], win: [true, true, true, true], said: true, cards: [true, 13, 3], none: false, put: [true, true], places: [true, '0123', true, true],
  }, `v118: ${JSON.stringify(table118)}`);
  // V_121: one thing at a time, whatever you were doing (tools/mixups.cjs tries every start from every state).
  const once121 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const was = { p: { x: w.player.x, y: w.player.y, z: w.player.z }, stats: w.combat.stats.deaths, yaw: w.cameraYaw };
    const spot = { x: w.player.x, z: w.player.z, castX: w.player.x, castZ: w.player.z + 5, name: 'thử', id: 'e2e' };
    const out = {};
    const fish = () => { const ok = w.startFishing(spot); if (ok) w.cancelFishing({ silent: true }); return ok; };
    w.animals.rider = 0;
    out.buffalo = [fish(), w.boardScenicRide('ferris'), w.animals.mounted];
    w.exitScenicRide();
    w.karaoke.show('karaoke');
    out.song = [fish(), w.boardScenicRide('ferris')];
    w.startFishing(spot);
    w.combat.dead = true;
    w.karaoke.step(0.01);
    out.fallen = [w.karaoke.open, fish(), w.boardScenicRide('ferris')];
    w.combat.dead = false;
    w.player.parachute = true;
    out.air = [fish()];
    const car = w.cars.find((c) => !c.ai && c.kind === 'car' && !c.police && !c.wreck);
    const at = [car.x, car.z];
    Object.assign(w.player, { x: car.x + 2, z: car.z, y: 0 });
    w.toggleVehicle(car);
    out.air.push(w.inCar === car, w.player.parachute);
    w.toggleVehicle();
    Object.assign(car, { x: at[0], z: at[1], speed: 0 });
    Object.assign(w.player, was.p, { vy: 0, parachute: false });
    w.wanted = { stars: 0, timer: 0 };
    w.cameraYaw = was.yaw;
    w._snapCamera();
    out.free = [fish(), w.karaoke.open];
    // no taxi shift in the middle of a race, and a friend with an odd skin gets a real one
    const { party } = w;
    w.party = { on: true };
    out.race = [w.setTaxiShift(true), w.taxiShift];
    w.party = party;
    const looks = ['constructor', 'no-such-skin'].map((skin) => {
      w._upsertRemotePlayer('e2e-odd', { name: 'Lạ', skin, x: 0, y: 0, z: 14 });
      const seen = [];
      w.remotePlayers.get('e2e-odd').mesh.root.traverse((o) => { if (o.isMesh) seen.push(o.geometry.type, [o.material].flat().map((m) => m.color?.getHexString()).join()); });
      w._removeRemotePlayer('e2e-odd');
      return seen.join(' ');
    });
    out.odd = [looks[0] === looks[1] && looks[0].length > 40];
    out.odd.push(w.remotePlayers.has('e2e-odd'));
    return out;
  });
  assert.deepEqual(once121, { buffalo: [false, true, false], song: [false, false], fallen: [false, false, false], air: [false, true, false], free: [true, false], race: [false, false], odd: [true, false] }, `v121: ${JSON.stringify(once121)}`);
  // V_116: a home of your own. Buy it in the shop, furnish it by touch, and it is still there after a reload and in a save code.
  const home116 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await sleep(50); return Boolean(ok()); };
    const url = (f) => performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes(f));
    const { getBlob, putBlobAt, deleteBlob } = await import(url('/storage.js'));
    const { collectSave, encodeSaveCode, decodeSaveCode } = await import(url('/save-logic.js'));
    if (w.activeDoorBuilding) { await w.exitDoorBuilding(); await sleep(900); }
    const was = { p: { x: w.player.x, y: w.player.y, z: w.player.z }, cash: w.cash, yaw: w.cameraYaw, book: w.home.book, saved: localStorage.getItem('punch-face:w3d-home'), done: w.album.done, print: await getBlob('album_rua'), mode: w.timeMode };
    const out = {};
    const Home = w.home.constructor;
    w.home.book = { homes: new Map(), store: new Map() };
    w.album.done = { rua: 1 };
    w.cash = 6000;
    const tap = (k) => { const b = document.querySelector(`#w3d-home [data-key="${k}"]`); if (!b || b.disabled) return false; b.click(); return true; };
    const calls = () => { w._snapCamera(); w._render(); return w.renderer.info.render.calls; };
    await w.enterDoorBuilding('pink-house');
    await until(() => !w._doorBusy);
    out.sale = [w._roomId(), w.roomSpots.some((s) => s.type === 'decor')];
    Object.assign(w.player, { x: 0, z: 0 });
    await sleep(700);
    w.pressAction();
    await until(() => document.getElementById('w3d-shop').open);
    const buy = document.getElementById('shop-home-btn');
    out.shop = [buy.hidden, buy.textContent];
    buy.click();
    out.bought = [tap('buy-pink-house'), w.cash >= 4800 && w.cash < 6000, document.querySelectorAll('#w3d-home .home-cell').length];
    out.room = w._roomId() === `pink-house#1~${w.home.tag}`;
    const programs = w.renderer.info.programs.length;
    document.getElementById('w3d-home').close();
    await sleep(200); // the close event comes a moment later: you are in the picture again
    const empty = calls();
    w.cb.onHomeDecor();
    const pieces = ['sofa', 'giuong', 'anh', 'be-ca', 'tivi', 'ban-an', 'nha-meo', 'dan', 'mai', 'cup', 'loa', 'sach'];
    out.put = pieces.every((id, i) => tap(`cell-${i}`) && tap(`piece-${id}`));
    out.cells = w.home.at.home.cells.size;
    // moving onto a full spot swaps, turning turns, putting away keeps the piece
    tap('cell-0'); tap('move'); tap('cell-1');
    out.moved = [0, 1].map((c) => w.home.at.home.cells.get(c).id);
    const rot = w.home.at.home.cells.get(1).rot;
    tap('turn');
    out.turned = (w.home.at.home.cells.get(1).rot - rot + 4) % 4;
    tap('cell-11'); tap('away');
    out.kept = [w.home.book.store.get('sach'), w.home.at.home.cells.has(11)];
    await sleep(300);
    out.watching = [w.home.edit, w.playerMesh.root.visible];
    document.getElementById('w3d-home').close();
    await sleep(300);
    out.closed = [w.home.edit, w.playerMesh.root.visible];
    out.more = calls() - empty;
    out.cat = Boolean(w.home.cat?.mesh.parent);
    // your own picture, from the print on this device
    const c = document.createElement('canvas'); c.width = 64; c.height = 48; c.getContext('2d').fillRect(0, 0, 64, 48);
    await putBlobAt('album_rua', await new Promise((r) => c.toBlob(r)));
    w.home.refresh();
    const picture = () => { let n = 0; w.interiorState.group.traverse((o) => { if (o.material?.map?.image instanceof ImageBitmap) n += 1; }); return n; };
    out.picture = await until(() => picture() === 1);
    w._render();
    out.shaders = w.renderer.info.programs.length - programs;
    // F on a piece, and F from nowhere in particular
    const fish = w.roomSpots.find((s) => s.act === 'be-ca');
    out.use = [Boolean(fish), w.home.use(fish)];
    // reload, and the save code
    const again = new Home(w);
    out.reload = [again.book.homes.get('pink-house').cells.size, again.book.store.get('sach')];
    const { entries } = decodeSaveCode(encodeSaveCode(collectSave(localStorage)));
    out.code = entries['w3d-home'] === localStorage.getItem('punch-face:w3d-home');
    await w.exitDoorBuilding(); await sleep(900);
    out.left = [w.home.at, w.home.cat, w._roomId()];
    // the way home
    Object.assign(w.player, { x: 0, y: 0, z: 14 });
    w.wanted = { stars: 3, timer: 30 };
    const chased = w.home.go('pink-house');
    w.wanted = { stars: 0, timer: 0 };
    out.go = !chased && w.home.go('pink-house');
    await until(() => w.activeDoorBuilding && !w._doorBusy);
    out.home = [w.activeDoorBuilding?.id, w.home.mine];
    await w.exitDoorBuilding(); await sleep(900);
    // give it all back
    w.home.book = was.book;
    w.album.done = was.done;
    if (was.saved) localStorage.setItem('punch-face:w3d-home', was.saved); else localStorage.removeItem('punch-face:w3d-home');
    if (was.print) await putBlobAt('album_rua', was.print); else await deleteBlob('album_rua');
    w.cash = was.cash;
    w.cameraYaw = was.yaw;
    Object.assign(w.player, was.p);
    return out;
  });
  assert.deepEqual(home116.sale, ['pink-house', false], 'v116: a house for sale is the room it always was');
  assert.deepEqual(home116.shop, [false, '🏡 Mua nhà này (💵 1200)'], 'v116: its owner sells it');
  assert.deepEqual(home116.bought, [true, true, 12], `v116: bought, and the plan is open (${JSON.stringify(home116.bought)})`);
  assert.ok(home116.room, 'v116: your home is a room of its own');
  assert.ok(home116.put && home116.cells === 12, `v116: twelve pieces on twelve spots (${home116.cells})`);
  assert.deepEqual([home116.moved, home116.turned, home116.kept], [['giuong', 'sofa'], 1, [1, false]], 'v116: move, turn, put away');
  assert.deepEqual([home116.watching, home116.closed], [[11, false], [-1, true]], 'v116: the camera looks at the spot, then back at you');
  assert.ok(home116.more <= 20, `v116: a full floor costs ${home116.more} more draws`);
  assert.ok(home116.cat && home116.picture, 'v116: the cat moved in, the picture hangs');
  assert.equal(home116.shaders, 0, 'v116: no new shader in a home');
  assert.deepEqual(home116.use, [true, true], 'v116: the fish tank answers F');
  assert.deepEqual([home116.reload, home116.code], [[11, 1], true], 'v116: still there after a reload and in a save code');
  assert.deepEqual(home116.left, [null, null, null], 'v116: outside nothing is left of it');
  assert.deepEqual([home116.go, home116.home], [true, ['pink-house', true]], 'v116: straight home from the phone');

  // V_96: Noel. Off it is nothing; on, the square is built in few draws, its presents lie on drawn roofs, and Santa's jobs pay.
  const noel96 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const f = w.festival;
    const THREE = await import('./vendor/three.module.min.js');
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (ok) => { for (let i = 0; i < 300 && !ok(); i++) await sleep(100); return Boolean(ok()); };
    const was = { car: w.inCar, cash: w.cash, acc: w.accessory, yaw: w.cameraYaw, mode: w.timeMode, phase: w.timePhase, p: { ...w.player } };
    const out = { off: [f.on, f.root.children.length, f.root.visible, f.solids.every((s) => s.down)], marksOff: f.marks() };
    w.inCar = null;
    w.setTimeMode('day');
    f.save.told = true;
    Object.assign(w.player, { x: 137, y: 0, z: 430 });
    w.setComfort({ festival: 'noel' });
    out.built = await until(() => f.built && f.square[0].visible);
    out.solid = f.solids.every((s) => !s.down);
    await sleep(400);
    let draws = 0;
    f.root.traverseVisible((o) => { if (o.isMesh || o.isLineSegments) draws += 1; });
    out.draws = draws;
    w._emitHud();
    out.prompt = document.getElementById('w3d-prompt').textContent;
    w.pressAction();
    out.phone = !document.getElementById('festival-panel').hidden && document.getElementById('festival-drop').getBoundingClientRect().height >= 44;
    out.hat = w.accessory;
    // presents: the drawn roof is where the present lies
    const ray = new THREE.Raycaster();
    ray.camera = w.camera;
    const drawn = f.gifts.map(() => -Infinity);
    w.exteriorGroup.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.shadowProxy || o.material.transparent) return;
      const box = new THREE.Box3().setFromObject(o);
      f.gifts.forEach((q, i) => {
        if (q.x < box.min.x || q.x > box.max.x || q.z < box.min.z || q.z > box.max.z || box.max.y < q.y - 1) return;
        ray.set(new THREE.Vector3(q.x + 0.1, q.y + 9, q.z + 0.1), new THREE.Vector3(0, -1, 0));
        ray.far = 12;
        const hit = ray.intersectObject(o, false)[0];
        if (hit) drawn[i] = Math.max(drawn[i], hit.point.y - q.y);
      });
    });
    // no piece of the city batch without a size: it would vanish whenever the map's origin is out of view
    out.sizeless = [];
    for (const g of [...w.cityBatch.still, ...w.cityBatch.groups]) for (const q of g.parts) for (const l of q.looks) for (const x of l.pieces) {
      if (x.mesh.ball[x.id * 4 + 3] || !q.geo.attributes.position.count) continue;
      if (!q.geo.boundingSphere) q.geo.computeBoundingSphere();
      if (q.geo.boundingSphere.radius && q.o.matrixWorld.getMaxScaleOnAxis()) out.sizeless.push(q.o.name || q.geo.type);
    }
    out.hidden = f.gifts.filter((q, i) => !(Math.abs(drawn[i]) < 0.6)).map((q) => q.id);
    // the drop: in the air over the nearest one; landing on it straight away pays the style bonus
    document.getElementById('festival-drop').click();
    out.air = w.player.parachute && w.player.y > 30 && document.getElementById('w3d-phone').hidden;
    const g = f.gifts.find((q) => q.id === 'sai-gon');
    out.pin = Boolean(w.pin);
    let cash = w.cash;
    Object.assign(w.player, { x: g.x, y: g.y, z: g.z, parachute: false });
    f.chuteAt = w.elapsed;
    f._gifts(w.player, 0);
    out.gift = [f.save.found.has('sai-gon'), w.cash - cash, JSON.parse(localStorage.getItem('punch-face:w3d-noel')).found];
    // the run: eight stops, driven here by jumping
    Object.assign(w.player, { x: 140, y: 0, z: 445, parachute: false });
    out.started = f.startRun();
    out.chip = f.chip;
    out.ring = Boolean(w._ringPlace?.x);
    cash = w.cash;
    let n = 0;
    while (f.run && n < 20) { n += 1; f.run.going = true; const s = f.run.route[f.run.i]; w.inCar = null; Object.assign(w.player, { x: s.x, y: 0, z: s.z }); f._stepRun(0.01); }
    out.run = [n, w.cash - cash >= 8 * 35 + 250, f.run];
    // midnight, and a snowball
    Object.assign(w.player, { x: 137, y: 0, z: 440 });
    await sleep(300);
    const seq = w._fireworkSalvoSeq;
    w.setTimeMode('night');
    out.show = await until(() => w._fireworkSalvoSeq > seq);
    out.ball = [w.toyItem('balloon').name, w.toyItem('confetti').name !== 'Bóng Tuyết'];
    // V_99: the choir. F in front of it opens its own three songs, a group jumps for its note, the view goes over the panel, a step away ends it.
    const sung = localStorage.getItem('punch-face:w3d-karaoke');
    const stars = new Map(w.karaoke.save.stars);
    w.karaoke.save.stars.clear();
    Object.assign(w.player, { x: 133.6, y: 0, z: 417, vx: 0, vz: 0, parachute: false });
    await until(() => f.hud() === 'choir');
    const linked = w.renderer.info.programs.length;
    w.pressAction();
    const c = { open: w.karaoke.open, songs: [...document.querySelectorAll('#w3d-kara-list [data-level="hard"]')].map((b) => b.dataset.song) };
    document.querySelector('[data-song="noel-den"][data-level="hard"]').click();
    w.karaoke.sound.stop();
    let t = 0;
    w.karaoke.sound = { now: () => t, sing() {}, stop() {} };
    cash = w.cash;
    const { run } = w.karaoke;
    const [first] = run.notes;
    t = first.t;
    w.karaoke.tap(first.lane);
    f.sang[first.lane].at = w.elapsed - 0.2;
    f._stepChoir(true);
    c.jump = f.choir.map((g) => g.position.y > 0.1);
    for (const q of run.notes.slice(1)) { t = q.t; w.karaoke.tap(q.lane); }
    for (let i = 0; i < 40; i++) f.frame(w.camera, 0.05);
    const box = document.getElementById('w3d-karaoke').getBoundingClientRect();
    w.camera.updateMatrixWorld();
    c.seen = f.choir.every((g) => { const v = g.position.clone().setY(1.4).project(w.camera); return Math.abs(v.x) < 1 && ((1 - v.y) / 2) * innerHeight < box.top && v.y < 1; });
    t = 1e3;
    w.karaoke.step(0.016);
    c.paid = w.cash - cash;
    c.kept = JSON.parse(localStorage.getItem('punch-face:w3d-karaoke')).stars['noel-den:hard'];
    c.title = document.getElementById('w3d-kara-title').textContent;
    w.player.z = 424.5;
    f._stepChoir(true);
    c.shut = !w.karaoke.open;
    f._stepChoir(true);
    c.done = !f.conducting;
    c.shaders = w.renderer.info.programs.length - linked;
    w.karaoke.save.stars = stars;
    if (sung) localStorage.setItem('punch-face:w3d-karaoke', sung); else localStorage.removeItem('punch-face:w3d-karaoke');
    out.choir = c;
    // off again: nothing left
    w.setComfort({ festival: 'off' });
    out.gone = [f.root.children.length, f.root.visible, f.solids.every((s) => s.down), w.toyItem('balloon').name !== 'Bóng Tuyết'];
    f.save.found.clear();
    localStorage.removeItem('punch-face:w3d-noel');
    w.setAccessory(was.acc, { force: true });
    w.setPin(null);
    w.setTimeMode(was.mode);
    w.timePhase = was.phase; // not left at midnight: night draws more, and later checks count draws
    Object.assign(w, { inCar: was.car, cash: was.cash, cameraYaw: was.yaw });
    Object.assign(w.player, was.p);
    return out;
  });
  assert.deepEqual([noel96.off, noel96.marksOff], [[null, 0, false, true], null], 'v96: off is nothing');
  assert.ok(noel96.built && noel96.solid && noel96.draws > 5 && noel96.draws <= 22, `v96: the square: ${JSON.stringify(noel96)}`);
  assert.deepEqual(noel96.sizeless, [], 'v96: every piece of the city has a size');
  assert.match(noel96.prompt, /ông già Noel/);
  assert.deepEqual([noel96.phone, noel96.hat, noel96.hidden, noel96.air, noel96.pin], [true, 'santa_hat', [], true, true], `v96: ${JSON.stringify(noel96)}`);
  assert.deepEqual(noel96.choir, { open: true, songs: ['noel-vui', 'noel-chuong', 'noel-den'], jump: [0, 1, 2].map((i) => i === 2), seen: true, paid: 615, kept: 3, title: '🎶 Ca đoàn mèo • 3/18 sao', shut: true, done: true, shaders: 0 }, 'v99: the choir');
  assert.deepEqual(noel96.gift, [true, 150, ['sai-gon']], 'v96: a present');
  assert.ok(noel96.started && /^🎁 0\/8/.test(noel96.chip) && noel96.ring, `v96: ${JSON.stringify(noel96)}`);
  assert.deepEqual([noel96.run, noel96.show, noel96.ball, noel96.gone], [[8, true, null], true, ['Bóng Tuyết', true], [0, false, true, true]], `v96: ${JSON.stringify(noel96)}`);
  // V_9: MeoOS Phone #pane-radio, #w3d-fast-travel (#pane-map), and #tab-dex (#pane-dex)
  await page.click('#w3d-btn-phone');
  await page.waitForSelector('#w3d-phone:not([hidden])', { timeout: 20000 });

  await page.click('#tab-radio');
  await page.waitForSelector('#pane-radio:not([hidden])', { timeout: 20000 });
  const nowPlayingUi = (await page.textContent('#w3d-now-playing')).trim();
  assert.ok(nowPlayingUi.includes('Làng Mèo'), `MeoOS #w3d-now-playing should show Làng Mèo (saw "${nowPlayingUi}")`);
  assert.equal(await page.locator('#w3d-radio-btns [data-radio="ac"].active').count(), 1, 'AC station chip active by default');
  assert.equal(await page.locator('#w3d-weather-btns [data-weather]').count(), 6, '6 weather buttons in #pane-radio');
  assert.equal(await page.locator('#w3d-bgm-vol').count(), 1, 'BGM volume slider present');
  assert.equal(await page.locator('#w3d-ambient-toggle').count(), 1, 'Nature ambient toggle present');

  await page.click('#tab-dex');
  await page.waitForSelector('#pane-dex:not([hidden])', { timeout: 20000 });
  assert.equal(await page.locator('#w3d-pet-btns [data-pet]').count(), 6, '6 pet chips in #pane-dex');
  assert.equal(await page.locator('#w3d-pet-btns [data-pet="duck"].active').count(), 1, 'duck pet chip active');
  const fishKinds = await page.evaluate(async () => (await import('./js/world3d-activities-logic.js?v=137')).FISH_SPECIES.length);
  assert.equal((await page.textContent('#dex-fish-count')).trim(), `1/${fishKinds}`, 'the Dex counts the caught fish');
  assert.equal(await page.locator('#dex-fish-grid .dex-badge').count(), fishKinds, 'one entry per fish kind in #dex-fish-grid');
  assert.equal(await page.locator('#dex-critter-grid .dex-badge').count(), 10, '10 critter entries rendered in #dex-critter-grid');

  await page.click('#tab-map');
  await page.waitForSelector('#pane-map:not([hidden])', { timeout: 20000 });
  assert.equal(await page.locator('#w3d-fast-travel [data-travel]').count(), 12, '12 fast-travel buttons in #w3d-fast-travel');
  await page.click('#w3d-fast-travel [data-travel="trung-tam"]');
  await page.waitForSelector('#w3d-phone[hidden]', { state: 'attached', timeout: 20000 });

    Object.assign(summary, { score: back.score, popups, cars: w3dInfo.cars, npcs: w3dInfo.npcs, buildings: w3dInfo.buildings, themes: w3dInfo.interiorThemes });
  };

  const jobsPart = async () => {
    await openCity();
  // V_112: Tết. Off it is nothing; on, the street is built in few draws; the lion, the cakes, the word master, a wish, an
  // envelope, the leaves and midnight all work, each custom pays once, and off again nothing is left.
  const tet112 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const f = w.tet;
    const { ENVELOPES, LEAVES, TET, LION, firstHost } = await import('./js/world3d-tet-logic.js?v=137');
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (ok) => { for (let i = 0; i < 300 && !ok(); i++) await sleep(100); return Boolean(ok()); };
    const kept = ['w3d-karaoke', 'w3d-tet', 'w3d-neighbours'].map((k) => [`punch-face:${k}`, localStorage.getItem(`punch-face:${k}`)]);
    const was = { car: w.inCar, cash: w.cash, yaw: w.cameraYaw, mode: w.timeMode, phase: w.timePhase, p: { ...w.player }, save: f.save, stars: new Map(w.karaoke.save.stars) };
    const out = { off: [f.on, f.root.children.length, f.root.visible, f.peach.root.children.length, [...f.solids, ...f.peach.solids].every((s) => s.down), f.marks(), f.phone()] };
    const stand = (p, more) => Object.assign(w.player, { x: p.x, y: 0, z: p.z, vx: 0, vz: 0, parachute: false, ...more });
    w.inCar = null;
    w.wanted = { stars: 0, timer: 0 };
    w.setTimeMode('day');
    w.setComfort({ festival: 'tet' });
    f.save = Object.assign(f.save, { told: true, wrapped: false, photo: false, asked: false, first: false, cake: 0 });
    for (const k of ['found', 'wished', 'swept', 'words', 'paid']) f.save[k].clear();
    stand({ x: 140, z: 455 });
    out.built = await until(() => f.built && f.square[0].visible);
    out.solid = f.solids.every((s) => !s.down);
    await sleep(400);
    out.draws = 0;
    f.root.traverseVisible((o) => { if (o.isMesh || o.isLineSegments) out.draws += 1; });
    const shaders = () => w.renderer.info.programs.length;
    const linked = shaders();
    // the lion: three dances, by the picture alone (no sound is heard here), and it stands where the notes were
    w.karaoke.save.stars.clear();
    stand(LION.stand);
    await until(() => f.hud() === 'lion');
    w._emitHud();
    out.prompt = document.getElementById('w3d-prompt').textContent;
    w.pressAction();
    out.songs = [...document.querySelectorAll('#w3d-kara-list [data-level="hard"]')].map((b) => b.dataset.song);
    document.querySelector('[data-song="lan-loc"][data-level="hard"]').click();
    w.karaoke.sound.stop();
    let t = 0;
    w.karaoke.sound = { now: () => t, sing() {}, stop() {} };
    let cash = w.cash;
    const { run } = w.karaoke;
    out.crowd = [f.people.list.length >= 8, f.people.list.filter((s) => s.seat).length]; // V_113: they come to watch
    const miss = run.notes.find((q) => q.lane !== run.notes[0].lane);
    for (const q of run.notes) { t = q.t; w.karaoke.tap(q.lane); if (q === miss) { f.half[0].at = w.elapsed - 1; f.half[1].at = w.elapsed - 1; f._stepLion(true); out.hop = Math.abs(f.lion[0].position.x - (LION.x + (1 - q.lane) * LION.apart)) < 0.05 && Math.abs(f.lion[1].position.x - f.lion[0].position.x) < 0.05; } }
    for (let i = 0; i < 40; i++) f.frame(w.camera, 0.05);
    const box = document.getElementById('w3d-karaoke').getBoundingClientRect();
    w.camera.updateMatrixWorld();
    out.seen = [0, 1, 2].every((lane) => { const v = f.lion[0].position.clone().set(LION.x + (1 - lane) * LION.apart, 2.2, LION.z).project(w.camera); return Math.abs(v.x) < 1 && v.y < 1 && ((1 - v.y) / 2) * innerHeight < box.top; });
    t = 1e3;
    w.karaoke.step(0.016);
    out.crowd.push(f.people.cheerT > 0);
    out.danced = [w.cash - cash, w.karaoke.save.stars.get('lan-loc:hard')];
    w.player.z = LION.stand.z - 5;
    f._stepLion(true);
    f._stepLion(true);
    out.left = [w.karaoke.open, f.dancing];
    w.combat._alarmNear(LION.stand, 18);
    out.crowd.push(f.people.list.some((s) => s.scare > 0));
    // the cakes: one is wrapped and tied
    stand(TET.wrapStand);
    w.pressAction();
    w.kitchen.start();
    await until(() => w.kitchen.run?.orders.length);
    const o = w.kitchen._active();
    for (const s of [...o.steps]) { w.kitchen.pourT = 0.62 * 1.1; w.kitchen.tap(s); await sleep(60); }
    out.cake = [f.save.wrapped, w.kitchen.run?.served];
    w.kitchen.close();
    // the word master, on the strip the neighbours use
    stand(TET.masterStand);
    w.pressAction();
    out.ask = [w.stories.open, document.querySelectorAll('#w3d-story-acts [data-pick]').length, document.getElementById('w3d-story-who').textContent];
    await sleep(700); // a strip that just opened is deaf for a moment, so a double press picks nothing
    w.stories._pick(1);
    out.word = [f.save.words.size, w.stories.open];
    w.stories.close();
    // a wish for a neighbour, once a year
    const npc = w.npcs.find((n) => n.resident && f.canWish(n));
    cash = w.cash;
    f.wish(npc);
    const fit = w.stories.talk.choice.findIndex((c) => c.fit);
    await sleep(700);
    w.stories._pick(fit + 1);
    out.wish = [w.cash - cash, f.canWish(npc)];
    w.stories.close();
    // an envelope, all the leaves, a picture
    const [e] = ENVELOPES;
    stand(e);
    cash = w.cash;
    await until(() => f.save.found.has(e.id));
    out.envelope = [w.cash - cash, JSON.parse(localStorage.getItem('punch-face:w3d-tet')).found];
    for (const l of LEAVES) { stand(l); f._sweep(); }
    f.photo();
    stand({ x: 140, z: 474.9 });
    for (let i = 0; i < 8; i++) f._customs();
    out.paid = [...f.save.paid].sort();
    // midnight: the count, then the sky over the water
    await until(() => f.near);
    w.setTimeMode('auto');
    w.timePhase = 0.84 - 5 / 150;
    out.count = await until(() => /^🎆 Giao thừa: [1-5]$/.test(f.chip)) && await until(() => /Giao thừa/.test(document.getElementById('w3d-fare-chip').textContent));
    const seq = w._fireworkSalvoSeq;
    out.sky = await until(() => w._fireworkSalvoSeq >= seq + 2) && w._fireworkOrigin.x > 205;
    // V_115: the neighbour who asked for you as the first guest: a second wish, once
    const host = w.npcs.find((n) => n.resident && n.resident.id === firstHost(f.row.year));
    const { pin } = w;
    w.setPin(null);
    f._invite();
    cash = w.cash;
    out.first = [f.fresh, f.canWish(host), Boolean(w.pin)];
    f.wish(host);
    await sleep(700);
    w.stories._pick(1);
    out.first.push(w.cash - cash, f.canWish(host), f.save.first, await until(() => !w.pin));
    w.stories.close();
    w.setPin(pin);
    out.shaders = shaders() - linked;
    out.phone = f.phone().customs.filter((c) => c.done).length;
    // off again: nothing left
    w.setComfort({ festival: 'off' });
    out.gone = [f.root.children.length, f.root.visible, [...f.solids].every((s) => s.down), f.chip, f.show];
    w.karaoke.save.stars = was.stars;
    f.save = was.save;
    for (const k of ['found', 'wished', 'swept', 'words', 'paid']) f.save[k].clear();
    for (const [k, v] of kept) { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); }
    w.setTimeMode(was.mode);
    w.timePhase = was.phase;
    Object.assign(w, { inCar: was.car, cash: was.cash, cameraYaw: was.yaw });
    Object.assign(w.player, was.p);
    return out;
  });
  const tetWord = `v112: ${JSON.stringify(tet112)}`;
  assert.deepEqual(tet112.off, [null, 0, false, 0, true, null, null], tetWord);
  assert.ok(tet112.built && tet112.solid && tet112.draws > 5 && tet112.draws <= 22, tetWord);
  assert.match(tet112.prompt, /múa lân/);
  assert.deepEqual([tet112.songs, tet112.hop, tet112.seen, tet112.danced[1], tet112.left], [['lan-chao', 'lan-xom', 'lan-loc'], true, true, 3, [false, false]], tetWord);
  assert.ok(tet112.danced[0] > 300, tetWord);
  assert.deepEqual(tet112.crowd, [true, 8, true, true], `v113: ${JSON.stringify(tet112.crowd)}`);
  assert.deepEqual([tet112.cake, tet112.ask, tet112.word, tet112.wish[1], tet112.envelope[1]], [[true, 1], [true, 3, '🖌️ Ông đồ'], [1, true], false, ['rua']], tetWord);
  assert.ok(tet112.wish[0] >= 120 && tet112.envelope[0] >= 68, tetWord);
  assert.deepEqual([tet112.paid, tet112.phone], [['anh', 'chu', 'goi', 'quet'], 5], tetWord);
  assert.deepEqual([tet112.first.slice(0, 3), tet112.first[3] >= 268, tet112.first.slice(4)], [[true, true, true], true, [false, true, true]], `v115: ${JSON.stringify(tet112.first)}`);
  assert.deepEqual([tet112.count, tet112.sky, tet112.shaders, tet112.gone], [true, true, 0, [0, false, true, '', null]], tetWord);
  // V_97: the horn of a fire truck, an ambulance and a police car starts a shift. Each job runs to its pay, and traffic makes way.
  const rescue97 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const r = w.rescue;
    const sleep = (ms) => new Promise((q) => setTimeout(q, ms));
    const was = { car: w.inCar, cash: w.cash, yaw: w.cameraYaw, p: { ...w.player } };
    const out = {};
    for (const [kind, id] of [['fire', 'fire-station-firetruck-1'], ['medic', 'ambulance-115-ambulance-1'], ['police', 'police-uni-police-1']]) {
      const car = w.cars.find((c) => c.id === id);
      const at = { x: car.x, z: car.z, yaw: car.yaw };
      w.inCar = null; w.wanted = { stars: 0, timer: 0 };
      r.took(car);
      if (kind === 'police') w.wanted = { stars: 2, timer: 9 }; // what taking a police car costs
      w.inCar = car; car.ai = false;
      const offer = r.hud();
      w.honk();
      const s = r.shift;
      const cash = w.cash;
      let guard = 0;
      while (r.shift && guard++ < 4000) {
        const g = s.kind === 'police' ? s.thief : s.call.phase === 'back' ? s.hospital : s.call;
        Object.assign(car, { x: g.x, z: g.z, y: 0, speed: 0 });
        r.step(0.05);
      }
      out[kind] = { offer, stars: s?.stars, calls: s?.n, paid: w.cash - cash, wanted: w.wanted.stars };
      Object.assign(car, at);
    }
    // a car in front of the siren leaves the middle of its lane, and comes back when it is quiet
    const me = w.cars.find((c) => c.id === 'fire-station-firetruck-1');
    const ai = w.cars.find((c) => c.ai && c.npcDriver && c.kind === 'car' && !c.police && !c.bus && !c.remoteDriverId);
    const home = { x: me.x, z: me.z, yaw: me.yaw };
    w.inCar = me; r.sirenT = 5;
    for (let i = 0; i < 20; i++) { Object.assign(me, { x: ai.x - Math.sin(ai.yaw) * 14, z: ai.z - Math.cos(ai.yaw) * 14, yaw: ai.yaw, speed: 0 }); w._step(1 / 30); }
    out.way = ai.wayM;
    r.sirenT = 0;
    Object.assign(me, home);
    w.inCar = null;
    for (let i = 0; i < 90; i++) w._step(1 / 30);
    out.back = ai.wayM;
    r.stop();
    Object.assign(w, { inCar: was.car, cash: was.cash, cameraYaw: was.yaw });
    Object.assign(w.player, was.p);
    await sleep(50);
    return out;
  });
  for (const [kind, name] of [['fire', 'cứu hỏa'], ['medic', 'cấp cứu'], ['police', 'cảnh sát']]) {
    assert.deepEqual(rescue97[kind], { offer: name, stars: 9, calls: 3, paid: 1250, wanted: 0 }, `v97: ${kind}: ${JSON.stringify(rescue97)}`);
  }
  assert.ok(rescue97.way > 1 && rescue97.back === 0, `v97: traffic makes way: ${JSON.stringify(rescue97)}`);
  // V_98: a party game alone. A race against three computer drivers in lent cars, won gate by gate; then a football match, left early.
  const party98 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const P = w.party;
    const was = { car: w.inCar, cash: w.cash, yaw: w.cameraYaw, last: w.lastDrivenCar, p: { ...w.player } };
    const programs = w.renderer.info.programs.length;
    const out = { friendless: P.open('tag') };
    out.open = P.open('race');
    const run = (until, max = 1200) => { let i = 0; while (!until() && i++ < max) w._step(1 / 30); return i < max; };
    run(() => P.st.phase === 'ready');
    out.card = [document.getElementById('w3d-party').hidden, document.getElementById('party-title').textContent];
    out.held = P.holds;
    run(() => P.st.phase === 'play');
    const lent = P.st.players.map((p) => p.car);
    out.lent = new Set(lent).size;
    out.mine = w.inCar?.id === lent[0];
    w.pressAction();
    out.stays = w.inCar?.id === lent[0];
    const from = w.cars.find((c) => c.id === lent[1]);
    const at = { x: from.x, z: from.z };
    for (let i = 0; i < 60; i++) w._step(1 / 30);
    out.botRan = Math.hypot(from.x - at.x, from.z - at.z);
    w.renderer.render(w.scene, w.camera);
    out.draws = w.renderer.info.render.calls;
    out.chip = P.chip;
    let gates = 0;
    for (; P.nextGate() && gates < 40; gates++) { const g = P.nextGate(); Object.assign(w.inCar, { x: g.x, z: g.z, speed: 0 }); w._step(1 / 30); w._step(1 / 30); }
    out.gates = gates;
    P.st.t = 169.9;
    run(() => P.st.phase === 'podium', 30);
    out.podium = [P.rows[0].me, P.paid, document.querySelectorAll('#party-rows li').length, w.cash - was.cash >= P.paid];
    P.key('n');
    out.shut = document.getElementById('w3d-party').hidden || (w._step(1 / 30), document.getElementById('w3d-party').hidden);
    run(() => !P.st);
    out.back = w.cars.filter((c) => c.partyBot).length;
    if (w.inCar) w.toggleVehicle();
    P.open('ball');
    run(() => P.st.phase === 'play');
    out.pitch = [Math.round(w.player.z / 10), P.kickers().length, P.pace];
    w.renderer.render(w.scene, w.camera);
    out.draws = Math.max(out.draws, w.renderer.info.render.calls);
    out.left = P.leave() && !P.on;
    P._close();
    out.shaders = w.renderer.info.programs.length - programs;
    Object.assign(w, { inCar: was.car, cash: was.cash, cameraYaw: was.yaw, lastDrivenCar: was.last });
    Object.assign(w.player, was.p);
    w._step(1 / 30);
    return out;
  });
  assert.deepEqual({ ...party98, botRan: party98.botRan > 5, draws: party98.draws <= 300, chip: /^🏁 \d\/4/.test(party98.chip), podium: [party98.podium[0], party98.podium[2], party98.podium[3]] }, {
    friendless: false, open: true, card: [false, '🏁 Đua xe'], held: true, lent: 4, mine: true, stays: true, botRan: true, draws: true, chip: true,
    gates: party98.gates, podium: [true, 4, true], shut: true, back: 0, pitch: [18, 3, 1], left: true, shaders: 0,
  }, `v98: ${JSON.stringify(party98)}`);
  // V_98: players share their draws. Three friends beside you cost a few, not 30 each, and need no new shader.
  const room98 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const draw = () => { for (let i = 0; i < 16; i++) { w._step(1 / 30); w._draw(w.camera); } return w.renderer.info.render.calls; };
    const alone = draw();
    const programs = w.renderer.info.programs.length;
    const ids = ['f1', 'f2', 'f3'];
    const at = (id, i) => ({ id, name: id, x: w.player.x + i * 1.5 - 1.5, y: w.player.y, z: w.player.z - 2.5, yaw: 0, accessory: i ? 'none' : 'crown' });
    ids.forEach((id, i) => w._upsertRemotePlayer(id, at(id, i)));
    const friends = draw();
    const root = w.remotePlayers.get('f2').mesh.root;
    let mine = 0;
    root.traverse((o) => { if (o.isMesh && !o.inBatch) mine += 1; });
    root.visible = false; w._draw(w.camera);
    const hidden = w.playerBatch.batch.groups.find((g) => g.root === root).shown;
    root.visible = true;
    ids.forEach((id) => w._removeRemotePlayer(id));
    draw();
    return { alone, friends, shaders: w.renderer.info.programs.length - programs, mine, hidden, left: w.playerBatch.roots.length };
  });
  assert.ok(room98.friends - room98.alone <= 20 && room98.shaders === 0 && room98.mine === 0 && !room98.hidden && room98.left === 1, `v98: ${JSON.stringify(room98)}`);
  assert.ok(party98.gates === 8 || party98.gates === 12, `v98: every gate counts once: ${JSON.stringify(party98)}`);
  // V_85: the book shows three goals of the week. One pays once, and the third one ends the week.
  const week85 = await page.evaluate(async () => {
    const { goalsOf } = await import('./js/world3d-week-logic.js?v=137');
    const w = window.__punchFace.getWorld3D();
    const { book, cash } = w;
    const save = book.week;
    book.week = { week: save.week, nums: {}, steps: {} };
    document.getElementById('w3d-btn-phone').click(); // the book is drawn only in an open phone
    document.getElementById('tab-dex').click();
    const out = { rows: document.querySelectorAll('#book-week .book-goal').length, title: document.getElementById('book-week-title').textContent.startsWith('🗓️ Tuần này • ') };
    book.flush();
    const paid = [];
    for (const g of [...document.querySelectorAll('#book-week .book-goal')].map((r) => r.dataset.goal)) {
      const stat = goalsOf(save.week).find((x) => x.id === g);
      const had = w.cash;
      book._noteWeek(stat.stat, stat.steps[0]);
      book._noteWeek(stat.stat, stat.steps[0] + 1);
      paid.push(w.cash - had);
    }
    out.paid = paid;
    out.saved = Object.keys(JSON.parse(localStorage.getItem('punch-face:w3d-week')).steps).length;
    book.week = save;
    book._saveWeek();
    book.buf.delete('weeks');
    w.cash = cash;
    book.cash = cash;
    document.getElementById('tab-map')?.click();
    document.getElementById('w3d-phone-close').click();
    return out;
  });
  assert.deepEqual(week85, { rows: 3, title: true, paid: [300, 300, 1000], saved: 3 }, 'v85: goals of the week');
  // V_86: nothing that sleeps was moved in all of the above, and the picture setting changes how much city is drawn.
  const view86 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w._checkSleepers(w._sleepers.length);
    const pick = (v) => { document.querySelector(`#w3d-set-quality [data-value="${v}"]`).click(); return [w.view.id, w.camera.far, w.renderer.getPixelRatio() === w._adaptiveRes.ratio]; };
    const out = { woken: w.sleepWoken, asleep: w._sleepers.length > 3000, shown: !document.getElementById('w3d-set-quality').hidden, nice: pick('nice'), light: pick('light'), auto: pick('auto') };
    return out;
  });
  assert.deepEqual(view86, { woken: [], asleep: true, shown: true, nice: ['nice', 1850, true], light: ['light', 540, true], auto: ['smooth', 690, true] }, 'v86: sleepers and the picture setting');
  // V_87: the city is a few draws from any street, a repainted wall draws itself, and the glow follows its material.
  const batch87 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const { x, y, z } = w.player; const yaw = w.cameraYaw;
    const draws = [];
    for (const [px, pz] of [[0, 14], [56, -112], [-146, 420]]) {
      Object.assign(w.player, { x: px, z: pz, y: 0 });
      for (let k = 0; k < 4; k++) {
        w.cameraYaw = (k * Math.PI) / 2;
        w._snapCamera(); w._updateBuildingLod(true); w._updateDetailCull(); w._updateInkCull(); w.cityBatch.syncStill();
        const due = w.view.shadows; w.view.shadows = () => {};
        w._draw(w.camera); draws.push(w.renderer.info.render.calls);
        w.view.shadows = due;
      }
    }
    Object.assign(w.player, { x, y, z }); w.cameraYaw = yaw; w._snapCamera();
    const row = w.cityBatch.paints.list.find((r) => r.m.transparent && !r.odd);
    const was = row.m.opacity; row.m.opacity = 0.123; for (let i = 0; i < 4; i++) w.cityBatch.sync(); // V_93: a calm paint is asked every fourth frame
    const glow = Math.round(w.cityBatch.paints.texture.image.data[row.i * 8 + 3] * 1000); row.m.opacity = was;
    return { most: Math.max(...draws), glow, parts: w.cityBatch.count > 5000, opening: document.getElementById('w3d-opening').hidden };
  });
  // V_96: a win costs one draw per burst of confetti (it was 30).
  const burst96 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const at = { x: w.player.x + Math.sin(w.cameraYaw + Math.PI) * 6, y: 1.5, z: w.player.z + Math.cos(w.cameraYaw + Math.PI) * 6 };
    const count = () => { const due = w.view.shadows; w.view.shadows = () => {}; w._draw(w.camera); w.view.shadows = due; return w.renderer.info.render.calls; };
    const before = count(); const had = w.confettiBursts.length;
    for (let i = had; i < 10; i++) w.fireConfetti(at, false);
    return { more: count() - before, bursts: w.confettiBursts.length };
  });
  assert.ok(burst96.bursts === 10 && burst96.more <= 10, `v96: confetti: ${JSON.stringify(burst96)}`);
  assert.ok(batch87.most <= 300, `v87: at most 300 draws in any direction (${batch87.most})`);
  assert.deepEqual({ ...batch87, most: 0 }, { most: 0, glow: 123, parts: true, opening: true }, 'v87: the city batch');
  // V_89: a turn of the view shows at once, a scrape keeps the car rolling, the body moves, and the camera stays out of walls.
  const batch89 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { resolveBuildingCollisions } = await import('/js/world3d-logic.js?v=137');
    const read = w._readInput; const { x, y, z } = w.player; const yaw = w.cameraYaw;
    const still = { forward: 0, right: 0, climb: 0, sprint: false, dive: false, jump: false, nitro: false, drift: false };
    const run = (n, i, each) => { w._readInput = () => ({ ...still, ...i }); for (let k = 0; k < n; k++) { w._step(1 / 60); each?.(); } };
    Object.assign(w.player, { x: 0, y: 0, z: 20, vx: 0, vz: 0, vy: 0 }); w.cameraYaw = 0; w._snapCamera(); run(30, {});
    const { x: ox, z: oz } = w.camera.position;
    w.cameraYaw = Math.PI / 6; run(1, {});
    const want = Math.hypot(w.camera.position.x - ox, w.camera.position.z - oz); run(40, {});
    const all = Math.hypot(w.camera.position.x - ox, w.camera.position.z - oz);
    const car = w.cars.find((c) => c.id === 'pink-sports');
    const keep = { x: car.x, y: car.y, z: car.z, yaw: car.yaw, speed: 0 };
    const stars = w.wanted; let inside = 0; let dive = 0; let lean = 0; let scrape = 0; let slow = 99;
    const watch = () => {
      const c = w.camera.position; dive = Math.max(dive, car.mesh.chassis.rotation.x); lean = Math.max(lean, Math.abs(car.mesh.chassis.rotation.z));
      if (resolveBuildingCollisions(c.x, c.z, 0.1, undefined, c.y, { allowWater: true, solidEnterable: true }).hit) inside++;
      if (car.scrape && !car.hitWall) { scrape++; slow = Math.min(slow, car.speed); }
    };
    w.inCar = car; car.ai = false;
    const at = (px, pz, a, v) => { Object.assign(car, { x: px, y: 0, z: pz, yaw: a, speed: v, touch: 0 }); w._steer = 0; w.cameraYaw = a + Math.PI; Object.assign(w.player, { x: px, z: pz }); w._snapCamera(); };
    at(0, 100, Math.PI, 28); run(20, { forward: -1 }, watch); run(30, { forward: 1, right: 1 }, watch);
    at(-9.5, 50, Math.PI + 0.25, 22); run(30, { forward: 1 }, watch); // a slant into the side of the garage
    Object.assign(car, keep); w.inCar = null; car.body = null; w.wanted = stars;
    Object.assign(w.player, { x, y, z, vx: 0, vz: 0 }); w.cameraYaw = yaw; w._snapCamera(); w._readInput = read;
    return { look: want / all, inside, dive, lean, scrape, slow };
  });
  assert.ok(batch89.look > 0.9, `v89: the view turns in the same frame (${batch89.look})`);
  assert.equal(batch89.inside, 0, 'v89: no camera inside a wall');
  assert.ok(batch89.dive > 0.03 && batch89.lean > 0.03, `v89: the car dives and leans (${JSON.stringify(batch89)})`);
  assert.ok(batch89.scrape > 0 && batch89.slow > 8, `v89: a scrape is no dead stop (${JSON.stringify(batch89)})`);
  // V_90: buy a car in the garage window, paint and tune it. A wreck gives it back, and it never goes back into the traffic.
  const batch90 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const { cash } = w; const { x, y, z } = w.player;
    const saved = localStorage.getItem('punch-face:w3d-garage'); const old = w.garage.g; const pinned = w.pin;
    const car = w.garage.car('scooter-mint');
    Object.assign(w.player, { x: -22, y: 0, z: 35.4 }); w.cash = 320;
    w.cb.onOpenShop({ id: 'mint-garage', name: 'Gara', workerName: 'Bảy', workerQuote: '', items: [], specialAction: 'paint' });
    const tap = (k) => { const b = document.querySelector(`#w3d-garage [data-key="${k}"]`); b?.click(); return Boolean(b && !b.disabled); };
    document.getElementById('shop-garage-btn').click();
    const out = { rows: document.querySelectorAll('#garage-list button').length };
    out.poor = (tap('car-neon-bike'), tap('buy'), w.garage.has('neon-bike'));
    tap('car-scooter-mint'); tap('buy');
    out.own = w.garage.has('scooter-mint') && !car.ai && !car.npcDriver && !car.homeLoop;
    out.near = Math.hypot(car.x - w.player.x, car.z - w.player.z) < 60;
    w.cash = 1000; tap('paint-#ff4fd8'); tap('tune-engine');
    out.look = [car.customColor, car.maxSpeed > 27, w.cash];
    out.locked = document.querySelector('#w3d-garage [data-key="paint-#0f8f78"]').disabled;
    w.wrecks._char(car, true); w.wrecks._respawn(car);
    out.back = [car.customColor, car.maxSpeed > 27, car.ai];
    car.idleS = 1e4; w._tickAbandonedCar = ((f) => function t(c, dt) { if (c === car) out.taken = true; f.call(this, c, dt); })(w._tickAbandonedCar); w._step(1 / 60); delete w._tickAbandonedCar;
    out.save = JSON.parse(localStorage.getItem('punch-face:w3d-garage'));
    document.getElementById('w3d-garage').close();
    w.garage.g = old; if (saved) localStorage.setItem('punch-face:w3d-garage', saved); else localStorage.removeItem('punch-face:w3d-garage');
    w.cash = cash; Object.assign(w.player, { x, y, z }); w.setPin(pinned); w._snapCamera();
    return out;
  });
  assert.deepEqual(batch90, {
    rows: 12, poor: false, own: true, near: true, look: ['#ff4fd8', true, 520], locked: true, back: ['#ff4fd8', true, false],
    save: { cars: [{ id: 'scooter-mint', color: '#ff4fd8', tune: 'engine' }], pick: 'scooter-mint' },
  }, 'v90: the garage');
  // V_91: a shift in the pho shop with real clicks and keys, and a round of bowls. What it pays and saves is put back.
  const cook91 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const k = w.kitchen;
    w.back91 = { x: w.player.x, y: w.player.y, z: w.player.z, cash: w.cash, saved: localStorage.getItem('punch-face:w3d-kitchen') };
    Object.assign(w.player, { x: -34, y: 0, z: -147.6 });
    const wrongDoor = k.show('crayon-mart');
    w.pressAction();
    const button = document.getElementById('shop-kitchen-btn');
    const offered = document.getElementById('w3d-shop').open && !button.hidden;
    button.click();
    return { wrongDoor, offered, open: k.open, shopShut: !document.getElementById('w3d-shop').open  };
  });
  assert.deepEqual(cook91, { wrongDoor: false, offered: true, open: true, shopShut: true }, 'v91: the shop has a kitchen');
  await page.click('#w3d-kitchen [data-menu=shift]');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().kitchen.run?.orders.length > 0);
  for (let i = 0; i < 12; i++) {
    const want = await page.evaluate(() => { const k = window.__punchFace.getWorld3D().kitchen; const o = k._active(); return k.run.served || !o ? null : o.steps[o.at]; });
    if (!want) break;
    if (want === 'pour') { await page.waitForFunction(() => window.__punchFace.getWorld3D().kitchen.pourT > 0.2); await page.click('#w3d-kit-pour'); } else await page.click(`#w3d-kit-tray [data-tap=${want}]`);
  }
  const played91 = await page.evaluate(() => { const { run } = window.__punchFace.getWorld3D().kitchen; return { served: run.served, wrong: run.wrong }; });
  assert.deepEqual(played91, { served: 1, wrong: 0 }, 'v91: one dish with a mouse, each click counts once');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().kitchen.run.orders.length > 0);
  await page.keyboard.press('w'); // the city does not hear it
  await page.keyboard.press('1');
  const end91 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const k = w.kitchen;
    const out = { z: Math.abs(w.player.z + 147.6) < 0.2, keyed: k.run.wrong + k.run.orders.filter((o) => o.at > 0).length > 0, keys: w.keys.has('w') };
    k.run.points = 300;
    const { cash } = w;
    k.step(999);
    out.stars = JSON.parse(localStorage.getItem('punch-face:w3d-kitchen')).stars.pho;
    out.paid = w.cash - cash;
    // The last tap of a shift lands where a tool is for sale: nothing is bought.
    w.cash = 5000;
    document.querySelector('#w3d-kitchen [data-menu=tool-knife]').click();
    out.kept = w.cash === 5000;
    k.pressAt = -1e9;
    document.querySelector('#w3d-kitchen [data-menu=tool-knife]').click();
    out.bought = w.cash === 4200 && k.save.tools.get('pho').join() === 'knife';
    // Three bowls: the ring and the route lead to each door, a calm stop pays, a crash spills.
    document.querySelector('#w3d-kitchen [data-menu=drops]').click();
    out.shut = !k.open && document.getElementById('w3d-kitchen').hidden;
    const pays = [];
    while (k.drops && pays.length < 5) {
      const { ring } = k;
      const goal = w._navGoal(w.player);
      if (goal.x !== ring.x || goal.z !== ring.z || !w.pinGroup.visible || !k.chip) { pays.push('lost'); break; }
      const before = w.cash;
      if (pays.length === 1) for (let i = 0; i < 4; i++) { k.drops.going = true; k.bump(); k._stepDrops(1.1); }
      Object.assign(w.player, { x: ring.x, y: 0, z: ring.z });
      k.step(0.016);
      pays.push(w.cash - before);
    }
    out.pays = pays.length === 3 && pays[1] < pays[0] * 3 && pays.every((p) => p >= 25);
    out.over = !k.drops && !w.pinGroup.visible && !k.chip;
    const b = w.back91;
    Object.assign(w.player, { x: b.x, y: b.y, z: b.z });
    w.cash = b.cash;
    localStorage.setItem('punch-face:w3d-cash', String(b.cash));
    if (b.saved) localStorage.setItem('punch-face:w3d-kitchen', b.saved); else localStorage.removeItem('punch-face:w3d-kitchen');
    for (const id of k.save.stars.keys()) { k.save.stars.set(id, 0); k.save.tools.set(id, []); }
    return out;
  });
  assert.deepEqual(end91, { z: true, keyed: true, keys: false, stars: 2, paid: 600, kept: true, bought: true, shut: true, pays: true, over: true }, 'v91: a shift pays, tools, three bowls');
  // V_84: the mic in a karaoke room opens the songs, a song sung in time pays three stars once, and leaving closes it.
  const kara84 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const till = async (ok) => { for (let i = 0; i < 100 && !ok(); i++) await sleep(200); return ok(); };
    const { x, y, z } = w.player;
    const cash = w.cash;
    const saved = localStorage.getItem('punch-face:w3d-karaoke');
    const stars = new Map(w.karaoke.save.stars);
    w.karaoke.save.stars.clear();
    await w.enterDoorBuilding('karaoke-meo');
    await till(() => w.interiorState?.layout?.kind === 'karaoke' && w.roomSpots.length);
    const spot = w.roomSpots.find((s) => s.type === 'fun');
    Object.assign(w.player, { x: spot.x, z: spot.z });
    await till(() => w._nearRoomSpot?.type === 'fun');
    w.roomAction();
    const out = { open: w.karaoke.open, songs: document.querySelectorAll('#w3d-kara-list [data-song]').length };
    const songs = [];
    for (let go = 0; go < 2; go++) {
      const had = w.cash;
      document.querySelector('[data-song="meo"][data-level="hard"]').click();
      const { run } = w.karaoke;
      let t = 0;
      w.karaoke.sound.stop();
      w.karaoke.sound = { now: () => t, sing() {}, stop() {} };
      for (const n of run.notes) { t = n.t; w.karaoke.tap(n.lane); }
      t = 1e3;
      w.karaoke.step(0.016);
      songs.push(w.cash - had);
    }
    out.songs2 = songs;
    out.saved = JSON.parse(localStorage.getItem('punch-face:w3d-karaoke')).stars['meo:hard'];
    await w.exitDoorBuilding();
    await till(() => !w.activeDoorBuilding);
    out.closed = !w.karaoke.open && document.getElementById('w3d-karaoke').hidden && !document.getElementById('screen-3d').classList.contains('karaoke-on');
    w.karaoke.save.stars = stars;
    if (saved) localStorage.setItem('punch-face:w3d-karaoke', saved); else localStorage.removeItem('punch-face:w3d-karaoke');
    w.cash = cash;
    Object.assign(w.player, { x, y, z });
    return out;
  });
  assert.deepEqual(kara84, { open: true, songs: 6, songs2: [615, 90], saved: 3, closed: true }, 'v84: karaoke');
  // V_78: a controller walks, drives, shoots, moves around the phone and closes it; a key takes over again.
  const pad78 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const frames = (n) => new Promise((r) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : r()); go(); });
    const { x, y, z, yaw } = w.player;
    const real = navigator.getGamepads;
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    const btn = (i, on) => { pad.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
    const push = async (i) => { btn(i, true); await frames(2); btn(i, false); await frames(2); };
    navigator.getGamepads = () => [pad];
    window.dispatchEvent(new Event('gamepadconnected'));
    const out = {};
    Object.assign(w.player, { x: 0, y: 0, z: 14 });
    pad.axes[1] = -1;
    await frames(6);
    out.walk = Math.hypot(w.player.x, w.player.z - 14) > 0.2 && w.pad.using;
    pad.axes[1] = 0;
    pad.axes[2] = 1;
    const cam = w.cameraYaw;
    await frames(3);
    out.look = w.cameraYaw !== cam;
    pad.axes[2] = 0;
    btn(7, true);
    await frames(2);
    out.fire = w.combat.trigger;
    btn(7, false);
    await frames(2);
    out.fireEnds = !w.combat.trigger;
    const car = w.cars.find((c) => c.kind === 'car' && c.parked && !c.npcDriver && !c.wreck);
    Object.assign(w.player, { x: car.x + 2, z: car.z });
    w.toggleVehicle(car);
    btn(7, true);
    await frames(6);
    out.drive = w.inCar === car && car.speed > 0.1 && !w.combat.trigger;
    btn(7, false);
    car.speed = 0;
    w.toggleVehicle();
    await push(9);
    const phone = document.getElementById('w3d-phone');
    out.open = !phone.hidden;
    const tab = document.activeElement;
    await push(15);
    out.focus = document.activeElement !== tab && phone.contains(document.activeElement);
    // V_135: the fold-out lists too, and the prize video can be closed.
    document.getElementById('tab-dex').click();
    document.getElementById('tab-dex').focus();
    for (let i = 0; i < 40 && document.activeElement.tagName !== 'SUMMARY'; i++) await push(13);
    const fold = document.activeElement.closest('details');
    const wasOpen = fold?.open;
    await push(0);
    out.folds = Boolean(fold) && fold.open !== wasOpen;
    document.getElementById('tab-map').click();
    document.getElementById('tab-map').focus();
    const lists = new Set();
    for (let i = 0; i < 60 && lists.size < 5; i++) { await push(13); if (document.activeElement.tagName === 'SUMMARY') lists.add(document.activeElement); }
    out.past = lists.size === 5; // it stuck at the first closed list
    await push(1);
    out.close = phone.hidden;
    const cinema = document.getElementById('cinema-layer');
    document.getElementById('cinema-close').addEventListener('click', () => { out.cinema = true; cinema.hidden = true; }, { once: true });
    cinema.hidden = false;
    await push(1);
    cinema.hidden = true;
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true }));
    out.keys = !w.pad.using;
    navigator.getGamepads = real;
    window.dispatchEvent(new Event('gamepaddisconnected'));
    // Calm: a police car gives no star, a blow does not hurt.
    const cop = w.cars.find((c) => c.police && !c.wreck);
    w.wanted = { stars: 0, timer: 0 };
    w.setComfort({ calm: true });
    const hp = w.combat.f.hp;
    w.combat.damagePlayer(30);
    const home = { x: cop.x, z: cop.z };
    Object.assign(w.player, { x: cop.x + 2, z: cop.z });
    w.toggleVehicle(cop);
    out.calm = w.inCar === cop && w.wanted.stars === 0 && w.combat.f.hp === hp;
    w.toggleVehicle();
    Object.assign(cop, home);
    w.setComfort({ calm: false });
    Object.assign(w.player, { x, y, z, yaw });
    return out;
  });
  assert.deepEqual(pad78, { walk: true, look: true, fire: true, fireEnds: true, drive: true, open: true, focus: true, folds: true, past: true, close: true, cinema: true, keys: true, calm: true }, 'v78: a controller plays the city, calm mode keeps the peace');
  // V_135: the browser takes the graphics chip away and gives it back. Alone the city waits, with a word about it; the shadow
  // layer is put on three's new shadow pass (without it every stand-in shadow was gone for good).
  const chip135 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const wait = async (ok) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((q) => setTimeout(q, 100)); return ok(); };
    const said = [];
    const toast = w.cb.onToast;
    w.cb.onToast = (t) => said.push(t);
    const lose = w.renderer.getContext().getExtension('WEBGL_lose_context');
    const out = { layer: w.renderer.shadowMap.userData?.shadowLayer ?? 'none' };
    lose.loseContext();
    out.lost = await wait(() => w.chipWatch.lost);
    const t = w.elapsed;
    await new Promise((q) => setTimeout(q, 1200));
    out.waits = w.elapsed - t < 0.2;
    out.said = said.some((x) => x.includes('Chip đồ họa'));
    lose.restoreContext();
    out.back = await wait(() => !w.chipWatch.lost);
    out.goesOn = await wait(() => w.elapsed > t + 0.2);
    out.same = out.layer !== 'none' && w.renderer.shadowMap.userData?.shadowLayer === out.layer;
    delete out.layer;
    w.cb.onToast = toast;
    return out;
  });
  assert.deepEqual(chip135, { lost: true, waits: true, said: true, back: true, goesOn: true, same: true }, `v135: a lost graphics chip ${JSON.stringify(chip135)}`);
  // V_79: a storm: a bolt in front of the camera is an album picture, the light comes back, boats rock, sounds get words.
  const storm79 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const { x, y, z } = w.player;
    const pitch = w.cameraPitch;
    const mode = w.weatherState.mode;
    const calmWave = w.storm.wave;
    w.setWeatherMode('storm');
    Object.assign(w.player, { x: 0, y: 0, z: 14 });
    w.cameraYaw = 0;
    w.cameraPitch = 0.05;
    w._snapCamera();
    for (let i = 0; i < 20; i++) w._stepCamera(0.05);
    const cam = w.camera.position;
    const look = w.viewYaw();
    w.storm.strike({ x: cam.x + Math.sin(look) * 200, y: 0, z: cam.z + Math.cos(look) * 200 });
    const got = w.album.take(null).map((e) => e.id);
    w.storm.step(0.1);
    const flash = w.hemiLight.intensity > w.hemiBase * 1.3;
    for (let i = 0; i < 12; i++) w.storm.step(0.1);
    const out = { bolt: got.includes('tia-set'), flash, dark: w.hemiLight.intensity === w.hemiBase, gone: !w.storm.mesh.visible, wave: w.storm.wave > calmWave };
    w.setComfort({ captions: true });
    w.hear('boom', { x: w.player.x + Math.sin(look) * 30, z: w.player.z + Math.cos(look) * 30 });
    out.caption = document.getElementById('w3d-captions').firstElementChild?.textContent;
    w.setComfort({ captions: false });
    w.setWeatherMode(mode);
    w.cameraPitch = pitch;
    Object.assign(w.player, { x, y, z });
    return out;
  });
  assert.deepEqual(storm79, { bolt: true, flash: true, dark: true, gone: true, wave: true, caption: '💥 Tiếng nổ ⬆' }, 'v79: the storm and the captions');

  // V_80: the bus stops by itself, F rides it, G takes the wheel without a star, and a stop serves people.
  const bus80 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const B = await import('./js/world3d-bus-logic.js?v=137');
    const line = w.bus;
    const { bus } = line;
    const before = { x: w.player.x, y: w.player.y, z: w.player.z, yaw: w.cameraYaw };
    if (w.inCar || w.ridingCar) w.toggleVehicle();
    // A taxi job that still waits for its pick-up must not stop the bus shift.
    const tasks = w.taskState;
    w.taskState = { ...tasks, activeTask: { type: 'taxi', stage: 'pickup', target: { x: 0, z: 0 } } };
    const st = B.STOPS[3];
    Object.assign(bus, { ...B.routePoint(st.s - 1), y: 0, speed: 0 });
    line.plan = null;
    Object.assign(w.player, { x: st.side.x, y: 0.14, z: st.side.z + 1 });
    line.step(0.01);
    line.step(0.01);
    const out = { hold: Boolean(bus._busHold), board: line.boardable() };
    w.useVehicle();
    out.ride = w.ridingCar === bus && Boolean(bus.npcDriver);
    line.step(0.01);
    out.chip = /^🚌 /.test(line.chip || '');
    w.wanted = { stars: 0, timer: 0 };
    w.togglePassenger();
    out.drives = w.inCar === bus && w.ridingCar === null;
    out.stars = w.wanted.stars;
    const cash = w.cash;
    for (let i = 0; i < 40 && !(line.shift?.carried > 0); i++) {
      line.step(0.05);
      if (!line.shift) return { ...out, shift: false };
      const bay = B.STOPS[line.shift.next].bay;
      Object.assign(bus, { x: bay.x, z: bay.z, speed: 0 });
      for (let k = 0; k < 25; k++) line.step(0.05);
    }
    out.paid = w.cash - cash >= B.BUS.fare;
    out.seated = bus.seatsState.filter((o) => String(o).startsWith('bus-rider-')).length === line.shift.riders.length;
    w.toggleVehicle();
    line.step(0.01);
    out.clean = !line.shift && bus.seatsState.every((o) => o == null) && !line.goal();
    // Give the bus its driver back, as after two idle minutes.
    Object.assign(bus, B.routePoint(st.s + 30));
    Object.assign(bus, { ai: true, loop: B.BUS.loop, entryPt: null, homeRoute: null });
    w._seatNpcDriver(bus);
    w.taskState = tasks;
    Object.assign(w.player, { x: before.x, y: before.y, z: before.z });
    w.cameraYaw = before.yaw;
    return out;
  });
  assert.deepEqual(bus80, { hold: true, board: true, ride: true, chip: true, drives: true, stars: 0, paid: true, seated: true, clean: true }, 'v80: the bus line');

  // V_81: F gets on a buffalo and off again; the monkey takes the hat's look, never the saved hat.
  const farm81 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const herd = w.animals;
    const before = { x: w.player.x, y: w.player.y, z: w.player.z, yaw: w.cameraYaw };
    const hat = w.accessory;
    if (w.inCar || w.ridingCar) w.toggleVehicle();
    const b = herd.herd[0];
    Object.assign(w.player, { x: b.x + 2, y: 0.14, z: b.z });
    herd.step(0.01);
    const out = { offer: Boolean(herd.hud()?.on) };
    w.pressAction();
    herd.step(0.01);
    out.up = herd.mounted && w.playerMesh.root.position.y > 1;
    w.pressAction();
    out.down = !herd.mounted;
    w.setAccessory('crown', { force: true });
    Object.assign(w.player, { x: herd.monkey.x + 3, z: herd.monkey.z });
    herd.monkey.cool = 0;
    herd.step(0.01);
    out.stolen = herd.stolen && w.accessory === 'crown' && w.playerMesh.accessorySlot.children.length === 0;
    for (let i = 0; i < 900 && herd.stolen; i++) {
      Object.assign(w.player, { x: herd.monkey.x + 1, z: herd.monkey.z });
      herd.step(0.05);
    }
    out.back = !herd.stolen && w.playerMesh.accessorySlot.children.length > 0;
    w.setAccessory(hat === 'none' ? 'none' : hat, { force: true });
    Object.assign(w.player, { x: before.x, y: before.y, z: before.z });
    w.cameraYaw = before.yaw;
    return out;
  });
  assert.deepEqual(farm81, { offer: true, up: true, down: true, stolen: true, back: true }, 'v81: the countryside');

  // V_9: Scenic rides (ferris & hot_balloon) + Fireworks + 5 Camera Modes
  const ferrisBoarded = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    return w.boardScenicRide('ferris') && w.activeRide?.id === 'ferris';
  });
  assert.equal(ferrisBoarded, true, 'should board ferris wheel scenic ride');
  await page.waitForSelector('#w3d-ride-bar:not([hidden])', { timeout: 20000 });
  const ferrisExited = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    return w.exitScenicRide() && w.activeRide === null;
  });
  assert.equal(ferrisExited, true, 'should exit ferris wheel scenic ride');
  await page.waitForSelector('#w3d-ride-bar[hidden]', { state: 'attached', timeout: 20000 });

  const balloonBoarded = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    return w.boardScenicRide('hot_balloon') && w.activeRide?.id === 'hot_balloon';
  });
  assert.equal(balloonBoarded, true, 'should board hot-air balloon scenic ride');
  await page.waitForSelector('#w3d-ride-bar:not([hidden])', { timeout: 20000 });
  const balloonExited = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    return w.exitScenicRide() && w.activeRide === null;
  });
  assert.equal(balloonExited, true, 'should exit hot-air balloon scenic ride');
  await page.waitForSelector('#w3d-ride-bar[hidden]', { state: 'attached', timeout: 20000 });

  const fwCamRes = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const fwOk = w.launchFireworks();
    const fwCount = w.getCollectionSnapshot().fireworksLaunched;
    const initialMode = w.cameraMode;
    const modes = [];
    let firstPersonHidden = null;
    let restoredVisible = null;
    for (let i = 0; i < 5; i++) {
      const m = w.cycleCameraMode();
      modes.push(m);
      if (m === 'firstperson') firstPersonHidden = !w.playerMesh.root.visible;
      if (m === 'lookback') restoredVisible = w.playerMesh.root.visible;
    }
    return { fwOk, fwCount, initialMode, modes, firstPersonHidden, restoredVisible };
  });
  assert.equal(fwCamRes.fwOk, true, 'launchFireworks() should succeed');
  assert.ok(fwCamRes.fwCount >= 1, 'fireworksLaunched count should increment');
  assert.equal(fwCamRes.initialMode, 'normal', 'initial cameraMode should be normal');
  assert.deepEqual(
    fwCamRes.modes,
    ['wide', 'scenic', 'firstperson', 'lookback', 'normal'],
    'cycleCameraMode should cycle cleanly through all 5 camera modes',
  );
  assert.equal(fwCamRes.firstPersonHidden, true, 'local player mesh should hide in firstperson mode');
  assert.equal(fwCamRes.restoredVisible, true, 'local player mesh should restore after exiting firstperson');

  // V_10: Swim out to the sea boat (shore used to block walkers), board it, hop overboard at sea
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    if (w.inCar || w.ridingCar) w.toggleVehicle();
    const boat = w.cars.find((c) => c.id === 'ocean-boat');
    w.player.x = 202; w.player.y = 0; w.player.z = boat.z; w.player.vy = 0;
    w.cameraYaw = -Math.PI / 2;
  });
  await page.keyboard.down('w');
  await page.waitForFunction(() => {
    const w = window.__punchFace.getWorld3D();
    const boat = w.cars.find((c) => c.id === 'ocean-boat');
    w.cameraYaw = -Math.PI / 2;
    return w.player.swimming && Math.hypot(w.player.x - boat.x, w.player.z - boat.z) < 4.5;
  }, null, { steps: TURBO, timeout: 180000, polling: 50 });
  await page.keyboard.up('w');
  const swimRes = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const sinkY = w.playerMesh.root.position.y;
    const ring = Boolean(w._swimRing?.visible);
    w.toggleVehicle();
    const boarded = w.inCar?.id === 'ocean-boat';
    w.inCar.x = 240; w.inCar.z = 80; // out at open sea
    w.toggleVehicle();
    return { sinkY, ring, boarded, exitX: w.player.x, inCar: Boolean(w.inCar) };
  });
  assert.ok(swimRes.sinkY < -0.5, `swimmer should sink to chest depth (y=${swimRes.sinkY})`);
  assert.equal(swimRes.ring, true, 'swim ripple ring should show');
  assert.equal(swimRes.boarded, true, 'swimmer should board the ocean boat');
  assert.ok(swimRes.exitX > 225 && !swimRes.inCar, `leaving the boat at sea should drop into the water (x=${swimRes.exitX})`);
  await page.waitForFunction(() => window.__punchFace.getWorld3D().player.swimming === true, null, { timeout: 20000 });
  await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/v10_swim.png` : '/dev/null' }).catch(() => {});

  // V_10: AI traffic has NPC drivers; taking the car kicks the driver out
  const drvRes = await atDriversDoor(page, (w, car) => {
    const withDriver = w.cars.filter((c) => c.npcDriver);
    const noBoatDrivers = w.cars.filter((c) => c.kind === 'boat' || c.kind === 'plane' || c.kind === 'heli').every((c) => !c.npcDriver);
    car.ai = false; car.speed = 0;
    w.player.swimming = false;
    w.toggleVehicle();
    return {
      drivers: withDriver.length, noBoatDrivers,
      tookCar: w.inCar === car, driverGone: car.npcDriver == null, ejected: w.ejectedDrivers.length,
    };
  });
  assert.ok(drvRes.drivers >= 5, `moving AI cars should have NPC drivers (saw ${drvRes.drivers})`);
  assert.equal(drvRes.noBoatDrivers, true, 'boats and aircraft stay driverless');
  assert.equal(drvRes.tookCar, true, 'player takes over the AI car');
  assert.equal(drvRes.driverGone, true, 'the NPC driver leaves the seat');
  assert.ok(drvRes.ejected >= 1, 'the NPC driver is kicked out');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().ejectedDrivers.some((d) => d.state.phase === 'angry'), null, { steps: TURBO, timeout: 180000, polling: 50 });
  await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/v10_eject.png` : '/dev/null' }).catch(() => {});
  await page.evaluate(() => window.__punchFace.getWorld3D().toggleVehicle());

  // V_10: Mouse-wheel zoom for third person; zooming all the way in enters first person.
  // V_27: the plain wheel zooms on foot too (it no longer cycles the hotbar).
  const slot0 = await page.evaluate(() => window.__punchFace.getWorld3D().combat?.lo?.active ?? null);
  const box = await page.locator('#world3d-canvas').first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const zoom0 = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.cameraMode = 'normal'; w.cameraZoom = 1; return w.cameraZoom; });
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 120);
  const zoomOut = await page.evaluate(() => window.__punchFace.getWorld3D().cameraZoom);
  assert.ok(zoomOut > zoom0, `wheel down should zoom out (${zoom0} -> ${zoomOut})`);
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, -120);
  const zoomIn = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { mode: w.cameraMode, hidden: !w.playerMesh.root.visible }; });
  assert.equal(zoomIn.mode, 'firstperson', 'zooming all the way in enters first person');
  assert.equal(zoomIn.hidden, true, 'player mesh hides in first person');
  await page.mouse.wheel(0, 120);
  const zoomBack = await page.evaluate(() => window.__punchFace.getWorld3D().cameraMode);
  assert.equal(zoomBack, 'normal', 'zooming out of first person returns to third person');
  await page.evaluate(() => { window.__punchFace.getWorld3D().cameraZoom = 1; });

  // V_11: first-person mouse-look. Plain mouse movement (pointer lock, no button) turns the view.
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, -120);
  const fpStart = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { mode: w.cameraMode, yaw: w.cameraYaw, pitch: w.cameraPitch, fpClass: document.getElementById('screen-3d').classList.contains('w3d-fp') }; });
  assert.equal(fpStart.mode, 'firstperson');
  assert.ok(Math.abs(fpStart.pitch) < 0.15, `first person starts at eye level (pitch ${fpStart.pitch})`);
  assert.equal(fpStart.fpClass, true, 'crosshair class on in first person');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => document.pointerLockElement?.id === 'world3d-canvas', null, { timeout: 20000 });
  const fpLook = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.cameraYaw = -Math.PI / 2; // the car taken above left the view facing any way: start from a known one
    const yaw0 = w.cameraYaw;
    // Headless Chrome cannot produce real locked deltas, so send the events a real mouse sends.
    for (let i = 0; i < 20; i++) window.dispatchEvent(new PointerEvent('pointermove', { movementX: 15, movementY: -4, pointerType: 'mouse' }));
    window.dispatchEvent(new PointerEvent('pointermove', { movementX: -640, movementY: -360, pointerType: 'mouse' })); // browser spike: ignored
    const v = new w.camera.position.constructor();
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => {
      w.camera.getWorldDirection(v);
      r({ turned: w.cameraYaw - yaw0, pitch: w.cameraPitch, dirX: v.x });
    })));
  });
  assert.ok(fpLook.turned < -0.6 && fpLook.turned > -0.9, `mouse right turns the view right (dyaw ${fpLook.turned})`);
  assert.ok(fpLook.pitch < 0, 'mouse up looks up');
  assert.ok(fpLook.dirX > 0.4, `camera really faces the new direction (${JSON.stringify(fpLook)})`);
  await page.mouse.wheel(0, 120);
  const slot1 = await page.evaluate(() => window.__punchFace.getWorld3D().combat?.lo?.active ?? null);
  assert.equal(slot1, slot0, 'the mouse wheel never changes the hotbar slot');
  await page.waitForFunction(() => !document.pointerLockElement, null, { timeout: 20000 });
  await page.evaluate(() => { window.__punchFace.getWorld3D().cameraZoom = 1; });

  // V_100: laptop controls: half a turn with a real drag, two fingers on a touchpad, the key card, an own key, full screen.
  const yaw100 = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.setComfort({ mouse: 'normal' }); return w.cameraYaw; });
  await page.mouse.move(400, 300);
  await page.mouse.down({ button: 'right' });
  for (let i = 1; i <= 21; i++) await page.mouse.move(400 + i * 23, 300);
  await page.mouse.up({ button: 'right' });
  const half = await page.evaluate((y) => ((y - window.__punchFace.getWorld3D().cameraYaw) * 180) / Math.PI, yaw100);
  const who = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); const e = document.elementFromPoint(400, 300); return [e?.id || e?.className, w.dragPointerId, w.photoMode, Boolean(w.activeRide), Boolean(w.combat?.scoped), document.pointerLockElement?.id]; });
  assert.ok(Math.abs(Math.abs(half) - 180) < 2, `a drag of 483 px is half a turn (${half}) ${JSON.stringify(who)}`);
  const fingers = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.cameraMode = 'normal'; w.cameraZoom = 1;
    const send = (n, init) => { for (let i = 0; i < n; i++) w.canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init })); };
    send(40, { deltaY: 20 });
    const out = w.cameraZoom;
    const yaw = w.cameraYaw;
    w._wheel.at = -9; // the fingers left the glass
    send(20, { deltaX: 25 });
    const res = { out, turned: Math.abs(w.cameraYaw - yaw), zoomKept: w.cameraZoom === out };
    w.cameraYaw = yaw; w.cameraZoom = 1;
    return res;
  });
  assert.ok(fingers.out > 1 && fingers.out < 2 && fingers.turned > 0.5 && fingers.zoomKept, `two fingers zoom or turn, one at a time (${JSON.stringify(fingers)})`);
  await page.keyboard.press('b');
  await page.waitForSelector('#w3d-keys[open]', { timeout: 20000 });
  await page.click('#w3d-keys [data-id="act"]');
  await page.keyboard.press('x');
  await page.waitForFunction(() => document.querySelector('#w3d-keys [data-id="act"] b')?.textContent === 'X', null, { timeout: 20000 });
  await page.keyboard.press('b');
  const own = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    let pressed = 0;
    const real = w.pressAction;
    w.pressAction = () => { pressed++; };
    const hit = (key, code) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }));
    hit('f', 'KeyF'); const old = pressed;
    hit('x', 'KeyX');
    w.pressAction = real; w.keys.clear();
    const res = { open: document.getElementById('w3d-keys').open, old, pressed, saved: localStorage.getItem('punch-face:w3d-keys'), tip: document.getElementById('w3d-tip').textContent.includes('X: Làm') };
    w.setKeys({});
    return res;
  });
  assert.deepEqual(own, { open: false, old: 0, pressed: 1, saved: '{"act":"x"}', tip: true }, 'the action moved to X, is saved, and the signs say so');
  await page.keyboard.press('l');
  await page.waitForFunction(() => Boolean(document.fullscreenElement), null, { timeout: 20000 });
  await page.keyboard.press('l');
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 20000 });

  // V_11: Mèo Thần Tài hidden collectibles (radar + pickup + saved progress)
  const catRes = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const c = w.luckyCats.cats.find((q) => q.id === 'cat-trung-tam-0') || w.luckyCats.cats[4];
    const gameWait = async (sec) => { const t0 = w.elapsed; for (let i = 0; i < 600 && w.elapsed < t0 + sec; i++) await new Promise((r) => setTimeout(r, 50)); }; // game time, not wall time (slow CI frames)
    w.player.x = c.x + 15; w.player.z = c.z; w.player.y = c.y; w.player.vy = 0;
    await gameWait(1.2);
    const radar = w._luckyRadar;
    const cash0 = w.cash;
    w.player.x = c.x + 0.4;
    await gameWait(0.6);
    return { total: w.luckyCats.total, radar, gained: w.cash - cash0, found: w.luckyCats.found.size, saved: JSON.parse(localStorage.getItem('punch-face:w3d-lucky-cats') || '[]').length };
  });
  assert.equal(catRes.total, 16, '16 lucky cats hidden in the city');
  assert.ok(catRes.radar > 5 && catRes.radar < 30, `radar pings near a cat (${catRes.radar})`);
  assert.ok(catRes.found >= 1 && catRes.saved === catRes.found, 'pickup is saved');
  assert.ok(catRes.gained >= 150, 'pickup pays cash');
  assert.match(await page.textContent('#w3d-luckycat-pill'), /🐱 \d+\/16/);

  // V_11: parachute when jumping out of the helicopter high up
  const chuteRes = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const heli = w.cars.find((c) => c.kind === 'heli');
    w.player.x = heli.x; w.player.z = heli.z; w.player.y = heli.y || 0;
    w.toggleVehicle();
    heli.y = 30;
    w.toggleVehicle();
    const gameWait = async (sec) => { const t0 = w.elapsed; for (let i = 0; i < 600 && w.elapsed < t0 + sec; i++) await new Promise((r) => setTimeout(r, 50)); }; // game time, not wall time (slow CI frames)
    await gameWait(1.5);
    return { open: w.player.parachute, mesh: w.parachuteMesh.visible, vy: w.player.vy, y: w.player.y };
  });
  assert.equal(chuteRes.open && chuteRes.mesh, true, 'parachute opens with a canopy');
  assert.ok(chuteRes.vy > -6.5, `parachute slows the fall (vy ${chuteRes.vy})`);
  // V_13: the pet holds on to the gliding player instead of floating beside them
  const petChute = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    return { carried: w._petPos?.carried || null, dy: (w._petPos?.y ?? 0) - w.player.y };
  });
  assert.equal(petChute.carried, 'chute', 'pet is carried under the parachute');
  assert.ok(petChute.dy > 0.5 && petChute.dy < 2, `pet rides on the player's back (dy ${petChute.dy})`);
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.y = 0.5; });
  await page.waitForFunction(() => !window.__punchFace.getWorld3D().parachuteMesh.visible, null, { timeout: 20000 });

  // V_13: street props block walking; small far props are culled; skid marks pool exists
  const v13 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const pole = w.streetLife.plan.poles[3];
    w.player.x = pole.x; w.player.z = pole.z + 3; w.player.y = 0; w.player.vy = 0; w.cameraYaw = 0;
    w.keys.add('w');
    const gameWait = async (sec) => { const t0 = w.elapsed; for (let i = 0; i < 600 && w.elapsed < t0 + sec; i++) await new Promise((r) => setTimeout(r, 50)); }; // game time, not wall time (slow CI frames)
    await gameWait(1.2);
    w.keys.delete('w');
    return {
      gap: Math.hypot(w.player.x - pole.x, w.player.z - pole.z),
      props: w.propGrid.count,
      culled: w.detailCullItems.length,
      skidPool: w.skid?.mesh?.instanceMatrix?.count || 0,
    };
  });
  assert.ok(v13.gap > 0.9, `walking into a power pole stops at its edge (gap ${v13.gap.toFixed(2)})`);
  assert.ok(v13.props > 300, `street props have colliders (saw ${v13.props})`);
  assert.ok(v13.culled > 1000, `small static props are distance-culled (saw ${v13.culled})`);
  assert.ok(v13.skidPool >= 100, 'skid mark pool is built');

  // V_10: Phố Mèo street life (scooters, cafés, power lines, pigeons that scatter, beach footprints)
  const slStats = await page.evaluate(() => window.__punchFace.getWorld3D().getStreetLifeStats());
  assert.ok(slStats.scooters > 40 && slStats.scooters < 260, `parked scooters, about a quarter of V_10 (saw ${slStats.scooters})`);
  assert.ok(slStats.cafes > 10 && slStats.stools > 30, 'sidewalk cafés with plastic stools');
  assert.ok(slStats.poles > 40 && slStats.wires > 20 && slStats.birds > 10, 'power lines with perched birds');
  assert.ok(slStats.pigeons > 10, 'plaza pigeons');
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const p = w.streetLife.getPigeons()[0];
    w.player.x = p.hx + 1; w.player.z = p.hz; w.player.y = 0;
  });
  await page.waitForFunction(() => window.__punchFace.getWorld3D().getStreetLifeStats().pigeonsScattered > 0, null, { timeout: 20000, polling: 50 });
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.player.x = 190; w.player.z = 100; w.player.y = 0; w.player.vy = 0; w.cameraYaw = Math.PI;
  });
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().getStreetLifeStats().footprints >= 2, null, { steps: TURBO, timeout: 180000, polling: 50 });
  await page.keyboard.up('w');

  // V_15: the goal chip tells a screen reader which way to go, not only how far.
  await page.waitForFunction(() => /^(Nhiệm vụ|Phần thưởng) ở .+, cách \d+ mét$/.test(document.getElementById('w3d-goal')?.getAttribute('aria-label') || ''), null, { timeout: 20000 });

  // V_14 co-op: a friend's parachute and swim pose show on this screen, and their canopy is freed when they leave.
  const coop = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const base = { name: 'Bạn', skin: 'bale', accessory: 'none', x: w.player.x + 4, z: w.player.z + 4, yaw: 0, moving: true };
    const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120))));
    w._upsertRemotePlayer('e2e-friend', { ...base, y: 30, parachute: true, swimming: false });
    await frames();
    const rp = w.remotePlayers.get('e2e-friend');
    const glide = { pose: rp.pose, chuteVisible: Boolean(rp.chute?.visible), armUp: rp.mesh.armL.rotation.x };
    w._upsertRemotePlayer('e2e-friend', { ...base, y: 0, parachute: false, swimming: true });
    // Height eases from 30 m to the water; wait for it to settle.
    for (let i = 0; i < 40 && Math.abs(rp.y) > 0.05; i++) await frames();
    const swim = { pose: rp.pose, chuteVisible: Boolean(rp.chute?.visible), rootY: rp.mesh.root.position.y };
    const chute = rp.chute;
    w._removeRemotePlayer('e2e-friend');
    return { glide, swim, chuteGone: !chute?.parent, left: !w.remotePlayers.has('e2e-friend') };
  });
  assert.equal(coop.glide.pose, 'chute', 'friend glides');
  assert.ok(coop.glide.chuteVisible, "friend's canopy shows while gliding");
  assert.ok(Math.abs(coop.glide.armUp - Math.PI) < 1e-6, 'gliding friend holds the risers');
  assert.equal(coop.swim.pose, 'swim', 'friend swims');
  assert.equal(coop.swim.chuteVisible, false, "friend's canopy hides once they swim");
  assert.ok(coop.swim.rootY < -0.7, `swimming friend sits low in the water (y=${coop.swim.rootY})`);
  assert.ok(coop.chuteGone && coop.left, "friend's canopy is removed with them");

  const screen3dTextAfter = await page.textContent('#screen-3d');
  assert.equal(/\b(vice|leonida|gta)\b/i.test(screen3dTextAfter || ''), false, 'no Vice/Leonida/GTA branding after rendering V_9 UI');

  // V_18: moving cars have drivers, an NPC takes a car left alone, roofs hold you up.
  const v18 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    if (w.inCar) w.toggleVehicle();
    const driverless = w.cars.filter((c) => c.ai && !['boat', 'heli', 'plane'].includes(c.kind) && !c.npcDriver && !c.remoteDriverId).map((c) => c.id);
    const bus = w.cars.find((c) => c.id === 'meowami-bus');
    // Leave the parked stunt racer in the street, walk away, and skip ahead to the 2-minute mark.
    const car = w.cars.find((c) => c.id === 'stunt-racer');
    car.x = 0; car.z = 3.5; car.y = 0; car.ai = false; car.npcDriver = null; car.seatsState = car.seatsState.map(() => null);
    w.player.x = 60; w.player.z = 60; w.player.y = 0;
    car.idleS = 119.5;
    for (let i = 0; i < 200 && !car.ai; i++) await new Promise((r) => setTimeout(r, 100)); // slow frames in CI
    const taken = { ai: car.ai, driver: Boolean(car.npcDriver), loop: car.loop, idle: car.idleS };
    // Drop onto the neon tower's roof.
    const tower = { x: -18, z: -68, h: 26 };
    w.player.x = tower.x; w.player.z = tower.z; w.player.y = tower.h + 12; w.player.vy = 0;
    for (let i = 0; i < 150 && !(w.player.y <= 27 && (w.player.vy || 0) === 0); i++) await new Promise((r) => setTimeout(r, 100));
    return { driverless, busDriver: Boolean(bus?.npcDriver), taken, roofY: w.player.y };
  });
  assert.deepEqual(v18.driverless, [], `every moving car has a driver (driverless: ${v18.driverless})`);
  assert.ok(v18.busDriver, 'the bus has a driver');
  assert.ok(v18.taken.ai && v18.taken.driver && v18.taken.loop, `an NPC took the abandoned car (${JSON.stringify(v18.taken)})`);
  assert.ok(v18.roofY >= 25.9 && v18.roofY < 27, `landed on the tower roof (y=${v18.roofY})`);

  // V_17: no text selection in the game (drag, Ctrl+A); text fields still select.
  await page.mouse.click(640, 360);
  await page.keyboard.press('Control+A');
  const sel = await page.evaluate(() => {
    const all = String(window.getSelection()).length;
    const range = document.createRange();
    range.selectNodeContents(document.body);
    const startOk = document.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }));
    const menuOk = document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    const css = getComputedStyle(document.body).userSelect;
    const input = document.getElementById('mp-name');
    const inputCss = input ? getComputedStyle(input).userSelect : 'text';
    return { all, startOk, menuOk, css, inputCss };
  });
  assert.equal(sel.all, 0, 'Ctrl+A selects nothing');
  assert.equal(sel.startOk, false, 'drag-select is blocked');
  assert.equal(sel.menuOk, false, 'right-click menu is blocked');
  assert.equal(sel.css, 'none');
  assert.equal(sel.inputCss, 'text', 'text fields can still be selected');

  // V_20: a building is furnished for what it is, and the furniture is solid.
  const room = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    if (w.activeDoorBuilding) { await w.exitDoorBuilding(); await new Promise((r) => setTimeout(r, 900)); }
    if (w.inCar || w.ridingCar) w.toggleVehicle();
    const ok = await w.enterDoorBuilding('lemon-bakery');
    await new Promise((r) => setTimeout(r, 600));
    const st = w.interiorState;
    // walk straight at the counter from the aisle: the counter stops the player
    w.player.x = 0; w.player.z = 1.5; w.player.yaw = Math.PI;
    w.cameraYaw = 0;
    const res = { ok, kind: st?.layout?.kind, colliders: st?.colliders?.length || 0, anims: st?.anims?.length || 0, meshes: st?.group?.children?.length || 0 };
    return res;
  });
  assert.ok(room.ok, 'entered the nail spa');
  assert.equal(room.kind, 'nail_spa', 'TIỆM NAIL CHANH is furnished as a nail spa');
  assert.ok(room.colliders >= 5, `nail spa has furniture colliders (${room.colliders})`);
  assert.ok(room.anims >= 1, 'nail spa has an animated part');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1800);
  await page.keyboard.up('KeyW');
  const zAfter = await page.evaluate(() => window.__punchFace.getWorld3D().player.z);
  assert.ok(zAfter < 0.5, `walked toward the counter (z=${zAfter.toFixed(2)})`);
  assert.ok(zAfter > -0.9, `the counter stops the player (z=${zAfter.toFixed(2)})`);
  // V_63 (review): at the counter the player's body hid the worker. The camera now turns aside until
  // the line from it to the worker passes the player by a clear gap.
  const clearOf = () => {
    const w = window.__punchFace.getWorld3D(); const c = w.camera.position; const n = w.interiorState.npcPos; const p = w.player;
    const dx = n.x - c.x; const dz = n.z - c.z;
    return Math.abs((p.x - c.x) * dz - (p.z - c.z) * dx) / Math.hypot(dx, dz);
  };
  await page.waitForFunction(`(${clearOf})() > 0.6`, null, { steps: TURBO, timeout: 180000 });
  await page.evaluate(async () => { await window.__punchFace.getWorld3D().exitDoorBuilding(); });
  await page.waitForTimeout(900);
  // V_21: drivers are drawn whole, cars keep to their right-hand lane, the gift balloon opens on foot,
  // seats face their tables with knees bent, stairs lead to floor 2, and a cat comes to sit with you.
  const v21 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const city = await import('/js/world3d-city-logic.js?v=137');
    const act = await import('/js/world3d-activities-logic.js?v=137');
    w.wanted = { stars: 0, timer: 0 }; // V_59: boarding a driven car earlier left stars
    w._updateDetailCull?.(true);
    let driversHidden = 0; let drivers = 0;
    for (const c of w.cars) {
      if (c.npcDriver?.mesh?.root) {
        drivers++;
        let hidden = false;
        c.npcDriver.mesh.root.traverse((o) => { if (o.isMesh && !o.layers.isEnabled(0) && !o.inBatch) hidden = true; });
        if (hidden) driversHidden++;
      }
    }
    // V_60: a car swinging through a corner can be a few metres wide for a moment (big swiftshader frames):
    // a car counts as off its lane only if it stays off.
    const laneGap = () => {
      const out = new Map();
      for (const c of w.cars) {
        if (!(c.ai && c.loop && !c.parked && !c.chaseId && !c.entryPt && !c.rejoin && c.speed > 2)) continue; // V_59/V_60: chasing, or driving back onto its lane
        const lane = city.trafficLane(c.loop, c.kind);
        let best = Infinity;
        lane.forEach((a, i) => {
          const b = lane[(i + 1) % lane.length];
          const dx = b[0] - a[0]; const dz = b[1] - a[1];
          const t = Math.max(0, Math.min(1, ((c.x - a[0]) * dx + (c.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
          best = Math.min(best, Math.hypot(c.x - a[0] - dx * t, c.z - a[1] - dz * t));
        });
        out.set(c, best);
      }
      return out;
    };
    // Four looks, 2 game-seconds apart: a slow corner can put two vehicles just past 2.5 m for two looks (1 run in 90,
    // the same on V_99), and in 1500 looks none stayed out for five. One that has lost its lane is out on all four.
    const looks = [laneGap()];
    w.simSteps = 8;
    while (looks.length < 4) {
      const t0 = w.elapsed;
      for (let i = 0; i < 200 && w.elapsed - t0 < 2; i++) await sleep(100);
      looks.push(laneGap());
    }
    w.simSteps = 1;
    const laneCars = looks[0].size;
    const offCars = [...looks[0].keys()].filter((c) => looks.every((g) => (g.get(c) ?? 0) > 2.5))
      .map((c) => `${c.id}${c.police ? ' police' : ''} ${looks.map((g) => g.get(c).toFixed(1)).join('/')}m${c.rejoinedAt != null ? ` rejoined ${(w.elapsed - c.rejoinedAt).toFixed(0)}s ago` : ''}`);
    const laneOff = offCars.length;
    // Gift balloon: stand in the ring for a second.
    if (w.activeDoorBuilding) { await w.exitDoorBuilding(); await sleep(900); }
    if (w.inCar || w.ridingCar) w.toggleVehicle();
    const popped0 = w.collection.balloonsPopped || 0;
    w.balloonState = act.spawnPresentBalloon({ x: w.player.x, z: w.player.z }, Math.random, w.balloonState);
    // Wait on the balloon, not the clock: at swiftshader's fps a second of game time takes far longer.
    for (let i = 0; i < 300 && w.balloonState.active; i++) {
      const b = w.balloonState.balloon;
      if (b) { w.player.x = b.x; w.player.z = b.z; w.player.y = 0; w.player.vy = 0; }
      await sleep(100);
    }
    const balloonPopped = !w.balloonState.active && (w.collection.balloonsPopped || 0) === popped0 + 1;
    // Sit at the nail table: facing it, knees bent, hips on the seat.
    await w.enterDoorBuilding('lemon-bakery'); await sleep(700);
    const chair = w.roomSpots.find((s) => s.type === 'sit' && Math.abs(s.x + 4.0) < 0.01);
    w.player.x = chair.x + Math.sin(chair.yaw) * 0.9; w.player.z = chair.z + Math.cos(chair.yaw) * 0.9;
    await sleep(400);
    const sat = w.roomAction();
    await sleep(500);
    const m = w.playerMesh;
    const sit = { sat, seated: w.roomSeat?.spot.type, yaw: chair.yaw, knee: m.kneeL?.rotation.x || 0, rootY: m.root.position.y };
    w.standUp(); await sleep(200);
    await w.exitDoorBuilding(); await sleep(900);
    // Stairs to floor 2 and back.
    await w.enterDoorBuilding('hilltop-mansion'); await sleep(700);
    const st = w.roomSpots.find((s) => s.type === 'stairs');
    w.player.x = st.x; w.player.z = st.z + 0.3; await sleep(400);
    w.roomAction(); await sleep(900);
    const up = { floor: w.roomFloor, kind: w.interiorState.layout.kind, id: w._roomId() };
    // Sit upstairs and wait for the cat.
    const seat = w.roomSpots.find((s) => s.type === 'sit');
    w.player.x = seat.x + Math.sin(seat.yaw) * 0.9; w.player.z = seat.z + Math.cos(seat.yaw) * 0.9;
    await sleep(400);
    const cash0 = w.cash;
    w.roomAction();
    // Game time runs slower than wall time at swiftshader's low fps (dt is capped), so wait on the cat itself.
    for (let i = 0; i < 300 && w.roomSeat?.cat?.state?.phase !== 'stay'; i++) await sleep(100);
    const cat = { phase: w.roomSeat?.cat?.state?.phase, gain: w.cash - cash0 };
    w.standUp(); await sleep(200);
    const st2 = w.roomSpots.find((s) => s.type === 'stairs');
    w.player.x = st2.x; w.player.z = st2.z + 0.3; await sleep(400);
    w.roomAction(); await sleep(900);
    const down = { floor: w.roomFloor, id: w._roomId() };
    await w.exitDoorBuilding(); await sleep(900);
    return { drivers, driversHidden, laneCars, laneOff, offCars, balloonPopped, sit, up, cat, down };
  });
  assert.ok(v21.drivers > 3, `cars have NPC drivers (${v21.drivers})`);
  assert.equal(v21.driversHidden, 0, 'no NPC driver is hidden (no frame-only drivers)');
  assert.ok(v21.laneCars > 3, `traffic is moving (${v21.laneCars} cars)`);
  assert.ok(v21.laneOff <= 1, `cars keep to their right-hand lane (${v21.laneOff} of ${v21.laneCars} off: ${v21.offCars.join(', ')})`);
  assert.ok(v21.balloonPopped, 'standing in the ring opens the gift balloon');
  assert.ok(v21.sit.sat && v21.sit.seated === 'sit', 'sat on the nail-table chair');
  assert.ok(Math.abs(v21.sit.yaw + Math.PI / 2) < 1e-6, 'the chair faces the nail table (west)');
  assert.ok(v21.sit.knee > 1.3, `knees bent when seated (${v21.sit.knee.toFixed(2)})`);
  assert.ok(v21.sit.rootY < 0, `hips on the seat, not floating (root y ${v21.sit.rootY.toFixed(2)})`);
  assert.deepEqual(v21.up, { floor: 2, kind: 'karaoke', id: 'hilltop-mansion#2' }, 'stairs lead to the karaoke room upstairs');
  assert.equal(v21.cat.phase, 'stay', 'a cat came to sit with you');
  assert.ok(v21.cat.gain >= 15, `the cat leaves a tip (+${v21.cat.gain})`);
  assert.deepEqual(v21.down, { floor: 1, id: 'hilltop-mansion' }, 'stairs lead back down');

  };

  const combatPart = async () => {
    await openCity();
  // V_23: punch and the lightning rod hurt NPCs (one star per victim, not per hit), a kill crumbles
  // to ash and puffs away, the gun vendor sells guns, police posts sell armor, and a dead player
  // respawns at the spawn point with a 10% (max 100) bill and no stars.
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat);
  const placeNpc = () => page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.wanted.stars = 0;
    const npc = w.npcs.find((n) => n.role === 'walker' && !n.dead && n.job !== 'police' && n.cs && n.cs.temper !== 'flee' && n !== window.__v23npc);
    w.player.x = npc.homeX; w.player.z = npc.homeZ; w.player.y = 0;
    w._snapCamera();
    const d = new (w.camera.position.constructor)(); w.camera.getWorldDirection(d);
    const yaw = Math.atan2(d.x, d.z);
    npc.x = w.player.x + Math.sin(yaw) * 2.2; npc.z = w.player.z + Math.cos(yaw) * 2.2; npc.y = 0; npc.speed = 0;
    window.__v23npc = npc;
    return npc.cs.f.hp;
  });
  const hud23 = await page.evaluate(() => ({ hp: document.querySelectorAll('#w3d-hearts .st-ico').length === 10, armor: !!document.getElementById('w3d-vests'), chip: document.getElementById('w3d-hotbar')?.offsetParent !== null }));
  assert.ok(hud23.hp && hud23.armor && hud23.chip, 'hearts, armor row and hotbar are on the HUD');
  const hp0 = await placeNpc();
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.combat.stats.shots = 0; });
  await page.keyboard.press('Digit3'); // slot 3 = melee (fists)
  await page.evaluate(() => window.__punchFace.getWorld3D().setTrigger(true));
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat.stats.shots >= 3, null, { timeout: 180000 });
  await page.evaluate(() => window.__punchFace.getWorld3D().setTrigger(false));
  const punch = await page.evaluate(() => ({ weapon: window.__punchFace.getWorld3D().combat.hud().weapon, hp: window.__v23npc.cs.f.hp, stars: window.__punchFace.getWorld3D().wanted.stars }));
  assert.equal(punch.weapon, 'punch', 'key 3 picks the fists');
  assert.ok(punch.hp < hp0, `punches land (${hp0} -> ${punch.hp})`);
  assert.equal(punch.stars, 1, 'several punches on one person give one star');
  await placeNpc();
  await page.keyboard.press('Digit4'); // slot 4 = special (lightning rod)
  await page.evaluate(() => window.__punchFace.getWorld3D().setTrigger(true));
  await page.waitForFunction(() => window.__v23npc.dead, null, { steps: TURBO, timeout: 180000 });
  await page.evaluate(() => window.__punchFace.getWorld3D().setTrigger(false));
  assert.equal(await page.evaluate(() => window.__punchFace.getWorld3D().combat.hud().weapon), 'rod', 'key 4 picks the lightning rod');
  await page.waitForFunction(() => window.__v23npc.cs.puffed, null, { steps: TURBO, timeout: 180000 });
  assert.equal(await page.evaluate(() => window.__v23npc.mesh.root.visible), false, 'the dead NPC vanished in a puff');
  const shop23 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { BUILDING_INTERACTIONS } = await import('/js/world3d-logic.js?v=137');
    const post = BUILDING_INTERACTIONS.find((it) => it.specialAction === 'clearWanted');
    w.cash = 5000;
    const v = w.combat.vendor;
    w.player.x = v.x; w.player.z = v.z;
    const near = w.combat.nearVendor();
    const gun = w.buyShopItem('gun-vendor', 'buy:cat-rifle');
    const cashAfterGun = w.cash;
    w.combat.f = { ...w.combat.f, armor: 0 };
    const vest = w.buyShopItem(post.buildingId, 'armor-vest');
    return { near, gun, cashAfterGun, weapon: w.combat.hud().weapon, vest, armor: w.combat.f.armor };
  });
  assert.ok(shop23.near, 'standing at the gun vendor');
  assert.ok(shop23.gun && shop23.cashAfterGun < 5000, 'the park vendor sells the cat rifle');
  assert.ok(shop23.vest && shop23.armor > 0, 'police posts sell the armor vest');
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.cash = 600; w.wanted.stars = 2; w.combat.f = { ...w.combat.f, hp: 3, armor: 0 }; w.combat.damagePlayer(10); });
  assert.ok(await page.evaluate(() => window.__punchFace.getWorld3D().combat.dead), 'the player can die');
  // Regression (V_24): after the puff the dead player's ash stayed visible (re-shown every frame).
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat.hidesPlayer, null, { steps: TURBO, timeout: 180000 });
  await page.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return !w.combat.dead || !w.playerMesh.root.visible; }, null, { timeout: 20000 });
  await page.waitForFunction(() => !window.__punchFace.getWorld3D().combat.dead, null, { steps: TURBO, timeout: 180000 });
  const respawn = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { x: w.player.x, z: w.player.z, cash: w.cash, hp: w.combat.f.hp, stars: w.wanted.stars, visible: w.playerMesh.root.visible }; });
  assert.deepEqual(respawn, { x: 0, z: 14, cash: 540, hp: 200, stars: 0, visible: true }, 'respawn at the spawn point, 10% bill, no stars');

  // V_24: the armory opens at both vendors (10 cards per tab), the pier sells heavy guns, Equip works,
  // and a sniper scope zooms the camera and shows the overlay.
  const armory = {};
  for (const i of [0, 1]) {
    await page.evaluate((i) => { const w = window.__punchFace.getWorld3D(); const v = w.combat.vendors[i]; w.player.x = v.x + 1.2; w.player.z = v.z + 1.2; w.cash = 20000; w.cb.onOpenShop(w.combat.vendorInteraction()); }, i);
    await page.waitForSelector('#w3d-armory[open]');
    armory[i] = await page.evaluate(() => ({ cards: document.querySelectorAll('#armory-grid .armory-card').length, tabs: document.querySelectorAll('#armory-tabs .armory-tab').length }));
    if (i === 1) {
      await page.click('#armory-tabs .armory-tab:last-child');
      await page.click('#armory-grid .armory-card:not(.elsewhere):not(.owned)');
      await page.click('#armory-action');
      armory.bought = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); const id = w.combat.hud().weapon; return { id, cat: w.combat.logic.WEAPON_BY_ID[id].cat, cash: w.cash }; });
    }
    await page.evaluate(() => document.getElementById('w3d-armory').close());
  }
  assert.deepEqual([armory[0], armory[1]], [{ cards: 10, tabs: 6 }, { cards: 10, tabs: 6 }], 'both armories show 6 tabs of 10 guns');
  assert.ok(armory.bought.cat === 'heavy' && armory.bought.cash < 20000, `the pier sells heavy guns (${armory.bought.id})`);
  const scope = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const sn = w.combat.logic.WEAPONS.find((x) => x.cat === 'sniper' && x.scope >= 4 && w.combat.logic.vendorFor(x) === 'park');
    w.combat.buy('buy:' + sn.id, 'park');
    w.equipWeapon(sn.id);
    if (w.cameraMode !== 'normal') { w.cameraMode = 'normal'; w._onCameraModeChanged('firstperson'); }
    const fov0 = w.camera.fov;
    w.toggleScope();
    return { id: sn.id, fov0, scoped: w.combat.scoped, weapon: w.combat.hud().weapon };
  });
  assert.ok(scope.scoped && scope.weapon === scope.id, 'the sniper is equipped and scoped');
  await page.waitForFunction((f0) => window.__punchFace.getWorld3D().camera.fov < f0 / 2, scope.fov0, { timeout: 180000 });
  assert.ok(await page.evaluate(() => !document.getElementById('w3d-scope').hidden), 'the scope overlay shows');
  // V_55: scoping starts at the lowest zoom; the wheel steps it 1x a notch (up = in) and leaves the camera zoom alone.
  const wheel55 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const r = w.combat.scopeRange;
    const start = w.combat.zoom;
    const camZoom = w.cameraZoom;
    const wheel = (dy) => w.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true }));
    wheel(-100);
    const one = w.combat.zoom;
    for (let i = 0; i < 20; i++) wheel(-100);
    const top = w.combat.zoom;
    wheel(100);
    const back = w.combat.zoom;
    return { r, start, one, top, back, camSame: w.cameraZoom === camZoom, label: document.getElementById('w3d-scope-zoom').textContent, scoped: w.combat.scoped };
  });
  assert.ok(wheel55.scoped && wheel55.start === wheel55.r[0] && wheel55.one === wheel55.r[0] + 1 && wheel55.top === wheel55.r[1] && wheel55.back === wheel55.r[1] - 1 && wheel55.camSame,
    `V_55: the wheel steps the scope zoom within its range (${JSON.stringify(wheel55)})`);
  await page.waitForFunction((z) => window.__punchFace.getWorld3D().camera.fov < window.__punchFace.getWorld3D().baseFov / (z - 0.5), wheel55.back, { timeout: 180000 });
  await page.waitForFunction((z) => document.getElementById('w3d-scope-zoom').textContent === `x${z}`, wheel55.back, { timeout: 20000 });
  // V_30: a scope from third person looks through first person (free pitch both ways), and leaving
  // the scope brings the third-person view back.
  const scope30 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const mode = w.cameraMode;
    const look = (pitch) => { w.cameraPitch = pitch; w._step(0); const d = new w.camera.position.constructor(); w.camera.getWorldDirection(d); return +d.y.toFixed(2); };
    return { mode, up: look(-1.1), down: look(1.1) };
  });
  assert.equal(scope30.mode, 'firstperson', 'V_30: scoping from third person switches to first person');
  assert.ok(scope30.up > 0.8 && scope30.down < -0.8, `V_30: the scoped view looks far up and down ${JSON.stringify(scope30)}`);
  await page.evaluate(() => window.__punchFace.getWorld3D().toggleScope());
  await page.waitForFunction(() => document.getElementById('w3d-scope').hidden, null, { timeout: 20000 });
  assert.equal(await page.evaluate(() => window.__punchFace.getWorld3D().cameraMode), 'normal', 'V_30: leaving the scope restores the third-person view');
  // V_101: the shooting stall. F starts it with the sniper still in hand: the cork gun shoots, the sniper does not.
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    window.__fair = { at: { x: w.player.x, y: w.player.y, z: w.player.z }, yaw: w.cameraYaw, pitch: w.cameraPitch, shaders: w.renderer.info.programs.length };
    Object.assign(w.player, { x: -18.6, y: 0, z: 20 });
    w._snapCamera();
  });
  await page.waitForFunction(() => window.__punchFace.getWorld3D().range.hud() === 'near', null, { timeout: 180000 });
  await page.waitForFunction(() => document.getElementById('w3d-prompt').textContent.includes('bắn lon'), null, { timeout: 20000 });
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().range.st?.t > 1.5, null, { timeout: 180000 });
  const fair101 = await page.evaluate(async () => {
    const L = await import('./js/world3d-range-logic.js?v=137');
    const w = window.__punchFace.getWorld3D();
    const { range, combat } = w;
    const ammo = JSON.stringify(combat.lo.ammo);
    const mode = w.cameraMode;
    let tries = 0;
    for (let i = 0; i < 2000 && range.on && range.st.hits < 6; i++) {
      // What comes up is random: with cans only, no unlucky run is short of targets.
      for (const q of range.st.up) if (q.hitAt < 0 && !q.dir) q.kind = 'can';
      const u = range.st.up.find((q) => q.hitAt < 0 && q.kind === 'can' && L.standing(q) > 0.9);
      if (u) {
        const s = L.RANGE.shelves[u.row];
        const p = L.toWorld(u.x, s.z);
        const c = w.camera.position;
        w.cameraYaw = Math.atan2(-(p.x - c.x), -(p.z - c.z));
        w.cameraPitch = -Math.atan2(s.y + L.TARGETS[u.kind].r - c.y, Math.hypot(p.x - c.x, p.z - c.z));
        w._stepCamera(0);
        w.camera.updateMatrixWorld();
        if (range.st.cool <= 0) { tries += 1; w.setTrigger(true); w.setTrigger(false); }
      }
      w._step(1 / 60);
    }
    const mid = { hits: range.st.hits, times: range.chip.includes('x2'), gun: range.gun.visible, cross: !document.getElementById('w3d-crosshair').hidden };
    const [cash, still] = [w.cash, w.player.x === L.STALL.x && w.player.z === L.STALL.z];
    for (let i = 0; i < 4000 && range.on; i++) w._step(1 / 60);
    return { mode, ...mid, tries, still, ended: !range.on, back: w.cameraMode, best: w.challenges.best.get('fair-range') > 60, paid: w.cash > cash, ammo: JSON.stringify(combat.lo.ammo) === ammo };
  });
  assert.ok(fair101.tries >= 6 && fair101.tries <= 8, `v101: every aimed cork hits (${JSON.stringify(fair101)})`);
  assert.deepEqual({ ...fair101, tries: 0 }, { mode: 'firstperson', hits: 6, times: true, gun: true, cross: true, tries: 0, still: true, ended: true, back: 'normal', best: true, paid: true, ammo: true }, 'v101: the stall');
  assert.equal(await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    Object.assign(w.player, window.__fair.at);
    Object.assign(w, { cameraYaw: window.__fair.yaw, cameraPitch: window.__fair.pitch });
    w._snapCamera();
    return w.renderer.info.programs.length - window.__fair.shaders;
  }), 0, 'v101: no shader is linked in the game');

  // V_102: a first favour with F only: hello, yes, find the cat, bring it back. Then a ride by car.
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const { x, y, z } = w.player;
    window.__hood = { at: { x, y, z }, shaders: w.renderer.info.programs.length, cash: w.cash, t: w.elapsed };
    const n = w.neighbours.list[1];
    Object.assign(w.player, { x: n.x + 1.4, y: 0, z: n.z });
  });
  const press102 = async (words, done) => {
    await page.waitForFunction((t) => document.getElementById('w3d-prompt').textContent.includes(t), words, { timeout: 180000 });
    await page.keyboard.press('f');
    await page.waitForFunction(done, null, { timeout: 180000 });
  };
  await press102('để chào Hữu Phước', () => window.__punchFace.getWorld3D().neighbours.met);
  await press102('giúp Hữu Phước', () => window.__punchFace.getWorld3D().neighbours.job?.kind === 'cat');
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); const j = w.neighbours.job; Object.assign(w.player, { x: j.x, y: 0, z: j.z }); });
  await page.waitForFunction(() => window.__punchFace.getWorld3D().neighbours.job.stage === 'back', null, { timeout: 180000 });
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); const { npc } = w.neighbours.job; Object.assign(w.player, { x: npc.x + 1.4, y: 0, z: npc.z }); });
  await press102('để đưa cho Hữu Phước', () => window.__punchFace.getWorld3D().neighbours.book.total === 1);
  const hood102 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const N = w.neighbours;
    const run = (n) => { for (let i = 0; i < n; i++) w._step(1 / 30); };
    const out = { paid: w.cash > window.__hood.cash, hearts: N.hearts(N.list[1]), ring: N.ring, soon: w.elapsed - window.__hood.t < 300, saved: JSON.parse(localStorage.getItem('punch-face:w3d-neighbours')).total };
    // The ride: they get in when the car stops, get out when the driver leaves, and pay at the door.
    const n = N.list.find((q) => q.resident.id === 'ngoc-han');
    const car = w.cars.find((c) => c.id === 'pink-sports');
    const home = { x: car.x, y: car.y, z: car.z, yaw: car.yaw, speed: 0 };
    N.job = { npc: n, kind: 'ride', stage: 'go', x: n.x, z: n.z };
    n.held = true;
    w.toggleVehicle(car);
    Object.assign(car, { x: n.x + 3, y: 0, z: n.z + 3, speed: 0 });
    run(4);
    out.inside = [n.seatedCarId, car.npcPassengers.length, N.job.stage];
    w.toggleVehicle();
    run(2);
    out.left = [n.seatedCarId, car.npcPassengers.length, N.job.stage, n.held];
    w.toggleVehicle(car);
    Object.assign(car, { x: n.x + 3, y: 0, z: n.z + 3, speed: 0 });
    run(4);
    Object.assign(car, { x: N.job.x, z: N.job.z, speed: 0 });
    run(4);
    out.there = [N.job, n.seatedCarId, car.npcPassengers.length, N.book.total];
    if (w.inCar) w.toggleVehicle();
    Object.assign(car, home);
    const phase = w.timePhase;
    out.crowd = N.list.length;
    // V_103: at their place they do their hobby, with their things in front of them, and stop when you come close.
    const cook = N.list.find((q) => q.resident.id === 'bich-lien');
    w.timePhase = 0.2;
    Object.assign(cook, { x: 32, z: 122.8, waitT: 0 });
    Object.assign(w.player, { x: 32, y: 0, z: 106 });
    w._snapCamera();
    run(12);
    w.timePhase = 0.2;
    run(12);
    const arm = cook.mesh.armR.rotation.x;
    out.hobby = [cook.busy, cook.prop.visible, arm < -0.8];
    w.player.z = 118;
    run(6);
    out.hobby.push(cook.busy);
    N.find('kim-chi');
    out.pin = Boolean(w.pin);
    w.setPin(null);
    w.timePhase = phase;
    Object.assign(w.player, window.__hood.at);
    w._snapCamera();
    w.cash = window.__hood.cash;
    w._emitHud();
    out.shaders = w.renderer.info.programs.length - window.__hood.shaders;
    return out;
  });
  assert.deepEqual(hood102, { paid: true, hearts: 1, ring: null, soon: true, saved: 1, inside: ['pink-sports', 1, 'ride'], left: [null, 0, 'go', true], there: [null, null, 0, 2], crowd: 12, hobby: [true, true, true, false], pin: true, shaders: 0 }, 'v102: the neighbours');

  // V_104: all four stories from the first word to an ending, through the city's own hooks: F, a car, a fish, a bowl.
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const n = w.neighbours.list.find((q) => q.resident.id === 'thao-my');
    window.__tale = { at: { ...w.player }, cash: w.cash, phase: w.timePhase, shaders: w.renderer.info.programs.length };
    w.neighbours.met = n;
    Object.assign(w.player, { x: n.x + 1.4, y: 0, z: n.z });
  });
  await press102('nghe Thảo My kể: Con mèo sáu tên', () => window.__punchFace.getWorld3D().stories.open);
  for (let i = 0; i < 2; i++) {
    await page.waitForTimeout(400);
    await page.keyboard.press('f');
  }
  await page.waitForFunction(() => document.querySelectorAll('#w3d-story-acts [data-pick]').length === 2, null, { timeout: 20000 });
  await page.waitForTimeout(400);
  await page.keyboard.press('f'); // F alone never picks an answer
  assert.equal(await page.evaluate(() => window.__punchFace.getWorld3D().stories.open), true, 'v104: a question waits for an answer');
  await page.keyboard.press('1');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().stories.book.on === 'meo', null, { timeout: 20000 });
  await page.waitForFunction(() => document.getElementById('w3d-fare-chip').textContent.includes('Hỏi Hồng Nhung'), null, { timeout: 20000 });
  const tales104 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const T = w.stories;
    const run = (k) => { for (let i = 0; i < k; i++) w._step(1 / 30); };
    const by = (id) => w.neighbours.list.find((q) => q.resident.id === id);
    const buttons = () => [...document.querySelectorAll('#w3d-story-acts button')];
    const car = w.cars.find((c) => c.id === 'pink-sports');
    const home = { x: car.x, y: car.y, z: car.z, yaw: car.yaw, speed: 0 };
    const seen = [];
    const steps = {
      talk(step, end) {
        const n = by(step.who);
        Object.assign(w.player, { x: n.x + 1.4, y: 0, z: n.z });
        run(8);
        w.pressAction();
        for (let i = 0; i < 9 && T.open; i++) {
          T.talk.at = 0; // no waiting for a slow finger
          const b = buttons();
          b[b.length > 1 && step.choice?.[0].end ? end : 0].click();
        }
      },
      sing(step) { steps.talk(step, 0); w.karaoke.onSing('end', 1); w.karaoke.close(); },
      dish() { Object.assign(w.player, { x: T.ringAt.x, y: 0, z: T.ringAt.z }); run(8); },
      find() { steps.dish(); seen.push(['cat', T.cat.visible]); },
      photo(step) { T.tell('photo', [step.place]); },
      fish() { w._fishDone({ ok: true, event: 'caught', fish: { id: 'nothing', emoji: '🐟', name: 'cá' }, reward: 0, sizeCm: 10 }); },
      cook(step) { w.kitchen.place = { id: step.place }; w.kitchen._served({ order: { guest: '🐱' }, points: 1 }); },
      ride(step) {
        const n = by(step.who);
        w.toggleVehicle(car);
        Object.assign(car, { x: n.x + 3, y: 0, z: n.z + 3, speed: 0 });
        run(8);
        const sat = n.seatedCarId;
        Object.assign(car, { x: T.ringAt.x, z: T.ringAt.z, speed: 0 });
        run(8);
        w.toggleVehicle();
        Object.assign(car, home);
        run(120);
        seen.push(['ride', sat, n.seatedCarId, n.held, Math.round(Math.hypot(n.x - T.ringAt.x, n.z - T.ringAt.z)) < 6]);
      },
    };
    const story = (id, end) => {
      if (T.book.on !== id) T.start(id);
      for (let i = 0; i < 20 && T.book.on === id; i++) {
        const at = T.book.runs.get(id).step;
        const step = T.constructor.STEPS(id)[at];
        steps[step.do](step, end);
      }
      return T.book.on === id ? `stuck at ${T.book.runs.get(id).step}` : T.book.ends.get(id).join('');
    };
    const out = { ends: [story('meo', 1), story('pho', 0), story('nha', 0), story('hat', 0)], seen, held: w.neighbours.list.some((n) => n.held || n.errand) };
    out.saved = JSON.parse(localStorage.getItem('punch-face:w3d-stories')).ends;
    // What stays: it stands there, F does something, and nobody walks through it.
    out.places = T.props.filter((p) => T._stands(p)).map((p) => {
      Object.assign(w.player, { x: p.x + 0.4, y: 0, z: p.z });
      run(10);
      const d = Math.hypot(w.player.x - p.x, w.player.z - p.z);
      const h = w.stories.hud();
      return [p.e.id, p.mesh.visible, d >= p.r - 0.01, h?.name === p.e.name && T.act()].join(' ');
    });
    out.tree = T.tree.mesh.visible || T._stands(T.tree);
    // The singer sings at the stage in the evening, once for a visit, and stops when you leave.
    Object.assign(w.player, { x: 300, y: 0, z: -60 });
    for (let i = 0; i < 30; i++) { w.timePhase = 0.6; w._step(1 / 20); }
    Object.assign(w.player, { x: 119, y: 0, z: -163 });
    for (let i = 0; i < 12; i++) { w.timePhase = 0.6; w._step(1 / 20); }
    out.song = [Boolean(T.song)];
    w.player.z = -100;
    run(2);
    out.song.push(Boolean(T.song));
    w._draw(w.camera);
    out.shaders = w.renderer.info.programs.length - window.__tale.shaders;
    w.timePhase = window.__tale.phase;
    Object.assign(w.player, window.__tale.at);
    w.cash = window.__tale.cash;
    w._snapCamera();
    w._emitHud();
    return out;
  });
  assert.deepEqual(tales104, {
    ends: ['b', 'a', 'a', 'a'], seen: [['cat', true], ['ride', 'pink-sports', null, true, true], ['ride', 'pink-sports', null, true, true]], held: false,
    saved: { meo: ['b'], pho: ['a'], nha: ['a'], hat: ['a'] },
    places: ['pho-a true true true', 'nha-a true true true', 'hat-a true true true', 'meo-b true true true'], tree: true, song: [true, false], shaders: 0,
  }, 'v104: every story ends and leaves its place');

  // V_31: a dead player boards nothing, respawn leaves the car, burning stops in a safe car,
  // the prize video pauses the player, and one frame that throws does not freeze the world.
  const nextToCar31 = () => page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    if (w.inCar || w.ridingCar) w.toggleVehicle();
    const car = w.cars.find((c) => c.id === 'icecream');
    w.player.x = car.x + Math.cos(car.yaw) * 2.5; w.player.z = car.z - Math.sin(car.yaw) * 2.5; w.player.y = car.y || 0;
  });
  await nextToCar31();
  const boardDead31 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.combat._playerDie();
    w.toggleVehicle();
    const room = w.boardScenicRide();
    return { car: !!w.inCar, ride: room !== false };
  });
  assert.deepEqual(boardDead31, { car: false, ride: false }, 'V_31: a dead player cannot board a car or a ride');
  await page.waitForFunction(() => !window.__punchFace.getWorld3D().combat.dead, null, { steps: TURBO, timeout: 180000 });
  await nextToCar31();
  assert.ok(await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.toggleVehicle(); const ok = !!w.inCar; w.combat._playerDie(); return ok; }), 'V_31: boarded before dying');
  await page.waitForFunction(() => !window.__punchFace.getWorld3D().combat.dead, null, { steps: TURBO, timeout: 180000 });
  const resp31 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { SPAWN_POINT } = await import('./js/world3d-combat-logic.js?v=137');
    return { inCar: !!w.inCar, d: Math.hypot(w.player.x - SPAWN_POINT.x, w.player.z - SPAWN_POINT.z) };
  });
  assert.ok(!resp31.inCar && resp31.d < 3, `V_31: respawn leaves the car and lands at the spawn point ${JSON.stringify(resp31)}`);
  await nextToCar31();
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.toggleVehicle();
    w.combat.f = { ...w.combat.f, hp: 6, burn: 3, bleed: 5 };
  });
  await page.waitForFunction(() => { const f = window.__punchFace.getWorld3D().combat.f; return f.burn === 0 && f.bleed === 0; }, null, { timeout: 20000 });
  const burn31 = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); const r = { dead: w.combat.dead, hp: w.combat.f.hp, inCar: !!w.inCar }; if (w.inCar) w.toggleVehicle(); return r; });
  assert.ok(!burn31.dead && burn31.hp >= 6 && burn31.inCar, `V_31: burning and bleeding stop in a safe car ${JSON.stringify(burn31)}`);
  const cine31 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.keys.add('w');
    w.setCinemaOpen(true);
    const hp = w.combat.f.hp;
    w.combat.damagePlayer(40);
    const r = { keys: w.keys.size, blocked: w.combat.blocked, hurt: w.combat.f.hp < hp };
    w.setCinemaOpen(false);
    r.after = w.combat.blocked;
    return r;
  });
  assert.deepEqual(cine31, { keys: 0, blocked: true, hurt: false, after: false }, 'V_31: the prize video drops held keys and keeps the player safe');
  const t31 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const orig = w._step;
    w._step = function stepOnceBroken() { w._step = orig; throw new Error('V_31 test frame error'); };
    return w.elapsed;
  });
  await page.waitForFunction((t) => window.__punchFace.getWorld3D().elapsed > t + 0.2, t31, { timeout: 20000 });
  const frameErrIdx = consoleErrors.findIndex((e) => e.includes('World3D frame error'));
  assert.ok(frameErrIdx >= 0, 'V_31: the broken frame was logged');
  consoleErrors.splice(frameErrIdx, 1);
  // pooled fx: 40 tracers and 60 puffs reuse their meshes instead of making new ones
  const pool31 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const c = w.combat;
    const p = { x: w.player.x, y: 1, z: w.player.z };
    for (let i = 0; i < 40; i++) c._tracer(p, { x: p.x + 5, y: 1, z: p.z }, '#ffe9a3');
    c._stepFx(1);
    const lines1 = c.group.children.length;
    for (let i = 0; i < 40; i++) c._tracer(p, { x: p.x + 5, y: 1, z: p.z }, '#ffe9a3');
    c._stepFx(1);
    const lines2 = c.group.children.length;
    const puffMeshes = () => new Set([...w.vfxPuffs, ...(w._puffPool || [])].map((it) => it.mesh)).size;
    for (let i = 0; i < 60; i++) w._spawnPuff(p.x, 1, p.z);
    const puffs1 = puffMeshes();
    for (const it of w.vfxPuffs) it.age = 9;
    w._step(1 / 30);
    for (let i = 0; i < 60; i++) w._spawnPuff(p.x, 1, p.z);
    return { lines1, lines2, puffs1, puffs2: puffMeshes(), live: w.vfxPuffs.length };
  });
  assert.ok(pool31.lines2 === pool31.lines1 && pool31.puffs1 <= 36 && pool31.puffs2 === pool31.puffs1 && pool31.live <= 36, `V_31: tracers and puffs reuse a pool ${JSON.stringify(pool31)}`);

  // V_39: shaders are linked before play (no new program while driving across town), shots knock
  // the camera only for the draw, and the car's wheel eases in instead of snapping to full lock.
  const feel39 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const raf = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    const home = { x: w.player.x, z: w.player.z };
    const before = w.renderer.info.programs.length;
    // V_40: name whatever links a program mid-play, so a failure says which object and material to
    // warm, not just a count: diff the program list, then find the materials now using a new program.
    const keys0 = new Set(w.renderer.info.programs.map((q) => q.cacheKey));
    for (let x = -300; x <= 300; x += 60) for (let z = -300; z <= 300; z += 100) { w.player.x = x; w.player.z = z; await raf(); }
    w.player.x = home.x; w.player.z = home.z;
    await raf(); await raf();
    const after = w.renderer.info.programs.length;
    const added = new Set(w.renderer.info.programs.filter((q) => !keys0.has(q.cacheKey)).map((q) => q.cacheKey));
    const built = [];
    if (added.size) w.scene.traverse((o) => {
      for (const m of [o.material].flat()) {
        if (!m || !added.has(w.renderer.properties.get(m)?.currentProgram?.cacheKey)) continue;
        const path = [];
        for (let q = o; q && path.length < 5; q = q.parent) path.push(q.name || q.type);
        built.push(`${m.type}${m.name ? ` "${m.name}"` : ''} on ${path.join(' < ')}${o.isInstancedMesh ? ` (instanced, colors ${Boolean(o.instanceColor)})` : ''}`
          + ` [map ${Boolean(m.map)}, transparent ${m.transparent}, vertexColors ${m.vertexColors}, side ${m.side}, fog ${m.fog}, alphaTest ${m.alphaTest}, color ${m.color?.getHexString?.()}, geo ${o.geometry?.type} ${o.geometry?.attributes?.position?.count}, root ${path.at(-2)} ${Object.keys(o.parent?.parent?.userData || {}).slice(0, 6).join('/')}]`);
      }
    });
    // Which shader parameters set the new program apart from the closest program warmed at start.
    for (const k of [...added].slice(0, 1)) {
      const a = k.split(',');
      let best = null;
      for (const old of keys0) { const b = old.split(','); if (b.length !== a.length) continue; const d = a.map((v, i) => (v === b[i] ? null : `${i}:${b[i]}->${v}`)).filter(Boolean); if (!best || d.length < best.length) best = d; }
      built.push(`differs from closest warmed program at ${JSON.stringify(best)}`);
    }
    w._trauma = 0;
    const { WEAPON_BY_ID } = await import('/js/world3d-combat-logic.js?v=137');
    w.combat._shoot(WEAPON_BY_ID['pocket-pistol'], 1);
    const trauma = w._trauma;
    const camBefore = w.camera.position.clone();
    w._render();
    const camMoved = w.camera.position.distanceTo(camBefore);
    w._trauma = 0;
    const car = w.cars.filter((c) => !c.remoteDriverId && c.kind === 'car').sort((a, b) => Math.hypot(a.x - w.player.x, a.z - w.player.z) - Math.hypot(b.x - w.player.x, b.z - w.player.z))[0];
    w.player.x = car.x + 2; w.player.z = car.z;
    w.toggleVehicle();
    const inCar = !!w.inCar;
    w.keys.add('a');
    w._step(1 / 60);
    const steer1 = w._steer;
    for (let i = 0; i < 20; i++) w._step(1 / 60);
    const steer20 = w._steer;
    w.keys.delete('a');
    w.toggleVehicle();
    return { warmed: w._shadersWarmed, before, after, built: [...new Set(built)].slice(0, 6), trauma, camMoved, inCar, steer1, steer20 };
  });
  assert.ok(feel39.warmed && feel39.after === feel39.before, `V_39: no shader links mid-play ${JSON.stringify(feel39)}`);
  assert.ok(feel39.trauma > 0 && feel39.camMoved < 1e-9, `V_39: a shot shakes the view for the draw only ${JSON.stringify(feel39)}`);
  assert.ok(feel39.inCar && feel39.steer1 > 0 && feel39.steer1 < 0.2 && Math.abs(feel39.steer20) === 1, `V_39: the wheel eases to full lock ${JSON.stringify(feel39)}`);

  // V_25: status rows (10 hearts, 10 vests, 10 bolts, no food), the 6-slot hotbar (click and keys),
  // stamina (sprint drains, locked at 0 until 30%), and the armor seller at the gym with a perk and a worn vest.
  const rows25 = await page.evaluate(() => ({ hearts: document.querySelectorAll('#w3d-hearts .st-ico').length, vests: document.querySelectorAll('#w3d-vests .st-ico').length, bolts: document.querySelectorAll('#w3d-bolts .st-ico').length, slots: document.querySelectorAll('#w3d-hotbar .hb-slot').length, food: !!document.querySelector('[id*="food"], [class*="hunger"]') }));
  assert.deepEqual(rows25, { hearts: 10, vests: 10, bolts: 10, slots: 6, food: false }, 'Minecraft-style rows and a 6-slot hotbar, no food');
  await page.click('#w3d-hotbar .hb-slot[data-key="3"]');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat.lo.active === 'melee', null, { timeout: 20000 });
  await page.keyboard.press('2');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat.lo.active === 'backup', null, { timeout: 20000 });
  // V_27: an empty slot means empty hands (no gun model, the mouse does not attack).
  // With all 6 slots full (the armory runs above), picking the held weapon again puts it away.
  const { bareKey, bareWasEmpty } = await page.evaluate(() => { const e = document.querySelector('#w3d-hotbar .hb-slot.empty'); const b = e || document.querySelector('#w3d-hotbar .hb-slot.on'); return { bareKey: b.dataset.key, bareWasEmpty: Boolean(e) }; });
  await page.click(`#w3d-hotbar .hb-slot[data-key="${bareKey}"]`);
  await page.waitForFunction(() => { const c = window.__punchFace.getWorld3D().combat; return c.logic.handsEmpty(c.lo) && !c.gunMesh; }, null, { timeout: 20000 });
  assert.equal(await page.evaluate(() => window.__punchFace.getWorld3D().combat.hud().weaponName), 'Tay không', 'empty hands show as Tay không');
  // V_28: the HUD agrees: a weapon put away lights no slot (a picked empty slot stays lit), and the
  // attack button is marked unavailable instead of promising a hit.
  const litWant = bareWasEmpty ? [bareKey] : [];
  await page.waitForFunction((want) => { const lit = [...document.querySelectorAll('#w3d-hotbar .hb-slot[aria-pressed="true"]')].map((b) => b.dataset.key); return JSON.stringify(lit) === JSON.stringify(want) && document.getElementById('w3d-touch-attack')?.getAttribute('aria-disabled') === 'true'; }, litWant, { timeout: 20000 });
  assert.equal(await page.evaluate(() => document.querySelectorAll('#w3d-hotbar .hb-slot.on').length), litWant.length, 'lit slots match empty hands');
  await page.keyboard.press('2');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat.lo.active === 'backup', null, { timeout: 20000 });
  await page.waitForFunction(() => document.getElementById('w3d-touch-attack')?.getAttribute('aria-disabled') === 'false', null, { timeout: 20000 });
  // V_27: left held, then right pressed, then left released: the trigger lets go (it used to stay on and keep firing).
  await page.mouse.move(640, 300);
  await page.mouse.down();
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat.trigger === true, null, { timeout: 20000 });
  await page.mouse.down({ button: 'right' });
  await page.mouse.up();
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat.trigger === false, null, { timeout: 20000 });
  await page.mouse.up({ button: 'right' });
  // V_27: holding the right button and dragging turns the view, without firing or scoping.
  const yaw0 = await page.evaluate(() => window.__punchFace.getWorld3D().cameraYaw);
  await page.mouse.move(600, 300);
  await page.mouse.down({ button: 'right' });
  for (let i = 1; i <= 8; i++) await page.mouse.move(600 + i * 20, 300);
  const rdrag = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { trigger: w.combat.trigger, scoped: w.combat.scoped }; });
  await page.mouse.up({ button: 'right' });
  const yaw1 = await page.evaluate(() => window.__punchFace.getWorld3D().cameraYaw);
  assert.ok(Math.abs(yaw1 - yaw0) > 0.2, `right drag turns the view (${yaw0} -> ${yaw1})`);
  assert.deepEqual(rdrag, { trigger: false, scoped: false }, 'right drag neither fires nor scopes');
  assert.equal(await page.evaluate(() => window.__punchFace.getWorld3D().combat.scoped), false, 'releasing a right drag does not scope');
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 14; w.combat.st = { ...w.combat.st, v: w.combat.st.max, exhausted: false }; });
  await page.mouse.click(640, 300);
  await page.keyboard.down('w'); await page.keyboard.down('Shift');
  await page.waitForFunction(() => { const c = window.__punchFace.getWorld3D().combat; return c.st.v < c.st.max - 5; }, null, { timeout: 180000 });
  await page.keyboard.up('Shift'); await page.keyboard.up('w');
  const locked = await page.evaluate(() => { const c = window.__punchFace.getWorld3D().combat; c.st = { ...c.st, v: 0.5, exhausted: false, idle: 0 }; c.stepStamina(0.1, { sprinting: true }); return { canSprint: c.canSprint, exhausted: c.st.exhausted }; });
  assert.deepEqual(locked, { canSprint: false, exhausted: true }, 'at 0 stamina you cannot sprint');
  await page.waitForFunction(() => window.__punchFace.getWorld3D().combat.canSprint, null, { steps: TURBO, timeout: 180000 });
  const armor25 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const v = w.combat.vendors.find((x) => x.kind === 'armor');
    w.cash = 5000; w.player.x = v.x + 1; w.player.z = v.z + 1;
    const it = w.combat.vendorInteraction();
    const ok = w.buyShopItem(it.buildingId, 'armor:dragon-scale');
    return { near: w.combat.nearVendor()?.kind, ok, worn: w.combat.gear.worn, maxHp: w.combat.f.maxHp, armor: w.combat.f.armor, cash: w.cash };
  });
  assert.deepEqual(armor25, { near: 'armor', ok: true, worn: 'dragon-scale', maxHp: 230, armor: 80, cash: 2000 }, 'the gym kiosk sells armor with perks');
  await page.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return w.combat.vestMesh?.parent === w.playerMesh.torso; }, null, { timeout: 20000 });

  // V_26: a real pistol shot dents a car; at 0 it burns, explodes 4 s later (6 m blast hurts the
  // NPC beside it), stays charcoal (lights keep their own materials), and respawns at home with
  // nobody near. A car knocks a bench flying (it stops blocking) and it comes back. Police cars
  // shoot at 3 stars, and shots at a player in a car hit the car.
  const shot26 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    // V_60: earlier fights can leave stars, and chasing police now hold a ring 10 m round the player,
    // right on the line to a car 9 m away: clear the stars so no police car takes these shots.
    w.wanted = { stars: 0, timer: 0 };
    const car = w.cars.find((c) => !c.ai && c.kind === 'car' && !c.police && (c.y || 0) < 0.5);
    window.__car26 = car;
    // V_88: a police car that stopped here after an earlier fight took them too.
    for (const c of w.cars) if (c.police && Math.hypot(c.x - car.x, c.z - car.z) < 40) { c.x += 80; c.speed = 0; }
    for (const n of w.npcs) if (Math.hypot(n.x - car.x, n.z - car.z) < 40) { n.x += 80; n.homeX = (n.homeX || 0) + 80; }
    w.combat.lo = { ...w.combat.lo, owned: [...new Set([...w.combat.lo.owned, 'pocket-pistol'])] };
    w.combat.equip('pocket-pistol');
    // V_78: from the front of the car. Behind it runs a bike lane, and a passing scooter took the one shot.
    window.__aim26 = car.yaw + Math.PI;
    w.player.x = car.x + Math.sin(car.yaw) * 9; w.player.z = car.z + Math.cos(car.yaw) * 9; w.player.y = car.y || 0;
    w.player.yaw = window.__aim26; w.cameraYaw = car.yaw; w._snapCamera();
    return { max: car.wk.max, props: w.wrecks.props.length };
  });
  assert.ok(shot26.props > 50, `smashable props registered (${shot26.props})`);
  await page.waitForFunction(() => { const w = window.__punchFace.getWorld3D(); return Math.cos(w.combat._aimYaw() - window.__aim26) > 0.98; }, null, { timeout: 20000 });
  // One shot in 40 hits a car or a scooter that drives by, so the trigger is pulled again until the parked car is hit.
  await page.waitForFunction(() => {
    const { combat } = window.__punchFace.getWorld3D();
    if (window.__car26.wk.hp < window.__car26.wk.max) return true;
    combat.setTrigger(false);
    combat.setTrigger(true);
    return false;
  }, null, { steps: TURBO, timeout: 180000 }).catch(async (e) => {
    console.log('V_26 shot diag', JSON.stringify(await page.evaluate(() => {
      const w = window.__punchFace.getWorld3D(); const c = window.__car26;
      return { stars: w.wanted?.stars, shots: w.combat.stats?.shots, near: w.cars.filter((o) => o !== c && Math.hypot(o.x - w.player.x, o.z - w.player.z) < 14).map((o) => `${o.id}${o.chaseId ? ' chasing' : ''}`), hp: c.wk.hp, at: [w.player.x, w.player.y, w.player.z].map(Math.round), car: [c.x, c.y, c.z, c.yaw].map((v) => Number(v.toFixed(1))), aim: w.combat._aimYaw(), trigger: w.combat.trigger, blocked: w.combat.blocked, lo: w.combat.lo, people: w.npcs.filter((n) => Math.hypot(n.x - w.player.x, n.z - w.player.z) < 10).map((n) => [Math.round(n.x), Math.round(n.z), n.dead]) };
    })));
    throw e;
  });
  await page.evaluate(() => window.__punchFace.getWorld3D().combat.setTrigger(false));
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const car = window.__car26;
    const npc = w.npcs.find((n) => !n.dead && n.cs && !n.seatedCarId);
    window.__npc26 = npc; npc.x = car.x + 2.5; npc.z = car.z; npc.y = 0;
    w.wrecks.damageCar(car, 999, { byPlayer: true });
    // V_40: skip the 4 s fuse (80 frames at the 0.05 s clamp: over 90 s on CI runners), as wreckT does below.
    car.wk = { ...car.wk, fuse: 0.05 };
  });
  await page.waitForFunction(() => window.__car26.wk.state === 'wreck', null, { steps: TURBO, timeout: 180000 });
  await page.waitForTimeout(300);
  const boom26 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const car = window.__car26;
    const body = [...car.wkMats.keys()][0];
    return { booms: w.wrecks.stats.booms, npcDead: Boolean(window.__npc26.dead), charcoal: body.material.color.getHexString() };
  });
  assert.equal(boom26.booms, 1, 'the car exploded once');
  assert.equal(boom26.npcDead, true, 'the blast killed the NPC beside it');
  assert.equal(boom26.charcoal, '2d2926', 'the wreck stays charcoal (the taillight code no longer repaints it)');
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); const car = window.__car26; car.wk = { ...car.wk, wreckT: 31 }; w.player.x = car.x + 60; w._snapCamera(); });
  await page.waitForFunction(() => window.__car26.wk.state === 'ok' && !window.__car26.wkMats, null, { steps: TURBO, timeout: 180000 });
  const prop26 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const pr = w.wrecks.props.find((q) => q.kind === 'bench');
    window.__prop26 = pr;
    const car = w.cars.find((c) => !c.ai && c.kind === 'car' && !c.police && c !== window.__car26 && (c.y || 0) < 0.5);
    w.player.x = car.x + 1; w.player.z = car.z; w.player.y = 0;
    w.toggleVehicle();
    car.x = pr.st.x - 6; car.z = pr.st.z; car.yaw = Math.PI / 2; car.speed = 18;
    return { inCar: w.inCar === car };
  });
  assert.equal(prop26.inCar, true, 'in a car for the prop check');
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__prop26.st.down, null, { steps: TURBO, timeout: 180000 });
  await page.keyboard.up('w');
  const propHit26 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const pr = window.__prop26;
    return { itemDown: pr.item.down, kind: pr.kind };
  });
  assert.equal(propHit26.itemDown, true, 'the knocked bench stops blocking');
  const carHit26 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const car = w.inCar;
    const hp = car.wk.hp; const php = w.combat.f.hp;
    w.combat.damagePlayer(20);
    return { carLost: hp - car.wk.hp, playerLost: php - w.combat.f.hp };
  });
  assert.deepEqual(carHit26, { carLost: 16, playerLost: 0 }, 'shots at a player in a car hit the car');
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.toggleVehicle(); window.__prop26.st = { ...window.__prop26.st, t: 61 }; w.player.x += 80; w._snapCamera(); });
  await page.waitForFunction(() => !window.__prop26.st.down && !window.__prop26.item.down, null, { steps: TURBO, timeout: 180000 });
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const pc = w.cars.find((c) => c.police && c.ai && c.npcDriver);
    w.player.x = pc.x + 12; w.player.z = pc.z; w.player.y = 0; w._snapCamera();
    w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp };
    for (let i = 0; i < 3; i++) w._triggerWanted();
  });
  await page.waitForFunction(() => window.__punchFace.getWorld3D().wrecks.stats.policeShots > 0, null, { steps: TURBO, timeout: 180000 });
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.wanted = { ...w.wanted, stars: 0 }; w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp }; w.player.x = 0; w.player.z = 14; });

  // V_59: stealing a car someone drives is 1 star, a police car 2, a parked street car none.
  const v59theft = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    if (w.inCar) w.toggleVehicle();
    const take = (car) => {
      w.wanted = { stars: 0, timer: 0 };
      w.player.x = car.x; w.player.z = car.z; w.player.y = car.y || 0; w.player.vy = 0;
      w.toggleVehicle();
      const r = { inCar: w.inCar === car, stars: w.wanted.stars };
      if (w.inCar) w.toggleVehicle();
      return r;
    };
    const ok = (c) => c.wk?.state === 'ok' && !c.seatsState.some((s) => s != null);
    const driven = w.cars.find((c) => c.kind === 'car' && c.ai && c.npcDriver && !c.police && ok(c));
    const parked = w.cars.find((c) => c.kind === 'car' && !c.ai && !c.npcDriver && !c.police && !c.station && ok(c));
    const out = { driven: take(driven), parked: take(parked) };
    const pc = w.cars.find((c) => c.police && !c.policeHeli && !c.ai && ok(c)) || w.cars.find((c) => c.police && !c.policeHeli && ok(c));
    w.wanted = { stars: 0, timer: 0 };
    w.player.x = pc.x; w.player.z = pc.z; w.player.y = pc.y || 0;
    w.toggleVehicle();
    out.police = { inCar: w.inCar === pc, stars: w.wanted.stars };
    // In the stolen police car at 1 star, next to a patrol car: they shoot the car.
    const patrol = w.cars.find((c) => c.police && c.ai && c.npcDriver && c !== pc);
    pc.x = patrol.x + 10; pc.z = patrol.z; pc.speed = 0;
    w.wanted = { stars: 1, timer: 999 };
    w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp };
    window.__v59 = { pc, hits: w.wrecks.stats.policeHits, hp: pc.wk.hp, php: w.combat.f.hp };
    return out;
  });
  assert.deepEqual(v59theft.driven, { inCar: true, stars: 1 }, `V_59: a driven car is 1 star (${JSON.stringify(v59theft)})`);
  assert.deepEqual(v59theft.parked, { inCar: true, stars: 0 }, `V_59: a parked street car is none (${JSON.stringify(v59theft)})`);
  assert.deepEqual(v59theft.police, { inCar: true, stars: 2 }, `V_59: a police car is 2 (${JSON.stringify(v59theft)})`);
  await page.waitForFunction(() => {
    const w = window.__punchFace.getWorld3D();
    w.wanted = { stars: 1, timer: 999 };
    return w.wrecks.stats.policeHits > window.__v59.hits;
  }, null, { steps: TURBO, timeout: 180000 });
  const v59fire = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const s = window.__v59;
    const r = { carLost: s.hp - s.pc.wk.hp, playerLost: s.php - w.combat.f.hp, inCar: w.inCar === s.pc };
    if (w.inCar) w.toggleVehicle();
    return r;
  });
  assert.ok(v59fire.carLost > 0 && v59fire.playerLost === 0, `V_59: at 1 star the police shoot the stolen car, not the driver (${JSON.stringify(v59fire)})`);
  // 4 stars: every station car joins the chase and the helicopter takes off and fires.
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.player.x = 60; w.player.z = -56; w.player.y = 0; w._snapCamera();
    window.__v59.heliShots = w.wrecks.stats.heliShots;
  });
  await page.waitForFunction(() => {
    const w = window.__punchFace.getWorld3D();
    w.wanted = { stars: 4, timer: 999 };
    w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp };
    const heli = w.cars.find((c) => c.policeHeli);
    return heli.heliChase && heli.y > heli.wkHome.y + 3 && w.wrecks.stats.heliShots > window.__v59.heliShots;
  }, null, { steps: TURBO, timeout: 180000 });
  const v59up = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const heli = w.cars.find((c) => c.policeHeli);
    return { sent: w.cars.filter((c) => c.dispatched && c.ai && c.npcDriver).length, pilot: Boolean(heli.npcDriver), y: +heli.y.toFixed(1) };
  });
  assert.ok(v59up.sent >= 3 && v59up.pilot, `V_59: station cars sent out and the helicopter has a pilot (${JSON.stringify(v59up)})`);
  // Stars gone: the helicopter flies home and lands on its pad.
  await page.waitForFunction(() => {
    const w = window.__punchFace.getWorld3D();
    w.wanted = { stars: 0, timer: 0 };
    w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp };
    const heli = w.cars.find((c) => c.policeHeli);
    return !heli.heliChase && !heli.npcDriver && Math.abs(heli.y - heli.wkHome.y) < 0.2;
  }, null, { steps: TURBO, timeout: 180000 });
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 0; w.player.z = 14; w._snapCamera(); });
  // V_60: a second helicopter joins at 5 stars and circles opposite the first; at 4 it stays home.
  const v60heli4 = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); const h2 = w.cars.find((c) => c.policeHeli && c.heliRank === 1); return { chase: Boolean(h2.heliChase), y: +(h2.y - h2.wkHome.y).toFixed(2) }; });
  assert.deepEqual(v60heli4, { chase: false, y: 0 }, `V_60: the second helicopter stayed home at 4 stars (${JSON.stringify(v60heli4)})`);
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.player.x = 60; w.player.z = -56; w.player.y = 0; w._snapCamera(); });
  await waitGameState(page, () => {
    const w = window.__punchFace.getWorld3D();
    w.wanted = { stars: 5, timer: 999 };
    w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp };
    const hs = w.cars.filter((c) => c.policeHeli);
    if (!hs.every((h) => h.heliChase && h.y > h.wkHome.y + 3)) return false;
    // both near the player, on opposite sides
    const d = hs.map((h) => Math.hypot(h.x - w.player.x, h.z - w.player.z));
    return d.every((x) => x < 22) && Math.hypot(hs[0].x - hs[1].x, hs[0].z - hs[1].z) > 24;
  });
  await waitGameState(page, () => {
    const w = window.__punchFace.getWorld3D();
    w.wanted = { stars: 0, timer: 0 };
    w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp };
    // Both stop chasing (the full landing of the lead is V_59's check; the second's roof spot is a unit test,
    // since flying home and landing costs minutes of CI time at under 1 fps).
    return w.cars.filter((c) => c.policeHeli).every((h) => !h.heliChase);
  });
  // V_60 (owner: chasing cars piled up and got stuck in buildings, driving straight at the player):
  // sit in a car on the road by the university, 4 stars, and watch the chase for 15 game seconds.
  await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    if (w.inCar) w.toggleVehicle();
    // V_61: the chase starts from a known police layout: every police car back home (earlier sections left them
    // wherever traffic took them; before V_61 stuck cars sat near here and counted as arrivals).
    // V_133: the cars stolen above too. They stood in their lane wherever the theft had stopped them; now and then that was
    // the street of this chase, and then everybody had to go around it one by one (up to 90 s, three red runs in CI).
    for (const c of w.cars) if ((c.police || !c.ai) && c.wkHome && ['car', 'bike'].includes(c.kind) && !c.policeHeli && c !== w.inCar) w.wrecks._respawn(c);
    const car = w.cars.find((c) => c.kind === 'car' && !c.ai && !c.police && !c.station && c.wk?.state === 'ok' && !c.seatsState.some((x) => x != null));
    car.x = 30; car.z = 108; car.y = 0; car.yaw = Math.PI / 2; car.speed = 0;
    w.player.x = car.x; w.player.z = car.z; w.player.y = 0;
    w.toggleVehicle();
    w.wanted = { stars: 4, timer: 999 };
    const rec = { t0: w.elapsed, stuck: new Map(), maxStuck: 0, minGap: Infinity, minHold: Infinity, near: new Set(), modes: {} };
    window.__v60 = { rec, car, orig: w._stepTraffic };
    w._stepTraffic = function (dt, ...rest) {
      const out = window.__v60.orig.call(this, dt, ...rest);
      const me = this.inCar || this.player;
      const chasers = this.cars.filter((c) => c.police && c.ai && c.chaseId && !c.policeHeli && c.wk?.state === 'ok');
      for (const c of chasers) {
        const d = Math.hypot(c.x - me.x, c.z - me.z);
        const slow = Math.abs(c.speed) < 1.5 && d > 14;
        const t = slow ? (rec.stuck.get(c.id) || 0) + dt : 0;
        rec.stuck.set(c.id, t);
        rec.maxStuck = Math.max(rec.maxStuck, t);
        if (d < 30) rec.near.add(c.id);
        if (c.chaseMode !== 'ram' && this.inCar) rec.minHold = Math.min(rec.minHold, d); // only a rammer touches the player's car
        rec.modes[c.chaseMode] = (rec.modes[c.chaseMode] || 0) + 1;
      }
      for (let i = 0; i < chasers.length; i++) for (let j = i + 1; j < chasers.length; j++) {
        rec.minGap = Math.min(rec.minGap, Math.hypot(chasers[i].x - chasers[j].x, chasers[i].z - chasers[j].z));
      }
      return out;
    };
  });
  // 15 game-seconds in 5 s steps: each step is a wait on game progress (180 s), so a slow CI runner
  // (under 1 fps) still finishes while a stalled game fails.
  for (let step = 5; step <= 15; step += 5) await page.waitForFunction((step) => {
    const w = window.__punchFace.getWorld3D(); const v = window.__v60;
    w.wanted = { stars: 4, timer: 999 };
    w.combat.f = { ...w.combat.f, hp: w.combat.f.maxHp };
    if (v.car.wk) v.car.wk = { ...v.car.wk, hp: v.car.wk.max, state: 'ok', fuse: 0 };
    return w.elapsed - v.rec.t0 >= step;
  }, step, { steps: TURBO, timeout: 180000 });
  const v60chase = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const v = window.__v60;
    w._stepTraffic = v.orig;
    const r = { maxStuck: +v.rec.maxStuck.toFixed(2), minGap: +v.rec.minGap.toFixed(2), minHold: +v.rec.minHold.toFixed(2), near: v.rec.near.size, modes: v.rec.modes, carHp: v.car.wk?.hp };
    // V_61: the chase ends; the chasers drive home along the roads (the player's car goes off the lane, out of their way).
    v.was = w.cars.filter((c) => c.police && c.ai && c.chaseId && !c.policeHeli).map((c) => c.id);
    w.wanted = { stars: 0, timer: 0 };
    if (w.inCar) w.toggleVehicle();
    v.car.x = 60; v.car.z = 80; v.car.speed = 0;
    w.player.x = 60; w.player.z = 84; w.player.y = 0;
    v.t1 = w.elapsed;
    return r;
  });
  // V_61 (owner: after a chase the police cars stayed stuck): 25 game-seconds later every former chaser is back in traffic.
  for (let step = 5; step <= 25; step += 5) await page.waitForFunction((step) => window.__punchFace.getWorld3D().elapsed - window.__v60.t1 >= step, step, { steps: TURBO, timeout: 180000 });
  const look61 = () => page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const segs = (await import('/js/world3d-city-logic.js?v=137')).roadSegments((await import('/js/world3d-logic.js?v=137')).WORLD);
    const roadD = (x, z) => Math.min(...segs.map((g) => (g.axis === 'x'
      ? (z >= g.min && z <= g.max ? Math.abs(x - g.at) : Infinity)
      : (x >= g.min && x <= g.max ? Math.abs(z - g.at) : Infinity))));
    return window.__v60.was.map((id) => w.cars.find((c) => c.id === id)).filter((c) => c.wk?.state === 'ok' && c.ai)
      .map((c) => {
        const fx = Math.sin(c.yaw); const fz = Math.cos(c.yaw);
        const ahead = w.cars.filter((o) => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 9.5 && (o.x - c.x) * fx + (o.z - c.z) * fz > 2.2).map((o) => `${o.id} at ${o.x.toFixed(0)},${o.z.toFixed(0)} v ${(o.speed || 0).toFixed(1)} ${o.ai ? 'ai' : 'parked'} ${o.npcDriver ? 'driven' : 'empty'} ${o.wk?.state}${o._boardHold ? ' held' : ''}${o.homeRoute || o.rejoin || o.entryPt ? ' away' : ''}`);
        return { id: c.id, home: !c.homeRoute && !c.entryPt && !c.rejoin, v: +c.speed.toFixed(1), at: [Math.round(c.x), Math.round(c.z)],
          road: +roadD(c.x, c.z).toFixed(1), wall: Boolean(c.chaseHitWall), braking: Boolean(c.braking), ahead };
      });
  });
  // The owner's bug: cars pinned on a building or a sidewalk. A car waiting on the road (behind traffic) is fine.
  const lostOf61 = (list) => list.filter((c) => !c.home && Math.abs(c.v) < 2 && (c.road > 7 || c.wall));
  let v61home = await look61();
  // V_105: whoever is still out after 25 s gets one light (16 s) more: a car can queue beside its lane at a red one.
  // V_106: what really held them up in CI was a car this test had left in the lane, with the whole street behind it.
  for (let step = 30; step <= 45 && (lostOf61(v61home).length || v61home.filter((c) => c.home).length < v61home.length - 1); step += 5) {
    await page.waitForFunction((t) => window.__punchFace.getWorld3D().elapsed - window.__v60.t1 >= t, step, { steps: TURBO, timeout: 180000 });
    v61home = await look61();
  }
  const v61lost = lostOf61(v61home);
  const v61gap = Math.min(...v61home.flatMap((a, i) => v61home.slice(i + 1).map((b) => Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]))));
  assert.ok(v61home.length >= 3 && v61lost.length === 0 && v61home.filter((c) => c.home).length >= v61home.length - 1,
    `V_61: police cars are back on their lanes after the chase (${JSON.stringify(v61home)})`);
  assert.ok(v61gap >= 2, `V_61: no two police cars sit on one spot after the chase (${v61gap.toFixed(1)} m, ${JSON.stringify(v61home)})`);
  // V_106: you get out in the middle of the lane and walk off: the traffic goes around your car. People on a zebra
  // finish crossing before they dance to a boombox.
  const v106 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    w.stop();
    const dt = 1 / 30;
    const keep = { x: w.player.x, z: w.player.z };
    const calm = () => { w.wanted = { stars: 0, timer: 0 }; };
    const mine = w.cars.find((c) => c.kind === 'car' && !c.ai && !c.police && !c.station && c.wk?.state === 'ok' && !c.seatsState.some((x) => x != null));
    const was = { x: mine.x, z: mine.z, yaw: mine.yaw };
    // on the east lane of the middle road, away from the corners; you stand on the sidewalk. First that spot has to be
    // empty: a car dropped on top of another one says nothing about passing.
    Object.assign(w.player, { x: 16, z: -60, y: 0 });
    for (let t = 0; t < 40 && w.cars.some((c) => c !== mine && Math.hypot(c.x - 4, c.z + 60) < 9); t += dt) { calm(); w._step(dt); }
    Object.assign(mine, { x: 4, z: -60, y: 0, yaw: Math.PI, speed: 0 });
    const still = new Map(); const round = new Set(); let longest = 0; let closest = Infinity;
    for (let t = 0; t < 70; t += dt) {
      calm();
      w._step(dt);
      for (const c of w.cars) {
        if (!c.ai || !c.loop || c.kind === 'boat' || Math.abs(c.x - 4) > 6 || c.z < -60 || c.z > -20) { still.delete(c.id); continue; }
        const s = Math.abs(c.speed) < 0.6 ? (still.get(c.id) || 0) + dt : 0;
        still.set(c.id, s); longest = Math.max(longest, s);
        if (c.pass?.phase === 'out' && c.pass.o === mine) { round.add(c.id); closest = Math.min(closest, Math.hypot(c.x - mine.x, c.z - mine.z)); }
      }
    }
    Object.assign(mine, was);
    // a dancer: on the zebra, boombox next to it
    const npc = w.npcs.find((n) => n.walk && !n.dead && !n.seatedCarId);
    const old = { walk: npc.walk, x: npc.x, z: npc.z, crossing: npc.crossing };
    const g = w._sidewalkGraph();
    const from = g.nodes.findIndex((n) => Math.hypot(n.x, n.z) < 40 && n.edges.some((e) => e.light));
    const to = g.nodes[from].edges.find((e) => e.light);
    npc.walk = { from, to: to.to, light: to.light, t: 4, waiting: false };
    Object.assign(npc, w._walkSpot?.(npc) || { x: g.nodes[from].x + (g.nodes[to.to].x - g.nodes[from].x) * 0.2, z: g.nodes[from].z + (g.nodes[to.to].z - g.nodes[from].z) * 0.2 }, { crossing: true });
    const box = { x: npc.x, z: npc.z, inInterior: false };
    const boxes = w.activeBoomboxes;
    w.activeBoomboxes = [box];
    Object.assign(w.player, { x: npc.x + 12, z: npc.z + 12 });
    w._snapCamera();
    let left = 0;
    for (; left < 15 && npc.crossing; left += dt) { calm(); w._stepNpcs(dt); }
    w.activeBoomboxes = boxes;
    Object.assign(npc, old);
    Object.assign(w.player, keep);
    w.start();
    return { round: round.size, longest: +longest.toFixed(1), closest: +closest.toFixed(1), left: +left.toFixed(1) };
  });
  assert.ok(v106.round >= 1 && v106.longest < 20 && v106.closest > 2.2, `V_106: traffic goes around a car left in the lane (${JSON.stringify(v106)})`);
  assert.ok(v106.left < 14, `V_106: nobody stops on the zebra to dance (${JSON.stringify(v106)})`);
  // V_61: chased (3 stars and up) the doors stay shut; at 2 stars they open. The prompt says so.
  const v61door = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const b = (await import('/js/world3d-logic.js?v=137')).BUILDINGS.find((x) => x.doorEnterable);
    w.wanted = { stars: 3, timer: 999 };
    const at3 = await w.enterDoorBuilding(b);
    w.wanted = { stars: 2, timer: 999 };
    const at2 = await w.enterDoorBuilding(b);
    if (w.activeDoorBuilding) await w.exitDoorBuilding();
    w.wanted = { stars: 0, timer: 0 };
    return { at3, at2, out: !w.activeDoorBuilding };
  });
  assert.deepEqual(v61door, { at3: false, at2: true, out: true }, `V_61: doors lock from 3 stars (${JSON.stringify(v61door)})`);
  // V_61: the car key pulls an NPC driver out first (about 1.4 game-seconds), with a prompt; not at once.
  const v61board = await atDriversDoor(page, (w, car) => {
    window.__v61b = { car, t0: w.elapsed };
    w.useVehicle();
    w._emitHud();
    return { boarding: Boolean(w._boarding?.jack), inCar: Boolean(w.inCar), prompt: document.getElementById('w3d-prompt').textContent };
  });
  assert.deepEqual(v61board, { boarding: true, inCar: false, prompt: '🚗 Đang kéo tài xế ra khỏi xe…' }, `V_61: a carjack takes a moment (${JSON.stringify(v61board)})`);
  await waitGameState(page, () => { const w = window.__punchFace.getWorld3D(); return Boolean(w.inCar || !w._boarding); });
  const v61took = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D(); const b = window.__v61b;
    const r = { inCar: w.inCar?.id === b.car.id, took: +(w.elapsed - b.t0).toFixed(2), driverOut: !b.car.npcDriver };
    if (w.inCar) w.toggleVehicle();
    w.wanted = { stars: 0, timer: 0 };
    return r;
  });
  assert.ok(v61took.inCar && v61took.driverOut && v61took.took >= 1.3, `V_61: in the car after pulling the driver out (${JSON.stringify(v61took)})`);
  // V_61 (owner: the toast covered the hearts on PC): a PC toast is a notification in the bottom-right corner.
  await page.evaluate(() => window.__punchFace.getWorld3D().cb.onToast?.('🚗 Thử thông báo góc phải'));
  await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).transform === 'none', null, { timeout: 20000 });
  const v61toast = await page.evaluate(() => {
    const t = document.getElementById('toast').getBoundingClientRect();
    const h = document.getElementById('w3d-hotbar-wrap').getBoundingClientRect();
    const overlap = !(t.right <= h.left || t.left >= h.right || t.bottom <= h.top || t.top >= h.bottom);
    return { right: Math.round(innerWidth - t.right), bottom: Math.round(innerHeight - t.bottom), overlap };
  });
  assert.ok(v61toast.right >= 0 && v61toast.right < 40 && v61toast.bottom < 120 && !v61toast.overlap, `V_61: PC toast in the bottom-right, off the hotbar (${JSON.stringify(v61toast)})`);
  assert.ok(v60chase.near >= 3, `V_60: police cars reach the player along the roads (${JSON.stringify(v60chase)})`);
  assert.ok(v60chase.maxStuck < 3, `V_60: no chasing car stays stuck (${JSON.stringify(v60chase)})`);
  assert.ok(v60chase.minGap > 1.5, `V_60: chasing cars never sit inside each other (${JSON.stringify(v60chase)})`);
  assert.ok(v60chase.minHold > 3, `V_60: only a rammer touches the player's car (${JSON.stringify(v60chase)})`);
  assert.ok(v60chase.modes.route > 0 && (v60chase.modes.ram || 0) + (v60chase.modes.slot || 0) > 0, `V_60: they follow the road, then close in (${JSON.stringify(v60chase)})`);
  // V_61: three police cars far away plan their way in through the game's own chase code: each takes other roads.
  // (Set up, not watched: on a slow runner most chasers start within the direct range and never plan a route.)
  const v61roads = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    if (w.inCar) w.toggleVehicle();
    w.player.x = 30; w.player.z = 108; w.player.y = 0;
    const cops = w.cars.filter((c) => c.police && !c.policeHeli && c.kind === 'car').slice(0, 3);
    const saved = cops.map((c) => ({ c, x: c.x, z: c.z, chaseId: c.chaseId, chaseSlot: c.chaseSlot, chaseRoute: c.chaseRoute, chaseStuck: c.chaseStuck }));
    const starts = [[-150, -150], [-140, -160], [-160, -140]];
    const prevChasers = w._chasers;
    w._chasers = cops;
    cops.forEach((c, i) => { c.x = starts[i][0]; c.z = starts[i][1]; c.chaseId = 'me'; c.chaseSlot = i; c.chaseRoute = null; });
    const roads = cops.map((c) => { w._policeChaseAim(c, { id: 'me', me: true }, 0); return c.chaseRoute.edges.join(' '); });
    saved.forEach((v) => Object.assign(v.c, { x: v.x, z: v.z, chaseId: v.chaseId, chaseSlot: v.chaseSlot, chaseRoute: v.chaseRoute, chaseStuck: v.chaseStuck }));
    w._chasers = prevChasers;
    return roads;
  });
  assert.ok(v61roads.length === 3 && v61roads.every(Boolean) && new Set(v61roads.map((r) => r.split(' ')[0])).size >= 2, `V_61: chasers come in along different roads (a detour past CHASE.maxDetour keeps the shortest) (${JSON.stringify(v61roads)})`);

  // V_29: the static city is merged by area. Shadow stand-ins cast only in the shadow pass, and after
  // all of the above (driving, day/night, weather, fights, wrecks, police fire) nothing that was
  // merged has moved, hidden or swapped material behind the batcher's back.
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.setTimeMode('night'); });
  await page.waitForTimeout(400);
  await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); w.setTimeMode('auto'); });
  await page.waitForTimeout(400);
  const v29 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const r = w.renderer;
    const orig = r.renderBufferDirect;
    const n = { shadow: 0, view: 0, shadowAll: 0 };
    r.renderBufferDirect = function (cam, sc, geo, mat, obj) {
      const shadowPass = mat.isMeshDepthMaterial || mat.isMeshDistanceMaterial;
      if (shadowPass) n.shadowAll++;
      if (obj.userData.shadowProxy) n[shadowPass ? 'shadow' : 'view']++;
      return orig.apply(this, arguments);
    };
    r.shadowMap.needsUpdate = true;
    w._render();
    r.renderBufferDirect = orig;
    return { n, area: w._batchStats.area, audit: w.areaBatchAudit(), camLayer: w.camera.layers.isEnabled(1) };
  });
  assert.ok(v29.area.shadowProxies > 20 && v29.area.areaAfter > 10, `v29: area stand-ins and merges built (${JSON.stringify(v29.area)})`);
  assert.ok(v29.n.shadow > 0, `v29: stand-ins cast in the shadow pass (${JSON.stringify(v29.n)})`);
  assert.equal(v29.n.view, 0, 'v29: stand-ins never draw in the view');
  assert.equal(v29.camLayer, false, 'v29: the view camera keeps only layer 0 between frames');
  assert.deepEqual(v29.audit, [], 'v29: nothing merged changed after the merge');
  // V_44: building shells and facade kits are frozen (no per-frame matrix work); none of them moved.
  const v44 = await page.evaluate(() => { const w = window.__punchFace.getWorld3D(); let frozen = 0; let loose = 0; for (const r of w._frozenRoots) r.traverse((o) => { if (o.matrixAutoUpdate) loose++; else frozen++; }); return { frozen, loose, roots: w._frozenRoots.length, audit: w.frozenAudit() }; });
  // V_72: merging leaves fewer pieces to freeze, so this asks that none is left loose, not for a big number.
  assert.ok(v44.roots === 218 && v44.loose === 0 && v44.frozen > 1000, `v44: buildings, Vietnam landmarks, and region static props frozen (${JSON.stringify({ roots: v44.roots, frozen: v44.frozen, loose: v44.loose })})`);
  assert.deepEqual(v44.audit, [], 'v44: no frozen building part moved');
  // V_49: a turning drift shows the live combo chip, then banks cash and the DRIFT banner.
  const v49 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const car = { drifting: true, speed: 20 };
    const cash0 = w.cash;
    w._steer = 1;
    for (let i = 0; i < 60; i++) w._stepDriftCombo(0.05, car, false);
    const chip = !document.getElementById('w3d-drift-chip').hidden;
    const mul = document.getElementById('w3d-drift-mul').textContent;
    car.drifting = false;
    for (let i = 0; i < 20; i++) w._stepDriftCombo(0.05, car, false);
    w._steer = 0;
    return { chip, mul, gained: w.cash - cash0, chipAfter: !document.getElementById('w3d-drift-chip').hidden,
      title: document.getElementById('w3d-stunt-title').textContent, active: w.driftCombo.active };
  });
  assert.ok(v49.chip && v49.mul === 'x2', `v49: live drift chip shows (${JSON.stringify(v49)})`);
  assert.ok(v49.gained > 0 && !v49.chipAfter && v49.title.includes('DRIFT') && !v49.active, `v49: the drift banked (${JSON.stringify(v49)})`);
  // V_50: a time-trial lap (stub car driven through the gates): clock chip, record banner and save,
  // the gate becomes the HUD goal, and the ghost replays on the next lap.
  const v50 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const T = await import('/js/world3d-trial-logic.js?v=137');
    const keep = { inCar: w.inCar, cash: w.cash };
    const car = { kind: 'car', x: T.TRIAL_COURSE.start.x - 20, z: T.TRIAL_COURSE.start.z, yaw: 0, speed: 20, seatsState: [null, null], seatCount: 2 };
    w.inCar = car;
    const out = { chip: '', goal: null, ghost: false };
    const path = [T.TRIAL_COURSE.start, ...T.TRIAL_COURSE.gates, T.TRIAL_COURSE.start, { x: -150, z: -112 }];
    try {
      for (const target of path) {
        for (let i = 0; i < 4000; i++) {
          const d = Math.hypot(target.x - car.x, target.z - car.z);
          if (d < 0.5) break;
          const m = Math.min(d, 1);
          car.x += ((target.x - car.x) / d) * m; car.z += ((target.z - car.z) / d) * m;
          w.roads.step(0.05);
          if (!out.goal && w.roads.lap.running) out.goal = w._goalForHud(car)?.kind;
          if (w.roads.ghost.visible) out.ghost = true;
        }
        if (!out.chip) out.chip = document.getElementById('w3d-trial-chip').textContent;
      }
      out.best = w.roads.laps.get('san-dua-loop')?.best;
      out.saved = JSON.parse(localStorage.getItem('punch-face:w3d-trial') || 'null')?.best;
      out.title = document.getElementById('w3d-stunt-title').textContent;
      out.gained = w.cash - keep.cash;
    } finally {
      w.inCar = keep.inCar;
      w.roads.step(0.05);
      out.after = { running: w.roads.lap.running, chipHidden: document.getElementById('w3d-trial-chip').hidden };
      localStorage.removeItem('punch-face:w3d-trial');
      w.roads.laps.set('san-dua-loop', null);
      w.challenges.best.delete('san-dua-loop');
    }
    return out;
  });
  assert.ok(v50.chip.startsWith('⏱️') && v50.goal === 'trial', `v50: clock chip and gate goal (${JSON.stringify(v50)})`);
  assert.ok(v50.best > 10 && v50.saved === v50.best && v50.title.includes('Vòng Sân Đua') && v50.gained >= 260, `v50: record lap saved and paid (${JSON.stringify(v50)})`);
  assert.ok(v50.ghost && !v50.after.running && v50.after.chipHidden, `v50: ghost on lap 2, leaving the car ends it (${JSON.stringify(v50)})`);
  // V_132: a lap starts by itself on its line. It must not lead a player with a job, a pin or a story away. A police car that hits you gives no star, and your crash into one counts once.
  const v132 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const T = await import('/js/world3d-trial-logic.js?v=137');
    const keep = { inCar: w.inCar, pin: w.pin, wanted: w.wanted, shift: w.taxiShift, calm: w.comfort.calm };
    const { start, gates } = T.TRIAL_COURSE;
    const car = { kind: 'car', yaw: 0, speed: 20, seatsState: [null, null], seatCount: 2 };
    const at = (p) => { Object.assign(car, { x: p.x, z: p.z }); w.roads.step(0.05); };
    const lead = () => [w._navGoal(car)?.kind, w._goalForHud(car)?.kind].join();
    const again = () => { w.inCar = null; w.roads.step(0.05); for (let i = 0; i < 100; i++) w.roads.step(0.05); w.inCar = car; w.challenges.picked = null; };
    const out = {};
    try {
      w.setPin({ x: 200, z: 100 });
      again(); at(start); out.pin = [w.roads.lap.running, lead()]; at(gates[0]); out.raced = lead();
      again(); w.challenges.pin('san-dua-loop'); at(start); out.picked = lead();
      again(); w.taxiShift = true; at(start); out.job = w.roads.lap.running;
      w.taxiShift = false; at(start); at(start); out.after = w.roads.lap.running;
      w.taxiShift = true; at(start); out.shiftEndsLap = w.roads.lap.running;
      w.taxiShift = false; again();
      // from the fun fair pier to the south island: over the land, not over the sea
      Object.assign(car, { x: 290, z: -98 }); w.setPin({ x: 328, z: 64 }); w._stepPin(true); out.island = w._pinRoute.length > 400;
      // the real loop: a police car touches a standing car, then the car drives into it
      w.comfort.calm = false;
      const mine = w.cars.find((c) => c.kind === 'car' && !c.police && !c.ai && !c.npcDriver && !c.remoteDriverId);
      const cop = w.cars.find((c) => c.police && c.kind === 'car' && !c.chaseId);
      const was = [mine, cop].map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, speed: c.speed, hp: c.hp }));
      const hit = (speed) => { Object.assign(mine, { x: cop.x, z: cop.z - 3, yaw: 0, speed, touch: 0 }); w.inCar = mine; w.wanted = { stars: 0, timer: 0 }; w._stepTraffic(1 / 60, false); return w.wanted.stars; };
      cop.wkHitByPlayer = false; out.touched = hit(0); out.first = hit(18); out.next = hit(18); cop.wkHitByPlayer = false;
      [mine, cop].forEach((c, i) => Object.assign(c, was[i], { touch: 0 }));
    } finally {
      Object.assign(w, { taxiShift: keep.shift, inCar: keep.inCar, wanted: keep.wanted });
      w.comfort.calm = keep.calm;
      w.setPin(keep.pin);
      w.challenges.picked = null;
      w.roads.step(0.05);
    }
    return out;
  });
  assert.deepEqual(v132, { pin: [true, 'pin,pin'], raced: 'trial,trial', picked: 'trial,trial', job: false, after: true, shiftEndsLap: false, island: true, touched: 0, first: 2, next: 1 }, 'V_132: laps and jobs, bumps and stars');
  // V_51: from a roof, a shot where the crosshair points (scope / first person, then third person)
  // goes down and hits an NPC on the street; the centre crosshair shows with a weapon only; 200 HP.
  const v51 = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const A = await import('/js/world3d-aim-logic.js?v=137');
    const city = await import('/js/world3d-city-logic.js?v=137');
    const L = await import('/js/world3d-logic.js?v=137');
    const grid = A.boxGrid(A.bulletBoxes(L.BUILDINGS, city.buildingColliders));
    const keep = { x: w.player.x, y: w.player.y, z: w.player.z, lo: w.combat.lo };
    const npc = w.npcs.find((n) => !n.dead && !n.seatedCarId && n.mesh.root.visible && n.cs);
    const nKeep = { x: npc.x, z: npc.z, y: npc.y, f: npc.cs.f, aggro: npc.cs.aggro };
    // a flat roof with open street 14 m off its +z face
    let spot = null;
    for (const b of L.BUILDINGS) {
      const roof = city.roofPlatform(b);
      if (!roof || roof.axis || b.h < 8) continue;
      const gun = { x: b.x, y: roof.y + 1.45, z: roof.maxZ - 1.2 };
      const street = { x: b.x, y: 0, z: roof.maxZ + 14 };
      if (L.resolveBuildingCollisions(street.x, street.z, 1, L.BUILDINGS, 0).hit) continue;
      if (!A.lineOfSight(gun, { x: street.x, y: 1.2, z: street.z }, grid)) continue;
      spot = { b: b.id, roofY: roof.y, gun, street };
      break;
    }
    const out = { spot: spot?.b };
    const shootAt = (camPos) => {
      w.player.x = spot.gun.x; w.player.z = spot.gun.z; w.player.y = spot.roofY; w.player.vy = 0;
      npc.x = spot.street.x; npc.z = spot.street.z; npc.y = 0;
      npc.mesh.root.position.set(npc.x, 0, npc.z);
      npc.cs.f = { ...npc.cs.f, hp: npc.cs.f.maxHp };
      w.camera.position.set(camPos.x, camPos.y, camPos.z);
      w.camera.lookAt(npc.x, 1.2, npc.z);
      w.camera.updateMatrixWorld(true);
      w.combat.cd = 0; w.combat.reloadT = 0;
      w.combat.setTrigger(true);
      w.combat.step(1 / 60);
      w.combat.setTrigger(false);
      return { hit: npc.cs.f.hp < npc.cs.f.maxHp, cross: w.combat.onCrosshair, aimed: w.combat.aimTarget === npc };
    };
    try {
      w.combat.lo = { ...w.combat.lo, owned: [...new Set([...w.combat.lo.owned, 'pocket-pistol'])] };
      w.combat.equip('pocket-pistol');
      out.fp = shootAt({ x: spot.gun.x, y: spot.roofY + 1.62, z: spot.gun.z });
      out.tp = shootAt({ x: spot.gun.x, y: spot.roofY + 10, z: spot.gun.z - 4 });
      out.crossShown = !document.getElementById('w3d-crosshair').hidden;
      out.crossOn = document.getElementById('w3d-crosshair').classList.contains('on');
      const c = document.getElementById('w3d-crosshair').getBoundingClientRect();
      out.centred = Math.abs(c.left + c.width / 2 - innerWidth / 2) < 2 && Math.abs(c.top + c.height / 2 - innerHeight / 2) < 2;
      w.combat.selectSlot(1 + ['primary', 'backup', 'melee', 'special', 'sniper', 'heavy'].indexOf(w.combat.lo.active)); // the held slot again = empty hands
      w.combat.step(1 / 60);
      out.emptyHands = w.combat.hud().empty;
      out.crossHiddenEmpty = document.getElementById('w3d-crosshair').hidden;
      out.hp = { maxHp: w.combat.hud().maxHp, hearts: w.combat.hud().hearts.length };
    } finally {
      Object.assign(npc, { x: nKeep.x, z: nKeep.z, y: nKeep.y });
      npc.cs.f = nKeep.f; npc.cs.aggro = nKeep.aggro;
      w.player.x = keep.x; w.player.y = keep.y; w.player.z = keep.z;
      w.combat.lo = keep.lo; w.combat._afterSwitch?.();
      w.wanted = { stars: 0, timer: 0 };
    }
    return out;
  });
  assert.ok(v51.spot, 'v51: found a roof over an open street');
  assert.ok(v51.fp.hit && v51.fp.cross && v51.fp.aimed, `v51: first-person shot from the roof hits the NPC below (${JSON.stringify(v51)})`);
  assert.ok(v51.tp.hit && v51.tp.cross, `v51: third-person crosshair shot from the roof hits too (${JSON.stringify(v51)})`);
  assert.ok(v51.crossShown && v51.crossOn && v51.centred, `v51: centred crosshair shows, red on a target (${JSON.stringify(v51)})`);
  assert.ok(v51.emptyHands && v51.crossHiddenEmpty, `v51: no crosshair with empty hands (${JSON.stringify(v51)})`);
  assert.ok(v51.hp.maxHp >= 200 && v51.hp.hearts === 10, `v51: 200 HP in 10 hearts (${JSON.stringify(v51.hp)})`);
  // V_52 (owner's screenshot): the lock ring showed on an NPC far from the crosshair and the shot hit
  // them. Now an NPC about 17 degrees off gets no ring and no hit; one just beside the crosshair locks.
  const v52 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const keep = { x: w.player.x, y: w.player.y, z: w.player.z, lo: w.combat.lo };
    const npc = w.npcs.find((n) => !n.dead && !n.seatedCarId && n.mesh.root.visible && n.cs);
    const nKeep = { x: npc.x, z: npc.z, y: npc.y, f: npc.cs.f, aggro: npc.cs.aggro };
    const out = {};
    const shoot = (sideM) => {
      w.player.x = 0; w.player.z = 14; w.player.y = 0; w.player.vy = 0;
      npc.x = sideM; npc.z = 34; npc.y = 0;
      npc.mesh.root.position.set(npc.x, 0, npc.z);
      npc.cs.f = { ...npc.cs.f, hp: npc.cs.f.maxHp };
      w.camera.position.set(0, 1.62, 14);
      w.camera.lookAt(0, 1.4, 34);
      w.camera.updateMatrixWorld(true);
      w.combat.cd = 0; w.combat.reloadT = 0;
      w.combat.setTrigger(true);
      w.combat.step(1 / 60);
      w.combat.setTrigger(false);
      w.combat.step(1 / 60);
      return { locked: w.combat.aimTarget === npc, glow: (() => { let g = false; npc.mesh.root.traverse((o) => { if (o.material?.userData?.glow) g = true; }); return g; })(), hit: npc.cs.f.hp < npc.cs.f.maxHp };
    };
    try {
      w.combat.lo = { ...w.combat.lo, owned: [...new Set([...w.combat.lo.owned, 'pocket-pistol'])] };
      w.combat.equip('pocket-pistol');
      out.off = shoot(6);    // about 17 degrees off the crosshair
      out.near = shoot(0.5); // about 1.4 degrees off: inside the V_53 radius (20 px)
      out.mid = shoot(1.6);  // about 4.6 degrees off: V_52's 45 px locked it, V_53's 20 px does not
    } finally {
      Object.assign(npc, { x: nKeep.x, z: nKeep.z, y: nKeep.y });
      npc.cs.f = nKeep.f; npc.cs.aggro = nKeep.aggro;
      w.player.x = keep.x; w.player.y = keep.y; w.player.z = keep.z;
      w.combat.lo = keep.lo; w.combat._afterSwitch?.();
      w.wanted = { stars: 0, timer: 0 };
    }
    return out;
  });
  assert.deepEqual(v52.off, { locked: false, glow: false, hit: false }, `v52/V_55: no glow and no hit far from the crosshair (${JSON.stringify(v52)})`);
  assert.ok(v52.near.locked && v52.near.glow && v52.near.hit, `v52/V_55: a target beside the crosshair glows red, locks the crosshair still locks and gets hit (${JSON.stringify(v52)})`);
  assert.deepEqual(v52.mid, { locked: false, glow: false, hit: false }, `v53: tighter lock radius (${JSON.stringify(v52)})`);
  // V_54: the crosshair finds an NPC anywhere from toes to the top of the head (the models stand
  // taller than the old 1.9 m body), and a crosshair on the head is a headshot for 1.5x damage.
  const v54 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const keep = { x: w.player.x, y: w.player.y, z: w.player.z, lo: w.combat.lo };
    const npc = w.npcs.find((n) => !n.dead && !n.seatedCarId && n.mesh.root.visible && n.cs);
    const nKeep = { x: npc.x, z: npc.z, y: npc.y, f: npc.cs.f, aggro: npc.cs.aggro };
    const cross = document.getElementById('w3d-crosshair');
    const shoot = (aimY) => {
      w.player.x = 0; w.player.z = 14; w.player.y = 0; w.player.vy = 0;
      npc.x = 0; npc.z = 34; npc.y = 0;
      npc.mesh.root.position.set(npc.x, 0, npc.z);
      npc.cs.f = { ...npc.cs.f, hp: npc.cs.f.maxHp, armor: 0 };
      w.camera.position.set(0, 1.62, 14);
      w.camera.lookAt(0, aimY, 34);
      w.camera.updateMatrixWorld(true);
      w.combat.cd = 0; w.combat.reloadT = 0;
      w.combat.step(1 / 60);
      const seen = { locked: w.combat.aimTarget === npc, glow: (() => { let g = false; npc.mesh.root.traverse((o) => { if (o.material?.userData?.glow) g = true; }); return g; })(), head: cross.classList.contains('head') };
      w.combat.setTrigger(true);
      w.combat.step(1 / 60);
      w.combat.setTrigger(false);
      w.combat.step(1 / 60);
      return { ...seen, lost: Math.round(npc.cs.f.maxHp - npc.cs.f.hp) };
    };
    try {
      w.combat.lo = { ...w.combat.lo, owned: [...new Set([...w.combat.lo.owned, 'pocket-pistol'])] };
      w.combat.equip('pocket-pistol');
      return { h: +npc.h.toFixed(2), toes: shoot(0.15), body: shoot(1.0), headTop: shoot(npc.h - 0.15) };
    } finally {
      Object.assign(npc, { x: nKeep.x, z: nKeep.z, y: nKeep.y });
      npc.cs.f = nKeep.f; npc.cs.aggro = nKeep.aggro;
      w.player.x = keep.x; w.player.y = keep.y; w.player.z = keep.z;
      w.combat.lo = keep.lo; w.combat._afterSwitch?.();
      w.wanted = { stars: 0, timer: 0 };
    }
  });
  assert.ok(v54.h > 2.1, `v54: the hit body is as tall as the model (${JSON.stringify(v54)})`);
  for (const k of ['toes', 'body', 'headTop']) assert.ok(v54[k].locked && v54[k].glow && v54[k].lost > 0, `v54/V_55: aiming at the ${k} locks, glows red and hits (${JSON.stringify(v54)})`);
  assert.ok(!v54.toes.head && !v54.body.head && v54.headTop.head, `v54: only the head turns the crosshair gold (${JSON.stringify(v54)})`);
  assert.equal(v54.headTop.lost, Math.round(v54.body.lost * 1.5), `v54: a headshot does 1.5x (${JSON.stringify(v54)})`);
  // V_55: no lock ring any more, and the red copies leave the body when the aim moves off it.
  const glow55 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const red = (root) => { let g = 0; root?.traverse((o) => { if (o.material?.userData?.glow) g++; }); return g; };
    const root = w.combat._glow?.root || null;
    w.combat.aimTarget = null;
    w.combat.step(0);
    // step() aims again: on a slow runner something else (a police car left from the V_60 chase) can be on the line
    // and glow. What matters is that the old body lost its red copies and is no longer the glowing one.
    const now = w.combat._glow?.root || null;
    return { ring: Boolean(document.getElementById('w3d-reticle')), left: red(root), stillOld: Boolean(root) && now === root, other: now ? (now.name || now.type) : null };
  });
  assert.ok(!glow55.ring && glow55.left === 0 && !glow55.stillOld, `V_55: no ring element, and the glow leaves the body when the aim moves off it (${JSON.stringify(glow55)})`);
  // V_59 (owner): the glow stayed on the NPC the camera picked while a second NPC between the gun
  // and it took the bullet. Third-person camera off to the side: the front one must glow and get hit.
  const v59aim = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const keep = { x: w.player.x, y: w.player.y, z: w.player.z, lo: w.combat.lo };
    const pair = w.npcs.filter((n) => !n.dead && !n.seatedCarId && n.mesh.root.visible && n.cs).slice(0, 2);
    const [back, front] = pair;
    const nKeep = pair.map((n) => ({ n, x: n.x, z: n.z, y: n.y, f: n.cs.f, aggro: n.cs.aggro }));
    const glowing = (n) => { let g = false; n.mesh.root.traverse((o) => { if (o.material?.userData?.glow) g = true; }); return g; };
    try {
      w.combat.lo = { ...w.combat.lo, owned: [...new Set([...w.combat.lo.owned, 'pocket-pistol'])] };
      w.combat.equip('pocket-pistol');
      w.player.x = 0; w.player.z = 14; w.player.y = 0; w.player.vy = 0;
      back.x = 0; back.z = 34; back.y = 0;
      for (const n of pair) { n.mesh.root.position.set(n.x, 0, n.z); n.cs.f = { ...n.cs.f, hp: n.cs.f.maxHp, armor: 0 }; }
      const o = w.combat._origin();
      // the front NPC stands on the gun's line to the back one, 40% of the way
      front.x = o.x + (back.x - o.x) * 0.4; front.z = o.z + (back.z - o.z) * 0.4; front.y = 0;
      front.mesh.root.position.set(front.x, 0, front.z);
      // camera well off to the right and above, looking at the back NPC's chest (past the front one)
      w.camera.position.set(3.2, 3.4, 8);
      w.camera.lookAt(back.x, 1.3, back.z);
      w.camera.updateMatrixWorld(true);
      w.combat.cd = 0; w.combat.reloadT = 0;
      let raw = null;
      const orig = w.combat._pickAimRaw;
      w.combat._pickAimRaw = function (...a) { raw = orig.apply(this, a); return raw; };
      try { w.combat.step(1 / 60); } finally { w.combat._pickAimRaw = orig; }
      const seen = { aimFront: w.combat.aimTarget === front, aimBack: w.combat.aimTarget === back, glowFront: glowing(front), glowBack: glowing(back) };
      w.combat.setTrigger(true);
      w.combat.step(1 / 60);
      w.combat.setTrigger(false);
      w.combat.step(1 / 60);
      return { ...seen, rawBack: raw === back, hitFront: front.cs.f.hp < front.cs.f.maxHp, hitBack: back.cs.f.hp < back.cs.f.maxHp };
    } finally {
      for (const k of nKeep) { Object.assign(k.n, { x: k.x, z: k.z, y: k.y }); k.n.cs.f = k.f; k.n.cs.aggro = k.aggro; }
      w.player.x = keep.x; w.player.y = keep.y; w.player.z = keep.z;
      w.combat.lo = keep.lo; w.combat._afterSwitch?.();
      w.wanted = { stars: 0, timer: 0 };
    }
  });
  assert.ok(v59aim.rawBack, `V_59 setup: the camera ray alone picks the NPC behind (the old bug) (${JSON.stringify(v59aim)})`);
  assert.ok(v59aim.aimFront && v59aim.glowFront && !v59aim.glowBack, `V_59: the NPC in the way glows, not the one behind (${JSON.stringify(v59aim)})`);
  assert.ok(v59aim.hitFront && !v59aim.hitBack, `V_59: ...and it is the one hit (${JSON.stringify(v59aim)})`);
  // V_53: third person on foot can look up (to a rooftop); the camera stays above the floor.
  const v53 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const keep = { x: w.player.x, y: w.player.y, z: w.player.z, pitch: w.cameraPitch, mode: w.cameraMode };
    try {
      w.cameraMode = 'normal';
      w.player.x = 0; w.player.z = 14; w.player.y = 0; w.player.vy = 0;
      w._dragLook(0, -100000);
      const pitch = w.cameraPitch;
      for (let i = 0; i < 40; i++) w._stepCamera(0.1);
      const d = new (w.camera.position.constructor)();
      w.camera.getWorldDirection(d);
      return { pitch, lookUp: +d.y.toFixed(2), camY: +w.camera.position.y.toFixed(2) };
    } finally {
      w.player.x = keep.x; w.player.y = keep.y; w.player.z = keep.z; w.cameraPitch = keep.pitch; w.cameraMode = keep.mode;
    }
  });
  assert.ok(v53.pitch <= -0.8 && v53.lookUp > 0.5 && v53.camY >= 0.4, `v53: the camera looks up from third person and stays above the floor (${JSON.stringify(v53)})`);
  // V_53 bug: releasing nitro at boosted speed used to dent the engine (the speed cap snapped
  // down and the crash check read the drop as a hit). Drive the real player step, held in open air.
  const nitro53 = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    if (w.inCar || w.ridingCar) w.toggleVehicle();
    const car = w.cars.find((c) => !c.ai && c.kind === 'car' && !c.police && c.wk && (c.y || 0) < 0.5);
    const home = { x: car.x, z: car.z, yaw: car.yaw, speed: car.speed || 0 };
    w.player.x = car.x + 1; w.player.z = car.z; w.player.y = 0;
    w.toggleVehicle();
    const spot = { x: 0, z: -470 };
    const hold = () => { car.x = spot.x; car.z = spot.z; car.yaw = 0; };
    const inp = (nitro) => ({ forward: 1, right: 0, climb: 0, sprint: false, jump: false, nitro, drift: false });
    const pal = { mode: "day", nightFactor: 0 };
    const hp0 = car.wk.hp;
    let top = 0;
    let worst = 0;
    try {
      for (let i = 0; i < 180; i++) { hold(); w._stepPlayer(1 / 30, inp(true), pal); top = Math.max(top, car.speed); }
      for (let i = 0; i < 90; i++) { hold(); const b = car.speed; w._stepPlayer(1 / 30, inp(false), pal); worst = Math.max(worst, b - car.speed); }
      return { inCar: w.inCar === car, top: +top.toFixed(1), max: car.maxSpeed, worst: +worst.toFixed(2), lost: hp0 - car.wk.hp, crashes: w.wrecks.stats.carHits };
    } finally {
      if (w.inCar) w.toggleVehicle();
      Object.assign(car, home);
    }
  });
  assert.ok(nitro53.inCar && nitro53.top > nitro53.max + 5, `v53: the car got past top speed on nitro (${JSON.stringify(nitro53)})`);
  assert.ok(nitro53.lost === 0 && nitro53.worst < 1, `v53: releasing nitro costs no engine HP (${JSON.stringify(nitro53)})`);
  // V_30: each car's paint panels draw as one mesh and each light pair as one; repaint and the
  // per-frame light colour still reach them.
  const v30car = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const car = w.cars.find((c) => c.kind === 'car' && !c.spec?.police && c.mesh.paintTargets?.length);
    const ud = car.mesh.userData;
    const art = await import('/js/world3d-art.js?v=137');
    const before = car.mesh.paintTargets[0].material;
    art.repaintVehicle3D(car.mesh, '#33cc66');
    const repainted = car.mesh.paintTargets[0].material !== before;
    car.mesh.paintTargets[0].material = before;
    return {
      repainted,
      paint: car.mesh.paintTargets.length, merged: car.mesh.paintTargets[0].userData.batched || 0,
      hl: ud.headlights.length, tl: ud.taillights.length, same: ud.headlights === car.mesh.headlights,
      inScene: car.mesh.paintTargets.every((m) => m.parent === car.mesh.chassis),
    };
  });
  assert.ok(v30car.paint === 1 && v30car.merged >= 3 && v30car.inScene && v30car.repainted, `v30: a car's paint panels are one mesh ${JSON.stringify(v30car)}`);
  assert.ok(v30car.hl === 1 && v30car.tl === 1 && v30car.same, `v30: each light pair is one mesh ${JSON.stringify(v30car)}`);

  // V_32: the perf overlay is off unless the URL asks; no invite question on a plain visit.
  const plain = await page.evaluate(() => ({
    perf: window.__punchFace.getWorld3D().perf ?? null,
    hud: Boolean(document.getElementById('perf-hud')),
    invite: document.getElementById('w3d-invite')?.open,
  }));
  assert.deepEqual(plain, { perf: null, hud: false, invite: false }, 'no perf overlay or invite question by default');

  // V_69: a connected beacon is a fast-travel chip on the MeoOS map; tapping it lands beside the beacon.
  {
    const b69 = await page.evaluate(async () => {
      const w = window.__punchFace.getWorld3D();
      const { REGION_BEACONS } = await import('./js/world3d-regions-logic.js?v=137');
      const b = REGION_BEACONS[REGION_BEACONS.length - 1];
      w.unlockedBeacons.add(b.id);
      return { id: b.id, x: b.x, z: b.z };
    });
    if (await page.isHidden('#w3d-phone')) await page.click('#w3d-btn-phone');
    await page.click('#tab-map');
    const chip69 = `#w3d-beacon-travel [data-beacon="${b69.id}"]`;
    assert.ok(await page.isVisible(chip69), 'v69: the connected beacon is a travel chip on the map');
    await page.click(chip69);
    const at69 = await page.evaluate(() => { const p = window.__punchFace.getWorld3D().player; return { x: p.x, z: p.z }; });
    assert.ok(Math.hypot(at69.x - b69.x, at69.z - b69.z) < 3.5, `v69: landed beside the beacon (${JSON.stringify(at69)})`);
    assert.ok(await page.isHidden('#w3d-phone'), 'v69: the phone closes after travel');
    await page.evaluate((id) => window.__punchFace.getWorld3D().unlockedBeacons.delete(id), b69.id);
  }

  // V_70: a taxi shift works before the 3 prizes, the passenger rates the ride and tips, and J brings your car.
  {
    const start70 = await page.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      if (w.inCar) w.toggleVehicle();
      w.leaveAllPlaces?.();
      w.wanted.stars = 0;
      w.player.x = 20; w.player.z = 100; w.player.y = 0;
      const saved = { unlocked: w.taskState.unlocked, activeTask: w.taskState.activeTask };
      w.taskState.unlocked = false;
      w.taskState.activeTask = null;
      w.lastDrivenCar = null;
      w._valetAt = -Infinity;
      const car = w.callMyCar();
      const again = w.callMyCar();
      // Earlier checks collected every prize, which unlocks tasks: put one back for this question only.
      const prize = w.prizes[0], had = prize.collected;
      prize.collected = false;
      const locked = w.startRandomTask(null, { silent: true });
      prize.collected = had;
      return {
        saved, id: car?.id, again: Boolean(again),
        d: car ? Math.hypot(car.x - w.player.x, car.z - w.player.z) : null,
        locked,
      };
    });
    assert.ok(start70.d >= 5 && start70.d < 60, `v70: a car comes to the road nearby (${JSON.stringify(start70)})`);
    assert.equal(start70.again, false, 'v70: the next call waits for the cooldown');
    assert.equal(start70.locked, null, 'v70: random tasks still need the 3 prizes');
    if (await page.isHidden('#w3d-phone')) await page.click('#w3d-btn-phone');
    await page.click('#tab-tasks');
    await page.click('#task-btn-taxi');
    assert.ok(await page.isHidden('#w3d-phone'), 'v70: the phone closes when the shift starts');
    await page.evaluate((id) => {
      const w = window.__punchFace.getWorld3D();
      const car = w.cars.find((c) => c.id === id);
      w.toggleVehicle(car);
      const t = w.taskState.activeTask;
      Object.assign(car, { x: t.target.x, z: t.target.z, speed: 0 });
    }, start70.id);
    await page.waitForFunction(() => window.__punchFace.getWorld3D().fare, null, { steps: TURBO, timeout: 180000 });
    assert.match(await page.textContent('#w3d-fare-chip'), /[★☆]{5}/, 'v70: the passenger shows stars');
    assert.ok(await page.isVisible('#w3d-fare-chip'), 'v70: the rating chip shows');
    const end70 = await page.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      const t = w.taskState.activeTask;
      w.fare = { ...w.fare, score: 99 };
      const before = { cash: w.cash, rides: w.fareLog.rides, five: w.fareLog.five };
      Object.assign(w.inCar, { x: t.dropoff.x, z: t.dropoff.z, speed: 0 });
      return { before, base: t.baseReward };
    });
    await page.waitForFunction((n) => window.__punchFace.getWorld3D().fareLog.rides > n, end70.before.rides, { steps: TURBO, timeout: 180000 });
    const paid70 = await page.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      return { cash: w.cash, five: w.fareLog.five, next: w.taskState.activeTask?.type, fare: w.fare, saved: localStorage.getItem('punch-face:w3d-fares') };
    });
    assert.ok(paid70.cash - end70.before.cash >= Math.round(end70.base * 1.8), `v70: a 5-star ride tips 80% (${JSON.stringify([end70, paid70])})`);
    assert.equal(paid70.five, end70.before.five + 1, 'v70: the 5-star ride counts');
    assert.equal(paid70.next, 'taxi', 'v70: the next fare follows in the shift');
    assert.equal(paid70.fare, null, 'v70: the passenger got out');
    assert.ok(JSON.parse(paid70.saved).rides >= 1, 'v70: the taxi record is saved');
    await page.waitForFunction(() => document.getElementById('w3d-fare-chip').hidden, null, { timeout: 20000 });
    await page.evaluate((saved) => {
      const w = window.__punchFace.getWorld3D();
      w.setTaxiShift(false);
      w.toggleVehicle();
      Object.assign(w.taskState, saved);
      w._syncTaskVisuals(true);
    }, start70.saved);
  }

  // V_128: rules a unit test covers, but nobody noticed when the city stopped using them (tools/mutate.mjs and a break by hand):
  // stars that cool, a wall that hurts the car, weapons that are saved, cars that wait at a red light, the frame rest, the book on leaving.
  const wired = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const { BUILDINGS } = await import('/js/world3d-logic.js?v=137');
    const { crossingAhead, INTERSECTIONS } = await import('/js/world3d-city-logic.js?v=137');
    const saved = (k) => JSON.parse(localStorage.getItem(`punch-face:${k}`));
    const still = { forward: 0, right: 0, climb: 0, sprint: false, dive: false, jump: false, nitro: false, drift: false };
    const was = { read: w._readInput, p: { ...w.player }, yaw: w.cameraYaw, cars: w.cars, rest: w._restFrameMs, inCar: w.inCar };
    const run = (n, i, each) => { w._readInput = () => ({ ...still, ...i }); for (let k = 0; k < n; k++) { each?.(); w._step(1 / 60); } };
    const out = {};
    w.inCar = null; Object.assign(w.player, { x: 0, y: 0, z: 14, vx: 0, vy: 0, vz: 0 });
    w.wanted = { stars: 1, timer: 0.3 }; run(30, {}); out.stars = w.wanted.stars;
    const hp0 = w.combat.f.hp; out.lie = [w.combat._remotePvp({ k: 'pvp', id: 'nobody', to: 'me', w: 'pistol', n: 50 }), w.combat.f.hp - hp0]; // a hit from nobody
    const slots = Object.keys(w.combat.lo.owned).length; out.slots = slots;
    out.kept = [2, 1].map((n) => { w.combat.selectSlot(n); const { active, ammo } = w.combat.lo; const s = saved('w3d-loadout'); return s.active === active && JSON.stringify(s.ammo) === JSON.stringify(ammo) ? active : `${s.active} saved, ${active} in hand`; });
    // Head on into a house at 24 m/s.
    const car = w.cars.find((c) => c.id === 'pink-sports'); const keep = { x: car.x, y: car.y, z: car.z, yaw: car.yaw, speed: 0, ai: car.ai, wk: { ...car.wk } };
    const b = BUILDINGS.find((x) => x.id.includes('garage'));
    Object.assign(car, { x: b.x, y: 0, z: b.z + b.d / 2 + 9, yaw: Math.PI, speed: 24, touch: 0, ai: false }); w.inCar = car; w._steer = 0; const hp = car.wk.hp;
    run(60, { forward: 1 }); out.dent = hp - car.wk.hp; w.inCar = null; Object.assign(car, keep); car.body = null;
    // One car of the traffic, alone on the road, comes to a crossing: red holds it, green lets it go.
    Object.assign(w.player, { x: 0, y: 0, z: 14 }); w.wanted = { stars: 0, timer: 0 };
    const f = (c) => [Math.sin(c.yaw), Math.cos(c.yaw)]; const ns = (c) => Math.abs(f(c)[1]) >= Math.abs(f(c)[0]);
    const light = (go) => { const [mine, other] = go ? ['green', 'red'] : ['red', 'green']; w._stepTrafficLights = () => (ns(one) ? { nsLight: mine, ewLight: other } : { nsLight: other, ewLight: mine }); };
    let one = null; let before = new Set(w.cars); // one that is only now coming near
    for (let k = 0; k < 3000 && !one; k++) { w._step(1 / 30); one = w.cars.find((c) => c.ai && !c.police && !c.remoteDriverId && Math.abs(c.speed) > 6 && crossingAhead(c, INTERSECTIONS, ...f(c)) && !before.has(c)); before = new Set(w.cars.filter((c) => crossingAhead(c, INTERSECTIONS, ...f(c)))); }
    if (one) {
      w.cars = [one]; let a = { x: one.x, z: one.z }; const gone = () => Math.hypot(one.x - a.x, one.z - a.z);
      const alone = () => { w._crossers = []; };
      light(false); run(240, {}, alone); out.red = [gone() < 9, Math.abs(one.speed) < 0.2]; a = { x: one.x, z: one.z };
      light(true); run(240, {}, alone); out.green = gone() > 12; delete w._stepTrafficLights;
      w.cars = was.cars;
    }
    w._readInput = was.read; w.cameraYaw = was.yaw; Object.assign(w.player, was.p); w.inCar = was.inCar; w.wanted = { stars: 0, timer: 0 };
    // The rest between frames is really taken, and leaving the city writes the book.
    const frames = async (ms) => { const from = w.renderer.info.render.frame; await new Promise((r) => { setTimeout(r, ms); }); return w.renderer.info.render.frame - from; };
    w._restFrameMs = () => 1e9; await frames(400); out.resting = await frames(1200); w._restFrameMs = was.rest; delete w._restFrameMs; out.awake = (await frames(4000)) > 0;
    w.book.note('swim', 987); const early = saved('w3d-progress'); w.stop(); out.book = JSON.stringify(saved('w3d-progress')) !== JSON.stringify(early); w.start();
    return out;
  });
  assert.ok(wired.slots > 1 && wired.kept.every((k) => !k.includes('saved')) && wired.kept[0] !== wired.kept[1] && wired.dent > 5, `V_128: ${JSON.stringify(wired)}`);
  assert.deepEqual([wired.lie, wired.stars, wired.red, wired.green, wired.resting, wired.awake, wired.book], [[false, 0], 0, [true, true], true, 0, true, true], `V_128: ${JSON.stringify(wired)}`);
  };

  const phonePart = async () => {
  // V_22: on an iPhone a quick second tap never zooms the page (its default is cancelled, the button
  // still gets exactly one click), and the thumb controls are white glyph circles, not emoji.
  const phone = await browser.newContext(quick(devices['iPhone 13']));
  await quietBook(phone);
  const ppage = await phone.newPage();
  ppage.on('pageerror', (e) => errors.push(`iphone: ${e.message}`));
  await ppage.goto(URL);
  await ppage.tap('#enter-3d-btn', { force: true });
  await worldOpen(ppage);
  await ppage.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.cars?.length > 0);
  await ppage.evaluate(() => {
    const btn = document.createElement('button');
    btn.id = 'tap-probe';
    Object.assign(btn.style, { position: 'fixed', left: '150px', top: '300px', width: '60px', height: '60px', zIndex: 9999 });
    window.__probeClicks = 0; window.__probeCancelled = 0;
    btn.addEventListener('click', () => window.__probeClicks++);
    document.addEventListener('touchend', (e) => setTimeout(() => { if (e.defaultPrevented) window.__probeCancelled++; }), true);
    document.getElementById('screen-3d').append(btn);
  });
  const cdp = await phone.newCDPSession(ppage);
  const sends = [];
  for (let i = 0; i < 4; i++) {
    sends.push(cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 330 }] }));
    sends.push(cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }));
  }
  await Promise.all(sends);
  await ppage.waitForTimeout(300);
  const v22 = await ppage.evaluate(() => {
    const btns = [...document.querySelectorAll('#w3d-touch button')];
    return {
      clicks: window.__probeClicks, cancelled: window.__probeCancelled, scale: visualViewport.scale,
      viewport: document.querySelector('meta[name=viewport]').content,
      glyphs: document.querySelectorAll('#w3d-touch .tglyph').length,
      emoji: btns.filter((b) => b.id !== 'w3d-touch-toy' && /\p{Extended_Pictographic}/u.test(b.textContent)).map((b) => b.id),
      jumpRim: getComputedStyle(document.getElementById('w3d-touch-jump')).borderTopColor,
      unlabeled: btns.filter((b) => !b.getAttribute('aria-label')).map((b) => b.id),
    };
  });
  // V_39: the same 4 taps while every frame takes 1 s. The browser's own click then reaches the page over
  // 700 ms after pointerup ran (CI counted 5); it must still be dropped as the tap's duplicate.
  await ppage.evaluate(() => {
    window.__probeClicks = 0; window.__busyOn = true;
    const f = () => { if (!window.__busyOn) return; const t = performance.now(); while (performance.now() - t < 1000) {} requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  const sendsBusy = [];
  for (let i = 0; i < 4; i++) {
    sendsBusy.push(cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 330 }] }));
    sendsBusy.push(cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }));
  }
  await Promise.all(sendsBusy);
  await ppage.waitForTimeout(2500);
  const busyClicks = await ppage.evaluate(() => { window.__busyOn = false; return window.__probeClicks; });
  assert.equal(busyClicks, 4, `iphone: 4 quick taps during 1 s frames = 4 clicks (${busyClicks})`);
  await ppage.evaluate(() => document.getElementById('tap-probe').remove());
  assert.equal(v22.clicks, 4, `iphone: 4 quick taps = 4 clicks (${v22.clicks})`);
  // V_122: nothing that pops up sits on a button, and a small button can be hit beside its edge.
  const polish = await ppage.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const $ = (id) => document.getElementById(id);
    const wait = (ms) => new Promise((q) => setTimeout(q, ms));
    const box = (id) => $(id).getBoundingClientRect();
    const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    const out = {};
    const spot = { x: w.player.x, z: w.player.z, castX: w.player.x, castZ: w.player.z + 5, name: 'thử', id: 'e2e' };
    const long = 'Một tin nhắn khá dài để chiếm hai ba hàng trên màn hình của điện thoại nha bạn ơi';
    out.fish = w.startFishing(spot);
    w._emitHud();
    w.cb.onToast(long);
    await wait(400);
    out.clear = [$('screen-3d').classList.contains('bar-on'), apart(box('toast'), box('w3d-fish-reel')), apart(box('toast'), box('w3d-fish-cancel'))];
    out.tall = [box('w3d-fish-reel').height >= 44, box('w3d-fish-cancel').height >= 44];
    w.cancelFishing({ silent: true });
    w._emitHud();
    out.off = $('screen-3d').classList.contains('bar-on');
    const home = box('w3d-btn-home');
    out.edge = document.elementFromPoint(home.left - 6, home.top + home.height / 2)?.id;
    $('w3d-btn-phone').click();
    w.cb.onToast(long);
    await wait(400);
    const tabs = [...document.querySelectorAll('.w3d-tab')].map((t) => t.getBoundingClientRect());
    out.tabs = [Math.max(...tabs.map((r) => r.top)) - Math.min(...tabs.map((r) => r.top)) < 60, tabs.every((r) => r.height >= 40), apart(box('toast'), box('w3d-phone-close')), tabs.every((r) => apart(box('toast'), r))];
    $('w3d-phone-close').click();
    out.closed = $('screen-3d').classList.contains('phone-open');
    $('w3d-btn-phone').click();
    $('mp-name').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    out.esc = $('w3d-phone').hidden;
    if (!out.esc) $('w3d-phone-close').click();
    // A frame that asks where something is on the page makes the browser lay the whole page out at once.
    const reads = [];
    const real = [];
    for (const [P, k] of [[Element.prototype, 'clientHeight'], [Element.prototype, 'clientWidth'], [HTMLElement.prototype, 'offsetWidth'], [HTMLElement.prototype, 'offsetHeight']]) {
      const d = Object.getOwnPropertyDescriptor(P, k);
      real.push([P, k, d]);
      Object.defineProperty(P, k, { ...d, get() { reads.push(k); return d.get.call(this); } });
    }
    const { lo } = w.combat;
    w.combat.lo = { ...lo, active: 'backup', bare: false };
    try { for (let i = 0; i < 40; i++) w._step(1 / 60); } finally { for (const [P, k, d] of real) Object.defineProperty(P, k, d); }
    out.reads = [w.combat.lo.active === 'backup' && Boolean(w.combat.lo.slots.backup), reads.length < 5];
    w.combat.lo = lo;
    return out;
  });
  assert.deepEqual(polish, { fish: true, clear: [true, true, true], tall: [true, true], off: false, edge: 'w3d-btn-home', tabs: [true, true, true, true], closed: false, esc: true, reads: [true, true] }, `v122: ${JSON.stringify(polish)}`);
  assert.equal(v22.cancelled, 3, `iphone: the 3 quick follow-up taps have their zoom cancelled (${v22.cancelled})`);
  assert.equal(v22.scale, 1, 'iphone: page scale stays 1');
  assert.match(v22.viewport, /maximum-scale=1/, 'iphone: viewport caps the zoom');
  assert.ok(v22.glyphs >= 20, `iphone: thumb controls use glyphs (${v22.glyphs})`);
  assert.deepEqual(v22.emoji, [], 'iphone: no emoji on the thumb buttons');
  assert.deepEqual(v22.unlabeled, [], 'iphone: every thumb button has a Vietnamese label');
  assert.match(v22.jumpRim, /rgba\(255, 255, 255/, `iphone: white rim (${v22.jumpRim})`);
  // V_135: windows on other screens. A full window scrolls, nothing in it squeezes or lies on its neighbour (tools/screens.cjs looks at all of them).
  const size135 = ppage.viewportSize();
  const wins135 = {};
  for (const [width, height] of [[1280, 632], [768, 1024], [320, 568], [568, 320]]) {
    await ppage.setViewportSize({ width, height });
    wins135[width] = await ppage.evaluate(async () => {
      const w = window.__punchFace.getWorld3D();
      const L = await import(performance.getEntriesByType('resource').map((r) => r.name).find((n) => n.includes('/world3d-logic.js')));
      const wait = (ms) => new Promise((q) => setTimeout(q, ms));
      const $ = (id) => document.getElementById(id);
      const box = (e) => e.getBoundingClientRect();
      const on = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
      const pairs = (list) => { let n = 0; list.forEach((a, i) => list.slice(i + 1).forEach((b) => { if (on(a, b)) n++; })); return n; };
      const bad = [];
      await wait(150);
      w.cb.onOpenShop(w.combat.vendorInteraction(w.combat.vendors[0]));
      await wait(300);
      const guns = [...document.querySelectorAll('#armory-grid .armory-card')].map(box);
      if (guns.length < 6) bad.push(`guns ${guns.length}`);
      if (pairs(guns)) bad.push(`${pairs(guns)} guns on each other`);
      const buy = box($('armory-action'));
      if (innerWidth > innerHeight && (buy.right > innerWidth + 1 || buy.bottom > innerHeight + 1)) bad.push('the buy button is outside');
      document.querySelector('dialog[open]').close();
      w.cb.onOpenShop(L.getBuildingInteraction('hotel-meo'));
      await wait(150);
      const shop = document.querySelector('#w3d-shop[open] .shop-body');
      for (const e of shop?.querySelectorAll('button') || []) if (e.offsetParent && e.scrollHeight > e.clientHeight + 2) bad.push(`words out of ${e.textContent.slice(0, 20)}`);
      if (!shop) bad.push('no shop');
      document.querySelector('dialog[open]')?.close();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', code: 'KeyB', bubbles: true }));
      await wait(150);
      const keys = [...document.querySelectorAll('.w3d-key')];
      if (!keys.length) bad.push('no keys');
      if (keys.some((k) => [...k.children].some((c) => c.offsetParent && (box(c).left < box(k).left - 1 || box(c).right > box(k).right + 1)))) bad.push('a letter outside its key');
      document.querySelector('dialog[open]')?.close();
      $('w3d-btn-phone').click();
      await wait(100);
      for (const t of document.querySelectorAll('.w3d-tab')) if (t.scrollWidth > t.clientWidth + 1 || t.offsetHeight < 34) bad.push(`tab ${t.textContent.trim()}`);
      $('w3d-phone-close').click();
      $('screen-3d').classList.add('bar-on');
      const place = $('w3d-region-banner');
      place.hidden = false;
      if (getComputedStyle(place).visibility !== 'hidden') bad.push('the place name lies on the fishing bar');
      place.hidden = true;
      $('screen-3d').classList.remove('bar-on');
      return bad;
    });
  }
  await ppage.setViewportSize(size135);
  assert.deepEqual(wins135, { 1280: [], 768: [], 320: [], 568: [] }, `v135: windows on other screens ${JSON.stringify(wins135)}`);
  // V_118: the boards fit a small phone with the largest words: a thumb can hit every square and nothing runs off the side.
  const fit118 = await ppage.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const root = document.documentElement;
    const was = { p: { x: w.player.x, y: w.player.y, z: w.player.z }, yaw: w.cameraYaw, pitch: w.cameraPitch, text: root.style.getPropertyValue('--ui-text'), saved: localStorage.getItem('punch-face:w3d-tables') };
    root.style.setProperty('--ui-text', '1.3');
    w.tables.go();
    w._emitHud();
    const act = document.getElementById('w3d-touch-act');
    const out = { act: [!act.hidden, act.getAttribute('aria-label')] };
    act.click();
    const dlg = document.getElementById('w3d-table');
    out.open = dlg.open;
    const look = () => {
      const r = dlg.getBoundingClientRect(); const body = document.getElementById('table-body');
      return [r.left >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, body.scrollWidth <= body.clientWidth, [...dlg.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width < 43.5 || b.getBoundingClientRect().height < 43.5).map((b) => b.dataset.key)];
    };
    out.list = look();
    dlg.querySelector('[data-key=rules-caro]').click();
    out.rules = look();
    dlg.querySelector('[data-key=back]').click();
    w.tables.turns = 0;
    dlg.querySelector('[data-key=new-oaq-0]').click();
    dlg.querySelector('[data-key=sq-1]').click();
    out.oaq = look();
    dlg.querySelector('[data-key=leave]').click();
    w.tables.turns = 0;
    dlg.querySelector('[data-key=new-caro-0]').click();
    out.caro = look();
    // a finger picks a square, "Đặt" plays it
    const grid = dlg.querySelector('.caro');
    grid.setPointerCapture = () => {};
    const r = grid.getBoundingClientRect();
    const at = { clientX: r.left + r.width * (4.5 / 15), clientY: r.top + r.height * (6.5 / 15), pointerType: 'touch', pointerId: 5, buttons: 1, bubbles: true };
    grid.dispatchEvent(new PointerEvent('pointerdown', at));
    grid.dispatchEvent(new PointerEvent('pointerup', { ...at, buttons: 0 }));
    const n = w.tables.view().now.n;
    dlg.querySelector('[data-key=place]').click();
    out.place = [n, w.tables.view().now.n, w.tables.view().now.last];
    dlg.querySelector('[data-key=leave]').click();
    dlg.querySelector('[data-key=new-cards-0]').click();
    out.cards = look(); // V_119
    dlg.querySelector('[data-key=leave]').click();
    dlg.close();
    w.standUp();
    w.tables.book.solo.clear();
    if (was.saved) localStorage.setItem('punch-face:w3d-tables', was.saved); else localStorage.removeItem('punch-face:w3d-tables');
    root.style.setProperty('--ui-text', was.text);
    Object.assign(w.player, was.p);
    Object.assign(w, { cameraYaw: was.yaw, cameraPitch: was.pitch });
    w._emitHud();
    return out;
  });
  const fits = [true, true, []];
  assert.deepEqual(fit118, { act: [true, 'Chơi cờ'], open: true, list: fits, rules: fits, oaq: fits, caro: fits, cards: fits, place: [0, 1, 6 * 15 + 4] }, `v118 phone: ${JSON.stringify(fit118)}`);
  // V_116: the furniture plan leaves the room in view, the ring of quick phrases fits, and 💬 is only there with company.
  const fit116 = async (pg) => pg.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const inside = (r) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
    const was = { book: w.home.book, p: { x: w.player.x, y: w.player.y, z: w.player.z } };
    const say = document.getElementById('w3d-btn-say');
    const out = { alone: !say.hidden && w.remotePlayers.size === 0 };
    w._upsertRemotePlayer('say116', { name: 'Lan', x: 90, y: 0, z: 90, yaw: 0, skin: w.skinKey, interiorId: null });
    w._emitHud();
    await sleep(300);
    out.shown = !say.hidden;
    say.click();
    const ring = [...document.querySelectorAll('.say-one')].map((b) => b.getBoundingClientRect());
    out.ring = [ring.length, ring.every(inside), Math.min(...ring.map((r) => r.width)) >= 44, ring.some((a, i) => ring.some((b, k) => i < k && Math.hypot(a.x - b.x, a.y - b.y) < a.width - 1))];
    out.words = [...document.querySelectorAll('.say-one')].every((b) => b.lastElementChild.offsetWidth <= b.clientWidth);
    const sent = [];
    const real = w.sendEmote;
    w.sendEmote = (t) => sent.push(t);
    document.querySelector('[data-say]').click();
    w.sendEmote = real;
    out.sent = [sent.length, sent[0]?.includes(' '), document.getElementById('w3d-say').open];
    w._removeRemotePlayer('say116');
    w.home.book = { homes: new Map([['pink-house', { style: 0, cells: new Map([[0, { id: 'sofa', rot: 0, v: 0 }]]) }]]), store: new Map() };
    w.home.go('pink-house');
    for (let i = 0; i < 200 && (!w.activeDoorBuilding || w._doorBusy); i++) await sleep(50);
    w.cb.onHomeDecor();
    for (let i = 0; i < 40; i++) { w._stepCamera(1 / 30); }
    const sheet = document.getElementById('w3d-home').getBoundingClientRect();
    w.camera.updateMatrixWorld();
    const at = { x: -3.3, z: -6.9 }; // the first free spot
    const v = w.camera.position.clone().set(at.x, 0, at.z).project(w.camera);
    const sx = ((v.x + 1) / 2) * innerWidth; const sy = ((1 - v.y) / 2) * innerHeight;
    out.spot = sx > 0 && sx < innerWidth && sy > 0 && sy < innerHeight && !(sx > sheet.left && sx < sheet.right && sy > sheet.top && sy < sheet.bottom);
    const small = [...document.querySelectorAll('#w3d-home button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width < 40 || r.height < 40).length;
    out.sheet = [inside(sheet), small, document.getElementById('home-body').scrollWidth <= document.getElementById('home-body').clientWidth];
    document.getElementById('w3d-home').close();
    w.exitDoorBuilding();
    for (let i = 0; i < 200 && w.activeDoorBuilding; i++) await sleep(50);
    await sleep(500);
    w.home.book = was.book;
    Object.assign(w.player, was.p);
    return out;
  });
  const fits116 = { alone: false, shown: true, ring: [12, true, true, false], words: true, sent: [1, true, false], spot: true, sheet: [true, 0, true] };
  assert.deepEqual(await fit116(ppage), fits116, 'v116: home and phrases on a phone held upright');
  await phone.close();

  // V_26: on a phone in landscape every HUD button takes a tap anywhere on its face (the joystick
  // zone used to lie over hotbar slots, so taps only worked on part of a button), and the page
  // cannot drift-scroll (iOS toolbar scroll shifted where fixed buttons were hit-tested).
  const land = await browser.newContext(quick(devices['iPhone 13 landscape']));
  await quietBook(land);
  const lpage = await land.newPage();
  lpage.on('pageerror', (e) => errors.push(`iphone landscape: ${e.message}`));
  await lpage.goto(URL);
  await lpage.tap('#enter-3d-btn', { force: true });
  await worldOpen(lpage);
  await lpage.waitForFunction(() => document.querySelectorAll('#w3d-hotbar .hb-slot').length === 6, null, { timeout: 180000 });
  const hits26 = await lpage.evaluate(async () => {
    window.scrollTo(0, 120);
    document.scrollingElement.scrollTop = 120;
    await new Promise((r) => setTimeout(r, 150));
    const blocked = [];
    for (const btn of document.querySelectorAll('#screen-3d button')) {
      if (!btn.offsetParent) continue;
      const r = btn.getBoundingClientRect();
      if (r.width < 20 || r.height < 20) continue;
      for (const fy of [0.15, 0.5, 0.85]) for (const fx of [0.2, 0.5, 0.8]) {
        const el = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!el || !(el === btn || btn.contains(el))) blocked.push(`${btn.id || btn.className} @${fx},${fy} under ${el?.id || el?.className || 'nothing'}`);
      }
    }
    return { blocked: blocked.slice(0, 6), scrollY: window.scrollY + document.scrollingElement.scrollTop };
  });
  assert.deepEqual(hits26.blocked, [], 'iphone landscape: nothing lies over a HUD button');
  assert.equal(hits26.scrollY, 0, 'iphone landscape: the page snaps back to scroll 0');
  assert.deepEqual(await fit116(lpage), fits116, 'v116: home and phrases on a phone held sideways');
  // V_55: a rifle scopes 2x-4x; on touch a vertical slider shows while scoped, clear of every button,
  // and dragging it up zooms in.
  {
    await lpage.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      w.combat.lo = { ...w.combat.lo, owned: [...new Set([...w.combat.lo.owned, 'cat-rifle'])] };
      w.combat.equip('cat-rifle');
      w.toggleScope();
    });
    await lpage.waitForSelector('#w3d-scope-slider', { state: 'visible', timeout: 20000 });
    const blocked55 = await lpage.evaluate(() => {
      const ss = document.getElementById('w3d-scope-slider').getBoundingClientRect();
      const out = [];
      for (const btn of document.querySelectorAll('#screen-3d button')) {
        if (!btn.offsetParent) continue;
        const r = btn.getBoundingClientRect();
        if (r.right > ss.left && r.left < ss.right && r.bottom > ss.top && r.top < ss.bottom) out.push(btn.id || btn.className);
      }
      return out;
    });
    assert.deepEqual(blocked55, [], 'V_55: the scope slider overlaps no button');
    const cdp = await land.newCDPSession(lpage);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const box = await lpage.locator('#w3d-scope-slider').boundingBox();
    const x = box.x + box.width / 2;
    const z0 = await lpage.evaluate(() => window.__punchFace.getWorld3D().combat.zoom);
    await touch('touchStart', [{ x, y: box.y + box.height - 6, id: 7 }]);
    for (let i = 1; i <= 8; i++) await touch('touchMove', [{ x, y: box.y + box.height - 6 - i * (box.height / 8), id: 7 }]);
    await touch('touchEnd', []);
    await lpage.waitForFunction(() => window.__punchFace.getWorld3D().combat.zoom === 4, null, { timeout: 20000 });
    const s55 = await lpage.evaluate(() => { const w = window.__punchFace.getWorld3D(); const el = document.getElementById('w3d-scope-slider'); return { range: w.combat.scopeRange, now: el.getAttribute('aria-valuenow'), scoped: w.combat.scoped }; });
    assert.ok(z0 === 2 && s55.scoped && s55.range[0] === 2 && s55.range[1] === 4 && s55.now === '4', `V_55: the slider zooms the rifle 2x to 4x (${JSON.stringify({ z0, ...s55 })})`);
    await lpage.screenshot({ path: process.env.SHOT55 || '/dev/null' }).catch(() => {});
    await lpage.evaluate(() => window.__punchFace.getWorld3D().toggleScope());
    await lpage.waitForSelector('#w3d-scope-slider', { state: 'hidden', timeout: 20000 });
  }
  // V_43: a tap on the full map pins a destination; the radar draws the route; a second tap clears it.
  {
    await lpage.tap('#world3d-minimap');
    await lpage.waitForSelector('#w3d-full-map', { state: 'visible', timeout: 20000 });
    await lpage.waitForFunction(() => document.getElementById('w3d-phone').getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 5000 });
    const box = await lpage.locator('#w3d-full-map').boundingBox();
    const W = await lpage.evaluate(() => document.getElementById('w3d-full-map').width);
    const at = (x, z) => ({ x: box.x + ((x + 525) * W / 1160) * box.width / W, y: box.y + ((z + 335) * W / 1160) * box.height / W });
    let p = at(-150, -170);
    await lpage.touchscreen.tap(p.x, p.y);
    await lpage.waitForFunction(() => Boolean(window.__punchFace.getWorld3D().pin), null, { timeout: 20000 });
    const pin43 = await lpage.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { pin: w.pin, pts: w._pinRoute?.points?.length || 0, onRoad: w._pinRoute?.onRoad, vis: w.pinGroup.visible, goal: w._goalForHud(w.player)?.kind }; });
    assert.ok(Math.abs(pin43.pin.x + 150) < 3 && Math.abs(pin43.pin.z + 170) < 3, `iphone: the pin lands where the map was tapped (${JSON.stringify(pin43.pin)})`);
    assert.ok(pin43.onRoad && pin43.pts >= 3, `iphone: the route follows the roads (${pin43.pts} points)`);
    assert.equal(pin43.vis, true, 'iphone: the pin beacon shows');
    assert.equal(pin43.goal, 'pin', 'the pin becomes the goal');
    p = at(pin43.pin.x, pin43.pin.z);
    await lpage.touchscreen.tap(p.x, p.y);
    await lpage.waitForFunction(() => !window.__punchFace.getWorld3D().pin, null, { timeout: 20000 });
    // V_136: the same with two quick taps (the guard against zooming took the second one away), but a quick drag is no tap.
    {
      const finger = await land.newCDPSession(lpage);
      const send = (type, pts, timestamp) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: pts, timestamp }); // its own clock: 0.1 s between the taps on a slow machine too
      const quick = async (dx) => {
        await lpage.waitForTimeout(800);
        await lpage.evaluate(() => { window.__taps136 = []; window.__ends136 = []; });
        let at = Date.now() / 1000;
        for (const d of [0, dx]) {
          await send('touchStart', [{ ...p }], at);
          if (d) await send('touchMove', [{ x: p.x + d, y: p.y }], at + 0.02);
          await send('touchEnd', [], at + 0.04);
          at += 0.1;
        }
        await lpage.waitForTimeout(500);
        return lpage.evaluate(() => ({ taps: window.__taps136, gap: window.__ends136[1] - window.__ends136[0], pin: Boolean(window.__punchFace.getWorld3D().pin) }));
      };
      await lpage.evaluate(() => {
        document.getElementById('w3d-full-map').addEventListener('click', (e) => window.__taps136?.push([Math.round(e.clientX), Math.round(e.clientY)]));
        document.addEventListener('touchend', (e) => window.__ends136?.push(e.timeStamp), true);
      });
      const two = await quick(0);
      assert.ok(Math.abs(two.gap - 100) < 5, `V_136: the two taps are quick (${two.gap} ms)`);
      assert.deepEqual([two.taps, two.pin], [[0, 1].map(() => [Math.round(p.x), Math.round(p.y)]), false], 'V_136: a quick second tap clears the pin again');
      const drag = await quick(60);
      assert.deepEqual([drag.taps.length, drag.pin], [1, true], 'V_136: a quick drag after a tap is no second tap');
      await lpage.waitForTimeout(800);
      await lpage.touchscreen.tap(p.x, p.y);
      await lpage.waitForFunction(() => !window.__punchFace.getWorld3D().pin, null, { timeout: 20000 });
    }
    // V_48: with no pin the GPS routes to the task or the nearest prize instead.
    await lpage.waitForFunction(() => ['task', 'prize'].includes(window.__punchFace.getWorld3D()._pinRoute?.kind), null, { timeout: 20000 });
    await lpage.tap('#w3d-phone-close');
  }
  // V_27: while the left thumb runs on the joystick, a second finger can still pick a hotbar slot
  // (browsers send no click for a second finger, so main.js fires touch taps on pointerup).
  const mt27 = await (async () => {
    const cdp = await land.newCDPSession(lpage);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const h = lpage.viewportSize().height;
    const thumb = { x: 120, y: h - 90, id: 1 };
    const out = [];
    for (const key of ['3', '4']) { // punch, then the rod: neither is the pistol held at the start
      const before = await lpage.evaluate(() => window.__punchFace.getWorld3D().combat.lo.active);
      const slot = await lpage.evaluate((k) => { const r = document.querySelector(`#w3d-hotbar .hb-slot[data-key="${k}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, key);
      await touch('touchStart', [thumb]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [{ ...thumb, x: thumb.x + i * 10 }]);
      const held = { ...thumb, x: thumb.x + 60 };
      await touch('touchStart', [held, { ...slot, id: 2 }]);
      const sprinting = await lpage.evaluate(() => { const w = window.__punchFace.getWorld3D(); return w.touchSprint && w.touchDive; });
      await touch('touchEnd', [{ ...slot, id: 2 }]); // CDP: touchEnd with one point lifts only that finger; the thumb stays down
      // The switch lands on a later frame: wait on state, not a fixed sleep.
      const switched = await lpage.waitForFunction((b) => window.__punchFace.getWorld3D().combat.lo.active !== b, before, { timeout: 20000, polling: 50 }).then(() => true, () => false);
      out.push({ sprinting, switched, stillHeld: await lpage.evaluate(() => window.__punchFace.getWorld3D().touchSprint), active: await lpage.evaluate(() => window.__punchFace.getWorld3D().combat.lo.active) });
      await touch('touchEnd', []);
      await lpage.waitForTimeout(120);
    }
    return out;
  })();
  assert.deepEqual(mt27.map((r) => r.sprinting), [true, true], 'iphone landscape: a full joystick push sprints (and dives the parachute) during the tap');
  assert.deepEqual(await lpage.evaluate(() => ['w3d-touch-sprint', 'w3d-touch-cam', 'w3d-touch-cam-foot'].filter((id) => document.getElementById(id))), [], 'iphone landscape: no sprint or camera-mode buttons on touch (V_27)');
  assert.deepEqual(mt27.map((r) => r.stillHeld), [true, true], 'iphone landscape: the thumb was still running when the slot switched');
  assert.deepEqual(mt27.map((r) => r.switched), [true, true], `iphone landscape: a second-finger tap switches the hotbar slot while running ${JSON.stringify(mt27)}`);
  // V_30: thumb on the joystick pushing sideways, a second finger slowly dragging the view (1 px steps,
  // as on 120 Hz screens): the drag turns the view as it does alone, and the foot follow camera
  // no longer spins it away.
  const drag30 = await (async () => {
    const cdp = await land.newCDPSession(lpage);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const { h, pt } = await lpage.evaluate(() => {
      let pt = null;
      for (let y = innerHeight * 0.2; y < innerHeight * 0.7 && !pt; y += 10) for (let x = innerWidth * 0.5; x < innerWidth * 0.8; x += 10) { if (document.elementFromPoint(x, y)?.id === 'world3d-canvas') { pt = { x, y }; break; } }
      return { h: innerHeight, pt };
    });
    const yaw = () => lpage.evaluate(() => window.__punchFace.getWorld3D().cameraYaw);
    const run = async (joy) => {
      const thumb = joy ? [{ x: 160, y: h - 90, id: 1 }] : [];
      if (joy) { await touch('touchStart', [{ x: 120, y: h - 90, id: 1 }]); await touch('touchMove', thumb); await lpage.waitForTimeout(300); }
      await touch('touchStart', [...thumb, { ...pt, id: 2 }]);
      let y0 = 0;
      for (let i = 1; i <= 40; i++) {
        await touch('touchMove', [...thumb, { x: pt.x - i, y: pt.y, id: 2 }]);
        await lpage.waitForTimeout(8);
        if (i === 8) { await lpage.waitForTimeout(100); y0 = await yaw(); }
      }
      await lpage.waitForTimeout(100);
      const d = (await yaw()) - y0;
      if (joy) await touch('touchEnd', [{ ...pt, id: 2 }]);
      await touch('touchEnd', []);
      await lpage.waitForTimeout(300);
      return +d.toFixed(3);
    };
    return { pt, solo: await run(false), joy: await run(true) };
  })();
  assert.ok(drag30.pt && drag30.solo > 0.15 && Math.abs(drag30.joy - drag30.solo) < 0.06, `V_30 iphone landscape: a slow drag turns the view the same with the joystick held ${JSON.stringify(drag30)}`);
  // V_39 (owner: "sometimes I can't drag the view while running"): with the joystick running sideways,
  // a second finger that starts on a thumb button or inside the joystick's zone becomes a look drag
  // (the button's tap does not fire), and after the finger lifts the follow camera waits before it
  // turns the view back (it used to undo the drag at once, or spin the view when the drag was dropped).
  const look39 = await (async () => {
    const cdp = await land.newCDPSession(lpage);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const info = await lpage.evaluate(() => {
      let canvas = null;
      for (let y = innerHeight * 0.2; y < innerHeight * 0.7 && !canvas; y += 10) for (let x = innerWidth * 0.55; x < innerWidth * 0.8; x += 10) if (document.elementFromPoint(x, y)?.id === 'world3d-canvas') { canvas = { x, y }; break; }
      const btn = [...document.querySelectorAll('#w3d-touch .w3d-touch-right button:not([data-hold])')].find((b) => b.getBoundingClientRect().width > 0);
      const r = btn.getBoundingClientRect();
      window.__btnClicks39 = 0;
      btn.addEventListener('click', () => { window.__btnClicks39++; });
      const z = document.getElementById('w3d-joy-zone').getBoundingClientRect();
      return { h: innerHeight, canvas, btn: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, zone: { x: z.right - 30, y: z.top + 30 } };
    });
    const yaw = () => lpage.evaluate(() => window.__punchFace.getWorld3D().cameraYaw);
    const t0 = { x: 90, y: info.h - 80, id: 1 };
    const thumb = { x: 130, y: info.h - 80, id: 1 };
    const run = async (start) => {
      await touch('touchStart', [t0]); await touch('touchMove', [thumb]);
      await lpage.waitForTimeout(300);
      const y0 = await yaw();
      await touch('touchStart', [thumb, { ...start, id: 2 }]);
      for (let i = 1; i <= 30; i++) { await touch('touchMove', [thumb, { x: start.x - i * 4, y: start.y, id: 2 }]); await lpage.waitForTimeout(10); }
      const y1 = await yaw();
      await touch('touchEnd', [{ x: start.x - 120, y: start.y, id: 2 }]);
      const e0 = await lpage.evaluate(() => window.__punchFace.getWorld3D().elapsed);
      await lpage.waitForFunction((e) => window.__punchFace.getWorld3D().elapsed > e + 0.6, e0, { timeout: 180000 });
      const y2 = await yaw();
      await touch('touchEnd', []);
      await lpage.waitForTimeout(300);
      return { drag: +(y1 - y0).toFixed(3), after: +(y2 - y1).toFixed(3) };
    };
    const out = { canvas: await run(info.canvas), btn: await run(info.btn), zone: await run(info.zone) };
    out.btnClicks = await lpage.evaluate(() => window.__btnClicks39);
    // V_39 fix: a sideways push held for 3 s of game time strafes; the follow camera used to spin the view the whole time.
    await touch('touchStart', [t0]); await touch('touchMove', [thumb]);
    const s0 = await lpage.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { yaw: w.cameraYaw, t: w.elapsed }; });
    await lpage.waitForFunction((t) => window.__punchFace.getWorld3D().elapsed > t + 3, s0.t, { steps: TURBO, timeout: 180000 });
    out.sideSpin = +((await yaw()) - s0.yaw).toFixed(3);
    await touch('touchEnd', []);
    return out;
  })();
  for (const k of ['canvas', 'btn', 'zone']) {
    assert.ok(look39[k].drag > 0.15, `V_39 iphone landscape: a look drag from the ${k} turns the view while running ${JSON.stringify(look39)}`);
    assert.ok(Math.abs(look39[k].after) < 0.1, `V_39 iphone landscape: the follow camera waits after a ${k} drag lifts ${JSON.stringify(look39)}`);
  }
  assert.ok(Math.abs(look39.sideSpin) < 0.05, `V_39: running sideways does not spin the view ${JSON.stringify(look39)}`);
  assert.equal(look39.btnClicks, 0, `V_39: a finger that drags off a button does not tap it ${JSON.stringify(look39)}`);
  // V_40 (owner: "it does not feel my finger" with the joystick held): a drag that starts on the attack
  // button turns the view and keeps firing; a left thumb that lands on the view just above the joystick
  // zone runs the stick (it used to take the look and make the right thumb a pinch); when every finger
  // lifts, the router holds none.
  const look40 = await (async () => {
    const cdp = await land.newCDPSession(lpage);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const info = await lpage.evaluate(() => {
      const a = document.getElementById('w3d-touch-attack').getBoundingClientRect();
      const z = document.getElementById('w3d-joy-zone').getBoundingClientRect();
      let canvas = null;
      for (let y = innerHeight * 0.2; y < innerHeight * 0.6 && !canvas; y += 10) for (let x = innerWidth * 0.55; x < innerWidth * 0.8; x += 10) if (document.elementFromPoint(x, y)?.id === 'world3d-canvas') { canvas = { x, y }; break; }
      const above = { x: (z.left + z.right) / 2, y: z.top - 24 };
      return { attack: { x: a.left + a.width / 2, y: a.top + a.height / 2 }, zone: z.toJSON(), canvas, above, aboveIsCanvas: document.elementFromPoint(above.x, above.y)?.id === 'world3d-canvas' };
    });
    const state = () => lpage.evaluate(() => { const w = window.__punchFace.getWorld3D(); return { yaw: w.cameraYaw, move: Math.hypot(w.touchMove?.x || 0, w.touchMove?.y || 0), trigger: document.getElementById('w3d-touch-attack').classList.contains('active'), fingers: w._fingers.fingers.size }; });
    const out = {};
    // 1. Joystick held, right thumb drags from the attack button.
    const t0 = { x: 90, y: info.zone.bottom - 60, id: 1 };
    const thumb = { ...t0, x: t0.x + 40 };
    await touch('touchStart', [t0]); await touch('touchMove', [thumb]);
    const a0 = await state();
    await touch('touchStart', [thumb, { ...info.attack, id: 2 }]);
    for (let i = 1; i <= 20; i++) await touch('touchMove', [thumb, { x: info.attack.x - i * 5, y: info.attack.y, id: 2 }]);
    const a1 = await state();
    await touch('touchEnd', [{ x: info.attack.x - 100, y: info.attack.y, id: 2 }]);
    await touch('touchEnd', []);
    out.attack = { turn: +(a1.yaw - a0.yaw).toFixed(3), trigger: a1.trigger };
    // 2. Left thumb lands on the view above the zone, right thumb drags the view.
    await touch('touchStart', [{ ...info.above, id: 1 }]);
    await touch('touchMove', [{ ...info.above, x: info.above.x + 40, id: 1 }]);
    const left = { ...info.above, x: info.above.x + 40, id: 1 };
    const b0 = await state();
    await touch('touchStart', [left, { ...info.canvas, id: 2 }]);
    for (let i = 1; i <= 20; i++) await touch('touchMove', [left, { x: info.canvas.x - i * 5, y: info.canvas.y, id: 2 }]);
    const b1 = await state();
    await touch('touchEnd', [{ x: info.canvas.x - 100, y: info.canvas.y, id: 2 }]);
    await touch('touchEnd', []);
    out.above = { isCanvas: info.aboveIsCanvas, move: +b1.move.toFixed(2), turn: +(b1.yaw - b0.yaw).toFixed(3) };
    await lpage.waitForTimeout(100);
    out.after = await state();
    return out;
  })();
  assert.ok(look40.attack.turn > 0.15 && look40.attack.trigger, `V_40 iphone landscape: a drag from the attack button turns the view and keeps firing ${JSON.stringify(look40)}`);
  assert.ok(look40.above.isCanvas && look40.above.move > 0.3, `V_40 iphone landscape: a thumb just above the joystick zone runs the stick ${JSON.stringify(look40)}`);
  assert.ok(look40.above.turn > 0.15, `V_40 iphone landscape: ...and the right thumb still turns the view ${JSON.stringify(look40)}`);
  assert.equal(look40.after.fingers, 0, `V_40: no finger is left in the router after every finger lifts ${JSON.stringify(look40)}`);
  // Hearts and stamina sit just above the hotbar on phones too (Minecraft layout), not under the minimap.
  await lpage.waitForFunction(() => document.getElementById('w3d-status')?.getBoundingClientRect().width > 0, null, { timeout: 20000 });
  const rows26 = await lpage.evaluate(() => {
    const st = document.getElementById('w3d-status').getBoundingClientRect();
    const hb = document.getElementById('w3d-hotbar').getBoundingClientRect();
    return { st: [st.left, st.top, st.right, st.bottom], hb: [hb.left, hb.top, hb.right, hb.bottom],
      inMap: Boolean(document.getElementById('w3d-status').closest('.w3d-minimap-wrap')) };
  });
  assert.equal(rows26.inMap, false, 'iphone landscape: the status rows are not under the minimap');
  assert.ok(rows26.st[3] <= rows26.hb[1] + 1 && rows26.hb[1] - rows26.st[3] < 40, `iphone landscape: status rows sit just above the hotbar ${JSON.stringify(rows26)}`);
  assert.ok(Math.abs((rows26.st[0] + rows26.st[2]) / 2 - (rows26.hb[0] + rows26.hb[2]) / 2) < 4 && rows26.st[2] - rows26.st[0] <= rows26.hb[2] - rows26.hb[0] + 12, `iphone landscape: status rows centred on the hotbar ${JSON.stringify(rows26)}`);
  await land.close();

  // V_17: on an iPad the car camera starts behind the car, and a resting finger doesn't freeze it.
  const ipad = await browser.newContext(quick(devices['iPad Pro 11 landscape']));
  await quietBook(ipad);
  const ipage = await ipad.newPage();
  ipage.on('pageerror', (e) => errors.push(`ipad: ${e.message}`));
  await ipage.goto(URL);
  await ipage.click('#enter-3d-btn', { force: true });
  await worldOpen(ipage);
  await ipage.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.cars?.length > 0);
  // V_61 (owner: on iPad the hearts and hotbar sat mid-screen): the block stands on the bottom edge.
  await ipage.waitForFunction(() => document.getElementById('w3d-hotbar')?.children.length > 0, null, { timeout: 20000 });
  const ipadBar = await ipage.evaluate(() => { const r = document.getElementById('w3d-hotbar-wrap').getBoundingClientRect(); return { bottom: Math.round(innerHeight - r.bottom), top: Math.round(r.top), vh: innerHeight }; });
  assert.ok(ipadBar.bottom >= 0 && ipadBar.bottom < 40 && ipadBar.top > ipadBar.vh * 0.75, `ipad: the hotbar block sits on the bottom edge ${JSON.stringify(ipadBar)}`);
  const camEnter = await ipage.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const land = (c) => !['boat', 'heli', 'plane'].includes(c.kind) && !c.station && !c.patrol;
    const car = w.cars.find((c) => land(c) && !c.npcDriver) || w.cars.find(land);
    car.ai = false; car.speed = 0;
    w.player.x = car.x + Math.sin(car.yaw) * 3; w.player.z = car.z + Math.cos(car.yaw) * 3; w.player.y = 0;
    w.cameraYaw = car.yaw; // standing at the nose, looking back at the car
    w.toggleVehicle();
    const d = Math.atan2(Math.sin(w.cameraYaw - car.yaw - Math.PI), Math.cos(w.cameraYaw - car.yaw - Math.PI));
    w.dragging = true; w.dragPointerId = 99; w._lastDragMoveAt = w.elapsed - 5; // finger resting on the view
    w.setTouchDrive({ throttle: 1, steer: 1 });
    return { inCar: Boolean(w.inCar), err: Math.abs(d), goalHidden: document.getElementById('w3d-goal')?.hidden !== false, t0: w.elapsed, x0: car.x, z0: car.z };
  });
  assert.ok(camEnter.inCar, 'ipad: got in the car');
  assert.ok(camEnter.err < 0.01, `ipad: camera starts behind the car (off by ${camEnter.err})`);
  // V_39: wait on game time, not wall time. CI's software renderer runs a big iPad canvas at about
  // 1 fps (dt is capped at 0.05 s), so 2.5 s of wall time was only a few frames of driving there.
  await ipage.waitForFunction((t0) => window.__punchFace.getWorld3D().elapsed >= t0 + 2.5, camEnter.t0, { steps: TURBO, timeout: 180000 });
  const camDrive = await ipage.evaluate(({ x0, z0 }) => {
    const w = window.__punchFace.getWorld3D();
    const c = w.inCar;
    const d = Math.atan2(Math.sin(w.cameraYaw - c.yaw - Math.PI), Math.cos(w.cameraYaw - c.yaw - Math.PI));
    return { err: Math.abs(d), speed: c.speed, moved: Math.hypot(c.x - x0, c.z - z0), goalHidden: document.getElementById('w3d-goal')?.hidden !== false };
  }, camEnter);
  // Driven, not "speed > 3": in 2.5 s of full steer the car can bounce off a wall and roll backwards.
  assert.ok(camDrive.moved > 3, `ipad: car drives ${JSON.stringify(camDrive)}`);
  assert.ok(camDrive.err < 0.8, `ipad: camera follows behind while turning with a resting finger (off by ${camDrive.err})`);
  assert.ok(camEnter.goalHidden && camDrive.goalHidden, 'ipad: no goal hint chip over the road');
  await ipad.close();

  // V_33: on a landscape phone (about 375 px tall) the whole prize card, Okay button included, fits on screen.
  for (const devName of ['iPhone SE (3rd gen) landscape', 'iPhone 15 Pro Max landscape']) {
    const dev = devices[devName] || devices['iPhone 13 landscape'];
    const cardCtx = await browser.newContext(quick(dev));
    await quietBook(cardCtx);
    const cardPage = await cardCtx.newPage();
    cardPage.on('pageerror', (e) => errors.push(`card: ${e.message}`));
    await cardPage.goto(URL);
    await cardPage.click('#enter-btn', { force: true });
    await cardPage.waitForSelector('#screen-game.active');
    for (const i of [0, 1]) {
      await cardPage.evaluate((k) => { const { game, popup } = window.__punchFace; popup.push({ reward: game.rewards[k], at: game.rewards[k].score }); }, i);
      await cardPage.waitForSelector('#reward-layer:not([hidden])');
      await cardPage.waitForTimeout(700); // the card pops in
      const fit = await cardPage.evaluate(() => {
        const c = document.getElementById('reward-card').getBoundingClientRect();
        const ok = document.getElementById('reward-ok').getBoundingClientRect();
        return { top: c.top, bottom: c.bottom, okBottom: ok.bottom, h: innerHeight, scroll: document.getElementById('reward-card').scrollHeight - document.getElementById('reward-card').clientHeight };
      });
      assert.ok(fit.top >= 0 && fit.bottom <= fit.h && fit.okBottom <= fit.h && fit.scroll <= 1, `${devName}: prize card ${i + 1} fits (${JSON.stringify(fit)})`);
      await cardPage.click('#reward-ok');
      await cardPage.waitForSelector('#reward-layer', { state: 'hidden' });
    }
    await cardCtx.close();
  }

  // ?perf=1 on an iPhone 15 Pro Max in landscape: the readout sits clear of every HUD button, the
  // bench runs, and its results card fits one screenshot.
  const perfCtx = await browser.newContext({ ...(devices['iPhone 15 Pro Max landscape'] || devices['iPhone 13 landscape']) }); // V_126: at its real scale
  await quietBook(perfCtx);
  const perfPage = await perfCtx.newPage();
  perfPage.on('pageerror', (e) => errors.push(`perf: ${e.message}`));
  await perfPage.goto(URL + (URL.includes('?') ? '&' : '?') + 'perf=1');
  await perfPage.click('#enter-3d-btn', { force: true });
  await worldOpen(perfPage);
  await perfPage.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.perfHud, null, { timeout: 180000 });
  await perfPage.waitForFunction(() => /fps/.test(document.getElementById('perf-hud').textContent), null, { timeout: 180000 });
  const perfLayout = await perfPage.evaluate(() => {
    const hud = document.getElementById('perf-hud').getBoundingClientRect();
    const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const over = [...document.querySelectorAll('#screen-3d button')]
      .filter((b) => b.offsetParent && b.getBoundingClientRect().width > 0 && hit(hud, b.getBoundingClientRect()))
      .map((b) => b.id || b.className);
    return { over, pe: getComputedStyle(document.getElementById('perf-hud')).pointerEvents };
  });
  assert.deepEqual(perfLayout.over, [], `perf readout covers no HUD button (${perfLayout.over})`);
  assert.equal(perfLayout.pe, 'none', 'perf readout lets taps through');
  const perfRun = await perfPage.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    const h = w.perfHud;
    h.startBench();
    const locked = w._adaptiveRes?.locked;
    for (let i = 0; i < 2000; i++) h.afterFrame(i % 300 === 0 ? 50 : 16.7, 5);
    for (let k = 0; k < 61 && h.benching; k++) h.beforeStep(0.016, 1000);
    const box = document.querySelector('#perf-card .box');
    return { locked, after: w._adaptiveRes?.locked, verdict: h.lastReport?.verdict, text: h.lastReport?.text, fits: box && box.scrollHeight <= box.clientHeight + 1 && box.getBoundingClientRect().bottom <= innerHeight };
  });
  await perfPage.click('#perf-card [data-act="close"]');
  assert.equal(perfRun.locked, true, 'the bench locks the resolution');
  assert.equal(perfRun.after, false, 'and unlocks it after');
  assert.equal(perfRun.verdict, 'pass');
  assert.match(perfRun.text, /VanVao bench v\d+/);
  assert.match(perfRun.text, /mốc 30 fps/, 'V_126: a phone is measured against 30');
  assert.match(perfRun.text, / · ×1\.5 /, 'and drawn at a phone\'s real sharpness');
  assert.ok(perfRun.fits, 'the results card fits the landscape phone screen');
  assert.equal(await perfPage.evaluate(() => Boolean(document.getElementById('perf-card'))), false, 'card closes');
  await perfCtx.close();
  // V_68: the save code in MeoOS > Đài copies every saved entry and a pasted code (two presses) brings
  // them back after the reload. A fresh iPhone context, so the reload cannot disturb the checks above.
  {
    const svCtx = await browser.newContext(quick(devices['iPhone 13 landscape']));
    await svCtx.addInitScript(() => { if (!localStorage.getItem('punch-face:comfort')) localStorage.setItem('punch-face:comfort', '{"festival":"off"}'); });
    const sv = await svCtx.newPage();
    sv.on('pageerror', (e) => errors.push(`save code: ${e.message}`));
    await sv.goto(URL);
    await sv.tap('#enter-3d-btn', { force: true });
    await worldOpen(sv);
    await sv.waitForFunction(() => document.querySelectorAll('#w3d-hotbar .hb-slot').length === 6, null, { timeout: 180000 });
    await sv.evaluate(() => localStorage.setItem('punch-face:v68-probe', 'before'));
    // V_78: this save is empty, so the guide is on: five steps, each paid once, then it is gone for good.
    await sv.waitForFunction(() => window.__punchFace.getWorld3D().guide.step && !document.getElementById('w3d-guide-hand').hidden, null, { timeout: 180000 });
    const guide78 = await sv.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      const seen = [];
      const paid = [];
      const tick = () => { const c = w.cash; for (let i = 0; i < 3 && w.guide.step?.id === seen.at(-1); i++) w.guide.tick(0.25); paid.push(w.cash - c); };
      const { x, z } = w.player;
      for (const act of [
        () => { w.guide.walked = 6; },
        () => { const c = w.cars.find((v) => v.id === 'pink-sports'); Object.assign(w.player, { x: c.x + 2, z: c.z }); w.toggleVehicle(c); },
        () => { w.guide.tick(0.25); Object.assign(w.inCar, w.guide.place); },
        () => { w.toggleVehicle(); w.guide.tick(0.25); Object.assign(w.player, w.guide.place); w.buyStreetSnack(); },
        () => { w.setMenuOpen(true); },
      ]) { seen.push(w.guide.step?.id); act(); tick(); }
      w.setMenuOpen(false);
      Object.assign(w.player, { x, z });
      return { seen, paid, over: w.guide.on === false && document.getElementById('w3d-guide').hidden && !w.pinGroup.visible };
    });
    assert.deepEqual(guide78, { seen: ['walk', 'car', 'drive', 'snack', 'phone'], paid: [20, 20, 20, 20, 100], over: true }, 'v78: the first five minutes');
    // V_101: the action button does what it shows: onto a buffalo and off, then the stall with thumbs only.
    const act101 = async (glyph, done) => {
      await sv.waitForFunction((g) => { const b = document.getElementById('w3d-touch-act'); return !b.hidden && b.dataset.glyphOn === g; }, glyph, { timeout: 180000 });
      await sv.tap('#w3d-touch-act');
      await sv.waitForFunction(done, null, { timeout: 180000 });
    };
    const home101 = await sv.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      const b = w.animals.herd[0];
      const { x, y, z } = w.player;
      Object.assign(w.player, { x: b.x + 1.5, y: 0, z: b.z });
      return { x, y, z };
    });
    await act101('buffalo', () => window.__punchFace.getWorld3D().animals.mounted);
    await act101('exit', () => !window.__punchFace.getWorld3D().animals.mounted);
    await sv.evaluate(() => Object.assign(window.__punchFace.getWorld3D().player, { x: -18.6, y: 0, z: 20 }));
    await act101('hand', () => window.__punchFace.getWorld3D().range.st?.t > 1);
    await sv.tap('#w3d-touch-attack');
    await sv.waitForFunction(() => window.__punchFace.getWorld3D().range.st?.shots === 1, null, { timeout: 20000 });
    await act101('exit', () => !window.__punchFace.getWorld3D().range.on);
    assert.equal(await sv.evaluate((p) => { const w = window.__punchFace.getWorld3D(); Object.assign(w.player, p); return w.cameraMode; }, home101), 'normal', 'v101: leaving the stall gives the view back');
    // V_102: the same button talks to a neighbour, twice, and their page in the phone can put the favour off.
    await sv.evaluate(() => { const w = window.__punchFace.getWorld3D(); const n = w.neighbours.list[1]; Object.assign(w.player, { x: n.x + 1.4, y: 0, z: n.z }); });
    await act101('talk', () => window.__punchFace.getWorld3D().neighbours.met);
    await act101('talk', () => window.__punchFace.getWorld3D().neighbours.job);
    await sv.tap('#w3d-btn-phone');
    await sv.tap('#tab-dex');
    await sv.waitForFunction(() => document.querySelectorAll('#hood-list .hood').length === 12 && !document.getElementById('hood-drop').hidden, null, { timeout: 20000 });
    const small102 = await sv.evaluate(() => [...document.querySelectorAll('.hood-go, #hood-drop')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).length);
    assert.equal(small102, 0, 'v102: buttons for a thumb');
    await sv.evaluate(() => document.getElementById('hood-drop').scrollIntoView({ block: 'center' }));
    await sv.tap('#hood-drop');
    assert.deepEqual(await sv.evaluate((p) => { const w = window.__punchFace.getWorld3D(); Object.assign(w.player, p); return [w.neighbours.job, w.neighbours.list[1].held, document.getElementById('hood-drop').hidden, w.neighbours.cat.visible]; }, home101), [null, false, true, false], 'v102: later is fine');
    // V_104: a story by thumb: hello, listen, a choice, and its page in the phone. The save code carries it to the next open.
    await sv.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      w.setMenuOpen(false);
      document.getElementById('w3d-btn-phone').click();
      const n = w.neighbours.list.find((q) => q.resident.id === 'diem-quynh');
      window.__tale104 = { ...w.player };
      w.neighbours.book.total = 1;
      Object.assign(w.player, { x: n.x - 1.2, y: 0, z: n.z });
    });
    await act101('talk', () => window.__punchFace.getWorld3D().neighbours.met?.resident.id === 'diem-quynh');
    await act101('talk', () => window.__punchFace.getWorld3D().stories.open);
    // Frames of a second: the browser's own click comes long after the tap was answered, on the button that is there by then.
    await sv.evaluate(() => { window.__slow104 = true; const f = () => { const t = performance.now(); while (performance.now() - t < 900); if (window.__slow104) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    for (const [i, n] of [1, 1, 2].entries()) {
      await sv.waitForFunction((k) => { const t = window.__punchFace.getWorld3D().stories.talk; return t?.i === k && performance.now() - t.at > 400; }, i, { timeout: 20000 });
      assert.equal(await sv.evaluate(() => document.querySelectorAll('#w3d-story-acts button').length), n);
      const fits104 = await sv.evaluate(() => {
        const box = document.getElementById('w3d-story').getBoundingClientRect();
        const small = [...document.querySelectorAll('#w3d-story button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).length;
        return { small, inside: box.top >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth, half: box.height < innerHeight * 0.6 };
      });
      assert.deepEqual(fits104, { small: 0, inside: true, half: true }, 'v104: the words fit a landscape phone and leave the city in view');
      await sv.tap('#w3d-story-acts button');
      if (i) continue;
      await sv.waitForTimeout(3000);
      assert.equal(await sv.evaluate(() => { window.__slow104 = false; return window.__punchFace.getWorld3D().stories.talk?.i; }), 1, 'v104: one tap, one line, also on a slow phone');
    }
    await sv.waitForFunction(() => { const s = window.__punchFace.getWorld3D().stories; return !s.open && s.book.on === 'hat'; }, null, { timeout: 20000 });
    await sv.evaluate(() => Object.assign(window.__punchFace.getWorld3D().player, window.__tale104));
    await sv.tap('#w3d-btn-phone');
    await sv.tap('#tab-dex');
    await sv.waitForFunction(() => document.querySelector('#tale-list .tale.on')?.textContent.includes('Bước 1/5'), null, { timeout: 20000 });
    assert.equal(await sv.evaluate(() => [...document.querySelectorAll('.tale-btn, .tale summary')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 43.5 || r.height < 39.5; }).length), 0, 'v104: buttons for a thumb');
    // V_70: the map pane is taller than the phone, and the tab row used to shrink to half its height.
    await sv.tap('#tab-map');
    const tabs70 = await sv.evaluate(() => {
      const row = document.querySelector('.w3d-phone-tabs').getBoundingClientRect();
      const tab = document.getElementById('tab-map').getBoundingClientRect();
      const call = document.getElementById('w3d-call-car').getBoundingClientRect();
      const box = document.getElementById('w3d-phone').getBoundingClientRect();
      return { fits: tab.bottom <= row.bottom + 0.5, call: call.bottom <= box.bottom, row: row.height, tab: tab.height };
    });
    assert.ok(tabs70.fits, `v70: the tab row shows whole tabs on a landscape phone (${JSON.stringify(tabs70)})`);
    assert.ok(tabs70.call, 'v70: the call-my-car button shows without scrolling');
    // V_72: the city book. A goal pays and shows, and it is in the save (so also in the save code).
    const book72 = await sv.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      const cash = w.cash;
      w.note('stunts');
      const won = w.book.flush(true);
      return { paid: w.cash - cash, owed: won.reduce((n, x) => n + x.cash, 0), won: won.length };
    });
    assert.ok(book72.won >= 1 && book72.paid === book72.owed && book72.paid > 0, `v72: a finished goal pays once (${JSON.stringify(book72)})`);
    await sv.tap('#tab-dex');
    await sv.waitForFunction(() => document.querySelectorAll('#book-groups .book-goal').length > 30 && Number(document.getElementById('book-count').textContent.split('/')[0]) > 0, null, { timeout: 20000 });
    assert.ok(await sv.evaluate(() => { const e = document.getElementById('pane-dex'); return e.scrollWidth <= e.clientWidth + 1; }), 'v72: the book fits the phone');
    // V_72: on a touch device the open menu halves the frame rate while you stand (V_125: only there). iOS can drop a finger without a word: the other one frees it.
    const calm72 = await sv.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      const now = performance.now();
      const menu = w._restFrameMs(now);
      w.setMenuOpen(false);
      const out = { menu, play: w._restFrameMs(now) };
      w.setMenuOpen(true);
      return out;
    });
    assert.deepEqual(calm72, { menu: 30, play: 0 }, 'v72: the menu rests the frame rate, play does not');
    await sv.tap('#tab-radio');
    // V_78: comfort settings, set by thumb; the save code must carry them.
    for (const [key, value] of [['text', 130], ['buttons', 115], ['side', 'left'], ['shake', 'low'], ['autoGas', true]]) await sv.tap(`#w3d-comfort [data-set="${key}"][data-value="${value}"]`);
    await sv.tap('#w3d-save-copy');
    const code68 = await sv.inputValue('#w3d-save-code');
    assert.match(code68, /^VVC1\.[0-9a-z]+\.[A-Za-z0-9+/=]+$/, 'v68: copy shows a save code');
    assert.ok(await sv.isHidden('#w3d-save-apply'), 'v68: no apply button while copying');
    assert.ok(/(giữ|copy mã lưu)/.test(await sv.textContent('#w3d-save-status')), 'v68: the status line says where saves stand');
    await sv.evaluate(() => { localStorage.setItem('punch-face:v68-probe', 'after'); localStorage.removeItem('punch-face:w3d-progress'); localStorage.removeItem('punch-face:comfort'); });
    await sv.tap('#w3d-save-paste');
    await sv.fill('#w3d-save-code', `  ${code68.slice(0, 40)}\n${code68.slice(40)}  `);
    await sv.tap('#w3d-save-apply');
    assert.match(await sv.textContent('#w3d-save-apply'), /lần nữa/, 'v68: the first press only arms the button');
    assert.equal(await sv.evaluate(() => localStorage.getItem('punch-face:v68-probe')), 'after', 'v68: nothing changes on the first press');
    // V_134: the device is full halfway through: the old progress is back, a message says so, the city goes on.
    await sv.evaluate(() => { const real = Storage.prototype.setItem; window.__roomAgain = () => { Storage.prototype.setItem = real; }; Storage.prototype.setItem = function set(k, v) { if (v === 'before') throw new DOMException('full', 'QuotaExceededError'); real.call(this, k, v); }; });
    await sv.tap('#w3d-save-apply');
    const full134 = await sv.evaluate(() => { window.__roomAgain(); return { probe: localStorage.getItem('punch-face:v68-probe'), book: localStorage.getItem('punch-face:w3d-progress') != null, runs: window.__punchFace.getWorld3D().running, told: document.body.innerText.includes('Tiến trình cũ vẫn còn nguyên'), button: document.getElementById('w3d-save-apply').textContent }; });
    assert.ok(full134.probe === 'after' && full134.runs && full134.told && !/lần nữa/.test(full134.button), `v134: a code that does not fit changes nothing (${JSON.stringify(full134)})`);
    await sv.tap('#w3d-save-apply');
    await Promise.all([sv.waitForEvent('load', { timeout: 20000 }), sv.tap('#w3d-save-apply')]);
    assert.equal(await sv.evaluate(() => localStorage.getItem('punch-face:v68-probe')), 'before', 'v68: the code restored the saved entry after the reload');
    assert.ok(await sv.evaluate(() => JSON.parse(localStorage.getItem('punch-face:w3d-progress') || '{}').nums?.stunts >= 1), 'v72: the save code brings the city book back');
    await sv.evaluate(() => localStorage.removeItem('punch-face:v68-probe'));
    // V_72: a stick finger that iOS loses is freed as soon as another finger reports in.
    await sv.tap('#enter-3d-btn', { force: true });
    await worldOpen(sv);
    await sv.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.combat, null, { timeout: 180000 });
    // V_104: the city opens with a story half done and goes on there.
    await sv.waitForFunction(() => document.getElementById('w3d-fare-chip').textContent.includes('Lấy trà gừng'), null, { timeout: 180000 });
    assert.deepEqual(await sv.evaluate(() => { const w = window.__punchFace.getWorld3D(); const had = Boolean(w._ringPlace); w.stories.pause(); return [had, w._ringPlace === w.stories.ringAt, w.stories.book.runs.get('hat').step]; }), [true, false, 1], 'v104: a saved story goes on after a reload');
    const comfort78 = await sv.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      const joy = document.getElementById('w3d-joy').getBoundingClientRect();
      const css = getComputedStyle(document.documentElement);
      const got = { ...w.comfort, uiText: css.getPropertyValue('--ui-text').trim(), uiBtn: css.getPropertyValue('--ui-btn').trim(), stickRight: joy.left > innerWidth / 2, joy: joy.right <= innerWidth };
      w.setComfort({ text: 100, buttons: 100, side: 'right', shake: 'full', autoGas: false });
      window.__punchFace.applyComfort();
      return got;
    });
    assert.deepEqual(comfort78, { text: 130, buttons: 115, side: 'left', shake: 'low', calm: false, autoGas: true, buzz: true, captions: false, festival: 'off', mouse: 'normal', arrows: 'walk', quality: 'auto', uiText: '1.3', uiBtn: '1.15', stickRight: true, joy: true }, 'v78: comfort settings come back with the save code');
    const ghost72 = await sv.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      const joy = document.getElementById('w3d-joy');
      const cv = document.getElementById('world3d-canvas');
      const ptr = (type, id, x, y, el) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
      const fingers = (type, list) => {
        const touches = list.map(([x, y], identifier) => new Touch({ identifier, target: cv, clientX: x, clientY: y }));
        cv.dispatchEvent(new TouchEvent(type, { touches, changedTouches: touches, targetTouches: touches, bubbles: true, cancelable: true }));
      };
      const r = joy.getBoundingClientRect();
      const x = r.left + Math.min(110, r.width / 2);
      const y = r.top + r.height / 2;
      ptr('pointerdown', 71, x, y, joy);
      ptr('pointermove', 71, x, y - 60, joy);
      ptr('pointerdown', 72, 500, 150, cv);
      fingers('touchstart', [[x, y - 60], [500, 150]]);
      const held = w.touchMove.y;
      fingers('touchmove', [[502, 150]]);
      const after = w.touchMove.y;
      ptr('pointerup', 72, 502, 150, cv);
      return { held, after };
    });
    assert.ok(ghost72.held < -0.5 && ghost72.after === 0, `v72: a lost finger lets go of the stick (${JSON.stringify(ghost72)})`);
    // V_73: a picture of the lighthouse goes into the album and pays once. Rain opens umbrellas.
    const album73 = await sv.evaluate(() => {
      const w = window.__punchFace.getWorld3D();
      const { x, z } = w.player;
      w.camera.position.set(420, 12, 190);
      w.camera.lookAt(448, 14, 145);
      const cash = w.cash;
      const first = w.album.take(null);
      const paid = w.cash - cash;
      const again = w.album.take(null).length;
      w.weatherState = { ...w.weatherState, active: 'rain' };
      w.camera.position.set(x, 3, z);
      for (const n of w.npcs.slice(0, 40)) { n.mesh.root.position.set(x, 0, z + 5); n.mesh.root.visible = true; }
      w.people._umbrellas(1);
      const out = { ids: first.map((e) => e.id), owed: first.reduce((n, e) => n + e.cash, 0), paid, again, umbrellas: w.people.mesh.count, talk: w.people.line(w.npcs[0]).length };
      return out;
    });
    assert.ok(album73.ids.includes('hai-dang') && album73.paid === album73.owed && album73.paid > 0 && album73.again === 0, `v73: an album picture pays once (${JSON.stringify(album73)})`);
    assert.ok(album73.umbrellas > 5 && album73.talk > 1, `v73: umbrellas in the rain, and people talk (${JSON.stringify(album73)})`);
    // V_110: this week's photo theme: the viewfinder says what is missing, the picture pays once, the card shows it.
    const theme110 = await sv.evaluate(async () => {
      const w = window.__punchFace.getWorld3D();
      const v = document.querySelector('script[type=module]').src.match(/v=\d+/)[0];
      const { THEMES, THEME } = await import(`./js/world3d-theme-logic.js?${v}`);
      const { theme } = w.album;
      const was = theme.now;
      theme.now = THEMES.find((t) => t.id === 'bien-goi');
      theme.st.at = 0;
      const frame = w.photo.frameId;
      w.photo.setFrame('none');
      w.camera.position.set(420, 12, 190);
      w.camera.lookAt(448, 14, 145);
      const before = theme.look(w.album.shot())?.text || '';
      const no = w.album.take(null).length;
      w.photo.setFrame('beach');
      const cash = w.cash;
      const got = w.album.take(null);
      const paid = w.cash - cash;
      const again = w.album.take(null).length;
      const saved = JSON.parse(localStorage.getItem('punch-face:w3d-theme'));
      const view = theme.view();
      w.photo.setFrame(frame);
      theme.now = was;
      return { before, no, ids: got.map((e) => e.id), paid, prize: THEME.cash, again, saved: saved.at > 0, done: view.done, count: w.album.count, tuan: Object.hasOwn(w.album.done, 'tuan') };
    });
    assert.match(theme110.before, /Còn thiếu: khung Biển/, JSON.stringify(theme110));
    assert.deepEqual([theme110.no, theme110.ids, theme110.paid, theme110.again, theme110.saved, theme110.done, theme110.tuan], [0, ['tuan'], theme110.prize, 0, true, true, false], `V_110: the theme pays once (${JSON.stringify(theme110)})`);
    await svCtx.close();
  }

  };

  const parts = { city: cityPart, jobs: jobsPart, combat: combatPart, phone: phonePart };
  await page.close(); // it only lent its prototype
  for (const name of PARTS.filter((p) => wanted.includes(p))) {
    const t = Date.now();
    page = null;
    await parts[name]();
    if (page) {
      assert.equal(await page.evaluate(() => window.__spoken), 0, 'no voice lines');
      await page.close();
    }
    assert.deepEqual(errors, [], `${name}: no page errors`);
    assert.deepEqual(consoleErrors, [], `${name}: no console errors (saw ${consoleErrors.join('; ')})`);
    console.log(`[e2e] ${name} ok in ${Math.round((Date.now() - t) / 1000)} s`);
  }
  console.log(`e2e ok: ${wanted.join(', ')} ${JSON.stringify(summary)}`);
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
