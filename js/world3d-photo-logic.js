// V_107: the camera studio. Pure rules: poses, the picture's shape, the sliders, the self timer and clips.
// The runtime is world3d-photo.js (poses, pictures) and world3d-clip.js (clips).

export const STUDIO = Object.freeze({
  minDist: 2.6, maxDist: 34, // camera to you
  minHigh: -1.4, maxHigh: 5, // the point it looks at, above or below your chest
  easeS: 0.22, // into and out of a pose
  callM: 11, callMax: 4, // people who pose with you
  timers: [0, 3, 10],
  feedLong: 640, // the picture kept in the MeoGram feed (long side)
  shareLong: 1280, // the one you save or send
  clipS: 10,
  clipCountS: 3,
  clipFps: 30,
  clipSlowMs: 6, clipSlowFps: 15, // a device that copies slowly records half as often, so the game stays smooth
  clipLong: 1280,
  clipBps: 5_000_000, // 10 s stay under 7 MB
  clipSoundBps: 128_000,
});

const wave = (t, rate, by) => Math.sin(t * rate) * by;

/**
 * A pose gives angles for the bones (radians): arms, legs and head as [x, y, z], `body` as [height, x, z].
 * Arms and legs hang down at 0. x below 0 swings forward, z spreads (left below 0, right above 0).
 */
export const POSES = Object.freeze([
  { id: 'wave', icon: '👋', name: 'Vẫy tay', at: (t) => ({ armR: [0, 0, 2.45 + wave(t, 9, 0.3)], armL: [0, 0, -0.12], head: [0, 0, 0.1] }) },
  { id: 'cheer', icon: '🙌', name: 'Hoan hô', at: (t) => ({ armL: [0, 0, -2.6 + wave(t, 8, 0.16)], armR: [0, 0, 2.6 - wave(t, 8, 0.16)], head: [-0.12, 0, 0], body: [Math.abs(wave(t, 4, 0.09)), 0, 0] }) },
  { id: 'jump', icon: '🤸', name: 'Nhảy lên', at: (t) => ({ armL: [0, 0, -2.2], armR: [0, 0, 2.2], legL: [0.5, 0, -0.45], legR: [0.5, 0, 0.45], head: [-0.1, 0, 0], body: [0.75 + wave(t, 3, 0.1), 0, 0] }) },
  { id: 'hero', icon: '🦸', name: 'Siêu anh hùng', at: () => ({ armR: [-2.75, 0, 0.1], armL: [0.25, 0, -0.75], legL: [0, 0, -0.18], legR: [-0.3, 0, 0.12], head: [-0.18, 0, 0] }) },
  { id: 'dab', icon: '😎', name: 'Dab', at: () => ({ armR: [-0.35, 0, 2.05], armL: [-1.75, 0.75, 0.25], head: [0.42, 0.5, 0.18], body: [0, 0.06, 0.1], legR: [0, 0, 0.16] }) },
  { id: 'sit', icon: '🧘', name: 'Ngồi thiền', at: (t) => ({ legL: [-1.5, 0.45, -0.35], legR: [-1.5, -0.45, 0.35], armL: [-0.62, 0, -0.42], armR: [-0.62, 0, 0.42], body: [-0.62 + wave(t, 1.6, 0.02), 0, 0] }) },
  { id: 'bow', icon: '🙇', name: 'Cúi chào', at: (t) => { const k = 0.5 + 0.5 * Math.sin(t * 1.6); return { armL: [-0.5 * k, 0, -0.05], armR: [-0.5 * k, 0, 0.05], head: [0.25 * k, 0, 0], body: [0, 0.55 * k, 0] }; } },
  { id: 'kungfu', icon: '🥋', name: 'Võ meo', at: (t) => ({ armL: [-1.5, 0, 0.2], armR: [-1.15, 0, 0.55 + wave(t, 5, 0.06)], legL: [-0.55, 0, -0.28], legR: [0.45, 0, 0.28], body: [-0.1 + wave(t, 5, 0.03), 0, 0] }) },
]);

const BY_ID = new Map(POSES.map((p) => [p.id, p]));
/** A pose id from a save or a friend: a known one or null. */
export const cleanPose = (id) => (typeof id === 'string' && BY_ID.has(id) ? id : null);
export const poseOf = (id) => BY_ID.get(id) || null;

/** People near you: they wave and cheer in turn, each at their own beat. NPC arms hang from their middle, so they move up too. */
export function crowdPose(i, t) {
  const b = i * 1.7;
  if (i % 2) return { armL: { z: -2.7, y: 1.72 }, armR: { z: 2.7, y: 1.72 }, up: Math.abs(Math.sin(t * 4 + b)) * 0.12 };
  return { armL: { z: 0, y: 1.1 }, armR: { z: 2.6 + Math.sin(t * 9 + b) * 0.3, y: 1.72 }, up: 0 };
}

