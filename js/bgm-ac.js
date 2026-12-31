// Original Animal Crossing-inspired cozy synthesized BGM & procedural nature ambience.
// Pure WebAudio synthesis only: zero external audio files, zero copyrighted melodies, zero voices.

export const AC_MOODS = ['day', 'sunset', 'night', 'rain'];

export function midiToFreq(n) {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return 440 * 2 ** ((n - 69) / 12);
}

export function resolveAcMood({ timeMode, weather } = {}) {
  if (weather === 'rain' || weather === 'storm') return 'rain';
  if (timeMode === 'night') return 'night';
  if (timeMode === 'sunset') return 'sunset';
  return 'day';
}

// V_67: Regional musical motifs (pure WebAudio synthesis; zero external assets).
// Mapped to all 16 districts using pentatonic/major/lydian/dorian scales & cozy instruments.
const REGION_MUSIC_RAW = {
  'trung-tam':    { group: 'metro',   instrument: 'rhodes',  scale: [72, 74, 76, 79, 83], chime: [72, 76, 79] },
  'khu-bu-sap':   { group: 'pastel',  instrument: 'celesta', scale: [74, 76, 78, 81, 83], chime: [74, 78, 81] },
  'pho-dem':      { group: 'lantern', instrument: 'guitar',  scale: [69, 72, 74, 76, 79], chime: [69, 72, 76] },
  'san-bay':      { group: 'aero',    instrument: 'rhodes',  scale: [72, 74, 79, 81, 84], chime: [72, 79, 84] },
  'san-dua':      { group: 'race',    instrument: 'marimba', scale: [67, 71, 74, 76, 79], chime: [67, 74, 79] },
  'doi-hoang-hon':{ group: 'sunset',  instrument: 'celesta', scale: [70, 74, 77, 79, 82], chime: [70, 74, 79] },
  'bai-bien':     { group: 'ocean',   instrument: 'marimba', scale: [72, 74, 76, 79, 81], chime: [72, 76, 81] },
  'ben-giai-tri': { group: 'pastel',  instrument: 'celesta', scale: [72, 76, 79, 81, 84], chime: [72, 76, 84] },
  'dao-doi':      { group: 'ocean',   instrument: 'marimba', scale: [74, 76, 79, 81, 86], chime: [74, 79, 86] },
  'dam-lay':      { group: 'swamp',   instrument: 'rhodes',  scale: [65, 68, 70, 72, 75], chime: [65, 70, 75] },
  'dai-hoc':      { group: 'campus',  instrument: 'guitar',  scale: [69, 71, 74, 76, 81], chime: [69, 74, 76] },
  'cang-meowami': { group: 'aero',    instrument: 'marimba', scale: [67, 69, 72, 74, 79], chime: [67, 72, 79] },
  'ha-noi':       { group: 'hanoi',   instrument: 'guitar',  scale: [62, 64, 67, 69, 71], chime: [62, 67, 74] }, // Ngũ cung Bắc Bộ (D-E-G-A-B)
  'hue-hoi-an':   { group: 'hue',     instrument: 'guitar',  scale: [64, 67, 69, 71, 74], chime: [64, 69, 76] }, // Âm sắc cung đình Huế / Hội An
  'sai-gon':      { group: 'saigon',  instrument: 'rhodes',  scale: [72, 74, 76, 79, 81], chime: [72, 76, 79] }, // Major-9th rộn ràng Sài Gòn
  'ha-long':      { group: 'halong',  instrument: 'celesta', scale: [67, 69, 71, 74, 79], chime: [67, 74, 79] }, // Âm hưởng biển ngọc Hạ Long
  'sa-pa':        { group: 'sapa',    instrument: 'celesta', scale: [64, 67, 69, 71, 74], chime: [64, 71, 76] }, // Khèn sáo núi cao Tây Bắc
  'da-lat':       { group: 'dalat',   instrument: 'celesta', scale: [65, 69, 72, 74, 77], chime: [65, 72, 77] }, // Sương mai rừng thông Đà Lạt
  'mekong':       { group: 'mekong',  instrument: 'guitar',  scale: [62, 65, 67, 69, 72], chime: [62, 69, 74] }, // Ngũ cung sông nước Miền Tây
  'phu-quoc':     { group: 'phuquoc', instrument: 'marimba', scale: [70, 72, 74, 77, 79], chime: [70, 74, 79] }, // Hoàng hôn Đảo Ngọc Phú Quốc
};

export const REGION_MUSIC_THEMES = Object.create(null);
for (const id of Object.keys(REGION_MUSIC_RAW)) REGION_MUSIC_THEMES[id] = REGION_MUSIC_RAW[id];

export function getRegionMusicTheme(districtId) {
  return (typeof districtId === 'string' && REGION_MUSIC_THEMES[districtId]) || REGION_MUSIC_THEMES['trung-tam'];
}

