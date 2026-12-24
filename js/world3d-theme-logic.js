// V_110: one photo theme a week, the same for everyone, from the date alone. Pure rules: no DOM, no storage.
// A theme is a list of parts (a place, a pose, a frame, the hour ...), and every part is something a player can do at
// once: no luck, no waiting. (People and cars in the picture were tried: at these places there is one of them, or none.) The words come from the parts, so they cannot say anything else than the rule.
import { albumEntry } from './world3d-album-logic.js?v=113';
import { festivalOn } from './world3d-festival-logic.js?v=113';
import { FRAMES, poseOf } from './world3d-photo-logic.js?v=113';

export const THEME = { cash: 500, stepA: 5 };

/** `season`: only while that festival is on, and then before all the others. */
export const THEMES = [
  { id: 'nhay-rua', icon: '🤸', name: 'Rùa ơi, nhảy nè', place: 'rua', pose: 'jump' },
  { id: 'hoi-cho', icon: '🛵', name: 'Chào bà con đi chợ', place: 'ben-thanh', pose: 'wave', frame: 'saigon' },
  { id: 'thi-dau', icon: '🙇', name: 'Lạy thầy cho con đậu', place: 'khue-van', pose: 'bow' },
  { id: 'sieu-anh-hung', icon: '🦸', name: 'Siêu nhân cầu Vàng', place: 'cau-vang', pose: 'hero' },
  { id: 'san-nhay', icon: '🌃', name: 'Sàn nhảy Sài Gòn', place: 'landmark', pose: 'dab', time: 'night' },
  { id: 'thien', icon: '🧘', name: 'Thiền giữa phố cổ', place: 'chua-cau', pose: 'sit' },
  { id: 'hoang-hon', icon: '🌅', name: 'Hoan hô mặt trời lặn', place: 'du-quay', pose: 'cheer', time: 'sunset' },
  { id: 'dan-choi', icon: '🚗', name: 'Dân chơi có xe', place: 'bitexco', driving: true },
  { id: 'vo-duong', icon: '🥋', name: 'Võ đường cung đình', place: 'ngo-mon', pose: 'kungfu' },
  { id: 'buu-thiep', icon: '🪷', name: 'Bưu thiếp Hà Nội', place: 'mot-cot', frame: 'hanoi', tall: true },
  { id: 'mua-pho', icon: '🌧️', name: 'Mưa trên phố', place: 'landmark', weather: 'rain' },
  { id: 'bien-goi', icon: '🏖️', name: 'Biển gọi', place: 'hai-dang', frame: 'beach' },
  { id: 'mau-anh', icon: '🏨', name: 'Mẫu ảnh khách sạn', place: 'khach-san', pose: 'dab', tall: true },
  { id: 'noel-doc', icon: '🎄', name: 'Thiệp Noel', place: 'duc-ba', frame: 'noel', tall: true, season: 'noel' },
  { id: 'noel-dem', icon: '⭐', name: 'Đêm Noel rộn ràng', place: 'duc-ba', pose: 'cheer', time: 'night', season: 'noel' },
  { id: 'tet-pho-hoa', icon: '🌼', name: 'Du xuân phố hoa', place: 'bitexco', frame: 'tet', tall: true, season: 'tet' },
  { id: 'tet-lay', icon: '🙇', name: 'Con chúc ông bà', place: 'khue-van', pose: 'bow', frame: 'tet', season: 'tet' },
  { id: 'tet-giao-thua', icon: '🎆', name: 'Đêm giao thừa', place: 'landmark', pose: 'cheer', time: 'night', season: 'tet' },
  { id: 'tet-cho', icon: '🧧', name: 'Phiên chợ cuối năm', place: 'ben-thanh', pose: 'wave', frame: 'tet', season: 'tet' },
];

const TIMES = new Map([['day', 'ban ngày'], ['sunset', 'lúc hoàng hôn'], ['night', 'ban đêm']]);
const WEATHER = new Map([['rain', 'trời đang mưa'], ['petals', 'hoa đang rơi'], ['storm', 'trời bão']]);
const frameName = (id) => FRAMES.find((f) => f.id === id).name;

/** What a theme asks for: [{ key, text, ok(shot) }]. `shot` is the album's shot plus how you stand in it. */
export function partsOf(t) {
  const out = [];
  const add = (key, text, ok) => out.push({ key, text, ok });
  const at = albumEntry(t.place);
  add('place', at.name, (s) => { const q = s.see(at.at, at.r); return Boolean(q) && q.dist <= at.far; });
  if (t.pose) add('pose', `dáng ${poseOf(t.pose).name}`, (s) => s.pose === t.pose);
  if (t.driving) add('driving', 'ngồi trong xe', (s) => Boolean(s.driving));
  if (t.time) add('time', TIMES.get(t.time), (s) => s.time === t.time);
  if (t.weather) add('weather', WEATHER.get(t.weather), (s) => s.weather === t.weather);
  if (t.frame) add('frame', `khung ${frameName(t.frame)}`, (s) => s.frame === t.frame);
  if (t.tall) add('tall', 'ảnh dọc', (s) => Boolean(s.tall));
  return out;
}

/** "Tháp Rùa • dáng Nhảy lên" */
export const themeText = (t) => partsOf(t).map((p) => p.text).join(' • ');

/** How a shot does. `missing`: the words of what is not there yet. From a room nothing outside counts. */
export function themeLook(t, shot) {
  const parts = partsOf(t);
  const missing = shot.indoors ? parts : parts.filter((p) => !p.ok(shot));
  return { ok: missing.length === 0, atPlace: !missing.some((p) => p.key === 'place'), missing: missing.map((p) => p.text) };
}

/** The Thursday of a week (weekNumber of world3d-week-logic.js): it says which festival the week belongs to. */
export function thursdayOf(week) {
  const d = new Date(week * 7 * 864e5); // 1970-01-01, day 0, was a Thursday
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12);
}

const pick = (list, i) => list[((i % list.length) + list.length) % list.length];

/** The theme of a week. The list is walked through before one comes back. */
export function themeOf(week) {
  const fest = festivalOn(thursdayOf(week))?.id;
  const own = THEMES.filter((t) => t.season && t.season === fest);
  if (own.length) return pick(own, week);
  const all = THEMES.filter((t) => !t.season);
  return pick(all, week * (all.length % THEME.stepA ? THEME.stepA : 1));
}

/** The save: when this week's theme was taken, or 0. An older week, or junk, starts new. */
export function cleanTheme(saved, week) {
  const at = saved && typeof saved === 'object' && saved.week === week ? saved.at : 0;
  return { week, at: typeof at === 'number' && Number.isFinite(at) && at > 0 ? at : 0 };
}
