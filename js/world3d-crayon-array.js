// V_72: one material for every plain crayon fill. A crayon texture is a flat base colour with
// scribbles over it, and the scribbles do not depend on the colour. Before, each colour had its own
// texture, and a texture change is a draw call: a building in nine colours cost nine draws. Here the
// scribbles are layers of one small texture array, each vertex carries its base colour and layer,
// and the batcher (world3d-batch.js) merges all plain crayon parts of a group into one draw.
//   pixel = base * (1 - scribble.alpha) + scribble.rgb      (what the 2D canvas did, in sRGB)
import * as THREE from '../vendor/three.module.min.js';

/** `scribbles` patterns with an ink frame and as many without: seeds share them. */
export const CRAYON_ARRAY = { size: 128, scribbles: 16, wash: 0.88 };
export const CRAYON_LAYERS = CRAYON_ARRAY.scribbles * 2;

/** The array layer of a crayon seed. Any number of seeds, always one of the `CRAYON_LAYERS`. */
export function crayonLayerOf(seed, border) {
  const n = CRAYON_ARRAY.scribbles;
  const s = Math.floor(Number(seed)) || 0;
  return (((s % n) + n) % n) + (border ? 0 : n);
}

/** Base colour bytes: the fill washed over paper, as paintCrayonFill does. Null for an odd colour string. */
export function crayonBase(color, paper, wash = CRAYON_ARRAY.wash) {
  const hex = (c) => {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c));
    if (!m) return null;
    const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const a = hex(color);
  const b = hex(paper);
  return a && b ? a.map((v, i) => Math.round(v * wash + b[i] * (1 - wash))) : null;
}

let gl = null;
let paint = null;
let arrayTex = null;
let material = null;

/**
 * The renderer that draws the city, and `paintScribbles(ctx, size, seed, border)` that draws one
 * layer on a clear canvas. Call before the world is built; without it nothing merges this way.
 */
export function setupCrayonArray(renderer, paintScribbles) {
  gl = renderer.getContext();
  paint = paintScribbles;
}

/**
 * [r, g, b, layer] for the vertices of a plain crayon material, else null: only its texture (made by
 * crayonTexture, which leaves `userData.crayon`) may tell it apart from the next one.
 */
export function crayonBytes(m) {
  const c = m?.isMeshToonMaterial ? m.map?.userData.crayon : null;
  if (!gl || !c || !m.userData.shared || m.transparent || m.opacity !== 1 || m.side !== THREE.FrontSide
    || !m.depthWrite || !m.depthTest || m.vertexColors || m.alphaTest || m.alphaMap || m.gradientMap
    || m.polygonOffset || m.color.getHex() !== 0xffffff || m.emissive.getHex() !== 0) return null;
  return c;
}

function crayonArrayTexture() {
  if (arrayTex) return arrayTex;
  const { size } = CRAYON_ARRAY;
  arrayTex = new THREE.DataArrayTexture(null, size, size, CRAYON_LAYERS);
  arrayTex.name = 'crayon-array';
  arrayTex.wrapS = arrayTex.wrapT = THREE.RepeatWrapping;
  arrayTex.magFilter = THREE.LinearFilter;
  arrayTex.minFilter = THREE.LinearMipmapLinearFilter;
  arrayTex.anisotropy = 4;
  arrayTex.generateMipmaps = true;
  arrayTex.premultiplyAlpha = true;
  arrayTex.source.dataReady = false; // three makes the storage, fillLayers brings the pixels
  // three calls this right after it made the storage, with the array still bound. That is also
  // after a lost context comes back, so the layers are never missing.
  arrayTex.onUpdate = fillLayers;
  arrayTex.needsUpdate = true;
  return arrayTex;
}

function fillLayers() {
  const { size, scribbles } = CRAYON_ARRAY;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const put = (layer, src) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, src);
  while (gl.getError() !== gl.NO_ERROR); // only errors of the copies below count
  for (let layer = 0; layer < CRAYON_LAYERS; layer++) {
    g.clearRect(0, 0, size, size);
    paint(g, size, (layer % scribbles) + 1, layer < scribbles);
    let ok = true;
    try { put(layer, c); ok = gl.getError() === gl.NO_ERROR; } catch { ok = false; }
    if (ok) continue;
    // A browser that cannot copy a canvas into an array layer gets the raw pixels.
    const d = g.getImageData(0, 0, size, size).data;
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = Math.round((d[i + k] * d[i + 3]) / 255);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    put(layer, new Uint8Array(d.buffer));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
}

/** Make a toon material read the crayon array. A copy (the red target glow) must read it too, and three's own clone drops this. */
function readCrayonArray(m) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.crayonArray = { value: crayonArrayTexture() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 crayon;\nvarying vec4 vCrayon;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvCrayon = crayon;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2DArray crayonArray;\nvarying vec4 vCrayon;')
      .replace('#include <map_fragment>', `
        vec4 scribble = texture(crayonArray, vec3(vMapUv, floor(vCrayon.w + 0.5)));
        vec3 wax = vCrayon.rgb / 255.0 * (1.0 - scribble.a) + scribble.rgb;
        diffuseColor.rgb *= mix(pow(wax * 0.9478672986 + 0.0521327014, vec3(2.4)), wax * 0.0773993808, vec3(lessThanEqual(wax, vec3(0.04045))));`);
  };
  m.customProgramCacheKey = () => 'crayon-array';
  m.clone = () => readCrayonArray(THREE.MeshToonMaterial.prototype.clone.call(m));
  return m;
}

/** The one material of every merged crayon mesh (attribute `crayon`: base colour bytes and layer). */
export function crayonArrayMaterial() {
  if (material) return material;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  white.needsUpdate = true;
  material = new THREE.MeshToonMaterial({ map: white }); // `map` only switches the uv code on
  material.name = 'crayon-array';
  material.userData.shared = true;
  readCrayonArray(material);
  return material;
}

/**
 * Turn one part's uv into array uv, in place: its texture's own repeat is applied, and v is flipped
 * (a canvas texture is uploaded upside down, an array layer is not).
 */
export function toArrayUv(uv, repeat) {
  for (let i = 0; i < uv.length; i += 2) {
    uv[i] *= repeat.x;
    uv[i + 1] = 1 - uv[i + 1] * repeat.y;
  }
  return uv;
}
