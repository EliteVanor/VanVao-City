// V_80: the city bus line. Pure rules: no DOM, no Three.js.
// The route is one loop of road; every place on it is a distance `s` in metres along the bus lane.
import { clampDt } from './world3d-logic.js?v=105';
import { TRAFFIC_LOOP_CENTERS, trafficLane, rightOf } from './world3d-city-logic.js?v=105';

export const BUS = {
  id: 'meowami-bus',
  loop: 'busLoop',
  holdS: 6, // doors open at a stop
  holdNearS: 9, // ... and longer while someone on foot is close
  nearM: 20,
  boardM: 8, // from here a standing bus takes you aboard
  bayM: 8, // a player's bus stands at the stop within this distance
  doorS: 1, // ... for this long
  stillMps: 0.8,
  brakeM: 2, // the bus starts to brake this far before the stop
  sideM: 9.1, // the shelter, from the road centre: between the curb and the walkers
  waitS: 2.5, // stand this long at a stop and the bus is on its way
  farM: 130, // only a bus further than this (along the route) takes the short cut
  hideM: 60, // nobody may be this close to where it leaves or appears
  jumpM: [70, 95, 125, 150, 245], // where it may appear, before the stop
  waitingMax: 3,
  fare: 25,
  calmTip: 10, // per person, for a leg without a knock
  loopBonus: 200,
};

/** The stops in driving order; x, z is the road centre. */
export const BUS_STOPS = [
  { id: 'ben-thanh', name: 'Chợ Bến Thành', x: 56, z: 448 },
  { id: 'hue', name: 'Cổng Cố Đô Huế', x: 0, z: 384 },
  { id: 'dai-hoc', name: 'Khu Đại Học', x: 0, z: 292 },
  { id: 'cong-vien', name: 'Công Viên Trung Tâm', x: 0, z: 28 },
  { id: 'thap-neon', name: 'Tháp Neon Sáp', x: 0, z: -40 },
  { id: 'pho-dem', name: 'Phố Đêm Đèn Lồng', x: 56, z: -112 },
  { id: 'bai-bien', name: 'Bãi Biển Mèo Vàng', x: 112, z: -40 },
  { id: 'cang', name: 'Cảng Mèowami', x: 112, z: 196 },
  { id: 'xuong-robot', name: 'Xưởng Robot Sáp', x: 112, z: 292 },
  { id: 'cau-vang', name: 'Lối Ra Cầu Vàng', x: 112, z: 388 },
];

const LANE = trafficLane(BUS.loop);
const SEG = LANE.map((a, i) => {
  const b = LANE[(i + 1) % LANE.length];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { a, len, ux: (b[0] - a[0]) / len, uz: (b[1] - a[1]) / len, next: (i + 1) % LANE.length };
});
let total = 0;
for (const g of SEG) { g.s0 = total; total += g.len; }
export const ROUTE_M = total;
export const wrapS = (s) => ((s % ROUTE_M) + ROUTE_M) % ROUTE_M;

/** The nearest place on the route: { s, off } (metres along it, metres beside it). */
export function routeAt(x, z) {
  let best = null;
  for (const g of SEG) {
    const t = Math.max(0, Math.min(g.len, (x - g.a[0]) * g.ux + (z - g.a[1]) * g.uz));
    const off = Math.hypot(x - g.a[0] - g.ux * t, z - g.a[1] - g.uz * t);
    if (!best || off < best.off) best = { s: wrapS(g.s0 + t), off };
  }
  return best;
}

/** The place `s` metres along the route, with the yaw of the lane and the corner that comes next. */
export function routePoint(s) {
  const w = wrapS(s);
  const g = SEG.findLast((q) => q.s0 <= w);
  const t = w - g.s0;
  return { x: g.a[0] + g.ux * t, z: g.a[1] + g.uz * t, yaw: Math.atan2(g.ux, g.uz), waypointIdx: g.next };
}

