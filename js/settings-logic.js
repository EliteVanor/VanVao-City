// V_78: comfort settings ("Dễ chịu"). Pure rules: what each setting may be, and the numbers other code reads.
// Saved as `comfort` (js/storage.js), so a save code carries them too. A bad saved value falls back to the default.

const pct = [100, 115, 130];

/** How a thumb steers a car, in the order of the button that changes it. */
export const STEER_MODES = ['arrows', 'wheel', 'stick'];

/** Every setting: the values it may take, the first one is the default. */
export const COMFORT = new Map(Object.entries({
  text: pct,                       // size of all words in the 3D game, %
  buttons: pct,                    // size of the thumb buttons, %
  side: ['right', 'left'],         // the hand that taps the action buttons
  shake: ['full', 'low', 'off'],   // camera shake and the speed kick of the view
  calm: [false, true],             // no police, nobody hits back, nothing hurts
  autoGas: [false, true],          // touch: the car drives by itself, the thumb only steers
  buzz: [true, false],             // phone vibration
  captions: [false, true],         // V_79: words and an arrow for sounds that matter
  festival: ['auto', 'noel', 'tet', 'off'], // V_96: the same list as FESTIVAL_CHOICES (a test compares them; the page does not load that file)
  mouse: ['normal', 'slow', 'fast'], // V_100: look speed of mouse and touchpad (world3d-look-logic.js)
  arrows: ['walk', 'look'],          // V_100: arrow keys on foot: walk, or turn the view
  quality: ['auto', 'light', 'nice'], // V_86: laptops: how much city to draw (world3d-view-logic.js)
}));

/** Settings from anything (a save, a pasted code, nothing at all). */
export function cleanSettings(raw, { reducedMotion = false } = {}) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const [key, allowed] of COMFORT) {
    const fallback = key === 'shake' && reducedMotion ? 'off' : allowed[0];
    out[key] = Object.hasOwn(src, key) && allowed.includes(src[key]) ? src[key] : fallback;
  }
  return out;
}

/** How much of a camera shake or a speed kick is left: 1, a third, or nothing. */
export const shakeMul = (s) => (s?.shake === 'off' ? 0 : s?.shake === 'low' ? 0.35 : 1);

/** Milliseconds of vibration per event. Short, so it reads as a tap and not as an alarm. */
export const BUZZ = new Map(Object.entries({ crash: 40, bite: 30, drift: 15, step: 20 }));

/**
 * Auto gas. The car goes by itself; braking wins, and letting go of the brake when the car stands keeps it
 * parked until the player steers or presses the gas. `held` is the memory between frames.
 */
export function autoGas(held, { on = false, throttle = 0, steer = 0, speed = 0 } = {}) {
  if (!on) return { throttle, held: false };
  if (throttle) return { throttle, held: throttle < 0 };
  if (held && !steer && Math.abs(speed) < 6) return { throttle: 0, held: true };
  return { throttle: 1, held: false };
}

/** Keep the screen on: in the game, no menu over it, and touched within the last minute. */
export const wantsAwake = ({ playing = false, menuOpen = false, idleS = 0 } = {}) => playing && !menuOpen && idleS < 60;
