// V_106: traffic goes around a car that stands in its lane with nobody driving it (you got out in the road, a wreck,
// you stopped to look at the map). Before, everybody behind it waited: two minutes, or for good while you were near.
// Pure rules: world3d.js asks for an aim point and steers there.

export const PASS = Object.freeze({
  waitS: 2.5, // a driver first waits a moment: maybe you drive on
  stillMps: 0.5,
  sideM: 3.2, // past it, middle to middle (a car is 2 m wide, the lanes are 8 m apart)
  lookM: 5, // aims this far ahead while it swings out
  backLookM: 9, // and gentler on the way back
  clearM: 6.5, // this far past it: back into the lane
  freeAheadM: 17,
  freeBehindM: 5,
  stillBehindM: 2.2, // beside it, not behind
  freeSideM: 1.9,
  speed: 6,
  nearM: 6.5, // this close behind it and not beside its lane yet: slowly, so it swings out before it touches
  nearSpeed: 1.6,
  nearLookM: 1.4,
  maxS: 14, // never longer than this: back to normal driving
});

/** Does this car stand in the way for good? A car with a driver waits for a light or for somebody, so it does not count. */
export function standsInWay(o) {
  return Boolean(o) && Math.abs(o.speed || 0) < PASS.stillMps && (!o.ai || o.wk?.state === 'wreck');
}

const along = (st, p) => p.x * st.hx + p.z * st.hz;
const side = (st, p) => p.x * st.hz - p.z * st.hx; // to the left of the heading

/**
 * Nobody on the line it wants to take (oncoming cars keep to their own lane, 3 m and more away). V_121: who stands still
 * behind it does not count: they wait for this very car, and nobody would ever go.
 */
export function lineFree(st, car, cars) {
  const a0 = along(st, car);
  for (const o of cars) {
    if (o === car || o === st.o || o.kind === 'heli' || o.kind === 'plane' || o.kind === 'boat') continue;
    const a = along(st, o) - a0;
    if (o.pass?.phase === 'out' && o.pass.o === st.o && a > -PASS.freeBehindM && a < PASS.freeAheadM) return false; // one at a time around the same car
    if (a > (Math.abs(o.speed || 0) < PASS.stillMps ? -PASS.stillBehindM : -PASS.freeBehindM) && a < PASS.freeAheadM && Math.abs(side(st, o) - st.line) < PASS.freeSideM) return false;
  }
  return true;
}

/**
 * One step. `ahead`: the car right in front in the lane, or null. Returns the state to keep, or null for normal driving.
 * phase: 'wait' (behind it), 'out' (around it), 'back' (into the lane again).
 */
export function stepPass(st, car, ahead, cars, dt) {
  if (st && st.phase !== 'wait' && !ahead) ahead = st.o;
  if (!st || (st.phase === 'wait' && st.o !== ahead)) return standsInWay(ahead) ? { phase: 'wait', o: ahead, t: 0 } : null;
  st.t += Math.max(0, dt || 0);
  if (st.phase === 'wait') {
    if (!standsInWay(st.o)) return null;
    if (st.t < PASS.waitS) return st;
    // The roads run along the axes, so the lane does too.
    const fx = Math.sin(car.yaw); const fz = Math.cos(car.yaw);
    const ns = Math.abs(fz) >= Math.abs(fx);
    st.hx = ns ? 0 : Math.sign(fx);
    st.hz = ns ? Math.sign(fz) : 0;
    st.lane = side(st, car);
    st.line = side(st, st.o) + PASS.sideM;
    if (!lineFree(st, car, cars)) return st;
    st.phase = 'out';
    st.t = 0;
    return st;
  }
  if (st.t > PASS.maxS) return null;
  if (st.phase === 'out' && ahead !== st.o && standsInWay(ahead)) { st.o = ahead; st.line = Math.max(st.line, side(st, ahead) + PASS.sideM); st.t = 0; } // one more behind it
  if (st.phase === 'out' && (!standsInWay(st.o) || along(st, car) - along(st, st.o) > PASS.clearM)) { st.phase = 'back'; st.line = st.lane; }
  if (st.phase === 'back' && Math.abs(side(st, car) - st.line) < 0.5) return null;
  return st;
}

/** Right behind it and still in line with it: out sharply and slowly, or its corner gets clipped. */
function tight(st, car) {
  const gap = along(st, st.o) - along(st, car);
  return st.phase === 'out' && gap > 0 && gap < PASS.nearM && st.line - side(st, car) > 0.9;
}

export const passSpeed = (st, car) => (tight(st, car) ? PASS.nearSpeed : PASS.speed);

/** Where to steer while it goes around, written into `out`. */
export function passAim(st, car, out) {
  const look = st.phase !== 'out' ? PASS.backLookM : tight(st, car) ? PASS.nearLookM : PASS.lookM;
  const off = st.line - side(st, car);
  out.x = car.x + st.hx * look + st.hz * off;
  out.z = car.z + st.hz * look - st.hx * off;
  return out;
}
