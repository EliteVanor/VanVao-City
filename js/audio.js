// All sounds are synthesized with WebAudio, so the repo ships no copyrighted meme audio.
// Players can upload their own meme sounds (hit sounds and per-reward sounds).

let ctx = null;
let master = null;
let bgmGain = null;
let noiseBuf = null;
let enabled = true;
const customHitBuffers = [];
const bufferCache = new Map();

export function setSoundEnabled(on) {
  enabled = on;
  syncBgm();
}
export function isSoundEnabled() { return enabled; }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    bgmGain = ctx.createGain();
    bgmGain.gain.value = BGM_VOL;
    bgmGain.connect(master);
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    ctx.addEventListener('statechange', syncBgm);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Call from a user gesture so mobile browsers allow audio. */
export function unlockAudio() { ac(); syncBgm(); }

function noise() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function env(gain, t0, attack, dur, vol) {
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

function tone({ type = 'sine', f0, f1 = f0, dur = 0.2, vol = 0.5, t = 0, attack = 0.005, vibrato = 0, vibratoRate = 6, dest }) {
  const now = ctx.currentTime + t;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, now);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), now + dur);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = vibratoRate;
    lg.gain.value = vibrato;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(now);
    lfo.stop(now + dur + 0.05);
  }
  env(g, now, attack, dur, vol);
  o.connect(g).connect(dest || master);
  o.start(now);
  o.stop(now + dur + 0.05);
}

function hiss({ dur = 0.1, vol = 0.5, t = 0, type = 'bandpass', freq = 1000, freq1 = freq, q = 1, attack = 0.002 }) {
  const now = ctx.currentTime + t;
  const src = ctx.createBufferSource();
  src.buffer = noise();
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, now);
  f.frequency.exponentialRampToValueAtTime(freq1, now + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, now, attack, dur, vol);
  src.connect(f).connect(g).connect(master);
  src.start(now, Math.random() * 0.5);
  src.stop(now + dur + 0.05);
}

function crunch() {
  const ws = ctx.createWaveShaper();
  const n = 256;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 4); }
  ws.curve = curve;
  ws.connect(master);
  return ws;
}

