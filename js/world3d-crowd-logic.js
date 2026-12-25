// V_57: the street crowd. Pure: no DOM, no three.js.
//
// Walkers follow the sidewalks: a graph of block corners. Along a road they stay on their side.
// They cross a road only on a zebra crossing at an intersection with traffic lights, and only
// while the cars on that road have a red light with time left to get across. The crowd keeper
// brings knocked-out people back out of sight, so the city stays full up to CROWD.target.

import { lightsAt, LIGHT_CYCLE_S } from './world3d-carsync-logic.js?v=121';

export const CROWD = {
  target: 160, // people on the street (one constant: tune it from the phone bench)
  sidewalkM: 10.8, dodgeM: [0.6, 1, 1.5, 2], // sidewalk line and zebra crossings, from the road centre (roads are 16 m wide)
  crossSpeed: 3.6, // walkers hurry across at least this fast (m/s)
  crossSlackS: 0.6, // ...and start only with this much red left over after the walk
  respawnS: 10, // a knocked-out person comes back after this long...
  respawnMinM: 60, // ...at least this far from every player...
  viewCos: Math.cos((40 * Math.PI) / 180), // ...and outside a 40° half-cone in front of the camera
  hiddenM: 140, // (past this distance nobody can see them anyway)
  homeM: 30, // a walker whose home is this close to a corner walks the sidewalks
};

/** All road crossings: where an x-road (north-south) meets a z-road (east-west). */
export function roadJunctions(segs) {
  const out = [];
  for (const a of segs) {
    if (a.axis !== 'x') continue;
    for (const b of segs) {
      if (b.axis !== 'z') continue;
      if (b.at >= a.min && b.at <= a.max && a.at >= b.min && a.at <= b.max) out.push([a.at, b.at]);
    }
  }
  return out;
}

const key = (x, z) => `${Math.round(x * 10)},${Math.round(z * 10)}`;

/**
 * The sidewalk graph. `lit` lists the junctions with traffic lights (zebra crossings on all four
 * sides). `blocked(x, z)` drops an edge that runs through a building or water.
 * Returns { nodes: [{ x, z, edges: [{ to, light, len }] }] }. `light`: 'ns' means the walker
 * crosses a north-south road (it needs the N-S cars stopped), 'ew' an east-west road.
 */