// 16 bars x 8 eighth-notes = 128 steps per arrangement.
// Chords hold 16 bar-level voicings matching Math.floor(step / 8).
const AC_ARRANGEMENTS = {
  day: {
    id: 'day',
    label: '☀️ Nắng Sáng',
    bpm: 98,
    swing: 0.22,
    bars: 16,
    stepCount: 128,
    feel: 'jazz-folk',
    // Fmaj7 | Dm9 | BbMaj7 | C9 (x4)
    chords: [
      [53, 57, 60, 64], [50, 53, 57, 64], [58, 62, 65, 69], [55, 58, 62, 64],
      [53, 57, 60, 64], [50, 53, 57, 64], [58, 62, 65, 69], [55, 58, 62, 64],
      [57, 60, 64, 65], [53, 57, 60, 64], [53, 58, 62, 69], [52, 58, 62, 67],
      [53, 57, 60, 64], [50, 53, 57, 64], [58, 62, 65, 69], [55, 58, 62, 64],
    ],
    melody: [
      69, 0, 72, 76, 77, 0, 76, 72,   74, 0, 72, 69, 67, 0, 69, 0,
      70, 0, 74, 77, 76, 0, 74, 72,   72, 0, 67, 70, 69, 0, 0, 0,
      69, 0, 72, 76, 79, 0, 77, 76,   74, 0, 76, 77, 72, 0, 69, 0,
      74, 0, 77, 81, 79, 0, 77, 74,   76, 0, 74, 72, 74, 0, 72, 0,
      77, 0, 76, 72, 77, 0, 81, 0,    79, 0, 77, 74, 76, 0, 72, 0,
      74, 0, 70, 74, 77, 0, 76, 74,   72, 0, 74, 76, 79, 0, 0, 0,
      81, 0, 79, 77, 76, 0, 72, 74,   76, 0, 74, 72, 69, 0, 72, 0,
      70, 0, 72, 74, 76, 0, 77, 74,   72, 0, 70, 67, 69, 0, 0, 0,
    ],
    counter: [
      0, 0, 0, 0, 65, 0, 64, 0,       0, 0, 64, 0, 62, 0, 64, 65,
      0, 0, 0, 0, 69, 0, 65, 0,       0, 0, 0, 0, 64, 65, 67, 0,
      0, 0, 0, 0, 64, 0, 65, 0,       0, 0, 69, 0, 67, 0, 64, 0,
      0, 0, 0, 0, 70, 0, 69, 65,      0, 0, 0, 0, 67, 69, 70, 0,
      69, 0, 0, 0, 72, 0, 76, 0,      72, 0, 0, 0, 69, 0, 67, 0,
      0, 0, 65, 0, 69, 0, 67, 65,     0, 0, 0, 0, 67, 65, 64, 0,
      72, 0, 0, 0, 69, 0, 65, 0,      0, 0, 69, 0, 64, 0, 65, 0,
      0, 0, 65, 0, 69, 0, 70, 0,      0, 0, 0, 0, 64, 65, 67, 0,
    ],
    bass: [
      41, 0, 0, 48, 41, 0, 45, 48,    50, 0, 0, 45, 50, 0, 48, 45,
      46, 0, 0, 41, 46, 0, 50, 46,    48, 0, 0, 43, 48, 0, 50, 52,
      41, 0, 0, 48, 41, 0, 45, 48,    50, 0, 0, 45, 50, 0, 48, 45,
      46, 0, 0, 41, 46, 0, 50, 46,    48, 0, 0, 43, 48, 0, 46, 45,
      41, 0, 48, 0, 45, 0, 48, 52,    50, 0, 45, 0, 48, 0, 45, 43,
      46, 0, 41, 0, 46, 0, 50, 46,    48, 0, 43, 0, 48, 0, 52, 55,
      41, 0, 0, 48, 41, 0, 45, 48,    50, 0, 0, 45, 50, 0, 48, 45,
      46, 0, 0, 41, 46, 0, 50, 46,    48, 0, 0, 43, 48, 0, 43, 40,
    ],
  },

  sunset: {
    id: 'sunset',
    label: '🌅 Chiều Vàng',
    bpm: 88,
    swing: 0.14,
    bars: 16,
    stepCount: 128,
    feel: 'bossa',
    // EbMaj7 | Cm9 | Fm9 | Bb13 (x4)
    chords: [
      [51, 55, 58, 62], [48, 55, 58, 62], [53, 56, 60, 67], [50, 56, 58, 67],
      [51, 55, 58, 62], [48, 55, 58, 62], [53, 56, 60, 67], [50, 56, 58, 67],
      [55, 58, 62, 63], [51, 55, 58, 62], [56, 60, 63, 67], [56, 58, 62, 67],
      [51, 55, 58, 62], [48, 55, 58, 62], [53, 56, 60, 67], [50, 56, 58, 67],
    ],
    melody: [
      74, 0, 72, 70, 67, 0, 70, 0,    74, 0, 75, 74, 70, 0, 67, 0,
      72, 0, 75, 79, 77, 0, 75, 72,   74, 0, 72, 67, 68, 0, 0, 0,
      75, 0, 74, 70, 72, 0, 67, 0,    70, 0, 74, 75, 79, 0, 74, 0,
      80, 0, 79, 75, 77, 0, 75, 72,   74, 0, 70, 72, 70, 0, 0, 0,
      79, 0, 77, 75, 74, 0, 75, 79,   77, 0, 75, 74, 72, 0, 70, 0,
      75, 0, 77, 80, 79, 0, 77, 75,   74, 0, 75, 74, 72, 0, 0, 0,
      79, 0, 75, 74, 70, 0, 72, 0,    74, 0, 75, 74, 70, 0, 67, 0,
      72, 0, 75, 77, 75, 0, 72, 68,   70, 0, 68, 67, 67, 0, 0, 0,
    ],
    counter: [
      0, 0, 0, 0, 62, 0, 63, 0,       0, 0, 67, 0, 63, 0, 62, 0,
      0, 0, 0, 0, 68, 0, 67, 0,       0, 0, 0, 0, 63, 65, 67, 0,
      0, 0, 0, 0, 67, 0, 62, 0,       0, 0, 67, 0, 70, 0, 67, 0,
      0, 0, 0, 0, 72, 0, 68, 0,       0, 0, 0, 0, 67, 65, 63, 0,
      70, 0, 0, 0, 67, 0, 70, 0,      67, 0, 0, 0, 63, 0, 62, 0,
      0, 0, 68, 0, 72, 0, 68, 0,      0, 0, 0, 0, 68, 67, 65, 0,
      70, 0, 0, 0, 63, 0, 67, 0,      0, 0, 67, 0, 63, 0, 62, 0,
      0, 0, 68, 0, 67, 0, 63, 0,      0, 0, 0, 0, 65, 63, 62, 0,
    ],
    bass: [
      39, 0, 0, 46, 39, 0, 46, 0,     48, 0, 0, 43, 48, 0, 43, 0,
      41, 0, 0, 48, 41, 0, 48, 0,     46, 0, 0, 41, 46, 0, 41, 45,
      39, 0, 0, 46, 39, 0, 46, 0,     48, 0, 0, 43, 48, 0, 43, 0,
      41, 0, 0, 48, 41, 0, 48, 0,     46, 0, 0, 41, 46, 0, 44, 43,
      39, 0, 0, 46, 39, 0, 43, 46,    48, 0, 0, 43, 48, 0, 43, 0,
      41, 0, 0, 48, 41, 0, 48, 0,     46, 0, 0, 41, 46, 0, 41, 45,
      39, 0, 0, 46, 39, 0, 46, 0,     48, 0, 0, 43, 48, 0, 43, 0,
      41, 0, 0, 48, 41, 0, 48, 0,     46, 0, 0, 41, 46, 0, 43, 41,
    ],
  },

  night: {
    id: 'night',
    label: '🌃 Đêm Sao',
    bpm: 76,
    swing: 0.06,
    bars: 16,
    stepCount: 128,
    feel: 'lullaby',
    // CMaj9 | Am11 | FMaj7 | G6 (x4)
    chords: [
      [48, 55, 59, 62, 64], [45, 52, 55, 60, 62], [53, 57, 60, 64], [55, 59, 62, 64],
      [48, 55, 59, 62, 64], [45, 52, 55, 60, 62], [53, 57, 60, 64], [55, 59, 62, 64],
      [52, 55, 59, 62],     [50, 52, 55, 60],     [53, 57, 60, 64], [55, 57, 59, 62],
      [48, 55, 59, 62, 64], [45, 52, 55, 60, 62], [53, 57, 60, 64], [55, 59, 62, 64],
    ],
    melody: [
      76, 0, 79, 0, 83, 0, 74, 0,     72, 0, 76, 0, 79, 0, 0, 0,
      77, 0, 76, 0, 72, 0, 69, 0,     74, 0, 71, 0, 67, 0, 0, 0,
      76, 0, 79, 0, 84, 0, 83, 0,     81, 0, 79, 0, 76, 0, 0, 0,
      77, 0, 81, 0, 79, 0, 76, 0,     74, 0, 72, 0, 71, 0, 0, 0,
      79, 0, 83, 0, 86, 0, 84, 0,     83, 0, 81, 0, 79, 0, 76, 0,
      81, 0, 77, 0, 76, 0, 72, 0,     74, 0, 76, 0, 79, 0, 0, 0,
      84, 0, 83, 0, 79, 0, 76, 0,     79, 0, 76, 0, 74, 0, 72, 0,
      77, 0, 76, 0, 74, 0, 72, 0,     71, 0, 74, 0, 72, 0, 0, 0,
    ],
    counter: [
      0, 0, 0, 0, 71, 0, 0, 0,        0, 0, 0, 0, 0, 84, 88, 0,
      0, 0, 0, 0, 69, 0, 0, 0,        0, 0, 0, 0, 0, 79, 83, 0,
      0, 0, 0, 0, 76, 0, 0, 0,        0, 0, 0, 0, 0, 84, 88, 0,
      0, 0, 0, 0, 72, 0, 0, 0,        0, 0, 0, 0, 0, 79, 83, 0,
      72, 0, 0, 0, 79, 0, 0, 0,       76, 0, 0, 0, 72, 0, 0, 0,
      72, 0, 0, 0, 69, 0, 0, 0,       0, 0, 0, 0, 0, 83, 86, 0,
      76, 0, 0, 0, 72, 0, 0, 0,       72, 0, 0, 0, 69, 0, 0, 0,
      69, 0, 0, 0, 65, 0, 0, 0,       0, 0, 0, 0, 0, 79, 84, 0,
    ],
    bass: [
      48, 0, 0, 0, 55, 0, 0, 0,       45, 0, 0, 0, 52, 0, 0, 0,
      41, 0, 0, 0, 48, 0, 0, 0,       43, 0, 0, 0, 50, 0, 0, 0,
      48, 0, 0, 0, 55, 0, 0, 0,       45, 0, 0, 0, 52, 0, 0, 0,
      41, 0, 0, 0, 48, 0, 0, 0,       43, 0, 0, 0, 50, 0, 47, 0,
      48, 0, 0, 0, 55, 0, 0, 0,       45, 0, 0, 0, 52, 0, 0, 0,
      41, 0, 0, 0, 48, 0, 0, 0,       43, 0, 0, 0, 50, 0, 0, 0,
      48, 0, 0, 0, 55, 0, 0, 0,       45, 0, 0, 0, 52, 0, 0, 0,
      41, 0, 0, 0, 48, 0, 0, 0,       43, 0, 0, 0, 48, 0, 0, 0,
    ],
  },

  rain: {
    id: 'rain',
    label: '🌦️ Mưa Êm',
    bpm: 84,
    swing: 0.16,
    bars: 16,
    stepCount: 128,
    feel: 'lofi-folk',
    // GMaj7 | Em9 | CMaj7 | D9sus4 (x4)
    chords: [
      [55, 59, 62, 66], [52, 55, 59, 66], [48, 55, 59, 64], [50, 55, 57, 60, 64],
      [55, 59, 62, 66], [52, 55, 59, 66], [48, 55, 59, 64], [50, 55, 57, 60, 64],
      [59, 62, 66, 67], [55, 59, 62, 66], [52, 55, 59, 64], [55, 57, 60, 64],
      [55, 59, 62, 66], [52, 55, 59, 66], [48, 55, 59, 64], [50, 55, 57, 60, 64],
    ],
    melody: [
      74, 0, 78, 79, 74, 0, 71, 0,    74, 0, 76, 74, 71, 0, 67, 0,
      72, 0, 74, 76, 79, 0, 76, 72,   74, 0, 72, 69, 67, 0, 0, 0,
      78, 0, 79, 83, 81, 0, 79, 74,   76, 0, 74, 71, 74, 0, 67, 0,
      76, 0, 79, 83, 79, 0, 76, 74,   72, 0, 71, 69, 71, 0, 69, 0,
      79, 0, 78, 74, 79, 0, 83, 0,    81, 0, 79, 76, 74, 0, 71, 0,
      76, 0, 74, 72, 76, 0, 79, 76,   74, 0, 72, 69, 72, 0, 0, 0,
      83, 0, 81, 79, 78, 0, 74, 76,   78, 0, 76, 74, 71, 0, 67, 0,
      72, 0, 74, 76, 79, 0, 76, 74,   72, 0, 71, 69, 67, 0, 0, 0,
    ],
    counter: [
      0, 0, 0, 0, 66, 0, 67, 0,       0, 0, 67, 0, 66, 0, 62, 0,
      0, 0, 0, 0, 71, 0, 67, 0,       0, 0, 0, 0, 64, 62, 60, 0,
      0, 0, 0, 0, 74, 0, 71, 0,       0, 0, 67, 0, 66, 0, 62, 0,
      0, 0, 0, 0, 72, 0, 71, 0,       0, 0, 0, 0, 67, 66, 64, 0,
      71, 0, 0, 0, 71, 0, 74, 0,      74, 0, 0, 0, 67, 0, 66, 0,
      0, 0, 67, 0, 71, 0, 72, 0,      0, 0, 0, 0, 67, 66, 64, 0,
      74, 0, 0, 0, 71, 0, 66, 0,      0, 0, 67, 0, 64, 0, 62, 0,
      0, 0, 67, 0, 71, 0, 67, 0,      0, 0, 0, 0, 62, 64, 66, 0,
    ],
    bass: [
      43, 0, 0, 50, 43, 0, 50, 0,     40, 0, 0, 47, 40, 0, 47, 0,
      48, 0, 0, 43, 48, 0, 43, 0,     50, 0, 0, 45, 50, 0, 45, 48,
      43, 0, 0, 50, 43, 0, 50, 0,     40, 0, 0, 47, 40, 0, 47, 0,
      48, 0, 0, 43, 48, 0, 43, 0,     50, 0, 0, 45, 50, 0, 48, 45,
      43, 0, 0, 50, 43, 0, 47, 50,    40, 0, 0, 47, 40, 0, 47, 0,
      48, 0, 0, 43, 48, 0, 43, 0,     50, 0, 0, 45, 50, 0, 45, 48,
      43, 0, 0, 50, 43, 0, 50, 0,     40, 0, 0, 47, 40, 0, 47, 0,
      48, 0, 0, 43, 48, 0, 43, 0,     50, 0, 0, 45, 50, 0, 45, 42,
    ],
  },
};

