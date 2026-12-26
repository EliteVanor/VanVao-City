// All sounds are synthesized with WebAudio, so the repo ships no copyrighted meme audio.
// Players can upload their own meme sounds (hit sounds and per-reward sounds).

import {
  getAcArrangement,
  getRegionMusicTheme,
  midiToFreq,
  resolveAcMood,
  formatNowPlaying,
  createAcBgmEngine,
  createAmbientSoundscape,
} from './bgm-ac.js?v=124';
import { loadJSON, saveJSON } from './storage.js?v=124';
import { BGM_STEP_SEC, RADIO_STATIONS } from './songs.js?v=124';

let ctx = null;
let master = null;
let lastNode = null; // what the speakers get
let bgmGain = null;
let noiseBuf = null;
let acEngine = null;
let ambientScape = null;
let enabled = true;
const customHitBuffers = [];
const bufferCache = new Map();

const isDocHidden = () => typeof document !== 'undefined' && Boolean(document.hidden);

function readSetting(key, fallback) {
  if (typeof localStorage === 'undefined') return fallback;
  return loadJSON(key, fallback);
}

function writeSetting(key, value) {
  if (typeof localStorage === 'undefined') return;
  saveJSON(key, value);
}

export function setSoundEnabled(on) {
  enabled = Boolean(on);
  syncBgm();
}
export function isSoundEnabled() { return enabled; }

