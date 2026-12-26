// V_98: party games for 1 to 6 friends: a race, football, tag and prop hunt. Pure: no DOM, no Three.js, no network.
// The host runs `stepParty` for the whole room from the spots it already receives (18 a second). A guest only says
// yes, no, "another prop" or "I quit", so nobody can claim a gate, a goal or a catch, and nobody can hold a game up.
import { TRIAL_COURSES } from './world3d-trial-logic.js?v=125';
import { SOCCER_PITCH } from './world3d-events.js?v=125';
import { bucketAllow } from './world3d-mp-logic.js?v=125';

/** `min` people it needs, `fill` up to this many with computer players, `foot`: played on foot. */
export const GAMES = new Map([
  ['race', { icon: '🏁', name: 'Đua xe', min: 1, fill: 4, maxS: 170, how: 'Chạy qua từng cột sáng. Về trước là thắng!' }],
  ['ball', { icon: '⚽', name: 'Đá banh', min: 1, fill: 4, maxS: 120, foot: true, how: 'Chạy vào banh để sút. 5 bàn là thắng!' }],
  ['tag', { icon: '🔥', name: 'Rượt bắt', min: 2, fill: 0, maxS: 90, foot: true, how: 'Ai dính lửa thì chạm người khác để truyền!' }],
  ['hide', { icon: '🪴', name: 'Trốn tìm', min: 2, fill: 0, maxS: 72, foot: true, how: 'Biến thành đồ vật rồi đứng im. Người tìm chạm vào là bắt!' }],
]);

export const PARTY = {
  callS: 10, readyS: 4, podiumS: 9, // answer, get in place, look at the podium
  graceS: 25,        // the race goes on this long after the first one home
  jumpM: 15,         // a longer step than this is a teleport, not a drive through a gate
  gateR: 10, laps: 2,
  touchM: 2.1, safeS: 1.6, itPace: 1.05, // tag: reach, the new one cannot tag yet, and is 5% faster
  goals: 5,
  hideS: 12, findM: 2, hidePace: 0.45, kinds: 8, // hide: time to hide, reach, how fast a flowerpot walks
  strayM: 6,         // this far outside the circle brings you back
  sendS: 0.1, slowSendS: 0.25, lostS: 6,
  cash: [300, 220, 160, 120, 100, 80], roundCash: 2, // by place; only a finished game pays
};
export const PARTY_RATE = { perS: 4, burst: 8 };
export const PHASES = ['call', 'ready', 'play', 'podium'];
const MAX = 6;

/** Open ground for the games on foot: no traffic, no water, nothing to fall off. */
export const ARENAS = [
  { name: 'Bãi cỏ Đại Học', x: 42, z: 301, r: 21 },
  { name: 'Bãi cỏ Hồ Gươm', x: -224, z: 478, r: 21 },
  { name: 'Sân nhào lộn', x: -170, z: -178, r: 25 },
];

/** The road round each lap: corners in driving order. The first point is the start line. */
const ROADS = new Map([
  ['san-dua-loop', [[-196, -112], [-112, -112], [-112, -224], [-224, -224], [-224, -112]]],
  ['hue-loop', [[-56, 336], [0, 336], [0, 448], [-112, 448], [-112, 336]]],
  ['uni-loop', [[-56, 224], [-112, 224], [-112, 112], [112, 112], [112, 224]]],
]);
export const RACES = TRIAL_COURSES.filter((c) => ROADS.has(c.id)).map((c) => ({ id: c.id, name: c.name, gates: [...c.gates, c.start], corners: ROADS.get(c.id) }));
/** Same model for everyone, borrowed from the traffic. */
export const RACE_CARS = ['lime-coupe', 'teal-sedan', 'cherry-hatch', 'blue-sedan', 'white-hatch', 'orange-van', 'brown-pickup', 'navy-suv'];

export const placesOf = (game) => (game === 'race' ? RACES : game === 'ball' ? [{ name: 'Sân Vận Động', x: SOCCER_PITCH.cx, z: SOCCER_PITCH.cz, r: 24 }] : ARENAS);

