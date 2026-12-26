// SPC700-flavoured Web Audio synthesizer. No audio files.
//
// Instruments and sound effects are data, rendered by two small functions. The module never looks
// for a global AudioContext: createSynth() is given one.
import { noteToHz } from './music.js';

/** Short generated wavetables, as sine harmonic amplitudes starting at the fundamental. */
export const WAVETABLES = {
  // 25% pulse, truncated so it stays as soft as a small looped sample.
  pulse: Array.from({ length: 12 }, (_, i) => (2 / ((i + 1) * Math.PI)) * Math.sin(((i + 1) * Math.PI) / 4)),
  reed: [1, 0.5, 0.62, 0.28, 0.34, 0.14, 0.16, 0.07, 0.06],
  // Strongest above the fundamental, which is what a mute does to a trumpet.
  brass: [0.55, 0.85, 0.7, 0.5, 0.3, 0.2, 0.12, 0.06],
  // Odd harmonics only: a stopped pipe, or a very large empty room.
  hollow: [1, 0, 0.42, 0, 0.2, 0, 0.1, 0, 0.05],
};

/**
 * layers: oscillators summed into one filter. `ratio` multiplies the note, `detune` is in cents,
 *   and `decay` gives a layer its own, faster fade (the strike of a mallet, say).
 * filter: `track` multiplies the note frequency and `base` is added; `env` is extra Hz at the
 *   attack, falling away over `envTime`.
 * env: attack, decay, sustain, release. With sustain 0 the note rings out and ignores its length.
 *   `swell` instead rises and falls over the whole written length.
 */
export const INSTRUMENTS = {
  nylon_guitar: {
    gain: 0.34,
    layers: [
      { wave: 'triangle', ratio: 1, gain: 0.8 },
      { wave: 'pulse', ratio: 1, gain: 0.32, detune: 4, decay: 0.5 },
      { wave: 'noise', ratio: 1, gain: 0.1, decay: 0.03 },
    ],
    filter: { type: 'lowpass', base: 500, track: 2.2, env: 1900, envTime: 0.16, q: 0.6 },
    env: { attack: 0.004, decay: 1.3, sustain: 0, release: 0 },
  },
  marimba: {
    gain: 0.42,
    layers: [
      { wave: 'sine', ratio: 1, gain: 0.9 },
      { wave: 'sine', ratio: 3.98, gain: 0.26, decay: 0.16 },
      { wave: 'sine', ratio: 9.2, gain: 0.07, decay: 0.05 },
    ],
    filter: { type: 'lowpass', base: 5000, track: 1, q: 0.3 },
    env: { attack: 0.003, decay: 0.85, sustain: 0, release: 0 },
  },
  accordion: {
    gain: 0.15,
    layers: [
      { wave: 'reed', ratio: 1, gain: 0.5, detune: -7 },
      { wave: 'reed', ratio: 1, gain: 0.5, detune: 7 },
      { wave: 'triangle', ratio: 0.5, gain: 0.25 },
    ],
    filter: { type: 'lowpass', base: 900, track: 2, q: 0.4 },
    env: { attack: 0.07, decay: 0.3, sustain: 0.8, release: 0.18 },
  },
  upright_bass: {
    gain: 0.5,
    layers: [
      { wave: 'triangle', ratio: 1, gain: 0.8 },
      { wave: 'sine', ratio: 1, gain: 0.3 },
      { wave: 'sine', ratio: 2, gain: 0.22, decay: 0.3 }, // audible on small speakers
    ],
    filter: { type: 'lowpass', base: 320, track: 1.5, env: 500, envTime: 0.08, q: 0.5 },
    env: { attack: 0.008, decay: 0.9, sustain: 0.18, release: 0.14 },
  },
  celesta: {
    gain: 0.3,
    layers: [
      { wave: 'sine', ratio: 1, gain: 0.8 },
      { wave: 'sine', ratio: 2, gain: 0.16, decay: 0.7 },
      { wave: 'sine', ratio: 4.01, gain: 0.16, decay: 0.4 },
      { wave: 'sine', ratio: 6.8, gain: 0.05, decay: 0.12 },
    ],
    filter: { type: 'lowpass', base: 6500, track: 1, q: 0.3 },
    env: { attack: 0.003, decay: 1.7, sustain: 0, release: 0 },
  },
  surf_pad: {
    gain: 0.3,
    layers: [{ wave: 'noise', ratio: 1, gain: 1 }],
    filter: { type: 'bandpass', base: 0, track: 2, q: 0.55 },
    env: { swell: true, attack: 0.4, decay: 0, sustain: 0, release: 0 },
  },
  clockwork_tick: {
    gain: 0.3,
    layers: [
      { wave: 'noise', ratio: 1, gain: 0.9 },
      { wave: 'pulse', ratio: 2, gain: 0.3 },
    ],
    filter: { type: 'bandpass', base: 2600, track: 1, q: 3 },
    env: { attack: 0.001, decay: 0.05, sustain: 0, release: 0 },
  },
  brass_drone: {
    gain: 0.17,
    layers: [
      { wave: 'sawtooth', ratio: 1, gain: 0.5, detune: -5 },
      { wave: 'sawtooth', ratio: 1, gain: 0.5, detune: 5 },
      { wave: 'sine', ratio: 0.5, gain: 0.4 },
    ],
    filter: { type: 'lowpass', base: 180, track: 2, q: 0.8 },
    env: { attack: 0.35, decay: 0.6, sustain: 0.75, release: 0.5 },
  },

  mandolin: {
    gain: 0.3,
    layers: [
      // Paired strings, never quite in tune with each other.
      { wave: 'pulse', ratio: 1, gain: 0.5, detune: -6 },
      { wave: 'pulse', ratio: 1, gain: 0.5, detune: 6 },
      { wave: 'triangle', ratio: 2, gain: 0.2, decay: 0.25 },
      { wave: 'noise', ratio: 1, gain: 0.14, decay: 0.02 },
    ],
    filter: { type: 'lowpass', base: 1100, track: 2.4, env: 2600, envTime: 0.09, q: 0.6 },
    env: { attack: 0.002, decay: 0.75, sustain: 0, release: 0 },
  },
  woodblock: {
    gain: 0.4,
    layers: [
      { wave: 'sine', ratio: 1, gain: 0.8 },
      { wave: 'sine', ratio: 2.42, gain: 0.3, decay: 0.04 },
      { wave: 'noise', ratio: 1, gain: 0.25, decay: 0.012 },
    ],
    filter: { type: 'lowpass', base: 4200, track: 1, q: 0.4 },
    env: { attack: 0.001, decay: 0.11, sustain: 0, release: 0 },
  },
  concertina: {
    gain: 0.17,
    layers: [
      { wave: 'reed', ratio: 1, gain: 0.8, detune: -2 },
      { wave: 'triangle', ratio: 2, gain: 0.22, detune: 5 },
    ],
    filter: { type: 'lowpass', base: 1300, track: 1.8, q: 0.5 },
    env: { attack: 0.035, decay: 0.25, sustain: 0.75, release: 0.12 },
  },
  muted_trumpet: {
    gain: 0.3,
    layers: [
      { wave: 'brass', ratio: 1, gain: 0.8 },
      { wave: 'triangle', ratio: 1, gain: 0.3, detune: 4 },
    ],
    filter: { type: 'bandpass', base: 500, track: 1.6, q: 0.7 },
    env: { swell: true, attack: 0.35, decay: 0, sustain: 0, release: 0 },
  },
  brushed_snare: {
    gain: 0.24,
    layers: [
      { wave: 'noise', ratio: 1, gain: 1 },
      { wave: 'triangle', ratio: 0.6, gain: 0.2, decay: 0.05 },
    ],
    filter: { type: 'bandpass', base: 1700, track: 2.5, q: 0.5 },
    env: { attack: 0.012, decay: 0.2, sustain: 0, release: 0 },
  },
  contrabass_pad: {
    gain: 0.26,
    layers: [
      { wave: 'hollow', ratio: 1, gain: 0.5, detune: -5 },
      { wave: 'hollow', ratio: 1, gain: 0.5, detune: 5 },
      { wave: 'triangle', ratio: 2, gain: 0.22 }, // audible on small speakers
    ],
    filter: { type: 'lowpass', base: 260, track: 2.2, q: 0.7 },
    env: { attack: 0.45, decay: 1, sustain: 0.8, release: 0.8 },
  },
  pneumatic_hiss: {
    gain: 0.22,
    layers: [{ wave: 'noise', ratio: 1, gain: 1 }],
    filter: { type: 'bandpass', base: 1600, track: 1.5, env: 2800, envTime: 0.22, q: 0.7 },
    env: { attack: 0.02, decay: 0.85, sustain: 0, release: 0 },
  },
  detuned_accordion: {
    gain: 0.15,
    layers: [
      { wave: 'reed', ratio: 1, gain: 0.48, detune: -18 },
      { wave: 'reed', ratio: 1, gain: 0.48, detune: 17 },
      { wave: 'hollow', ratio: 0.5, gain: 0.28, detune: -6 },
    ],
    filter: { type: 'lowpass', base: 640, track: 1.7, q: 0.55 },
    env: { attack: 0.11, decay: 0.4, sustain: 0.78, release: 0.26 },
  },
  metallic_creak: {
    gain: 0.2,
    layers: [
      { wave: 'brass', ratio: 1, gain: 0.55, detune: -14 },
      { wave: 'hollow', ratio: 2.73, gain: 0.35, detune: 19, decay: 0.9 },
      { wave: 'noise', ratio: 1, gain: 0.18, decay: 0.4 },
    ],
    filter: { type: 'bandpass', base: 420, track: 1.9, q: 3.2 },
    env: { swell: true, attack: 0.45, decay: 0, sustain: 0, release: 0 },
  },
  bronze_bell: {
    gain: 0.34,
    layers: [
      { wave: 'sine', ratio: 1, gain: 0.72 },
      { wave: 'triangle', ratio: 2, gain: 0.44, decay: 1.8 },
      { wave: 'sine', ratio: 2.4, gain: 0.22, decay: 1.2 }, // minor-third bell tierce
      { wave: 'sine', ratio: 3.01, gain: 0.16, decay: 0.85 },
      { wave: 'sine', ratio: 4.02, gain: 0.12, decay: 0.5 },
    ],
    filter: { type: 'lowpass', base: 2400, track: 1.6, env: 1800, envTime: 0.14, q: 0.5 },
    env: { attack: 0.004, decay: 2.8, sustain: 0, release: 0 },
  },
};