function ac() {
  if (!ctx) {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    bgmGain = ctx.createGain();
    bgmGain.gain.value = getTargetBgmGain();
    bgmGain.connect(master);
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    lastNode = comp;
    ctx.addEventListener('statechange', syncBgm);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Call from a user gesture so mobile browsers allow audio. */
export function unlockAudio() { ac(); syncBgm(); }

/**
 * V_124: what the player hears, as a stream for a clip of the 3D city: { stream, stop }. A second way out beside the
 * speakers, there only while it records. null when there is nothing to hear (sound off, not started, old browser).
 */
export function tapSound() {
  if (!enabled || !lastNode || ctx.state !== 'running' || !ctx.createMediaStreamDestination) return null;
  const tap = ctx.createMediaStreamDestination();
  lastNode.connect(tap);
  return {
    stream: tap.stream,
    stop() {
      lastNode.disconnect(tap); // only this way out: the speakers stay
      tap.stream.getTracks().forEach((t) => t.stop());
    },
  };
}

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
  // V_23 combat (synthesized, no samples)
  shot() { hiss({ dur: 0.07, vol: 0.55, type: 'bandpass', freq: 2600, freq1: 700, q: 0.9 }); tone({ type: 'square', f0: 220, f1: 70, dur: 0.07, vol: 0.18 }); },
  shotgun() { hiss({ dur: 0.18, vol: 0.8, type: 'lowpass', freq: 2400, freq1: 300 }); tone({ f0: 120, f1: 40, dur: 0.16, vol: 0.6 }); },
  sniper() { hiss({ dur: 0.22, vol: 0.7, type: 'bandpass', freq: 3200, freq1: 500, q: 0.7 }); tone({ type: 'square', f0: 300, f1: 50, dur: 0.25, vol: 0.2 }); },
  zap() { tone({ type: 'sawtooth', f0: 1400, f1: 180, dur: 0.22, vol: 0.22, vibrato: 120, vibratoRate: 60 }); hiss({ dur: 0.2, vol: 0.35, freq: 5000, q: 3 }); },
  beam() { tone({ type: 'triangle', f0: 1800, f1: 1650, dur: 0.12, vol: 0.08, vibrato: 40, vibratoRate: 30 }); },
  rocket() { hiss({ dur: 0.45, vol: 0.45, type: 'lowpass', freq: 900, freq1: 2400 }); tone({ type: 'sawtooth', f0: 90, f1: 140, dur: 0.4, vol: 0.12 }); },
  reload() { tone({ type: 'square', f0: 900, f1: 700, dur: 0.04, vol: 0.12 }); tone({ type: 'square', f0: 600, f1: 500, dur: 0.05, vol: 0.12, t: 0.12 }); },
  scopeTick() { tone({ type: 'square', f0: 2200, f1: 1900, dur: 0.03, vol: 0.12 }); }, // V_55: one scope zoom step
  hurt() { tone({ type: 'triangle', f0: 260, f1: 140, dur: 0.14, vol: 0.35 }); hiss({ dur: 0.06, vol: 0.3, type: 'lowpass', freq: 900 }); },
  // V_39: hit confirm (a dry tick) and a two-note ding when the hit knocks someone out.
  hitTick() { tone({ type: 'square', f0: 1500, f1: 1100, dur: 0.035, vol: 0.12 }); },
  killDing() { tone({ type: 'triangle', f0: 880, f1: 880, dur: 0.09, vol: 0.22 }); tone({ type: 'triangle', f0: 1320, f1: 1320, dur: 0.14, vol: 0.2, t: 0.07 }); },
  whoosh() { hiss({ dur: 0.16, vol: 0.25, freq: 400, freq1: 2400, q: 2 }); },
  punch() {
    hiss({ dur: 0.1, vol: 0.9, type: 'lowpass', freq: 1800, freq1: 300 });
    tone({ f0: 160, f1: 45, dur: 0.18, vol: 0.9 });
  },
  slap() { hiss({ dur: 0.05, vol: 0.9, type: 'bandpass', freq: 2600, freq1: 1300, q: 0.8 }); tone({ type: 'triangle', f0: 420, f1: 180, dur: 0.05, vol: 0.4 }); },
  windup() { tone({ type: 'triangle', f0: 150, f1: 620, dur: 0.48, vol: 0.22, attack: 0.05, vibrato: 10, vibratoRate: 18 }); },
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
  // V_26: a car explodes: a deep boom, a long rumble and falling debris ticks.
  blast() {
    const d = crunch();
    tone({ f0: 90, f1: 28, dur: 1.8, vol: 1.0, dest: d });
    tone({ type: 'square', f0: 60, f1: 30, dur: 0.6, vol: 0.35, dest: d });
    hiss({ dur: 1.6, vol: 0.7, type: 'lowpass', freq: 900, freq1: 60 });
    for (let i = 0; i < 5; i++) hiss({ dur: 0.05, vol: 0.18, t: 0.5 + i * 0.17 + Math.random() * 0.08, type: 'bandpass', freq: 2400 + Math.random() * 1800, q: 6 });
  },
  // V_26: metal crunch when a car hits something hard.
  crash() {
    hiss({ dur: 0.28, vol: 0.6, type: 'bandpass', freq: 1500, freq1: 500, q: 2.5 });
    tone({ type: 'square', f0: 140, f1: 55, dur: 0.22, vol: 0.35 });
    tone({ type: 'triangle', f0: 2300, f1: 1800, dur: 0.12, vol: 0.12, t: 0.03 });
  },
  // V_26: a bullet pings off a car body.
  clang() {
    tone({ type: 'triangle', f0: 1900, f1: 1500, dur: 0.12, vol: 0.18 });
    hiss({ dur: 0.04, vol: 0.18, type: 'highpass', freq: 3000 });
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
  // Cozy fishing rod swish + water bobber plop
  fishingCast() {
    hiss({ dur: 0.14, vol: 0.22, type: 'bandpass', freq: 520, freq1: 2200, q: 1.8 });
    tone({ type: 'sine', f0: 420, f1: 780, dur: 0.12, vol: 0.22, attack: 0.008 });
    tone({ type: 'sine', f0: 340, f1: 620, dur: 0.08, vol: 0.32, t: 0.18, attack: 0.003 });
    hiss({ dur: 0.12, vol: 0.24, type: 'bandpass', freq: 950, freq1: 420, q: 1.5, t: 0.18 });
  },
  // Urgent double splash + bright alert ping when a fish bites
  fishingBite() {
    hiss({ dur: 0.14, vol: 0.36, type: 'bandpass', freq: 1850, freq1: 680, q: 1.4 });
    tone({ type: 'sine', f0: 520, f1: 980, dur: 0.07, vol: 0.32, attack: 0.003 });
    tone({ type: 'triangle', f0: 880, dur: 0.16, vol: 0.3, t: 0.04, attack: 0.003 });
    tone({ type: 'sine', f0: 1318.5, dur: 0.22, vol: 0.32, t: 0.11, attack: 0.003 });
  },
  // Celebratory splash + bright 4-note catch jingle
  fishingCatch() {
    hiss({ dur: 0.22, vol: 0.34, type: 'bandpass', freq: 2200, freq1: 580, q: 1.2 });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = 0.04 + i * 0.068;
      tone({ type: 'triangle', f0: f, dur: i === 3 ? 0.45 : 0.18, vol: 0.3, t, attack: 0.004 });
      tone({ type: 'sine', f0: f * 2, dur: i === 3 ? 0.34 : 0.12, vol: 0.1, t, attack: 0.004 });
    });
  },
  // Crisp net swish + sparkling flutter for catching a butterfly/firefly
  bugCatch() {
    hiss({ dur: 0.1, vol: 0.24, type: 'bandpass', freq: 720, freq1: 2800, q: 1.9 });
    [659.25, 880, 1174.66].forEach((f, i) => {
      const t = 0.05 + i * 0.055;
      tone({ type: 'sine', f0: f, dur: i === 2 ? 0.34 : 0.15, vol: 0.26, t, attack: 0.003 });
      tone({ type: 'triangle', f0: f * 1.5, dur: 0.1, vol: 0.08, t, attack: 0.003 });
    });
  },
  // Rising rocket whistle + gentle fuse fizzle
  fireworkLaunch() {
    tone({ type: 'sine', f0: 420, f1: 1880, dur: 0.48, vol: 0.24, attack: 0.02, vibrato: 22, vibratoRate: 22 });
    hiss({ dur: 0.44, vol: 0.16, type: 'bandpass', freq: 2600, freq1: 4200, q: 2.2, attack: 0.02 });
  },
  // Warm sky burst + crackling stardust sparkles
  fireworkBoom() {
    tone({ type: 'sine', f0: 122, f1: 38, dur: 0.4, vol: 0.72, attack: 0.004 });
    hiss({ dur: 0.48, vol: 0.46, type: 'lowpass', freq: 2400, freq1: 220, attack: 0.004 });
    [1318.5, 1760, 2093, 2637].forEach((f, i) => {
      tone({ type: 'sine', f0: f, f1: f * 0.94, dur: 0.18, vol: 0.11, t: 0.07 + i * 0.06, attack: 0.004 });
    });
  },
  // Cheerful twin tram/ride bell chime
  rideBell() {
    [0, 0.16].forEach((t, idx) => {
      const base = idx === 0 ? 987.77 : 1318.5;
      tone({ type: 'sine', f0: base, dur: 0.48, vol: 0.28, t, attack: 0.003 });
      tone({ type: 'triangle', f0: base * 2, dur: 0.26, vol: 0.1, t, attack: 0.002 });
      tone({ type: 'sine', f0: base * 3, dur: 0.14, vol: 0.05, t, attack: 0.002 });
    });
  },
  // Playful happy pet chirp
  // V_81: the countryside
  moo() {
    tone({ type: 'sawtooth', f0: 150, f1: 205, dur: 0.35, vol: 0.13, attack: 0.08 });
    tone({ type: 'sawtooth', f0: 205, f1: 118, dur: 0.75, vol: 0.15, t: 0.33, attack: 0.03 });
  },
  quack() {
    for (let i = 0; i < 3; i++) tone({ type: 'sawtooth', f0: 520 - i * 25, f1: 300, dur: 0.1, vol: 0.12, t: i * 0.15, attack: 0.005 });
  },
  petHappy() {
    tone({ type: 'triangle', f0: 540, f1: 920, dur: 0.095, vol: 0.26, attack: 0.006 });
    tone({ type: 'triangle', f0: 680, f1: 1120, dur: 0.115, vol: 0.28, t: 0.1, attack: 0.006 });
    tone({ type: 'sine', f0: 880, f1: 1174.66, dur: 0.14, vol: 0.18, t: 0.21, attack: 0.006 });
  },
  // Dreamy shooting-star / rainbow harp shimmer
  wishChime() {
    [523.25, 587.33, 659.25, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
      const t = i * 0.055;
      tone({ type: 'sine', f0: f, dur: 0.48, vol: 0.2, t, attack: 0.006 });
      tone({ type: 'triangle', f0: f * 2, dur: 0.22, vol: 0.06, t, attack: 0.005 });
    });
  },
  // V_11: lucky-cat radar tink and lucky-cat jingle
  luckyCat() {
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
      tone({ type: 'triangle', f0: f, dur: 0.3, vol: 0.18, t: i * 0.07, attack: 0.004 });
      tone({ type: 'sine', f0: f * 2, dur: 0.18, vol: 0.05, t: i * 0.07 + 0.02, attack: 0.003 });
    });
  },
  // V_79: a low roll, louder and sharper when the strike was near
  thunder(vol = 1) {
    if (vol > 0.7) hiss({ dur: 0.16, vol: 0.4 * vol, type: 'highpass', freq: 1400, attack: 0.004 });
    hiss({ dur: 1.9, vol: 0.75 * vol, type: 'lowpass', freq: 260, freq1: 70, q: 0.8, attack: 0.05 });
    tone({ type: 'sine', f0: 62, f1: 34, dur: 1.5, vol: 0.5 * vol, attack: 0.04 });
    hiss({ dur: 1.1, vol: 0.4 * vol, type: 'lowpass', freq: 180, freq1: 60, t: 0.75, attack: 0.12 });
  },
  // Soft atmospheric breeze + wind-chime triad for weather shifts
  weatherChange() {
    hiss({ dur: 0.42, vol: 0.18, type: 'bandpass', freq: 420, freq1: 1350, q: 1.4, attack: 0.04 });
    [587.33, 739.99, 880].forEach((f, i) => {
      tone({ type: 'sine', f0: f, dur: 0.42, vol: 0.16, t: 0.05 + i * 0.075, attack: 0.008 });
    });
  },
};

