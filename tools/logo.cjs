// Render the logo PNGs from tools/logo.js. Run `npm start` first, then:
//   node tools/logo.cjs [base-url]
// Writes assets/logo.png, assets/favicon.png and assets/social.png.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.argv[2] || 'http://localhost:8080/';
const OUT = path.join(__dirname, '..', 'assets');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(new URL('tools/logo.html', BASE).href);
  await page.waitForFunction(() => window.logoReady, null, { timeout: 30000 }).catch((e) => { throw new Error(errors.join('\n') || e.message); });
  if (errors.length) throw new Error(errors.join('\n'));
  const save = async (name, file, size) => {
    const url = await page.evaluate(async ([n, s]) => {
      const src = await (async () => { const i = new Image(); i.src = await window.renderLogo(n); await i.decode(); return i; })();
      if (!s) return src.src;
      const c = document.createElement('canvas'); c.width = c.height = s;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, s, s);
      return c.toDataURL('image/png');
    }, [name, size]);
    fs.writeFileSync(path.join(OUT, file), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', file);
  };
  await save('logo', 'logo.png');
  await save('logo', 'favicon.png', 64);
  await save('social', 'social.png');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
