// V_86: how much of the city one device draws. Pure. One table for phones and laptops, so nobody tunes only one
// of them again: before V_86 a laptop drew about four times the pieces of a phone, at 5 million pixels.

/** Distances in metres. `half`: half the side of the box that gets sun shadows. `hz`: shadow redraws a second at most. `kitMs`: time a frame for the details of the next house. */
export const VIEWS = {
  phone: {
    detail: 75, ink: 40, people: 70, cars: 120, near: 85, drop: 140, kitMs: 1.5,
    fogScale: 0.5, fogFar: 560, far: 620, sky: 0.58, half: 55, lite: true,
  },
  // V_87: a phone that stays slow at its lowest sharpness, or the setting "Nhẹ" on a phone.
  phoneLight: {
    detail: 52, ink: 28, people: 50, cars: 85, near: 60, drop: 105, kitMs: 1,
    fogScale: 0.42, fogFar: 430, far: 480, sky: 0.45, half: 40, lite: true,
  },
  light: {
    detail: 70, ink: 45, people: 65, cars: 110, near: 75, drop: 125, kitMs: 1,
    fogScale: 0.45, fogFar: 480, far: 540, sky: 0.5, half: 40, lite: true,
  },
  smooth: {
    detail: 85, ink: 80, people: 80, cars: 140, near: 90, drop: 150, kitMs: 1,
    fogScale: 0.55, fogFar: 620, far: 690, sky: 0.65, half: 60, lite: true,
  },
  nice: {
    detail: 170, ink: 140, people: 165, cars: 240, near: 150, drop: 230, kitMs: 2,
    fogScale: 1, fogFar: 1180, far: 1850, sky: 1, half: 150, lite: false,
  },
};

/** A laptop never draws more than this many pixels a frame (a 4K screen would ask for 8 million). */
export const PIXELS = { light: 1.5e6, smooth: 2.6e6, nice: 5.2e6 };
/** V_131: and a slow one may go down to this many, whatever its screen. A 4K or very wide screen could not go down at all. */
export const FEWEST_PIXELS = 1.2e6;

/** Which view a device starts with. `quality` is the player's setting: auto, light or nice. */
export function pickView({ phone = false, quality = 'auto', learned = null } = {}) {
  if (phone) return quality === 'light' || (quality !== 'nice' && learned === 'phoneLight') ? 'phoneLight' : 'phone';
  if (quality === 'light' || quality === 'nice') return quality;
  return learned === 'light' ? 'light' : 'smooth';
}

/** Sharpness: the highest and lowest pixel ratio for a view on a screen of w × h CSS pixels. */
export function pixelRatios(id, { dpr = 1, w = 0, h = 0 } = {}) {
  const d = dpr > 0 ? dpr : 1;
  if (id === 'phone' || id === 'phoneLight') { const max = Math.min(d, 1.5); return { max, min: Math.min(max, 1) }; }
  const ratioFor = (pixels) => (w > 0 && h > 0 ? Math.floor(Math.sqrt(pixels / (w * h)) * 100) / 100 : 2);
  // V_100: down to 0.5, or a 4K screen at 100 % got nearly twice the pixels above. V_131: 0.3, or `light` did.
  const max = Math.max(0.3, Math.floor(Math.min(d, 2, ratioFor(PIXELS[id])) * 100) / 100);
  return { max, min: Math.max(0.3, Math.min(max, 0.75, ratioFor(FEWEST_PIXELS))) };
}

/** Fog for a view. It always ends before the far clip, so nothing is cut off in plain sight. */
export function fogForView(near, far, v) {
  if (v.fogScale === 1) return { near, far };
  const f = Math.min(far * v.fogScale, v.fogFar);
  return { near: Math.min(near * v.fogScale, f * 0.5), far: f };
}

/**
 * V_93: how often something that may move is brought up to date: every how many frames. Rides and lucky cats went
 * round at full pace 400 m from anybody. `quiet`: frames in which nothing in it changed. `whole`: the city batch draws all of it.
 * V_105 `seen`: the camera can see it. Its shadow may still fall into the picture, so it never stops.
 */