/**
 * Each effect is a list of parts, all starting `at` seconds in:
 *   { at, wave, freq, to, dur, gain, attack, filter: { type, freq, to, q } }
 * `freq` is Hz or a note name, sweeping to `to`. Tonal effects sit in D major, like the music.
 */
const chime = (at, note, dur = 0.5, gain = 0.2) => [
  { at, wave: 'triangle', freq: note, dur, gain },
  { at, wave: 'sine', freq: noteToHz(note) * 2, dur: dur * 0.6, gain: gain * 0.35 },
];
const thud = (at, freq, dur, gain) => ({ at, wave: 'sine', freq, to: freq * 0.45, dur, gain });
const hiss = (at, dur, gain, type, freq, to = freq, q = 0.8, attack = 0.002) => (
  { at, wave: 'noise', freq: 440, dur, gain, attack, filter: { type, freq, to, q } });
const drop = (at, freq, gain = 0.12) => ({ at, wave: 'sine', freq, to: freq * 1.9, dur: 0.07, gain });
/** One voice of the culvert and cistern chord. */
const chordNote = (at, note, dur) => [
  { at, wave: 'hollow', freq: note, dur, gain: 0.18, attack: 0.04 },
  { at, wave: 'triangle', freq: note, dur: dur * 0.92, gain: 0.13, attack: 0.03 },
  { at, wave: 'sine', freq: noteToHz(note) * 2, dur: dur * 0.65, gain: 0.06, attack: 0.02 },
];

