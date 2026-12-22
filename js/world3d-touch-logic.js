// V_40: the touch finger router, pure (no DOM). Every finger is tracked by its own id from the moment
// it lands until it lifts, the way mobile shooters and Apple's game-controls guidance do it:
//   - a finger on the 3D view looks at once;
//   - a finger on a HUD button or panel (tap buttons, the attack and jump holds marked data-look, the
//     hotbar, the status rows) becomes a look finger once it slides TOUCH_RULES.adoptPx. A hold
//     button keeps holding (fire while you aim, as CoD's "fire button allows rotation"), a tap button
//     loses its tap. Car pedals, nitro, drift and climb keep their finger: a thumb rolling on the gas
//     must not swing the camera;
//   - the newest look finger owns the camera. An older one takes over again when it lifts, from where
//     it is now (no jump). So a stale or forgotten finger can never block the view;
//   - two fingers that both landed on the view, with no stick finger down, pinch to zoom.
// The runtime (world3d.js) feeds it window pointer events in the capture phase, so controls that stop
// propagation still report their fingers here.

export const TOUCH_RULES = {
  adoptPx: 10, // slide distance that turns a button finger into a look finger (Android touch slop is about 8 dp)
  pinchStepPx: 24, // change in finger spread for one zoom step
  sensMin: 0.4,
  sensMax: 2.5,
  sensDefault: 1,
};

/** The play HUD: a finger landing here (and not on a control that owns it) can become a look finger. */
export const TOUCH_PLAY_SURFACE = '#w3d-touch, #w3d-hotbar-wrap, #w3d-status, .w3d-bottom-center, .w3d-top-left, .w3d-corner, .w3d-banners, .w3d-minimap-wrap';

/** Roles a finger can land with. `look` and `pending` are the router's own states. */
export const LAND_ROLES = ['canvas', 'surface', 'tap', 'hold', 'stick', 'ignore'];

export function createFingerRouter() {
  return { fingers: new Map(), order: 0, pinch: null };
}

/**
 * A finger lands. `role` comes from what it landed on (see classifyTouchTarget). The stick takes one
 * finger: a finger in the stick zone or area while the joystick already holds a thumb (`stickFree`
 * false, read from the joystick itself) lands as `fallback` ('canvas' on the view, 'surface' on the
 * zone), so it can still look.
 */
export function fingerLand(router, { id, x, y, role, fallback = 'surface', stickFree = true }) {
  let r = LAND_ROLES.includes(role) ? role : 'ignore';
  if (r === 'stick' && !stickFree) r = fallback === 'canvas' ? 'canvas' : 'surface';
  const f = { id, role: r, sx: x, sy: y, x, y, look: r === 'canvas', seq: ++router.order, lookSeq: 0 };
  if (f.look) f.lookSeq = f.seq;
  router.fingers.set(id, f);
  router.pinch = pinchPair(router);
  return { look: f.look };
}

/**
 * A finger moves. Returns what the camera should do:
 * { dx, dy } to turn (only from the owner), `zoom` (-1, 0 or 1) while pinching, and `adopted` when this
 * move just turned a button finger into a look finger (the runtime cancels its tap).
 */
export function fingerMove(router, { id, x, y }) {
  const out = { dx: 0, dy: 0, zoom: 0, adopted: false };
  const f = router.fingers.get(id);
  if (!f) return out;
  const px = f.x;
  const py = f.y;
  f.x = x;
  f.y = y;
  if (!f.look) {
    if (f.role === 'stick' || f.role === 'ignore') return out;
    if (Math.abs(x - f.sx) + Math.abs(y - f.sy) < TOUCH_RULES.adoptPx) return out;
    f.look = true;
    f.lookSeq = ++router.order;
    out.adopted = true;
    return out; // the adopting move itself does not turn the view (no jump by the slop distance)
  }
  if (router.pinch) {
    const d = pinchDist(router);
    const delta = d - router.pinch.d;
    if (Math.abs(delta) >= TOUCH_RULES.pinchStepPx) {
      router.pinch.d = d;
      out.zoom = delta > 0 ? -1 : 1; // spread = zoom in (closer)
    }
    return out;
  }
  if (lookOwner(router) !== f) return out;
  out.dx = x - px;
  out.dy = y - py;
  return out;
}

