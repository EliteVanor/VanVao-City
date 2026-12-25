// Did a change that should change nothing change something?
// Run: node tools/same.cjs http://localhost:8080/ http://localhost:8081/
// Plays one fixed script in both versions with the same dice and the same clock: toys, football, the map, a police
// chase on foot and in a car, street events, friends in the room, a room indoors. After every part it compares where
// everything is, what the player was told, the pixels of the map and of the picture. Give one version twice to see
// that the script itself has no luck in it.
const { chromium } = require('playwright');

const before = () => {
  localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
  localStorage.setItem('punch-face:w3d-cash', '500');
  localStorage.setItem('punch-face:comfort', '{"festival":"off"}');
  let seed = 12345;
  window.__seed = (n) => { seed = n; };
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let id = 1;
  window.__id = () => { id = (id * 1664525 + 1013904223) >>> 0; return id / 4294967296; };
  let ms = 1000;
  window.__clock = (d) => { ms += d; };
  performance.now = () => ms;
  const day = 1782000000000;
  Date.now = () => day + ms;
  const RealDate = Date;
  window.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [day + ms])); } };
  // Not one frame runs by itself once the city is open: the script steps it.
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf(() => { if (!window.__punchFace?.getWorld3D?.()?.running) f(ms); });
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function open(kind, o) { if (kind === 'webgl2') seed = 7; /* the opening page rolled dice too */ return get.call(this, kind, kind === 'webgl2' ? { ...o, preserveDrawingBuffer: true } : o); };
};

