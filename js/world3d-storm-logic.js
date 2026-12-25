// V_79: the storm. Pure rules: when lightning strikes and where, how loud and late the thunder is, the wind.
// Drawing and sound: world3d-storm.js. When a storm comes at all: world3d-weather-logic.js.
import { ALBUM } from './world3d-album-logic.js?v=122';

export const STORM = {
  strikeS: [7, 15],   // game seconds between two strikes: never a flicker
  photoS: [3.5, 6],   // sooner while the player waits with the camera
  boltS: 0.9,         // how long a bolt can be seen; it fades
  flashS: 0.45,       // one soft swell of light per strike
  flashMul: 0.9,      // how much brighter the sky light gets at most
  mps: 343,           // speed of sound
  thunderMaxS: 2.5,
  safeM: 45,          // lightning keeps this far from the player
  wind: { x: 3.2, z: 1.3 }, // m/s on a parachute, the way the rain leans
  wave: 0.34,         // boats rock this much (0.14 in calm water)
  luck: 1.6,          // rare fish come up
};

export const CALM_WAVE = 0.14;

const span = ([a, b], rand) => a + rand() * (b - a);
export const nextStrikeIn = (photo = false, rand = Math.random) => span(photo ? STORM.photoS : STORM.strikeS, rand);

/** Tall things that catch lightning: the tops of the album's towers. */
const TOWERS = new Set(['landmark', 'bitexco', 'hai-dang', 'duc-ba', 'du-quay', 'thien-van', 'khach-san']);
const TOPS = new Map([['landmark', 78], ['bitexco', 52], ['hai-dang', 36], ['duc-ba', 26], ['du-quay', 30], ['thien-van', 16], ['khach-san', 30]]);
export const STRIKE_SPOTS = ALBUM.filter((e) => TOWERS.has(e.id)).map((e) => ({ id: e.id, x: e.at.x, y: TOPS.get(e.id), z: e.at.z }));

/**
 * Where the next bolt lands. `view` is the way the camera looks (yaw), so most strikes can be seen. A tower
 * in front of the player catches one of three; otherwise it hits open ground or water further out.
 */
export function pickStrike(at, view, rand = Math.random) {
  const ahead = (s) => {
    const dx = s.x - at.x;
    const dz = s.z - at.z;
    const d = Math.hypot(dx, dz);
    return d > STORM.safeM && d < 420 && (dx * Math.sin(view) + dz * Math.cos(view)) / d > 0.6;
  };
  const near = STRIKE_SPOTS.filter(ahead);
  if (near.length && rand() < 0.34) return near[Math.min(near.length - 1, Math.floor(rand() * near.length))];
  const a = view + (rand() - 0.5) * 0.7;
  const d = 110 + rand() * 260;
  return { id: null, x: at.x + Math.sin(a) * d, y: 0, z: at.z + Math.cos(a) * d };
}

/** Heights along a bolt (parts of the way up) that make it seen: the low half is what a street leaves of the sky. */
export const BOLT_POINTS = [0.05, 0.08, 0.12, 0.17, 0.23, 0.3, 0.38, 0.48, 0.6, 0.75];

/** Thunder after a strike `dist` metres away: how late (s) and how loud (0..1). */
export function thunder(dist) {
  const d = Math.max(0, Number.isFinite(dist) ? dist : 0);
  return { delay: Math.min(STORM.thunderMaxS, d / STORM.mps), vol: Math.max(0.25, 1 - d / 420) };
}

/** Light of a strike `t` seconds old, 0..1: up in a tenth of a second, then down once. No strobe. */
export function flashLevel(t) {
  if (!(t >= 0) || t >= STORM.flashS) return 0;
  return t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / (STORM.flashS - 0.1);
}

/** Opacity of the bolt itself. */
export const boltLevel = (t) => (t >= 0 && t < STORM.boltS ? 1 - (t / STORM.boltS) ** 2 : 0);

/** The zigzag of a bolt, from the ground (y 0) to the cloud (y 1): x offsets in parts of its height. */
export function boltPath(n = 9, rand = Math.random) {
  const out = [{ x: 0, y: 0 }];
  for (let i = 1; i <= n; i++) out.push({ x: (rand() - 0.5) * 0.16 + (i % 2 ? 0.05 : -0.05), y: i / n });
  return out;
}
