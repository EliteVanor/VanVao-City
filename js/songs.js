// The songs the game wrote itself (no copyrighted audio): the radio stations, and the notes karaoke is sung from (V_84).
// One table for both, so a note on the karaoke screen is always the note in the music. Pure data.

export const BGM_STEP_SEC = 60 / 126 / 2; // 8th-note at 126 BPM

// 64 eighth-notes = 8 bars: C | G | Am | F | C | G | F | G
const MELODY = [
  72, 0, 76, 79, 81, 0, 79, 76,   74, 0, 79, 74, 71, 0, 74, 0,
  72, 0, 76, 79, 76, 0, 72, 69,   74, 0, 72, 69, 65, 0, 0, 0,
  72, 76, 79, 0, 84, 0, 81, 79,   74, 79, 83, 0, 79, 0, 74, 0,
  77, 0, 76, 74, 72, 0, 74, 76,   74, 0, 79, 0, 71, 0, 0, 0,
];
const BASS = [
  48, 0, 55, 0, 48, 0, 55, 0,     43, 0, 50, 0, 43, 0, 50, 0,
  45, 0, 52, 0, 45, 0, 52, 0,     41, 0, 48, 0, 41, 0, 48, 0,
  48, 0, 55, 0, 48, 0, 55, 0,     43, 0, 50, 0, 43, 0, 50, 0,
  41, 0, 48, 0, 41, 0, 48, 0,     43, 0, 50, 0, 43, 0, 50, 0,
];
const CHORDS = [
  [60, 64, 67], [59, 62, 67], [57, 60, 64], [57, 60, 65],
  [60, 64, 67], [59, 62, 67], [57, 60, 65], [59, 62, 67],
];

const MEO_MELODY = [
  69, 0, 72, 76, 79, 0, 76, 72,   67, 0, 71, 74, 79, 0, 74, 71,
  65, 0, 69, 72, 76, 0, 72, 69,   64, 0, 67, 71, 76, 0, 74, 71,
  69, 72, 76, 0, 81, 0, 79, 76,   67, 71, 74, 0, 79, 0, 74, 71,
  65, 0, 72, 76, 74, 0, 72, 69,   64, 0, 67, 71, 74, 0, 0, 0,
];
const MEO_BASS = [
  45, 45, 57, 45, 45, 45, 57, 45, 43, 43, 55, 43, 43, 43, 55, 43,
  41, 41, 53, 41, 41, 41, 53, 41, 40, 40, 52, 40, 40, 40, 52, 40,
  45, 45, 57, 45, 45, 45, 57, 45, 43, 43, 55, 43, 43, 43, 55, 43,
  41, 41, 53, 41, 41, 41, 53, 41, 40, 40, 52, 40, 43, 43, 55, 43,
];

const MEO_CHORDS = [
  [57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 55, 59],
  [57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 55, 59],
];

// Mellow tropical island marimba & groove ('chill')
const CHILL_MELODY = [
  76, 0, 79, 0, 83, 0, 79, 76,    74, 0, 79, 0, 81, 0, 79, 0,
  72, 0, 76, 0, 79, 0, 76, 72,    74, 0, 76, 74, 71, 0, 0, 0,
  76, 0, 81, 0, 84, 0, 81, 79,    74, 0, 79, 0, 83, 0, 79, 0,
  77, 0, 76, 0, 74, 72, 74, 0,    76, 0, 74, 0, 72, 0, 0, 0,
];
const CHILL_BASS = [
  48, 0, 0, 55, 0, 0, 48, 0,      45, 0, 0, 52, 0, 0, 45, 0,
  41, 0, 0, 48, 0, 0, 41, 0,      43, 0, 0, 50, 0, 0, 43, 0,
  48, 0, 0, 55, 0, 0, 48, 0,      45, 0, 0, 52, 0, 0, 45, 0,
  41, 0, 0, 48, 0, 0, 41, 0,      43, 0, 0, 50, 0, 0, 55, 0,
];
const CHILL_CHORDS = [
  [60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64],
  [60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67],
];

export const RADIO_STATIONS = {
  pop: {
    melody: MELODY,
    bass: BASS,
    chords: CHORDS,
    leadWave: 'triangle',
    leadVol: 0.22,
    bassWave: 'sine',
    bassVol: 0.24,
    bassDur: 1.6,
    chillFeel: false,
  },
  meo: {
    melody: MEO_MELODY,
    bass: MEO_BASS,
    chords: MEO_CHORDS,
    leadWave: 'sawtooth',
    leadVol: 0.16,
    bassWave: 'triangle',
    bassVol: 0.18,
    bassDur: 0.85,
    chillFeel: false,
  },
  chill: {
    melody: CHILL_MELODY,
    bass: CHILL_BASS,
    chords: CHILL_CHORDS,
    leadWave: 'sine',
    leadVol: 0.18,
    bassWave: 'sine',
    bassVol: 0.2,
    bassDur: 2.2,
    chillFeel: true,
  },
};