/** Small numbers from a seed: the same everywhere, so nothing random has to travel. */
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- the lap as a line ----------
const STEP = 2;
const LINES = new Map();
/** A lap as points every 2 m with round corners: { x, z, len, n, slow } (`slow`: the corner speed there). */
export function raceLine(place) {
  if (LINES.has(place)) return LINES.get(place);
  const { corners } = RACES[place];
  const raw = [];
  const n = corners.length;
  const cut = 9;
  for (let i = 0; i < n; i++) {
    const a = corners[(i + n - 1) % n]; const b = corners[i]; const c = corners[(i + 1) % n];
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]); const lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const p = [b[0] + ((a[0] - b[0]) / la) * cut, b[1] + ((a[1] - b[1]) / la) * cut];
    const q = [b[0] + ((c[0] - b[0]) / lc) * cut, b[1] + ((c[1] - b[1]) / lc) * cut];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6; const u = 1 - t;
      raw.push([u * u * p[0] + 2 * u * t * b[0] + t * t * q[0], u * u * p[1] + 2 * u * t * b[1] + t * t * q[1]]);
    }
  }
  // Start at the line itself (corner 0 lies on a straight, so its "corner" is flat).
  const start = raw.splice(0, 3);
  raw.push(...start);
  const xs = []; const zs = [];
  let left = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i]; const b = raw[(i + 1) % raw.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let at = left;
    while (at < d) { xs.push(a[0] + ((b[0] - a[0]) * at) / d); zs.push(a[1] + ((b[1] - a[1]) * at) / d); at += STEP; }
    left = at - d;
  }
  const line = { x: xs, z: zs, n: xs.length, len: xs.length * STEP, slow: [] };
  for (let i = 0; i < line.n; i++) {
    const turn = Math.abs(angle(yawAt(line, i + 4) - yawAt(line, i - 4)));
    line.slow.push(turn > 0.35 ? 13 : 99);
  }
  LINES.set(place, line);
  return line;
}
const wrap = (i, n) => ((i % n) + n) % n;
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const yawAt = (l, i) => { const a = wrap(i, l.n); const b = wrap(i + 1, l.n); return Math.atan2(l.x[b] - l.x[a], l.z[b] - l.z[a]); };

/** The spot `s` metres along the lap, `side` metres to the left of the line. Writes into `out`. */
export function onLine(line, s, side = 0, out = {}) {
  const f = wrap(s, line.len) / STEP;
  const i = Math.floor(f) % line.n; const j = (i + 1) % line.n; const t = f - Math.floor(f);
  out.yaw = yawAt(line, i) + angle(yawAt(line, i + 1) - yawAt(line, i)) * t;
  out.x = line.x[i] + (line.x[j] - line.x[i]) * t + Math.cos(out.yaw) * side;
  out.z = line.z[i] + (line.z[j] - line.z[i]) * t - Math.sin(out.yaw) * side;
  return out;
}

/** Nearest metre of the lap to a point, and how far off it is. */
export function nearLine(line, x, z) {
  let best = 0; let d = Infinity;
  for (let i = 0; i < line.n; i++) { const q = (line.x[i] - x) ** 2 + (line.z[i] - z) ** 2; if (q < d) { d = q; best = i; } }
  return { s: best * STEP, off: Math.sqrt(d) };
}

/** Where seat `i` of `n` stands when a game begins: { x, z, yaw }. */
export function startSpot(game, place, i, n, team = 0) {
  if (game === 'race') return onLine(raceLine(place), -7 - Math.floor(i / 2) * 6.5, i % 2 ? 2.6 : -2.6);
  const p = placesOf(game)[place];
  if (game === 'ball') { const s = team ? 1 : -1; return { x: p.x + s * (6 + Math.floor(i / 2) * 3.5), z: p.z + (i % 4 < 2 ? -3 : 3), yaw: -s * (Math.PI / 2) }; }
  const a = (i / n) * Math.PI * 2;
  return { x: p.x + Math.sin(a) * p.r * 0.5, z: p.z + Math.cos(a) * p.r * 0.5, yaw: a + Math.PI };
}

