// V_43: map pin (waypoint) and GPS route along the roads. Pure: no DOM, no three.js.
import { WORLD, isOceanSwimPoint } from './world3d-logic.js?v=137';
import { roadSegments } from './world3d-city-logic.js?v=137';

/** The minimap and the full map draw the world at (x + ox) * W / span, (z + oz) * W / span. */
export const MAP_FRAME = { ox: 525, oz: 335, span: 1160 };

/** V_48: route colour by what it leads to (pin purple, task cyan like its beam, prize gold). */
export const NAV_COLORS = { pin: '#c77dff', task: '#4df5ff', prize: '#ffd84a', trial: '#ff944d' };

export const GPS_RULES = {
  reachM: 12, // a pin this close counts as reached
  clearTapM: 16, // a map tap this close to the pin removes it
  replanMoveM: 6, // plan again once the player moved this far
  replanS: 1.5, // ... or this long after the last plan
  directSlackM: 24, // go straight when the road detour saves less than this
};

/** Pixel on a W-wide map canvas to world x/z. */
export function mapToWorld(px, py, W) {
  const k = MAP_FRAME.span / W;
  return { x: px * k - MAP_FRAME.ox, z: py * k - MAP_FRAME.oz };
}

/** World x/z to a pixel on a W-wide map canvas. */
export function worldToMap(x, z, W) {
  const k = W / MAP_FRAME.span;
  return { x: (x + MAP_FRAME.ox) * k, y: (z + MAP_FRAME.oz) * k };
}

/** Keep a pin inside the playable world (the ocean east of the beach included). */
export function clampPin(x, z) {
  return {
    x: Math.min(WORLD.oceanMaxX - 4, Math.max(WORLD.minX + 4, x)),
    z: Math.min(WORLD.maxZ - 4, Math.max(WORLD.minZ + 4, z)),
  };
}

/** What a map tap does: set a pin, or clear the one it landed on. */
export function pinTap(pin, x, z) {
  if (pin && Math.hypot(pin.x - x, pin.z - z) <= GPS_RULES.clearTapM) return null;
  return clampPin(x, z);
}

/** V_43: a pin from a co-op packet: null to clear, a clamped point, or undefined when malformed. */
export function cleanPin(msg) {
  if (!msg || typeof msg !== 'object') return undefined;
  if (msg.clear === true) return null;
  // V_62: numbers only (Number(null) and Number([5]) used to drop a pin anywhere, often at 0,0).
  const x = msg.x;
  const z = msg.z;
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return undefined;
  return clampPin(x, z);
}

export function pinReached(pin, x, z) {
  return Boolean(pin) && Math.hypot(pin.x - x, pin.z - z) <= GPS_RULES.reachM;
}

/** A point on a segment's centre line at coordinate t along its axis. */
function segPoint(seg, t) {
  return seg.axis === 'x' ? { x: seg.at, z: t } : { x: t, z: seg.at };
}

/** Nearest point on any road centre line: { x, z, seg, t, dist }. */
export function nearestRoadPoint(x, z, segs = roadSegments(WORLD)) {
  let best = null;
  for (const seg of segs) {
    const along = seg.axis === 'x' ? z : x;
    const t = Math.min(seg.max, Math.max(seg.min, along));
    const p = segPoint(seg, t);
    const dist = Math.hypot(p.x - x, p.z - z);
    if (!best || dist < best.dist) best = { ...p, seg, t, dist };
  }
  return best;
}

