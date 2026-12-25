// V_99: the cat choir at Notre-Dame: its carols and where it stands. Pure: no DOM, no audio, no Three.js.
// The tunes are old enough to belong to everybody (1557, 1839, 1857). The words are our own.
import { RADIO_STATIONS } from './songs.js?v=118';

const [C, F, G] = [[60, 64, 67], [57, 60, 65], [59, 62, 67]];
const ROOT = new Map([[C, 48], [F, 41], [G, 43]]);
/** Eight bars of eight notes: the tune, and one chord a bar (the bass walks on its root and fifth). */
const tune = (melody, chords) => ({
  melody: melody.flat(),
  chords,
  bass: chords.flatMap((c) => [ROOT.get(c), 0, 0, 0, ROOT.get(c) + 7, 0, 0, 0]),
  leadWave: 'triangle', leadVol: 0.2, bassWave: 'sine', bassVol: 0.22, bassDur: 2.4, chillFeel: true,
});
const TUNES = {
  'noel-chuong': tune([
    [76, 0, 76, 0, 76, 0, 0, 0], [76, 0, 76, 0, 76, 0, 0, 0], [76, 0, 79, 0, 72, 0, 0, 74], [76, 0, 0, 0, 0, 0, 0, 0],
    [77, 0, 77, 0, 77, 0, 0, 77], [77, 0, 76, 0, 76, 0, 76, 76], [79, 0, 79, 0, 77, 0, 74, 0], [72, 0, 0, 0, 0, 0, 0, 0],
  ], [C, C, C, C, F, C, G, C]),
  'noel-den': tune([
    [79, 0, 0, 77, 76, 0, 74, 0], [72, 0, 74, 0, 76, 0, 72, 0], [74, 76, 77, 74, 76, 0, 0, 74], [72, 0, 71, 0, 72, 0, 0, 0],
    [79, 0, 0, 77, 76, 0, 74, 0], [72, 0, 74, 0, 76, 0, 72, 0], [81, 81, 81, 81, 79, 0, 0, 77], [76, 0, 74, 0, 72, 0, 0, 0],
  ], [C, C, G, C, C, C, F, C]),
  'noel-vui': tune([
    [84, 0, 0, 0, 83, 0, 0, 81], [79, 0, 0, 0, 0, 0, 77, 0], [76, 0, 0, 0, 74, 0, 0, 0], [72, 0, 0, 0, 0, 0, 79, 0],
    [81, 0, 0, 0, 0, 0, 81, 0], [83, 0, 0, 0, 0, 0, 83, 0], [84, 0, 0, 0, 0, 0, 0, 0], [76, 0, 74, 0, 72, 0, 0, 0], // the last bar is the cats' own
  ], [C, C, G, C, F, G, C, C]),
};
// audio.startKaraoke looks a song up in this table. The radio only plays its own stations by name, so it never meets these.
Object.assign(RADIO_STATIONS, TUNES);

/** One line of words per bar, like the karaoke songs. */
export const CAROLS = [
  { id: 'noel-vui', emoji: '🕯️', name: 'Phố Vui Đêm Nay', words: ['Vui lên phố ơi', 'Đêm nay an lành', 'Sao trên cao sáng', 'Soi đường về nhà', 'Ai còn đang đi xa', 'Nhớ gọi cho má nha', 'Mâm cơm đợi sẵn', 'Meo, meo, meo'] },
  { id: 'noel-chuong', emoji: '🔔', name: 'Leng Keng Đầu Hẻm', words: ['Leng keng leng, chuông reo rồi', 'Leng keng leng, phố lên đèn', 'Ông già Noel chạy xe ôm', 'Hú u ù!', 'Quà đầy thùng, bạt che kín', 'Mưa bay bay, mặc áo mưa vào', 'Rẽ vô hẻm nhà ai đó', 'Meo!'] },
  { id: 'noel-den', emoji: '🌟', name: 'Treo Đèn Khắp Hẻm', words: ['Treo đèn lên khắp con hẻm', 'Fa la la la, la la la la', 'Bắc thang coi chừng té nha', 'Fa la la la, la la la', 'Ai đem bánh bông lan tới', 'Fa la la la, la la la la', 'Cắt chia đều cho cả xóm', 'Fa la la, la la la!'] },
];

/** Three groups of three cats, one for each lane of notes, in front of the left door. The conductor faces them. */
export const CHOIR = {
  x: 133.6, z: 411, apart: 2.7, r: 1.15,
  stand: { x: 133.6, z: 416, reach: 2.6 }, leaveM: 3.6,
  seeM: 70,
};
export const CHOIR_SOLIDS = [-1, 0, 1].map((i) => ({ x: CHOIR.x + i * CHOIR.apart, z: CHOIR.z, r: CHOIR.r }));

/** V_113: the people on the square (world3d-strollers.js). Nobody stands between the choir and the conductor's camera. */
export const NOEL_CROWD = {
  n: { laptop: 14, phone: 8 }, floor: 0.17, seeM: 95, box: [127.4, 152.6, 412.6, 429.8],
  spots: [
    [140, 414.8], [134.6, 420.6], [145, 416.6], [150.6, 415.8], [151, 419.4], [143.2, 428.2], [134, 429], [128.6, 428.6], [151.6, 429], [128.4, 418.6], [140, 425], [148.6, 413.2], [137.2, 423.4], [130.6, 420.6],
  ],
  solids: [{ x: 140, z: 420, r: 2.5 }, { x: 131, z: 418.6, r: 0.8 }, { x: 147.6, z: 424.4, r: 3 }],
  seats: [[129.2, 413.6], [128.6, 415], [129, 416.4], [138.2, 413.6], [138.8, 414.9], [138.4, 416.2]].map(([x, z]) => ({ x, z })),
};

/** How a group stands `t` seconds after its note: up on its toes for a moment, or a small flinch when nobody was meant to sing. */
export function choirPose(t, stray, calm) {
  if (calm || !(t >= 0) || t > 0.45) return { up: 0, tall: 1 };
  const k = Math.sin((t / 0.45) * Math.PI);
  return stray ? { up: 0, tall: 1 - 0.08 * k } : { up: 0.28 * k, tall: 1 + 0.08 * k };
}

/**
 * Where the camera hangs so performers this wide show above the music panel: { away, y, down }. `free` is the part of
 * the screen's height above the panel. A narrow screen needs distance, and the camera climbs with it. `tall` (V_112): so does a low one, where the panel leaves a strip.
 */
export function panelView({ aspect, fov, free }, { wide, tall = 0, least = 8.5, high = 5.1, middle = 1.2 }) {
  const half = Math.tan((fov * Math.PI) / 360);
  const strip = Math.max(tall ? 0.15 : 0.3, free);
  const away = Math.max(least, wide / (half * aspect), tall / (2 * half * strip));
  const y = high + Math.max(0, away - least) * 0.25;
  const up = 1 - Math.min(0.9, strip) * 1.1; // their middle sits a bit under the middle of the free part
  return { away, y, down: Math.atan2(y - middle, away) + Math.atan(up * half) };
}
/** All nine cats, over the conductor's head and over the paper cave. */
export const choirView = (screen) => panelView(screen, { wide: CHOIR.apart + 1.5, tall: 3.2 });
