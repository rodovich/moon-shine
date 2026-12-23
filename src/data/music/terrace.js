// BGM_TERRACE: a sunlit afternoon in D major. 6/8, dotted quarter = 92, steps are sixteenths.
// Notation is described in src/audio/music.js.
//
// Form: intro (4) | A (8) | A2 (8) | B (8) | A2 (8) | C (8), looping from the first A.
// The opening F#-E-D-A figure is Cheryl's theme. The title waltz plays the same notes in B minor.

const REST = './12';

// Guitar arpeggios, one bar each, named for their chords.
const D = 'D3/2! A3/2? D4/2 F#4/2 D4/2? A3/2?';
const D_FS = 'F#3/2! A3/2? D4/2 F#4/2 D4/2? A3/2?';
const D_A = 'A2/2! F#3/2? A3/2 D4/2 A3/2? F#3/2?';
const DMAJ7 = 'D3/2! A3/2? C#4/2 F#4/2 C#4/2? A3/2?';
const G = 'G3/2! B3/2? D4/2 G4/2 D4/2? B3/2?';
const G_D = 'D3/2! B3/2? D4/2 G4/2 D4/2? B3/2?';
const GM6 = 'G3/2! Bb3/2? D4/2 E4/2 D4/2? Bb3/2?';
const A7SUS = 'A3/2! D4/2? E4/2 G4/2 E4/2? D4/2?';
const A7 = 'A3/2! C#4/2? E4/2 G4/2 E4/2? C#4/2?';
const A7SUS_A7 = 'A3/2! D4/2? G4/2 A3/2 C#4/2? G4/2?';
const A_G = 'G3/2! A3/2? C#4/2 E4/2 C#4/2? A3/2?';
const BM = 'B2/2! F#3/2? B3/2 D4/2 B3/2? F#3/2?';
const BM7 = 'B2/2! F#3/2? A3/2 D4/2 A3/2? F#3/2?';
const FSM = 'F#3/2! A3/2? C#4/2 F#4/2 C#4/2? A3/2?';
const FSM7 = 'F#3/2! A3/2? C#4/2 E4/2 C#4/2? A3/2?';
const EM7 = 'E3/2! B3/2? D4/2 G4/2 D4/2? B3/2?';
const EM7_A7 = 'E3/2! B3/2? G4/2 A3/2 C#4/2? G4/2?';
const BB_C = 'Bb3/2! D4/2? F4/2 C4/2! E4/2? G4/2';

const guitarA2 = [D, D_FS, G, GM6, D_A, BM7, EM7_A7, D];
const bassA2 = [
  'D2/6 A2/4 D2/2?', 'F#2/6 A2/4 F#2/2?', 'G2/6 D2/4 G2/2?', 'G2/6 Bb2/4 G2/2?',
  'A2/6 F#2/4 A2/2?', 'B2/6 F#2/4 B2/2?', 'E2/6 A2/4 C#2/2?', 'D2/6 A2/4 D2/2?',
];
const melodyA2 = [
  'F#5/4! E5/2 D5/4 A4/2?',
  'A4/2? D5/2 E5/2 F#5/6!',
  'G5/4 A5/2 B5/4! A5/2',
  'Bb5/4! A5/2 G5/4 E5/2?',
  'F#5/6 A5/4 F#5/2?',
  'D5/4 E5/2 F#5/4 D5/2?',
  'E5/4 G5/2 F#5/2 E5/2 C#5/2?',
  'D5/8! ./4',
];

const wave = (note) => [`${note}/12`, '_/12', '_/12', '_/12'];