export const SFX = {
  step_stone: {
    vary: true,
    parts: [thud(0, 130, 0.07, 0.16), hiss(0, 0.05, 0.1, 'bandpass', 900, 500)],
  },
  // Stone again, but narrower: the heel lands on a nosing, then the sole.
  step_stair: {
    vary: true,
    parts: [thud(0, 175, 0.05, 0.13), hiss(0, 0.03, 0.11, 'bandpass', 1900, 1200), hiss(0.045, 0.04, 0.06, 'bandpass', 1100, 650)],
  },
  // Brief threshold latch and quiet step across for room doorways.
  door: {
    echo: 0.12,
    parts: [
      hiss(0, 0.025, 0.18, 'bandpass', 2200, 1400, 2.2),
      { wave: 'triangle', freq: 440, to: 310, dur: 0.045, gain: 0.12 },
      thud(0.02, 145, 0.09, 0.26),
      hiss(0.03, 0.06, 0.12, 'lowpass', 1100, 420, 0.8),
      thud(0.11, 165, 0.06, 0.14),
      hiss(0.11, 0.045, 0.09, 'bandpass', 1200, 700, 1),
    ],
  },

  ui_move: { parts: [{ wave: 'triangle', freq: 'A5', dur: 0.05, gain: 0.12 }] },
  ui_confirm: { echo: 0.15, parts: [...chime(0, 'A5', 0.1, 0.14), ...chime(0.06, 'D6', 0.22, 0.14)] },
  ui_cancel: { parts: [...chime(0, 'A5', 0.09, 0.12), ...chime(0.06, 'E5', 0.16, 0.12)] },
  ui_open: {
    parts: [
      hiss(0, 0.13, 0.08, 'bandpass', 700, 2600, 0.8, 0.05),
      ...chime(0.03, 'D5', 0.1, 0.1), ...chime(0.08, 'A5', 0.16, 0.1),
    ],
  },
  ui_close: {
    parts: [
      hiss(0, 0.13, 0.08, 'bandpass', 2400, 600, 0.8, 0.03),
      ...chime(0.02, 'A5', 0.09, 0.09), ...chime(0.07, 'D5', 0.15, 0.09),
    ],
  },

  pickup: {
    echo: 0.35,
    parts: [...chime(0, 'D5', 0.3), ...chime(0.09, 'F#5', 0.3), ...chime(0.18, 'A5', 0.6)],
  },
  puzzle_solve: {
    echo: 0.45,
    parts: [
      ...chime(0, 'D5', 0.3), ...chime(0.1, 'G5', 0.3), ...chime(0.2, 'A5', 0.3),
      ...chime(0.3, 'D6', 0.35), ...chime(0.44, 'F#6', 1),
      { at: 0.44, wave: 'triangle', freq: 'D5', dur: 0.9, gain: 0.1 },
      { at: 0.44, wave: 'triangle', freq: 'A5', dur: 0.9, gain: 0.08 },
    ],
  },

  snip: {
    parts: [
      hiss(0, 0.07, 0.16, 'highpass', 2600, 4600),
      { at: 0.07, wave: 'pulse', freq: 2350, dur: 0.05, gain: 0.07 },
      hiss(0.07, 0.04, 0.22, 'highpass', 4200),
      thud(0.08, 260, 0.05, 0.1),
    ],
  },
  pulley_creak: {
    echo: 0.1,
    parts: [
      { wave: 'sawtooth', freq: 240, to: 340, dur: 0.22, gain: 0.42, attack: 0.05, filter: { type: 'bandpass', freq: 900, to: 1500, q: 3 } },
      { at: 0.24, wave: 'sawtooth', freq: 330, to: 215, dur: 0.3, gain: 0.42, attack: 0.05, filter: { type: 'bandpass', freq: 1400, to: 800, q: 3 } },
    ],
  },
  pulley_slide: {
    echo: 0.2,
    parts: [
      hiss(0, 0.75, 0.13, 'bandpass', 1300, 3400, 2.5, 0.12),
      { wave: 'triangle', freq: 520, to: 1050, dur: 0.75, gain: 0.05, attack: 0.12 },
      ...chime(0.74, 'A6', 0.35, 0.09), // the key reaches the hook
      ...chime(0.82, 'D7', 0.3, 0.06),
    ],
  },
  padlock_open: {
    echo: 0.15,
    parts: [
      hiss(0, 0.03, 0.16, 'bandpass', 3000),
      { at: 0.12, wave: 'pulse', freq: 420, to: 330, dur: 0.12, gain: 0.14, filter: { type: 'lowpass', freq: 1800, q: 1 } },
      thud(0.12, 170, 0.18, 0.4),
      hiss(0.12, 0.05, 0.2, 'bandpass', 1500),
      { at: 0.15, wave: 'sine', freq: 1190, dur: 0.28, gain: 0.05 },
    ],
  },
  water_fill: {
    parts: [
      hiss(0, 1, 0.15, 'bandpass', 700, 1900, 1.6, 0.1),
      drop(0.1, 380, 0.08), drop(0.27, 450, 0.08), drop(0.43, 540, 0.09), drop(0.6, 650, 0.09), drop(0.78, 800, 0.1),
    ],
  },
  water_pour: {
    parts: [
      hiss(0, 0.9, 0.17, 'bandpass', 1500, 850, 1.1, 0.08),
      drop(0.14, 520), drop(0.31, 430), drop(0.46, 590), drop(0.65, 390), drop(0.8, 480),
    ],
  },
  water_spill: {
    parts: [
      hiss(0, 0.28, 0.24, 'lowpass', 3200, 900, 0.7, 0.01),
      hiss(0.2, 0.8, 0.11, 'bandpass', 1300, 420, 1, 0.1), // down the drain
      drop(0.45, 360, 0.08), drop(0.62, 300, 0.07), drop(0.85, 240, 0.06),
    ],
  },
  lever_latch: {
    echo: 0.15,
    parts: [
      { wave: 'sawtooth', freq: 150, to: 95, dur: 0.24, gain: 0.12, attack: 0.04, filter: { type: 'lowpass', freq: 700, q: 2 } },
      hiss(0.24, 0.04, 0.2, 'bandpass', 2100),
      thud(0.25, 140, 0.2, 0.38),
      { at: 0.25, wave: 'triangle', freq: 610, dur: 0.16, gain: 0.08 },
    ],
  },

  wrongness_thrum: {
    echo: 0.5,
    parts: [
      { wave: 'sine', freq: 38, to: 55, dur: 2.6, gain: 0.5, attack: 0.7 },
      // Harmonics carry the swell on speakers that cannot reach 40 Hz.
      { wave: 'sawtooth', freq: 55, to: 57, dur: 2.6, gain: 0.26, attack: 0.8, filter: { type: 'lowpass', freq: 90, to: 420, q: 5 } },
      { at: 0.1, wave: 'triangle', freq: 110, to: 116, dur: 2.4, gain: 0.14, attack: 0.9 },
      { at: 0.7, wave: 'sine', freq: 1244, to: 1262, dur: 1.8, gain: 0.035, attack: 0.7 },
      { at: 0.7, wave: 'sine', freq: 1251, to: 1238, dur: 1.8, gain: 0.035, attack: 0.7 },
      { at: 0.9, wave: 'sine', freq: 1760, to: 1790, dur: 1.5, gain: 0.02, attack: 0.6 },
    ],
  },
  magnetic_clack: {
    echo: 0.3,
    parts: [
      hiss(0, 0.025, 0.36, 'highpass', 2600),
      { wave: 'pulse', freq: 1480, to: 1390, dur: 0.09, gain: 0.13 },
      { wave: 'sine', freq: 2790, dur: 0.22, gain: 0.05 },
      thud(0, 210, 0.08, 0.28),
      hiss(0.05, 0.02, 0.16, 'highpass', 3200),
    ],
  },
  shaft_drop: {
    echo: 0.75,
    parts: [
      { wave: 'sawtooth', freq: 620, to: 62, dur: 1.5, gain: 0.17, attack: 0.05, filter: { type: 'lowpass', freq: 2200, to: 220, q: 2 } },
      hiss(0, 1.5, 0.22, 'bandpass', 2400, 240, 1.2, 0.08),
      { at: 1.45, wave: 'sine', freq: 330, to: 318, dur: 0.6, gain: 0.08 },
      thud(1.45, 95, 0.4, 0.3),
    ],
  },
  shutter_slam: {
    echo: 0.4,
    parts: [
      hiss(0, 0.16, 0.12, 'bandpass', 700, 1600, 2, 0.1),
      thud(0.16, 105, 0.5, 0.6),
      hiss(0.16, 0.13, 0.36, 'lowpass', 1500, 300),
      { at: 0.16, wave: 'pulse', freq: 196, to: 180, dur: 0.38, gain: 0.13, filter: { type: 'lowpass', freq: 900, q: 1 } },
      { at: 0.16, wave: 'sine', freq: 523, dur: 0.55, gain: 0.05 },
    ],
  },
  chain_snap: {
    echo: 0.2,
    parts: [
      hiss(0, 0.05, 0.42, 'highpass', 1700),
      { wave: 'pulse', freq: 900, to: 420, dur: 0.08, gain: 0.16 },
      ...[[0.12, 1900], [0.18, 2300], [0.23, 1700], [0.31, 2100], [0.41, 1500]].flatMap(([at, freq], i) => [
        hiss(at, 0.04, 0.17 - i * 0.022, 'bandpass', freq, freq, 4),
        { at, wave: 'pulse', freq: freq * 0.6, dur: 0.05, gain: 0.05 - i * 0.006 },
      ]),
      thud(0.44, 150, 0.12, 0.22),
    ],
  },

  oil_squirt: {
    parts: [
      ...[[0, 0.15], [0.24, 0.18]].flatMap(([at, gain]) => [
        hiss(at, 0.13, gain, 'bandpass', 2600, 900, 1.8, 0.015),
        { at, wave: 'sine', freq: 780, to: 290, dur: 0.12, gain: 0.1 },
      ]),
      drop(0.5, 620, 0.1),
    ],
  },
  dome_crank: {
    echo: 0.3,
    parts: [
      // The ratchet quickens as the rust gives way.
      ...[0, 0.24, 0.45, 0.63, 0.79, 0.93, 1.06].flatMap((at, i) => [
        hiss(at, 0.035, 0.17, 'bandpass', 1900 + i * 130, 1700, 3),
        { at, wave: 'pulse', freq: 300 + i * 22, dur: 0.05, gain: 0.07 },
      ]),
      { wave: 'sawtooth', freq: 110, to: 220, dur: 1.3, gain: 0.12, attack: 0.25, filter: { type: 'lowpass', freq: 450, to: 1100, q: 2 } },
      hiss(0.7, 1, 0.08, 'bandpass', 900, 2600, 1, 0.4), // panes sliding, air coming in
      ...chime(1.25, 'A5', 0.6, 0.08), ...chime(1.37, 'D6', 0.9, 0.09),
    ],
  },
  mat_thud: {
    parts: [
      thud(0, 125, 0.24, 0.5),
      hiss(0, 0.16, 0.24, 'lowpass', 750, 220, 0.6, 0.006),
      { wave: 'triangle', freq: 220, to: 196, dur: 0.5, gain: 0.07, attack: 0.01 }, // the hum going out
    ],
  },
  whale_thump: {
    echo: 0.5,
    parts: [
      ...[0, 0.42].flatMap((at) => [
        thud(at, 92, 0.32, 0.55),
        { at, wave: 'triangle', freq: 185, to: 92, dur: 0.2, gain: 0.16 }, // for small speakers
        hiss(at, 0.06, 0.12, 'lowpass', 600, 250),
      ]),
      hiss(0.86, 0.9, 0.17, 'bandpass', 3600, 1300, 0.8, 0.03),
      { at: 0.95, wave: 'sine', freq: 247, to: 165, dur: 0.9, gain: 0.09, attack: 0.25 },
    ],
  },
  chute_slide: {
    echo: 0.45,
    parts: [
      hiss(0, 1.5, 0.2, 'bandpass', 2800, 480, 1.2, 0.1),
      { wave: 'triangle', freq: 988, to: 185, dur: 1.45, gain: 0.09, attack: 0.08 },
      { at: 0.35, wave: 'pulse', freq: 330, to: 300, dur: 0.07, gain: 0.05 }, // seams going by
      { at: 0.68, wave: 'pulse', freq: 290, to: 262, dur: 0.07, gain: 0.05 },
      { at: 0.96, wave: 'pulse', freq: 250, to: 228, dur: 0.07, gain: 0.05 },
      thud(1.48, 120, 0.25, 0.4),
      hiss(1.48, 0.1, 0.16, 'lowpass', 900, 300),
    ],
  },
  ladder_drop: {
    echo: 0.4,
    parts: [
      thud(0, 190, 0.08, 0.25),
      ...[0.1, 0.24, 0.36, 0.46, 0.54, 0.61].flatMap((at, i) => [
        hiss(at, 0.03, 0.17, 'bandpass', 2700 - i * 220, 1500, 3),
        { at, wave: 'pulse', freq: 620 - i * 62, dur: 0.06, gain: 0.08 },
      ]),
      thud(0.7, 100, 0.4, 0.55),
      hiss(0.7, 0.12, 0.28, 'lowpass', 1800, 350),
      { at: 0.7, wave: 'sine', freq: 440, to: 434, dur: 0.6, gain: 0.06 },
    ],
  },
  bulkhead_open: {
    echo: 0.5,
    parts: [
      hiss(0, 0.04, 0.22, 'bandpass', 2000),
      thud(0, 135, 0.18, 0.4),
      hiss(0.12, 0.7, 0.18, 'bandpass', 3400, 1500, 0.8, 0.03),
      { at: 0.35, wave: 'sawtooth', freq: 62, to: 82, dur: 1.2, gain: 0.24, attack: 0.25, filter: { type: 'lowpass', freq: 260, to: 520, q: 3 } },
      hiss(0.35, 1.2, 0.12, 'lowpass', 500, 800, 1, 0.3),
      thud(1.5, 95, 0.4, 0.55),
      { at: 1.5, wave: 'sine', freq: 294, to: 290, dur: 0.6, gain: 0.08 },
      thud(2.05, 80, 0.4, 0.22), // the second door, farther off
      { at: 2.05, wave: 'sine', freq: 220, to: 217, dur: 0.6, gain: 0.04 },
    ],
  },
  basket_pulley: {
    parts: [
      hiss(0, 0.95, 0.06, 'bandpass', 1500, 2300, 2, 0.15),
      ...[0, 0.23, 0.46, 0.69].map((at, i) => (
        { at, wave: 'triangle', freq: i % 2 ? 990 : 1180, to: i % 2 ? 1180 : 960, dur: 0.15, gain: 0.07, attack: 0.03 })),
      hiss(0.95, 0.07, 0.14, 'bandpass', 700, 500), // wicker on the rail
      thud(0.95, 200, 0.09, 0.16),
    ],
  },
  cistern_burp: {
    echo: 0.35,
    parts: [
      { wave: 'sawtooth', freq: 82, to: 131, dur: 0.42, gain: 0.2, attack: 0.05, filter: { type: 'lowpass', freq: 300, to: 750, q: 4 } },
      { at: 0.05, wave: 'sine', freq: 120, to: 310, dur: 0.38, gain: 0.26, attack: 0.05 },
      drop(0.46, 330, 0.17), drop(0.57, 480, 0.12), drop(0.71, 410, 0.09), drop(0.8, 640, 0.07),
      hiss(0.42, 0.5, 0.08, 'bandpass', 1300, 700, 1, 0.05),
    ],
  },
  stone_hum: {
    echo: 0.4,
    parts: [
      // A fifth on A, each half a hertz or so out, so the stone seems to breathe.
      { wave: 'triangle', freq: 110, dur: 2.4, gain: 0.2, attack: 0.7 },
      { wave: 'triangle', freq: 111.4, dur: 2.4, gain: 0.2, attack: 0.7 },
      { at: 0.15, wave: 'triangle', freq: 165, to: 165.8, dur: 2.2, gain: 0.12, attack: 0.8 },
      { at: 0.4, wave: 'sine', freq: 440, to: 443, dur: 1.8, gain: 0.04, attack: 0.7 },
      hiss(0.2, 1.9, 0.05, 'bandpass', 2400, 2000, 3, 0.8), // gravel on the move
    ],
  },

  // Act 2 & Great City Change effects.
  mirror_turn: {
    echo: 0.3,
    parts: [
      ...[0, 0.055, 0.11].flatMap((at, i) => [
        hiss(at, 0.025, 0.14, 'bandpass', 1800 + i * 250, 1500, 4),
        { at, wave: 'pulse', freq: 920 + i * 110, dur: 0.03, gain: 0.06 },
      ]),
      hiss(0.17, 0.035, 0.2, 'bandpass', 2600, 1600, 3),
      thud(0.17, 240, 0.07, 0.18),
      { at: 0.19, wave: 'triangle', freq: 'A5', dur: 0.35, gain: 0.08 },
      { at: 0.19, wave: 'sine', freq: 'E6', dur: 0.45, gain: 0.09 },
      { at: 0.2, wave: 'sine', freq: 'B6', dur: 0.3, gain: 0.045 },
    ],
  },
  beam_lock: {
    echo: 0.55,
    parts: [
      { wave: 'triangle', freq: 'D4', dur: 1.35, gain: 0.14, attack: 0.18 },
      { at: 0.04, wave: 'sine', freq: 'A4', dur: 1.26, gain: 0.11, attack: 0.2 },
      { at: 0.04, wave: 'sine', freq: 442.5, dur: 1.26, gain: 0.07, attack: 0.22 },
      hiss(0.15, 0.55, 0.07, 'bandpass', 2400, 4800, 3, 0.08),
      ...chime(0.18, 'A5', 0.45, 0.16),
      ...chime(0.28, 'D6', 0.7, 0.18),
      { at: 0.32, wave: 'sine', freq: 'F#6', dur: 0.9, gain: 0.1 },
      { at: 0.35, wave: 'sine', freq: 'A6', dur: 0.75, gain: 0.06 },
    ],
  },
  card_slot: {
    echo: 0.2,
    parts: [
      hiss(0, 0.18, 0.15, 'bandpass', 2200, 3900, 3.5, 0.02),
      { wave: 'triangle', freq: 1620, to: 2180, dur: 0.16, gain: 0.05, attack: 0.015 },
      hiss(0.19, 0.03, 0.26, 'highpass', 3000),
      { at: 0.19, wave: 'pulse', freq: 1120, to: 880, dur: 0.07, gain: 0.12 },
      thud(0.19, 260, 0.08, 0.22),
      { at: 0.26, wave: 'pulse', freq: 1560, to: 1480, dur: 0.09, gain: 0.09 },
      { at: 0.26, wave: 'sine', freq: 2340, dur: 0.22, gain: 0.05 },
    ],
  },
  weight_clunk: {
    echo: 0.25,
    parts: [
      thud(0, 115, 0.26, 0.58),
      hiss(0, 0.06, 0.28, 'lowpass', 1400, 320),
      { wave: 'triangle', freq: 392, to: 386, dur: 0.36, gain: 0.15 },
      { wave: 'sine', freq: 784, to: 778, dur: 0.28, gain: 0.09 },
      { wave: 'sine', freq: 1185, dur: 0.18, gain: 0.05 },
      thud(0.2, 165, 0.12, 0.2),
      { at: 0.2, wave: 'pulse', freq: 520, to: 490, dur: 0.08, gain: 0.07 },
      hiss(0.2, 0.04, 0.12, 'bandpass', 1800, 1200, 2),
    ],
  },
  capstan_turn: {
    echo: 0.3,
    parts: [
      { wave: 'sawtooth', freq: 74, to: 96, dur: 1.1, gain: 0.16, attack: 0.18, filter: { type: 'lowpass', freq: 320, to: 640, q: 2.5 } },
      ...[0.06, 0.3, 0.56, 0.82].flatMap((at, i) => [
        thud(at, 130 + i * 10, 0.12, 0.32),
        hiss(at, 0.045, 0.22, 'bandpass', 1600 + i * 140, 1100, 3),
        { at, wave: 'pulse', freq: 340 + i * 28, to: 260, dur: 0.07, gain: 0.1 },
      ]),
      ...[[0.96, 2400], [1.05, 2900], [1.15, 2100]].map(([at, freq]) => (
        hiss(at, 0.035, 0.16, 'bandpass', freq, freq * 0.85, 4))),
      thud(1.18, 95, 0.3, 0.45),
    ],
  },
  pier_bell: {
    echo: 0.55,
    parts: [
      hiss(0, 0.035, 0.3, 'bandpass', 2800, 1400, 2),
      thud(0, 220, 0.09, 0.25),
      // Bronze harbor bell partials in D: hum, twin prime, minor-third tierce, quint, nominal, shimmer.
      { wave: 'sine', freq: 147, dur: 2.1, gain: 0.16, attack: 0.01 },
      { wave: 'triangle', freq: 293.7, dur: 1.95, gain: 0.22 },
      { wave: 'sine', freq: 295.4, dur: 1.85, gain: 0.14 },
      { wave: 'sine', freq: 349.2, dur: 1.45, gain: 0.12 },
      { wave: 'sine', freq: 440, dur: 1.2, gain: 0.09 },
      { wave: 'sine', freq: 587.3, dur: 1, gain: 0.1 },
      { wave: 'sine', freq: 811, dur: 0.65, gain: 0.055 },
      { wave: 'sine', freq: 1195, dur: 0.4, gain: 0.035 },
    ],
  },
  awning_retract: {
    echo: 0.15,
    parts: [
      hiss(0, 1.05, 0.18, 'bandpass', 650, 1700, 0.9, 0.08),
      ...[0.04, 0.18, 0.32, 0.46, 0.6, 0.74].flatMap((at, i) => [
        { at, wave: 'pulse', freq: 520 + i * 35, to: 380, dur: 0.04, gain: 0.08 },
        hiss(at, 0.025, 0.13, 'bandpass', 2300 + i * 110, 1800, 3.5),
      ]),
      thud(0.94, 175, 0.14, 0.28),
      hiss(0.96, 0.16, 0.16, 'lowpass', 1500, 420, 0.8, 0.01),
    ],
  },
  alarm_klaxon: {
    echo: 0.45,
    parts: [
      ...[0, 0.66].flatMap((at) => [
        { at, wave: 'brass', freq: 220, to: 208, dur: 0.52, gain: 0.35, attack: 0.04, filter: { type: 'bandpass', freq: 680, to: 540, q: 1.8 } },
        { at, wave: 'sawtooth', freq: 311, to: 296, dur: 0.52, gain: 0.22, attack: 0.05, filter: { type: 'lowpass', freq: 1100, to: 780, q: 2.2 } },
        hiss(at, 0.54, 0.18, 'bandpass', 2400, 1500, 1.4, 0.03),
        thud(at + 0.5, 160, 0.07, 0.23),
      ]),
    ],
  },
  counterweight_drop: {
    echo: 0.7,
    parts: [
      hiss(0, 0.04, 0.34, 'highpass', 2100),
      { wave: 'pulse', freq: 980, to: 440, dur: 0.08, gain: 0.14 },
      { at: 0.06, wave: 'sawtooth', freq: 340, to: 52, dur: 0.88, gain: 0.18, attack: 0.06, filter: { type: 'lowpass', freq: 1400, to: 180, q: 2 } },
      hiss(0.06, 0.88, 0.24, 'bandpass', 1900, 260, 1.1, 0.08),
      { at: 0.94, wave: 'sine', freq: 68, to: 28, dur: 1.5, gain: 0.62, attack: 0.01 },
      { at: 0.94, wave: 'sawtooth', freq: 86, to: 42, dur: 1.25, gain: 0.28, attack: 0.01, filter: { type: 'lowpass', freq: 520, to: 110, q: 2.5 } },
      hiss(0.94, 0.32, 0.45, 'lowpass', 2200, 180, 0.7, 0.005),
      { at: 0.95, wave: 'triangle', freq: 148, to: 142, dur: 1.15, gain: 0.16 },
      { at: 0.95, wave: 'sine', freq: 415, to: 406, dur: 0.85, gain: 0.08 },
      thud(1.38, 84, 0.32, 0.26),
      hiss(1.38, 0.22, 0.16, 'bandpass', 950, 350, 1.5),
      hiss(1.68, 0.35, 0.1, 'lowpass', 700, 220, 1, 0.05),
    ],
  },
  harbor_drain: {
    echo: 0.6,
    parts: [
      hiss(0, 2.7, 0.34, 'lowpass', 480, 1400, 1.2, 0.45),
      hiss(0.35, 2.35, 0.28, 'bandpass', 2100, 320, 1.4, 0.25),
      { at: 0.1, wave: 'sine', freq: 64, to: 36, dur: 2.5, gain: 0.36, attack: 0.5 },
      { at: 0.15, wave: 'hollow', freq: 110, to: 62, dur: 2.4, gain: 0.18, attack: 0.55, filter: { type: 'lowpass', freq: 360, to: 140, q: 2 } },
      hiss(0.55, 1.1, 0.16, 'bandpass', 1200, 480, 2.2, 0.2),
      hiss(1.4, 1.2, 0.14, 'bandpass', 850, 260, 2, 0.2),
      drop(2.15, 280, 0.12), drop(2.38, 220, 0.1), drop(2.56, 175, 0.09),
    ],
  },
  printer_clatter: {
    echo: 0.25,
    parts: [
      ...[0, 0.065, 0.13, 0.21, 0.27, 0.33, 0.43, 0.495, 0.56, 0.625].flatMap((at, i) => [
        hiss(at, 0.022, 0.2, 'bandpass', 3200 + (i % 3) * 450, 1900, 3.5),
        { at, wave: 'pulse', freq: 760 + (i % 4) * 95, to: 520, dur: 0.032, gain: 0.08 },
      ]),
      hiss(0.7, 0.14, 0.13, 'bandpass', 2100, 3400, 1.6, 0.02),
      { at: 0.78, wave: 'sine', freq: 2093, dur: 0.36, gain: 0.08 },
      { at: 0.78, wave: 'sine', freq: 4186, dur: 0.18, gain: 0.03 },
    ],
  },
  archive_unlock: {
    echo: 0.3,
    parts: [
      hiss(0, 0.09, 0.14, 'bandpass', 2400, 1600, 3),
      { at: 0.04, wave: 'pulse', freq: 680, to: 590, dur: 0.06, gain: 0.09 },
      hiss(0.14, 0.035, 0.2, 'bandpass', 2800),
      thud(0.14, 210, 0.08, 0.24),
      { at: 0.28, wave: 'sawtooth', freq: 135, to: 88, dur: 0.22, gain: 0.15, attack: 0.03, filter: { type: 'lowpass', freq: 620, to: 340, q: 2 } },
      hiss(0.28, 0.14, 0.18, 'bandpass', 1500, 800, 1.8),
      thud(0.48, 108, 0.32, 0.52),
      hiss(0.48, 0.07, 0.26, 'lowpass', 1600, 420),
      { at: 0.48, wave: 'sine', freq: 370, to: 364, dur: 0.45, gain: 0.07 },
    ],
  },
  deadbolt_slide: {
    echo: 0.3,
    parts: [
      hiss(0, 0.03, 0.18, 'bandpass', 2600),
      { wave: 'pulse', freq: 540, to: 460, dur: 0.05, gain: 0.1 },
      hiss(0.06, 0.36, 0.17, 'bandpass', 1200, 2300, 2.2, 0.04),
      { at: 0.06, wave: 'triangle', freq: 280, to: 390, dur: 0.34, gain: 0.08, attack: 0.04 },
      thud(0.41, 138, 0.22, 0.44),
      hiss(0.41, 0.05, 0.24, 'bandpass', 2100, 1200, 2),
      { at: 0.41, wave: 'sine', freq: 660, to: 652, dur: 0.38, gain: 0.075 },
      { at: 0.41, wave: 'sine', freq: 1320, dur: 0.22, gain: 0.035 },
    ],
  },

  // Act 3 & Finale effects.
  // The culvert/cistern resonance, III - I - IV in D major (F#4 - D4 - G4). Each landmark hums only its
  // own part, and the culvert leaves the middle beat silent; the triad is for once both have been heard.
  chord_culvert: {
    echo: 0.25,
    parts: [
      ...chordNote(0, 'F#4', 0.36), hiss(0, 0.34, 0.05, 'bandpass', 620, 740, 2.4, 0.08),
      ...chordNote(0.84, 'G4', 0.88), hiss(0.84, 0.66, 0.05, 'bandpass', 780, 920, 2.4, 0.08),
    ],
  },
  chord_cistern: {
    echo: 0.45,
    parts: [...chordNote(0, 'D4', 0.96), hiss(0, 0.9, 0.05, 'bandpass', 560, 700, 2.4, 0.12)],
  },
  chord_triad: {
    echo: 0.45,
    parts: [
      ...chordNote(0, 'F#4', 0.56), ...chordNote(0.42, 'D4', 0.56), ...chordNote(0.84, 'G4', 0.88),
      hiss(0, 1.5, 0.05, 'bandpass', 620, 920, 2.4, 0.12),
    ],
  },
  baffle_slide: {
    echo: 0.35,
    parts: [
      hiss(0, 0.34, 0.18, 'bandpass', 900, 1950, 2.2, 0.03),
      { wave: 'sawtooth', freq: 118, to: 172, dur: 0.34, gain: 0.12, attack: 0.04, filter: { type: 'lowpass', freq: 560, to: 980, q: 2.5 } },
      thud(0.34, 155, 0.16, 0.38),
      hiss(0.34, 0.045, 0.22, 'bandpass', 2300, 1400, 3),
      // Damped bronze tuning-fork ring.
      { at: 0.35, wave: 'triangle', freq: 'D4', dur: 0.58, gain: 0.14 },
      { at: 0.35, wave: 'sine', freq: 'D5', dur: 0.46, gain: 0.08 },
      { at: 0.35, wave: 'sine', freq: 824, dur: 0.24, gain: 0.045 },
    ],
  },
  chord_resolve: {
    echo: 0.55,
    parts: [
      // Beating dissonance collapsing cleanly into a pure D-major harmonic fifth.
      { wave: 'triangle', freq: 286, to: noteToHz('D4'), dur: 0.58, gain: 0.14, attack: 0.04 },
      { wave: 'triangle', freq: 301, to: noteToHz('D4'), dur: 0.58, gain: 0.14, attack: 0.04 },
      { wave: 'sine', freq: 428, to: noteToHz('A4'), dur: 0.58, gain: 0.1, attack: 0.05 },
      { wave: 'sine', freq: 452, to: noteToHz('A4'), dur: 0.58, gain: 0.1, attack: 0.05 },
      { at: 0.55, wave: 'hollow', freq: 'D4', dur: 1.25, gain: 0.16, attack: 0.03 },
      { at: 0.55, wave: 'triangle', freq: 'A4', dur: 1.25, gain: 0.14, attack: 0.03 },
      ...chime(0.56, 'D5', 1.15, 0.15),
      { at: 0.62, wave: 'sine', freq: 'F#5', dur: 1.05, gain: 0.11, attack: 0.04 },
      { at: 0.68, wave: 'sine', freq: 'A5', dur: 0.95, gain: 0.07, attack: 0.04 },
    ],
  },
  valve_bleed: {
    echo: 0.35,
    parts: [
      thud(0, 145, 0.1, 0.28),
      hiss(0.04, 0.52, 0.24, 'bandpass', 3400, 950, 1.3, 0.02),
      { at: 0.04, wave: 'sawtooth', freq: 260, to: 110, dur: 0.46, gain: 0.11, attack: 0.03, filter: { type: 'bandpass', freq: 820, to: 320, q: 2 } },
      thud(0.54, 110, 0.22, 0.48),
      hiss(0.54, 0.06, 0.24, 'lowpass', 1500, 420),
      { at: 0.55, wave: 'pulse', freq: 380, to: 350, dur: 0.14, gain: 0.08, filter: { type: 'lowpass', freq: 1100, q: 1.2 } },
      { at: 0.55, wave: 'sine', freq: 540, dur: 0.28, gain: 0.05 },
    ],
  },
  hydraulic_equalize: {
    echo: 0.6,
    parts: [
      // Three pressure pillars settling into deep limestone bedrock stillness.
      { wave: 'hollow', freq: 'D2', dur: 2.2, gain: 0.28, attack: 0.22 },
      { at: 0.16, wave: 'hollow', freq: 'A2', dur: 2.05, gain: 0.22, attack: 0.22 },
      { at: 0.32, wave: 'triangle', freq: 'D3', dur: 1.9, gain: 0.16, attack: 0.2 },
      hiss(0, 1.3, 0.16, 'lowpass', 1400, 260, 0.9, 0.18),
      { at: 0.48, wave: 'triangle', freq: 'A3', dur: 1.75, gain: 0.11, attack: 0.24 },
      { at: 0.58, wave: 'sine', freq: 'D4', dur: 1.65, gain: 0.1, attack: 0.24 },
      { at: 0.72, wave: 'sine', freq: 'F#4', dur: 1.5, gain: 0.075, attack: 0.28 },
    ],
  },
  iris_open: {
    echo: 0.55,
    parts: [
      thud(0, 130, 0.16, 0.36),
      { wave: 'pulse', freq: 520, to: 380, dur: 0.09, gain: 0.11 },
      { at: 0.08, wave: 'sawtooth', freq: 68, to: 124, dur: 1.32, gain: 0.22, attack: 0.18, filter: { type: 'lowpass', freq: 320, to: 880, q: 2.8 } },
      { at: 0.12, wave: 'brass', freq: 136, to: 204, dur: 1.28, gain: 0.12, attack: 0.22, filter: { type: 'bandpass', freq: 480, to: 1050, q: 2 } },
      hiss(0.08, 1.32, 0.18, 'bandpass', 750, 1850, 1.8, 0.15),
      ...[0.35, 0.72, 1.08].flatMap((at, i) => [
        hiss(at, 0.04, 0.18, 'bandpass', 1800 + i * 260, 1200, 3.5),
        { at, wave: 'pulse', freq: 410 + i * 55, dur: 0.05, gain: 0.08 },
      ]),
      thud(1.38, 92, 0.42, 0.52),
      { at: 1.38, wave: 'hollow', freq: 'D3', dur: 0.95, gain: 0.16 },
      { at: 1.38, wave: 'triangle', freq: 'A3', dur: 0.9, gain: 0.11 },
      { at: 1.4, wave: 'sine', freq: 'D4', dur: 0.88, gain: 0.09 },
      { at: 1.44, wave: 'sine', freq: 'F#4', dur: 0.82, gain: 0.065 },
    ],
  },
  phaselock_surge: {
    echo: 0.65,
    parts: [
      // Ascending tri-beam convergence locking into a majestic low pendulum chime.
      hiss(0, 1.05, 0.14, 'bandpass', 1200, 4800, 2.2, 0.25),
      ...chime(0, 'D5', 0.45, 0.13),
      ...chime(0.24, 'F#5', 0.5, 0.15),
      ...chime(0.48, 'A5', 0.55, 0.17),
      { at: 0.68, wave: 'sine', freq: 'D6', dur: 0.55, gain: 0.13, attack: 0.03 },
      { at: 0.78, wave: 'sine', freq: 'F#6', dur: 0.55, gain: 0.1, attack: 0.03 },
      // Majestic low Foucault-Tidal Pendulum lock chime.
      thud(0.95, 98, 0.42, 0.48),
      { at: 0.95, wave: 'sine', freq: 'D2', dur: 1.9, gain: 0.26, attack: 0.02 },
      { at: 0.95, wave: 'hollow', freq: 'D3', dur: 1.85, gain: 0.22, attack: 0.015 },
      { at: 0.95, wave: 'triangle', freq: 'A3', dur: 1.75, gain: 0.16, attack: 0.015 },
      { at: 0.95, wave: 'sine', freq: 'D4', dur: 1.7, gain: 0.15 },
      { at: 0.96, wave: 'sine', freq: 'F#4', dur: 1.5, gain: 0.11 },
      { at: 0.97, wave: 'sine', freq: 'A4', dur: 1.4, gain: 0.09 },
      { at: 0.98, wave: 'sine', freq: 'D5', dur: 1.2, gain: 0.08 },
      { at: 1, wave: 'sine', freq: 'A5', dur: 1, gain: 0.05 },
    ],
  },
  dispatch_ding: {
    echo: 0.3,
    parts: [
      // Crisp pneumatic CLUNK - HISS - DING for Hatch #0.
      thud(0, 140, 0.14, 0.45),
      { wave: 'pulse', freq: 320, to: 210, dur: 0.08, gain: 0.12, filter: { type: 'lowpass', freq: 1200, q: 1 } },
      hiss(0, 0.05, 0.24, 'bandpass', 1700, 900, 2),
      hiss(0.18, 0.34, 0.2, 'bandpass', 3600, 1300, 1.2, 0.015),
      hiss(0.56, 0.02, 0.22, 'highpass', 3400),
      { at: 0.56, wave: 'sine', freq: 'D6', dur: 0.98, gain: 0.22 },
      { at: 0.56, wave: 'triangle', freq: 'A6', dur: 0.72, gain: 0.1 },
      { at: 0.56, wave: 'sine', freq: 'D7', dur: 0.48, gain: 0.055 },
    ],
  },
  cork_pop: {
    echo: 0.2,
    parts: [
      // Gentle cork twist followed by a warm hollow bottle pop.
      hiss(0, 0.11, 0.09, 'bandpass', 1400, 2200, 3, 0.02),
      { wave: 'sine', freq: 420, to: 540, dur: 0.1, gain: 0.05, attack: 0.02 },
      { at: 0.14, wave: 'sine', freq: 190, to: 640, dur: 0.05, gain: 0.46, attack: 0.002 },
      { at: 0.15, wave: 'triangle', freq: 340, to: 310, dur: 0.18, gain: 0.22, attack: 0.004 },
      hiss(0.14, 0.09, 0.24, 'bandpass', 2200, 900, 1.5, 0.002),
    ],
  },
};