const SFX = {
  whoosh() { hiss({ dur: 0.16, vol: 0.25, freq: 400, freq1: 2400, q: 2 }); },
  punch() {
    hiss({ dur: 0.1, vol: 0.9, type: 'lowpass', freq: 1800, freq1: 300 });
    tone({ f0: 160, f1: 45, dur: 0.18, vol: 0.9 });
  },
  kick() {
    tone({ f0: 110, f1: 30, dur: 0.32, vol: 1 });
    hiss({ dur: 0.14, vol: 0.6, freq: 700, freq1: 200, q: 1.5 });
  },
  // the lamp: a thick "whomp" plus an electric buzz as the light flickers
  lamp() {
    tone({ f0: 140, f1: 60, dur: 0.2, vol: 0.8 });
    tone({ type: 'sawtooth', f0: 120, f1: 118, dur: 0.35, vol: 0.12, t: 0.03, vibrato: 30, vibratoRate: 50 });
    hiss({ dur: 0.25, vol: 0.25, freq: 4000, q: 4, t: 0.03 });
  },
  quack() {
    tone({ type: 'sawtooth', f0: 520, f1: 380, dur: 0.16, vol: 0.25 });
    tone({ type: 'sawtooth', f0: 500, f1: 360, dur: 0.18, vol: 0.22, t: 0.2 });
  },
  bonk() {
    tone({ type: 'triangle', f0: 620, f1: 260, dur: 0.14, vol: 0.8 });
    tone({ f0: 900, f1: 1700, dur: 0.12, vol: 0.35, t: 0.03 });
    tone({ f0: 1700, f1: 1000, dur: 0.15, vol: 0.3, t: 0.15 });
  },
  boing() { tone({ f0: 180, f1: 640, dur: 0.5, vol: 0.5, vibrato: 50, vibratoRate: 14 }); },
  thud() { tone({ f0: 90, f1: 35, dur: 0.25, vol: 0.9 }); hiss({ dur: 0.1, vol: 0.5, type: 'lowpass', freq: 600 }); },
  // Deep cinematic "boom" with distortion, for crits.
  boom() {
    const d = crunch();
    tone({ f0: 75, f1: 32, dur: 1.4, vol: 0.9, dest: d });
    tone({ type: 'triangle', f0: 150, f1: 60, dur: 0.9, vol: 0.5, dest: d });
    hiss({ dur: 0.9, vol: 0.5, type: 'lowpass', freq: 400, freq1: 80 });
  },
  ding() {
    [0, 0.35].forEach((t) => {
      tone({ f0: 1320, dur: 1.1, vol: 0.35, t });
      tone({ f0: 1980, dur: 0.8, vol: 0.18, t });
      tone({ f0: 3300, dur: 0.4, vol: 0.08, t });
    });
  },
  slideWhistleUp() { tone({ f0: 380, f1: 1900, dur: 1.6, vol: 0.3, attack: 0.08, vibrato: 25, vibratoRate: 7 }); },
  slideWhistleDown() { tone({ f0: 1700, f1: 300, dur: 1.2, vol: 0.25, attack: 0.05, vibrato: 20, vibratoRate: 7 }); },
  // "Aaaaah" heavenly choir: detuned saws through vowel-ish filters.
  choir() {
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(0.35, now + 0.8);
    out.gain.setValueAtTime(0.35, now + 2.4);
    out.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 800; f1.Q.value = 4;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 5;
    f1.connect(out); f2.connect(out); out.connect(master);
    [220, 277.18, 329.63, 440, 554.37].forEach((f) => {
      [-7, 7].forEach((cents) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = cents;
        o.connect(f1); o.connect(f2);
        o.start(now); o.stop(now + 3.7);
      });
    });
    [0, 0.6, 1.2, 1.8].forEach((t) => tone({ f0: 1760 * (1 + t / 4), dur: 0.6, vol: 0.06, t }));
  },
  airhorn() {
    const d = crunch();
    [[0, 0.2], [0.26, 0.2], [0.52, 0.75]].forEach(([t, dur]) => {
      [466, 470, 932].forEach((f) => tone({ type: 'sawtooth', f0: f, f1: f * 0.98, dur, vol: 0.12, t, attack: 0.01, vibrato: 8, vibratoRate: 30, dest: d }));
    });
  },
  pop() { tone({ f0: 500, f1: 1400, dur: 0.08, vol: 0.4 }); },
  poof() { hiss({ dur: 0.5, vol: 0.5, type: 'lowpass', freq: 2000, freq1: 200 }); },
  // 3D world SFX
  honk() {
    tone({ type: 'sawtooth', f0: 392, f1: 390, dur: 0.18, vol: 0.22 });
    tone({ type: 'sawtooth', f0: 494, f1: 492, dur: 0.18, vol: 0.22 });
    tone({ type: 'sawtooth', f0: 392, f1: 390, dur: 0.26, vol: 0.22, t: 0.22 });
    tone({ type: 'sawtooth', f0: 494, f1: 492, dur: 0.26, vol: 0.22, t: 0.22 });
  },
  door() {
    tone({ f0: 210, f1: 85, dur: 0.11, vol: 0.55 });
    hiss({ dur: 0.07, vol: 0.35, type: 'lowpass', freq: 900, t: 0.02 });
  },
  jump() { tone({ f0: 240, f1: 560, dur: 0.16, vol: 0.35 }); },
  pickup() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone({ type: 'triangle', f0: f, dur: 0.22, vol: 0.35, t: i * 0.075 });
    });
  },
  siren() {
    tone({ type: 'triangle', f0: 620, f1: 940, dur: 0.32, vol: 0.22 });
    tone({ type: 'triangle', f0: 940, f1: 620, dur: 0.32, vol: 0.22, t: 0.32 });
  },
  taskDone() {
    [392.0, 493.88, 587.33].forEach((f, i) => {
      const t = i * 0.08;
      tone({ type: 'triangle', f0: f, dur: 0.2, vol: 0.34, t });
      tone({ type: 'sine', f0: f * 2, dur: 0.14, vol: 0.1, t });
    });
    [783.99, 987.77, 1174.66].forEach((f, idx) => {
      tone({ type: 'triangle', f0: f, dur: 0.52, vol: idx === 0 ? 0.36 : 0.16, t: 0.24 });
    });
  },
  confetti() {
    tone({ f0: 260, f1: 980, dur: 0.09, vol: 0.44 });
    hiss({ dur: 0.14, vol: 0.42, type: 'bandpass', freq: 2400, freq1: 5200, q: 1.5 });
    hiss({ dur: 0.32, vol: 0.15, type: 'highpass', freq: 4600, t: 0.05 });
    [1318.5, 1760, 2093, 2637, 3136].forEach((f, i) => {
      tone({ type: 'sine', f0: f, f1: f * 1.06, dur: 0.14, vol: 0.18, t: 0.05 + i * 0.055 });
    });
  },
  // Energetic rising synth whoosh + warm sub hum for Nitro boost
  nitro() {
    hiss({ dur: 0.42, vol: 0.42, type: 'bandpass', freq: 340, freq1: 3600, q: 2.2, attack: 0.02 });
    tone({ type: 'sine', f0: 78, f1: 138, dur: 0.44, vol: 0.56, attack: 0.025 });
    tone({ type: 'sawtooth', f0: 150, f1: 680, dur: 0.38, vol: 0.2, attack: 0.02, vibrato: 18, vibratoRate: 24 });
    tone({ type: 'triangle', f0: 520, f1: 1180, dur: 0.24, vol: 0.15, t: 0.06, attack: 0.015 });
  },
  // Playful short filtered tire-chirp for vehicle drift
  drift() {
    hiss({ dur: 0.17, vol: 0.34, type: 'bandpass', freq: 1850, freq1: 2850, q: 6.5, attack: 0.008 });
    tone({ type: 'triangle', f0: 880, f1: 1340, dur: 0.11, vol: 0.18, attack: 0.006, vibrato: 42, vibratoRate: 36 });
    tone({ type: 'sine', f0: 1260, f1: 760, dur: 0.09, vol: 0.12, t: 0.085, attack: 0.004 });
  },
  // Bubbly water-balloon pop + splashing water noise
  splash() {
    tone({ type: 'sine', f0: 360, f1: 1020, dur: 0.055, vol: 0.46, attack: 0.002 });
    hiss({ dur: 0.28, vol: 0.5, type: 'bandpass', freq: 2500, freq1: 620, q: 1.4, t: 0.018, attack: 0.004 });
    [520, 740, 640, 960, 1180].forEach((f, i) => {
      tone({ type: 'sine', f0: f, f1: f * 1.42, dur: 0.075, vol: 0.2, t: 0.035 + i * 0.04, attack: 0.004 });
    });
  },
  // Crisp two-stage mechanical camera shutter click
  shutter() {
    hiss({ dur: 0.024, vol: 0.55, type: 'highpass', freq: 3400, attack: 0.001 });
    tone({ type: 'triangle', f0: 1850, f1: 420, dur: 0.024, vol: 0.34, attack: 0.001 });
    hiss({ dur: 0.03, vol: 0.48, type: 'bandpass', freq: 2600, q: 2.2, t: 0.068, attack: 0.001 });
    tone({ type: 'triangle', f0: 980, f1: 260, dur: 0.032, vol: 0.32, t: 0.068, attack: 0.001 });
  },
  // Joyful ascending C-major-9th arpeggio chime for Stunt Jumps
  stunt() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((f, i) => {
      const t = i * 0.062;
      const isLast = i === notes.length - 1;
      tone({ type: 'triangle', f0: f, dur: isLast ? 0.52 : 0.24, vol: isLast ? 0.34 : 0.28, t });
      tone({ type: 'sine', f0: f * 2, dur: isLast ? 0.38 : 0.14, vol: 0.09, t });
    });
  },
  // Attention-grabbing bright twin-bell chime for Street Events
  event() {
    [783.99, 1046.5].forEach((f, i) => {
      const t = i * 0.16;
      tone({ type: 'sine', f0: f, dur: 0.55, vol: 0.34, t, attack: 0.003 });
      tone({ type: 'triangle', f0: f * 2, dur: 0.34, vol: 0.14, t, attack: 0.002 });
      tone({ type: 'sine', f0: f * 3, dur: 0.18, vol: 0.06, t, attack: 0.002 });
    });
  },
  // Funky bouncy 4-note bass/synth groove hit for Boombox toy
  boombox() {
    tone({ type: 'sine', f0: 138, f1: 44, dur: 0.12, vol: 0.55, t: 0 });
    tone({ type: 'sine', f0: 132, f1: 44, dur: 0.12, vol: 0.5, t: 0.24 });
    [130.81, 155.56, 174.61, 196.0].forEach((f, i) => {
      const t = i * 0.115;
      tone({ type: 'sawtooth', f0: f, f1: f * 1.02, dur: 0.11, vol: 0.2, t, attack: 0.004 });
      tone({ type: 'triangle', f0: f * 2, dur: 0.1, vol: 0.18, t, attack: 0.004 });
    });
    hiss({ dur: 0.04, vol: 0.16, type: 'highpass', freq: 6200, t: 0.115 });
    hiss({ dur: 0.05, vol: 0.18, type: 'highpass', freq: 6200, t: 0.345 });
    [392.0, 466.16, 587.33].forEach((f) => {
      tone({ type: 'triangle', f0: f, dur: 0.22, vol: 0.15, t: 0.345, attack: 0.006 });
    });
  },
  // Bouncy rubber soccer kick SFX
  kickBall() {
    tone({ type: 'sine', f0: 155, f1: 58, dur: 0.14, vol: 0.65, attack: 0.003 });
    hiss({ dur: 0.06, vol: 0.32, type: 'lowpass', freq: 920, freq1: 260 });
  },
  // Festive stadium whistle + fanfare chord for scoring a goal
  goal() {
    tone({ type: 'sine', f0: 2560, f1: 2820, dur: 0.22, vol: 0.18, attack: 0.01, vibrato: 65, vibratoRate: 32 });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = 0.09 + i * 0.075;
      tone({ type: 'triangle', f0: f, dur: i === 3 ? 0.55 : 0.2, vol: 0.32, t, attack: 0.005 });
    });
  },
};

