// BGM_HARBOR: the quay and the iron pier. 4/4, quarter = 104, D major, steps are triplet eighths,
// so a pair of notes written 2 + 1 has the roll of a moored boat.
// Notation is described in src/audio/music.js.
//
// Form: intro (4) | A (8) | A2 (8) | B (8) | C (4), looping from the first A.
// In C the trumpet and the concertina call to each other across the water.

const REST = './12';
const rests = (count) => Array(count).fill(REST);

// One bar per chord: guitar on the backbeats, and a bass that rocks between two notes.
const chop = (chord) => `./3 ${chord}/2 ${chord}/1? ./3 ${chord}/2 ${chord}/1?`;
const rock = (root, fifth, lead) => `${root}/5! ${root}/1? ${fifth}/3 ${lead}/3?`;

const D = [chop('A3+F#4'), rock('D2', 'A2', 'F#2')];
const BM7 = [chop('A3+D4'), rock('B2', 'F#2', 'A2')];
const BM = [chop('B3+F#4'), rock('B2', 'F#2', 'A2')];
const G = [chop('B3+G4'), rock('G2', 'D2', 'G2')];
const G_D = [chop('B3+G4'), rock('D2', 'G2', 'D2')];
const A7 = [chop('C#4+G4'), rock('A2', 'E2', 'C#2')];
const A_G = [chop('C#4+E4'), rock('G2', 'E2', 'G2')];
const A7SUS = [chop('D4+G4'), rock('A2', 'E2', 'A2')];
const FSM = [chop('A3+C#4'), rock('F#2', 'C#2', 'F#2')];
const D7_C = [chop('A3+F#4'), rock('C3', 'A2', 'C3')];
const G_B = [chop('B3+D4'), rock('B2', 'G2', 'B2')];
const GM_BB = [chop('Bb3+D4'), rock('Bb2', 'G2', 'Bb2')];
const D_A = [chop('A3+D4'), rock('A2', 'D2', 'A2')];
const B7 = [chop('A3+D#4'), rock('B2', 'F#2', 'D#2')];
const E7_GS = [chop('B3+D4'), rock('G#2', 'E2', 'G#2')];
const EM7_A7 = ['./3 G3+D4/2 G3+D4/1? ./3 C#4+G4/2 C#4+G4/1?', 'E2/5! E2/1? A2/3 C#2/3?'];

const chords = [
  D, G_D, D, A7,
  D, BM7, G, A7, D, FSM, G, A7,
  D, D7_C, G_B, GM_BB, D_A, B7, EM7_A7, D,
  G, A_G, FSM, BM, G, E7_GS, A7SUS, A7,
  D, G_D, D, A7,
];
const part = (index) => chords.map((chord) => chord[index]);

const BRUSH = 'D4/3? A4/2! D4/1? D4/3? A4/2! D4/1?';
const FILL = 'D4/3? A4/2! D4/1? A4/1? A4/1 A4/1 A4/2! D4/1?';
const brush4 = [BRUSH, BRUSH, BRUSH, FILL];

const wave = (note) => [`${note}/12`, '_/12'];