/**
 * Dialog voices. `pitch` is Hz, and `speed` scales how short and how frequent the blips are
 * (1 is normal). A blip event may name one of these or carry its own { wave, pitch, speed }.
 */
export const VOICES = {
  cheryl: { wave: 'noise', pitch: 1500, speed: 1.1, gain: 0.105 }, // a page turning, not a voice
  warm: { wave: 'triangle', pitch: 294, speed: 1 },
  low: { wave: 'triangle', pitch: 165, speed: 0.8, gain: 0.13 },
  high: { wave: 'sine', pitch: 587, speed: 1.25 },
  reedy: { wave: 'reed', pitch: 349, speed: 1.05, gain: 0.11 },

  // Named characters. Names, waves, pitches and speeds follow the cast table in docs/ACT-1.md.
  aldo: { wave: 'triangle', pitch: 175, speed: 0.75, gain: 0.13 },
  bellini: { wave: 'pulse', pitch: 262, speed: 1.15, gain: 0.14 },
  nina: { wave: 'sine', pitch: 659, speed: 1.4, gain: 0.09 },
  tommaso: { wave: 'triangle', pitch: 220, speed: 1.05, gain: 0.13 },
  vane: { wave: 'reed', pitch: 330, speed: 0.75, gain: 0.105 }, // heard only through her logs
  vera: { wave: 'reed', pitch: 294, speed: 0.95, gain: 0.115 },

  // Townspeople.
  barber: { wave: 'pulse', pitch: 330, speed: 1.1, gain: 0.14 },
  dog_walker: { wave: 'reed', pitch: 440, speed: 1.05, gain: 0.11 },
  ferryman: { wave: 'triangle', pitch: 131, speed: 0.6, gain: 0.13 },
  fisherman: { wave: 'triangle', pitch: 147, speed: 0.85, gain: 0.135 },
  laundry_auntie: { wave: 'sine', pitch: 494, speed: 1.35, gain: 0.095 },
  neighbor: { wave: 'sine', pitch: 466, speed: 1.3, gain: 0.095 },
  olive_seller: { wave: 'pulse', pitch: 196, speed: 1.25, gain: 0.15 },
  postman: { wave: 'reed', pitch: 233, speed: 0.8, gain: 0.115 },
  tavern_keeper: { wave: 'sine', pitch: 349, speed: 1.45, gain: 0.105 },
  tile_polisher: { wave: 'triangle', pitch: 247, speed: 0.95, gain: 0.125 },
  tourist: { wave: 'sine', pitch: 523, speed: 1.2 },
  waiter: { wave: 'sine', pitch: 415, speed: 1.3, gain: 0.1 },
  widow: { wave: 'reed', pitch: 392, speed: 0.9, gain: 0.11 },
};

