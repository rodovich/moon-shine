// Title: a moonlit lullaby waltz. 3/4, quarter = 84, steps are eighths.
// Notation is described in src/audio/music.js.
//
// Form: intro (4) | A (8) | A2 (8) | B (8), looping from the first A.
// Begins on the terrace theme's F#-E-D-A, but over B minor: the same town by night.

const REST = './6';

const BM9 = 'B2/1! F#3/1? C#4/1 D4/1 C#4/1? F#3/1?';
const GMAJ7 = 'G2/1! D3/1? B3/1 F#4/1 B3/1? D3/1?';
const G = 'G2/1! D3/1? B3/1 D4/1 B3/1? D3/1?';
const GM6 = 'G2/1! D3/1? Bb3/1 E4/1 Bb3/1? D3/1?';
const D = 'D3/1! A3/1? D4/1 F#4/1 D4/1? A3/1?';
const D_FS = 'F#2/1! D3/1? A3/1 D4/1 A3/1? D3/1?';
const D_A = 'A2/1! F#3/1? A3/1 D4/1 A3/1? F#3/1?';
const A_CS = 'C#3/1! A3/1? C#4/1 E4/1 C#4/1? A3/1?';
const EM9 = 'E3/1! B3/1? D4/1 F#4/1 D4/1? B3/1?';
const EM7 = 'E3/1! B3/1? D4/1 G4/1 D4/1? B3/1?';
const FS7 = 'F#2/1! C#3/1? A#3/1 E4/1 A#3/1? C#3/1?';
const FSM7 = 'F#2/1! C#3/1? A3/1 E4/1 A3/1? C#3/1?';
const BBMAJ7 = 'Bb2/1! F3/1? A3/1 D4/1 A3/1? F3/1?';
const A7SUS = 'A2/1! E3/1? G3/1 D4/1 G3/1? E3/1?';
const A7SUS_A7 = 'A2/1! E3/1? G3/1 D4/1 C#4/1? G3/1?';
const A7 = 'A2/1! E3/1? G3/1 C#4/1 G3/1? E3/1?';

const wave = (note) => [`${note}/6`, '_/6'];

export default {
  id: 'music.title',
  bpm: 84,
  beatsPerBar: 3,
  stepsPerBeat: 2,
  loopFrom: 24,
  channels: [
    {
      instrument: 'celesta', volume: 0.6, echo: 0.42, pan: 0.12,
      notes: [
        REST, REST, REST, './4 A5/1? D6/1?',

        'F#5/3! E5/1 D5/2',
        'A4/4 D5/2?',
        'F#5/3 G5/1 A5/2!',
        'E5/6',
        'F#5/3! E5/1 D5/2',
        'B5/4! A5/2',
        'G5/2 F#5/2 E5/2?',
        'F#5/4 A#4/2?',

        'F#5/3! E5/1 D5/2',
        'A4/2? D5/2 F#5/2',
        'A5/3! B5/1 A5/2',
        'D6/4! B5/2',
        'Bb5/3! A5/1 G5/2',
        'F#5/4 D5/2?',
        'E5/2 D5/2 C#5/2?',
        'D5/6',

        'B5/2! A5/2 F#5/2',
        'A5/2 E5/2 C#5/2?',
        'B4/2? D5/2 F#5/2',
        'A5/4! E5/2?',
        'G5/3 F#5/1 E5/2',
        'F5/4! D5/2?',
        'E5/6',
        'E5/2? C#5/2? A4/2?',
      ],
    },
    {
      instrument: 'nylon_guitar', volume: 0.5, echo: 0.22, pan: -0.22,
      notes: [
        BM9, GMAJ7, BM9, GMAJ7,
        BM9, GMAJ7, D, A_CS, BM9, GMAJ7, EM9, FS7,
        BM9, GMAJ7, D_FS, G, GM6, D_A, A7SUS_A7, D,
        GMAJ7, FSM7, GMAJ7, FSM7, EM7, BBMAJ7, A7SUS, A7,
      ],
    },
    {
      instrument: 'upright_bass', volume: 0.52, echo: 0.05,
      notes: [
        REST, REST, 'B1/6', 'G1/6',
        'B1/4 F#2/2?', 'G1/4 D2/2?', 'D2/4 A2/2?', 'C#2/4 A2/2?',
        'B1/4 F#2/2?', 'G1/4 D2/2?', 'E2/4 B1/2?', 'F#2/4 C#2/2?',
        'B1/4 F#2/2?', 'G1/4 D2/2?', 'F#2/4 A2/2?', 'G2/4 D2/2?',
        'G1/4 Bb1/2?', 'A1/4 D2/2?', 'A1/4 E2/2?', 'D2/4 A1/2?',
        'G1/6', 'F#1/6', 'G1/6', 'F#1/6',
        'E2/4 B1/2?', 'Bb1/4 F2/2?', 'A1/6', 'A1/4 A#1/2?', // walks up to the B it returns to
      ],
    },
    {
      // Moonlight on the water: high answers in the gaps the tune leaves.
      instrument: 'celesta', volume: 0.24, echo: 0.7, pan: -0.45,
      notes: [
        './2 F#6/2? D6/2?', REST, './2 F#6/2? C#6/2?', REST,
        REST, REST, REST, './2 A5/1? C#6/1? E6/2?', REST, REST, REST, REST,
        REST, REST, REST, REST, REST, './4 A5/1? D6/1?', REST, './1 F#5/1? A5/1? D6/1? F#6/2?',
        './3 D6/1? F#6/2?', './3 C#6/1? E6/2?', './3 D6/1? F#6/2?', './3 C#6/1? E6/2?',
        REST, './3 D6/1? A6/2?', './1 A5/1? D6/1? E6/1? A6/2?', REST,
      ],
    },
    {
      instrument: 'surf_pad', volume: 0.24, echo: 0.2,
      notes: ['A4', 'D4', 'G4', 'D4', 'A4', 'E4', 'F4', 'D4', 'B4', 'E4', 'G4', 'D4', 'A4', 'E4'].flatMap(wave),
    },
  ],
};
