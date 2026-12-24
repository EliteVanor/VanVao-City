// V_100: the hand on a laptop: mouse, touchpad and what a shot does to the view. Pure: no DOM, no Three.js.

/** Look speed for mouse and touchpad (the setting `mouse`). */
const SPEED = new Map([['slow', 0.6], ['normal', 1], ['fast', 1.7]]);
export const lookSpeed = (s) => SPEED.get(s?.mouse) ?? 1;

/** Through a scope the picture is bigger, so the same move of the hand turns less. */
export const scopeLook = (fov, base) => (fov > 0 && base > fov ? Math.max(0.06, fov / base) : 1);

/**
 * One mouse move while the pointer is locked. The first one after the lock carries the jump to the middle of the
 * screen, and some browsers report a lone wild one now and then: both are dropped. A quick turn on a slow laptop
 * also makes big moves, but they come in a row. Answers in `st.dx`, `st.dy`.
 */
export const LOCK = { wild: 300, times: 4, plus: 60 };
export const lockStart = () => ({ fresh: true, last: 0, wx: 0, wy: 0, dx: 0, dy: 0 });
export function lockMove(st, dx, dy, r = LOCK) {
  const x = Number.isFinite(dx) ? dx : 0;
  const y = Number.isFinite(dy) ? dy : 0;
  const size = Math.max(Math.abs(x), Math.abs(y));
  const wild = size > r.wild;
  // V_102: the browser puts the pointer back to the middle and sends the same jump there and back, more than once.
  // A hand never repeats a wild move to the pixel.
  const echo = wild && Math.abs(x) === st.wx && Math.abs(y) === st.wy;
  const drop = st.fresh || echo || (wild && size > st.last * r.times + r.plus);
  if (drop && wild) { st.wx = Math.abs(x); st.wy = Math.abs(y); }
  if (!echo) st.last = st.fresh ? 0 : size; // a second wild one in a row, of another size, is a real move
  st.fresh = false;
  st.dx = drop ? 0 : x;
  st.dy = drop ? 0 : y;
  return st;
}

// ---------- wheel and touchpad ----------
export const WHEEL = {
  gapS: 0.2,      // a pause this long ends a gesture (the touchpad keeps sending after the fingers left)
  minPx: 4,       // travel before the first direction counts
  perPx: 0.0034,  // zoom steps per pixel of two-finger scroll
  perPinch: 0.06, // and per unit of a pinch
  maxPerS: 8,     // zoom steps a second at most
  stepPx: 80,     // pixels for one whole step (scope, photo)
  stepGapS: 0.09,
  turn: 0.35,     // two fingers sideways turn the view like a drag of this share
};
const MAC_NOTCH = 4.000244140625;

/** A wheel with notches, or fingers on glass? Browsers do not say, but their numbers differ. */
export function isNotched({ deltaY = 0, deltaMode = 0, wheelDeltaY }) {
  if (deltaMode) return true;
  const d = Math.abs(deltaY);
  if (d >= MAC_NOTCH && Math.abs(d / MAC_NOTCH - Math.round(d / MAC_NOTCH)) < 1e-6) return true;
  if (!wheelDeltaY) return d >= 90;
  if (Math.abs(wheelDeltaY + 3 * deltaY) <= 0.5) return false; // how Chrome and Safari report fingers
  return d >= 90 || (d >= 30 && wheelDeltaY % 120 === 0);
}

export const wheelStart = () => ({ at: -9, axis: '', px: 0, py: 0, acc: 0, stepAt: -9, held: false, kind: '', zoom: 0, step: 0, turn: 0 });

/**
 * One wheel event at `t` seconds. Answers in `st`: `zoom` in steps of the old wheel (over 0 = back), `step` -1, 0 or 1
 * for things that move in whole steps, `turn` in pixels of a drag. `st.held` (set by the caller) ends the gesture:
 * the rest of it does nothing, so a flick stops at first person instead of falling through it.
 */
export function stepWheel(st, e, t, r = WHEEL) {
  st.zoom = 0; st.step = 0; st.turn = 0;
  const dy = Number.isFinite(e.deltaY) ? e.deltaY : 0;
  const dx = Number.isFinite(e.deltaX) ? e.deltaX : 0;
  if (isNotched(e)) {
    st.kind = 'wheel'; st.at = t; st.held = false; st.axis = '';
    if (!dy) return st;
    const px = Math.abs(dy) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1);
    st.step = Math.sign(dy);
    st.zoom = st.step * Math.max(0.5, Math.min(2, px / 100));
    return st;
  }
  const gap = t - st.at;
  st.at = t;
  if (gap > r.gapS || st.kind === 'wheel') { st.axis = ''; st.px = 0; st.py = 0; st.acc = 0; st.held = false; }
  st.kind = e.ctrlKey ? 'pinch' : 'pad';
  if (st.held) return st;
  if (e.ctrlKey) st.axis = 'y';
  if (!st.axis) {
    st.px += dx; st.py += dy;
    if (Math.max(Math.abs(st.px), Math.abs(st.py)) < r.minPx) return st;
    st.axis = Math.abs(st.px) > Math.abs(st.py) * 1.2 ? 'x' : 'y'; // one direction a gesture: a zoom never wobbles the view
  }
  if (st.axis === 'x') { st.turn = dx * r.turn; return st; }
  const want = dy * (e.ctrlKey ? r.perPinch : r.perPx);
  const most = r.maxPerS * Math.min(0.1, Math.max(0.008, gap));
  st.zoom = Math.max(-most, Math.min(most, want));
  st.acc += e.ctrlKey ? dy * 8 : dy;
  if (Math.abs(st.acc) >= r.stepPx && t - st.stepAt >= r.stepGapS) { st.step = Math.sign(st.acc); st.acc = 0; st.stepAt = t; }
  return st;
}

// ---------- a shot ----------
/** The kick of a shot: the picture jumps up and settles, the crosshair opens. The aim itself never moves. */
export const KICK = { perShake: 0.05, max: 0.03, back: 13, openPx: 18 };
export const addKick = (kick, shake, r = KICK) => Math.min(r.max, kick + Math.max(0, shake || 0) * r.perShake);
export const stepKick = (kick, dt, r = KICK) => { const k = kick * Math.exp(-r.back * Math.max(0, dt)); return k < 0.0002 ? 0 : k; };
/** Whole pixels the crosshair opens. */
export const kickOpen = (kick, r = KICK) => Math.round((kick / r.max) * r.openPx);

/** Target help on a controller only: the view turns slower while the crosshair is on somebody. */
export const PAD_HELP = 0.55;
export const padHelp = (onTarget) => (onTarget ? PAD_HELP : 1);