const BLIP_LILT = [1, 1.06, 0.95, 1.12, 1, 0.9]; // speech-like, and repeatable
const STEP_LILT = [1, 0.91, 1.04, 0.95];
const MAX_SFX = 8;

/** Fill in a voice from a preset name or a partial spec. Unknown names get the warm voice. */
export function resolveVoice(voice) {
  const spec = typeof voice === 'string'
    ? (Object.hasOwn(VOICES, voice) ? VOICES[voice] : VOICES.warm)
    : voice ?? VOICES.cheryl;
  const positive = (value, fallback) => (Number.isFinite(value) && value > 0 ? value : fallback);
  const known = ['sine', 'triangle', 'square', 'sawtooth', 'noise', ...Object.keys(WAVETABLES)];
  const wave = known.includes(spec.wave) ? spec.wave : 'triangle';
  return {
    wave,
    pitch: positive(spec.pitch, VOICES.warm.pitch),
    speed: positive(spec.speed, 1),
    // Waves rich in harmonics sound louder, so they start lower.
    gain: positive(spec.gain, wave === 'sine' || wave === 'triangle' ? 0.11 : 0.07),
  };
}

/** Length of an effect in seconds, without its echo. */
export function sfxDuration(sfx) {
  return Math.max(...sfx.parts.map((part) => (part.at ?? 0) + part.dur));
}

