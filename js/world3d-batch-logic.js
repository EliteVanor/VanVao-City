// V_29: merge by area. Pure rules (no three.js): which cell a static piece belongs to, and why a
// piece must stay on its own. world3d-batch.js does the merging, world3d.js decides what to feed it.

/** Cell size in metres. A merged cell mesh is culled as one, so cells stay small next to the view. */
export const AREA_CELL = 64;

/** The layer only the sun's shadow camera sees: shadow stand-ins live there, never in the view. */
export const SHADOW_LAYER = 1;

/** Cell key for a world point. */
export function cellKey(x, z, size = AREA_CELL) {
  return `${Math.floor(x / size)},${Math.floor(z / size)}`;
}

/**
 * Why a piece may NOT be merged into its area, or null when it may. `p` describes the piece:
 * - small: in the phone detail-cull list (hidden one by one past 75 m)
 * - mover: under a vehicle, person, ride, collectible or other thing that moves
 * - smashable: a prop the wreck system knocks over as one object
 * - lod: inside a building's detail group (shown and hidden by distance)
 * - hidden: not visible when the city is built (may be shown later)
 * - multiMaterial: a material array (setNear swaps it per building)
 * - transparent: see-through (sorted per object, so merging changes how it blends)
 * - instanced, skinned, morph: drawn in ways a merged geometry cannot copy
 * - extraChildren: has children other than ink outlines
 * - custom: carries its own render hooks or flags (noBatch, onBeforeRender)
 */
export function areaSkipReason(p) {
  for (const k of ['mover', 'smashable', 'lod', 'small', 'hidden', 'instanced', 'skinned', 'morph', 'custom', 'extraChildren', 'multiMaterial', 'transparent']) {
    if (p[k]) return k;
  }
  return null;
}

/** Same, for shadow stand-ins: only the shape matters, so material arrays are fine. */
export function shadowSkipReason(p) {
  if (!p.castShadow) return 'noShadow';
  if (p.alphaCut) return 'alphaCut';
  const r = areaSkipReason({ ...p, multiMaterial: false, extraChildren: false, transparent: false });
  return r;
}

/** Group keyed items into cells: Map<cellKey, item[]>. */
export function groupByCell(items, size = AREA_CELL) {
  const out = new Map();
  for (const it of items) {
    const k = cellKey(it.x, it.z, size);
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(it);
  }
  return out;
}
