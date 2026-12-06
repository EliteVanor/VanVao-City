// End-to-end check of the 2D punch game and 3D Mèowami City open world (v14).
// Run: npm start (in another terminal), then: node tests/e2e.cjs [url]
// Needs Playwright with Chromium installed. Works offline too: if the face model's CDN
// is unreachable, the game uses the saved crop, and this test still passes.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const URL = process.argv[2] || 'http://localhost:8080/';

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const consoleErrors = [];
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
  await page.goto(URL);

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
    const p = await head();
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(110);
  }
  while (await page.isVisible('#reward-layer')) { popups++; await page.click('#reward-ok'); await page.waitForTimeout(300); }

  const ko = await state();
  assert.equal(ko.phase, 'ko', 'enough hits should K.O.');
  assert.equal(await page.textContent('#hud-hp'), 'K.O.');
  assert.ok(popups >= 2, `milestone rewards should pop up (saw ${popups})`);

  await page.waitForTimeout(8000); // K.O. -> soul -> heaven -> respawn
  const back = await state();
  assert.equal(back.mode, 'alive', 'should respawn');
  assert.equal(back.hp, back.maxHp, 'respawn refills HP');
  assert.equal(back.score, ko.score, 'score carries over after respawn');
  assert.equal(await page.textContent('#hud-life'), 'văn ngu 2', 'second life is labeled văn ngu 2');
  assert.equal(await page.evaluate(() => window.__punchFace.game.bruises.length), 0, 'bruises heal on respawn');

  // 3D Mèowami City v14 world check: return home, enter 3D world, verify 180 buildings, >= 85 NPCs, 18 cars, toys, photo mode, mobile controls, 3/3 prizes + tasks
  await page.click('#btn-home');
  await page.waitForSelector('#screen-entrance.active');
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForSelector('#screen-3d.active');
  await page.waitForTimeout(1000);

  const w3dInfo = await page.evaluate(async () => {
    const w = window.__punchFace.getWorld3D();
    const [{ BUILDINGS, INTERIOR_THEMES, hasForbiddenNpcPrefix }, artMod] = await Promise.all([
      import('./js/world3d-logic.js?v=16'),
      import('./js/world3d-art.js?v=16'),
    ]);
    const bus = w?.cars?.find((c) => c.id === 'meowami-bus');
    const badNpcNames = (w?.npcs || []).map((n) => n.name).filter((n) => hasForbiddenNpcPrefix(n));
    return {
      running: w?.running,
      cars: w?.cars?.length,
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
    };
  });
  assert.equal(w3dInfo.running, true, '3D world should be running');
  assert.equal(w3dInfo.hasViceSignExport, false, 'world3d-art should not export removed buildViceCitySign3D');
  assert.equal(w3dInfo.friendBillboards, 5, 'should have 5 friend-face rooftop billboards');
  assert.ok(w3dInfo.kiosks >= 18, `should track >= 18 interactive kiosks (saw ${w3dInfo.kiosks})`);
  assert.equal(w3dInfo.hasSoccerBall, true, 'stadium should have interactive soccer ball');
  assert.equal(w3dInfo.cars, 18, `3D world should have 18 vehicles (saw ${w3dInfo.cars})`);
  assert.equal(w3dInfo.busSeats, 6, 'Meowami bus should have 6 seats');
  assert.ok(w3dInfo.npcs >= 85, `3D world should have >= 85 lively NPCs (saw ${w3dInfo.npcs})`);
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
  assert.equal(w3dInfo.buildings, 180, '3D world should have 180 interactable buildings');
  assert.equal(w3dInfo.enterableBuildings, 12, '12 walk-in buildings');
  assert.equal(w3dInfo.doorBuildings, 168, '168 door-enterable buildings');
  assert.equal(w3dInfo.interiorThemes, 14, '14 themed 3D interiors');
  assert.equal(w3dInfo.prizes, 3, '3D world should have 3 prizes');
  assert.equal(w3dInfo.taskUnlockedInitially, false, 'endless tasks start locked until 3/3 prizes');
  assert.equal(await page.locator('#w3d-hint-list li').count(), 3, '3 prize hints should be listed');

  // Verify Mèowami district HUD & zero Vice/Leonida/GTA branding leak
  const districtText = (await page.textContent('#w3d-district-pill')).trim();
  assert.ok(districtText.includes('Trung Tâm Mèowami'), `expected Mèowami district pill (saw "${districtText}")`);
  const screen3dText = await page.textContent('#screen-3d');
  assert.equal(/\b(vice|leonida|gta)\b/i.test(screen3dText || ''), false, 'no Vice/Leonida/GTA branding in 3D UI');

  // Verify Gangstar Vegas touch control nodes are present in DOM
  for (const sel of ['#w3d-joy-zone', '#w3d-steer-mode-btn', '#w3d-touch-nitro', '#w3d-touch-drift']) {
    assert.equal(await page.locator(sel).count(), 1, `expected mobile control element ${sel}`);
  }

  // Verify Crayon Toy Wheel overlay (#w3d-toy-wheel)
  await page.click('#w3d-btn-toy');
  await page.waitForSelector('#w3d-toy-wheel:not([hidden])', { timeout: 10000 });
  assert.equal(await page.locator('#w3d-toy-wheel [data-toy]').count(), 4, 'Toy Wheel has 4 crayon toys');
  await page.click('#w3d-toy-wheel [data-toy="skate"]');
  await page.waitForSelector('#w3d-toy-wheel[hidden]', { timeout: 10000 });

  // Verify MeoGram Photo Mode overlay (#w3d-photo-ui), Polaroid snap preview, and feed upload
  await page.click('#w3d-btn-photo');
  await page.waitForSelector('#w3d-photo-ui:not([hidden])', { timeout: 10000 });
  assert.equal(await page.locator('#w3d-photo-ui [data-photo-filter]').count(), 4, 'Photo Mode has 4 filters');
  await page.click('#w3d-photo-snap');
  await page.waitForSelector('#w3d-polaroid:not([hidden])', { timeout: 10000 });
  assert.ok((await page.locator('#w3d-feed-list .meogram-photo').count()) >= 1, 'MeoGram feed should show captured photo');
  await page.click('#w3d-photo-exit');
  await page.waitForSelector('#w3d-photo-ui[hidden]', { timeout: 10000 });

  // Collect all 3 prizes and verify the shared RewardPopup displays each one
  const foundTitles = [];
  for (let i = 0; i < 3; i++) {
    await page.evaluate((idx) => window.__punchFace.getWorld3D().teleportToPrize(idx), i);
    await page.waitForSelector('#reward-layer:not([hidden])', { timeout: 20000 });
    foundTitles.push((await page.textContent('#reward-title')).trim());
    await page.click('#reward-ok');
    await page.waitForTimeout(300);
  }
  assert.deepEqual(foundTitles, ['+1 Hắt sáng của meo', '+1 Đèn của meo', 'Văn ngu vãi']);
  assert.equal((await page.textContent('#w3d-prizes-count')).trim(), '🎁 3/3');

  // Verify Endless Randomized Tasks auto-unlock after 3/3 prizes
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
  await page.click('#w3d-phone-close');

  assert.equal(await page.evaluate(() => window.__spoken), 0, 'no voice lines');
  assert.deepEqual(errors, [], 'no page errors');
  assert.deepEqual(consoleErrors, [], `no console errors (saw ${consoleErrors.join('; ')})`);
  console.log(
    `e2e ok: 2D score ${back.score}, ${popups} 2D popups, 3D Mèowami v14 (${w3dInfo.cars} cars, ${w3dInfo.npcs} NPCs, ${w3dInfo.buildings} buildings, ${w3dInfo.interiorThemes} themes, Toy Wheel + Photo Mode, 3/3 prizes, task=${taskSnap.activeTask.type}) worked`,
  );
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
