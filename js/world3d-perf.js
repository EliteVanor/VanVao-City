// V_32: the ?perf=1 overlay. Live fps / frame ms / draw calls, and a fixed 60 s bench whose results
// card is made to be screenshotted on the phone (no Mac, no cable). A developer tool: plain HTML,
// exempt from the crayon rule. Off unless the URL asks for it, so players never pay for it.
import {
  createFrameStats, pushFrame, summarize, perfVerdict, benchPose, benchReportText,
  BENCH_ROUTE, BENCH_SECONDS, perfBar,
} from './perf-logic.js?v=135';
import { hitchLine } from './hitch-logic.js?v=135';
import { watchHitches } from './world3d-hitch.js?v=135';
import { slowHalf } from './gpu-logic.js?v=135';
import { watchChip } from './world3d-gpu.js?v=135';

const VERSION = (() => {
  try { return `v${new URL(import.meta.url).searchParams.get('v') || '?'}`; } catch { return 'v?'; }
})();

/** A short device line: "iPhone iOS 18.2 Safari · 932×430 @3x". */
export function deviceLine(nav = navigator, scr = screen, dpr = devicePixelRatio) {
  const ua = nav.userAgent || '';
  const ios = ua.match(/OS (\d+)[_.](\d+)/);
  const model = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : 'PC';
  const browser = /CriOS/.test(ua) ? 'Chrome' : /FxiOS/.test(ua) ? 'Firefox' : /EdgiOS|Edg\//.test(ua) ? 'Edge'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  const os = ios && (model === 'iPhone' || model === 'iPad') ? ` iOS ${ios[1]}.${ios[2]}` : '';
  return `${model}${os} ${browser} · ${scr.width}×${scr.height} @${+dpr.toFixed(2)}x`;
}

/** "ngang" (landscape) or "dọc" (portrait) from the canvas size "W×H". iPhones report
 *  screen.width×height in portrait whatever the orientation, so the card needs this. */
export function orientationLabel(canvas) {
  const m = String(canvas || '').match(/(\d+)×(\d+)/);
  if (!m) return '';
  return +m[1] >= +m[2] ? 'ngang' : 'dọc';
}

const CSS = `
#perf-hud { position: fixed; z-index: 60; top: calc(env(safe-area-inset-top) + 64px); left: 50%; transform: translateX(-50%);
  font: 600 11px/1.35 ui-monospace, Menlo, monospace; color: #fff; background: rgba(20, 18, 16, 0.72);
  border-radius: 8px; padding: 4px 8px; pointer-events: none; white-space: pre; display: flex; flex-direction: column;
  gap: 4px; align-items: center; text-align: center; max-width: 60vw; }
#perf-hud .big { font-size: 15px; }
#perf-hud button, #perf-card button { pointer-events: auto; font: 700 12px/1 system-ui, sans-serif; border: 2px solid #fff;
  background: rgba(255, 255, 255, 0.14); color: #fff; border-radius: 999px; padding: 6px 10px; cursor: pointer; }
#perf-hud .pass { color: #8be28b; } #perf-hud .fail { color: #ffb36b; }
#perf-card { position: fixed; z-index: 61; inset: 0; display: grid; place-items: center; background: rgba(20, 18, 16, 0.55); }
#perf-card .box { width: min(600px, 96vw); max-height: 96vh; max-height: calc(100dvh - 8px); overflow: auto; background: #fffdf6;
  color: #26221f; border: 3px solid #26221f; border-radius: 12px; padding: 8px 12px; font: 12px/1.3 system-ui, sans-serif; }
#perf-card .top { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
#perf-card h2 { margin: 0; font-size: 14px; }
#perf-card .verdict { font-weight: 800; font-size: 16px; }
#perf-card .verdict.pass { color: #1f7a33; } #perf-card .verdict.fail { color: #b3471d; }
#perf-card table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; margin: 4px 0; }
#perf-card td, #perf-card th { padding: 1px 6px; text-align: right; border-bottom: 1px solid #e6dfcf; }
#perf-card td:first-child, #perf-card th:first-child { text-align: left; }
#perf-card .meta { color: #6b6259; font-size: 11px; }
#perf-card canvas { width: 100%; height: 56px; display: block; margin: 2px 0; }
#perf-card .row { display: flex; gap: 8px; justify-content: flex-end; align-items: center; margin-top: 4px; }
#perf-card .row .meta { flex: 1; }
#perf-card button { color: #26221f; border-color: #26221f; background: #ffe14d; }
`;