/** A finger lifts or is cancelled. Returns { wasLook, wasTap } so the runtime knows if a tap may fire. */
export function fingerLift(router, id) {
  const f = router.fingers.get(id);
  if (!f) return { wasLook: false, wasTap: false };
  router.fingers.delete(id);
  router.pinch = pinchPair(router);
  return { wasLook: f.look, wasTap: !f.look && f.role === 'tap' };
}

/** Drop every finger (no finger is on the glass any more, the page lost focus, the world closed). */
export function fingerClear(router) {
  router.fingers.clear();
  router.pinch = null;
}

/** The look finger that turns the camera: the one that became a look finger last. */
export function lookOwner(router) {
  let best = null;
  for (const f of router.fingers.values()) if (f.look && (!best || f.lookSeq > best.lookSeq)) best = f;
  return best;
}

export function isLookFinger(router, id) {
  return Boolean(router.fingers.get(id)?.look);
}

export function lookFingerCount(router) {
  let n = 0;
  for (const f of router.fingers.values()) if (f.look) n++;
  return n;
}

function pinchPair(router) {
  const canvas = [];
  for (const f of router.fingers.values()) {
    if (f.role === 'stick') return null; // a thumb on the stick plus a finger on the view is a look, never a pinch
    if (f.role === 'canvas' && f.look) canvas.push(f);
  }
  if (canvas.length !== 2) return null;
  return { a: canvas[0].id, b: canvas[1].id, d: Math.hypot(canvas[0].x - canvas[1].x, canvas[0].y - canvas[1].y) };
}

function pinchDist(router) {
  const a = router.fingers.get(router.pinch.a);
  const b = router.fingers.get(router.pinch.b);
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : router.pinch.d;
}

/**
 * What a finger landed on, from a few facts about the element (so tests need no DOM):
 * `canvas` the 3D view, `stick` the joystick zone or the stick area of the view (inStickArea), `owned` a control that keeps its finger
 * (wheel, steering stick, pedals and other holds without data-look), `hold` a hold button that also aims (attack, jump), `tap` any other button, `surface` the rest of the play HUD,
 * and `ignore` menus, the phone and dialogs (they scroll and take taps as usual).
 */
export function classifyTouchTarget({ canvas = false, stick = false, owned = false, hold = false, button = false, surface = false } = {}) {
  if (canvas) return stick ? 'stick' : 'canvas';
  if (!surface) return 'ignore';
  if (stick) return 'stick';
  if (owned) return 'ignore';
  if (hold) return 'hold';
  if (button) return 'tap';
  return 'surface';
}

/** Look sensitivity from settings: a finite number clamped to the slider range, else the default. */
export function cleanLookSens(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return TOUCH_RULES.sensDefault;
  return Math.min(TOUCH_RULES.sensMax, Math.max(TOUCH_RULES.sensMin, n));
}

/**
 * The stick area (Apple's WWDC26 guidance, PUBG, CoD: the whole left half moves you): a finger that
 * lands on the 3D view in the left half of the screen, or left of the joystick zone's right edge if
 * that is wider, runs the joystick. A thumb that misses the drawn zone still moves the player and
 * never steals the look. `zoneRight` is 0 when there is no joystick (cars).
 */
export function inStickArea({ x: px, zoneRight = 0, viewW = 0, side = 'right' }) {
  const x = side === 'left' ? viewW - px : px; // V_78: left-handed: the same rule, mirrored
  return zoneRight > 0 && Number.isFinite(x) && x < Math.max(zoneRight, viewW * 0.5);
}

/**
 * V_72: fingers the page still counts although they left the glass. iOS sometimes ends a finger with
 * no pointerup or pointercancel (a system gesture took it, an alert opened). While another finger
 * stayed down, a stick, button or view held by the lost one froze. The touch events' own list says
 * how many fingers are really there: when we count more, the ones farthest from any real finger are
 * the lost ones. `tracked` is [{ id, x, y }] at their last known spots, `touches` [{ x, y }].
 */
export function ghostFingers(tracked, touches) {
  const extra = tracked.length - touches.length;
  if (extra <= 0) return [];
  const free = [...touches];
  const pairs = [];
  for (const f of tracked) for (const t of free) pairs.push({ f, t, d: (f.x - t.x) ** 2 + (f.y - t.y) ** 2 });
  pairs.sort((a, b) => a.d - b.d);
  const seen = new Set();
  const used = new Set();
  for (const { f, t } of pairs) {
    if (seen.has(f) || used.has(t)) continue;
    seen.add(f);
    used.add(t);
  }
  return tracked.filter((f) => !seen.has(f)).map((f) => f.id);
}
