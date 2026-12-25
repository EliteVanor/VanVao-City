// V_82: speed traps, long jumps and drift zones. Pure rules: no DOM, no Three.js. The table is in world3d-challenge-logic.js.
import { CHALLENGES, KINDS, crossed } from './world3d-challenge-logic.js?v=119';

export const TRAPS = CHALLENGES.filter((c) => c.kind === 'speed');
export const JUMP_BY_RAMP = new Map(CHALLENGES.filter((c) => c.kind === 'jump').map((c) => [c.ramp, c]));
export const ZONES = CHALLENGES.filter((c) => c.kind === 'drift');

export const ROAD = {
  trapRearmM: 25, // a trap reads you again after you have left it by this much
  zoneR: 18,
  zoneS: 10, // a try in a drift zone lasts this long at most
};

export const isRoadVehicle = (v) => Boolean(v) && KINDS.speed.vehicles.includes(v.kind);

/** The trap the car went through this frame, with its speed in km/h, or null. `off` holds the trap just read. */
export function stepTraps(st, v, list = TRAPS) {
  const here = isRoadVehicle(v) ? { x: v.x, y: 0, z: v.z } : null;
  const last = st.last || here;
  if (!here) return { st: { last: null, off: null }, hit: null };
  if (st.off) {
    // Just read: wait until the car is well away. This frame's path may still touch the line, so it never counts.
    const away = Math.hypot(here.x - st.off.x, here.z - st.off.z) > ROAD.trapRearmM;
    return { st: { last: here, off: away ? null : st.off }, hit: null };
  }
  const c = (v.y || 0) < 3 && list.find((q) => crossed(last, here, q, KINDS.speed.gateR));
  if (!c) return { st: { last: here, off: null }, hit: null };
  return { st: { last: here, off: c }, hit: { id: c.id, value: Math.round(Math.abs(v.speed) * 3.6) } };
}

export const zoneStart = () => ({ id: null, t: 0, points: 0, last: 0, wait: false });

/**
 * One frame of a drift zone. `at` is the car's place, `combo` the V_49 combo after this frame's step. Points count
 * only inside the ring. The try ends when the slide ends, when the car leaves, or after `zoneS`.
 * Returns { st, event }: 'start', 'finish' (then `id` and `points`), 'drop' (a crash) or null.
 */
export function stepZone(st, at, combo, dt, { crashed = false } = {}, list = ZONES) {
  const s = { ...st };
  const gained = combo.active ? Math.max(0, combo.points - s.last) : 0;
  s.last = combo.active ? combo.points : 0;
  if (!combo.active) s.wait = false;
  if (!s.id) {
    if (s.wait || !at || gained <= 0) return { st: s, event: null };
    const c = list.find((q) => Math.hypot(q.x - at.x, q.z - at.z) <= ROAD.zoneR);
    return c ? { st: { ...s, id: c.id, t: 0, points: gained }, event: 'start', id: c.id } : { st: s, event: null };
  }
  const { id } = s;
  const c = list.find((q) => q.id === id);
  if (crashed) return { st: { ...zoneStart(), last: s.last, wait: combo.active }, event: 'drop', id };
  s.t += Math.max(0, Math.min(Number(dt) || 0, 0.1));
  const inside = at && Math.hypot(c.x - at.x, c.z - at.z) <= ROAD.zoneR;
  if (inside) s.points += gained;
  if (inside && combo.active && s.t < ROAD.zoneS) return { st: s, event: null };
  return { st: { ...zoneStart(), last: s.last, wait: combo.active }, event: 'finish', id, points: Math.round(s.points) };
}