export default {
  id: 'music.harbor',
  bpm: 104,
  beatsPerBar: 4,
  stepsPerBeat: 3,
  loopFrom: 48,
  channels: [
    {
      instrument: 'concertina', volume: 0.84, echo: 0.2, pan: 0.12,
      notes: [
        REST, REST, REST, REST,

        'A4/2 D5/1 F#5/3! E5/2 D5/1 A4/3?',
        'B4/2 D5/1 F#5/3 D5/6',
        'G5/3! F#5/2 E5/1 D5/3 B4/3?',
        'C#5/2 D5/1 E5/6 ./3',
        'A4/2 D5/1 F#5/3! E5/2 D5/1 A4/3?',
        'C#5/2 E5/1 A5/3! F#5/6',
        'G5/2 F#5/1 E5/3 D5/2 E5/1 B4/3?',
        'C#5/3 B4/3? A4/3? ./3',

        'A4/2 D5/1 F#5/3! E5/2 D5/1 A4/3?',
        'A4/2 D5/1 F#5/3 A5/6!',
        'B5/3! A5/2 G5/1 F#5/3? D5/3',
        'Bb5/3! A5/2 G5/1 D5/6',
        'F#5/2! G5/1 A5/3 F#5/2 E5/1 D5/3',
        'D#5/3 F#5/3 A5/6!',
        'G5/2 F#5/1 E5/3 C#5/2 D5/1 E5/3',
        'D5/9 ./3',

        'B4/6 D5/3 G5/3!',
        'C#5/6 E5/3 A5/3!',
        'A5/6 F#5/2 E5/1 C#5/3?',
        'D5/9 B4/3?',
        'B4/6 D5/3 G5/3!',
        'G#5/3! F#5/2 E5/1 D5/3 B4/3?',
        'D5/6 E5/6',
        'C#5/6 ./6',

        './6 F#5/2? E5/1? D5/3?',
        './6 G5/2? F#5/1? D5/3?',
        './6 F#5/2? E5/1? A4/3?',
        'C#5/2? D5/1? E5/3 ./6',
      ],
    },
    {
      // Second time through, a second concertina keeps the first company.
      instrument: 'concertina', volume: 0.46, echo: 0.24, pan: -0.28,
      notes: [
        ...rests(12),
        'F#4/2 A4/1 D5/3 C#5/2 A4/1 F#4/3?',
        'F#4/2 A4/1 D5/3 F#5/6',
        'G5/3 F#5/2 D5/1 D5/3? B4/3',
        'G5/3 F#5/2 D5/1 Bb4/6',
        'D5/2 E5/1 F#5/3 D5/2 C#5/1 A4/3',
        'B4/3 D#5/3 F#5/6',
        'E5/2 D5/1 B4/3 G4/2 A4/1 C#5/3',
        'A4/9 ./3',
        ...rests(12),
      ],
    },
    {
      instrument: 'muted_trumpet', volume: 0.64, echo: 0.34, pan: -0.18,
      notes: [
        'F#4/12?', 'G4/12?', 'A4/12?', 'G4/9? ./3',

        REST, REST, 'B4/12?', 'A4/9? ./3', REST, 'A4/12?', 'B4/12?', 'G4/9? ./3',
        'F#4/12?', 'F#4/12?', 'G4/12', 'G4/12?', 'F#4/12?', 'A4/12', 'B4/6? G4/6?', 'F#4/9? ./3',
        'D4/12', 'E4/12', 'E4/12', 'F#4/12', 'D4/12', 'E4/12', 'G4/12', 'G4/9 ./3',

        'D4/2 F#4/1 A4/6! ./3',
        'D4/2 G4/1 B4/6! ./3',
        'D4/2 F#4/1 A4/6! ./3',
        './6 G4/3 E4/3?',
      ],
    },
    { instrument: 'nylon_guitar', volume: 0.25, echo: 0.06, pan: 0.32, notes: part(0) },
    { instrument: 'upright_bass', volume: 0.58, notes: part(1) },
    {
      instrument: 'brushed_snare', volume: 0.55, pan: 0.08,
      notes: [REST, REST, BRUSH, FILL, ...Array.from({ length: 7 }, () => brush4).flat()],
    },
    {
      // Hulls knocking against the pier, off the beat and never in the same place twice running.
      instrument: 'woodblock', volume: 0.45, echo: 0.4, pan: -0.5,
      notes: [
        './8 D4/4?', REST, './5 F4/7?', REST,
        REST, './8 D4/1? F4/3?', REST, REST, './5 C4/7?', REST, REST, './10 D4/2?',
        ...rests(8), // the second concertina needs the voice
        REST, './8 D4/1? F4/3?', REST, REST, './5 C4/7?', REST, REST, './10 D4/2?',
        './8 D4/4?', REST, './5 F4/7?', REST,
      ],
    },
    {
      instrument: 'surf_pad', volume: 0.22, echo: 0.1,
      notes: ['A4', 'E4', 'G4', 'D4', 'B4', 'E4', 'A4', 'F4', 'G4', 'D4', 'A4', 'E4', 'B4', 'D4', 'G4', 'E4'].flatMap(wave),
    },
  ],
};