/** The stops with their place on the route, the bay on the lane, and the shelter beside it. */
export const STOPS = BUS_STOPS.map((st) => {
  const c = TRAFFIC_LOOP_CENTERS[BUS.loop];
  const { s } = routeAt(st.x, st.z);
  const bay = routePoint(s);
  const i = SEG.findLastIndex((q) => q.s0 <= s);
  const r = rightOf(c[i], c[(i + 1) % c.length]);
  const [rx, rz] = Array.isArray(r) ? r : [r.x, r.z];
  return { ...st, s, bay, side: { x: st.x + rx * BUS.sideM, z: st.z + rz * BUS.sideM, yaw: Math.atan2(-rx, -rz) } };
});

/** Metres along the route from `s` to stop `i` (0 up to one full loop). */
export const metresTo = (s, i) => wrapS(STOPS[i].s - s);

/** The next stop for a bus at `s`; one it has just passed (3 m) is behind it. */
export function nextStop(s) {
  let best = 0;
  let bestD = Infinity;
  STOPS.forEach((_, i) => {
    const d = metresTo(s, i);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/** The stop whose shelter is within `r` metres of a person, or -1. */
export function stopNear(x, z, r = 7) {
  return STOPS.findIndex((st) => Math.hypot(st.side.x - x, st.side.z - z) <= r);
}

// ---------- The bus with its own driver ----------

/** One step of the driver's plan: { next, hold }. While `hold` runs the bus stands with open doors. */
export function stepBus(plan, s, rawDt, { someoneNear = false } = {}) {
  const dt = clampDt(rawDt);
  if (!plan) return { next: nextStop(s), hold: 0 };
  if (plan.hold > 0) {
    const hold = plan.hold - dt;
    return hold > 0 ? { next: plan.next, hold } : { next: (plan.next + 1) % STOPS.length, hold: 0 };
  }
  const d = metresTo(s, plan.next);
  if (d <= BUS.brakeM || d >= ROUTE_M - 6) return { next: plan.next, hold: someoneNear ? BUS.holdNearS : BUS.holdS };
  return plan;
}

/** Seconds until the bus reaches stop `i` (its cruise speed and the stops on the way). */
export function etaS(s, i, mps = 9) {
  const d = metresTo(s, i);
  const between = STOPS.filter((_, k) => k !== i && metresTo(s, k) < d).length;
  return Math.round(d / mps + between * BUS.holdS);
}

// ---------- A player at the wheel ----------

const pick = (rand, n) => Math.min(n - 1, Math.floor(rand() * n));

export function waitingAt(aboard, seats, rand = Math.random) {
  return Math.min(1 + pick(rand, BUS.waitingMax), Math.max(0, seats - aboard));
}

/** A new shift: the next stop on the way, people waiting there, nobody aboard. */
export function startShift(s, seats, rand = Math.random) {
  return { next: nextStop(s), riders: [], waiting: waitingAt(0, seats, rand), calm: true, door: 0, served: 0, carried: 0 };
}

/**
 * One step of a shift. `bus`: { d (metres to the stop's bay), speed, bumped, seats (free for riders) }.
 * Returns { st, event }: event is null or { stop, off, on, pay, calm, loop }.
 */
export function stepShift(st, bus, rawDt, rand = Math.random) {
  const dt = clampDt(rawDt);
  const calm = st.calm && !(bus.bumped && st.riders.length > 0);
  const inBay = bus.d <= BUS.bayM && Math.abs(bus.speed) <= BUS.stillMps;
  const door = inBay ? st.door + dt : 0;
  if (door < BUS.doorS) return { st: { ...st, calm, door }, event: null };
  const stop = st.next;
  const n = STOPS.length;
  const off = st.riders.filter((to) => to === stop).length;
  const stay = st.riders.filter((to) => to !== stop);
  const on = Math.min(st.waiting, Math.max(0, bus.seats - stay.length));
  const riders = [...stay];
  for (let i = 0; i < on; i++) riders.push((stop + 1 + pick(rand, 3)) % n);
  const served = st.served + 1;
  const loop = served % n === 0;
  const pay = off * (BUS.fare + (calm ? BUS.calmTip : 0)) + (loop ? BUS.loopBonus : 0);
  return {
    st: { next: (stop + 1) % n, riders, waiting: waitingAt(riders.length, bus.seats, rand), calm: true, door: 0, served, carried: st.carried + off },
    event: { stop, off, on, pay, calm, loop },
  };
}
