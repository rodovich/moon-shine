// BGM_CALAVERO_CHANGED: upper town after the Great City Change. 3/4, quarter = 86, G minor,
// steps are sixteenths. Notation is described in src/audio/music.js.
//
// Form: intro (4) | A (8) | A2 (8) | B (8) | C (4), looping from the first A (~58.6 s loop).
// Echoes Calavero's sunlit waltz in G minor with a detuned accordion, sparse mandolin, and the
// low pulsing C-sharp cistern drone humming through the grates.

const REST = './12';
const rests = (count) => Array(count).fill(REST);

// Sparse minor accompaniment: hollow mandolin pluck, lone guitar beat-two chord, heavy bass.
const arp = (a, b, c) => `${a}/4! ${b}/4? ${c}/4?`;
const mist = (chord) => `./4 ${chord}/4? ./4`;
const bass = (root, low) => `${root}/6! ./2 ${low}/4?`;

const GM = [arp('G3', 'Bb3', 'D4'), mist('Bb3+D4'), bass('G2', 'D2')];
const GM_BB = [arp('Bb3', 'D4', 'G4'), mist('D4+G4'), bass('Bb2', 'G2')];
const GM_D = [arp('D4', 'G4', 'Bb4'), mist('Bb3+G4'), bass('D2', 'Bb2')];
const CM = [arp('G3', 'C4', 'Eb4'), mist('C4+Eb4'), bass('C3', 'G2')];
const D7 = [arp('A3', 'C4', 'F#4'), mist('C4+F#4'), bass('D2', 'A2')];
const D7B9 = [arp('A3', 'C4', 'Eb4'), mist('C4+F#4'), bass('D2', 'A2')];
const EB = [arp('G3', 'Bb3', 'Eb4'), mist('Bb3+Eb4'), bass('Eb2', 'Bb2')];
const AB = [arp('Ab3', 'C4', 'Eb4'), mist('C4+Eb4'), bass('Ab2', 'Eb2')];
const AM7B5 = [arp('A3', 'C4', 'Eb4'), mist('C4+G4'), bass('A2', 'Eb2')];
const AM7B5_D7 = ['A3/4! C4/4? F#4/4?', './4 C4+Eb4/4 C4+F#4/4?', 'A2/8! D2/4'];
const CS_DIM = [arp('G3', 'Bb3', 'C#4'), mist('Bb3+E4'), bass('C#3', 'G2')];
const BB = [arp('Bb3', 'D4', 'F4'), mist('D4+F4'), bass('Bb2', 'F2')];

const chordsA2 = [GM, GM_BB, CM, CS_DIM, GM_D, AB, AM7B5_D7, GM];
const chords = [
  GM, CS_DIM, GM, D7,
  GM, GM_BB, CM, D7, EB, CM, AM7B5, D7B9,
  ...chordsA2,
  EB, BB, CM, GM, EB, CS_DIM, D7, D7B9,
  GM, D7B9, GM, D7,
];
const part = (index) => chords.map((chord) => chord[index]);

const melodyA2 = [
  'Bb4/6! A4/2 G4/4',
  'D4/4? G4/4 Bb4/4',
  'Eb5/4 G5/4! Eb5/4',
  'D5/6! C#5/2 C5/4?',
  'D5/8 Bb4/4',
  'Ab4/4 Bb4/4 D5/4!',
  'C5/4 A4/4? F#4/4',
  'G4/8 ./4',
];
const harmonyA2 = [
  'G4/6 F#4/2 D4/4',
  'Bb3/4? D4/4 G4/4',
  'C5/4 Eb5/4 C5/4',
  'Bb4/6 G4/2 G4/4?',
  'Bb4/8 G4/4',
  'Eb4/4 G4/4 Ab4/4',
  'A4/4 Eb4/4? C4/4',
  'D4/8 ./4',
];

// Pulsing C-sharp cistern drone: breathes every two bars under the mist-choked streets.
const CS_PULSE = ['C#3/12', './4 C#3/8?'];
const CS_HOLD = ['C#3/12!', '_/8 ./4'];

