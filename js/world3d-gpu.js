// world3d-gpu.js (V_95): what the graphics chip is and how long it works on a picture.
import { chipName, isSoftware, middle } from './gpu-logic.js?v=137';

/** The chip's name as the browser tells it. Shown to the player only, never sent anywhere. */
export function readChip(gl) {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const raw = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '';
  return { name: chipName(raw), software: isSoftware(raw) };
}

/** Times the pictures of a world on the chip itself. Only for ?perf=1. Not every browser allows it: `ms()` is null then. */
export function watchChip(w) {
  const gl = w.renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const asked = [];
  const times = [];
  const real = w._draw;
  const own = Object.hasOwn(w, '_draw');
  let open = false;
  const read = () => {
    // Another program took the chip in between: these numbers are worth nothing.
    const broken = gl.getParameter(ext.GPU_DISJOINT_EXT);
    while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = asked.shift();
      if (!broken) times.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    if (times.length > 600) times.splice(0, times.length - 600);
  };
  if (ext) {
    w._draw = function timed(...args) {
      if (open || asked.length >= 8 || gl.isContextLost()) return real.apply(this, args);
      const q = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      open = true;
      try { return real.apply(this, args); } finally {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        open = false;
        asked.push(q);
      }
    };
  }
  return {
    chip: readChip(gl),
    /** The middle time of the last pictures, or null. */
    ms() { if (ext && !gl.isContextLost()) read(); return middle(times); },
    reset() { times.length = 0; },
    stop() {
      if (!ext) return;
      if (own) w._draw = real; else delete w._draw;
      for (const q of asked) gl.deleteQuery(q);
      asked.length = 0;
    },
  };
}

/**
 * V_135: the browser can take the chip away (sleep, a new driver, another program) and mostly gives it back within a
 * second or two. three brings its own things back, but its shadow pass is a new one then: `redo` changes it again.
 * `lost` is true in between: nothing is drawn, so a player alone must not drive on blind (World3D.start).
 */
export class ChipWatch {
  constructor(w, signal, redo) {
    this.lost = false;
    let timer = 0;
    const stop = () => clearInterval(timer);
    w.canvas.addEventListener('webglcontextlost', () => {
      this.lost = true;
      w._clearInputs();
      w.cb.onToast?.('🖍️ Chip đồ họa vừa nghỉ, đang vẽ lại thành phố...');
      stop();
      timer = setInterval(() => w.cb.onToast?.('😵 Chưa vẽ lại được. Tải lại trang nhé, tiến trình vẫn còn!'), 6000);
    }, { signal });
    w.canvas.addEventListener('webglcontextrestored', () => { // after three's own: it listens since the renderer was made
      stop();
      this.lost = false;
      redo();
      w.renderer.shadowMap.needsUpdate = true;
    }, { signal });
    signal.addEventListener('abort', stop);
  }
}
