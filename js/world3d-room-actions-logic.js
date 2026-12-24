// V_21: things to do inside rooms. Pure data and math: no DOM, no three.js.
//
// Four kinds of spot, the same in every room, dressed per interior kind:
//   sit / sleep : chairs, stools, sofas and beds record a spot when the layout places them
//                 (world3d-interior-logic.js). Resting a few seconds gives the rest buff.
//   fun         : the room's signature piece (karaoke mic, piano, arcade cabinet...). Press it for a
//                 little show. No reward, just joy.
//   counter     : the worker. Opens the shop panel, whose "help" button starts the timing game.
// The timing game is one game for every kind: a marker sweeps a bar, press when it is in the
// green zone, three rounds. Each kind gives it its own verb and emoji.
import { ROOM, PLAYER_RADIUS, resolveInteriorMove } from './world3d-interior-logic.js?v=110';

export const ROOM_ACTION_RULES = {
  reach: 1.4,          // how close to a spot the prompt shows (m)
  sleepReach: 1.75,    // beds are big: reachable from the side and from the foot end
  restS: 3,            // sit this long to get the rest buff
  restBuffS: 20,       // speed + jump buff after resting
  sleepBuffS: 35,      // a nap gives more
  restCooldownS: 40,   // per room, so you can't farm buffs on one chair
  gameCooldownS: 20,   // per room
};

/** Verb + emoji of the timing game in each kind (the work you help with). */
export const ROOM_GAMES = {
  hospital: ['Băng bó bệnh nhân', '🩹'], clinic: ['Đo huyết áp', '🩺'], pharmacy: ['Xếp thuốc lên kệ', '💊'],
  spa: ['Đắp mặt nạ', '🧖'], nail_spa: ['Sơn móng thật đều', '💅'], salon: ['Tỉa tóc cho khách', '✂️'],
  school: ['Chấm bài kiểm tra', '📝'], library: ['Xếp sách đúng kệ', '📚'], police: ['Đóng dấu hồ sơ', '🗂️'],
  fire: ['Cuộn vòi chữa cháy', '🧯'], post: ['Phân loại thư', '✉️'], bank: ['Đếm tiền thật nhanh', '💵'],
  hotel: ['Xách vali cho khách', '🧳'], dorm: ['Gấp chăn màn', '🛏️'], home: ['Rửa bát giúp nhà', '🍽️'],
  restaurant: ['Bưng phở ra bàn', '🍜'], tea: ['Lắc trà sữa', '🧋'], icecream: ['Xoắn kem ốc quế', '🍦'],
  bakery: ['Nhào bột bánh mì', '🥖'], cafe: ['Pha phin cà phê', '☕'], gym: ['Nâng tạ', '🏋️'],
  dojo: ['Đấm bao cát', '🥋'], karaoke: ['Hát đúng nhịp', '🎤'], music: ['Gõ trống đúng phách', '🥁'],
  art: ['Tô màu không lem', '🎨'], workshop: ['Siết ốc vít', '🔧'], observatory: ['Chỉnh kính thiên văn', '🔭'],
  cinema: ['Nổ bắp rang', '🍿'], arcade: ['Gắp thú bông', '🧸'], office: ['Gõ báo cáo', '⌨️'],
  lounge: ['Lắc cocktail', '🍹'], museum: ['Lau tủ trưng bày', '🏺'], beach: ['Bơm phao bơi', '🛟'],
  shop: ['Xếp hàng lên kệ', '📦'],
};

