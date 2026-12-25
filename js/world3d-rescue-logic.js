// V_97: rescue shifts in the fire truck, the ambulance and the police car. Pure: no DOM, no Three.js.
// A shift is three calls. Nothing can be lost: the timer only decides the stars.

export const RESCUE = {
  calls: 3,
  minM: 70, maxM: 230,
  mps: 11, spareS: 10,      // the soft timer of a drive: metres by road / mps + spareS (half the speed the slowest truck can go)
  stillMps: 1.6,
  fireM: 15, fireHeat: 100, fireMoreHeat: 45, waterPerS: 38, regrowPerS: 6, // the second and third fire are bigger
  pickM: 8, doorS: 1.2,     // stand this long next to the patient, or at the hospital
  thiefM: [80, 150],
  thiefMps: 7.5, thiefDashMps: 11, dashM: 22, dashS: 1.6, restS: 3.2, catchM: 7.5, catchS: 1.8,
  dutyS: 12,                // a police car just taken: the siren in this time means "on duty", and the theft is forgiven
  leaveS: 15,               // out of the car this long and the shift is over
  sirenS: 8, clearM: 42, clearSideM: 7, pullM: 2.4,
  pay: [0, 100, 170, 250], shiftBonus: 200, bestBonus: 300,
};

export const KINDS = new Map([
  ['fire', { icon: '🚒', name: 'cứu hỏa', call: 'Cháy ở', go: 'Tới đám cháy', done: 'Dập xong lửa!' }],
  ['medic', { icon: '🚑', name: 'cấp cứu', call: 'Có người ngất ở', go: 'Tới đón bệnh nhân', done: 'Bệnh nhân tới nơi an toàn!' }],
  ['police', { icon: '🚓', name: 'cảnh sát', call: 'Giật túi xách gần', go: 'Đuổi theo tên cướp', done: 'Bắt được rồi!' }],
]);

/** Which shift a vehicle does, or null. */
export const kindOf = (car) => (car?.kind !== 'car' ? null : car.firetruck ? 'fire' : car.ambulance ? 'medic' : car.police ? 'police' : null);

export const parS = (m) => Math.round(m / RESCUE.mps + RESCUE.spareS);
/** May the siren still turn a stolen police car into a shift? `took`: { car, at, stars }, the stars the theft gave. */
export const onDuty = (took, car, stars, now) => Boolean(took && took.car === car && now - took.at <= RESCUE.dutyS && stars <= took.stars);

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The next call: a building a short drive away, at its curb. `spotOf(building)` gives the curb or null. */
export function planCall(from, buildings, used, spotOf, rand = Math.random) {
  const pool = buildings.filter((b) => !used.has(b.id) && far(b, from) >= RESCUE.minM && far(b, from) <= RESCUE.maxM);
  while (pool.length) {
    const [b] = pool.splice(Math.floor(rand() * pool.length) % pool.length, 1);
    const at = spotOf(b);
    if (!at || far(at, b) > 26) continue;
    const m = far(at, b) || 1;
    // between the curb and the house, where people see it from the road
    return { building: b.id, name: b.label, x: at.x, z: at.z, spot: { x: at.x + ((b.x - at.x) / m) * 3.6, z: at.z + ((b.z - at.z) / m) * 3.6 } };
  }
  return null;
}

/** A call as it starts. `n` is 0, 1, 2. `roadM`: metres by road to it, `backM`: from there to the hospital. */
export function openCall(kind, n, call, roadM, backM = 0) {
  const heat = RESCUE.fireHeat + n * RESCUE.fireMoreHeat;
  return {
    ...call, kind, phase: 'go', calm: true, hold: 0,
    left: parS(roadM) + (kind === 'fire' ? Math.ceil(heat / RESCUE.waterPerS) : 0),
    backS: parS(backM),
    heat: kind === 'fire' ? heat : 0,
    full: heat,
  };
}

/**
 * One step of a call. `car` { x, z, speed, bumped }, `hospital` { x, z } for the ambulance, `thief` { x, z } for the police.
 * Changes `c` and returns 'picked' or 'done' when that happens, else null.
 */