export function getAcArrangement(mood) {
  const src = AC_ARRANGEMENTS[mood] || AC_ARRANGEMENTS.day;
  return {
    id: src.id,
    label: src.label,
    bpm: src.bpm,
    swing: src.swing,
    bars: src.bars,
    stepCount: src.stepCount,
    feel: src.feel,
    melody: [...src.melody],
    counter: [...src.counter],
    bass: [...src.bass],
    chords: src.chords.map((c) => [...c]),
  };
}

export function formatNowPlaying(station, mood) {
  const cleanMood = mood && typeof mood === 'object' ? resolveAcMood(mood) : mood;
  if (station === 'pop') return '🖍️ Bút Sáp Pop';
  if (station === 'meo') return '🌆 Meo FM 80s';
  if (station === 'chill') return '🌴 Mèo Chill Đảo';
  if (station === 'off') return '🔇 Tắt nhạc';
  const arr = getAcArrangement(cleanMood);
  return `🍃 Làng Mèo • ${arr.label}`;
}

function ensureNoiseBuffer(ctx, noiseBuf) {
  if (noiseBuf) return noiseBuf;
  if (!ctx || typeof ctx.createBuffer !== 'function') return null;
  const sr = ctx.sampleRate || 44100;
  const buf = ctx.createBuffer(1, sr, sr);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/**
 * WebAudio synthesizer engine for Animal Crossing-inspired cozy BGM.
 */
export function createAcBgmEngine(ctx, destGain, noiseBuf) {
  const nBuf = ensureNoiseBuffer(ctx, noiseBuf);
  const activeNodes = new Set();
  let stopped = false;
  let activeRegionId = 'trung-tam';

  const engineOut = ctx.createGain();
  engineOut.gain.value = 1;
  engineOut.connect(destGain);

  const dryMix = ctx.createGain();
  dryMix.gain.value = 1;
  dryMix.connect(engineOut);

  // Warm cozy slap/echo send: DelayNode(0.24) + lowpass(1800) + feedback(0.22)
  const delaySend = ctx.createGain();
  delaySend.gain.value = 0.28;

  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = 0.24;

  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass';
  delayFilter.frequency.value = 1800;

  const feedback = ctx.createGain();
  feedback.gain.value = 0.22;

  const wetGain = ctx.createGain();
  wetGain.gain.value = 0.9;

  delaySend.connect(delay);
  delay.connect(delayFilter);
  delayFilter.connect(feedback);
  feedback.connect(delay);
  delayFilter.connect(wetGain);
  wetGain.connect(engineOut);

  function armEngine() {
    const now = ctx.currentTime || 0;
    if (stopped) {
      stopped = false;
      engineOut.gain.cancelScheduledValues(now);
      engineOut.gain.setValueAtTime(1, now);
      feedback.gain.cancelScheduledValues(now);
      feedback.gain.setValueAtTime(0.22, now);
    }
  }

  function track(node) {
    if (!node) return node;
    activeNodes.add(node);
    const cleanup = () => activeNodes.delete(node);
    if ('onended' in node) node.onended = cleanup;
    return node;
  }

  function safeTime(time) {
    return Math.max(ctx.currentTime || 0, Number.isFinite(time) ? time : (ctx.currentTime || 0));
  }

  function connectVoice(outNode, sendAmount = 0) {
    outNode.connect(dryMix);
    if (sendAmount > 0) {
      const s = ctx.createGain();
      s.gain.value = sendAmount;
      outNode.connect(s);
      s.connect(delaySend);
    }
  }

  function shapeEnvelope(gainParam, t, attack, dur, peak) {
    const safeDur = Math.max(0.035, dur);
    const safeAtt = Math.min(Math.max(0.003, attack), safeDur * 0.45);
    const safePeak = Math.max(0.0005, peak);
    gainParam.setValueAtTime(0.0001, t);
    gainParam.linearRampToValueAtTime(safePeak, t + safeAtt);
    gainParam.exponentialRampToValueAtTime(0.0001, t + safeDur);
    return safeDur;
  }

  function playNylonGuitar(freq, time, dur = 0.45, vel = 0.7) {
    if (!Number.isFinite(freq) || freq <= 0) return;
    armEngine();
    const t = safeTime(time);
    const d = Math.max(0.08, dur);
    const v = Math.max(0.01, Math.min(1, vel));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(2800, freq * 4.2), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(460, freq * 1.5), t + d * 0.75);

    const g = ctx.createGain();
    shapeEnvelope(g.gain, t, 0.006, d, 0.22 * v);
    lp.connect(g);
    connectVoice(g, 0.22);

    const o1 = track(ctx.createOscillator());
    o1.type = 'triangle';
    o1.frequency.setValueAtTime(freq, t);
    o1.connect(lp);
    o1.start(t);
    o1.stop(t + d + 0.04);

    const o2 = track(ctx.createOscillator());
    const g2 = ctx.createGain();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 2, t);
    shapeEnvelope(g2.gain, t, 0.004, Math.min(0.14, d * 0.45), 0.32);
    o2.connect(g2).connect(lp);
    o2.start(t);
    o2.stop(t + Math.min(0.18, d * 0.5) + 0.03);
  }

  function playMarimba(freq, time, dur = 0.34, vel = 0.75) {
    if (!Number.isFinite(freq) || freq <= 0) return;
    armEngine();
    const t = safeTime(time);
    const d = Math.max(0.07, dur);
    const v = Math.max(0.01, Math.min(1, vel));

    const mainGain = ctx.createGain();
    shapeEnvelope(mainGain.gain, t, 0.004, d, 0.24 * v);
    connectVoice(mainGain, 0.24);

    const o1 = track(ctx.createOscillator());
    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);
    o1.connect(mainGain);
    o1.start(t);
    o1.stop(t + d + 0.04);

    // Classic marimba 4x wooden overtone
    const o4 = track(ctx.createOscillator());
    const g4 = ctx.createGain();
    o4.type = 'sine';
    o4.frequency.setValueAtTime(freq * 4, t);
    shapeEnvelope(g4.gain, t, 0.003, Math.min(0.065, d * 0.28), 0.048 * v);
    o4.connect(g4);
    connectVoice(g4, 0.1);
    o4.start(t);
    o4.stop(t + 0.09);
  }

  function playRhodes(freq, time, dur = 0.72, vel = 0.55) {
    if (!Number.isFinite(freq) || freq <= 0) return;
    armEngine();
    const t = safeTime(time);
    const d = Math.max(0.1, dur);
    const v = Math.max(0.01, Math.min(1, vel));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1450, t);

    const bodyGain = ctx.createGain();
    shapeEnvelope(bodyGain.gain, t, 0.012, d, 0.16 * v);
    lp.connect(bodyGain);
    connectVoice(bodyGain, 0.28);

    const o1 = track(ctx.createOscillator());
    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);
    o1.connect(lp);
    o1.start(t);
    o1.stop(t + d + 0.04);

    const o2 = track(ctx.createOscillator());
    const g2 = ctx.createGain();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(freq, t);
    g2.gain.value = 0.28;
    o2.connect(g2).connect(lp);
    o2.start(t);
    o2.stop(t + d + 0.04);

    // Soft electric tine attack
    const tine = track(ctx.createOscillator());
    const tg = ctx.createGain();
    tine.type = 'sine';
    tine.frequency.setValueAtTime(freq * 3, t);
    shapeEnvelope(tg.gain, t, 0.003, Math.min(0.11, d * 0.35), 0.032 * v);
    tine.connect(tg);
    connectVoice(tg, 0.2);
    tine.start(t);
    tine.stop(t + 0.14);
  }

  function playMelodica(freq, time, dur = 0.5, vel = 0.65) {
    if (!Number.isFinite(freq) || freq <= 0) return;
    armEngine();
    const t = safeTime(time);
    const d = Math.max(0.1, dur);
    const v = Math.max(0.01, Math.min(1, vel));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(2200, freq * 3.1), t);
    lp.Q.value = 1.1;

    const envGain = ctx.createGain();
    const breathAttack = Math.min(0.048, d * 0.26);
    envGain.gain.setValueAtTime(0.0001, t);
    envGain.gain.linearRampToValueAtTime(0.15 * v, t + breathAttack);
    envGain.gain.setValueAtTime(0.14 * v, t + Math.max(breathAttack + 0.01, d * 0.72));
    envGain.gain.exponentialRampToValueAtTime(0.0001, t + d);

    lp.connect(envGain);
    connectVoice(envGain, 0.32);

    const o1 = track(ctx.createOscillator());
    o1.type = 'sawtooth';
    o1.frequency.setValueAtTime(freq, t);
    o1.connect(lp);

    const o2 = track(ctx.createOscillator());
    const o2g = ctx.createGain();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(freq, t);
    o2g.gain.value = 0.7;
    o2.connect(o2g).connect(lp);

    // Gentle vibrato on reed pitch
    const lfo = track(ctx.createOscillator());
    const lg = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.3, t);
    lg.gain.setValueAtTime(0.0001, t);
    lg.gain.linearRampToValueAtTime(14, t + Math.min(0.14, d * 0.5));
    lfo.connect(lg);
    lg.connect(o1.detune);
    lg.connect(o2.detune);

    // Soft breath air puff at attack
    if (nBuf) {
      const puff = track(ctx.createBufferSource());
      puff.buffer = nBuf;
      const pf = ctx.createBiquadFilter();
      pf.type = 'bandpass';
      pf.frequency.setValueAtTime(1700, t);
      pf.Q.value = 1.6;
      const pg = ctx.createGain();
      shapeEnvelope(pg.gain, t, 0.012, Math.min(0.07, d * 0.35), 0.024 * v);
      puff.connect(pf).connect(pg);
      connectVoice(pg, 0.15);
      puff.start(t, Math.random() * 0.4);
      puff.stop(t + 0.09);
    }

    lfo.start(t);
    o1.start(t);
    o2.start(t);
    lfo.stop(t + d + 0.04);
    o1.stop(t + d + 0.04);
    o2.stop(t + d + 0.04);
  }

  function playUprightBass(freq, time, dur = 0.46, vel = 0.8) {
    if (!Number.isFinite(freq) || freq <= 0) return;
    armEngine();
    const t = safeTime(time);
    const d = Math.max(0.1, dur);
    const v = Math.max(0.01, Math.min(1, vel));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + d * 0.7);

    const g = ctx.createGain();
    shapeEnvelope(g.gain, t, 0.01, d, 0.28 * v);
    lp.connect(g).connect(dryMix);

    const o1 = track(ctx.createOscillator());
    o1.type = 'triangle';
    o1.frequency.setValueAtTime(freq, t);
    o1.connect(lp);

    const o2 = track(ctx.createOscillator());
    const g2 = ctx.createGain();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq, t);
    g2.gain.value = 0.65;
    o2.connect(g2).connect(lp);

    o1.start(t);
    o2.start(t);
    o1.stop(t + d + 0.04);
    o2.stop(t + d + 0.04);
  }

  function playCelesta(freq, time, dur = 0.78, vel = 0.5) {
    if (!Number.isFinite(freq) || freq <= 0) return;
    armEngine();
    const t = safeTime(time);
    const d = Math.max(0.14, dur);
    const v = Math.max(0.01, Math.min(1, vel));

    const g1 = ctx.createGain();
    shapeEnvelope(g1.gain, t, 0.008, d, 0.16 * v);
    connectVoice(g1, 0.38);

    const o1 = track(ctx.createOscillator());
    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);
    o1.connect(g1);
    o1.start(t);
    o1.stop(t + d + 0.05);

    const g2 = ctx.createGain();
    shapeEnvelope(g2.gain, t, 0.006, d * 0.52, 0.045 * v);
    connectVoice(g2, 0.35);

    const o2 = track(ctx.createOscillator());
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 2, t);
    o2.connect(g2);
    o2.start(t);
    o2.stop(t + d * 0.55 + 0.04);
  }

  function playCozyPerc(kind, time, vel = 0.6) {
    armEngine();
    const t = safeTime(time);
    const v = Math.max(0.01, Math.min(1, vel));

    if (kind === 'kick') {
      const o = track(ctx.createOscillator());
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(102, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.085);
      shapeEnvelope(g.gain, t, 0.004, 0.11, 0.19 * v);
      o.connect(g).connect(dryMix);
      o.start(t);
      o.stop(t + 0.13);
      return;
    }

    if (kind === 'rim') {
      const o = track(ctx.createOscillator());
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(840, t);
      o.frequency.exponentialRampToValueAtTime(510, t + 0.032);
      shapeEnvelope(g.gain, t, 0.002, 0.04, 0.095 * v);
      o.connect(g);
      connectVoice(g, 0.16);
      o.start(t);
      o.stop(t + 0.06);

      if (nBuf) {
        const src = track(ctx.createBufferSource());
        src.buffer = nBuf;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(1750, t);
        f.Q.value = 2.8;
        const ng = ctx.createGain();
        shapeEnvelope(ng.gain, t, 0.002, 0.028, 0.045 * v);
        src.connect(f).connect(ng);
        connectVoice(ng, 0.1);
        src.start(t, Math.random() * 0.4);
        src.stop(t + 0.05);
      }
      return;
    }

    if (kind === 'shaker' && nBuf) {
      const src = track(ctx.createBufferSource());
      src.buffer = nBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(5600, t);
      f.Q.value = 1.9;
      const g = ctx.createGain();
      shapeEnvelope(g.gain, t, 0.007, 0.042, 0.038 * v);
      src.connect(f).connect(g);
      connectVoice(g, 0.08);
      src.start(t, Math.random() * 0.5);
      src.stop(t + 0.06);
    }
  }

  function scheduleStep(stepIndex, stepTime, mood) {
    armEngine();
    const arr = getAcArrangement(mood);
    const len = arr.stepCount;
    const s = ((stepIndex % len) + len) % len;
    const stepSec = 60 / arr.bpm / 2;
    const isOdd = s % 2 === 1;
    const t = safeTime(stepTime + (isOdd ? arr.swing * stepSec : 0));
    const bar = Math.floor(s / 8);
    const beat = s % 8;

    const mel = arr.melody[s];
    const cnt = arr.counter[s];
    const bas = arr.bass[s];
    const chd = arr.chords[bar] || arr.chords[0];

    // V_67: subtle regional accent motif on sparse beats (zero clash with cozy chords)
    if (beat === 4 && (bar === 3 || bar === 7 || bar === 11 || bar === 15)) {
      const rTheme = getRegionMusicTheme(activeRegionId);
      const note = rTheme.scale[(bar + 1) % rTheme.scale.length];
      const f = midiToFreq(note);
      if (f > 0) {
        if (rTheme.instrument === 'celesta') playCelesta(f, t, stepSec * 2.2, 0.24);
        else if (rTheme.instrument === 'guitar') playNylonGuitar(f, t, stepSec * 2.0, 0.26);
        else if (rTheme.instrument === 'marimba') playMarimba(f, t, stepSec * 1.4, 0.26);
        else playRhodes(f, t, stepSec * 2.0, 0.22);
      }
    }

    if (arr.id === 'day') {
      if (mel) {
        playNylonGuitar(midiToFreq(mel), t, stepSec * 1.9, 0.72);
        if (beat === 0 || beat === 4) playMarimba(midiToFreq(mel), t, stepSec * 1.3, 0.45);
      }
      if (cnt) playMelodica(midiToFreq(cnt), t, stepSec * 1.65, 0.42);
      if (bas) playUprightBass(midiToFreq(bas), t, stepSec * 1.8, 0.76);
      if (beat === 0) {
        chd.forEach((n, i) => playNylonGuitar(midiToFreq(n), t + i * 0.016, stepSec * 2.5, 0.28));
      } else if (beat === 3 || beat === 5) {
        chd.forEach((n) => playRhodes(midiToFreq(n), t, stepSec * 1.3, 0.24));
      }
      if (beat === 0 || beat === 4) playCozyPerc('kick', t, 0.65);
      if (beat === 2 || beat === 6) playCozyPerc('rim', t, 0.55);
      if (isOdd) playCozyPerc('shaker', t, 0.55);
      return;
    }

    if (arr.id === 'sunset') {
      if (mel) {
        playNylonGuitar(midiToFreq(mel), t, stepSec * 2.1, 0.68);
        playMelodica(midiToFreq(mel), t + 0.01, stepSec * 1.85, 0.32);
      }
      if (cnt) playRhodes(midiToFreq(cnt), t, stepSec * 1.9, 0.44);
      if (bas) playUprightBass(midiToFreq(bas), t, stepSec * 2.1, 0.72);
      if (beat === 0 || beat === 3 || beat === 6) {
        chd.forEach((n, i) => playRhodes(midiToFreq(n), t + i * 0.014, stepSec * 1.9, 0.27));
      }
      if (beat === 0 || beat === 3 || beat === 4) playCozyPerc('kick', t, beat === 0 ? 0.62 : 0.44);
      if ((bar % 2 === 0 && (beat === 0 || beat === 3 || beat === 6)) || (bar % 2 === 1 && (beat === 2 || beat === 5))) {
        playCozyPerc('rim', t, 0.52);
      }
      if (beat % 2 === 1) playCozyPerc('shaker', t, 0.48);
      return;
    }

    if (arr.id === 'night') {
      if (mel) {
        playCelesta(midiToFreq(mel), t, stepSec * 2.6, 0.56);
        if (beat === 0) playRhodes(midiToFreq(mel), t, stepSec * 2.2, 0.26);
      }
      if (cnt) playCelesta(midiToFreq(cnt), t, stepSec * 2.1, 0.34);
      if (bas) playUprightBass(midiToFreq(bas), t, stepSec * 3.2, 0.55);
      if (beat === 0) {
        chd.forEach((n, i) => playRhodes(midiToFreq(n), t + i * 0.025, stepSec * 6.5, 0.26));
      } else if (beat === 4 && bar % 2 === 1) {
        chd.slice(0, 3).forEach((n, i) => playCelesta(midiToFreq(n + 12), t + i * 0.045, stepSec * 2.0, 0.22));
      }
      if (beat === 2 || beat === 6) playCozyPerc('shaker', t, 0.28);
      return;
    }

    // 'rain': cozy lo-fi folk
    if (mel) {
      playRhodes(midiToFreq(mel), t, stepSec * 2.1, 0.58);
      if (beat === 0 || beat === 2 || beat === 6) playMarimba(midiToFreq(mel), t, stepSec * 1.4, 0.34);
    }
    if (cnt) playMelodica(midiToFreq(cnt), t, stepSec * 1.8, 0.36);
    if (bas) playUprightBass(midiToFreq(bas), t, stepSec * 2.2, 0.7);
    if (beat === 0) {
      chd.forEach((n, i) => playRhodes(midiToFreq(n), t + i * 0.018, stepSec * 4.5, 0.3));
    } else if (beat === 4) {
      chd.forEach((n, i) => playNylonGuitar(midiToFreq(n), t + i * 0.022, stepSec * 2.2, 0.28));
    }
    if (beat === 0 || beat === 5) playCozyPerc('kick', t, 0.5);
    if (beat === 2 || beat === 6) playCozyPerc('rim', t, 0.42);
    if (isOdd) playCozyPerc('shaker', t, 0.38);
  }

  function setRegionTheme(districtId) {
    if (typeof districtId === 'string' && REGION_MUSIC_THEMES[districtId]) {
      activeRegionId = districtId;
    }
  }

  function playRegionArrivalChime(districtId = activeRegionId) {
    armEngine();
    const theme = getRegionMusicTheme(districtId);
    const now = safeTime((ctx.currentTime || 0) + 0.02);
    theme.chime.forEach((note, idx) => {
      const f = midiToFreq(note);
      if (f <= 0) return;
      const at = now + idx * 0.11;
      if (theme.instrument === 'guitar') playNylonGuitar(f, at, 0.78, 0.34);
      else if (theme.instrument === 'marimba') playMarimba(f, at, 0.56, 0.34);
      else playCelesta(f, at, 0.86, 0.3);
    });
  }

  function stop() {
    if (stopped && activeNodes.size === 0) return;
    stopped = true;
    const now = ctx.currentTime || 0;
    try {
      engineOut.gain.cancelScheduledValues(now);
      engineOut.gain.setTargetAtTime(0.0001, now, 0.015);
      feedback.gain.cancelScheduledValues(now);
      feedback.gain.setTargetAtTime(0.0001, now, 0.015);
    } catch {
      // Ignore if context is closed
    }
    for (const node of activeNodes) {
      try { node.stop(now + 0.04); } catch { /* already stopped */ }
    }
    activeNodes.clear();
  }

  return {
    playNylonGuitar,
    playMarimba,
    playRhodes,
    playMelodica,
    playUprightBass,
    playCelesta,
    playCozyPerc,
    scheduleStep,
    setRegionTheme,
    playRegionArrivalChime,
    stop,
  };
}

