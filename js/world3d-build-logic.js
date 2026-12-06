// Xây Bút Sáp: Minecraft-style crayon blocks on a grid. Place, stack, remove, stand on them.
// Pure and deterministic: no DOM, no Three.js. The scene lives in world3d-build.js.

export const BUILD_RULES = {
  cell: 1.5,          // block size in metres (one block is a step the player walks up)
  maxBlocks: 400,
  maxLayers: 10,
  reach: 2.6,         // how far in front of the camera the target cell sits
  stepUp: 1.6,        // same as getGroundHeight: tops at or below feet + stepUp are walkable
  storageKey: 'w3d-build-blocks',
};

export const BUILD_COLORS = ['#ff5d73', '#ff9a3c', '#ffe14d', '#a3e47d', '#4dd6c4', '#4da3ff', '#8f7cff', '#fffdf5'];

export function createBuildState(blocks = []) {
  const state = { blocks: [], columns: new Map() };
  for (const b of blocks) addToState(state, b);
  return state;
}

const keyOf = (ix, iz) => `${ix},${iz}`;

function addToState(state, b) {
  const k = keyOf(b.ix, b.iz);
  const col = state.columns.get(k) || [];
  col.push(b);
  state.columns.set(k, col);
  state.blocks.push(b);
}

/** World position -> grid cell index. */
export function cellOf(x, z) {
  return { ix: Math.floor(x / BUILD_RULES.cell), iz: Math.floor(z / BUILD_RULES.cell) };
}

/** Grid cell -> centre of the cell in world metres. */
export function cellCenter(ix, iz) {
  return { x: (ix + 0.5) * BUILD_RULES.cell, z: (iz + 0.5) * BUILD_RULES.cell };
}

/** The cell in front of the camera: forward is (-sin yaw, -cos yaw), the same as walking with W. */
export function buildTargetCell(px, pz, yaw, reach = BUILD_RULES.reach) {
  return cellOf(px - Math.sin(yaw) * reach, pz - Math.cos(yaw) * reach);
}

/** Number of blocks stacked in a cell. */
export function columnHeight(state, ix, iz) {
  return (state.columns.get(keyOf(ix, iz)) || []).length;
}

/**
 * Put a block on top of the column at (ix, iz). `canPlaceAt(x, z)` checks the ground (no building,
 * road or water). Returns { ok, reason, block }.
 */
export function placeBlock(state, ix, iz, color = BUILD_COLORS[0], canPlaceAt = () => true) {
  if (state.blocks.length >= BUILD_RULES.maxBlocks) return { ok: false, reason: 'full' };
  const h = columnHeight(state, ix, iz);
  if (h >= BUILD_RULES.maxLayers) return { ok: false, reason: 'tall' };
  const c = cellCenter(ix, iz);
  if (h === 0 && !canPlaceAt(c.x, c.z)) return { ok: false, reason: 'blocked' };
  const block = { ix, iz, iy: h, c: BUILD_COLORS.includes(color) ? color : BUILD_COLORS[0] };
  addToState(state, block);
  return { ok: true, block };
}

/** Take the top block off the column at (ix, iz). Returns the removed block or null. */
export function removeTopBlock(state, ix, iz) {
  const k = keyOf(ix, iz);
  const col = state.columns.get(k);
  if (!col || !col.length) return null;
  const top = col.pop();
  if (!col.length) state.columns.delete(k);
  const i = state.blocks.lastIndexOf(top);
  if (i >= 0) state.blocks.splice(i, 1);
  return top;
}

/** One walkable platform per column, in the same shape getGroundHeight uses. */
export function buildPlatforms(state) {
  const out = [];
  const s = BUILD_RULES.cell;
  for (const [k, col] of state.columns) {
    const [ix, iz] = k.split(',').map(Number);
    out.push({ id: `build-${k}`, minX: ix * s, maxX: (ix + 1) * s, minZ: iz * s, maxZ: (iz + 1) * s, y: col.length * s, isBuild: true });
  }
  return out;
}

/**
 * Push a circle (the player) out of columns too tall to step onto from height `y`.
 * Returns { x, z, hit }.
 */
export function resolveBlockCollisions(x, z, radius, y, platforms) {
  let px = x;
  let pz = z;
  let hit = false;
  for (const p of platforms) {
    if (p.y <= y + BUILD_RULES.stepUp) continue;
    const cx = Math.max(p.minX, Math.min(px, p.maxX));
    const cz = Math.max(p.minZ, Math.min(pz, p.maxZ));
    const dx = px - cx;
    const dz = pz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    hit = true;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      px += (dx / d) * (radius - d);
      pz += (dz / d) * (radius - d);
    } else {
      // Centre inside the box: leave by the nearest side.
      const pens = [px - p.minX, p.maxX - px, pz - p.minZ, p.maxZ - pz];
      const m = Math.min(...pens);
      if (m === pens[0]) px = p.minX - radius;
      else if (m === pens[1]) px = p.maxX + radius;
      else if (m === pens[2]) pz = p.minZ - radius;
      else pz = p.maxZ + radius;
    }
  }
  return { x: px, z: pz, hit };
}

/** Compact save format: [[ix, iz, iy, colorIndex], ...]. */
export function serializeBuild(state) {
  return state.blocks.map((b) => [b.ix, b.iz, b.iy, Math.max(0, BUILD_COLORS.indexOf(b.c))]);
}

/** Rebuild from a save, dropping bad rows and anything past the limits. Layers are re-stacked from 0. */
export function deserializeBuild(rows) {
  const state = createBuildState();
  if (!Array.isArray(rows)) return state;
  const sorted = rows
    .filter((r) => Array.isArray(r) && r.length >= 4 && r.slice(0, 4).every(Number.isInteger))
    .sort((a, b) => a[2] - b[2]);
  for (const [ix, iz, , ci] of sorted) {
    if (state.blocks.length >= BUILD_RULES.maxBlocks) break;
    if (Math.abs(ix) > 400 || Math.abs(iz) > 400) continue;
    if (columnHeight(state, ix, iz) >= BUILD_RULES.maxLayers) continue;
    addToState(state, { ix, iz, iy: columnHeight(state, ix, iz), c: BUILD_COLORS[ci] || BUILD_COLORS[0] });
  }
  return state;
}