export function play(name) {
  if (!enabled || !ac() || !SFX[name]) return;
  try { SFX[name](); } catch (err) { console.warn(err); }
}

// ---- Uploaded sounds ----
async function decode(blob) {
  if (!blob || !ac()) return null;
  try {
    const arr = await blob.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  } catch {
    return null;
  }
}

export async function playBlob(key, blob) {
  if (!enabled || !blob || !ac()) return;
  let buf = bufferCache.get(key);
  if (!buf) { buf = await decode(blob); if (buf) bufferCache.set(key, buf); }
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(master);
  src.start();
}

export async function setCustomHitSounds(blobs) {
  customHitBuffers.length = 0;
  for (const b of blobs) { const buf = await decode(b); if (buf) customHitBuffers.push(buf); }
}

/** Plays a random uploaded hit sound. Returns false if there are none. */
export function playCustomHit(chance = 0.5) {
  if (!enabled || !customHitBuffers.length || Math.random() > chance || !ac()) return false;
  const src = ctx.createBufferSource();
  src.buffer = customHitBuffers[Math.floor(Math.random() * customHitBuffers.length)];
  src.connect(master);
  src.start();
  return true;
}

// ---- Synthesized playful BGM (8-bar C-major loop, no copyrighted audio) ----
const BGM_VOL = 0.24;
const BGM_STEP_SEC = 60 / 126 / 2; // 8th-note at 126 BPM
// MIDI note helper (0 = rest)
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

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