export function play(name, arg) {
  if (!enabled || !ac() || !SFX[name]) return;
  try { SFX[name](arg); } catch (err) { console.warn(err); }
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

// ---- Synthesized playful BGM (AC cozy radio + 8-bar legacy stations, no copyrighted audio) ----
const BGM_MAX_GAIN = 0.32; // at default bgmVolume = 0.75 => 0.24
// MIDI note helper (0 = rest)
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

let bgmWanted = false;
let bgmDucked = false;
let bgmTimer = null;
let bgmStep = 0;
let bgmNextTime = 0;

function bgmNote(freq, at, dur, vol, type = 'triangle', out = bgmGain) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.03);
}

function bgmDrum(at, isKick, soft = false, out = bgmGain) {
  if (isKick) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(soft ? 105 : 125, at);
    o.frequency.exponentialRampToValueAtTime(soft ? 44 : 48, at + 0.09);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(soft ? 0.16 : 0.28, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
    o.connect(g).connect(out);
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
    src.connect(f).connect(g).connect(out);
    src.start(at, Math.random() * 0.5);
    src.stop(at + 0.06);
  }
}

function normalizeStation(station) {
  const normalized = station === 'vice' ? 'meo' : station;
  return (normalized === 'ac' || normalized === 'pop' || normalized === 'meo' || normalized === 'chill' || normalized === 'off')
    ? normalized
    : 'ac';
}