export default {
  id: 'music.terrace',
  bpm: 92,
  beatsPerBar: 2,
  stepsPerBeat: 6,
  loopFrom: 48,
  channels: [
    {
      instrument: 'nylon_guitar', volume: 0.55, echo: 0.14, pan: -0.25,
      notes: [
        D, G_D, D, A7SUS_A7,
        D, D_FS, G, A7SUS, BM, G, EM7, A7,
        ...guitarA2,
        G, A_G, FSM, BM7, G, BB_C, D, A7SUS,
        ...guitarA2,
        DMAJ7, G_D, DMAJ7, G_D, BM7, FSM7, EM7, A7SUS_A7,
      ],
    },
    {
      instrument: 'marimba', volume: 0.62, echo: 0.24, pan: 0.18,
      notes: [
        REST, REST, REST, './6 A4/2? B4/2? C#5/2',

        'F#5/4! E5/2 D5/4 A4/2?',
        'A4/2? D5/2 E5/2 F#5/6!',
        'G5/4 F#5/2 E5/4 D5/2?',
        'E5/10 ./2',
        'F#5/4! E5/2 D5/4 B4/2?',
        'B4/2? D5/2 G5/2 B5/6!',
        'A5/4 G5/2 F#5/4 E5/2?',
        'E5/4 C#5/2? A4/6?',

        ...melodyA2,

        'B5/6! A5/2 G5/2 B5/2',
        'A5/8 E5/4?',
        'A5/6! F#5/2 E5/2? F#5/2',
        'F#5/4 D5/2? B4/6?',
        'D5/2? E5/2 G5/2 B5/4! A5/2',
        'Bb5/4! F5/2 G5/4 E5/2',
        'F#5/8! D5/2? E5/2?',
        'E5/8 ./4',

        ...melodyA2,

        './6 A4/2? D5/2 F#5/2',
        'G5/6 D5/6?',
        './6 A4/2? C#5/2 F#5/2',
        'E5/4 D5/2 B4/6?',
        'D5/4 F#5/2 A5/6!',
        'E5/4 C#5/2? A4/6?',
        'G4/2? B4/2 D5/2 F#5/4 E5/2',
        'D5/6 C#5/6?',
      ],
    },
    {
      // A second guitar holds long tones under the tune once it has been heard once.
      instrument: 'nylon_guitar', volume: 0.36, echo: 0.3, pan: 0.4,
      notes: [
        REST, REST, REST, REST,
        REST, REST, REST, 'B4/6? C#5/6?', REST, REST, REST, './6 G4/2? E4/2? C#4/2?',
        'A4/12', 'D5/12', 'D5/6 G5/6', 'D5/6 Bb4/6', 'A4/12', 'F#4/6 A4/6', 'G4/6 E4/6', 'F#4/4 A4/2? D5/6',
        'D5/12', 'C#5/12', 'C#5/12', 'A4/12', 'B4/12', 'D5/6 C5/6', 'A4/12', './4 D5/2? C#5/2 B4/2? A4/2?',
        'A4/12', 'D5/12', 'D5/6 G5/6', 'D5/6 Bb4/6', 'A4/12', 'F#4/6 A4/6', 'G4/6 E4/6', 'F#4/4 A4/2? D5/6',
        REST, './8 B4/2? D5/2?', REST, REST, 'F#4/12?', 'E4/12?', 'D4/12?', REST,
      ],
    },
    {
      instrument: 'upright_bass', volume: 0.6, echo: 0,
      notes: [
        'D2/12', 'D2/12', 'D2/12', 'A2/6 A2/4 C#2/2?',
        'D2/6 A2/4 D2/2?', 'F#2/6 A2/4 F#2/2?', 'G2/6 D2/4 G2/2?', 'A2/6 E2/4 A2/2?',
        'B2/6 F#2/4 B2/2?', 'G2/6 D2/4 G2/2?', 'E2/6 B2/4 E2/2?', 'A2/6 E2/4 C#2/2?',
        ...bassA2,
        'G2/6 D2/4 G2/2?', 'G2/6 E2/4 G2/2?', 'F#2/6 C#2/4 F#2/2?', 'B2/6 F#2/4 B2/2?',
        'G2/6 D2/4 G2/2?', 'Bb2/6 C2/6', 'D2/6 A2/4 D2/2?', 'A2/6 E2/4 A2/2?',
        ...bassA2,
        'D2/12', 'D2/12', 'D2/12', 'D2/8 A2/4?',
        'B2/12', 'F#2/12', 'E2/12', 'A2/6 A2/4 C#2/2?',
      ],
    },
    {
      // A wave every four bars (five seconds), each breaking at its own height.
      instrument: 'surf_pad', volume: 0.2, echo: 0.1,
      notes: ['A4', 'E4', 'G4', 'D4', 'A4', 'E4', 'B4', 'F4', 'G4', 'D4', 'A4'].flatMap(wave),
    },
  ],
};
