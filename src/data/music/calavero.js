// BGM_CALAVERO: the upper town, out in the sun. 3/4, quarter = 112, G major, steps are sixteenths.
// Notation is described in src/audio/music.js.
//
// Form: intro (4) | A (8) | A2 (8) | B (8) | A2 (8) | C (8), looping from the first A.
// The tune opens on B-A-G-D: Cheryl's theme from the terrace, up a fourth and turned into a waltz.

const REST = './12';
const rests = (count) => Array(count).fill(REST);

// One bar of accompaniment per chord: mandolin arpeggio, guitar on beats two and three, bass.
const arp = (a, b, c, d) => `${a}/2! ${b}/2? ${c}/2 ${d}/2 ${c}/2? ${b}/2?`;
const pah = (chord) => `./4 ${chord}/4 ${chord}/4?`;
const pluck = (root, fifth) => `${root}/4! ./4 ${fifth}/4?`;

const G = [arp('G3', 'B3', 'D4', 'G4'), pah('B3+D4'), pluck('G2', 'D2')];
const G_B = [arp('B3', 'D4', 'G4', 'B4'), pah('D4+G4'), pluck('B2', 'G2')];
const G_D = [arp('D4', 'G4', 'B4', 'D5'), pah('B3+G4'), pluck('D2', 'B2')];
const C = [arp('G3', 'C4', 'E4', 'G4'), pah('C4+E4'), pluck('C3', 'G2')];
const CM6 = [arp('G3', 'C4', 'Eb4', 'A4'), pah('C4+Eb4'), pluck('C3', 'G2')];
const D = [arp('A3', 'D4', 'F#4', 'A4'), pah('D4+F#4'), pluck('D2', 'A2')];
const D7 = [arp('A3', 'C4', 'D4', 'F#4'), pah('C4+F#4'), pluck('D2', 'A2')];
const EM = [arp('G3', 'B3', 'E4', 'G4'), pah('B3+E4'), pluck('E2', 'B2')];
const E7 = [arp('G#3', 'B3', 'D4', 'E4'), pah('B3+D4'), pluck('E2', 'G#2')];
const AM7 = [arp('A3', 'C4', 'E4', 'G4'), pah('C4+E4'), pluck('A2', 'E2')];
const AM7_D7 = ['A3/2! C4/2? E4/2 G4/2 F#4/2 D4/2?', './4 C4+E4/4 C4+F#4/4?', 'A2/8! D2/4'];
const A7 = [arp('A3', 'C#4', 'E4', 'G4'), pah('C#4+G4'), pluck('A2', 'E2')];
const BM = [arp('B3', 'D4', 'F#4', 'B4'), pah('D4+F#4'), pluck('B2', 'F#2')];
const CS_DIM = [arp('G3', 'Bb3', 'C#4', 'E4'), pah('Bb3+E4'), pluck('C#3', 'G2')];

const chordsA2 = [G, G_B, C, CM6, G_D, E7, AM7_D7, G];
const chords = [
  G, C, G, D7,
  G, G_B, C, D7, EM, C, AM7, D7,
  ...chordsA2,
  EM, BM, C, G, EM, A7, D, D7,
  ...chordsA2,
  C, G_B, AM7, G, C, CS_DIM, G_D, D7,
];
const part = (index) => chords.map((chord) => chord[index]);

const melodyA2 = [
  'B4/6! A4/2 G4/4',
  'D4/4? G4/4 B4/4',
  'E5/4 G5/4! E5/4',
  'Eb5/6! D5/2 C5/4?',
  'D5/8 B4/4',
  'G#4/4 B4/4 D5/4!',
  'C5/4 A4/4? F#4/4',
  'G4/8 ./4',
];
const harmonyA2 = [
  'G4/6 F#4/2 D4/4',
  'B3/4? D4/4 G4/4',
  'C5/4 E5/4 C5/4',
  'C5/6 A4/2 G4/4?',
  'B4/8 G4/4',
  'E4/4 G#4/4 B4/4',
  'A4/4 E4/4? C4/4',
  'B3/8 ./4',
];
// Mandolin answers in the breaths the tune takes.
const answersA2 = [
  ...rests(3), './8 G5/2? A5/2?', './8 G5/2? D5/2?', REST, REST, './4 D5/2? G5/2 B5/4?',
];

