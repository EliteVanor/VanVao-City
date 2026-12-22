// V_79: captions for the sounds that matter, for people who play without sound or cannot hear it. Pure.

export const CAPTION = { keepS: 2.6, max: 2, repeatS: 0.9 };

/** Sounds that say something about the game, how far they carry (m) and how pressing they are. */
export const SOUNDS = new Map(Object.entries({
  siren: { icon: '🚨', text: 'Còi cảnh sát', far: 90, rank: 3 },
  shot: { icon: '🔫', text: 'Tiếng súng', far: 70, rank: 4 },
  boom: { icon: '💥', text: 'Tiếng nổ', far: 160, rank: 4 },
  bite: { icon: '🎣', text: 'Cá cắn câu', far: 20, rank: 5 },
  thunder: { icon: '🌩️', text: 'Sấm', far: 1e4, rank: 1 },
  event: { icon: '🎉', text: 'Có chuyện vui', far: 1e4, rank: 2 },
}));

const ARROWS = ['⬆', '↗', '➡', '↘', '⬇', '↙', '⬅', '↖'];

/** The way to a sound, as seen on the screen: ⬆ ahead, ➡ right. `view` is where the camera looks (yaw, 0 = +z). */
export function soundArrow(dx, dz, view) {
  if (Math.hypot(dx, dz) < 3) return '';
  const ahead = dx * Math.sin(view) + dz * Math.cos(view);
  const right = -dx * Math.cos(view) + dz * Math.sin(view);
  const i = Math.round(Math.atan2(right, ahead) / (Math.PI / 4));
  return ARROWS[(i + 8) % 8];
}

/** The caption list after a new sound: the same sound renews its line, the most pressing two stay. */
export function addCaption(list, kind, arrow, now) {
  if (!SOUNDS.has(kind)) return list;
  const rest = list.filter((c) => c.kind !== kind && c.until > now);
  return [...rest, { kind, arrow, until: now + CAPTION.keepS }]
    .sort((a, b) => SOUNDS.get(b.kind).rank - SOUNDS.get(a.kind).rank)
    .slice(0, CAPTION.max);
}
