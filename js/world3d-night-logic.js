// V_75: the city at night. Pure rules: no DOM, no Three.js.
// 1. The night market in Phố Đêm: 14 stalls, open from dusk, one dish each.
// 2. The crowd tide: out of everyone's sight, walkers move from quiet districts to busy ones.
import { newWalk, outOfSight } from './world3d-crowd-logic.js?v=114';

const eat = (id, emoji, name, price, effect, line) => ({ id, emoji, name, price, effect, line });

/** One dish per stall, in the order of the stalls. Effects are the ones shops already use. */
export const DISHES = [
  eat('banh-mi', '🥖', 'Bánh mì chảo', 35, 'heal', 'Chảo nóng, coi chừng phỏng miệng!'),
  eat('tra-sua', '🧋', 'Trà sữa trân châu', 30, 'speed', 'Uống xong tỉnh tới sáng!'),
  eat('bap-xao', '🌽', 'Bắp xào tép mỡ', 25, 'jump', 'Bơ nhiều, tép nhiều, tình cũng nhiều.'),
  eat('bot-chien', '🍳', 'Bột chiên trứng', 30, 'heal', 'Hai trứng nha? Dạ, hai trứng!'),
  eat('kem-bo', '🥑', 'Kem bơ Đà Lạt', 28, 'speed', 'Ăn lẹ, nó chảy là nó giận.'),
  eat('goi-cuon', '🥬', 'Gỏi cuốn tôm thịt', 25, 'jump', 'Cuốn chặt tay, chấm tương đen.'),
  eat('oc-len', '🐌', 'Ốc len xào dừa', 40, 'heal', 'Hút mạnh vô, đừng ngại!'),
  eat('che-ba-mau', '🍧', 'Chè ba màu', 22, 'speed', 'Đỏ, vàng, xanh. Đếm đủ rồi hãy trộn.'),
  eat('trung-nuong', '🥚', 'Trứng nướng', 18, 'jump', 'Trứng thiệt đó, không phải trứng thúi.'),
  eat('hu-tieu', '🍜', 'Hủ tiếu gõ', 38, 'heal', 'Cốc cốc! Nghe tiếng là biết tui tới.'),
  eat('nuoc-mia', '🥤', 'Nước mía tắc', 15, 'speed', 'Ép tại chỗ, tay lấm lem mà ngọt.'),
  eat('banh-trang', '🫓', 'Bánh tráng nướng', 25, 'jump', 'Pizza Đà Lạt chính gốc đây!'),
  eat('xien-que', '🍢', 'Xiên que chiên', 20, 'heal', 'Mười que tặng một nụ cười.'),
  eat('dua-tac', '🍍', 'Trái cây tô', 24, 'speed', 'Muối ớt chấm vô là nhớ đời.'),
];

export const MARKET = {
  id: 'night-market',
  name: '🏮 Chợ Đêm Phố Đèn Lồng',
  // Two rows of stalls facing each other across a lane that opens onto the avenue.
  rows: [{ z: -176.4, yaw: 0 }, { z: -161.6, yaw: Math.PI }],
  x0: -42, stepM: 4.2, perRow: 7,
  gate: { x: -13.2, z: -169 },
  lane: [[-16, -171.4], [-29, -171.4], [-43, -171.4], [-43, -166.6], [-29, -166.6], [-16, -166.6]],
  buyM: 2.6, // this close to a counter
  opens: 0.45, // open while the night factor is above this (dusk to dawn)
  sellers: ['Tèo', 'Lụa', 'Bưởi', 'Sen', 'Khoai', 'Mận', 'Tôm', 'Dừa', 'Trứng', 'Gõ', 'Mía', 'Tráng', 'Xiên', 'Ổi'],
};

/** The stalls: { x, z, yaw, front: { x, z }, dish, seller }. */
export const STALLS = DISHES.map((dish, i) => {
  const row = MARKET.rows[i < MARKET.perRow ? 0 : 1];
  const x = MARKET.x0 + (i % MARKET.perRow) * MARKET.stepM;
  return { x, z: row.z, yaw: row.yaw, front: { x, z: row.z + Math.cos(row.yaw) * 1.7 }, dish, seller: MARKET.sellers[i] };
});

export const marketOpen = (nightFactor) => Number(nightFactor) > MARKET.opens;

