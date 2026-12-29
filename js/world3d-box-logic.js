// V_134: a round thing (a player, a car) against a box. The city's houses and the Vietnam places each had a copy of this.

/** V_92: nearly every box is a miss, thousands a frame. One shared answer, so a miss makes no garbage. Callers read x and z only on a hit. */
export const MISS = Object.freeze({ hit: false });

/** Đẩy hình tròn ra khỏi một hộp AABB đặc. */
export function pushCircleOutBox(rx, rz, radius, minX, maxX, minZ, maxZ) {
  const cx = Math.max(minX, Math.min(rx, maxX));
  const cz = Math.max(minZ, Math.min(rz, maxZ));
  const dx = rx - cx;
  const dz = rz - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return MISS;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: rx + (dx / dist) * push, z: rz + (dz / dist) * push, hit: true };
  }
  const penL = Math.abs(rx - minX);
  const penR = Math.abs(maxX - rx);
  const penT = Math.abs(rz - minZ);
  const penB = Math.abs(maxZ - rz);
  const m = Math.min(penL, penR, penT, penB);
  if (m === penL) return { x: minX - radius, z: rz, hit: true };
  if (m === penR) return { x: maxX + radius, z: rz, hit: true };
  if (m === penT) return { x: rx, z: minZ - radius, hit: true };
  return { x: rx, z: maxZ + radius, hit: true };
}
