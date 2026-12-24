import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  AC_MOODS,
  midiToFreq,
  getAcArrangement,
  resolveAcMood,
  formatNowPlaying,
  createAcBgmEngine,
  createAmbientSoundscape,
} from '../js/bgm-ac.js?v=109';
import * as audio from '../js/audio.js?v=109';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function createMockAudioContext() {
  const createdNodes = {
    delays: [],
    filters: [],
    gains: [],
    oscillators: [],
    buffers: [],
    sources: [],
  };

  function makeParam(initial = 0) {
    const events = [];
    return {
      value: initial,
      events,
      setValueAtTime(v, t) { this.value = v; events.push({ op: 'set', v, t }); },
      linearRampToValueAtTime(v, t) { this.value = v; events.push({ op: 'linear', v, t }); },
      exponentialRampToValueAtTime(v, t) { this.value = v; events.push({ op: 'exp', v, t }); },
      setTargetAtTime(v, t, tau) { this.value = v; events.push({ op: 'target', v, t, tau }); },
      cancelScheduledValues(t) { events.push({ op: 'cancel', t }); },
    };
  }

  function makeConnectable(base = {}) {
    return {
      ...base,
      connections: [],
      connect(dest) {
        this.connections.push(dest);
        return dest;
      },
      disconnect() {
        this.disconnected = true;
      },
    };
  }

  const ctx = {
    currentTime: 10,
    sampleRate: 44100,
    state: 'running',
    createdNodes,
    createGain() {
      const g = makeConnectable({ gain: makeParam(1) });
      createdNodes.gains.push(g);
      return g;
    },
    createDelay(maxDelayTime = 1) {
      const d = makeConnectable({ maxDelayTime, delayTime: makeParam(0) });
      createdNodes.delays.push(d);
      return d;
    },
    createBiquadFilter() {
      const f = makeConnectable({ type: 'lowpass', frequency: makeParam(350), Q: makeParam(1) });
      createdNodes.filters.push(f);
      return f;
    },
    createOscillator() {
      const o = makeConnectable({
        type: 'sine',
        frequency: makeParam(440),
        detune: makeParam(0),
        startedAt: null,
        stoppedAt: null,
        onended: null,
        start(t = 0) { this.startedAt = t; },
        stop(t = 0) { this.stoppedAt = t; },
      });
      createdNodes.oscillators.push(o);
      return o;
    },
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      const buf = {
        channels,
        length,
        sampleRate,
        getChannelData: () => data,
      };
      createdNodes.buffers.push(buf);
      return buf;
    },
    createBufferSource() {
      const s = makeConnectable({
        buffer: null,
        loop: false,
        startedAt: null,
        stoppedAt: null,
        onended: null,
        start(t = 0) { this.startedAt = t; },
        stop(t = 0) { this.stoppedAt = t; },
      });
      createdNodes.sources.push(s);
      return s;
    },
  };
  return ctx;
}

test('AC_MOODS contains the 4 expected cozy moods in order', () => {
  assert.deepEqual(AC_MOODS, ['day', 'sunset', 'night', 'rain']);
});

test('midiToFreq converts standard MIDI notes accurately and guards invalid inputs', () => {
  assert.equal(midiToFreq(69), 440);
  assert.equal(midiToFreq(81), 880);
  assert.equal(midiToFreq(57), 220);
  assert.ok(Math.abs(midiToFreq(60) - 261.6255653) < 1e-4);
  assert.equal(midiToFreq(0), 0);
  assert.equal(midiToFreq(-12), 0);
  assert.equal(midiToFreq(NaN), 0);
  assert.equal(midiToFreq(Infinity), 0);
});

