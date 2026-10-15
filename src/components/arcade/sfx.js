import { getState } from '../../lib/store';

// Little 8-bit sounds for the arcade shell and its games: square and
// triangle voices with quick envelopes, all synthesised (no audio files).
// Silent until the visitor switches site sound on, like everything else.

let ctx = null;
let out = null;

function audio() {
  if (!getState().sound) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = 0.22;
      out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

// One note: frequency (Hz), start offset and length (s), optional slide.
function tone(c, { f, at = 0, len = 0.08, type = 'square', vol = 0.5, to = null }) {
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}

function noise(c, { at = 0, len = 0.12, vol = 0.35, hp = 600 }) {
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(out);
  src.start(t);
}

const play = (fn) => {
  const c = audio();
  if (c) fn(c);
};

export const sfx = {
  // Cartridge pushed home, then the power-on chime.
  insert: () =>
    play((c) => {
      noise(c, { len: 0.06, vol: 0.5, hp: 300 });
      tone(c, { f: 110, len: 0.08, type: 'triangle', vol: 0.6, to: 70 });
      tone(c, { f: 988, at: 0.32, len: 0.09 });
      tone(c, { f: 1319, at: 0.41, len: 0.32, vol: 0.4 });
    }),
  eject: () =>
    play((c) => {
      noise(c, { len: 0.05, vol: 0.4, hp: 900 });
      tone(c, { f: 520, len: 0.12, type: 'triangle', to: 180 });
    }),
  select: () => play((c) => tone(c, { f: 660, len: 0.05, vol: 0.3 })),
  coin: () =>
    play((c) => {
      tone(c, { f: 988, len: 0.07 });
      tone(c, { f: 1319, at: 0.07, len: 0.22, vol: 0.4 });
    }),
  // Something good: pitch rises with `step` (combos, streaks).
  good: (step = 0) =>
    play((c) => {
      const base = 523 * Math.pow(2, Math.min(step, 12) / 12);
      tone(c, { f: base, len: 0.06 });
      tone(c, { f: base * 1.5, at: 0.06, len: 0.12, vol: 0.4 });
    }),
  bad: () =>
    play((c) => {
      tone(c, { f: 220, len: 0.18, type: 'sawtooth', vol: 0.3, to: 90 });
      noise(c, { len: 0.1, vol: 0.25, hp: 200 });
    }),
  hit: () => play((c) => noise(c, { len: 0.16, vol: 0.5, hp: 120 })),
  jump: () => play((c) => tone(c, { f: 300, len: 0.14, to: 720, vol: 0.3 })),
  // New high score: a short rising fanfare.
  fanfare: () =>
    play((c) => {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(c, { f, at: i * 0.09, len: i === 5 ? 0.4 : 0.1, vol: 0.4 }));
    }),
  over: () =>
    play((c) => {
      [392, 330, 262, 196].forEach((f, i) => tone(c, { f, at: i * 0.14, len: 0.16, type: 'triangle', vol: 0.5 }));
    }),
};
