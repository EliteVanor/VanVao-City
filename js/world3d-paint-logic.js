// V_87: which materials can share a draw. Pure rules (no three.js): a material is described by a plain object,
// `paintKind` says which batch it belongs to, or null when it must draw itself.
//   lit      reads the lamps (toon) or not (basic)
//   picture  null for a flat colour, else the size of its picture: pictures of one size share an array
//   Everything that may differ inside one batch (colour, opacity, shine, which picture, its repeat) is not in the key.

/** Layers in one texture array: every WebGL 2 device allows 256. */
export const MAX_LAYERS = 256;

const PLAIN = ['alphaTest', 'alphaMap', 'envMap', 'lightMap', 'aoMap', 'bumpMap', 'normalMap', 'displacementMap', 'emissiveMap',
  'specularMap', 'gradientMap', 'wireframe', 'vertexColors', 'polygonOffset', 'premultipliedAlpha', 'alphaHash', 'alphaToCoverage',
  'stencilWrite', 'dithering', 'flatShading'];
const NORMAL_BLENDING = 1;
const REPEAT = 1000;
const CLAMP = 1001;

/** @returns {{key: string, lit: boolean, see: boolean, side: number, picture: null | {w: number, h: number, wrap: number}} | null} */
export function paintKind(m) {
  const lit = Boolean(m?.isMeshToonMaterial);
  if (!lit && !m?.isMeshBasicMaterial) return null;
  if (PLAIN.some((k) => m[k]) || m.visible === false || m.fog === false || m.toneMapped === false) return null;
  if (m.blending !== NORMAL_BLENDING || !m.depthTest || m.colorWrite === false || (m.side !== 0 && m.side !== 2)) return null;
  if (Object.hasOwn(m, 'onBeforeCompile')) return null;
  const see = Boolean(m.transparent);
  if (!see && !m.depthWrite) return null;
  let picture = null;
  if (m.map) {
    picture = pictureOf(m.map);
    if (!picture) return null;
  }
  const key = [lit ? 'toon' : 'basic', see ? 'see' : 'solid', m.side, picture ? `${picture.w}x${picture.h}/${picture.wrap}` : 'flat'].join(' ');
  return { key, lit, see, side: m.side, picture };
}

/** A drawn (canvas) picture that is laid on straight, or null. */
export function pictureOf(t) {
  const { image } = t;
  if (!t.isCanvasTexture && !(image && typeof image.getContext === 'function')) return null;
  const w = image?.width; const h = image?.height;
  if (!(w > 0 && h > 0 && w <= 512 && h <= 512)) return null;
  if (t.colorSpace !== 'srgb' || !t.flipY || t.rotation || t.offset.x || t.offset.y || t.channel) return null;
  const tiled = t.repeat.x !== 1 || t.repeat.y !== 1;
  if (t.wrapS !== t.wrapT || (t.wrapS !== REPEAT && t.wrapS !== CLAMP) || (tiled && t.wrapS !== REPEAT)) return null;
  return { w, h, wrap: t.wrapS };
}

/** What a paint row must keep for its material to stay in the batch, as one number: it is compared 5 times a second for all of them. */
export function paintShape(m) {
  return (m.map ? m.map.id : 0) * 1000 + m.blending * 100 + m.side * 10 + (m.transparent ? 4 : 0) + (m.depthWrite ? 2 : 0) + (m.visible ? 1 : 0);
}

/**
 * V_131: solid things are painted in this order (`renderOrder`; everything else is 0), so that what is hidden is never
 * painted. The sky used to go first, under everything, and the big ground under its roads and houses: every pixel was
 * painted 3.2 times. Solid paint that leaves no depth (`depthWrite: false`) must come after what it lies on.
 */
export const PAINT_ORDER = { ground: 2, onGround: 3, sky: 10 };

/** Is a shape with this box ([x0, y0, z0, x1, y1, z1] in the world) a stretch of ground? */
export const GROUND = { thick: 0.5, area: 400 };
export const isGround = (b, g = GROUND) => b[4] - b[1] <= g.thick && (b[3] - b[0]) * (b[5] - b[2]) >= g.area;

/**
 * Near pieces first, so what they hide is never painted. `depth[i]` in metres for the `n` pieces in `ids`.
 * Counting sort into rough steps: exact order does not matter, speed does.
 */
export const DEPTH_STEPS = 48;
const COUNTS = new Uint32Array(DEPTH_STEPS + 1);
export function nearFirst(ids, depth, n, out, counts = COUNTS) {
  counts.fill(0);
  const step = (d) => (d <= 1 ? 0 : Math.min(DEPTH_STEPS - 1, (Math.log2(d) * 4.8) | 0));
  for (let k = 0; k < n; k++) counts[step(depth[k]) + 1]++;
  for (let s = 0; s < DEPTH_STEPS; s++) counts[s + 1] += counts[s];
  for (let k = 0; k < n; k++) out[counts[step(depth[k])]++] = ids[k];
  return out;
}