/** Who joins the picture: the nearest calm people on foot. Never someone on a zebra: every car would wait for them. */
export function pickCrowd(npcs, me, max = STUDIO.callMax, within = STUDIO.callM) {
  return npcs
    .filter((n) => !n.dead && !n.crossing && !n.seatedCarId && n.role !== 'sitter' && (!n.cs || !n.cs.intent || n.cs.intent === 'calm'))
    .map((n) => ({ n, d: Math.hypot(n.x - me.x, n.z - me.z) }))
    .filter((o) => o.d < within && o.d > 0.8)
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((o) => o.n);
}

const clamp = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
export const cleanDist = (v, d = 8.8) => clamp(v, STUDIO.minDist, STUDIO.maxDist, d);
export const cleanHigh = (v) => clamp(v, STUDIO.minHigh, STUDIO.maxHigh, 0);
/** Sliders run 0 to 100. Far away one step is more metres, so the near end is easy to set. */
export const distOfSlider = (s) => STUDIO.minDist * (STUDIO.maxDist / STUDIO.minDist) ** (clamp(s, 0, 100, 40) / 100);
export const sliderOfDist = (d) => Math.round((100 * Math.log(cleanDist(d) / STUDIO.minDist)) / Math.log(STUDIO.maxDist / STUDIO.minDist));

/** The picture's size: wide 16:9, or tall 9:16 for stories. */
export function shotSize(tall, long) {
  const short = Math.round((long * 9) / 16);
  return tall ? { w: short, h: long } : { w: long, h: short };
}

/** The largest part of a view of `vw` × `vh` with the picture's shape, in its middle. */
export function cropOf(vw, vh, tall) {
  const aspect = tall ? 9 / 16 : 16 / 9;
  const w = Math.min(vw, vh * aspect);
  const h = w / aspect;
  return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
}

/** Counts down in real seconds. `left` 0: take it now. */
export function stepTimer(left, dt) {
  const next = Math.max(0, left - Math.max(0, dt || 0));
  return { left: next, beep: next > 0 && Math.ceil(next) !== Math.ceil(left), fire: left > 0 && next === 0 };
}

export const CLIP_TYPES = Object.freeze([
  'video/mp4;codecs=avc1.4D401F', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm',
]);
/** V_124: with sound. AAC first: every phone and chat app plays it. Safari has it under the bare 'video/mp4'. */
export const CLIP_SOUND_TYPES = Object.freeze([
  'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4',
  'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm',
]);
/** The first kind this browser can record. mp4 first: Zalo, Messenger and TikTok take it. '' when it cannot record. */
export function pickClipType(isSupported, sound = false) {
  if (typeof isSupported !== 'function') return '';
  return (sound ? CLIP_SOUND_TYPES : CLIP_TYPES).find((t) => { try { return isSupported(t); } catch { return false; } }) || '';
}
export const clipExt = (type) => (/^video\/mp4/.test(type) ? 'mp4' : 'webm');
/** The time since the last copied frame is enough for the next one (a hair early is fine: 60 Hz has no exact 30). */
export const clipDue = (last, now, copyMs = 0) => now - last >= 1000 / (copyMs > STUDIO.clipSlowMs ? STUDIO.clipSlowFps : STUDIO.clipFps) - 4;

/** Name of a saved file: no personal data, only the city and the time. */
export function fileName(kind, ext, at = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `meowami-${kind}-${at.getFullYear()}${p(at.getMonth() + 1)}${p(at.getDate())}-${p(at.getHours())}${p(at.getMinutes())}${p(at.getSeconds())}.${ext}`;
}

export const FRAMES = Object.freeze([
  { id: 'none', icon: '⬜', name: 'Trơn' },
  { id: 'tet', icon: '🧧', name: 'Tết', say: 'Chúc Mừng Năm Mới' },
  { id: 'noel', icon: '🎄', name: 'Noel', say: 'Giáng Sinh An Lành' },
  { id: 'saigon', icon: '🛵', name: 'Sài Gòn', say: 'Sài Gòn thương' },
  { id: 'hanoi', icon: '🪷', name: 'Hà Nội', say: 'Hà Nội yêu' },
  { id: 'beach', icon: '🏖️', name: 'Biển', say: 'Đi biển thôi!' },
]);
export const cleanFrame = (id) => (FRAMES.some((f) => f.id === id) ? id : 'none');