/** Road graph: nodes are crossings and road ends, edges run along each road between them. */
export function buildRoadGraph(segs = roadSegments(WORLD)) {
  const nodes = [];
  const key = (x, z) => `${Math.round(x)},${Math.round(z)}`;
  const index = new Map();
  const nodeAt = (x, z) => {
    const k = key(x, z);
    if (!index.has(k)) { index.set(k, nodes.length); nodes.push({ x, z }); }
    return index.get(k);
  };
  const stops = segs.map((seg) => new Set([seg.min, seg.max]));
  segs.forEach((a, i) => {
    segs.forEach((b) => {
      if (a.axis === b.axis) return;
      // a runs along its axis at a.at; b crosses it at b.at if each lies inside the other's span.
      if (b.at >= a.min && b.at <= a.max && a.at >= b.min && a.at <= b.max) stops[i].add(b.at);
    });
  });
  const edges = [];
  const segStops = segs.map((seg, i) => {
    const ts = [...stops[i]].sort((p, q) => p - q);
    const ids = ts.map((t) => { const p = segPoint(seg, t); return nodeAt(p.x, p.z); });
    for (let j = 1; j < ids.length; j++) edges.push([ids[j - 1], ids[j], ts[j] - ts[j - 1]]);
    return ts;
  });
  return { nodes, edges, segs, segStops };
}

/**
 * V_132: the way over the piers and islands in the east. No traffic drives there, so they are no roads, but without them every
 * line from an island went straight across the sea. Each one is free of houses for its whole length.
 */
export const EAST_PATHS = [
  { axis: 'z', at: -112, min: 168, max: 286 }, // the fun fair pier
  { axis: 'z', at: 0, min: 168, max: 342 }, // the wooden pier and the north island
  { axis: 'x', at: 284, min: -52, max: 0 },
  { axis: 'x', at: 300, min: 0, max: 112 }, // the bridge to the south island
  { axis: 'z', at: 100, min: 262, max: 344 },
  { axis: 'z', at: 214, min: 168, max: 288 }, // the port
  { axis: 'x', at: 246, min: 154, max: 214 },
  { axis: 'z', at: 400, min: 168, max: 348 }, // the golden bridge and Ha Long
  { axis: 'x', at: 304, min: 370, max: 454 },
  // V_137: Cầu Hôn, Đảo Ngọc Phú Quốc, Cầu Bãi Sao, Đảo Bãi Sao & Cầu Tàu Phú Quốc
  { axis: 'z', at: 626, min: 168, max: 350 },
  { axis: 'x', at: 307, min: 594, max: 778 },
  { axis: 'z', at: 738, min: 274, max: 314 },
];

let cachedGraph = null;
function defaultGraph() {
  cachedGraph ||= buildRoadGraph([...roadSegments(WORLD), ...EAST_PATHS]);
  return cachedGraph;
}

/** Is there sea on the straight line between two places? A look every 4 m. */
export function overSea(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4);
  for (let i = 1; i < n; i++) if (isOceanSwimPoint(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return true;
  return false;
}

/** Dijkstra over a tiny graph (about 30 nodes): plain arrays are fast enough. */
function shortestPath(nodeCount, adj, from, to) {
  const dist = new Array(nodeCount).fill(Infinity);
  const prev = new Array(nodeCount).fill(-1);
  const done = new Array(nodeCount).fill(false);
  dist[from] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodeCount; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === to) break;
    done[u] = true;
    for (const [v, w] of adj[u]) {
      if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
    }
  }
  if (dist[to] === Infinity) return null;
  const path = [];
  for (let v = to; v >= 0; v = prev[v]) path.unshift(v);
  return { path, length: dist[to] };
}

/**
 * Route from (fx, fz) to (tx, tz): off-road legs are straight, the rest follows the road centre lines.
 * `direct: true` (boats, aircraft) or a short hop gives a straight line.
 * Returns { points: [{x, z}...], length, onRoad }.
 */
