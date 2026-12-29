// Words from strangers: does anything a changed game can send break the city?
// Run: node tools/strangers.cjs <url> host|guest [seed] [messages]
// Opens the city as the host or as a guest, sends every kind of co-op message, more than half of them spoiled, and
// steps the city in between. Lists what threw, places or money that are no number any more, and lists that grew.
// Add a new kind of message to MAKE. V_134: it found a call of a function that was gone, which no other test ran.
const { chromium } = require('playwright');
(async () => {
  const [url, role = 'host', seed = '1', N = '6000'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = new Map();
  p.on('pageerror', (e) => { const k = (e.stack || e.message).split('\n').slice(0, 3).join(' < ').slice(0, 260); errs.set(k, (errs.get(k) || 0) + 1); });
  await p.addInitScript(() => { localStorage.setItem('punch-face:w3d-guide', '{"done":true}'); });
  await p.addInitScript(() => { const none = () => {}; const P = WebGL2RenderingContext.prototype; const real = P.getExtension; P.getExtension = function get(n) { const e = real.call(this, n); return e && n === 'WEBGL_multi_draw' ? { multiDrawElementsWEBGL: none, multiDrawArraysWEBGL: none } : e; }; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[k] = none; });
  await p.goto(url); await p.click('#enter-3d-btn', { force: true });
  await p.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  const r = await p.evaluate(async ([role, seed, N]) => {
    let s = seed; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; const any = (a) => a[Math.floor(R() * a.length)];
    const w = window.__punchFace.getWorld3D(); cancelAnimationFrame(w.raf); w.running = false; const mp = w.mp; const out = { throws: {}, nan: [], n: 0, kinds: {} };
    let clock = 1000; mp.now = () => clock;
    const conn = (id) => ({ peer: id, open: true, send() {}, close() { this.open = false; }, peerConnection: { iceConnectionState: 'connected' } });
    const room = () => { mp.isHost = role === 'host'; mp.connected = true; mp.roomCode = 'ABCDEF'; mp.myId = 'me'; mp.pvp = true; mp._welcomed = R() < 0.5; mp.hostId = mp.isHost ? 'me' : 'h'; mp.conns.clear(); if (mp.isHost) for (const i of ['a', 'b', 'c']) mp.conns.set(i, conn(i)); else mp.conns.set('host', conn('h')); };
    room();
    const near = () => { const q = w.getWorldAnchorPos(); return [q.x + (R() - 0.5) * 20, q.z + (R() - 0.5) * 20]; };
    const cars = w.cars.map((c) => c.id); const guns = ['ak-47', 'pocket-pistol', 'punch', 'constructor', '__proto__']; const ids = () => any(['a', 'b', 'c', 'h', 'me', 'z' + Math.floor(R() * 40), '__proto__', 'constructor']);
    const rooms = [null, null, null, w._roomId?.() || null, 'mint-garage', 'mint-garage#1', '#', 'constructor', 'cafe#99'];
    const MAKE = {
      state: () => { const [x, z] = near(); const c = R() < 0.4 ? any(cars) : null; return { name: any(['Na', '<b>x</b>', '\u202Eabc', '']), x, y: 0, z, yaw: R() * 7, moving: R() < 0.5, skin: any(['bale', 'constructor', 'toString', 'zz']), accessory: any(['none', 'hat', 'crown']), inCarId: c, seatIndex: c ? Math.floor(R() * 7) - 1 : null, interiorId: any(rooms), carX: c ? x : null, carY: 0, carZ: z, carYaw: 1, carSpeed: 10, carColor: '#ff0000', boosting: true, wpn: any(guns), dead: R() < 0.1, roomPose: any([null, 'sit', 'sleep']), shot: any([null, 'peace', 'constructor']), stars: Math.floor(R() * 7), carHp: R() * 100, carSt: any(['ok', 'burning', 'wreck', 0, 1, 2]), carFuse: 3 }; },
      left: () => ({}), prize: () => ({ index: Math.floor(R() * 5) - 1 }), emote: () => ({ text: any(['hi', '<img src=x onerror=alert(1)>', '🐟'.repeat(40)]) }), pin: () => ({ x: R() * 400 - 200, z: R() * 400 - 200, clear: R() < 0.3 }),
      confetti: () => ({ x: near()[0], y: 1, z: near()[1], interiorId: any(rooms) }), toy: () => ({ toyId: any(['confetti', 'balloon', 'boombox', 'skate', '__proto__']), x: near()[0], y: 0, z: near()[1], yaw: 1, interiorId: any(rooms) }),
      kitchen: () => ({ m: any([{ k: 'j', to: 'me' }, { k: 'q', to: 'me' }, { k: 't', to: 'me', o: 1, p: 'rice', m: 0.5 }, { k: 'e', p: 'pho', pt: 5 }, { k: 's', p: 'pho', o: [], s: 5, pt: 0, sv: 0, st: 0 }]) }),
      tet: () => ({ m: any([{ k: 'in', on: 1 }, { k: 'go', s: 'phu-quy', v: 'easy' }, { k: 'tap', l: 1, h: 1, g: 1 }, { k: 'end', r: 2 }]) }),
      table: () => ({ m: any([{ k: 'o', at: ['cafe', 0], g: 'caro' }, { k: 'j', i: 1 }, { k: 'r', i: 1 }, { k: 'x', i: 1 }, { k: 'm', i: 1, n: 0, v: 3 }, { k: 's', i: 1, at: ['cafe', 0], g: 'caro', f: 0, p: [['a', 'x'], ['me', 'y']], m: [1, 2], x: -1 }]) }),
      home: () => ({ m: { h: [{ id: 'home-1', s: 1, f: [[0, 1]] }] } }), party: () => ({ m: any([{ k: 'j', g: 'hide' }, { k: 'q' }, { k: 's', g: 'race', p: [['a', 'x', 0]], t: 5 }]) }),
      task: () => ({ by: 'x', summary: '<b>y</b>' }),
      fx: () => { const [x, z] = near(); return { k: any(['shot', 'hit', 'boom', 'carboom', 'die', 'pvp', 'punch']), x, y: 1, z, x2: x + 5, y2: 1, z2: z, r: 4, n: 50, car: any(cars), to: any(['me', 'a']), w: any(guns), by: any(['me', 'a', 'npc']) }; },
      cars: () => ({ r: Array.from({ length: 5 }, () => [any(cars), near()[0], 0, near()[1], R() * 6, R() * 20, R() * 100, Math.floor(R() * 4), R() * 5, 1]), lt: R() * 90, f: 1 }),
      npcs: () => ({ r: Array.from({ length: 5 }, () => [Math.floor(R() * 200), near()[0], near()[1], R() * 6, Math.floor(R() * 64), R() * 100]), d: [1, 2, 999], b: [0, 0, 1, 1, 1, 1] }),
      npcdmg: () => ({ i: Math.floor(R() * 200), n: R() * 500, w: any(guns), head: R() < 0.5 }), npcatk: () => ({ i: Math.floor(R() * 200), n: R() * 50, kind: any(['punch', 'shot']), hit: true }),
      evdone: () => ({ id: 'ev-1', type: any(['constructor', 'gift', 'race']), x: 0, z: 0 }), prop: () => ({ i: Math.floor(R() * 500), cx: near()[0], cz: near()[1], cyaw: 1, spd: 20 }),
      cardmg: () => ({ car: any(cars), n: R() * 300, to: any(['me', 'a', null]) }), seatdeny: () => ({ car: any(cars) }), hello: () => ({}), full: () => ({}), welcome: () => ({ prizes: [0, 1, 2, 9, '1'], timePhase: R() * 9, pvp: R() < 0.5 }),
      world: () => ({ timePhase: R(), wx: [Math.floor(R() * 9), Math.floor(R() * 9), 50, 5], ev: any([null, ['ev-1', any(['gift', 'race', 'constructor']), near()[0], near()[1], 1, 20, 0]]), pvp: R() < 0.5 }),
    };
    const odd = () => any([null, undefined, NaN, Infinity, -1, 0, 1e308, 2 ** 53, '', 'constructor', '__proto__', 'x'.repeat(9000), true, [], {}, [[]], [null], { length: 5 }, { toString: 1 }, new Array(5000).fill(1), 0.5]);
    const spoil = (o, d = 0) => { if (!o || typeof o !== 'object') return odd(); const k = Object.keys(o); if (!k.length || R() < 0.1) return odd(); const c = any(k); o[c] = d < 3 && R() < 0.6 && o[c] && typeof o[c] === 'object' ? spoil(o[c], d + 1) : odd(); return o; };
    const nanAt = () => { const f = []; const t = (n, o, ks) => { for (const k of ks) if (o[k] != null && !Number.isFinite(o[k])) f.push(`${n}.${k}`); }; t('player', w.player, ['x', 'y', 'z', 'yaw']); t('me', w.combat.f, ['hp', 'armor']); t('w', w, ['cash', 'timePhase', 'elapsed']); for (const c of w.cars) t(`car ${c.id}`, c, ['x', 'y', 'z', 'yaw', 'speed']); for (const n of w.npcs) t('npc', n, ['x', 'z', 'yaw']); for (const q of w.remotePlayers.values()) t('friend', q, ['x', 'y', 'z', 'tx', 'tz']); return [...new Set(f)]; };
    const kinds = Object.keys(MAKE);
    for (let i = 0; i < N; i++) {
      const t = any(kinds); if ((t === 'full' || t === 'hello') && R() < 0.8) continue; let m = { t, id: ids(), ...MAKE[t]() }; if (R() < 0.55) m = spoil(m) ?? {}; if (m && typeof m === 'object' && R() < 0.9) m.t = t;
      out.n++; out.kinds[t] = (out.kinds[t] || 0) + 1; clock += 0.12;
      try { mp._handleMessage(role === 'host' ? any(['a', 'b', 'c']) : 'host', m); } catch (e) { const k = `${t}: ${(e.stack || '').split('\n').slice(0, 3).join(' < ')}`.slice(0, 260); (out.throws[k] ||= { n: 0, m: (() => { try { return JSON.stringify(m).slice(0, 200); } catch { return '?'; } })() }).n++; }
      if (i % 4 === 0) { try { w._step(1 / 30); } catch (e) { const k = `STEP after ${t}: ${(e.stack || '').split('\n').slice(0, 4).join(' < ')}`.slice(0, 340); (out.throws[k] ||= { n: 0, m: (() => { try { return JSON.stringify(m).slice(0, 200); } catch { return '?'; } })() }).n++; } }
      if (i % 200 === 0) { const f = nanAt(); if (f.length) { out.nan.push([i, t, f.slice(0, 6)]); if (out.nan.length > 5) break; } if (!mp.connected) room(); if (w.combat.f.hp <= 0 && R() < 0.5) w.combat.f.hp = w.combat.f.maxHp; await new Promise((q) => setTimeout(q, 0)); }
    }
    out.sizes = Object.fromEntries(Object.entries(mp).filter(([, v]) => v instanceof Map || v instanceof Set).map(([k, v]) => [k, v.size]).filter(([, n]) => n)); out.remote = w.remotePlayers.size; out.cash = w.cash; out.children = w.scene.children.length; out.html = [...document.querySelectorAll('b,img')].filter((e) => /onerror|^x$|^y$/.test(e.outerHTML + e.textContent)).length;
    return out;
  }, [role, Number(seed), Number(N)]);
  console.log(role, seed, JSON.stringify({ n: r.n, nan: r.nan, sizes: r.sizes, remote: r.remote, cash: r.cash, children: r.children, html: r.html, kinds: Object.keys(r.kinds).length }));
  for (const [k, v] of Object.entries(r.throws)) console.log('  THROW', v.n, k, '\n     ', v.m);
  for (const [k, v] of errs) console.log('  PAGE', v, k);
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
