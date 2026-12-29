// How many times is each pixel of the picture painted, and by what? Run: node tools/overpaint.cjs http://localhost:8080/ [laptop|phone]
// 1.0 is a picture without waste; see-through things and ink come on top. V_130 was 3.2, V_131 1.6. This is what a weak graphics
// chip feels most, and what a count of draws does not show. A small canvas: ink lines count for more here than on a real screen.
const { chromium, devices } = require('playwright');

const PLACES = { spawn: [0, 14], street: [56, -112], park: [56, 44], hanoi: [-146, 420], halong: [230, 400], beach: [180, 0], hills: [-200, 0] };

// Every shader can paint "one more" (4 of 255) instead of its colour, and adding up is then the chip's own blending.
const before = () => {
  localStorage.setItem('punch-face:w3d-guide', '{"done":true}');
  const P = WebGL2RenderingContext.prototype;
  const open = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function get(kind, o) { return open.call(this, kind, kind === 'webgl2' ? { ...o, antialias: false } : o); };
  const { shaderSource, useProgram, disable, blendFunc, blendFuncSeparate, blendEquation } = P;
  P.shaderSource = function source(shader, text) {
    const at = text.includes('pc_fragColor') ? text.lastIndexOf('void main()') : -1;
    return shaderSource.call(this, shader, at < 0 ? text : `${text.slice(0, at)}uniform float counting;\nvoid paint()${text.slice(at + 11)}\nvoid main() { paint(); if (counting > 0.5) pc_fragColor = vec4(4.0 / 255.0); }`);
  };
  P.useProgram = function use(p) {
    useProgram.call(this, p);
    if (!p) return;
    if (p.counting === undefined) p.counting = this.getUniformLocation(p, 'counting');
    if (p.counting) this.uniform1f(p.counting, window.__count ? 1 : 0);
  };
  P.disable = function off(what) { if (!(window.__count && what === this.BLEND)) disable.call(this, what); };
  P.blendFunc = function func(a, b) { if (window.__count) blendFunc.call(this, this.ONE, this.ONE); else blendFunc.call(this, a, b); };
  P.blendFuncSeparate = function func(...a) { if (window.__count) blendFunc.call(this, this.ONE, this.ONE); else blendFuncSeparate.apply(this, a); };
  P.blendEquation = function eq(e) { blendEquation.call(this, window.__count ? this.FUNC_ADD : e); };
};

(async () => {
  const [url = 'http://localhost:8080/', view = 'laptop'] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext(view === 'phone' ? { ...devices['iPhone 15 Pro Max'], deviceScaleFactor: 1 } : { viewport: { width: 480, height: 300 } });
  await ctx.addInitScript(before);
  const page = await ctx.newPage();
  await page.goto(url);
  await page.click('#enter-3d-btn', { force: true });
  await page.waitForFunction(() => window.__punchFace?.getWorld3D?.()?.elapsed > 0.5, null, { timeout: 180000 });
  const { rows, by } = await page.evaluate((places) => {
    const w = window.__punchFace.getWorld3D();
    cancelAnimationFrame(w.raf);
    w.running = false;
    const r = w.renderer; const gl = r.getContext(); const real = r.renderBufferDirect;
    const [W, H] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const px = new Uint8Array(W * H * 4);
    const painted = () => { gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i]; return s / 4 / (W * H); };
    for (let i = 0; i < 120; i++) w._step(1 / 60);
    w.view.shadows = () => {};
    const rows = {}; const by = {}; let looks = 0;
    for (const [id, [x, z]] of Object.entries(places)) {
      rows[id] = [];
      for (let a = 0; a < 4; a++) {
        w.inCar = null; Object.assign(w.player, { x, z, y: 0, vy: 0 }); w.cameraYaw = (a * Math.PI) / 2;
        w._snapCamera(); w._updateBuildingLod(true); w._updateDetailCull(); w._updateInkCull();
        for (let i = 0; i < 4; i++) w._step(1 / 60);
        w._render();
        const { background } = w.scene; let last = 0;
        w.scene.background = null; r.setClearColor(0, 0); r.state.reset(); window.__count = true; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); // solid things never ask for a blend
        r.renderBufferDirect = function draw(cam, scene, geo, mat, o, group) {
          real.call(this, cam, scene, geo, mat, o, group);
          const now = painted(); const name = `${mat.transparent ? 'see-through ' : ''}${o.name.replace(/[0-9a-f-]{36}/, '') || o.parent?.name || (o === w.skyDome.dome ? 'sky' : o.type)}`;
          by[name] = (by[name] || 0) + now - last; last = now;
        };
        w._render();
        r.renderBufferDirect = real; window.__count = false; w.scene.background = background; r.state.reset();
        rows[id].push(last.toFixed(2)); looks += 1;
      }
    }
    return { rows, by: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => [k, (v / looks).toFixed(3)]) };
  }, PLACES);
  const all = Object.values(rows).flat().map(Number);
  console.log(`${view}: every pixel is painted ${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(2)} times`);
  for (const [id, v] of Object.entries(rows)) console.log(`  ${id.padEnd(7)} ${v.join('  ')}`);
  for (const [k, v] of by) console.log(`  ${v}  ${k}`);
  await browser.close();
})();