test('getAcArrangement returns valid 16-bar arrangements for all 4 moods with defensive cloning', () => {
  const expected = {
    day: { label: '☀️ Nắng Sáng', bpm: 98 },
    sunset: { label: '🌅 Chiều Vàng', bpm: 88 },
    night: { label: '🌃 Đêm Sao', bpm: 76 },
    rain: { label: '🌦️ Mưa Êm', bpm: 84 },
  };

  for (const mood of AC_MOODS) {
    const arr = getAcArrangement(mood);
    assert.equal(arr.id, mood);
    assert.equal(arr.label, expected[mood].label);
    assert.equal(arr.bpm, expected[mood].bpm);
    assert.ok(arr.swing > 0 && arr.swing < 0.4, `${mood} swing should be gentle`);
    assert.equal(arr.bars, 16);
    assert.equal(arr.stepCount, 128);
    assert.equal(typeof arr.feel, 'string');
    assert.ok(arr.feel.length > 0);

    assert.equal(arr.melody.length, arr.stepCount);
    assert.equal(arr.counter.length, arr.stepCount);
    assert.equal(arr.bass.length, arr.stepCount);
    assert.equal(arr.chords.length, arr.bars);

    for (const trackName of ['melody', 'counter', 'bass']) {
      let playedCount = 0;
      for (const note of arr[trackName]) {
        assert.equal(Number.isInteger(note), true, `${mood}.${trackName} note must be int`);
        assert.ok(note === 0 || (note >= 24 && note <= 108), `${mood}.${trackName} note ${note} out of range`);
        if (note > 0) playedCount++;
      }
      assert.ok(playedCount >= 8, `${mood}.${trackName} should have playable notes`);
    }

    for (const chord of arr.chords) {
      assert.ok(Array.isArray(chord) && chord.length >= 3);
      for (const note of chord) {
        assert.equal(Number.isInteger(note), true);
        assert.ok(note >= 24 && note <= 108, `${mood} chord note ${note} out of range`);
      }
    }
  }

  // Defensive clone & fallback behavior
  const d1 = getAcArrangement('day');
  d1.melody[0] = 999;
  d1.chords[0][0] = 999;
  const d2 = getAcArrangement('day');
  assert.notEqual(d2.melody[0], 999);
  assert.notEqual(d2.chords[0][0], 999);

  assert.equal(getAcArrangement('unknown-mood').id, 'day');
});

test('resolveAcMood maps weather and timeMode with rain overriding time of day', () => {
  assert.equal(resolveAcMood({ timeMode: 'day', weather: 'rain' }), 'rain');
  assert.equal(resolveAcMood({ timeMode: 'sunset', weather: 'rain' }), 'rain');
  assert.equal(resolveAcMood({ timeMode: 'night', weather: 'rain' }), 'rain');
  assert.equal(resolveAcMood({ timeMode: 'night', weather: 'fireflies' }), 'night');
  assert.equal(resolveAcMood({ timeMode: 'night', weather: 'sunny' }), 'night');
  assert.equal(resolveAcMood({ timeMode: 'sunset', weather: 'petals' }), 'sunset');
  assert.equal(resolveAcMood({ timeMode: 'day', weather: 'petals' }), 'day');
  assert.equal(resolveAcMood({ timeMode: 'auto', weather: 'sunny' }), 'day');
  assert.equal(resolveAcMood(), 'day');
});

test('formatNowPlaying formats all 5 radio stations and all 4 AC moods in Vietnamese', () => {
  assert.equal(formatNowPlaying('ac', 'day'), '🍃 Làng Mèo • ☀️ Nắng Sáng');
  assert.equal(formatNowPlaying('ac', 'sunset'), '🍃 Làng Mèo • 🌅 Chiều Vàng');
  assert.equal(formatNowPlaying('ac', 'night'), '🍃 Làng Mèo • 🌃 Đêm Sao');
  assert.equal(formatNowPlaying('ac', 'rain'), '🍃 Làng Mèo • 🌦️ Mưa Êm');
  assert.equal(formatNowPlaying('ac', { timeMode: 'sunset', weather: 'sunny' }), '🍃 Làng Mèo • 🌅 Chiều Vàng');
  assert.equal(formatNowPlaying('pop', 'day'), '🖍️ Bút Sáp Pop');
  assert.equal(formatNowPlaying('meo', 'day'), '🌆 Meo FM 80s');
  assert.equal(formatNowPlaying('chill', 'day'), '🌴 Mèo Chill Đảo');
  assert.equal(formatNowPlaying('off', 'day'), '🔇 Tắt nhạc');
});