export function planRoute(fx, fz, tx, tz, { direct = false, graph = defaultGraph(), avoid = null, penalty = 1 } = {}) {
  const straight = Math.hypot(tx - fx, tz - fz);
  const line = { points: [{ x: fx, z: fz }, { x: tx, z: tz }], length: straight, onRoad: false };
  if (direct) return line;
  const a = nearestRoadPoint(fx, fz, graph.segs);
  const b = nearestRoadPoint(tx, tz, graph.segs);
  if (!a || !b) return line;
  if (straight <= a.dist + b.dist + GPS_RULES.directSlackM && !overSea(fx, fz, tx, tz)) return line;

  // Add the two snap points as extra nodes that split their roads.
  const nodes = graph.nodes.slice();
  const adj = nodes.map(() => []);
  // V_61: roads in `avoid` (edge keys from routeEdges) cost `penalty` times more, so chasers spread out.
  for (const [u, v, w0] of graph.edges) {
    const w = avoid?.has(edgeKey(u, v)) ? w0 * penalty : w0;
    adj[u].push([v, w]); adj[v].push([u, w]);
  }
  const addSnap = (snap) => {
    const id = nodes.length;
    nodes.push({ x: snap.x, z: snap.z });
    adj.push([]);
    const si = graph.segs.indexOf(snap.seg);
    const ts = graph.segStops[si];
    let lo = null;
    let hi = null;
    for (const t of ts) {
      if (t <= snap.t && (lo === null || t > lo)) lo = t;
      if (t >= snap.t && (hi === null || t < hi)) hi = t;
    }
    for (const t of [lo, hi]) {
      if (t === null) continue;
      const p = segPoint(snap.seg, t);
      const nid = graph.nodes.findIndex((n) => Math.abs(n.x - p.x) < 0.5 && Math.abs(n.z - p.z) < 0.5);
      if (nid < 0) continue;
      const w = Math.abs(t - snap.t);
      adj[id].push([nid, w]);
      adj[nid].push([id, w]);
    }
    return id;
  };
  const ia = addSnap(a);
  const ib = addSnap(b);
  if (a.seg === b.seg) { // same road: drive straight along it
    const w = Math.abs(a.t - b.t);
    adj[ia].push([ib, w]);
    adj[ib].push([ia, w]);
  }
  const sp = shortestPath(nodes.length, adj, ia, ib);
  if (!sp) return line;
  const points = [{ x: fx, z: fz }];
  for (const id of sp.path) {
    const n = nodes[id];
    const last = points[points.length - 1];
    if (Math.hypot(n.x - last.x, n.z - last.z) > 0.5) points.push({ x: n.x, z: n.z });
  }
  const last = points[points.length - 1];
  if (Math.hypot(tx - last.x, tz - last.z) > 0.5) points.push({ x: tx, z: tz });
  const base = graph.nodes.length;
  const edges = [];
  for (let i = 1; i < sp.path.length; i++) {
    if (sp.path[i - 1] < base && sp.path[i] < base) edges.push(edgeKey(sp.path[i - 1], sp.path[i]));
  }
  return { points, length: avoid ? routeLength(points) : a.dist + sp.length + b.dist, onRoad: true, edges };
}

/** V_61: one key per road edge, the same either way along it. */
export function edgeKey(u, v) {
  return u < v ? `${u}-${v}` : `${v}-${u}`;
}

/** Length of a polyline. */
export function routeLength(points) {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return len;
}

/** Should the route be planned again? */
export function needsReplan(last, x, z, now) {
  if (!last) return true;
  return Math.hypot(last.fx - x, last.fz - z) >= GPS_RULES.replanMoveM || now - last.at >= GPS_RULES.replanS;
}

/** V_43: the minimap is a radar: zoomed in and centred on the player (north up). */
export const RADAR = { zoom: 3.2, edgePx: 10 };

/**
 * Where world points land on a map canvas: px = (x + ox) * k + offX. The full map shows the
 * whole world (zoom 1); the radar centres (cx, cz) at `zoom`.
 */
export function mapView(W, H, zoom = 1, cx = 0, cz = 0) {
  const k = (W * zoom) / MAP_FRAME.span;
  if (zoom <= 1) return { k, offX: 0, offY: 0, zoom: 1 };
  return { k, offX: W / 2 - (cx + MAP_FRAME.ox) * k, offY: H / 2 - (cz + MAP_FRAME.oz) * k, zoom };
}

/** Keep a blip inside the radar so far goals still show their direction at the rim. */
export function clampBlip(x, y, W, H, edge = RADAR.edgePx) {
  const cx = W / 2;
  const cy = H / 2;
  const dx = x - cx;
  const dy = y - cy;
  const hx = cx - edge;
  const hy = cy - edge;
  const f = Math.max(Math.abs(dx) / hx, Math.abs(dy) / hy, 1);
  return { x: cx + dx / f, y: cy + dy / f, clamped: f > 1 };
}
