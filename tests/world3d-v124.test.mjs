// V_124: clips with sound. The sound file belongs to the 2D game too, so it only ever gets a second way out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

/** A small audio device that remembers who is plugged into whom. */
function device() {
  const wires = new Set();
  let n = 0;
  const node = (kind) => {
    const id = `${kind}${n++}`;
    const p = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
    return { id, gain: p(), frequency: p(), Q: p(), detune: p(), start() {}, stop() {}, connect(to) { wires.add(`${id}>${to.id}`); return to; }, disconnect(to) { for (const w of [...wires]) if (w === `${id}>${to?.id}` || (!to && w.startsWith(`${id}>`))) wires.delete(w); } };
  };
  const track = { stopped: false, stop() { this.stopped = true; } };
  class AudioContext {
    state = 'running'; currentTime = 0; sampleRate = 48000; destination = { id: 'speakers' };
    addEventListener() {} resume() { return Promise.resolve(); }
    createGain() { return node('gain'); } createDynamicsCompressor() { return node('comp'); } createOscillator() { return node('osc'); }
    createMediaStreamDestination() { return Object.assign(node('tap'), { stream: { getTracks: () => [track], getAudioTracks: () => [track] } }); }
  }
  return { AudioContext, wires, track };
}

test('V_124: a clip gets a second way out, and the speakers keep theirs', async () => {
  const d = device();
  const before = globalThis.window;
  globalThis.window = { AudioContext: d.AudioContext };
  try {
    const audio = await import('../js/audio.js?v=125');
    assert.equal(audio.tapSound(), null, 'nothing has sounded yet: it starts no audio of its own');
    audio.unlockAudio();
    const start = [...d.wires].sort();
    assert.equal(start.filter((w) => w.endsWith('>speakers')).length, 1);
    const tap = audio.tapSound();
    const more = [...d.wires].filter((w) => !start.includes(w));
    assert.equal(more.length, 1);
    assert.equal(more[0].split('>')[0], start.find((w) => w.endsWith('>speakers')).split('>')[0], 'the same node the speakers hear');
    tap.stop();
    assert.deepEqual([...d.wires].sort(), start, 'all as it was');
    assert.equal(d.track.stopped, true);
    audio.setSoundEnabled(false);
    assert.equal(audio.tapSound(), null, 'sound off: a silent clip');
    audio.setSoundEnabled(true);
  } finally { if (before === undefined) delete globalThis.window; else globalThis.window = before; }
});

test('V_124: only the clip recorder listens in', () => {
  const dir = new URL('../js/', import.meta.url);
  const users = readdirSync(dir).filter((f) => f.endsWith('.js') && /tapSound/.test(readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(users.sort(), ['audio.js', 'world3d-clip.js']);
});
