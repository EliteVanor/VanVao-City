// Every window on every screen. Run: node tools/screens.cjs http://localhost:8080/ [word of a screen] [word of a window] [folder for pictures]
// Opens each window and each bar of the city on laptops, zoomed pages, phones and tablets, and lists: buttons outside
// the screen, buttons under something else, buttons too small for a thumb, words that are cut off, and pages that got
// wider than the screen. With a folder it also saves a picture of each: look at them, a list does not see ugly.
// Add a new window to SCENES. V_135.
const { chromium } = require('playwright');

const phone = { hasTouch: true, isMobile: true };
const SCREENS = {
  'laptop 1280x720': { w: 1280, h: 632 }, // a browser's own bars take about 88 px of a laptop
  'laptop 1366x768': { w: 1366, h: 680 },
  'laptop 1536x864': { w: 1536, h: 730 },
  'laptop 1920x1080': { w: 1920, h: 990 },
  'laptop 2560x1440': { w: 2560, h: 1350 },
  'laptop 4K': { w: 3840, h: 2070 },
  'zoom 150 on 1366': { w: 911, h: 453 },
  'zoom 200 on 1920': { w: 960, h: 495 },
  'half a laptop': { w: 683, h: 680 },
  'phone small up': { w: 320, h: 568, ...phone },
  'phone up': { w: 390, h: 763, ...phone },
  'phone small side': { w: 568, h: 320, ...phone },
  'phone side': { w: 844, h: 390, ...phone },
  'phone long side': { w: 932, h: 400, ...phone },
  'tablet up': { w: 768, h: 1024, ...phone },
  'tablet side': { w: 1024, h: 768, ...phone },
  'tablet big side': { w: 1366, h: 1024, ...phone },
};

