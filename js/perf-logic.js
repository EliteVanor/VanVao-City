// V_32: frame-rate numbers for a real phone (?perf=1), pure. js/world3d-perf.js shows them.
// The owner's bar: a steady 30 fps on an iPhone 15 Pro Max.

/** "Steady 30": 95% of frames take 33.3 ms or less (30 fps or faster). The 1% low is shown too. */
export const PERF_BAR = { fps: 30, p95Ms: 1000 / 30 };
/** V_126: a computer aims at 60. 20 ms, not 16.7: a 60 Hz screen's own frames wobble by a millisecond or two. */
export const PERF_BAR_COMPUTER = { fps: 60, p95Ms: 20 };
export const perfBar = (touch) => (touch ? PERF_BAR : PERF_BAR_COMPUTER);

/** Frames kept for the live readout (about 10 s at 60 fps). */
export const LIVE_FRAMES = 600;

export function createFrameStats(cap = LIVE_FRAMES) {
  return { cap, n: 0, ms: new Float32Array(cap), cpu: new Float32Array(cap), calls: new Float32Array(cap), tris: new Float32Array(cap) };
}

/** One frame: the time since the last one, the JS time it took, and the draw calls and triangles. */
export function pushFrame(st, ms, cpuMs = 0, calls = 0, tris = 0) {
  const i = st.n % st.cap;
  st.ms[i] = ms;
  st.cpu[i] = cpuMs;
  st.calls[i] = calls;
  st.tris[i] = tris;
  st.n++;
}

function sortedCopy(arr, len) {
  return Array.from(arr.subarray(0, len)).sort((a, b) => a - b);
}

/** The q-quantile (0..1) of a sorted list, nearest rank. */
export function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

/** Summary of the frames kept so far. fps comes from the median frame, not the mean. */
export function summarize(st) {
  const len = Math.min(st.n, st.cap);
  if (!len) return { n: 0, fps: 0, p50: 0, p95: 0, p99: 0, low1Fps: 0, cpuP50: 0, cpuP95: 0, callsAvg: 0, callsMax: 0, trisAvg: 0 };
  const ms = sortedCopy(st.ms, len);
  const cpu = sortedCopy(st.cpu, len);
  let calls = 0; let callsMax = 0; let tris = 0;
  for (let i = 0; i < len; i++) {
    calls += st.calls[i];
    tris += st.tris[i];
    if (st.calls[i] > callsMax) callsMax = st.calls[i];
  }
  const p50 = quantile(ms, 0.5);
  const p99 = quantile(ms, 0.99);
  return {
    n: len,
    fps: p50 > 0 ? 1000 / p50 : 0,
    p50,
    p95: quantile(ms, 0.95),
    p99,
    low1Fps: p99 > 0 ? 1000 / p99 : 0,
    cpuP50: quantile(cpu, 0.5),
    cpuP95: quantile(cpu, 0.95),
    callsAvg: calls / len,
    callsMax,
    trisAvg: tris / len,
  };
}

/** Whether a summary meets the bar. Fewer than 60 frames is not enough to say. */
export function perfVerdict(sum, bar = PERF_BAR) {
  if (!sum || sum.n < 60) return 'short';
  return sum.p95 <= bar.p95Ms + 0.05 ? 'pass' : 'fail';
}

// === The bench: the same 60 s every run, so two runs can be compared ===
// Road centres are on x = 0 / 112 and z = 0 / -112 (TRAFFIC_LOOP_CENTERS); the hotel is at (28, -41).
export const BENCH_ROUTE = [
  // 1. Stand at the spawn and look all the way round (idle cost in every direction).
  { id: 'spawn', label: 'Đứng nhìn quanh', dur: 12, path: [[0, 14], [0, 14]], spin: 1 },
  // 2. Car speed down the hotel loop's roads: facade kits build and drop, traffic and people pass.
  { id: 'street', label: 'Phố chính', dur: 30, path: [[0, 0], [0, -112], [112, -112], [112, 0]], spin: 0 },
  // 3. Walk past the park fountain looking around: trees, people, the fountain.
  { id: 'park', label: 'Công viên', dur: 18, path: [[36, 44], [76, 44]], spin: 0.5 },
];

export const BENCH_SECONDS = BENCH_ROUTE.reduce((s, seg) => s + seg.dur, 0);

function pathLength(path) {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return len;
}

/**
 * Where the bench stands at time t (s): { seg, x, z, yaw, camYaw, done }. yaw faces the way of travel
 * (atan2(dx, dz), the game's frame); camYaw puts the camera behind, plus the segment's spin.
 */
export function benchPose(t) {
  let start = 0;
  for (let s = 0; s < BENCH_ROUTE.length; s++) {
    const seg = BENCH_ROUTE[s];
    if (t < start + seg.dur || s === BENCH_ROUTE.length - 1) {
      const u = Math.min(1, Math.max(0, (t - start) / seg.dur));
      const total = pathLength(seg.path);
      let want = u * total;
      let x = seg.path[0][0]; let z = seg.path[0][1]; let yaw = 0;
      for (let i = 1; i < seg.path.length; i++) {
        const [ax, az] = seg.path[i - 1];
        const [bx, bz] = seg.path[i];
        const l = Math.hypot(bx - ax, bz - az);
        if (l > 0) yaw = Math.atan2(bx - ax, bz - az);
        if (want <= l || i === seg.path.length - 1) {
          const k = l > 0 ? Math.min(1, want / l) : 0;
          x = ax + (bx - ax) * k;
          z = az + (bz - az) * k;
          break;
        }
        want -= l;
      }
      // The follow camera sits at +sin(camYaw), +cos(camYaw) from the player: behind = yaw + π.
      const camYaw = yaw + Math.PI + seg.spin * u * Math.PI * 2;
      return { seg: s, id: seg.id, x, z, yaw, camYaw, done: t >= BENCH_SECONDS };
    }
    start += seg.dur;
  }
  return null;
}

/** Text a person can paste into a chat: one line per number, no layout. */
export function benchReportText({ sum, segs, device, version, bar = PERF_BAR }) {
  const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '-');
  const lines = [
    `VanVao bench ${version} · ${device}`,
    `kết quả: ${perfVerdict(sum, bar) === 'pass' ? 'ĐẠT' : 'CHƯA ĐẠT'} (mốc ${bar.fps} fps: 95% khung ≤ ${f(bar.p95Ms)} ms)`,
    `fps ${f(sum.fps)} · p50 ${f(sum.p50)} ms · p95 ${f(sum.p95)} ms · 1% thấp ${f(sum.low1Fps)} fps`,
    `CPU p50 ${f(sum.cpuP50)} ms · p95 ${f(sum.cpuP95)} ms · draw calls ${f(sum.callsAvg, 0)} (max ${f(sum.callsMax, 0)}) · tam giác ${f(sum.trisAvg / 1000, 0)}k`,
  ];
  for (const s of segs) lines.push(`- ${s.label}: fps ${f(s.sum.fps)} · p95 ${f(s.sum.p95)} ms · draw calls ${f(s.sum.callsAvg, 0)}`);
  return lines.join('\n');
}
