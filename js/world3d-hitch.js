// V_93: names what ran in the slowest frames. Only for ?perf=1 (js/world3d-perf.js): it wraps the parts of a frame
// with a clock, so a visit without the overlay runs the plain methods.
import { HITCH, createClock, topParts, keepWorst } from './hitch-logic.js?v=125';

const PARTS = {
  _stepPlayer: 'người chơi', _stepTraffic: 'xe cộ', _stepNpcs: 'người đi bộ', _stepRegions: 'vùng miền',
  _stepAmbient: 'không khí', _stepCamera: 'camera', _stepHud: 'bảng số', _emitHud: 'bảng số', _stepNetwork: 'mạng', _applyTimeOfDay: 'trời',
  _updateBuildingLod: 'nhà gần', _updateDetailCull: 'xa gần', _updateInkCull: 'nét mực', _draw: 'vẽ',
};
const MODULES = { people: 'phố xá', animals: 'thú', night: 'đêm', storm: 'mưa bão', bus: 'xe buýt', challenges: 'thử thách', roads: 'đường', book: 'sổ', kitchen: 'bếp', karaoke: 'karaoke', album: 'album', policeCars: 'cảnh sát', friendFigures: 'bạn bè', streetEvents: 'sự kiện', football: 'đá banh', toys: 'đồ chơi' };

/** Watch a running world. `frame()` after each frame, `worst` the list, `stop()` puts the world back. */
export function watchHitches(w) {
  const clock = createClock();
  const undo = [];
  const wrap = (o, key, name) => {
    const real = o?.[key];
    if (typeof real !== 'function') return;
    const own = Object.hasOwn(o, key);
    o[key] = function timed(...args) { return clock.run(name, real, this, args); };
    undo.push(() => { if (own) o[key] = real; else delete o[key]; });
  };
  for (const [k, name] of Object.entries(PARTS)) wrap(w, k, name);
  for (const [k, name] of Object.entries(MODULES)) wrap(w[k], 'step', name);
  wrap(w.cityBatch, 'sync', 'gom thành phố');
  const { info } = w.renderer;
  const made = () => [info.memory.geometries, info.memory.textures, info.programs.length];
  let had = made();
  const worst = [];
  return {
    worst,
    frame(gapMs, workMs) {
      const has = made();
      if (workMs >= HITCH.minMs || gapMs > HITCH.lateMs) keepWorst(worst, {
        gapMs, workMs, t: w.elapsed, x: w.inCar?.x ?? w.player.x, z: w.inCar?.z ?? w.player.z, top: topParts(clock.parts, workMs),
        shapes: has[0] - had[0], pictures: has[1] - had[1], shaders: has[2] - had[2],
      });
      had = has;
      clock.reset();
    },
    stop() { for (const f of undo.reverse()) f(); },
  };
}
