// BGM_HARBOR_CHANGED: the drained quay and tilted skiffs after the Great City Change.
// 4/4, quarter = 84, D minor, steps are triplet eighths. Notation is described in src/audio/music.js.
//
// Form: intro (2) | A (8) | B (8) | C (4), looping from the first A (~57.1 s loop).
// Echoes the harbor tune drained of sunlight: hollow surf wind, slow minor bass, sparse eerie
// concertina, and grinding metallic beacon creaks across the exposed mud.

const REST = './12';
const rests = (count) => Array(count).fill(REST);

// Slow dragging bassline over exposed harbor silt.
const drag = (root, fifth) => `${root}/6! ./3 ${fifth}/3?`;
const hold = (note) => `${note}/12`;

const DM = [drag('D2', 'A2'), hold('D2')];
const DM_F = [drag('F2', 'D2'), hold('D2')];
const BB = [drag('Bb1', 'F2'), hold('Bb1')];
const GM = [drag('G1', 'D2'), hold('G1')];
const A7 = [drag('A1', 'E2'), hold('A1')];
const A7_CS = [drag('A1', 'C#2'), hold('A1')];
const C = [drag('C2', 'G2'), hold('C2')];
const E_DIM = [drag('E2', 'Bb1'), hold('E2')];
const DM_A = [drag('A1', 'D2'), hold('A1')];

const chords = [
  DM, A7,
  DM, BB, GM, A7, DM, C, GM, A7_CS,
  GM, A7, DM_F, GM, BB, E_DIM, DM_A, A7,
  DM, GM, DM, A7,
];
const part = (index) => chords.map((chord) => chord[index]);

const wind = (note) => [`${note}/12`, '_/12'];

export default {
  id: 'music.harbor_changed',
  bpm: 84,
  beatsPerBar: 4,
  stepsPerBeat: 3,
  loopFrom: 24,
  channels: [
    {
      instrument: 'concertina', volume: 0.78, echo: 0.34, pan: 0.14,
      notes: [
        REST, REST,

        'A4/2 D5/1 F5/3! E5/2 D5/1 A4/3?',
        'Bb4/2 D5/1 F5/3 D5/6',
        'G5/3! F5/2 E5/1 D5/3 Bb4/3?',
        'C#5/2 D5/1 E5/6 ./3',
        'A4/2 D5/1 F5/3! E5/2 D5/1 A4/3?',
        'C5/2 E5/1 A5/3! F5/6',
        'G5/2 F5/1 E5/3 D5/2 C5/1 Bb4/3?',
        'A4/6 ./6',

        'Bb4/6 D5/3 G5/3!',
        'A5/3! G5/2 F5/1 E5/3 C#5/3?',
        'F5/6 D5/3 A4/3?',
        'Bb4/3 G4/3? A4/6',
        'Bb4/6 D5/3 G5/3!',
        'Ab5/3! G5/2 F5/1 D5/3 Bb4/3?',
        'D5/6 E5/6',
        'C#5/6 ./6',

        './6 F5/2? E5/1? D5/3?',
        './6 G5/2? F5/1? D5/3?',
        './6 E5/2? D5/1? A4/3?',
        'C#5/2? D5/1? E5/3 ./6',
      ],
    },
    {
      // Distant foghorn and beacon swells across the empty bay.
      instrument: 'muted_trumpet', volume: 0.48, echo: 0.45, pan: -0.24,
      notes: [
        'A4/12?', 'G4/9? ./3',

        REST, REST, 'Bb4/12?', 'A4/9? ./3', REST, 'G4/12?', 'Bb4/12?', 'G4/9? ./3',
        'G4/12', 'A4/12', 'A4/12?', 'G4/12?', 'F4/12', 'Ab4/12', 'A4/12', 'G4/9? ./3',

        'D4/3 F4/6! ./3',
        'D4/3 G4/6! ./3',
        'D4/3 F4/6! ./3',
        './6 G4/3 E4/3?',
      ],
    },
    {
      // Metallic beacon grinding and iron mooring chains groaning in the dusk wind.
      instrument: 'metallic_creak', volume: 0.52, echo: 0.5, pan: -0.46,
      notes: [
        './3 D3/9?', REST,
        REST, './4 Bb2/8?', REST, './3 A2/9?', REST, REST, './5 G2/7?', './3 E2/9?',
        './2 G2/10?', REST, './4 D3/8?', REST, './3 Bb2/9?', './2 Ab2/10?', REST, './4 A2/8?',
        REST, './3 G2/9?', REST, './3 E2/9?',
      ],
    },
    {
      instrument: 'upright_bass', volume: 0.66, echo: 0.1,
      notes: part(0),
    },
    {
      // Hollow subterranean resonance rising from the uncovered sea-arch below the pier.
      instrument: 'contrabass_pad', volume: 0.44, echo: 0.28,
      notes: part(1),
    },
    {
      // Hollow wind sweeping over the wet mudflats where the tide used to sit.
      instrument: 'surf_pad', volume: 0.34, echo: 0.3,
      notes: ['D4', 'A4', 'F4', 'D4', 'G4', 'E4', 'A4', 'D4', 'F4', 'C4', 'G4'].flatMap(wind),
    },
    {
      // Dry hull knocks and dripping pilings off the beat.
      instrument: 'woodblock', volume: 0.36, echo: 0.45, pan: 0.42,
      notes: [
        './9 D4/3?', REST,
        REST, './8 D4/1? F4/3?', REST, REST, './5 C4/7?', REST, REST, './10 D4/2?',
        REST, './7 E4/5?', REST, './9 D4/3?', REST, './6 C4/6?', REST, REST,
        './8 D4/4?', REST, './5 F4/7?', REST,
      ],
    },
  ],
};
