// BGM_EPILOGUE: Saved Moonlit Calavero, Aunt Margo's Moonshine payoff, and Credits.
// 3/4, quarter = 96, D major, steps are sixteenths. Notation is described in src/audio/music.js.
//
// Form: intro (4) | A (8) | A2 (8) | B (8) | C (8), looping from the first A (60.0 s exact loop).
// Resolves the title waltz's B-minor yearning and the terrace's sunlit F#-E-D-A theme into a
// warm D-major moonlit waltz for nylon guitar, tender celesta lullaby, upright bass, and soft surf.

const REST = './12';
const rests = (count) => Array(count).fill(REST);

// Warm fingerpicked 3/4 nylon guitar arpeggios, one bar each.
const waltz = (a, b, c, d) => `${a}/2! ${b}/2? ${c}/2 ${d}/2 ${c}/2? ${b}/2?`;

const D = waltz('D3', 'A3', 'D4', 'F#4');
const DMAJ7 = waltz('D3', 'A3', 'C#4', 'F#4');
const D_FS = waltz('F#2', 'D3', 'A3', 'D4');
const D_A = waltz('A2', 'F#3', 'A3', 'D4');
const G = waltz('G2', 'D3', 'B3', 'D4');
const GMAJ7 = waltz('G2', 'D3', 'B3', 'F#4');
const GM6 = waltz('G2', 'D3', 'Bb3', 'E4');
const BM7 = waltz('B2', 'F#3', 'A3', 'D4');
const FSM7 = waltz('F#2', 'C#3', 'A3', 'E4');
const EM7 = waltz('E3', 'B3', 'D4', 'G4');
const A7SUS = waltz('A2', 'E3', 'G3', 'D4');
const A7 = waltz('A2', 'E3', 'G3', 'C#4');
const EM7_A7 = 'E3/2! B3/2? G4/2 A2/2 C#4/2? G4/2?';

const wave4 = (note) => [`${note}/12`, '_/12', '_/12', '_/12'];

export default {
  id: 'music.epilogue',
  bpm: 96,
  beatsPerBar: 3,
  stepsPerBeat: 4,
  loopFrom: 48,
  channels: [
    {
      // Tender celesta lullaby resolving Cheryl's F#-E-D-A leitmotif peacefully in D major.
      instrument: 'celesta', volume: 0.58, echo: 0.46, pan: 0.14,
      notes: [
        ...rests(3), './6 A4/2? B4/2? C#5/2?',

        // Section A: Cheryl's F#-E-D-A theme glowing over starlit D major.
        'F#5/6! E5/2 D5/4',
        'A4/6? D5/4 F#5/2',
        'G5/6! F#5/2 E5/4',
        'E5/8 ./4',
        'F#5/6! E5/2 D5/4',
        'B5/6! A5/2 G5/4',
        'F#5/4 E5/4 D5/4?',
        'E5/6 C#5/4? A4/2?',

        // Section A2: warm nostalgic ascent recalling No. 4 Terrace and resolving home.
        'F#5/6! E5/2 D5/4',
        'A4/4? D5/4 F#5/4',
        'A5/6! B5/2 A5/4',
        'Bb5/6! A5/2 G5/4',
        'F#5/6! A5/4 F#5/2?',
        'D5/4 E5/4 F#5/4',
        'E5/4 G5/4 C#5/4?',
        'D5/10! ./2',

        // Section B: peaceful lantern-lit terraces and calm refilled harbor.
        'B5/6! A5/2 G5/4',
        'A5/6 F#5/4 D5/2?',
        'G5/4 F#5/4 E5/4',
        'F#5/8 D5/4?',
        'B4/4? D5/4 G5/4!',
        'A5/6! F#5/4 D5/2?',
        'E5/4 F#5/4 G5/4',
        'E5/8 A4/4?',

        // Section C: Aunt Margo's 1974 Moonshine toast and restful night lullaby.
        'F#5/6! E5/2 D5/4',
        'B4/4? D5/4 G5/4',
        'F#5/6! D5/4 A4/2?',
        'B4/6 D5/4? F#5/2?',
        'G5/6! E5/4 C#5/2?',
        'D5/6 F#5/4 A5/2?',
        'G5/4 F#5/4 E5/4?',
        'D5/8 ./2 A4/2?',
      ],
    },
    {
      // Warm acoustic nylon guitar waltz.
      instrument: 'nylon_guitar', volume: 0.56, echo: 0.2, pan: -0.24,
      notes: [
        DMAJ7, GMAJ7, DMAJ7, A7SUS,
        D, D_FS, GMAJ7, A7SUS, BM7, G, EM7, A7,
        D, D_FS, G, GM6, D_A, BM7, EM7_A7, D,
        GMAJ7, FSM7, EM7, D, GMAJ7, D_FS, EM7, A7,
        DMAJ7, GMAJ7, DMAJ7, BM7, EM7, D_FS, EM7_A7, DMAJ7,
      ],
    },
    {
      // Second acoustic guitar weaving warm counter-notes beneath the lullaby.
      instrument: 'nylon_guitar', volume: 0.34, echo: 0.3, pan: 0.36,
      notes: [
        REST, './4 F#4/4? D4/4?', REST, './4 E4/4? A4/4?',
        ...rests(3), './4 B4/4? C#5/4?', ...rests(3), './4 G4/4? E4/4?',
        'A4/12?', 'D5/12?', 'D5/6? G5/6?', 'D5/6? Bb4/6?', 'A4/12?', 'F#4/6? A4/6?', 'G4/6? E4/6?', 'F#4/4? A4/4? D5/4?',
        'D5/12?', 'C#5/12?', 'B4/12?', 'A4/12?', 'D5/12?', 'A4/12?', 'B4/6? G4/6?', 'A4/8? G4/4?',
        'A4/12?', 'B4/12?', 'A4/12?', 'F#4/12?', 'G4/12?', 'A4/12?', 'G4/6? E4/6?', 'F#4/12?',
      ],
    },
    {
      // Cozy upright bass grounding the waltz.
      instrument: 'upright_bass', volume: 0.58, echo: 0.05,
      notes: [
        'D2/12', 'G1/12', 'D2/12', 'A1/8 E2/4?',
        'D2/8 A2/4?', 'F#2/8 A2/4?', 'G1/8 D2/4?', 'A1/8 E2/4?',
        'B1/8 F#2/4?', 'G1/8 D2/4?', 'E2/8 B1/4?', 'A1/8 C#2/4?',
        'D2/8 A2/4?', 'F#2/8 A2/4?', 'G1/8 D2/4?', 'G1/8 Bb1/4?',
        'A1/8 D2/4?', 'B1/8 F#2/4?', 'E2/8 A1/4?', 'D2/8 A1/4?',
        'G1/8 D2/4?', 'F#1/8 C#2/4?', 'E2/8 B1/4?', 'D2/8 A1/4?',
        'G1/8 D2/4?', 'F#2/8 A2/4?', 'E2/8 B1/4?', 'A1/8 E2/4?',
        'D2/12', 'G1/12', 'D2/12', 'B1/12',
        'E2/8 B1/4?', 'F#2/8 A2/4?', 'E2/8 A1/4?', 'D2/8 A1/4?',
      ],
    },
    {
      // Soft moonlit surf lapping calmly against Calavero's restored sea-wall.
      instrument: 'surf_pad', volume: 0.22, echo: 0.18,
      notes: ['A4', 'E4', 'G4', 'D4', 'A4', 'E4', 'G4', 'D4', 'A4'].flatMap(wave4),
    },
  ],
};