let bgmWanted = false;
let bgmDucked = false;
let bgmTimer = null;
let bgmStep = 0;
let bgmNextTime = 0;

function bgmNote(freq, at, dur, vol, type = 'triangle') {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(bgmGain);
  o.start(at);
  o.stop(at + dur + 0.03);
}

function bgmDrum(at, isKick, soft = false) {
  if (isKick) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(soft ? 105 : 125, at);
    o.frequency.exponentialRampToValueAtTime(soft ? 44 : 48, at + 0.09);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(soft ? 0.16 : 0.28, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
    o.connect(g).connect(bgmGain);
    o.start(at);
    o.stop(at + 0.13);
  } else {
    const src = ctx.createBufferSource();
    src.buffer = noise();
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = soft ? 6200 : 5500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(soft ? 0.035 : 0.07, at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
    src.connect(f).connect(g).connect(bgmGain);
    src.start(at, Math.random() * 0.5);
    src.stop(at + 0.06);
  }
}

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

const RADIO_STATIONS = {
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

let radioStation = 'pop'; // 'pop' | 'meo' | 'chill' | 'off'

export function setRadioStation(station) {
  const normalized = station === 'vice' ? 'meo' : station;
  radioStation = (normalized === 'pop' || normalized === 'meo' || normalized === 'chill' || normalized === 'off')
    ? normalized
    : 'pop';
  syncBgm();
}
export function getRadioStation() { return radioStation; }

function scheduleBgm() {
  if (!ctx || ctx.state !== 'running' || !enabled || !bgmWanted || radioStation === 'off' || document.hidden) return;
  if (bgmNextTime < ctx.currentTime) bgmNextTime = ctx.currentTime + 0.05;
  const st = RADIO_STATIONS[radioStation] || RADIO_STATIONS.pop;
  while (bgmNextTime < ctx.currentTime + 0.22) {
    const s = bgmStep % st.melody.length;
    const t = bgmNextTime;
    const m = st.melody[s];
    if (m) {
      if (st.chillFeel) {
        bgmNote(midi(m), t, BGM_STEP_SEC * 2.1, st.leadVol, st.leadWave);
        bgmNote(midi(m), t, BGM_STEP_SEC * 0.85, 0.09, 'triangle');
      } else {
        bgmNote(midi(m), t, BGM_STEP_SEC * 1.45, st.leadVol, st.leadWave);
        bgmNote(midi(m) * 2, t, BGM_STEP_SEC * 0.5, 0.05, 'sine');
      }
    }
    const b = st.bass[s];
    if (b) {
      bgmNote(midi(b), t, BGM_STEP_SEC * st.bassDur, st.bassVol, st.bassWave);
    }
    if (st.chillFeel) {
      if (s % 8 === 2 || s % 8 === 6) {
        const ch = st.chords[Math.floor(s / 8)];
        ch.forEach((n, idx) => {
          bgmNote(midi(n), t + idx * 0.022, BGM_STEP_SEC * 2.0, 0.055, idx % 2 === 0 ? 'triangle' : 'sine');
        });
      }
      if (s % 8 === 0 || s % 8 === 3) bgmDrum(t, true, true);
      else if (s % 2 === 1) bgmDrum(t, false, true);
    } else {
      if (s % 4 === 2) {
        const ch = st.chords[Math.floor(s / 8)];
        for (const n of ch) bgmNote(midi(n), t, BGM_STEP_SEC * 0.9, 0.055, 'sine');
      }
      if (s % 4 === 0) bgmDrum(t, true);
      else if (s % 2 === 1) bgmDrum(t, false);
    }
    bgmStep++;
    bgmNextTime += BGM_STEP_SEC;
  }
}

function syncBgm() {
  const active = enabled && bgmWanted && radioStation !== 'off' && !document.hidden;
  if (bgmGain && ctx) {
    const target = active && !bgmDucked ? BGM_VOL : 0.0001;
    bgmGain.gain.cancelScheduledValues(ctx.currentTime);
    bgmGain.gain.setTargetAtTime(target, ctx.currentTime, 0.06);
  }
  if (active && !bgmTimer) {
    if (!ac()) return;
    bgmNextTime = ctx.currentTime + 0.05;
    scheduleBgm();
    bgmTimer = setInterval(scheduleBgm, 80);
  } else if (!active && bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

export function startBgm() {
  bgmWanted = true;
  syncBgm();
}

export function stopBgm() {
  bgmWanted = false;
  syncBgm();
}

export function setBgmDucked(ducked) {
  bgmDucked = ducked;
  syncBgm();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', syncBgm);
}