const play = async () => {
  const w = window.__punchFace.getWorld3D();
  const out = [];
  const said = [];
  for (const k of ['onToast', 'onStreetEvent', 'onStuntJump', 'onCaption', 'onGoal', 'onHud']) {
    const was = w.cb[k];
    w.cb[k] = (...a) => { said.push(`${k} ${JSON.stringify(a, (n, v) => (v instanceof Node || typeof v === 'function' ? undefined : typeof v === 'number' ? Number(v.toFixed(4)) : v))}`); return was?.(...a); };
  }
  const hash = (data) => { let h = 2166136261; for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data[i], 16777619); return (h >>> 0).toString(16); };
  const n = (v) => (typeof v === 'number' ? Number(v.toFixed(5)) : v);
  const at = (o) => [o.x, o.y, o.z, o.yaw, o.speed].map(n).join(' ');
  const pixels = (c) => (c?.width ? hash(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) : 'none');
  const tree = (root) => { const t = []; root.traverse((o) => t.push(`${o.type} ${o.visible ? 1 : 0} ${[...o.position, ...o.scale].map((v) => v.toFixed(4)).join()} ${o.rotation.x.toFixed(4)},${o.rotation.y.toFixed(4)},${o.rotation.z.toFixed(4)}`)); return t; };
  const text = (s) => hash(new TextEncoder().encode(s));
  const big = document.createElement('canvas');
  big.width = 900; big.height = 900;
  const step = (k) => { for (let i = 0; i < k; i++) { window.__clock(1000 / 60); w._step(1 / 60); } };
  const shot = (what, picture = false) => {
    const s = {
      me: at(w.player), cash: w.cash, wanted: `${w.wanted.stars} ${n(w.wanted.timer)}`,
      cars: text(w.cars.map((c) => `${c.id} ${at(c)} ${c.chaseMode} ${c.chaseSlot} ${c.ramRank} ${c.heliChase} ${JSON.stringify(c.seatsState)}`).join('\n')),
      people: text(w.npcs.map((c) => `${at(c)} ${c.hp} ${c.dead}`).join('\n')),
      ball: ['x', 'z', 'vx', 'vz', 'goals', 'celebrateTimer'].map((k) => n(w.soccerState[k])).join(' '),
      event: JSON.stringify(w.streetEventState.activeEvent, (k, v) => (k === 'id' ? undefined : n(v))),
      loose: [w.confettiBursts, w.activeBalloons, w.splashBursts, w.activeBoomboxes, w.vfxPuffs, w.nightGlowList, w.interiorGlowList].map((l) => l.length).join(),
      friends: [...w.remotePlayers.values()].map((r) => `${r.id} ${at(r)} ${r.pose} ${text(tree(r.mesh.root).join('\n'))} ${r.chute ? text(tree(r.chute).join('\n')) : '-'}`).join(' | '),
      eye: [...w.camera.position, ...w.camera.quaternion].map(n).join(' '),
      small: pixels(w.minimap), said: `${said.length} ${text(said.join('\n'))}`,
    };
    w.setFullMapCanvas(big); s.map = pixels(big); w.setFullMapCanvas(null);
    s.scene = text(tree(w.scene).join('\n'));
    if (picture) {
      w._render();
      const gl = w.renderer.getContext(); const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
      s.picture = hash(px); s.draws = w.renderer.info.render.calls;
    }
    out.push([what, s, said.splice(0)]);
  };
  const put = (x, z, y = 0) => { Object.assign(w.player, { x, y, z, vy: 0 }); w._snapCamera(); w._updateBuildingLod(true); };
  const wait = (ms) => new Promise((q) => setTimeout(q, ms));

  window.__seed(99);
  step(60); shot('start', true);
  for (const id of ['confetti', 'balloon', 'boombox', 'skate']) { w.selectToy(id); w.toyState = { ...w.toyState, cooldowns: {} }; w.useActiveToy(); step(25); shot(`toy ${id}`, id === 'boombox'); }
  for (let i = 0; i < 14; i++) w.mp.hooks.onToy({ toyId: 'balloon', x: i, y: 0, z: 10, yaw: i });
  for (let i = 0; i < 5; i++) w.mp.hooks.onToy({ toyId: 'boombox', x: i * 3, y: 0, z: 12, yaw: 1 });
  step(90); shot('toys of friends');
  w.launchFireworks?.(); step(120); shot('fireworks');
  step(900); shot('toys are over');

  put(56, 196); step(20);
  for (let i = 0; i < 4; i++) { Object.assign(w.soccerState, { x: i % 2 ? 70 : 42, z: 180 + (i > 1 ? 6 : 0), vx: i % 2 ? 20 : -20, vz: 1, celebrateTimer: 0 }); step(80); shot(`football ${i}`, i === 1); }
  w.keys.add('w'); step(150); w.keys.clear(); shot('kicked');

  for (const [x, z] of [[0, 14], [-220, 215], [230, 0], [140, 460], [-196, -240]]) { put(x, z); w.setPin({ x: x + 60, z: z - 90 }); step(12); shot(`map ${x},${z}`, x === 140); }
  w.mapTap?.({ x: 0, z: 0 }); w.startRandomTask(); step(30); shot('map with a job'); w.setPin(null);

  put(0, 14);
  w.wanted = { stars: 3, timer: 60 }; step(500); shot('police 3 on foot', true);
  w.wanted = { stars: 5, timer: 60 }; step(700); shot('police 5 on foot', true);
  const car = w.cars.find((c) => c.drivable !== false && !c.police && !c.ai && !(c.kind === 'heli' || c.kind === 'plane' || c.kind === 'boat'));
  if (w.combat) { w.combat.dead = false; if (w.combat.f) w.combat.f.hp = w.combat.f.maxHp; }
  put(car.x + 1, car.z + 1); w.toggleVehicle(); step(60); shot(`in ${car.id}`);
  w.keys.add('w');
  for (let i = 0; i < 6; i++) { w.wanted = { stars: 5, timer: 60 }; step(200); shot(`chase ${i}`, i === 3); }
  w.keys.clear(); w.wanted = { stars: 0, timer: 0 }; step(900); shot('police go home', true);
  w.leaveAllPlaces?.(); step(30);

  for (const type of ['food_truck', 'golden_cat', 'dance_flashmob']) {
    put(0, 14); w.triggerStreetEvent(type); step(60); shot(`event ${type}`);
    const e = w.streetEventState.activeEvent; if (e) { put(e.x + 1.5, e.z); w.selectToy('boombox'); w.toyState = { ...w.toyState, cooldowns: {} }; w.useActiveToy(); }
    for (let i = 0; i < 4; i++) { step(200); shot(`event ${type} ${i}`, i === 0); }
  }

  put(0, 14); step(30);
  const H = w.mp.hooks;
  const friend = (id, more) => H.onRemoteState(id, { id, name: id, skin: id === 'b' ? 'meo' : 'bale', accessory: 'crown', x: 3, y: 0, z: 9, yaw: 1, moving: true, ...more });
  friend('a', {}); friend('b', { x: -3, stars: 3 }); friend('c', { y: 30, parachute: true }); step(20); shot('friends', true);
  friend('a', { x: 9, z: 2, swimming: true }); friend('b', { inCarId: car.id, seatIndex: 1 }); friend('c', { y: 0, z: 14 }); H.onEmote('a', '👋 Hi'); step(60); shot('friends move', true);
  const taxi = w.cars.find((c) => c.ai && !c.police && c.npcDriver && c !== car);
  friend('a', { inCarId: taxi.id, seatIndex: 0, carX: 20, carY: 0, carZ: 0, carYaw: 1, carSpeed: 9, carColor: '#ff0000', name: 'Mới', accessory: 'none' }); step(30); shot('a friend drives');
  friend('a', { x: 22, z: 2, name: 'Mới' }); step(30); shot('and gets out');
  Object.assign(w.mp, { connected: true, isHost: true }); { const tick = w.mp.tick; w.mp.tick = () => {}; // the host runs the ball for a friend at the pitch
    for (let i = 0; i < 3; i++) { Object.assign(w.soccerState, { x: 56, z: 178, vx: 0, vz: 0, celebrateTimer: 0 }); friend('a', { x: 54 + i, z: 180 - i }); step(20); }
    Object.assign(w.soccerState, { x: 70, z: 180, vx: 20, vz: 0 }); step(60); shot('a goal of a friend'); w.mp.tick = tick; }
  Object.assign(w.mp, { connected: false, isHost: false });
  friend('b', { x: 9, interiorId: 'cafe-1' }); H.onEmote('b', 'x'); H.onConfetti({ x: 1, y: 1, z: 9 }); step(200); shot('friends, one indoors');
  friend('c', { inCarId: taxi.id, seatIndex: 0, carX: 30, carZ: 0 }); step(5); H.onPeerLeft('b'); H.onPeerLeft('c'); step(10); shot('two left');

  Object.assign(w.mp, { connected: true, isHost: false }); // a guest: the host's ball, event and weather
  const tick = w.mp.tick; w.mp.tick = () => {};
  put(56, 190); H.onBall({ x: 50, z: 170, vx: 2, vz: -4, goals: 1, celebrateTimer: 0 }); step(20); H.onBall({ x: 51, z: 160, vx: 2, vz: -4, goals: 2, celebrateTimer: 2 }); step(30); shot('the ball of the host', true);
  for (const type of ['food_truck', 'golden_cat', 'dance_flashmob']) { H.onEventSync({ id: `h-${type}`, type, x: 58, y: 0, z: 192, yaw: 1, timeLeft: 20, progress: 0.4, emoji: '🎉', title: type }); step(40); shot(`event of the host ${type}`); }
  H.onEventSync(null); step(5); H.onEventSync({ id: 'h2', type: 'golden_cat', x: 58, y: 0, z: 192, yaw: 1, timeLeft: 20, progress: 0.4, emoji: '🐱', title: 't' }); step(5);
  H.onEventDone({ id: 'h2', type: 'golden_cat', x: 58, z: 192, r: 8, reward: 30 }); step(30); shot('event of the host done');
  Object.assign(w.mp, { connected: false, isHost: false }); w.mp.tick = tick; H.onPeerLeft('a');

  put(0, 14); w.enterDoorBuilding('pink-house'); await wait(500); window.__seed(5); step(30); shot('a room', true);
  for (const id of ['balloon', 'boombox', 'confetti']) { w.selectToy(id); w.toyState = { ...w.toyState, cooldowns: {} }; w.useActiveToy(); step(40); }
  shot('toys in a room', true);
  friend('d', { x: w.player.x + 1, z: w.player.z, y: w.player.y + 0.5, moving: false, interiorId: w._roomId(), pose: 'sit', roomPose: 'sit', sit: true }); step(20); shot('a friend in the room', true); H.onPeerLeft('d');
  w.exitDoorBuilding(); await wait(500); window.__seed(5); step(300); shot('outside again', true);
  return out;
};