function normalizeVolume(v) {
  if (v === null || v === undefined || v === '') return 0.75;
  const n = Number(v);
  if (!Number.isFinite(n)) return 0.75;
  return Math.max(0, Math.min(1, n));
}

let radioStation = normalizeStation(readSetting('w3d-radio', 'ac')); // 'ac' | 'pop' | 'meo' | 'chill' | 'off'
let bgmVolume = normalizeVolume(readSetting('w3d-bgm-vol', 0.75));
const savedAmbient = readSetting('w3d-ambient', true);
let ambientEnabled = savedAmbient == null ? true : Boolean(savedAmbient);

const bgmMoodContext = { timeMode: 'day', weather: 'sunny', nearWater: false };
let currentAcMood = resolveAcMood(bgmMoodContext);
let currentRegionId = 'trung-tam';

function getTargetBgmGain() {
  const active = enabled && bgmWanted && radioStation !== 'off' && !isDocHidden();
  return active && !bgmDucked ? Math.max(0.0001, BGM_MAX_GAIN * bgmVolume) : 0.0001;
}

export function setRadioStation(station) {
  const next = normalizeStation(station);
  if (next !== radioStation) {
    radioStation = next;
    bgmStep = 0;
    if (radioStation !== 'ac') acEngine?.stop();
  }
  writeSetting('w3d-radio', radioStation);
  syncBgm();
}
export function getRadioStation() { return radioStation; }

