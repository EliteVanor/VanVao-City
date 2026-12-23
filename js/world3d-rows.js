// V_93: a data texture that sends only the rows that changed. three.js sends the whole table again for one new number:
// the city's tables of places were 780 KB a frame, 47 MB a second.

/** Runs of changed rows as [first, count, ...] in `out`; short gaps go along, because every send has a price too. */
export function dirtyRuns(rows, lo, hi, out, gap = 2) {
  out.length = 0;
  let from = -1; let last = -1;
  for (let y = lo; y <= hi; y++) {
    if (!rows[y]) continue;
    if (from >= 0 && y - last > gap + 1) { out.push(from, last - from + 1); from = y; }
    if (from < 0) from = y;
    last = y;
  }
  if (from >= 0) out.push(from, last - from + 1);
  return out;
}

const RUNS = [];

/** `size`: numbers in one texel (4 for RGBA, 1 for a whole-number table). */
export class RowTexture {
  constructor(texture, size) {
    this.texture = texture;
    this.size = size;
    this.width = texture.image.width;
    this.rows = new Uint8Array(texture.image.height);
    this.lo = Infinity;
    this.hi = -1;
  }

  /** The number at `at` in the table's data changed. */
  touch(at) {
    const y = Math.floor(at / (this.width * this.size));
    this.rows[y] = 1;
    if (y < this.lo) this.lo = y;
    if (y > this.hi) this.hi = y;
  }

  /** Send them. Before three has made the texture (first draw, lost context) three sends all of it. */
  flush(renderer) {
    const { lo, hi, rows, texture, width, size } = this;
    if (hi < 0) return;
    this.lo = Infinity; this.hi = -1;
    const made = renderer?.properties.get(texture);
    if (!made?.__webglTexture || made.__version !== texture.version) { rows.fill(0, lo, hi + 1); texture.needsUpdate = true; return; }
    const gl = renderer.getContext();
    renderer.state.bindTexture(gl.TEXTURE_2D, made.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    const [format, type] = size === 4 ? [gl.RGBA, gl.FLOAT] : [gl.RED_INTEGER, gl.UNSIGNED_INT];
    dirtyRuns(rows, lo, hi, RUNS);
    for (let i = 0; i < RUNS.length; i += 2) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, RUNS[i], width, RUNS[i + 1], format, type, texture.image.data, RUNS[i] * width * size);
    rows.fill(0, lo, hi + 1);
  }
}