// Each runs in the page. `w` the world, `play(n)` steps, `click(id)`, `at(file)` the module as the page loaded it.
const SCENES = {
  walk: () => true,
  'walk with a message': async ({ toast }) => { toast('🌴 Chào mừng đến Thành Phố Mèowami! Bấm 📱 mở MeoOS hoặc tìm 3 phần thưởng!'); return true; },
  drive: ({ w, play, put, car }) => { const c = car(); put({ x: c.x + 2, z: c.z }); w.toggleVehicle(c); play(20); return w.inCar; },
  'drive on a task': ({ w, play, put, car }) => { w.startRandomTask(); const c = car(); put({ x: c.x + 2, z: c.z }); w.toggleVehicle(c); play(20); return w.inCar; },
  'taxi shift': ({ w, play, put, car }) => { const c = car(); put({ x: c.x + 2, z: c.z }); w.toggleVehicle(c); w.setTaxiShift(true); play(30); return w.taxiShift; },
  helicopter: ({ w, play, put }) => { const c = w.cars.find((q) => q.kind === 'heli'); put({ x: c.x + 2, z: c.z }); w.toggleVehicle(c); play(20); return w.inCar; },
  boat: ({ w, play, put }) => { const c = w.cars.find((q) => q.kind === 'boat' || q.kind === 'yacht'); put({ x: c.x, z: c.z }); w.toggleVehicle(c); play(20); return w.inCar; },
  swim: ({ w, play, put }) => { put({ x: 230, z: 60 }); play(20); return w.player.swimming; },
  'big wheel': ({ w, play }) => { w.boardScenicRide('ferris'); play(10); return w.activeRide; },
  fishing: async ({ w, play, at }) => { const { FISHING_SPOTS } = await at('/world3d-activities-logic.js'); w.startFishing(FISHING_SPOTS[0]); play(10); return w.fishingState.phase !== 'idle'; },
  'a room': async ({ w, room }) => { await room('pink-house'); return w.activeDoorBuilding; },
  'small job': async ({ w, room }) => { await room('pink-house'); w._roomCd = new Map(); w.startTimingGame(); return w.timingGame; },
  'cork gun stall': async ({ w, play, put, at }) => { const { STALL } = await at('/world3d-range-logic.js'); put({ x: STALL.x, z: STALL.z }); play(2); return w.range.act(); },
  'four stars, hurt': ({ w, play }) => { w.wanted = { stars: 4, timer: 60 }; w.combat.hurtPlayer(120); play(4); return true; },
  'knocked out': ({ w, play }) => { w.combat.hurtPlayer(5000); play(4); return w.combat.dead; },
  'party race call': ({ w, play }) => { w.party.open('race'); play(5); return w.party.st; },
  'party race': ({ w, play }) => { w.party.open('race'); play(420); return w.party.on; },
  karaoke: ({ w, play }) => { w.karaoke.show('karaoke'); play(3); return true; },
  'karaoke song': ({ w, play }) => { w.karaoke.show('karaoke'); play(3); document.querySelector('#w3d-kara-list button').click(); play(10); return w.karaoke.run; },
  'stove menu': async ({ w, play, room }) => { await room('pho-beo'); w.kitchen.show('pho-beo'); play(3); return true; },
  'stove shift': async ({ w, play, room }) => { await room('pho-beo'); w.kitchen.show('pho-beo'); play(3); [...document.querySelectorAll('#w3d-kit-menu button')].find((b) => !b.disabled).click(); play(60); return true; },
  'a story talk': ({ w, play }) => { w.neighbours.book.total ||= 1; w.stories.later.clear(); const npc = w.neighbours.list.find((n) => w.stories.has(n) === 'offer'); w.stories.meet(npc); play(3); return w.stories.open; },
  ...Object.fromEntries(['coop', 'tasks', 'feed', 'radio', 'map', 'dex'].map((t) => [`phone ${t}`, ({ click, play, t }) => { click('w3d-btn-phone'); click(`tab-${t}`); play(2); return true; }])),
  'toy wheel': ({ click }) => { click('w3d-btn-toy'); return true; },
  keys: ({ key }) => { key('b'); return document.querySelector('dialog[open]'); },
  ...Object.fromEntries(['pose', 'color', 'frame', 'angle'].map((t) => [`photo ${t}`, ({ key, play, t }) => { key('k'); document.querySelector(`[data-photo-panel="${t}"]`).click(); play(3); return true; }])),
  'photo card': async ({ key, click, play, wait }) => { key('k'); play(3); click('w3d-photo-snap'); await wait(700); play(2); return !document.getElementById('w3d-polaroid').hidden; },
  shop: async ({ w, at }) => { const L = await at('/world3d-logic.js'); w.cb.onOpenShop(L.getBuildingInteraction('cafe') || L.getBuildingInteraction(L.BUILDINGS.find((b) => L.getBuildingInteraction(b.id)?.items?.length).id)); return document.querySelector('dialog[open]'); },
  armory: async ({ w, wait }) => { w.cb.onOpenShop(w.combat.vendorInteraction(w.combat.vendors[0])); await wait(300); return document.querySelector('dialog[open]'); },
  'armory, a gun': async ({ w, wait }) => { w.cb.onOpenShop(w.combat.vendorInteraction(w.combat.vendors[0])); await wait(300); document.querySelector('#armory-grid button, #armory-grid [role=option]').click(); await wait(300); return true; },
  garage: ({ click }) => { click('w3d-open-garage'); return document.querySelector('dialog[open]'); },
  homes: ({ click }) => { click('w3d-open-home'); return document.querySelector('dialog[open]'); },
  'home decor': async ({ w, room }) => { w.cash = 90000; const id = w.home.view().list[0].id; await room(id); w.home.do({ act: 'buy', id }); w.cb.onHomeDecor(); return document.querySelector('dialog[open]'); },
  'table games': ({ click }) => { click('w3d-open-table'); return document.querySelector('dialog[open]'); },
  ...Object.fromEntries(['caro', 'oaq', 'cards'].map((t) => [`table ${t}`, ({ w, play, t }) => { w.tables.go(); w.tables.solo(t, 0); play(10); w.cb.onTable('open'); return document.querySelector('dialog[open]'); }])),
  invite: () => { document.getElementById('invite-code').textContent = 'MEO4K2'; document.getElementById('w3d-invite').showModal(); return true; },
  prize: () => { window.__punchFace.popup.push({ at: 1, label: '⭐ 1 phần thưởng', reward: { style: 'day', title: 'Một món quà rất là dễ thương', message: 'Chúc mừng bạn đã tìm thấy phần thưởng này nha, tiếp tục khám phá thành phố nhé!' } }); return true; },
  wardrobe: async ({ click, wait }) => { click('w3d-btn-wardrobe'); for (let i = 0; i < 40 && !document.getElementById('wardrobe').open; i++) await wait(50); return document.getElementById('wardrobe').open; },
};

