// V_87: the materials of the city batch (world3d-city-batch.js). Meshes with different materials share one draw:
//   - PAINTS: a small table with a row per source material: colour, opacity, shine. It follows the materials,
//     so code that fades or tints a material keeps working.
//   - PictureArray: the pictures (canvas textures) of one size, each a layer of one texture array.
//   - Each piece looks up its own row, layer and picture repeat in the batch's `parts` table.
import * as THREE from '../vendor/three.module.min.js';
import { MAX_LAYERS, paintShape } from './world3d-paint-logic.js?v=125';
import { RowTexture } from './world3d-rows.js?v=125';

const ROWS = 64; // paints side by side in the table

export class PaintTable {
  constructor() {
    this.rows = new Map(); // material -> row
    this.list = [];
    this.texture = null;
    this.anyOdd = false;
    this.turn = 0;
    this._grow(4);
  }

  _grow(height) {
    const data = new Float32Array(ROWS * 2 * height * 4);
    if (this.texture) data.set(this.texture.image.data);
    this.texture?.dispose();
    this.texture = new THREE.DataTexture(data, ROWS * 2, height, THREE.RGBAFormat, THREE.FloatType);
    this.uniform ||= { value: null };
    this.uniform.value = this.texture;
    this.texture.needsUpdate = true;
    this.lines = new RowTexture(this.texture, 4);
  }

  /** The row of a material. `odd` on a row: its material changed into something this batch cannot draw. */
  row(m) {
    let r = this.rows.get(m);
    if (r) return r;
    r = { i: this.list.length, m, shape: paintShape(m), odd: false, pic: null, picVersion: m.map?.version ?? 0, calm: 0 };
    this.rows.set(m, r);
    this.list.push(r);
    if (r.i >= ROWS * this.texture.image.height) this._grow(this.texture.image.height * 2);
    this._write(r);
    return r;
  }

  _write(r) {
    const d = this.texture.image.data;
    const at = r.i * 8;
    const { m } = r;
    const e = m.emissive;
    const k = m.emissiveIntensity ?? 0;
    const v0 = m.color.r; const v1 = m.color.g; const v2 = m.color.b; const v3 = m.opacity;
    const v4 = e ? e.r * k : 0; const v5 = e ? e.g * k : 0; const v6 = e ? e.b * k : 0;
    const f = Math.fround;
    if (d[at] === f(v0) && d[at + 1] === f(v1) && d[at + 2] === f(v2) && d[at + 3] === f(v3)
      && d[at + 4] === f(v4) && d[at + 5] === f(v5) && d[at + 6] === f(v6)) return false;
    d[at] = v0; d[at + 1] = v1; d[at + 2] = v2; d[at + 3] = v3;
    d[at + 4] = v4; d[at + 5] = v5; d[at + 6] = v6;
    this.lines.touch(at);
    return true;
  }

  /** Send what changed. */
  flush(renderer) { this.lines.flush(renderer); }

  /** Once a drawn frame: copy what changed. V_93: a paint that has not changed lately is only asked every fourth frame. */
  sync() {
    const turn = this.turn = (this.turn + 1) % 4;
    const { list } = this;
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (r.calm > 30 && i % 4 !== turn) continue;
      r.calm = this._write(r) ? 0 : r.calm + 1;
    }
  }

  /** Now and then: a material that changed its nature, or a picture that was painted again. */
  check() {
    this.anyOdd = false;
    for (const r of this.list) {
      const { m } = r;
      r.odd = paintShape(m) !== r.shape || Boolean(r.pic && (m.map.offset.x || m.map.offset.y));
      if (r.odd) this.anyOdd = true;
      if (!r.pic || r.odd || m.map.version === r.picVersion) continue;
      r.picVersion = m.map.version;
      const { image } = m.map;
      if (image.width === r.pic.array.w && image.height === r.pic.array.h) r.pic.array.repaint(r.pic.layer, image);
      else r.odd = this.anyOdd = true;
    }
  }
}

function pixelsOf(image, w, h) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d');
  g.drawImage(image, 0, 0, w, h);
  return new Uint8Array(g.getImageData(0, 0, w, h).data.buffer);
}