// ---------- the game ----------
const newPlayer = (id, name, human) => ({ id, name, human, yes: null, gone: false, team: 0, score: 0, done: 0, next: 0, kind: 0, it: false, hid: false, car: null, safe: 0, last: null, lineM: 0 });

/** The host opens a game for `people` ([{ id, name }], the host first). Alone there is nobody to ask. */
export function openParty(game, people, seed, place = seed % placesOf(game).length) {
  const g = GAMES.get(game);
  if (!g || !people.length) return null;
  const st = { id: (seed % 9999) + 1, game, place: place % placesOf(game).length, seed: seed >>> 0, phase: 'call', t: 0, players: people.slice(0, MAX).map((p) => newPlayer(p.id, p.name, true)), goals: [0, 0], first: 0 };
  st.players[0].yes = true;
  return st;
}

export const playerOf = (st, id) => st?.players.find((p) => p.id === id) || null;
/** Still in the game (a computer player too). */
export const active = (p) => p.yes && !p.gone;
const humans = (st) => st.players.filter((p) => p.human && active(p));

export function answer(st, id, yes) {
  const p = playerOf(st, id);
  if (!p || st.phase !== 'call') return false;
  p.yes = Boolean(yes);
  return true;
}

/** Left the room, or pressed "quit". The rest play on. */
export function quit(st, id) {
  const p = playerOf(st, id);
  if (!p || p.gone) return false;
  p.gone = true;
  p.hid = false;
  if (p.it && st.game === 'tag') { p.it = false; const next = st.players.find(active); if (next) { next.it = true; next.safe = PARTY.safeS; } }
  return true;
}

/** The answers are in: drop who stays out, fill up with computer players, give teams and jobs. */
function gather(st) {
  const g = GAMES.get(st.game);
  st.players = st.players.filter((p) => p.yes && !p.gone);
  if (st.players.length < g.min) return false;
  const people = st.players.length;
  for (let i = people; i < g.fill; i++) st.players.push({ ...newPlayer(`bot-${i}`, BOT_NAMES[(st.seed + i) % BOT_NAMES.length], false), yes: true });
  const roll = dice(st.seed);
  const turn = Math.floor(roll() * people);
  st.players.forEach((p, i) => {
    p.team = (i + (st.seed & 1)) % 2;
    p.kind = Math.floor(roll() * PARTY.kinds);
    if (st.game === 'tag') p.it = i === turn;
    if (st.game === 'hide') { p.it = i === turn || (people > 4 && i === (turn + 1) % people); p.hid = !p.it; p.team = p.it ? 1 : 0; }
  });
  return true;
}
const BOT_NAMES = ['Tí Nitro', 'Bà Năm', 'Chú Bảy', 'Cô Ba', 'Út Lì', 'Mèo Mun', 'Anh Tư'];

/** Did the move from (ax, az) to (bx, bz) pass within `r` of the gate? */
function passed(ax, az, bx, bz, gate, r) {
  const dx = bx - ax; const dz = bz - az; const l = dx * dx + dz * dz;
  const jump = l > PARTY.jumpM ** 2;
  const t = l > 0 && !jump ? Math.max(0, Math.min(1, ((gate.x - ax) * dx + (gate.z - az) * dz) / l)) : 1;
  return Math.hypot(ax + dx * t - gate.x, az + dz * t - gate.z) <= r;
}

const NONE = Object.freeze([]);
/**
 * One frame on the host. `seen(id)` gives where a player is ({ x, z, y, car }) or null. Changes `st` and returns what
 * happened: [{ k: 'ready' | 'go' | 'gate' | 'home' | 'tag' | 'found' | 'seek' | 'end' | 'off' | 'over', id }].
 */