/** Runs in the page after a window is open: what is wrong with what can be pressed or read? */
function lookAt(coarse) {
  const W = innerWidth; const H = innerHeight; const out = [];
  const name = (e) => `${e.id ? `#${e.id}` : e.dataset.set ? `[${e.dataset.set}=${e.dataset.value}]` : `.${String(e.className.baseVal ?? e.className).split(' ').join('.')}`} "${(e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 24)}"`;
  const seen = (e) => { if (!e.getClientRects().length || !e.checkVisibility()) return false; for (let q = e; q; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' || Number(c.opacity) < 0.05 || q.hidden) return false; } return true; };
  const scroller = (e) => { for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (/(auto|scroll)/.test(c.overflowY + c.overflowX) && (q.scrollHeight > q.clientHeight + 1 || q.scrollWidth > q.clientWidth + 1)) return q; } return null; };
  const top = [...document.querySelectorAll('dialog[open]')].pop() || [...document.querySelectorAll('#reward-layer, #w3d-toy-wheel')].find((e) => !e.hidden) || [...document.querySelectorAll('#w3d-phone, #w3d-photo-ui')].find((e) => !e.hidden) || document.querySelector('.screen.active') || document.body;
  const side = top.querySelector('.armory-side'); const sheet = side && ['absolute', 'fixed'].includes(getComputedStyle(side).position);
  if (document.scrollingElement.scrollWidth > W + 1) out.push(`the page is ${document.scrollingElement.scrollWidth} wide`);
  for (const e of top.querySelectorAll('button, a[href], input, select, summary, [role=button], [role=option]')) {
    if (!seen(e) || e.disabled || getComputedStyle(e).pointerEvents === 'none') continue;
    if (sheet && Boolean(e.closest('.armory-side')) !== top.classList.contains('sheet-open')) continue; // the gun's page lies over the list, or below the screen
    const box = scroller(e);
    if (box) e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) { out.push(`outside: ${name(e)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); continue; }
    const x = r.left + r.width / 2; const y = r.top + r.height / 2;
    const hits = (px, py) => { const t = document.elementFromPoint(px, py); return t && (t === e || e.contains(t) || t.contains(e) && t.tagName === 'LABEL') ? null : t || 'nothing'; };
    const over = hits(x, y);
    if (over) { out.push(`covered: ${name(e)} by ${over === 'nothing' ? over : name(over)}`); continue; }
    if (!coarse) continue;
    // a thumb needs about 36 px: the box itself, or an invisible edge around it that belongs to it
    const reach = (dx, dy) => !hits(Math.max(0, Math.min(W - 1, x + dx)), Math.max(0, Math.min(H - 1, y + dy)));
    const wide = r.width >= 36 || (reach(-17, 0) && reach(17, 0)); const tall = r.height >= 36 || (reach(0, -17) && reach(0, 17));
    if (!wide || !tall) out.push(`small: ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  // buttons of one list on each other (V_135: the prices of the guns lay under the next row)
  const all = [...top.querySelectorAll('button, [role=option]')].filter((e) => seen(e) && e.offsetWidth > 2);
  for (const e of all) { const n = all[all.indexOf(e) + 1]; for (const o of all.filter((q) => q !== e && q.parentElement === e.parentElement && (q === n || q.offsetTop > e.offsetTop))) { const a = e.getBoundingClientRect(); const b = o.getBoundingClientRect(); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 5 && getComputedStyle(e).position !== 'absolute') { out.push(`on each other: ${name(e)} and ${name(o)}`); break; } } }
  // words cut off
  for (const e of top.querySelectorAll('*')) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !seen(e)) continue;
    const c = getComputedStyle(e);
    if (c.position === 'absolute' && (e.clientWidth <= 1 || c.clip !== 'auto')) continue; // for screen readers
    if (/(hidden|clip)/.test(c.overflowX) && c.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.push(`cut: ${name(e)} ${e.scrollWidth} in ${e.clientWidth}`);
    if (/(hidden|clip)/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 3) out.push(`cut below: ${name(e)} ${e.scrollHeight} in ${e.clientHeight}`);
    if (parseFloat(c.fontSize) < 9.5) out.push(`tiny: ${name(e)} ${c.fontSize}`);
  }
  // words of the play screen that lie on each other or outside
  if (top.matches('.screen')) {
    const parts = [...top.querySelectorAll('button, p, span:not([aria-hidden="true"]), strong, small, li, .w3d-prompt, .w3d-fare-chip, [id$=chip], [id$=badge], #w3d-goal, #world3d-minimap, .w3d-status')].filter((e) => !e.closest('#w3d-phone') && seen(e) && (e.textContent.trim() || e.matches('canvas, .w3d-status')) && ![...e.querySelectorAll('span, p, button, strong')].length);
    const boxes = parts.map((e) => { const g = document.createRange(); g.selectNodeContents(e); const r = e.matches('button, canvas, .w3d-status, .w3d-prompt, [id$=chip], [id$=badge]') ? e.getBoundingClientRect() : g.getBoundingClientRect(); return { e, r }; }).filter((b) => b.r.width > 2 && b.r.height > 2);
    const card = (e) => e.closest('.w3d-karaoke, .w3d-kitchen, .w3d-story, .w3d-party, #w3d-photo-ui, .toast');
    const said = new Set();
    for (const { e, r } of boxes) if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`words outside: ${name(e)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      if (a.e.contains(b.e) || b.e.contains(a.e) || card(a.e) !== card(b.e) || (a.e.closest('button') && a.e.closest('button') === b.e.closest('button'))) return;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left); const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      const k = `${name(a.e)} on ${name(b.e)}`;
      if (w > 4 && h > 4 && !said.has(k)) { said.add(k); out.push(`overlap: ${k} ${Math.round(w)}x${Math.round(h)}`); }
    }));
  }
  return out;
}

async function openCity(browser, url, v) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, hasTouch: Boolean(v.hasTouch), isMobile: Boolean(v.isMobile), deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
    const none = () => {}; const P = WebGL2RenderingContext.prototype; const real = P.getExtension;
    P.getExtension = function get(n) { const e = real.call(this, n); return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: none, multiDrawArraysWEBGL: none } : e; };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[k] = none;
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.stack.split('\n').slice(0, 3).join(' | ')));
  await page.goto(url);
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5 && window.__punchFace.getWorld3D().renderer.info.render.frame > 3, null, { timeout: 180000 });
  await page.evaluate(() => { cancelAnimationFrame(window.__punchFace.getWorld3D().raf); });
  return { ctx, page };
}

/** Puts one window up in an open city. False when it did not open. */
const showScene = (page, name) => page.evaluate(async ([src, t]) => {
  const w = window.__punchFace.getWorld3D();
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((q) => setTimeout(q, ms));
  const at = (f) => import(performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes(f)));
  const play = (n) => { for (let i = 0; i < n; i++) w._step(1 / 30); };
  const put = (p) => { Object.assign(w.player, { y: 0, vy: 0 }, p); w._snapCamera(); };
  const door = async () => { for (let i = 0; i < 40 && (i < 1 || w._doorBusy); i++) await wait(25); };
  const room = async (id) => { w.enterDoorBuilding(id); await door(); play(3); };
  const key = (k) => { for (const t of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(t, { key: k, code: `Key${k.toUpperCase()}`, bubbles: true, cancelable: true })); };
  const car = () => w.cars.find((c) => c.kind === 'car' && !c.police && !c.npcDriver && !c.ai && c.seatCount >= 4);
  const toast = (t) => w.cb.onToast(t);
  const click = (id) => $(id).click();
  // everything off first
  $('reward-layer').hidden = true; w.setCinemaOpen(false);
  if (!$('reward-ok').closest('[hidden]')) click('reward-ok');
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  if (!$('w3d-polaroid').hidden) click('w3d-polaroid-close');
  if (w.photoMode) click('w3d-photo-exit');
  if (!$('w3d-phone').hidden) click('w3d-phone-close');
  if (!$('w3d-toy-wheel').hidden) click('w3d-toy-close');
  if (w.party.st) { w.party.leave(); play(3); if (w.party.st) w.party._close(); }
  w.kitchen.close(); w.kitchen.stopDrops?.(); w.karaoke.close(); w.stories.close(); w.setTaxiShift(false); if (w.range.on) w.range._end(false);
  w.tables.leave(); if (w.timingGame) { w.timingGame = null; w.cb.onTimingGame(null); }
  if (w.combat.dead) w.combat._respawn(); w.wanted = { stars: 0, timer: 0 }; w.combat.hp = 100; w.leaveAllPlaces(); await door(); w.leaveAllPlaces(); w.keys.clear(); w.setPin(null);
  if (w.taskState?.active || w.activeTask) w.skipTask?.();
  put({ x: 0, z: 14, yaw: 0 }); play(3); $('toast').classList.remove('show');
  const ok = await eval(`(${src})`)({ w, play, put, door, room, key, car, toast, click, at, wait, t });
  await wait(420); play(1); await wait(60);
  return Boolean(ok);
}, [SCENES[name].toString(), name.split(' ').pop()]);

(async () => {
  const [url = 'http://localhost:8080/', onlyScreen = '', onlyScene = '', dir = ''] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const found = new Map();
  let looked = 0;
  const todo = Object.keys(SCREENS).filter((n) => n.includes(onlyScreen));
  const one = async () => {
    for (let n = todo.shift(); n; n = todo.shift()) {
      const v = SCREENS[n];
      const { ctx, page } = await openCity(browser, url, v);
      for (const s of Object.keys(SCENES).filter((k) => k.includes(onlyScene))) {
        const ok = await showScene(page, s).catch((e) => { console.log(n, '|', s, '|', e.message.split('\n')[0]); return true; });
        if (!ok) console.log(n, '|', s, '| did not open');
        if (dir) await page.screenshot({ path: `${dir}/${n}--${s}.png`.replace(/ /g, '_'), timeout: 60000 });
        for (const f of await page.evaluate(lookAt, Boolean(v.hasTouch))) { const k = `${s} | ${f.replace(/ -?\d+(,-?\d+){3}$| \d+x\d+$| \d+ in \d+$/, '')}`; if (!found.has(k)) found.set(k, []); found.get(k).push(`${n}${/( -?\d+(,-?\d+){3}| \d+x\d+| \d+ in \d+)$/.exec(f)?.[0] || ''}`); }
        looked++;
      }
      await ctx.close();
    }
  };
  await Promise.all([one(), one(), one()]);
  // one line for each trouble, with the windows and the screens it is on
  const lines = new Map();
  for (const [k, on] of found) { const [s, f] = [k.slice(0, k.indexOf(' | ')), k.slice(k.indexOf(' | ') + 3)]; if (!lines.has(f)) lines.set(f, { windows: new Set(), on: new Set() }); lines.get(f).windows.add(s); for (const x of on) lines.get(f).on.add(x); }
  for (const [f, { windows, on }] of [...lines].sort()) console.log(`${f}\n    in ${windows.size > 6 ? `${windows.size} windows, first ${[...windows][0]}` : [...windows].join(', ')}\n    on ${[...on].slice(0, 9).join('; ')}`);
  console.log(`${looked} looks, ${lines.size} findings`);
  await browser.close();
  process.exit(found.size ? 1 : 0);
})();