/** Pictures of one size as the layers of one texture. */
export class PictureArray {
  constructor(renderer, { w, h, wrap }) {
    Object.assign(this, { renderer, w, h, wrap, images: [], layers: new Map(), dirty: new Set(), handle: null, texture: null, uniform: { value: null } });
  }

  get full() { return this.images.length >= MAX_LAYERS; }

  layerOf(map) {
    const key = map.source.uuid;
    if (!this.layers.has(key)) { this.layers.set(key, this.images.length); this.images.push(map.image); this.anisotropy = map.anisotropy; }
    return this.layers.get(key);
  }

  /** All pictures are known: make the texture. The pixels follow when three has made its storage (also after a lost context). */
  finish() {
    const t = new THREE.DataArrayTexture(null, this.w, this.h, this.images.length);
    t.name = `pictures ${this.w}x${this.h}`;
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = this.wrap;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = this.anisotropy;
    t.generateMipmaps = true;
    t.source.dataReady = false;
    t.onUpdate = () => this._fill();
    t.needsUpdate = true;
    this.texture = t;
    this.uniform.value = t;
  }

  repaint(layer, image) {
    this.images[layer] = image;
    this.dirty.add(layer);
    this.texture.needsUpdate = true;
  }

  _fill() {
    const gl = this.renderer.getContext();
    const now = this.renderer.properties.get(this.texture).__webglTexture;
    const all = now !== this.handle;
    this.handle = now;
    const put = (layer, src) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, this.w, this.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const layers = this.images.map((_, i) => i).filter((i) => all || this.dirty.has(i));
    while (gl.getError() !== gl.NO_ERROR); // only errors of the copies below count
    let ok = true;
    // One question at the end: asking after each picture makes the page wait for the GPU every time.
    try { for (const i of layers) put(i, this.images[i]); ok = gl.getError() === gl.NO_ERROR; } catch { ok = false; }
    if (!ok) { // a browser that cannot copy a canvas into a layer gets the raw pixels
      for (const i of layers) put(i, pixelsOf(this.images[i], this.w, this.h));
    }
    this.dirty.clear();
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }
}

/**
 * The material of one batch. `kind` from paintKind, `parts` { value: texture } with (row, layer, repeat x, repeat y)
 * per piece, `pictures` the PictureArray or null.
 */
export function batchPaint(kind, paints, parts, pictures) {
  const m = new (kind.lit ? THREE.MeshToonMaterial : THREE.MeshBasicMaterial)({
    side: kind.side,
    transparent: kind.see,
    depthWrite: !kind.see, // see-through pieces of one draw are not sorted: none may hide another
    forceSinglePass: true,
  });
  m.name = `city ${kind.key}`;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { partTable: parts, paintTable: paints.uniform });
    if (pictures) shader.uniforms.pictures = pictures.uniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>
        uniform highp sampler2D partTable;
        uniform highp sampler2D paintTable;
        varying vec4 vPaint;
        varying vec3 vShine;
        ${pictures ? 'varying vec3 vPicture;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        int partId = int(getIndirectIndex(gl_DrawID));
        int partW = textureSize(partTable, 0).x;
        vec4 part = texelFetch(partTable, ivec2(partId % partW, partId / partW), 0);
        ivec2 paintAt = ivec2((int(part.x) % ${ROWS}) * 2, int(part.x) / ${ROWS});
        vPaint = texelFetch(paintTable, paintAt, 0);
        vShine = texelFetch(paintTable, paintAt + ivec2(1, 0), 0).rgb;
        ${pictures ? 'vPicture = vec3(uv.x * part.z, 1.0 - uv.y * part.w, part.y);' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vPaint;
        varying vec3 vShine;
        ${pictures ? 'varying vec3 vPicture;\nuniform highp sampler2DArray pictures;' : ''}`)
      .replace('#include <map_fragment>', `diffuseColor *= vPaint;
        ${pictures ? 'diffuseColor *= texture(pictures, vec3(vPicture.xy, floor(vPicture.z + 0.5)));' : ''}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vShine;');
  };
  m.customProgramCacheKey = () => `city-paint ${pictures ? 'pictures' : 'flat'}`;
  return m;
}