/** What the fun spot does in each kind: emoji, a short line (sound effects only, no voices). */
export const ROOM_FUN = {
  hospital: ['💓', 'Máy đo nhịp tim kêu tít tít!'], clinic: ['⚖️', 'Bước lên cân: vẫn nhẹ như mèo!'],
  pharmacy: ['🍬', 'Một viên kẹo vitamin miễn phí!'], spa: ['🌸', 'Hít thở thật sâu… thơm quá!'],
  nail_spa: ['💅', 'Móng tay lấp lánh bảy màu!'], salon: ['💇', 'Xoay ghế cắt tóc vòng vòng!'],
  school: ['🔔', 'Reng reng! Ra chơi rồi!'], library: ['🤫', 'Suỵt… lật một trang truyện tranh.'],
  police: ['🚨', 'Bấm còi báo động thử cái!'], fire: ['🧑‍🚒', 'Trượt cột cứu hỏa vèo một cái!'],
  post: ['📮', 'Thả một lá thư vào thùng thư!'], bank: ['🪙', 'Nhét đồng xu vào heo đất!'],
  hotel: ['🛎️', 'Ding! Bấm chuông lễ tân!'], dorm: ['🎮', 'Chơi điện tử một ván!'],
  home: ['📺', 'Bật tivi xem hoạt hình!'], restaurant: ['🥢', 'Gắp một miếng chả thơm lừng!'],
  tea: ['🧋', 'Hút trân châu rột rột!'], icecream: ['🍨', 'Liếm kem mát lạnh tê lưỡi!'],
  bakery: ['🥐', 'Ngửi bánh mới ra lò, thơm phức!'], cafe: ['☕', 'Khuấy ly cà phê sữa đá leng keng!'],
  gym: ['💪', 'Gồng cơ tạo dáng trước gương!'], dojo: ['🥋', 'Hai! Một cú đá thật đẹp!'],
  karaoke: ['🎶', 'Cầm mic, quẩy hết mình!'], music: ['🎸', 'Gảy một hợp âm thật kêu!'],
  art: ['🖌️', 'Quẹt một vệt màu lên tranh!'], workshop: ['⚙️', 'Bánh răng quay rè rè!'],
  observatory: ['🌠', 'Nhìn thấy sao băng! Ước đi!'], cinema: ['🎬', 'Cắt! Diễn lại cảnh này!'],
  arcade: ['🕹️', 'Một ván game, điểm cao mới!'], office: ['🖨️', 'Máy in chạy rè rè…'],
  lounge: ['🪩', 'Quả cầu disco xoay lấp lánh!'], museum: ['🦖', 'Bộ xương khủng long nhìn bạn!'],
  beach: ['🐚', 'Áp vỏ ốc vào tai nghe sóng biển!'], shop: ['🛒', 'Đẩy xe đẩy chạy một vòng!'],
};

/** The fun spot: in front of the room's first animated piece, else beside the counter. */
export function funSpot(layout) {
  const a = layout?.anim?.[0];
  let x = a ? a.x : 2.9;
  let z = a ? a.z : -0.6;
  // Step toward the middle of the room so it is reachable, then out of any furniture.
  const len = Math.hypot(x, z - 1) || 1;
  x -= (x / len) * 1.0;
  z -= ((z - 1) / len) * 1.0;
  const p = resolveInteriorMove(x, z, layout?.colliders || [], PLAYER_RADIUS + 0.1, ROOM.walk);
  const look = a ? Math.atan2(a.x - p.x, a.z - p.z) : Math.atan2(ROOM.worker.x - p.x, ROOM.worker.z - p.z);
  return { type: 'fun', x: p.x, z: p.z, yaw: look, y: 0 };
}

/** Every usable spot in a room layout (seats, beds, the fun spot). */
export function roomSpots(layout) {
  return [...(layout?.spots || []), funSpot(layout)];
}

/**
 * The spot within `reach` of (x, z) that is closest, or null. The fun spot wins when you stand
 * within `funReach` of it: there is one per room, and a chair next to it must not hide it.
 */
export function nearestRoomSpot(spots, x, z, reach = ROOM_ACTION_RULES.reach, funReach = 1.0) {
  let best = null;
  let bestD = reach;
  const sleepExtra = Math.max(0, ROOM_ACTION_RULES.sleepReach - ROOM_ACTION_RULES.reach);
  for (const s of spots || []) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (s.type === 'fun' && d <= funReach) return s;
    // A bed's spot is in its middle, so measure from its edge zone instead.
    const dd = s.type === 'sleep' ? d - sleepExtra : d;
    if (dd <= bestD) { best = s; bestD = dd; }
  }
  return best;
}

/** Where you end up when you stand up from a seat or bed: outside the furniture and inside the room. */
export function standUpPoint(spot, colliders = []) {
  const clear = (p) => p.x >= ROOM.walk.minX && p.x <= ROOM.walk.maxX
    && p.z >= ROOM.walk.minZ && p.z <= ROOM.walk.maxZ
    && colliders.every((c) => {
      const nx = Math.max(c.minX, Math.min(c.maxX, p.x));
      const nz = Math.max(c.minZ, Math.min(c.maxZ, p.z));
      return Math.hypot(p.x - nx, p.z - nz) >= PLAYER_RADIUS - 0.01;
    });
  const s = Math.sin(spot.yaw || 0);
  const c = Math.cos(spot.yaw || 0);
  const tries = spot.type === 'sleep'
    ? [[0, 1.1], [0, -1.1], [1.1, 0], [-1.1, 0], [0.95, 1.1], [-0.95, 1.1]]
    : [[0.85, 0], [-0.85, 0], [0, 0.95], [0, -0.95], [1.2, 0], [-1.2, 0], [0, 1.3], [0, -1.3], [-0.85, 0.85], [-0.85, -0.85], [0.85, 0.85], [0.85, -0.85]];
  for (const [ahead, side] of tries) {
    const p = { x: spot.x + s * ahead + c * side, z: spot.z + c * ahead - s * side };
    if (clear(p)) return p;
  }
  const [ahead, side] = tries[0];
  return resolveInteriorMove(spot.x + s * ahead + c * side, spot.z + c * ahead - s * side, colliders, PLAYER_RADIUS, ROOM.walk);
}

