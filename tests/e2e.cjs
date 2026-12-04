// End-to-end check of the main path with the built-in Demo Dude face.
// Run: npm start (in another terminal), then: node tests/e2e.cjs [url]
// Needs Playwright with Chromium installed.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const URL = process.argv[2] || 'http://localhost:8080/';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);

  await page.click('#demo-btn');
  await page.click('#fight-btn');
  await page.waitForTimeout(1000);

  // make the first rewards cheap so they fire quickly
  await page.evaluate(() => {
    const { editor } = window.__punchFace;
    editor.rewards[0].score = 20;
    editor.rewards[1].score = 40;
    editor.rewards[1].repeatEvery = 40;
    editor.commit();
  });

  const head = () => page.evaluate(() => window.__punchFace.game.partScreenPos('head'));
  const state = () => page.evaluate(() => ({ ...window.__punchFace.game.state, mode: window.__punchFace.game.mode }));

  const h = await head();
  await page.mouse.click(h.x, h.y);
  await page.waitForTimeout(250);
  const s1 = await state();
  assert.ok(s1.hp < s1.maxHp, `a punch should lower HP (hp=${s1.hp})`);
  assert.ok(s1.score > 0, 'a punch should raise the score');

  let popups = 0;
  for (let i = 0; i < 60 && (await state()).phase !== 'ko'; i++) {
    if (await page.isVisible('#reward-layer')) { popups++; await page.click('#reward-ok'); await page.waitForTimeout(300); continue; }
    const p = await head();
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(130);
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

  assert.deepEqual(errors, [], 'no page errors');
  console.log(`e2e ok: score ${back.score}, ${popups} reward popups, K.O. + respawn worked`);
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