export function stepParty(st, dt, seen) {
  st.t += dt;
  if (st.phase === 'call') {
    if (st.t < PARTY.callS && st.players.some((p) => p.yes === null && !p.gone)) return NONE;
    if (!gather(st)) return [{ k: 'off' }];
    enter(st, 'ready');
    return [{ k: 'ready' }];
  }
  if (st.phase === 'podium') return st.t < PARTY.podiumS ? NONE : [{ k: 'over' }];
  if (humans(st).length < GAMES.get(st.game).min) { // the others left
    if (st.phase === 'ready' || !humans(st).length) return [{ k: 'off' }];
    enter(st, 'podium');
    return [{ k: 'end' }];
  }
  if (st.phase === 'ready') {
    if (st.t < PARTY.readyS) return NONE;
    enter(st, 'play');
    for (const p of st.players) p.last = null;
    return [{ k: 'go' }];
  }
  const out = PLAY[st.game](st, dt, seen);
  if (st.phase === 'play' && st.t >= GAMES.get(st.game).maxS) { enter(st, 'podium'); return [...out, { k: 'end' }]; }
  return out;
}
function enter(st, phase) { st.phase = phase; st.t = 0; }
const end = (st, out) => { enter(st, 'podium'); return [...out, { k: 'end' }]; };

const PLAY = {
  race(st, dt, seen) {
    const race = RACES[st.place];
    const all = race.gates.length * PARTY.laps;
    let out = NONE;
    let home = 0; let on = 0;
    for (const p of st.players) {
      if (!active(p)) continue;
      if (p.done) { home += p.human; continue; }
      on += p.human;
      const at = seen(p.id);
      if (!at) continue;
      const gate = race.gates[p.next % race.gates.length];
      const from = p.last || (p.last = { x: at.x, z: at.z });
      if (at.car && passed(from.x, from.z, at.x, at.z, gate, PARTY.gateR)) {
        p.next += 1;
        if (p.next >= all) {
          p.done = st.t;
          st.first ||= st.t;
          if (p.human) { home += 1; on -= 1; }
          out = [...out, { k: 'home', id: p.id }];
        } else out = [...out, { k: 'gate', id: p.id }];
      }
      const to = race.gates[p.next % race.gates.length];
      p.lineM = Math.hypot(to.x - at.x, to.z - at.z);
      p.last.x = at.x; p.last.z = at.z;
    }
    return (home && !on) || (st.first && st.t > st.first + PARTY.graceS) ? end(st, out) : out;
  },
  ball(st) { return Math.max(...st.goals) >= PARTY.goals ? end(st, NONE) : NONE; },
  tag(st, dt, seen) {
    const it = st.players.find((p) => p.it);
    if (!it) return NONE;
    it.score += dt;
    it.safe = Math.max(0, it.safe - dt);
    const me = seen(it.id);
    if (!me || it.safe > 0 || me.down) return NONE;
    for (const p of st.players) {
      if (p === it || !active(p)) continue;
      const at = seen(p.id);
      if (!at || !near(me, at, PARTY.touchM)) continue;
      it.it = false; p.it = true; p.safe = PARTY.safeS;
      return [{ k: 'tag', id: p.id, by: it.id }];
    }
    return NONE;
  },
  hide(st, dt, seen) {
    const now = st.t >= PARTY.hideS;
    let out = now && st.t - dt < PARTY.hideS ? [{ k: 'seek' }] : NONE;
    if (!now) return out;
    let left = 0;
    for (const p of st.players) {
      if (!p.hid || !active(p)) continue;
      left += 1;
      const at = seen(p.id);
      if (!at) continue;
      for (const q of st.players) {
        const eye = q.it && active(q) ? seen(q.id) : null;
        if (!eye || !near(eye, at, PARTY.findM)) continue;
        p.hid = false; p.it = true; p.done = st.t; // the found one helps to look
        q.score += 1;
        left -= 1;
        out = [...out, { k: 'found', id: p.id, by: q.id }];
        break;
      }
    }
    return left ? out : end(st, out);
  },
};
const near = (a, b, r) => Math.abs((a.y || 0) - (b.y || 0)) < 2.4 && Math.hypot(a.x - b.x, a.z - b.z) <= r;