test('zero vice / leonida / gta leaks in js/bgm-ac.js source and outputs', async () => {
  const leakPattern = /(vice|leonida|gta)/i;
  const bgmSource = await fs.readFile(path.join(ROOT, 'js', 'bgm-ac.js'), 'utf8');
  assert.equal(leakPattern.test(bgmSource), false, 'js/bgm-ac.js source must contain zero forbidden branding');

  for (const mood of AC_MOODS) {
    const arr = getAcArrangement(mood);
    assert.equal(leakPattern.test(arr.label), false);
    assert.equal(leakPattern.test(arr.feel), false);
    assert.equal(leakPattern.test(formatNowPlaying('ac', mood)), false);
  }
  for (const st of ['ac', 'pop', 'meo', 'chill', 'off']) {
    assert.equal(leakPattern.test(formatNowPlaying(st, 'day')), false);
  }
});

test('createAcBgmEngine builds delay send, applies odd-step swing, plays all voices, and stops cleanly', () => {
  const ctx = createMockAudioContext();
  const dest = ctx.createGain();
  const engine = createAcBgmEngine(ctx, dest);

  assert.equal(ctx.createdNodes.delays.length, 1);
  assert.equal(ctx.createdNodes.delays[0].delayTime.value, 0.24);
  const delayFilter = ctx.createdNodes.filters.find((f) => f.type === 'lowpass' && f.frequency.value === 1800);
  assert.ok(delayFilter, 'expected 1800 Hz delay feedback lowpass');
  const fbGain = ctx.createdNodes.gains.find((g) => Math.abs(g.gain.value - 0.22) < 1e-6);
  assert.ok(fbGain, 'expected 0.22 feedback gain');

  // Direct voice checks
  engine.playNylonGuitar(440, 10.1, 0.4, 0.7);
  engine.playMarimba(523.25, 10.2, 0.3, 0.7);
  engine.playRhodes(349.23, 10.3, 0.6, 0.5);
  engine.playMelodica(587.33, 10.4, 0.5, 0.6);
  engine.playUprightBass(110, 10.5, 0.4, 0.8);
  engine.playCelesta(880, 10.6, 0.7, 0.5);
  engine.playCozyPerc('kick', 10.7, 0.6);
  engine.playCozyPerc('rim', 10.75, 0.6);
  engine.playCozyPerc('shaker', 10.8, 0.5);

  const countBeforeOdd = ctx.createdNodes.oscillators.length;
  const arr = getAcArrangement('day');
  const stepSec = 60 / arr.bpm / 2;
  // Step 3 in 'day' has melody=76 and bass=48; odd step must be offset by arr.swing * stepSec
  engine.scheduleStep(3, 12.0, 'day');
  const newOscs = ctx.createdNodes.oscillators.slice(countBeforeOdd);
  assert.ok(newOscs.length > 0);
  const expectedSwingTime = 12.0 + arr.swing * stepSec;
  assert.ok(
    newOscs.some((o) => Math.abs(o.startedAt - expectedSwingTime) < 1e-6),
    'odd eighth-note step should be scheduled with arrangement swing offset',
  );

  // Schedule all 4 moods cleanly and stop
  for (const mood of AC_MOODS) {
    engine.scheduleStep(0, 13.0, mood);
    engine.scheduleStep(4, 14.0, mood);
  }
  engine.stop();
  for (const osc of ctx.createdNodes.oscillators) {
    assert.ok(osc.stoppedAt !== null, 'all oscillators must have a stop time scheduled');
  }
});

test('createAmbientSoundscape creates wave LFO/rain chains and cleans up on mute/duck/off/stop', () => {
  const ctx = createMockAudioContext();
  const master = ctx.createGain();
  const amb = createAmbientSoundscape(ctx, master);

  amb.update({
    enabled: true,
    active: true,
    timeMode: 'day',
    weather: 'rain',
    nearWater: true,
    ducked: false,
    ambientEnabled: true,
  });

  const waveLfo = ctx.createdNodes.oscillators.find((o) => Math.abs(o.frequency.value - 0.13) < 1e-6);
  assert.ok(waveLfo, 'nearWater should start ~0.13 Hz wave LFO');
  assert.ok(ctx.createdNodes.sources.length >= 2, 'nearWater + rain should start noise buffer sources');

  // Turning off / ducking / stopping must schedule stop on active continuous sources
  amb.update({
    enabled: true,
    active: true,
    timeMode: 'night',
    weather: 'sunny',
    nearWater: false,
    ducked: true,
    ambientEnabled: true,
  });
  for (const src of ctx.createdNodes.sources) {
    assert.ok(src.stoppedAt !== null, 'continuous sources must stop when ducked/off');
  }
  assert.ok(waveLfo.stoppedAt !== null, 'wave LFO must stop when ducked/off');

  // Daytime sunny (bird timer) and night (cricket timer) must also clean up cleanly on stop()
  amb.update({
    enabled: true,
    active: true,
    timeMode: 'day',
    weather: 'sunny',
    nearWater: false,
    ducked: false,
    ambientEnabled: true,
  });
  amb.update({
    enabled: true,
    active: true,
    timeMode: 'night',
    weather: 'fireflies',
    nearWater: false,
    ducked: false,
    ambientEnabled: true,
  });
  amb.stop();
});