/** The stall whose counter you stand at, or null. */
export function stallAt(x, z) {
  let best = null;
  let bestD = MARKET.buyM;
  for (const s of STALLS) {
    const d = Math.hypot(s.front.x - x, s.front.z - z);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/**
 * Join a lane to the sidewalks: the sidewalk edge nearest to `gate` is split there, and the lane's
 * points form a loop hanging from it. Returns the indexes of the lane's nodes.
 */
export function addLane(graph, gate, points) {
  let best = null;
  graph.nodes.forEach((a, i) => {
    for (const e of a.edges) {
      if (e.light || e.to < i) continue;
      const b = graph.nodes[e.to];
      const t = Math.max(0, Math.min(1, ((gate.x - a.x) * (b.x - a.x) + (gate.z - a.z) * (b.z - a.z)) / (e.len * e.len || 1)));
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const d = Math.hypot(x - gate.x, z - gate.z);
      if (!best || d < best.d) best = { i, j: e.to, x, z, d };
    }
  });
  if (!best) return [];
  const { nodes } = graph;
  const cut = (i, j) => { nodes[i].edges = nodes[i].edges.filter((e) => e.to !== j || e.light); };
  const link = (i, j) => {
    const len = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z);
    nodes[i].edges.push({ to: j, light: null, len });
    nodes[j].edges.push({ to: i, light: null, len });
  };
  const add = (x, z) => nodes.push({ x, z, edges: [] }) - 1;
  cut(best.i, best.j);
  cut(best.j, best.i);
  const door = add(best.x, best.z);
  link(best.i, door);
  link(door, best.j);
  const lane = points.map(([x, z]) => add(x, z));
  link(door, lane[0]);
  link(door, lane[lane.length - 1]);
  for (let k = 0; k + 1 < lane.length; k++) link(lane[k], lane[k + 1]);
  return lane;
}

// ---------- the crowd tide ----------

export const TIDE = {
  everyS: 1.2, // one walker at a time
  slack: 1.35, // move only when one place is this much fuller than another
  /** How busy a district is for its size, by time of day. 1 is normal. `market` is the lane. */
  day: { 'trung-tam': 1.8, 'dai-hoc': 1.8, 'bai-bien': 1.4, 'sai-gon': 1.5, 'pho-dem': 0.6, market: 0.15 },
  sunset: { 'bai-bien': 2, 'ben-giai-tri': 1.8, 'doi-hoang-hon': 1.8, 'ha-long': 1.6, 'dai-hoc': 0.8 },
  night: { 'pho-dem': 2.6, 'sai-gon': 2, 'ha-noi': 1.8, 'hue-hoi-an': 1.6, 'ben-giai-tri': 1.8, 'dai-hoc': 0.4, 'trung-tam': 0.8, 'san-bay': 0.5, 'dam-lay': 0.3, market: 3.5 },
};

export const busyness = (place, time) => TIDE[time === 'night' || time === 'sunset' ? time : 'day'][place] ?? 1;

/**
 * One move of the tide, or null. `places[i]` is the place of node i, `walkers` are the people on the
 * graph who may be moved. The fullest place for this hour gives one walker to the emptiest one; both
 * ends must be out of sight. Returns { walker, node, walk }.
 */
export function tideMove(graph, places, walkers, { time = 'day', players = [], cam = null, rand = Math.random } = {}) {
  const room = new Map();
  places.forEach((p, i) => {
    if (!graph.nodes[i].edges.length) return;
    if (!room.has(p)) room.set(p, { cap: 0, n: 0, free: [], who: [] });
    const r = room.get(p);
    r.cap += busyness(p, time);
    if (outOfSight(graph.nodes[i].x, graph.nodes[i].z, players, cam)) r.free.push(i);
  });
  for (const w of walkers) {
    const r = room.get(places[w.walk?.from]);
    if (!r) continue;
    r.n += 1;
    if (!w.walk.light && outOfSight(w.x, w.z, players, cam)) r.who.push(w);
  }
  let from = null;
  let to = null;
  for (const r of room.values()) {
    if (r.who.length && (!from || r.n / r.cap > from.n / from.cap)) from = r;
    if (r.free.length && (!to || (r.n + 1) / r.cap < (to.n + 1) / to.cap)) to = r;
  }
  if (!from || !to || from === to || from.n / from.cap < TIDE.slack * ((to.n + 1) / to.cap)) return null;
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  const node = pick(to.free);
  return { walker: pick(from.who), node, walk: newWalk(graph, node, rand) };
}