/** A goal in the west or east end. Teams: 0 starts in the west and shoots east. */
export function goalFor(st, side) {
  if (st?.game !== 'ball' || st.phase !== 'play') return -1;
  const team = side === 'east' ? 0 : 1;
  st.goals[team] += 1;
  return team;
}

/** The order of the players now, best first: [{ p, rank, text }]. Equal results share a rank. */
/** Every number is rounded as on the wire, so the table reads the same on every screen. */
export function standing(st) {
  const key = {
    race: (p) => (p.done ? r1(p.done) : 1e6 - p.next * 1e3 + Math.min(900, Math.round(p.lineM))),
    ball: (p) => -(st.goals[p.team] - st.goals[1 - p.team]),
    tag: (p) => r1(p.score),
    hide: (p) => (p.team ? (st.players.some((q) => q.hid && active(q)) ? 1e4 : -1) : p.done ? 1e3 - r1(p.done) : 0),
  }[st.game];
  const text = {
    race: (p) => (p.done ? clock(r1(p.done)) : `${p.next}/${RACES[st.place].gates.length * PARTY.laps} cổng`),
    ball: (p) => `${st.goals[p.team]} : ${st.goals[1 - p.team]}`,
    tag: (p) => `dính lửa ${Math.round(r1(p.score))}s`,
    hide: (p) => (p.team ? `tìm được ${p.score}` : p.done ? `trốn ${Math.round(r1(p.done) - PARTY.hideS)}s` : 'không ai tìm ra'),
  }[st.game];
  const rows = st.players.filter(active).map((p) => ({ p, v: key(p), text: text(p), rank: 0 })).sort((a, b) => a.v - b.v);
  rows.forEach((r, i) => { r.rank = i && Math.abs(r.v - rows[i - 1].v) < 1e-6 ? rows[i - 1].rank : i + 1; });
  return rows;
}
/** Does this traffic car clear the middle for a racer? Both ways: one coming towards the race moves over too. */
export function makesRoom(racer, car) {
  const dx = car.x - racer.x; const dz = car.z - racer.z;
  const fx = Math.sin(racer.yaw); const fz = Math.cos(racer.yaw);
  const ahead = dx * fx + dz * fz;
  return ahead > -6 && ahead < 60 && Math.abs(dx * fz - dz * fx) < 7 && Math.abs(Math.cos(car.yaw - racer.yaw)) > 0.7;
}
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s * 10) % 10)}`;
export const cashFor = (rank) => PARTY.cash[Math.min(rank, PARTY.cash.length) - 1] || 0;
/** Seconds left in the phase. */
export const leftS = (st) => Math.max(0, ({ call: PARTY.callS, ready: PARTY.readyS, podium: PARTY.podiumS }[st.phase] ?? (st.game === 'hide' && st.t < PARTY.hideS ? PARTY.hideS : GAMES.get(st.game).maxS)) - st.t);

// ---------- computer drivers ----------
/** Three characters: a steady one, a quick one that slips, a slow one that never does. */
const DRIVERS = [{ mps: 20.2, slip: 0.5 }, { mps: 21.6, slip: 0.95 }, { mps: 18.6, slip: 0.15 }];
export function newDriver(i, seed) {
  const roll = dice(seed + 77 * (i + 1));
  const c = DRIVERS[i % DRIVERS.length];
  return { s: 0, v: 0, side: 0, lane: i % 2 ? 2.4 : -2.4, mps: c.mps * (0.96 + roll() * 0.08), slip: c.slip, wait: 4 + roll() * 5, oops: 0, roll, x: 0, z: 0, yaw: 0, total: 0 };
}
/**
 * One frame of a computer driver. `lead`: metres in front of the best person (behind: negative). `blockM`: metres to
 * the car ahead in its lane (Infinity when free), `blockV` its speed. Writes x, z and yaw into the driver.
 */
export function stepDriver(d, line, dt, { lead = 0, blockM = Infinity, blockV = 0 } = {}) {
  d.wait -= dt;
  if (d.wait <= 0) { d.wait = 5 + d.roll() * 7; if (d.roll() < d.slip) d.oops = 0.7 + d.roll() * 0.7; }
  d.oops = Math.max(0, d.oops - dt);
  const kind = 1 + Math.max(-0.1, Math.min(0.16, -lead / 400)); // waits a little, hurries a little: a close race is the fun one
  let want = d.mps * kind;
  const ahead = d.v * d.v / 40;
  for (let m = 0; m <= ahead; m += 6) want = Math.min(want, line.slow[Math.floor(wrap(d.s + m, line.len) / STEP) % line.n] * Math.max(1, kind));
  if (d.oops > 0) want *= 0.55;
  if (blockM < 14) { d.lane = -Math.sign(d.lane || 1) * 2.4; if (blockM < 7) want = Math.min(want, Math.max(2, blockV - 1)); }
  d.v += Math.max(-24 * dt, Math.min(12 * dt, want - d.v));
  const swerve = d.oops > 0 ? Math.sin(d.oops * 9) * 1.3 : 0;
  d.side += (d.lane + swerve - d.side) * Math.min(1, dt * 1.8);
  d.s += d.v * dt;
  d.total += d.v * dt;
  onLine(line, d.s, d.side, d);
  return d;
}

// ---------- computer footballers ----------
export function newKicker(i, seed) { const roll = dice(seed + 991 * (i + 1)); return { x: 0, z: 0, yaw: 0, v: 0, aim: 0, wait: 0, roll, pace: 7.6 + roll() * 1.2 }; }
/** One frame: the nearest of a team goes behind the ball and through it, the other one guards the goal. */
export function stepKicker(k, ball, team, chase, dt) {
  const s = team ? -1 : 1; // the way it shoots
  k.wait -= dt;
  if (k.wait <= 0) { k.wait = 0.5 + k.roll() * 0.8; k.aim = (k.roll() - 0.5) * 3.4; }
  let tx = SOCCER_PITCH.cx - s * 12; let tz = SOCCER_PITCH.cz + Math.max(-3, Math.min(3, (ball.z - SOCCER_PITCH.cz) * 0.5));
  if (chase) {
    const goalX = s > 0 ? SOCCER_PITCH.maxX : SOCCER_PITCH.minX;
    const gx = goalX - ball.x; const gz = SOCCER_PITCH.cz + k.aim - ball.z; const l = Math.hypot(gx, gz) || 1;
    const behind = (k.x - ball.x) * gx + (k.z - ball.z) * gz < -0.6 * l;
    const back = behind ? 0 : 2.4;
    const round = behind ? 0 : (k.z >= ball.z ? 1.6 : -1.6);
    tx = ball.x - (gx / l) * back; tz = ball.z - (gz / l) * back + round;
  }
  const dx = tx - k.x; const dz = tz - k.z; const d = Math.hypot(dx, dz);
  k.v += ((d > 0.4 ? k.pace : 0) - k.v) * Math.min(1, dt * 7);
  if (d > 0.05) {
    k.yaw += angle(Math.atan2(dx, dz) - k.yaw) * Math.min(1, dt * 10);
    const go = Math.min(d, k.v * dt);
    k.x += (dx / d) * go; k.z += (dz / d) * go;
  }
  return k;
}

// ---------- on the wire ----------
const r1 = (v) => Math.round(v * 10) / 10;
const flags = (p) => (p.human ? 1 : 0) | (p.gone ? 2 : 0) | (p.it ? 4 : 0) | (p.hid ? 8 : 0) | (p.yes ? 16 : 0) | (p.yes === false ? 32 : 0);
/** What the host sends. `bots`: footballers [{ x, z, yaw }] in the order of the computer players. */
export function packParty(st, bots = null) {
  const m = { k: 's', i: st.id, g: st.game, ph: PHASES.indexOf(st.phase), t: r1(st.t), pl: st.place, sd: st.seed, go: st.goals, p: st.players.map((p) => [p.id, p.name, flags(p), p.team, r1(p.score), r1(p.done), p.next, p.kind, p.car, Math.round(p.lineM)]) };
  if (bots) m.b = bots.map((b) => [r1(b.x), r1(b.z), r1(b.yaw)]);
  return m;
}
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

/** Check a message from another player. Null when anything in it is off. */
export function cleanParty(m) {
  if (!m || typeof m !== 'object') return null;
  const i = int(m.i, 1, 9999);
  if (!i) return null;
  if (m.k === 'a') return { k: 'a', i, y: m.y === 1 };
  if (m.k === 'q' || m.k === 'c' || m.k === 'x') return { k: m.k, i };
  if (m.k !== 's' || !GAMES.has(m.g) || !Array.isArray(m.p) || !m.p.length || m.p.length > MAX) return null;
  const phase = PHASES[int(m.ph, 0, 3) ?? -1];
  const place = int(m.pl, 0, placesOf(m.g).length - 1);
  const t = num(m.t, 0, 400);
  const seed = int(m.sd, 0, 4294967295);
  if (!phase || place === null || t === null || seed === null || !Array.isArray(m.go)) return null;
  const st = { id: i, game: m.g, phase, t, place, seed, goals: [int(m.go[0], 0, 99) ?? 0, int(m.go[1], 0, 99) ?? 0], players: [], bots: [], first: 0 };
  for (const row of m.p) {
    if (!Array.isArray(row)) return null;
    const [id, name, f, team, score, done, next, kind, car, lineM] = row;
    const p = newPlayer(str(id, 64), str(name, 16), false);
    if (!p.id || !p.name || int(f, 0, 63) === null) return null;
    Object.assign(p, {
      human: Boolean(f & 1), gone: Boolean(f & 2), it: Boolean(f & 4), hid: Boolean(f & 8), yes: f & 16 ? true : f & 32 ? false : null,
      team: int(team, 0, 1) ?? 0, score: num(score, 0, 999) ?? 0, done: num(done, 0, 999) ?? 0, next: int(next, 0, 99) ?? 0,
      kind: int(kind, 0, PARTY.kinds - 1) ?? 0, car: RACE_CARS.includes(car) ? car : null, lineM: num(lineM, 0, 2000) ?? 0,
    });
    st.players.push(p);
  }
  if (Array.isArray(m.b)) for (const b of m.b.slice(0, MAX)) if (Array.isArray(b) && b.every((v) => num(v, -999, 999) !== null) && b.length === 3) st.bots.push({ x: b[0], z: b[1], yaw: b[2] });
  return { k: 's', st };
}
export const partyAllow = (bucket, nowS) => bucketAllow(bucket, nowS, PARTY_RATE);

// ---------- props to hide as ----------
/** The things lying around in the circle, from the seed: [{ kind, x, z, yaw }]. `free(x, z)` says where one may stand. */
export function decoys(seed, arena, free = () => true, n = 40) {
  const roll = dice(seed + 5);
  const out = [];
  for (let tries = 0; out.length < n && tries < n * 8; tries++) {
    const a = roll() * Math.PI * 2; const r = Math.sqrt(roll()) * (arena.r - 1.5);
    const p = { kind: out.length % PARTY.kinds, x: arena.x + Math.sin(a) * r, z: arena.z + Math.cos(a) * r, yaw: roll() * Math.PI * 2 };
    if (free(p.x, p.z) && out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 2.6)) out.push(p);
  }
  return out;
}
/** Outside the circle by too much: bring them back to its edge. */
export function strayed(arena, x, z) {
  const d = Math.hypot(x - arena.x, z - arena.z);
  if (d <= arena.r + PARTY.strayM) return null;
  const k = (arena.r - 3) / d;
  return { x: arena.x + (x - arena.x) * k, z: arena.z + (z - arena.z) * k };
}