export function setBgmMood(opts = {}) {
  if (typeof opts === 'string') {
    bgmMoodContext.timeMode = opts;
  } else if (opts && typeof opts === 'object') {
    if ('timeMode' in opts && opts.timeMode != null) bgmMoodContext.timeMode = opts.timeMode;
    if ('weather' in opts && opts.weather != null) bgmMoodContext.weather = opts.weather;
    if ('nearWater' in opts && opts.nearWater != null) bgmMoodContext.nearWater = Boolean(opts.nearWater);
  }
  currentAcMood = resolveAcMood(bgmMoodContext);
  syncAmbient();
}

export function getBgmMood() { return currentAcMood; }

export function setRegionTheme(districtId) {
  if (typeof districtId !== 'string' || !districtId) return;
  currentRegionId = districtId;
  acEngine?.setRegionTheme?.(districtId);
}

export function getRegionThemeId() { return currentRegionId; }

export function playRegionChime(districtId = currentRegionId) {
  if (!enabled || bgmDucked || isDocHidden() || !ctx || ctx.state !== 'running') return;
  if (radioStation === 'ac' && acEngine?.playRegionArrivalChime) {
    acEngine.playRegionArrivalChime(districtId);
    return;
  }
  const theme = getRegionMusicTheme(districtId);
  const now = ctx.currentTime + 0.02;
  theme.chime.forEach((n, idx) => {
    const f = midiToFreq(n);
    if (f <= 0) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = theme.instrument === 'marimba' ? 'sine' : 'triangle';
    o.frequency.setValueAtTime(f, now + idx * 0.11);
    g.gain.setValueAtTime(0.0001, now + idx * 0.11);
    g.gain.linearRampToValueAtTime(0.11, now + idx * 0.11 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.65);
    o.connect(g).connect(master);
    o.start(now + idx * 0.11);
    o.stop(now + idx * 0.11 + 0.7);
  });
}

export function setBgmVolume(v) {
  bgmVolume = normalizeVolume(v);
  writeSetting('w3d-bgm-vol', bgmVolume);
  syncBgm();
}

export function getBgmVolume() { return bgmVolume; }

export function setAmbientEnabled(on) {
  ambientEnabled = Boolean(on);
  writeSetting('w3d-ambient', ambientEnabled);
  syncAmbient();
}

export function isAmbientEnabled() { return ambientEnabled; }