export function buildSidewalkGraph(segs, lit = [], { s = CROWD.sidewalkM, blocked = null } = {}) {
  const nodes = [];
  const index = new Map();
  const node = (x, z) => {
    const k = key(x, z);
    if (!index.has(k)) { index.set(k, nodes.length); nodes.push({ x, z, edges: [] }); }
    return index.get(k);
  };
  const clear = (a, b) => {
    if (!blocked) return true;
    const n = Math.max(10, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2)); // V_108: every 2 m, a kiosk is small
    for (let k = 1; k < n; k++) if (blocked(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return false;
    return true;
  };
  const link = (i, j, light) => {
    const a = nodes[i];
    const b = nodes[j];
    if (i === j || a.edges.some((e) => e.to === j)) return true;
    if (!clear(a, b)) return false;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    a.edges.push({ to: j, light, len });
    b.edges.push({ to: i, light, len });
    return true;
  };
  /** V_108: a house stands on the usual line: walk nearer to the road, (tx, tz) is the way there. */
  const along = (i, j, tx, tz) => {
    if (link(i, j, null)) return;
    const a = nodes[i];
    const b = nodes[j];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    for (const off of CROWD.dodgeM) {
      const p = { x: a.x + ux * 3 + tx * off, z: a.z + uz * 3 + tz * off };
      const q = { x: b.x - ux * 3 + tx * off, z: b.z - uz * 3 + tz * off };
      if (!clear(a, p) || !clear(p, q) || !clear(q, b)) continue;
      const pi = node(p.x, p.z);
      const qi = node(q.x, q.z);
      link(i, pi, null);
      link(pi, qi, null);
      link(qi, j, null);
      return;
    }
  };
  const junctions = roadJunctions(segs);
  const litSet = new Set(lit.map(([x, z]) => key(x, z)));
  // Along each road, between neighbouring junctions, on both sides.
  for (const seg of segs) {
    const on = junctions.filter(([jx, jz]) => (seg.axis === 'x' ? jx === seg.at : jz === seg.at))
      .sort((p, q) => (seg.axis === 'x' ? p[1] - q[1] : p[0] - q[0]));
    for (let i = 0; i + 1 < on.length; i++) {
      const [ax, az] = on[i];
      const [bx, bz] = on[i + 1];
      for (const side of [-1, 1]) {
        if (seg.axis === 'x') along(node(ax + side * s, az + s), node(bx + side * s, bz - s), -side, 0);
        else along(node(ax + s, az + side * s), node(bx - s, bz + side * s), 0, -side);
      }
    }
  }
  // Zebra crossings at lit junctions: across the N-S road and across the E-W road.
  for (const [jx, jz] of junctions) {
    if (!litSet.has(key(jx, jz))) continue;
    for (const side of [-1, 1]) {
      link(node(jx - s, jz + side * s), node(jx + s, jz + side * s), 'ns');
      link(node(jx + side * s, jz - s), node(jx + side * s, jz + s), 'ew');
    }
  }
  return { nodes };
}

/** Seconds of red left for the cars of one axis at a point of the light cycle (0 when not red). */
export function redLeft(axis, cycleT) {
  const t = ((cycleT % LIGHT_CYCLE_S) + LIGHT_CYCLE_S) % LIGHT_CYCLE_S;
  const lights = lightsAt(t);
  if (axis === 'ns') return lights.nsLight === 'red' ? (t >= 8 ? LIGHT_CYCLE_S - t : 0) : 0;
  return lights.ewLight === 'red' ? (t < 8 ? 8 - t : 0) : 0;
}

/** Seconds a crossing of `len` metres takes for a walker of `speed`. */
export function crossTime(len, speed) {
  return len / Math.max(speed || 0, CROWD.crossSpeed);
}

/** May a walker step onto this crossing now? Only on the cars' red, with time to get across. */
export function mayCross(light, cycleT, needS = 0) {
  if (!light) return true;
  return redLeft(light, cycleT) >= needS + CROWD.crossSlackS;
}

/** Is (x, z) on a road's carriageway? (Wanderers turn back before stepping onto one.) */
export function onRoad(x, z, segs, half = 8.4) {
  for (const s of segs) {
    const along = s.axis === 'x' ? z : x;
    const across = s.axis === 'x' ? x : z;
    if (along >= s.min - half && along <= s.max + half && Math.abs(across - s.at) < half) return true;
  }
  return false;
}

/** The corner nearest to (x, z), or -1 when none is within maxM. */
export function nearestNode(graph, x, z, maxM = Infinity) {
  let best = -1;
  let bestD = maxM;
  graph.nodes.forEach((n, i) => {
    if (!n.edges.length) return;
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/**
 * Pick the next edge from node `at`: never straight back unless it is a dead end.
 * V_75: `graph.pull` (node index to weight, 1 when absent) draws walkers to a place.
 */
export function pickEdge(graph, at, from, rand = Math.random) {
  const edges = graph.nodes[at]?.edges || [];
  if (!edges.length) return null;
  const onward = edges.filter((e) => e.to !== from);
  const pool = onward.length ? onward : edges;
  if (!graph.pull) return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
  const weight = (e) => graph.pull.get(e.to) ?? 1;
  let r = rand() * pool.reduce((n, e) => n + weight(e), 0);
  for (const e of pool) { r -= weight(e); if (r < 0) return e; }
  return pool[pool.length - 1];
}

/** A new walker standing on node `at`. */
export function newWalk(graph, at, rand = Math.random) {
  const e = pickEdge(graph, at, -1, rand);
  return { from: at, to: e ? e.to : at, light: e ? e.light : null, t: 0, waiting: Boolean(e?.light) };
}

/**
 * One step of a sidewalk walker. Returns { walk, x, z, yaw, moving, crossing }.
 * It waits at the curb before a crossing until mayCross, then walks across without stopping.
 */
export function stepWalk(graph, walk, speed, dt, cycleT, rand = Math.random) {
  dt = Math.max(0, Number(dt) || 0);
  let w = { ...walk };
  const a = graph.nodes[w.from];
  let b = graph.nodes[w.to];
  if (!a || !b) return { walk: w, x: a?.x ?? 0, z: a?.z ?? 0, yaw: 0, moving: false, crossing: false };
  let len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  if (w.waiting) {
    if (!mayCross(w.light, cycleT, crossTime(len, speed))) {
      return { walk: w, x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), moving: false, crossing: false };
    }
    w.waiting = false;
  }
  w.t += (w.light ? Math.max(speed, CROWD.crossSpeed) : speed) * dt;
  if (w.t >= len) {
    // Arrived: choose the next stretch; a crossing starts with a wait at the curb.
    const at = w.to;
    const next = pickEdge(graph, at, w.from, rand);
    w = next ? { from: at, to: next.to, light: next.light, t: 0, waiting: Boolean(next.light) } : { from: at, to: at, light: null, t: 0, waiting: false };
    const n = graph.nodes[at];
    b = graph.nodes[w.to];
    return { walk: w, x: n.x, z: n.z, yaw: Math.atan2(b.x - n.x, b.z - n.z), moving: !w.waiting, crossing: false };
  }
  const k = w.t / len;
  return {
    walk: w, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k,
    yaw: Math.atan2(b.x - a.x, b.z - a.z), moving: true, crossing: Boolean(w.light),
  };
}

/** Where a walk stands now (no time passes). */
export function walkPoint(graph, walk) {
  const a = graph.nodes[walk.from];
  const b = graph.nodes[walk.to] || a;
  if (!a) return { x: 0, z: 0 };
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const k = Math.min(1, walk.t / len);
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}

/**
 * V_114: back to the sidewalks after a chase or a fright: the nearest place on them that `clear(x, z)` says you can walk
 * straight to (never a crossing). Without one (a closed yard): the nearest. A walk, or null on an empty graph.
 */
export function joinWalk(graph, x, z, clear, tries = 12) {
  const spots = [];
  graph.nodes.forEach((a, from) => {
    for (const e of a.edges) {
      if (e.light || e.to < from) continue;
      const b = graph.nodes[e.to];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const len = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(len, ((x - a.x) * dx + (z - a.z) * dz) / len));
      const at = { from, to: e.to, light: null, t, waiting: false };
      const [px, pz] = [a.x + (dx / len) * t, a.z + (dz / len) * t];
      spots.push({ at, px, pz, d: Math.hypot(px - x, pz - z) });
    }
  });
  if (!spots.length) return null;
  spots.sort((a, b) => a.d - b.d);
  return (spots.slice(0, tries).find((s) => clear(s.px, s.pz)) || spots[0]).at;
}

/** Spots spread along the sidewalks (never on a crossing), `stepM` apart, for the first crowd. */
export function sidewalkSpots(graph, stepM = 18) {
  const out = [];
  graph.nodes.forEach((n, i) => {
    for (const e of n.edges) {
      if (e.light || e.to < i) continue;
      for (let t = stepM / 2; t < e.len; t += stepM) out.push({ from: i, to: e.to, t });
    }
  });
  return out;
}

/** May a person appear or vanish at (x, z)? Far from every player, and behind the camera or far off. */
export function outOfSight(x, z, players, cam = null) {
  for (const p of players) if (Math.hypot(x - p.x, z - p.z) < CROWD.respawnMinM) return false;
  if (!cam) return true;
  const dx = x - cam.x;
  const dz = z - cam.z;
  const d = Math.hypot(dx, dz) || 1;
  return d >= CROWD.hiddenM || (dx * cam.fx + dz * cam.fz) / d <= CROWD.viewCos;
}

/**
 * Where the crowd keeper puts a person back: a sidewalk corner at least respawnMinM from every
 * player and out of the camera's view (behind it, or far). Returns a node index or -1.
 */
export function pickCrowdSpot(graph, players, cam = null, rand = Math.random) {
  const ok = [];
  graph.nodes.forEach((n, i) => { if (n.edges.length && outOfSight(n.x, n.z, players, cam)) ok.push(i); });
  if (!ok.length) return -1;
  return ok[Math.min(ok.length - 1, Math.floor(rand() * ok.length))];
}

/** How many more walkers the city needs to reach the target (the keeper never goes past it). */
export function crowdShortfall(alive, target = CROWD.target) {
  return Math.max(0, target - Math.max(0, alive | 0));
}

/**
 * V_80: does a driver brake for a person at (dx, dz) from the car, which looks along (fx, fz)? Only for one
 * in front and in or right beside the lane: someone who waits on the sidewalk used to stop the whole street.
 */
export function personInLane(dx, dz, fx, fz) {
  const ahead = dx * fx + dz * fz;
  return ahead > -1 && ahead < 7.8 && Math.abs(dx * fz - dz * fx) < 2.6;
}
