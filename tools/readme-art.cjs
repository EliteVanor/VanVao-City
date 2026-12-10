// Renders the README art from tools/readme/art.html into docs/img/readme-*.jpg.
// No server needed: node tools/readme-art.cjs
const { chromium } = require('playwright');
const path = require('path');

const PANELS = ['hero', 'cards', 'sec-city', 'sec-combat', 'sec-coop', 'sec-arena', 'sec-controls', 'end'];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1.5 });
  await page.goto('file://' + path.join(__dirname, 'readme', 'art.html'));
  await page.waitForSelector('body[data-ready]');
  for (const id of PANELS) {
    const out = path.join(__dirname, '..', 'docs', 'img', `readme-${id}.jpg`);
    await (await page.$('#' + id)).screenshot({ path: out, type: 'jpeg', quality: 86 });
    console.log('wrote', path.relative(process.cwd(), out));
  }
  await browser.close();
})();
