// V_93: the worst frames of a visit and what ran in them (?perf=1). Pure. js/world3d-hitch.js feeds it.

export const HITCH = { keep: 20, minMs: 8, lateMs: 34, parts: 4 };

/** A clock that splits a frame into parts. A part inside another counts for itself, not for both. */
export function createClock(now = () => performance.now()) {
  const parts = new Map();
  const open = [];
  let at = 0;
  const settle = (t) => { if (open.length) { const k = open[open.length - 1]; parts.set(k, (parts.get(k) || 0) + t - at); } at = t; };
  return {
    parts,
    reset() { parts.clear(); open.length = 0; },
    run(name, fn, self, args) {
      settle(now()); open.push(name);
      try { return fn.apply(self, args); } finally { settle(now()); open.pop(); }
    },
  };
}

/** Longest parts first, and what no part explains as 'khác'. */
export function topParts(parts, workMs, n = HITCH.parts) {
  let sum = 0;
  const rows = [...parts].map(([name, ms]) => { sum += ms; return { name, ms }; });
  if (workMs - sum > 0.5) rows.push({ name: 'khác', ms: workMs - sum });
  return rows.filter((r) => r.ms >= 0.5).sort((a, b) => b.ms - a.ms).slice(0, n);
}

/**
 * Keep the frame if it is one of the worst. A frame is as bad as our code was long; one that came late though our
 * code was short (the graphics chip, the browser, another program) counts for a third of its gap.
 */
export function keepWorst(list, f, { keep, minMs, lateMs } = HITCH) {
  const late = f.gapMs > lateMs ? f.gapMs / 3 : 0;
  const bad = Math.max(f.workMs, late);
  if (bad < minMs || (list.length >= keep && bad <= list[list.length - 1].bad)) return false;
  const row = { ...f, bad, ours: f.workMs >= late };
  let i = list.length;
  while (i > 0 && list[i - 1].bad < bad) i--;
  list.splice(i, 0, row);
  if (list.length > keep) list.pop();
  return true;
}

/** "22.4 ms · nhà gần 12.0, vẽ 6.1 · +3 hình · (57, -112)" */
export function hitchLine(r) {
  const parts = r.top.map((p) => `${p.name} ${p.ms.toFixed(1)}`).join(', ');
  const made = [[r.shapes, 'khối'], [r.pictures, 'ảnh'], [r.shaders, 'shader']].filter(([n]) => n > 0).map(([n, k]) => `+${n} ${k}`).join(' ');
  const head = r.ours ? `${r.workMs.toFixed(1)} ms` : `trễ ${r.gapMs.toFixed(0)} ms (máy bận, game ${r.workMs.toFixed(1)} ms)`;
  return [`${head} · ${parts || 'không rõ'}`, made, `(${Math.round(r.x)}, ${Math.round(r.z)}) giây ${Math.round(r.t)}`].filter(Boolean).join(' · ');
}