export const PACE = { farM: [[350, 12], [200, 4], [130, 2]], quietFrames: 30, quiet: 4, asleep: 8, unseen: 3 };
export function paceOf({ dist, quiet = 0, whole = false, asleep = false, seen = true }, p = PACE) {
  if (asleep) return p.asleep;
  for (const [m, every] of p.farM) if (dist > m) return every;
  if (whole && quiet >= p.quietFrames) return p.quiet;
  return seen ? 1 : p.unseen;
}

/** Metres from a point to a box [x0, z0, x1, z1] on the map; 0 inside. */
export const boxDistance = (b, x, z) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3]));

export const inRange = (distSq, dist) => distSq < dist * dist;

/**
 * Keep a laptop smooth. Frames stay late (under about 54 a second) for 1.5 s: when our own code is what takes the
 * time, draw less city, else draw fewer pixels. Sharpness comes back after 12 good seconds; if that made it slow
 * again it stays down for the visit. Less city never comes back by itself: buildings popping in and out look worse.
 */
export const KEEP = { lateMs: 18.5, okMs: 17.4, holdS: 1.5, upS: 12, retryS: 10, step: 0.25, workMs: 9, ignoreMs: 250, settleS: 1 };

export const createKeeper = (view, { max, min }, { fixed = false } = {}) => ({
  view, ratio: max, maxRatio: max, minRatio: min, fixed, avgMs: 16.7, workMs: 4, lateT: 0, okT: 0, sinceUp: 99, wait: 3, changed: false,
});

export function stepKeeper(s, frameMs, workMs, k = KEEP) {
  if (s.locked || !(frameMs > 0) || frameMs > k.ignoreMs) return { ...s, changed: false };
  const dt = frameMs / 1000;
  const n = { ...s, changed: false, sinceUp: s.sinceUp + dt, wait: Math.max(0, s.wait - dt) };
  n.avgMs += (frameMs - n.avgMs) * 0.08;
  n.workMs += (workMs - n.workMs) * 0.08;
  if (n.wait > 0) return n; // the first seconds and the ones after a change say nothing about the rest
  n.lateT = n.avgMs > k.lateMs ? n.lateT + dt : 0;
  n.okT = n.avgMs < k.okMs ? n.okT + dt : 0;
  if (n.lateT >= k.holdS) {
    n.lateT = 0; n.okT = 0;
    if (n.sinceUp < k.retryS) n.maxRatio = Math.max(n.minRatio, +(n.ratio - k.step).toFixed(2));
    const lessCity = !n.fixed && n.view === 'smooth';
    if (lessCity && (n.workMs > k.workMs || n.ratio <= n.minRatio)) n.view = 'light';
    else if (n.ratio > n.minRatio) n.ratio = Math.max(n.minRatio, +(n.ratio - k.step).toFixed(2));
    else return n;
    n.changed = true; n.wait = k.settleS;
  } else if (n.okT >= k.upS && n.ratio < n.maxRatio) {
    n.okT = 0; n.sinceUp = 0;
    n.ratio = Math.min(n.maxRatio, +(n.ratio + k.step).toFixed(2));
    n.changed = true; n.wait = k.settleS;
  }
  return n;
}

/**
 * V_87: seconds a phone has been late although it already draws its fewest pixels. After `PHONE_LATE_S` it draws
 * less city. A phone held at 30 a second by its battery saver (`capMs`) is not slow.
 */
export const PHONE_LATE_S = 4;
export function phoneLateT(t, res, frameMs, slowMs) {
  if (!(frameMs > 0) || frameMs > KEEP.ignoreMs) return t;
  return !res.capMs && res.ratio <= res.minRatio && res.avgMs > slowMs ? t + frameMs / 1000 : 0;
}

/** Redraw the sun's shadows now? At most every second frame and 30 times a second, but at once when the box moved. */
export function shadowDue({ frames = 0, sinceMs = 0, moved = false } = {}) {
  return moved || (frames >= 2 && sinceMs >= 30);
}
