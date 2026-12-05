// End-to-end check of the main path with the bundled friend's face.
// Run: npm start (in another terminal), then: node tests/e2e.cjs [url]
// Needs Playwright with Chromium installed. Works offline too: if the face model's CDN
// is unreachable, the game uses the saved crop, and this test still passes.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const URL = process.argv[2] || 'http://localhost:8080/';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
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

  // tools: the flip-flop is gone, the lamp is there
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

  // 3D world check: return home, enter 3D world, verify cars/NPCs/hints, collect all 3 prizes
  await page.click('#btn-home');
  await page.waitForSelector('#screen-entrance.active');
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForSelector('#screen-3d.active');
  await page.waitForTimeout(800);

  const w3dInfo = await page.evaluate(() => {
    const w = window.__punchFace.getWorld3D();
    return {
      running: w?.running,
      cars: w?.cars?.length,
      npcs: w?.npcs?.length,
      prizes: w?.prizes?.length,
    };
  });
  assert.equal(w3dInfo.running, true, '3D world should be running');
  assert.ok(w3dInfo.cars >= 5, `3D world should have cars (saw ${w3dInfo.cars})`);
  assert.ok(w3dInfo.npcs >= 10, `3D world should have NPCs (saw ${w3dInfo.npcs})`);
  assert.equal(w3dInfo.prizes, 3, '3D world should have 3 prizes');
  assert.equal(await page.locator('#w3d-hint-list li').count(), 3, '3 prize hints should be listed');

  // Collect all 3 prizes and verify the shared RewardPopup displays each one
  const foundTitles = [];
  for (let i = 0; i < 3; i++) {
    await page.evaluate((idx) => window.__punchFace.getWorld3D().teleportToPrize(idx), i);
    await page.waitForSelector('#reward-layer:not([hidden])', { timeout: 5000 });
    foundTitles.push((await page.textContent('#reward-title')).trim());
    await page.click('#reward-ok');
    await page.waitForTimeout(300);
  }
  assert.deepEqual(foundTitles, ['+1 Hắt sáng của meo', '+1 Đèn của meo', 'Văn ngu vãi']);
  assert.equal((await page.textContent('#w3d-prizes-count')).trim(), '🎁 3/3');

  assert.equal(await page.evaluate(() => window.__spoken), 0, 'no voice lines');
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`e2e ok: 2D score ${back.score}, ${popups} 2D popups, 3D world (${w3dInfo.cars} cars, ${w3dInfo.npcs} NPCs, 3/3 prizes) worked`);
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