/**
 * Attach the overlay to a running World3D. Returns the controller (also stored as world.perfHud).
 * `opts.autoBench` starts the bench at once (used by e2e).
 */
export function createPerfHud(world, opts = {}) {
  if (world.perfHud) return world.perfHud;
  const doc = opts.document || document;
  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.head.appendChild(style);
  const hud = doc.createElement('div');
  hud.id = 'perf-hud';
  hud.setAttribute('aria-live', 'off');
  const text = doc.createElement('span');
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.textContent = `▶ Đo ${BENCH_SECONDS}s`;
  btn.setAttribute('aria-label', `Chạy bài đo ${BENCH_SECONDS} giây`);
  hud.append(text, btn);
  doc.body.appendChild(hud);

  const bar = perfBar(world._isMobile);
  const live = createFrameStats();
  let bench = null; // { t0, seg, all, segs: [stats], lockPrev }
  let lastPaint = 0;
  const info = world.renderer.info;
  const gpu = watchChip(world); // V_95: the graphics chip, its name and its time a picture. Before the hitches: those wrap _draw too
  const hitches = watchHitches(world); // V_93: the 20 worst frames and what ran in them

  const ctl = {
    live,
    worst: hitches.worst,
    get benching() { return Boolean(bench); },
    lastReport: null,
    startBench,
    beforeStep,
    afterFrame,
    destroy,
  };

  function startBench() {
    if (bench) return;
    doc.getElementById('perf-card')?.remove();
    world.leaveAllPlaces?.();
    world._clearInputs?.();
    // The same pixel count every run: lock the resolution at the profile's top for the 60 s.
    const ar = world._adaptiveRes;
    const lockPrev = ar ? { locked: ar.locked, ratio: ar.ratio } : null;
    if (ar && !ar.locked) {
      world._adaptiveRes = { ...ar, ratio: ar.maxRatio, locked: true };
      world.renderer.setPixelRatio(ar.maxRatio);
      world.resize?.();
    }
    hitches.worst.length = 0;
    gpu.reset();
    bench = {
      t: 0,
      all: createFrameStats(BENCH_SECONDS * 130),
      segs: BENCH_ROUTE.map(() => createFrameStats(BENCH_SECONDS * 130)),
      seg: 0,
      lockPrev,
      ratio: world.renderer.getPixelRatio(),
      canvas: `${world.renderer.domElement.width}×${world.renderer.domElement.height}`,
    };
    btn.textContent = '⏳ Đang đo…';
    btn.disabled = true;
    world.cb?.onToast?.('📏 Đang đo 60 giây. Đừng chạm màn hình nhé!');
  }

  // Wall-clock time, not the game's dt (clamped at 0.05 s a frame): a slow phone still runs 60 s.
  function beforeStep(dt, frameMs) {
    if (!bench) return;
    bench.t += Math.min(Number.isFinite(frameMs) ? frameMs : dt * 1000, 1000) / 1000;
    const pose = benchPose(bench.t);
    bench.seg = pose.seg;
    const p = world.player;
    p.x = pose.x; p.z = pose.z; p.y = 0; p.vy = 0;
    p.yaw = pose.yaw;
    p.moving = pose.id !== 'spawn';
    world.cameraYaw = pose.camYaw;
    if (pose.done) finishBench();
  }

  function afterFrame(frameMs, cpuMs) {
    hitches.frame(frameMs, cpuMs);
    const calls = info.render.calls;
    const tris = info.render.triangles;
    // A first frame or a background tab (over 1 s) stays out of the stats, but the readout still
    // repaints: a run of slow frames shows as slow, never as a blank overlay (CI e2e saw it blank).
    if (frameMs > 0 && frameMs <= 1000) {
      pushFrame(live, frameMs, cpuMs, calls, tris);
      if (bench) {
        pushFrame(bench.all, frameMs, cpuMs, calls, tris);
        pushFrame(bench.segs[bench.seg], frameMs, cpuMs, calls, tris);
      }
    }
    const now = performance.now();
    if (now - lastPaint < 250) return;
    lastPaint = now;
    const s = summarize(live);
    const v = perfVerdict(s, bar);
    const heap = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)}MB` : 'n/a';
    const ratio = world.renderer.getPixelRatio();
    text.innerHTML = '';
    const head = doc.createElement('span');
    head.className = v === 'pass' ? 'pass' : v === 'fail' ? 'fail' : '';
    head.classList.add('big');
    head.textContent = `${s.fps.toFixed(0)} fps · p95 ${s.p95.toFixed(1)} ms`;
    text.append(head, doc.createTextNode(
      `\np50 ${s.p50.toFixed(1)} · CPU ${s.cpuP50.toFixed(1)} · GPU ${gpuText(gpu.ms())} ms · tệ nhất ${(hitches.worst[0]?.bad || 0).toFixed(0)} ms · ${calls} dc\n${(tris / 1000).toFixed(0)}k tri · ×${ratio} · heap ${heap}`,
    ));
  }

  function finishBench() {
    const b = bench;
    bench = null;
    btn.textContent = `▶ Đo ${BENCH_SECONDS}s`;
    btn.disabled = false;
    const ar = world._adaptiveRes;
    if (ar && b.lockPrev && !b.lockPrev.locked) {
      world._adaptiveRes = { ...ar, locked: false };
    }
    const sum = summarize(b.all);
    const segs = BENCH_ROUTE.map((seg, i) => ({ id: seg.id, label: seg.label, sum: summarize(b.segs[i]) }));
    const device = `${deviceLine()} · ×${b.ratio} ${b.canvas} · ${orientationLabel(b.canvas)}`;
    const report = { sum, segs, device, version: VERSION, bar, verdict: perfVerdict(sum, bar), frames: Array.from(b.all.ms.subarray(0, Math.min(b.all.n, b.all.cap))) };
    const gpuMs = gpu.ms();
    const slow = slowHalf({ gapMs: sum.p50, cpuMs: sum.cpuP50, gpuMs, software: gpu.chip.software });
    report.chip = `${gpu.chip.name || 'chip không rõ'} · chip vẽ ${gpuText(gpuMs)} ms một khung · ${slow}`;
    report.worst = hitches.worst.map(hitchLine);
    report.text = [benchReportText(report), report.chip, 'khung tệ nhất:', ...report.worst.map((l) => `- ${l}`)].join('\n');
    ctl.lastReport = report;
    showCard(report);
  }

  function showCard(r) {
    const card = doc.createElement('div');
    card.id = 'perf-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Kết quả đo');
    const f = (v, d = 1) => v.toFixed(d);
    const rows = r.segs.map((s) => `<tr><td>${s.label}</td><td>${f(s.sum.fps)}</td><td>${f(s.sum.p95)}</td><td>${f(s.sum.low1Fps)}</td><td>${f(s.sum.cpuP50)}</td><td>${f(s.sum.callsAvg, 0)}</td></tr>`).join('');
    card.innerHTML = `<div class="box">
      <div class="top"><h2>📏 Kết quả đo ${BENCH_SECONDS} giây</h2>
        <span class="verdict ${r.verdict}">${r.verdict === 'pass' ? '✅ ĐẠT' : '⚠️ CHƯA ĐẠT'} mốc ${r.bar.fps} fps ổn định</span></div>
      <div class="meta">Mốc: 95% khung hình ≤ ${f(r.bar.p95Ms)} ms. p95 lần này: <b>${f(r.sum.p95)} ms</b></div>
      <div class="meta" data-chip></div>
      <table>
        <tr><th>Đoạn</th><th>fps</th><th>p95 ms</th><th>1% thấp</th><th>CPU ms</th><th>draw calls</th></tr>
        ${rows}
        <tr><th>Cả bài</th><th>${f(r.sum.fps)}</th><th>${f(r.sum.p95)}</th><th>${f(r.sum.low1Fps)}</th><th>${f(r.sum.cpuP50)}</th><th>${f(r.sum.callsAvg, 0)}</th></tr>
      </table>
      <div class="meta">Thời gian từng khung hình (ms) trong 60 giây · vạch đứt = ${f(r.bar.p95Ms, 0)} ms (mốc)</div>
      <canvas width="1200" height="112" aria-label="Biểu đồ thời gian khung hình"></canvas>
      ${r.worst.length ? `<div class="meta">Khung tệ nhất: <b>${r.worst[0]}</b> (bấm Copy để lấy đủ ${r.worst.length} khung)</div>` : ''}
      <div class="row"><span class="meta">${r.device} · ${r.version} · ${r.sum.n} khung</span>
        <button type="button" data-act="copy">📋 Copy</button><button type="button" data-act="close">✕ Đóng</button></div>
    </div>`;
    card.querySelector('[data-chip]').textContent = r.chip; // the browser's words: text, never markup
    doc.body.appendChild(card);
    drawFrames(card.querySelector('canvas'), r.frames, r.bar.p95Ms);
    card.querySelector('[data-act="close"]').onclick = () => card.remove();
    card.querySelector('[data-act="copy"]').onclick = async (e) => {
      try { await navigator.clipboard.writeText(r.text); e.target.textContent = '✅ Đã copy'; } catch { e.target.textContent = '⚠️ Không copy được'; }
    };
  }

  function destroy() {
    hitches.stop();
    gpu.stop();
    hud.remove();
    style.remove();
    doc.getElementById('perf-card')?.remove();
    if (world.perf === ctl) world.perf = null;
    world.perfHud = null;
  }

  btn.addEventListener('click', startBench);
  world.perf = ctl;
  world.perfHud = ctl;
  if (opts.autoBench) startBench();
  return ctl;
}

const gpuText = (ms) => (ms == null ? '?' : ms.toFixed(1));

/** One line of frame times over the run, with the device's bar dashed. Spikes stand out above it. */
function drawFrames(cv, frames, barMs) {
  const g = cv.getContext('2d');
  if (!g || !frames.length) return;
  const W = cv.width; const H = cv.height; const pad = 6;
  const top = Math.max(50, Math.min(120, Math.max(...frames)));
  const y = (ms) => H - pad - (Math.min(ms, top) / top) * (H - pad * 2);
  g.fillStyle = '#fffdf6';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d8cfbd'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, H - pad); g.lineTo(W, H - pad); g.stroke();
  g.setLineDash([10, 8]); g.strokeStyle = '#b3471d';
  g.beginPath(); g.moveTo(0, y(barMs)); g.lineTo(W, y(barMs)); g.stroke();
  g.setLineDash([]);
  g.strokeStyle = '#26221f'; g.lineWidth = 2; g.lineJoin = 'round';
  g.beginPath();
  // One point per pixel column: the worst frame in that column, so a single spike is never averaged away.
  const per = frames.length / W;
  for (let x = 0; x < W; x++) {
    let worst = 0;
    const a = Math.floor(x * per); const b = Math.max(a + 1, Math.floor((x + 1) * per));
    for (let i = a; i < b && i < frames.length; i++) if (frames[i] > worst) worst = frames[i];
    if (x === 0) g.moveTo(x, y(worst)); else g.lineTo(x, y(worst));
  }
  g.stroke();
  g.fillStyle = '#6b6259'; g.font = '600 20px system-ui, sans-serif';
  g.fillText(`${top.toFixed(0)}${Math.max(...frames) > top ? '+' : ''} ms`, 8, 22);
}
