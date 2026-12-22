// V_78: game controllers. `readPad(pad, prev)` turns the browser's raw buttons (standard layout: Xbox names
// here, a PlayStation pad has the same places) into what the game asks for. Pure: no DOM, no Three.js.

export const PAD = { dead: 0.15, trigger: 0.12, lookPxPerS: 620, sprintAt: 0.92 };

/** Standard layout, https://w3c.github.io/gamepad/#remapping */
const BTN = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];

const num = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);

/** A stick with a round dead zone: nothing inside it, then from 0 up to 1 without a jump. */
export function stick(x, y, dead = PAD.dead) {
  const sx = num(x);
  const sy = num(y);
  const mag = Math.hypot(sx, sy);
  if (mag <= dead) return { x: 0, y: 0, mag: 0 };
  const out = Math.min(1, (mag - dead) / (1 - dead));
  return { x: (sx / mag) * out, y: (sy / mag) * out, mag: out };
}

const analog = (b) => { const v = num(b?.value ?? 0); return v > PAD.trigger ? v : b?.pressed && !v ? 1 : 0; };

/**
 * One frame of the pad: `held` (a Set of button names down now), `pressed` (went down this frame), `move`
 * and `look` sticks (y grows downward), `gas` and `brake` 0..1. `active` is true when the player touched it.
 */
export function readPad(pad, prev = null) {
  const buttons = pad?.buttons || [];
  const axes = pad?.axes || [];
  const held = new Set();
  BTN.forEach((name, i) => {
    const b = buttons[i];
    if (b && (name === 'lt' || name === 'rt' ? analog(b) > 0 : b.pressed)) held.add(name);
  });
  const pressed = new Set([...held].filter((n) => !prev?.held?.has(n)));
  const move = stick(axes[0], axes[1]);
  const look = stick(axes[2], axes[3]);
  return {
    move, look, held, pressed,
    gas: analog(buttons[7]),
    brake: analog(buttons[6]),
    active: held.size > 0 || move.mag > 0 || look.mag > 0,
  };
}

/** The first pad that is really a pad (some keyboards and mice report an empty one). */
export function pickPad(list) {
  let any = null;
  for (const p of list || []) {
    if (!p?.connected || (p.axes?.length || 0) < 2 || (p.buttons?.length || 0) < 10) continue;
    if (p.mapping === 'standard') return p;
    any ||= p;
  }
  return any;
}

/**
 * What the pad asks of the world, in the same words as the keyboard and the thumbs (`_readInput`).
 * On foot the stick walks. In a car it steers and the triggers are the pedals; in the air LB and RB sink and climb.
 */
export function padInput(p, vehicle = null) {
  const none = { forward: 0, right: 0, climb: 0, sprint: false, dive: false, jump: false, nitro: false, drift: false };
  if (!p) return none;
  const h = p.held;
  if (!vehicle) {
    return { ...none, forward: -p.move.y, right: p.move.x, sprint: p.move.mag >= PAD.sprintAt || h.has('ls'), dive: h.has('lb'), jump: h.has('a') };
  }
  const air = vehicle === 'heli' || vehicle === 'plane';
  return {
    ...none, forward: p.gas - p.brake, right: p.move.x,
    climb: air ? (h.has('rb') ? 1 : 0) - (h.has('lb') ? 1 : 0) : 0,
    nitro: air ? h.has('a') : h.has('rb'),
    drift: !air && h.has('a'),
  };
}

/** Next thing to focus from `from` in a direction, among boxes { left, top, width, height }. Index or -1. */
export function nextFocus(boxes, from, dir) {
  const mid = (b) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });
  if (!boxes.length) return -1;
  if (!(from >= 0) || !boxes[from]) return 0;
  const a = mid(boxes[from]);
  const vertical = dir === 'up' || dir === 'down';
  const sign = dir === 'down' || dir === 'right' ? 1 : -1;
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((b, i) => {
    if (i === from) return;
    const m = mid(b);
    const along = (vertical ? m.y - a.y : m.x - a.x) * sign;
    const across = Math.abs(vertical ? m.x - a.x : m.y - a.y);
    if (along < 4) return;
    const score = along + across * (vertical ? 0.6 : 3);
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

/** Prompts are written for the keyboard; the same sentence with the pad's button names. */
export function padWords(text) {
  return String(text)
    .replace(/Space: Bay lên/g, 'RB: Bay lên').replace(/Shift: Hạ xuống/g, 'LB: Hạ xuống').replace(/Giữ Shift để hạ/g, 'Giữ LB để hạ')
    .replace(/\bShift\b/g, 'RB').replace(/\bF \/ Space\b/g, 'A').replace(/\bSpace\b/g, 'A').replace(/\bWASD\b/g, 'Cần trái')
    .replace(/Kéo chuột/g, 'Đẩy cần phải').replace(/\bF\b/g, 'X').replace(/\bG\b/g, 'B').replace(/\(P\)/g, '(Start)').replace(/\bC: Camera/g, 'Back: Camera');
}