/** Resting: after `restS` seconds seated, give the buff (once per sit, if the room's cooldown is over). */
export function stepRest(rest, dt, { sleeping = false, cooldownLeft = 0 } = {}, rules = ROOM_ACTION_RULES) {
  const t = (rest?.t || 0) + Math.max(0, dt || 0);
  const given = Boolean(rest?.given);
  if (!given && cooldownLeft <= 0 && t >= rules.restS) {
    return { t, given: true, buffS: sleeping ? rules.sleepBuffS : rules.restBuffS };
  }
  return { t, given, buffS: 0 };
}

// ---------------------------------------------------------------------------
// Timing game
// ---------------------------------------------------------------------------

export const TIMING_GAME = {
  rounds: 3,
  speeds: [0.75, 1.0, 1.3],   // bar lengths per second
  zones: [0.26, 0.2, 0.15],   // width of the green zone
  rewards: [10, 35, 60, 95],  // cash by number of hits
};

function rand01(seed) {
  let t = (seed + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function zoneFor(round, seed, rules) {
  const w = rules.zones[round];
  const c = w / 2 + 0.05 + rand01(seed + round * 97) * (0.9 - w);
  return { c, w };
}

/** A new game for a room kind. `seed` only moves the green zones. */
export function createTimingGame(kind, seed = 1, rules = TIMING_GAME) {
  const [verb, emoji] = ROOM_GAMES[kind] || ROOM_GAMES.shop;
  return { kind, verb, emoji, seed, round: 0, pos: 0, dir: 1, hits: 0, results: [], done: false, zone: zoneFor(0, seed, rules) };
}

/** Move the marker; it bounces between the ends of the bar. */
export function stepTimingGame(g, dt, rules = TIMING_GAME) {
  if (!g || g.done) return g;
  // V_62: a bounded dt and a closed-form bounce (dt = Infinity used to loop forever).
  const step = Math.min(1, Math.max(0, Number.isFinite(dt) ? dt : 0));
  let pos = g.pos + g.dir * rules.speeds[g.round] * step;
  let dir = g.dir;
  if (pos > 1 || pos < 0) {
    const m = ((pos % 2) + 2) % 2; // position along a 0..2 round trip
    const back = m > 1;
    pos = back ? 2 - m : m;
    // Moving forward after the fold means rising (dir 1); the fold flips it.
    const rising = (g.dir > 0) !== back;
    dir = rising ? 1 : -1;
  }
  return { ...g, pos, dir };
}

/** Press: a hit when the marker is inside the green zone. After the last round, `done` and `reward`. */
export function pressTimingGame(g, rules = TIMING_GAME) {
  if (!g || g.done) return g;
  const hit = Math.abs(g.pos - g.zone.c) <= g.zone.w / 2;
  const hits = g.hits + (hit ? 1 : 0);
  const results = [...g.results, hit];
  const round = g.round + 1;
  if (round >= rules.rounds) {
    return { ...g, hits, results, round, done: true, lastHit: hit, reward: rules.rewards[hits] };
  }
  return { ...g, hits, results, round, lastHit: hit, pos: 0, dir: 1, zone: zoneFor(round, g.seed, rules) };
}

/** V_21 / V_64: what the HUD shows for a spot: its button emoji, the button label and the prompt verb. */
export function spotHud(spot, kind = 'shop') {
  if (!spot) return null;
  switch (spot.type) {
    case 'sleep': return { type: 'sleep', emoji: '😴', label: 'Nằm nghỉ', verb: 'nằm nghỉ' };
    case 'sit': return { type: 'sit', emoji: '🪑', label: spot.label || 'Ngồi xuống', verb: spot.verb || 'ngồi nghỉ' };
    case 'stairs': {
      const down = spot.dir === 'down';
      const target = Number.isInteger(spot.toFloor) ? spot.toFloor : (down ? 1 : 2);
      return down
        ? { type: 'stairs', dir: 'down', toFloor: target, emoji: '⬇️', label: `Xuống tầng ${target}`, verb: `xuống tầng ${target}` }
        : { type: 'stairs', dir: 'up', toFloor: target, emoji: '⬆️', label: `Lên tầng ${target}`, verb: `lên tầng ${target}` };
    }
    default: if (kind === 'karaoke') return { type: 'fun', emoji: '🎤', label: 'Cầm mic hát', verb: 'cầm mic hát' }; // V_84
      return { type: 'fun', emoji: (ROOM_FUN[kind] || ROOM_FUN.shop)[0], label: 'Thử món đồ đặc biệt', verb: 'thử ngay' };
  }
}

/**
 * V_64: nearest usable exterior seat or walk-in building staircase within `reach` and vertical `maxDy`.
 * Skips knocked-down smashable street props (`spot.prop?.down` or `spot.active && !spot.active()`).
 */
export function findNearestWorldSpot(spots, x, y, z, reach = 1.65, maxDy = 1.6) {
  let best = null;
  let bestD = reach;
  const py = Number.isFinite(y) ? y : 0;
  for (const s of spots || []) {
    if (s.prop?.down) continue;
    if (typeof s.active === 'function' && !s.active()) continue;
    const baseY = Number.isFinite(s.groundY) ? s.groundY : Math.max(0, (s.y || 0) - 0.6);
    if (Math.abs(py - baseY) > maxDy) continue;
    const r = s.reach || reach;
    const d = Math.hypot(s.x - x, s.z - z);
    if (d <= r && d <= bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// V_21 surprise: a cat comes to sit with you
// ---------------------------------------------------------------------------

export const CAT_VISIT = { waitS: 6, walkS: 2.2, cooldownS: 90, reward: 15 };

/** Where the cat settles: on the floor at your right side, or curled on the bed at your feet. */
export function catVisitTarget(spot, colliders = []) {
  if (spot.type === 'sleep') {
    // Feet point along yaw; curl up near the foot end of the mattress.
    return { x: spot.x + Math.sin(spot.yaw) * 0.75 + Math.cos(spot.yaw) * 0.25, z: spot.z + Math.cos(spot.yaw) * 0.75 - Math.sin(spot.yaw) * 0.25, y: 0.66, yaw: spot.yaw + Math.PI / 2 };
  }
  const rx = spot.x + Math.cos(spot.yaw) * 0.7 + Math.sin(spot.yaw) * 0.2;
  const rz = spot.z - Math.sin(spot.yaw) * 0.7 + Math.cos(spot.yaw) * 0.2;
  const p = resolveInteriorMove(rx, rz, colliders, 0.25, ROOM.walk);
  return { x: p.x, z: p.z, y: 0, yaw: Math.atan2(spot.x - p.x, spot.z - p.z) };
}

/**
 * Advance a cat visit while seated. Phases: wait → walk (from the door) → stay.
 * `reward` is true on the one step the cat arrives (pay out once). Pure.
 */
export function stepCatVisit(state, dt, spot, colliders = [], rules = CAT_VISIT) {
  const s = state || { phase: 'wait', t: 0 };
  const t = s.t + Math.max(0, dt || 0);
  if (s.phase === 'wait') {
    if (t < rules.waitS) return { phase: 'wait', t, reward: false };
    const target = catVisitTarget(spot, colliders);
    return { phase: 'walk', t: 0, from: { x: ROOM.exit.x, z: ROOM.exit.z - 0.4 }, target, ...catAt({ from: { x: ROOM.exit.x, z: ROOM.exit.z - 0.4 }, target }, 0), reward: false };
  }
  if (s.phase === 'walk') {
    const k = Math.min(1, t / rules.walkS);
    if (k >= 1) return { ...s, phase: 'stay', t: 0, ...s.target, reward: true };
    return { ...s, t, ...catAt(s, k), reward: false };
  }
  return { ...s, t, reward: false };
}

function catAt(s, k) {
  const e = k * k * (3 - 2 * k);
  const x = s.from.x + (s.target.x - s.from.x) * e;
  const z = s.from.z + (s.target.z - s.from.z) * e;
  // A hop up onto the bed during the last fifth of the walk.
  const y = s.target.y > 0 ? s.target.y * Math.max(0, (k - 0.8) / 0.2) : 0;
  return { x, z, y, yaw: Math.atan2(s.target.x - s.from.x, s.target.z - s.from.z) };
}