export function getNowPlayingLabel() {
  return formatNowPlaying(radioStation, currentAcMood);
}

function syncAmbient() {
  if (!ctx) return;
  const running = ctx.state === 'running';
  const shouldInit = enabled && bgmWanted && !isDocHidden() && running && ambientEnabled && !bgmDucked;
  if (!ambientScape) {
    if (!shouldInit) return;
    ambientScape = createAmbientSoundscape(ctx, master, noise());
  }
  ambientScape.update({
    enabled,
    active: bgmWanted && !isDocHidden() && running,
    timeMode: bgmMoodContext.timeMode,
    weather: bgmMoodContext.weather,
    nearWater: bgmMoodContext.nearWater,
    ducked: bgmDucked,
    ambientEnabled,
  });
  if (!enabled || !bgmWanted || isDocHidden()) {
    ambientScape.stop();
  }
}

/** One eighth-note of a station. Karaoke plays it without the lead: the player sings that part. */
function stationStep(st, s, t, { lead = true, out = bgmGain } = {}) {
  const m = st.melody[s];
  if (m && lead) {
    if (st.chillFeel) {
      bgmNote(midi(m), t, BGM_STEP_SEC * 2.1, st.leadVol, st.leadWave, out);
      bgmNote(midi(m), t, BGM_STEP_SEC * 0.85, 0.09, 'triangle', out);
    } else {
      bgmNote(midi(m), t, BGM_STEP_SEC * 1.45, st.leadVol, st.leadWave, out);
      bgmNote(midi(m) * 2, t, BGM_STEP_SEC * 0.5, 0.05, 'sine', out);
    }
  }
  const b = st.bass[s];
  if (b) {
    bgmNote(midi(b), t, BGM_STEP_SEC * st.bassDur, st.bassVol, st.bassWave, out);
  }
  if (st.chillFeel) {
    if (s % 8 === 2 || s % 8 === 6) {
      const ch = st.chords[Math.floor(s / 8)];
      ch.forEach((n, idx) => {
        bgmNote(midi(n), t + idx * 0.022, BGM_STEP_SEC * 2.0, 0.055, idx % 2 === 0 ? 'triangle' : 'sine', out);
      });
    }
    if (s % 8 === 0 || s % 8 === 3) bgmDrum(t, true, true, out);
    else if (s % 2 === 1) bgmDrum(t, false, true, out);
  } else {
    if (s % 4 === 2) {
      const ch = st.chords[Math.floor(s / 8)];
      for (const n of ch) bgmNote(midi(n), t, BGM_STEP_SEC * 0.9, 0.055, 'sine', out);
    }
    if (s % 4 === 0) bgmDrum(t, true, false, out);
    else if (s % 2 === 1) bgmDrum(t, false, false, out);
  }
}

function scheduleBgm() {
  if (!ctx || ctx.state !== 'running' || !enabled || !bgmWanted || radioStation === 'off' || bgmDucked || isDocHidden()) return;
  if (bgmNextTime < ctx.currentTime) bgmNextTime = ctx.currentTime + 0.05;

  if (radioStation === 'ac') {
    if (!acEngine) {
      acEngine = createAcBgmEngine(ctx, bgmGain, noise());
      acEngine.setRegionTheme?.(currentRegionId);
    }
    const arr = getAcArrangement(currentAcMood);
    const stepSec = 60 / arr.bpm / 2;
    while (bgmNextTime < ctx.currentTime + 0.22) {
      acEngine.scheduleStep(bgmStep, bgmNextTime, currentAcMood);
      bgmStep = (bgmStep + 1) % arr.stepCount;
      bgmNextTime += stepSec;
    }
    return;
  }

  const st = RADIO_STATIONS[radioStation] || RADIO_STATIONS.pop;
  while (bgmNextTime < ctx.currentTime + 0.22) {
    stationStep(st, bgmStep % st.melody.length, bgmNextTime);
    bgmStep++;
    bgmNextTime += BGM_STEP_SEC;
  }
}

