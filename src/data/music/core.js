// BGM_CORE: U07 The Selenostat Core climax. 6/4, quarter = 118, B minor -> D major,
// steps are eighths. Notation is described in src/audio/music.js.
//
// Counted 3 + 3 (6 + 6 steps per bar) to match the sweeping 40-ft Foucault-Tidal Pendulum.
// Form: intro (2) | A (8) | B (8) | C (4), looping from the first A (~61.0 s loop).
// Sweeping brass-and-reed orchestral synth, driving celesta pendulum ostinato, shimmering
// lunar harmonics, and Cheryl's F#-E-D-A leitmotif soaring into radiant D-major phase-lock.

const REST = './12';
const rests = (count) => Array(count).fill(REST);

// Pendulum ostinato: hypnotic 2-1-1-2 | 2-1-1-2 swing in 6/4.
const pend = (a, b, c) => `${a}/2! ${b}/1? ${c}/1 ${b}/2? ${a}/2! ${b}/1? ${c}/1 ${b}/2?`;

const P_BM = pend('B4', 'F#5', 'D5');
const P_G = pend('B4', 'G5', 'D5');
const P_D = pend('A4', 'F#5', 'D5');
const P_A = pend('A4', 'E5', 'C#5');
const P_EM = pend('B4', 'G5', 'E5');
const P_FS = pend('A#4', 'F#5', 'C#5');
const P_FSM = pend('A4', 'F#5', 'C#5');

// Foundation bass locked to the 3 + 3 pendulum arc.
const drive = (root, fifth) => `${root}/6! ${fifth}/4 ${root}/2?`;

// Crisp mechanical pendulum escapement.
const ESC = 'B5/2! F#5/2? D6/2? B5/2! F#5/2? D6/2?';
const ESC_B = 'D6/2! A5/2? F#6/2? D6/2! A5/2? F#6/2?';