export function stepCall(c, car, dt, { hospital = null, thief = null } = {}) {
  c.left = Math.max(0, c.left - dt);
  const still = Math.abs(car.speed || 0) < RESCUE.stillMps;
  if (c.kind === 'fire') {
    c.spraying = still && far(car, c.spot) <= RESCUE.fireM;
    c.heat = c.spraying ? c.heat - RESCUE.waterPerS * dt : Math.min(c.full, c.heat + RESCUE.regrowPerS * dt);
    if (car.bumped) c.calm = false;
    return c.heat <= 0 ? 'done' : null;
  }
  if (c.kind === 'police') {
    c.hold = thief && far(car, thief) <= RESCUE.catchM ? c.hold + dt : Math.max(0, c.hold - dt * 0.5);
    if (car.bumped) c.calm = false;
    return c.hold >= RESCUE.catchS ? 'done' : null;
  }
  const goal = c.phase === 'go' ? c : hospital;
  c.hold = still && far(car, goal) <= RESCUE.pickM ? c.hold + dt : 0;
  if (car.bumped && c.phase === 'back') c.calm = false; // only a patient on board feels it
  if (c.hold < RESCUE.doorS) return null;
  c.hold = 0;
  if (c.phase === 'back') return 'done';
  c.phase = 'back';
  c.left += c.backS;
  return 'picked';
}

/** Stars for a finished call: one for the job, one for the time, one for a calm drive. */
export const callStars = (c) => 1 + (c.left > 0 ? 1 : 0) + (c.calm ? 1 : 0);
export const callPay = (stars) => RESCUE.pay[stars] || 0;
export const shiftPay = (stars) => RESCUE.shiftBonus + (stars >= RESCUE.calls * 3 ? RESCUE.bestBonus : 0);

// ---------- the thief ----------
/** On the lane of a loop, about `m` metres from `from`; the loop that comes closest to that. `lanes`: lists of [x, z]. */
export function placeThief(from, lanes, m = 110) {
  let best = null;
  for (const pts of lanes) {
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < len; s += 12) {
        const x = a[0] + ((b[0] - a[0]) * s) / len;
        const z = a[1] + ((b[1] - a[1]) * s) / len;
        const off = Math.abs(Math.hypot(x - from.x, z - from.z) - m);
        if (!best || off < best.off) best = { off, x, z, pts, to: (i + 1) % pts.length };
      }
    });
  }
  return best && { x: best.x, z: best.z, pts: best.pts, to: best.to, yaw: 0, run: 0, dash: 0, rest: 0 };
}

/** He runs along the road, and faster for a moment when the car comes close. */
export function stepThief(t, car, dt) {
  t.rest = Math.max(0, t.rest - dt);
  if (t.dash > 0) { t.dash -= dt; if (t.dash <= 0) t.rest = RESCUE.restS; }
  else if (t.rest <= 0 && far(t, car) < RESCUE.dashM) t.dash = RESCUE.dashS;
  let go = (t.dash > 0 ? RESCUE.thiefDashMps : RESCUE.thiefMps) * dt;
  for (let guard = 0; go > 0 && guard < 4; guard++) {
    const [x, z] = t.pts[t.to];
    const d = Math.hypot(x - t.x, z - t.z);
    if (d > 1e-6) t.yaw = Math.atan2(x - t.x, z - t.z);
    const m = Math.min(go, d);
    if (d > 1e-6) { t.x += ((x - t.x) / d) * m; t.z += ((z - t.z) / d) * m; }
    go -= m;
    if (d - m < 0.05) t.to = (t.to + 1) % t.pts.length;
  }
  return t;
}

// ---------- the siren ----------
/** Does this car make way? It is in front of the siren, on the same road, going the same way or standing. */
export function makesWay(siren, car) {
  const dx = car.x - siren.x;
  const dz = car.z - siren.z;
  const fx = Math.sin(siren.yaw);
  const fz = Math.cos(siren.yaw);
  const ahead = dx * fx + dz * fz;
  if (ahead < 2 || ahead > RESCUE.clearM || Math.abs(dx * fz - dz * fx) > RESCUE.clearSideM) return false;
  return Math.cos(car.yaw - siren.yaw) > 0.7;
}