function syncBgm() {
  const musicActive = enabled && bgmWanted && radioStation !== 'off' && !isDocHidden();
  const anyAudioActive = enabled && bgmWanted && !isDocHidden() && (radioStation !== 'off' || ambientEnabled);
  if (bgmGain && ctx) {
    const target = getTargetBgmGain();
    bgmGain.gain.cancelScheduledValues(ctx.currentTime);
    bgmGain.gain.setTargetAtTime(target, ctx.currentTime, 0.06);
  }
  if (!musicActive || bgmDucked || radioStation !== 'ac') {
    acEngine?.stop();
  }
  if (anyAudioActive && !bgmDucked && !ctx) {
    if (!ac()) return;
  }
  if (musicActive && !bgmDucked && !bgmTimer) {
    if (!ac()) return;
    bgmNextTime = ctx.currentTime + 0.05;
    scheduleBgm();
    bgmTimer = setInterval(scheduleBgm, 80);
  } else if ((!musicActive || bgmDucked) && bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  syncAmbient();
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
  bgmDucked = Boolean(ducked);
  syncBgm();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', syncBgm);
}

// ---- V_84: karaoke. The backing of a station, a clock that follows what the player hears, and the voice. ----

/** A cat that sings one note: a buzz through a mouth that opens and closes. Off beat it sounds thinner. */
function meow(freq, dur, perfect, out) {
  const at = ctx.currentTime;
  const o = ctx.createOscillator();
  const mouth = ctx.createBiquadFilter();
  const g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(freq * 0.94, at);
  o.frequency.exponentialRampToValueAtTime(freq, at + 0.05);
  mouth.type = 'bandpass';
  mouth.Q.value = 2.2;
  mouth.frequency.setValueAtTime(500, at);
  mouth.frequency.exponentialRampToValueAtTime(perfect ? 1900 : 1200, at + 0.09);
  mouth.frequency.exponentialRampToValueAtTime(600, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(perfect ? 0.9 : 0.5, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(mouth).connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.03);
}

/**
 * Play the backing of a song `passes` times, after a count-in of `lead` seconds. Returns { now, sing, stop }.
 * `now()` is the second of the song the player hears. With the sound off it runs on the page clock, so the
 * game stays playable without sound.
 */
export function startKaraoke(id, passes, lead) {
  const st = RADIO_STATIONS[id];
  const c = enabled ? ac() : null;
  if (!c || c.state !== 'running') {
    const t0 = performance.now();
    return { now: () => (performance.now() - t0) / 1000, sing() {}, stop() {} };
  }
  const out = c.createGain();
  out.gain.value = 0.42 * Math.max(0.4, bgmVolume);
  out.connect(master);
  const t0 = c.currentTime + 0.1;
  const steps = st.melody.length * passes;
  const count = Math.round(lead / BGM_STEP_SEC / 2); // sticks on the quarter notes before the song
  for (let i = 1; i <= Math.min(4, count); i++) bgmDrum(t0 + lead - i * 2 * BGM_STEP_SEC, false, false, out);
  let next = 0;
  const plan = () => {
    while (next < steps && t0 + lead + next * BGM_STEP_SEC < c.currentTime + 0.3) {
      stationStep(st, next % st.melody.length, Math.max(c.currentTime, t0 + lead + next * BGM_STEP_SEC), { lead: false, out });
      next++;
    }
  };
  plan();
  const timer = setInterval(plan, 80);
  return {
    now: () => c.currentTime - t0 - Math.min(0.3, c.outputLatency || c.baseLatency || 0),
    sing: (note, perfect) => meow(midi(note), BGM_STEP_SEC * 1.5, perfect, out),
    stop() {
      clearInterval(timer);
      out.gain.setTargetAtTime(0, c.currentTime, 0.04);
      setTimeout(() => out.disconnect(), 400);
    },
  };
}