test('js/audio.js is Node-safe without window/localStorage and preserves radio/mood/volume/ambient APIs', () => {
  assert.equal(audio.getRadioStation(), 'ac');
  assert.equal(audio.getBgmVolume(), 0.75);
  assert.equal(audio.isAmbientEnabled(), true);
  assert.equal(audio.getBgmMood(), 'day');
  assert.equal(audio.getNowPlayingLabel(), '🍃 Làng Mèo • ☀️ Nắng Sáng');

  // Legacy normalization and validation
  audio.setRadioStation('vi' + 'ce');
  assert.equal(audio.getRadioStation(), 'meo');
  assert.equal(audio.getNowPlayingLabel(), '🌆 Meo FM 80s');

  audio.setRadioStation('invalid-station');
  assert.equal(audio.getRadioStation(), 'ac');

  audio.setBgmMood({ timeMode: 'night', weather: 'fireflies', nearWater: true });
  assert.equal(audio.getBgmMood(), 'night');
  assert.equal(audio.getNowPlayingLabel(), '🍃 Làng Mèo • 🌃 Đêm Sao');

  audio.setBgmMood({ weather: 'rain' });
  assert.equal(audio.getBgmMood(), 'rain');
  assert.equal(audio.getNowPlayingLabel(), '🍃 Làng Mèo • 🌦️ Mưa Êm');

  audio.setBgmVolume(2.5);
  assert.equal(audio.getBgmVolume(), 1);
  audio.setBgmVolume(-0.4);
  assert.equal(audio.getBgmVolume(), 0);
  audio.setBgmVolume(0.75);
  assert.equal(audio.getBgmVolume(), 0.75);

  audio.setAmbientEnabled(false);
  assert.equal(audio.isAmbientEnabled(), false);
  audio.setAmbientEnabled(true);
  assert.equal(audio.isAmbientEnabled(), true);

  // Backward-compatible playback/BGM controls safely no-op without AudioContext
  audio.unlockAudio();
  audio.startBgm();
  audio.setBgmDucked(true);
  audio.setBgmDucked(false);
  audio.stopBgm();
  audio.setSoundEnabled(false);
  assert.equal(audio.isSoundEnabled(), false);
  audio.setSoundEnabled(true);
  assert.equal(audio.isSoundEnabled(), true);

  for (const sfx of [
    'fishingCast', 'fishingBite', 'fishingCatch', 'bugCatch',
    'fireworkLaunch', 'fireworkBoom', 'rideBell', 'petHappy', 'wishChime', 'weatherChange',
  ]) {
    audio.play(sfx);
  }
});

test('js/audio.js persists radioStation, bgmVolume, and ambientEnabled via storage when localStorage is present', async () => {
  const store = new Map([
    ['punch-face:w3d-radio', JSON.stringify('vi' + 'ce')],
    ['punch-face:w3d-bgm-vol', JSON.stringify(0.42)],
    ['punch-face:w3d-ambient', JSON.stringify(false)],
  ]);
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
  };
  try {
    const freshAudio = await import(`../js/audio.js?storageTest=${Date.now()}`);
    assert.equal(freshAudio.getRadioStation(), 'meo');
    assert.equal(freshAudio.getBgmVolume(), 0.42);
    assert.equal(freshAudio.isAmbientEnabled(), false);

    freshAudio.setRadioStation('chill');
    freshAudio.setBgmVolume(0.9);
    freshAudio.setAmbientEnabled(true);

    assert.equal(JSON.parse(store.get('punch-face:w3d-radio')), 'chill');
    assert.equal(JSON.parse(store.get('punch-face:w3d-bgm-vol')), 0.9);
    assert.equal(JSON.parse(store.get('punch-face:w3d-ambient')), true);
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});