/**
 * Procedural nature ambience: ocean wave swells, tropical rain, daytime songbirds, night crickets.
 */
export function createAmbientSoundscape(ctx, masterGain, noiseBuf) {
  const nBuf = ensureNoiseBuffer(ctx, noiseBuf);
  const ambMaster = ctx.createGain();
  ambMaster.gain.value = 0.0001;
  ambMaster.connect(masterGain);

  let waveChain = null;
  let rainChain = null;
  let birdTimer = null;
  let cricketTimer = null;
  let cleanupTimer = null;
  let lastOpts = {
    enabled: false,
    active: false,
    timeMode: 'day',
    weather: 'sunny',
    nearWater: false,
    ducked: false,
    ambientEnabled: true,
  };
  const transientNodes = new Set();

  function trackTransient(node) {
    if (!node) return node;
    transientNodes.add(node);
    if ('onended' in node) {
      node.onended = () => transientNodes.delete(node);
    }
    return node;
  }

  function stopChain(chain) {
    if (!chain) return;
    const now = ctx.currentTime || 0;
    try {
      chain.gain.gain.cancelScheduledValues(now);
      chain.gain.gain.setTargetAtTime(0.0001, now, 0.025);
    } catch { /* ignore */ }
    for (const node of chain.sources) {
      try { node.stop(now + 0.09); } catch { /* ignore */ }
      try { node.onended = () => { try { node.disconnect(); } catch { /* ignore */ } }; } catch { /* ignore */ }
    }
  }

  function ensureWaveChain() {
    if (waveChain || !nBuf) return waveChain;
    const now = ctx.currentTime || 0;
    const src = ctx.createBufferSource();
    src.buffer = nBuf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.Q.value = 0.8;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.13, now);

    const filterMod = ctx.createGain();
    filterMod.gain.value = 210;
    lfo.connect(filterMod).connect(filter.frequency);

    const swellGain = ctx.createGain();
    swellGain.gain.value = 0.036;

    const gainMod = ctx.createGain();
    gainMod.gain.value = 0.018;
    lfo.connect(gainMod).connect(swellGain.gain);

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);

    src.connect(filter).connect(swellGain).connect(out).connect(ambMaster);
    src.start(now, Math.random() * 0.4);
    lfo.start(now);

    waveChain = { gain: out, sources: [src, lfo] };
    return waveChain;
  }

  function ensureRainChain() {
    if (rainChain || !nBuf) return rainChain;
    const now = ctx.currentTime || 0;
    const src = ctx.createBufferSource();
    src.buffer = nBuf;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.Q.value = 0.65;

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);

    src.connect(lp).connect(bp).connect(out).connect(ambMaster);
    src.start(now, Math.random() * 0.5);

    rainChain = { gain: out, sources: [src] };
    return rainChain;
  }

  function triggerBirdChirp() {
    const now = ctx.currentTime || 0;
    if (ctx.state && ctx.state !== 'running') return;
    const base = 2350 + Math.random() * 900;
    [0, 0.12].forEach((offset, idx) => {
      const t = now + offset;
      const dur = 0.075;
      const carrier = trackTransient(ctx.createOscillator());
      const mod = trackTransient(ctx.createOscillator());
      const modGain = ctx.createGain();
      const out = ctx.createGain();

      carrier.type = 'sine';
      const fStart = idx === 0 ? base : base * 1.15;
      const fEnd = idx === 0 ? base * 1.24 : base * 0.98;
      carrier.frequency.setValueAtTime(fStart, t);
      carrier.frequency.exponentialRampToValueAtTime(fEnd, t + dur);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(48 + idx * 14, t);
      modGain.gain.value = 140;
      mod.connect(modGain).connect(carrier.frequency);

      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(0.022, t + 0.015);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      carrier.connect(out).connect(ambMaster);
      mod.start(t);
      carrier.start(t);
      mod.stop(t + dur + 0.02);
      carrier.stop(t + dur + 0.02);
    });
  }

  function triggerCricketChirp() {
    const now = ctx.currentTime || 0;
    if (ctx.state && ctx.state !== 'running') return;
    const base = 3950 + Math.random() * 280;
    [0, 0.055, 0.11].forEach((offset) => {
      const t = now + offset;
      const dur = 0.036;
      const o = trackTransient(ctx.createOscillator());
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(base, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.012, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ambMaster);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
  }

  function clearBirdTimer() {
    if (birdTimer) { clearTimeout(birdTimer); birdTimer = null; }
  }

  function clearCricketTimer() {
    if (cricketTimer) { clearTimeout(cricketTimer); cricketTimer = null; }
  }

  function scheduleBird() {
    clearBirdTimer();
    const delayMs = 6000 + Math.random() * 5000;
    birdTimer = setTimeout(() => {
      birdTimer = null;
      if (!canPlayBirds(lastOpts)) return;
      triggerBirdChirp();
      scheduleBird();
    }, delayMs);
  }

  function scheduleCricket() {
    clearCricketTimer();
    const delayMs = 2800 + Math.random() * 3200;
    cricketTimer = setTimeout(() => {
      cricketTimer = null;
      if (!canPlayCrickets(lastOpts)) return;
      triggerCricketChirp();
      scheduleCricket();
    }, delayMs);
  }

  function isMasterOn(opts) {
    return Boolean(opts.enabled && opts.active && opts.ambientEnabled && !opts.ducked);
  }

  function canPlayBirds(opts) {
    if (!isMasterOn(opts)) return false;
    const isDay = opts.timeMode === 'day' || opts.timeMode === 'auto' || !opts.timeMode;
    const isSunnyOrPetals = opts.weather === 'sunny' || opts.weather === 'petals' || !opts.weather;
    return isDay && isSunnyOrPetals;
  }

  function canPlayCrickets(opts) {
    if (!isMasterOn(opts)) return false;
    return opts.timeMode === 'night' && opts.weather !== 'rain' && opts.weather !== 'storm';
  }

  function update(opts = {}) {
    lastOpts = {
      enabled: Boolean(opts.enabled),
      active: Boolean(opts.active),
      timeMode: opts.timeMode || 'day',
      weather: opts.weather || 'sunny',
      nearWater: Boolean(opts.nearWater),
      ducked: Boolean(opts.ducked),
      ambientEnabled: opts.ambientEnabled !== false,
    };

    const now = ctx.currentTime || 0;
    const on = isMasterOn(lastOpts);

    if (cleanupTimer) { clearTimeout(cleanupTimer); cleanupTimer = null; }

    try {
      ambMaster.gain.cancelScheduledValues(now);
      ambMaster.gain.setTargetAtTime(on ? 1 : 0.0001, now, 0.05);
    } catch { /* ignore */ }

    if (!on) {
      clearBirdTimer();
      clearCricketTimer();
      if (waveChain) { stopChain(waveChain); waveChain = null; }
      if (rainChain) { stopChain(rainChain); rainChain = null; }
      return;
    }

    if (lastOpts.nearWater) {
      const wc = ensureWaveChain();
      if (wc) {
        wc.gain.gain.cancelScheduledValues(now);
        wc.gain.gain.setTargetAtTime(1, now, 0.12);
      }
    } else if (waveChain) {
      stopChain(waveChain);
      waveChain = null;
    }

    if (lastOpts.weather === 'rain' || lastOpts.weather === 'storm') {
      const rc = ensureRainChain();
      if (rc) {
        rc.gain.gain.cancelScheduledValues(now);
        rc.gain.gain.setTargetAtTime(lastOpts.weather === 'storm' ? 0.13 : 0.075, now, 0.14);
      }
    } else if (rainChain) {
      stopChain(rainChain);
      rainChain = null;
    }

    if (canPlayBirds(lastOpts)) {
      if (!birdTimer) scheduleBird();
    } else {
      clearBirdTimer();
    }

    if (canPlayCrickets(lastOpts)) {
      if (!cricketTimer) scheduleCricket();
    } else {
      clearCricketTimer();
    }
  }

  function stop() {
    clearBirdTimer();
    clearCricketTimer();
    if (cleanupTimer) { clearTimeout(cleanupTimer); cleanupTimer = null; }
    lastOpts = { ...lastOpts, enabled: false, active: false };
    const now = ctx.currentTime || 0;
    try {
      ambMaster.gain.cancelScheduledValues(now);
      ambMaster.gain.setTargetAtTime(0.0001, now, 0.02);
    } catch { /* ignore */ }
    if (waveChain) { stopChain(waveChain); waveChain = null; }
    if (rainChain) { stopChain(rainChain); rainChain = null; }
    for (const node of transientNodes) {
      try { node.stop(now + 0.02); } catch { /* ignore */ }
    }
    transientNodes.clear();
  }

  return { update, stop };
}