const CLIP = './4 G5/4 D5/2? G5/2?';
const CLOP = './4 G5/4 D5/4?';
const TURN = 'D5/2 ./2 G5/2 D5/2? G5/2 G5/2?';
const block8 = [CLIP, CLOP, CLIP, CLOP, CLIP, CLOP, CLIP, TURN];

export default {
  id: 'music.calavero',
  bpm: 112,
  beatsPerBar: 3,
  stepsPerBeat: 4,
  loopFrom: 48,
  channels: [
    {
      instrument: 'accordion', volume: 0.8, echo: 0.14, pan: 0.1,
      notes: [
        REST, REST, REST, './8 D4/2? G4/2?',

        'B4/6! A4/2 G4/4',
        'D4/4? G4/4 B4/4',
        'E5/6! D5/2 C5/4',
        'A4/8 ./4',
        'B4/6! A4/2 G4/4',
        'E4/4? G4/4 C5/4',
        'E5/4! D5/4 C5/4',
        'D5/6 C5/2? A4/4?',

        ...melodyA2,

        'E5/8! F#5/4',
        'D5/8 B4/4?',
        'C5/4 E5/4 G5/4!',
        'D5/12',
        'E5/8! F#5/4',
        'G5/6! F#5/2 E5/4',
        'F#5/4 D5/4? A4/4',
        'C5/8 A4/4?',

        ...melodyA2,

        // The mandolin has the tune; the accordion only breathes under it.
        'E4/12?', 'D4/12?', 'E4/12?', 'D4/12?', 'E4/12?', 'G4/12?', 'D4/12?', 'C4/4? D4/4? F#4/4',
      ],
    },
    { instrument: 'mandolin', volume: 0.5, echo: 0.1, pan: -0.32, notes: part(0) },
    {
      instrument: 'mandolin', volume: 0.85, echo: 0.24, pan: 0.36,
      notes: [
        './4 D5/2? G5/2 B5/4?', './8 G5/2? E5/2?', './4 D5/2? G5/2 B5/4?', './4 A5/2? F#5/2? D5/4?',
        REST, REST, REST, './4 A5/2? F#5/2? D5/4?', REST, REST, REST, './8 D5/2? F#5/2?',
        ...answersA2,
        REST, './4 F#5/2? D5/2? B4/4?', REST, './4 B5/2? G5/2? D5/4?', REST, REST, './8 A5/2? F#5/2?', './8 D5/2? F#5/2?',
        ...answersA2,

        // Repeated sixteenths are the nearest thing to a tremolo at this grid.
        'E5/2! E5/1? E5/1? G5/4 C6/4!',
        'B5/6! A5/2 G5/4',
        'A5/2! A5/1? A5/1? G5/4 E5/4',
        'G5/8 D5/4?',
        'E5/2! E5/1? E5/1? G5/4 C6/4!',
        'Bb5/4! G5/4 E5/4',
        'D5/2 G5/2 B5/2! A5/2 G5/4',
        'F#5/4 A5/4 D5/4?',
      ],
    },
    {
      instrument: 'accordion', volume: 0.36, echo: 0.2, pan: -0.12,
      notes: [
        ...rests(12),
        ...harmonyA2,
        'G4/12?', 'F#4/12?', 'E4/8? G4/4?', 'B4/12?', 'G4/12?', 'C#5/12?', 'A4/8? F#4/4?', 'F#4/12?',
        ...harmonyA2,
        ...rests(8),
      ],
    },
    { instrument: 'nylon_guitar', volume: 0.24, pan: 0.22, notes: part(1) },
    { instrument: 'upright_bass', volume: 0.6, notes: part(2) },
    {
      instrument: 'woodblock', volume: 0.45, echo: 0.08, pan: -0.15,
      notes: [REST, REST, CLOP, TURN, ...block8, ...block8, ...block8, ...block8, ...block8],
    },
  ],
};