/** Repeatable white noise in -1..1. */
export function noiseSamples(length, seed = 0x4d6f6f6e) {
  const samples = new Float32Array(length);
  let s = seed >>> 0;
  for (let i = 0; i < length; i += 1) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    samples[i] = (s >>> 0) / 0x80000000 - 1;
  }
  return samples;
}

/** Build the shared graph on a context: music and effects buses, one stereo echo, and a master. */
export function createSynth(ctx) {
  const nyquist = ctx.sampleRate / 2;
  const audible = (freq) => Math.min(Math.max(freq, 10), nyquist * 0.95);

  const gainNode = (value, ...targets) => {
    const node = ctx.createGain();
    node.gain.value = value;
    targets.forEach((target) => node.connect(target));
    return node;
  };

  // Volume comes after the limiter, so turning it down does not change the dynamics.
  const master = gainNode(0, ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 6;
  limiter.connect(master);
  // Stands in for the SPC700's Gaussian interpolation, which rolled off the top end.
  const warmth = ctx.createBiquadFilter();
  warmth.type = 'lowpass';
  warmth.frequency.value = audible(8500);
  warmth.Q.value = 0.4;
  warmth.connect(limiter);

  const musicBus = gainNode(0.8, warmth);
  const sfxBus = gainNode(0.9, warmth);

  // Two cross-fed delays, so repeats wander from side to side and darken each time.
  const echoBus = gainNode(1);
  const echoReturn = gainNode(0.5, warmth);
  const taps = [[0.23, -0.5], [0.31, 0.5]].map(([seconds, pan]) => {
    const delay = ctx.createDelay(1);
    delay.delayTime.value = seconds;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2600;
    delay.connect(damp);
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      damp.connect(panner);
      panner.connect(echoReturn);
    } else {
      damp.connect(echoReturn);
    }
    echoBus.connect(delay);
    return { delay, damp };
  });
  taps[0].damp.connect(gainNode(0.34, taps[1].delay));
  taps[1].damp.connect(gainNode(0.34, taps[0].delay));

  const waves = Object.fromEntries(Object.entries(WAVETABLES).map(([name, harmonics]) => [
    name,
    ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), Float32Array.from([0, ...harmonics])),
  ]));

  const noiseLength = Math.floor(ctx.sampleRate * 2);
  const noise = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
  noise.getChannelData(0).set(noiseSamples(noiseLength));

  let sfxEnds = []; // end times of effects still sounding
  let nextBlip = 0;
  let blips = 0;
  let steps = 0;

  function startSource(wave, freq, time, stop) {
    let source;
    if (wave === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      source.start(time, (time * 0.77) % 1.9); // a different stretch of noise each time
    } else {
      source = ctx.createOscillator();
      if (waves[wave]) source.setPeriodicWave(waves[wave]);
      else source.type = wave;
      source.frequency.setValueAtTime(audible(freq), time);
      source.start(time);
    }
    source.stop(stop);
    return source;
  }

  /** Release a voice's nodes once its last source ends. */
  function releaseAfter(sources, nodes) {
    let left = sources.length;
    for (const source of sources) {
      source.onended = () => {
        left -= 1;
        if (left === 0) [...sources, ...nodes].forEach((node) => node.disconnect());
      };
    }
  }

  function playNote(name, { freq, time, duration, gain = 1 }, destination) {
    const spec = INSTRUMENTS[name];
    if (!spec) return;
    const { env, filter } = spec;
    const peak = spec.gain * gain;
    const gate = time + Math.max(duration, env.attack + 0.01);
    const settled = time + env.attack;

    const amp = ctx.createGain();
    amp.connect(destination);
    amp.gain.setValueAtTime(0, time);
    let stop;
    if (env.swell) {
      amp.gain.linearRampToValueAtTime(peak, time + (gate - time) * env.attack);
      amp.gain.linearRampToValueAtTime(0, gate);
      stop = gate;
    } else {
      amp.gain.linearRampToValueAtTime(peak, settled);
      amp.gain.setTargetAtTime(peak * env.sustain, settled, env.decay / 4);
      if (env.sustain > 0) amp.gain.setTargetAtTime(0, gate, env.release / 4);
      stop = env.sustain > 0 ? gate + env.release * 1.5 : settled + env.decay * 1.5;
    }

    const tone = ctx.createBiquadFilter();
    tone.type = filter.type;
    tone.Q.value = filter.q;
    const cutoff = filter.base + filter.track * freq;
    if (env.swell) {
      // Brighten as the wave comes in, then darken as it draws back.
      tone.frequency.setValueAtTime(audible(cutoff * 0.6), time);
      tone.frequency.linearRampToValueAtTime(audible(cutoff * 1.4), time + (gate - time) * env.attack);
      tone.frequency.linearRampToValueAtTime(audible(cutoff * 0.5), gate);
    } else {
      tone.frequency.setValueAtTime(audible(cutoff + (filter.env ?? 0)), time);
      if (filter.env) tone.frequency.setTargetAtTime(audible(cutoff), time, filter.envTime);
    }
    tone.connect(amp);

    const nodes = [amp, tone];
    const sources = spec.layers.map((layer) => {
      const source = startSource(layer.wave, freq * layer.ratio, time, stop);
      if (layer.detune && source.detune) source.detune.value = layer.detune;
      const level = gainNode(layer.gain, tone);
      if (layer.decay) {
        level.gain.setValueAtTime(layer.gain, time);
        level.gain.setTargetAtTime(0, time, layer.decay / 3);
      }
      source.connect(level);
      nodes.push(level);
      return source;
    });
    releaseAfter(sources, nodes);
  }

  function playPart(part, start, pitch, destination) {
    const time = start + (part.at ?? 0);
    const end = time + part.dur;
    const attack = Math.min(part.attack ?? 0.003, part.dur / 2);
    const from = (typeof part.freq === 'string' ? noteToHz(part.freq) : part.freq) * pitch;

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(part.gain, time + attack);
    amp.gain.exponentialRampToValueAtTime(0.0005, end);
    amp.connect(destination);
    const nodes = [amp];

    const source = startSource(part.wave, from, time, end + 0.01);
    if (part.to && part.wave !== 'noise') {
      source.frequency.exponentialRampToValueAtTime(audible(part.to * pitch), end);
    }
    if (part.filter) {
      const filter = ctx.createBiquadFilter();
      filter.type = part.filter.type;
      filter.Q.value = part.filter.q;
      filter.frequency.setValueAtTime(audible(part.filter.freq * pitch), time);
      filter.frequency.exponentialRampToValueAtTime(audible((part.filter.to ?? part.filter.freq) * pitch), end);
      source.connect(filter);
      filter.connect(amp);
      nodes.push(filter);
    } else {
      source.connect(amp);
    }
    return { source, nodes };
  }

  /** Effects have their own voice budget and bus, so they can never steal a note of the music. */
  function claimVoice(duration) {
    const now = ctx.currentTime;
    sfxEnds = sfxEnds.filter((end) => end > now);
    if (sfxEnds.length >= MAX_SFX) return false;
    sfxEnds.push(now + duration);
    return true;
  }

  return {
    musicBus,
    echoBus,
    playNote,

    playSfx(id) {
      if (!Object.hasOwn(SFX, id)) return false;
      const sfx = SFX[id];
      if (!claimVoice(sfxDuration(sfx))) return false;
      const pitch = sfx.vary ? STEP_LILT[steps++ % STEP_LILT.length] : 1;
      const out = gainNode(1, sfxBus);
      const nodes = [out];
      if (sfx.echo) {
        const send = gainNode(sfx.echo, echoBus);
        out.connect(send);
        nodes.push(send);
      }
      const start = ctx.currentTime + 0.005;
      const voices = sfx.parts.map((part) => playPart(part, start, pitch, out));
      releaseAfter(voices.map((v) => v.source), [...voices.flatMap((v) => v.nodes), ...nodes]);
      return true;
    },

    /** Drops blips that arrive faster than the voice speaks, so fast text does not buzz. */
    playBlip(voice) {
      const { wave, pitch, speed, gain } = resolveVoice(voice);
      const now = ctx.currentTime;
      const dur = 0.06 / speed;
      if (now < nextBlip || !claimVoice(dur)) return false;
      nextBlip = now + dur * 1.1;
      const lilt = BLIP_LILT[blips++ % BLIP_LILT.length];
      const filter = wave === 'noise'
        ? { type: 'bandpass', freq: pitch, q: 0.25 }
        : { type: 'lowpass', freq: pitch * 5 + 600, q: 0.5 };
      // Bandpassed white noise carries ~6 dB less RMS than tonal waves at equal peak gain.
      const blipGain = wave === 'noise' ? gain * 1.8 : gain;
      const { source, nodes } = playPart(
        { wave, freq: pitch, dur, gain: blipGain, attack: 0.006, filter }, now + 0.002, lilt, sfxBus);
      releaseAfter([source], nodes);
      return true;
    },

    setMasterGain(value, seconds = 0.15) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(value, now, seconds / 4);
    },
  };
}