export default {
  id: 'music.core',
  bpm: 118,
  beatsPerBar: 6,
  stepsPerBeat: 2,
  loopFrom: 24,
  channels: [
    {
      // Sweeping orchestral brass lead carrying Cheryl's leitmotif into the climax.
      instrument: 'muted_trumpet', volume: 0.68, echo: 0.36, pan: 0.1,
      notes: [
        './6 B4/3? D5/3',
        'F#5/6! E5/3 D5/3?',

        // Section A: heroic B-minor expansion of Cheryl's F#-E-D-A leitmotif.
        'F#5/4! E5/2 D5/4 A4/2?',
        'B4/3 D5/3 F#5/4 E5/2?',
        'G5/4! F#5/2 E5/4 D5/2?',
        'E5/4 C#5/2 A4/6?',
        'F#5/4! E5/2 D5/4 B4/2?',
        'D5/3 G5/3 B5/4! A5/2',
        'G5/4 F#5/2 E5/4 D5/2?',
        'F#5/6! E5/3 C#5/3?',

        // Section B: radiant D-major convergence of the three lunar beams.
        'D5/4! F#5/2 A5/4! G5/2',
        'F#5/4 E5/2 D5/4 A4/2?',
        'B4/4! D5/2 G5/4! F#5/2',
        'E5/4 D5/2 C#5/4 A4/2?',
        'D5/4! E5/2 F#5/4! A5/2',
        'B5/4! A5/2 G5/4 F#5/2',
        'G5/4 E5/2 F#5/4 D5/2',
        'E5/6! F#5/3 G5/3',

        // Section C: grand Foucault pendulum culmination cycling back to A.
        'A5/6! G5/3 F#5/3',
        'E5/4 D5/2 B4/4 D5/2',
        'F#5/4! E5/2 D5/4 C#5/2',
        'D5/6! E5/3 F#5/3',
      ],
    },
    {
      // Sweeping orchestral reed doubling and counter-harmony.
      instrument: 'concertina', volume: 0.5, echo: 0.32, pan: -0.22,
      notes: [
        ...rests(2),

        'D5/6 B4/6',
        'F#4/6 D5/6',
        'B4/6 G4/6',
        'C#5/6 A4/6?',
        'D5/6 B4/6',
        'B4/3 D5/3 G5/4 F#5/2',
        'E5/4 D5/2 B4/6',
        'C#5/6 A#4/6?',

        'A4/4 D5/2 F#5/4 E5/2',
        'D5/4 C#5/2 A4/6',
        'G4/4 B4/2 D5/4 D5/2',
        'C#5/4 B4/2 A4/6',
        'F#4/4 A4/2 D5/4 F#5/2',
        'G5/4 F#5/2 E5/4 D5/2',
        'E5/4 C#5/2 D5/4 B4/2',
        'C#5/6 D5/3 E5/3',

        'F#5/6 E5/3 D5/3',
        'B4/6 G4/6',
        'D5/6 A4/6',
        'A4/6 C#5/6',
      ],
    },
    {
      // Driving celesta pendulum ostinato.
      instrument: 'celesta', volume: 0.54, echo: 0.44, pan: 0.3,
      notes: [
        P_BM, P_BM,
        P_BM, P_BM, P_G, P_A, P_BM, P_G, P_EM, P_FS,
        P_D, P_D, P_G, P_A, P_D, P_G, P_EM, P_A,
        P_FSM, P_G, P_D, P_A,
      ],
    },
    {
      // Shimmering high lunar harmonics answering the triple beams.
      instrument: 'celesta', volume: 0.26, echo: 0.72, pan: -0.46,
      notes: [
        REST, './6 F#6/2? D6/4?',
        REST, './6 B5/2? F#6/4?', REST, './6 A5/2? E6/4?',
        REST, './6 D6/2? B6/4?', REST, './6 C#6/2? F#6/4?',
        './6 A6/2? F#6/4?', './6 D6/2? A6/4?', './6 G6/2? D6/4?', './6 E6/2? A6/4?',
        './6 F#6/2? A6/4?', './6 B6/2? G6/4?', './6 G6/2? F#6/4?', './6 E6/2? A6/4?',
        './6 A6/2? F#6/4?', './6 G6/2? D6/4?', './6 F#6/2? D6/4?', './6 E6/2? A6/4?',
      ],
    },
    {
      // Sweeping low orchestral brass swell.
      instrument: 'brass_drone', volume: 0.54, echo: 0.34, pan: -0.14,
      notes: [
        'B2/12?', 'B2/12?',
        'B2/12', 'D3/12', 'G2/12', 'A2/12', 'B2/12', 'G2/12', 'E2/12', 'F#2/12',
        'D3/12', 'A2/12', 'G2/12', 'A2/12', 'D3/12', 'G2/12', 'E2/12', 'A2/12',
        'F#2/12', 'G2/12', 'D3/12', 'C#3/12',
      ],
    },
    {
      // Driving subterranean contrabass pulse.
      instrument: 'contrabass_pad', volume: 0.62, echo: 0.18,
      notes: [
        drive('B1', 'F#2'), drive('B1', 'F#2'),
        drive('B1', 'F#2'), drive('B1', 'F#2'), drive('G1', 'D2'), drive('A1', 'E2'),
        drive('B1', 'F#2'), drive('G1', 'D2'), drive('E2', 'B1'), drive('F#1', 'C#2'),
        drive('D2', 'A2'), drive('D2', 'A2'), drive('G1', 'D2'), drive('A1', 'E2'),
        drive('D2', 'A2'), drive('G1', 'D2'), drive('E2', 'B1'), drive('A1', 'E2'),
        drive('F#1', 'C#2'), drive('G1', 'D2'), drive('D2', 'A2'), drive('A1', 'E2'),
      ],
    },
    {
      // Majestic bronze pendulum chimes marking phrase downbeats.
      instrument: 'bronze_bell', volume: 0.46, echo: 0.55, pan: -0.3,
      notes: [
        'B2/12!', REST,
        'B2/12!', REST, 'G2/12!', 'A2/12', 'B2/12!', 'G2/12', 'E2/12!', 'F#2/12',
        'D3/12!', REST, 'G2/12!', 'A2/12', 'D3/12!', 'G2/12', 'E2/12!', 'A2/12',
        'F#2/12!', 'G2/12', 'D2/12!', 'A2/12',
      ],
    },
    {
      // Pendulum escapement pulse driving the rotunda.
      instrument: 'clockwork_tick', volume: 0.54, echo: 0.28, pan: 0.24,
      notes: [
        ESC, ESC,
        ESC, ESC, ESC, ESC, ESC, ESC, ESC, ESC,
        ESC_B, ESC_B, ESC_B, ESC_B, ESC_B, ESC_B, ESC_B, ESC_B,
        ESC_B, ESC_B, ESC, ESC,
      ],
    },
  ],
};