(async () => {
  const urls = process.argv.slice(2, 4);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const run = async (url) => {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 400 } });
    await ctx.addInitScript(before);
    // The ids of three.js come from the same dice, so one shape less would change the whole day.
    await ctx.route('**/vendor/three.*.js*', async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replaceAll('4294967295*Math.random()', '4294967295*window.__id()') }); });
    const page = await ctx.newPage();
    page.setDefaultTimeout(0);
    page.on('pageerror', (e) => console.log(`${url} page error: ${e.message}`));
    await page.goto(url);
    await page.click('#enter-3d-btn', { force: true });
    await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.running, null, { timeout: 300000, polling: 200 });
    const rows = await page.evaluate(play);
    await ctx.close();
    return rows;
  };
  const [a, b] = await Promise.all(urls.map(run));
  let bad = 0;
  a.forEach(([what, s, said], i) => {
    const t = b[i][1];
    const off = Object.keys(s).filter((k) => s[k] !== t[k]);
    if (off.length) bad += 1;
    if (bad > 4 && off.length) return; // the first ones say where to look
    console.log(`${off.length ? '✗' : '✓'} ${what.padEnd(28)} ${off.map((k) => `${k}: ${String(s[k]).slice(0, 60)} -> ${String(t[k]).slice(0, 60)}`).join('; ')}`);
    if (off.includes('said')) { const j = said.findIndex((x, k) => x !== b[i][2][k]); console.log(`   first other word: ${said[j]?.slice(0, 200)}\n                 ->  ${b[i][2][j]?.slice(0, 200)}`); }
  });
  console.log(bad ? `${bad} of ${a.length} moments differ` : `all ${a.length} moments are the same`);
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