export default {
  id: 'music.calavero_changed',
  bpm: 86,
  beatsPerBar: 3,
  stepsPerBeat: 4,
  loopFrom: 48,
  channels: [
    {
      instrument: 'detuned_accordion', volume: 0.96, echo: 0.28, pan: 0.12,
      notes: [
        REST, REST, REST, './8 D4/2? G4/2?',

        'Bb4/6! A4/2 G4/4',
        'D4/4? G4/4 Bb4/4',
        'Eb5/6! D5/2 C5/4',
        'A4/8 ./4',
        'Bb4/6! A4/2 G4/4',
        'Eb4/4? G4/4 C5/4',
        'Eb5/4! D5/4 C5/4',
        'D5/6 C5/2? F#4/4?',

        ...melodyA2,

        'Eb5/8! F5/4',
        'D5/8 Bb4/4?',
        'C5/4 Eb5/4 G5/4!',
        'D5/12',
        'Eb5/8! F#5/4',
        'G5/6! F5/2 Eb5/4',
        'D5/4 C5/4? A4/4',
        'C5/8 F#4/4?',

        'G4/8 Bb4/4?',
        'A4/8 F#4/4?',
        'G4/8 D4/4?',
        './4 D4/4? G4/4?',
      ],
    },
    {
      instrument: 'detuned_accordion', volume: 0.42, echo: 0.36, pan: -0.22,
      notes: [
        ...rests(12),
        ...harmonyA2,
        'G4/12?', 'F4/12?', 'Eb4/8? G4/4?', 'Bb4/12?', 'G4/12?', 'C#5/12?', 'A4/8? F#4/4?', 'Eb4/12?',
        'D4/12?', 'C4/12?', 'Bb3/12?', REST,
      ],
    },
    {
      instrument: 'mandolin', volume: 0.56, echo: 0.3, pan: -0.34,
      notes: part(0),
    },
    {
      // Lonely high mandolin echoes answering in the silences.
      instrument: 'mandolin', volume: 0.48, echo: 0.42, pan: 0.36,
      notes: [
        './4 D5/4? Bb4/4?', REST, './4 G5/4? D5/4?', './8 F#5/2? D5/2?',
        REST, REST, REST, './4 A5/2? F#5/2? D5/4?', REST, REST, REST, './8 D5/2? F#5/2?',
        ...rests(3), './8 G5/2? A5/2?', './8 G5/2? D5/2?', REST, REST, './4 D5/2? G5/2? Bb5/4?',
        REST, './4 F5/2? D5/2? Bb4/4?', REST, './4 Bb5/2? G5/2? D5/4?', REST, REST, './8 A5/2? F#5/2?', './8 D5/2? F#5/2?',
        './4 Bb5/4? G5/4?', './4 F#5/4? D5/4?', './4 G5/4? D5/4?', REST,
      ],
    },
    {
      instrument: 'nylon_guitar', volume: 0.26, echo: 0.18, pan: 0.28,
      notes: part(1),
    },
    {
      instrument: 'upright_bass', volume: 0.72, echo: 0.08,
      notes: part(2),
    },
    {
      // The Whispering Cistern's C-sharp hum pulsing through every plaza grate.
      instrument: 'brass_drone', volume: 0.52, echo: 0.45, pan: -0.1,
      notes: [
        ...CS_PULSE, ...CS_PULSE,
        ...CS_PULSE, 'C#3/12?', 'D3/8? ./4', ...CS_PULSE, 'C#3/12', 'D3/12?',
        ...CS_PULSE, ...CS_HOLD, ...CS_PULSE, 'C#3/12?', 'G2/8? ./4',
        ...CS_PULSE, 'G2/12?', 'C#3/8? ./4', ...CS_HOLD, 'C#3/12', 'D3/8? ./4',
        ...CS_HOLD, ...CS_PULSE,
      ],
    },
  ],
};
