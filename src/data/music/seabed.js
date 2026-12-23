// BGM_SEABED: the drained harbor floor after the Great City Change. 4/4, quarter = 72,
// D Dorian / D minor, steps are sixteenths. Notation is described in src/audio/music.js.
//
// Form: intro (2) | A (8) | B (8) | C (2), looping from the first A (60.0 s exact loop).
// Sparse glassy celesta harmonics, wet dripping woodblock and mist noise over a deep hollow
// sub-bass pad. In B, Cheryl's F#-E-D-A leitmotif drifts like cold moonlight over the wet silt.

const REST = './16';
const hold2 = (note) => [`${note}/16`, '_/16'];

// Irregular wet drips off barnacle-crusted pilings and tilted hulls.
const DRIP_A = './6 D5/2? ./4 A4/2? ./2';
const DRIP_B = './4 F5/2? ./6 E5/2? ./2';
const DRIP_C = './8 C5/2? ./2 D5/1? A4/3?';
const DRIP_D = './3 E5/1? ./6 D5/2? ./4';

const wind2 = (note) => [`${note}/16`, '_/16'];

export default {
  id: 'music.seabed',
  bpm: 72,
  beatsPerBar: 4,
  stepsPerBeat: 4,
  loopFrom: 32,
  channels: [
    {
      instrument: 'celesta', volume: 0.56, echo: 0.62, pan: 0.14,
      notes: [
        './8 A4/4? D5/4?',
        'E5/4? F5/4? D5/8?',

        'D5/4! F5/2? E5/2 D5/4 A4/4?',
        'C5/4 D5/2? E5/2 D5/8?',
        'F5/4! G5/2? A5/2 G5/4 F5/4?',
        'E5/4 D5/2? C5/2 A4/8?',
        'D5/4! F5/2? A5/2 G5/4 E5/4?',
        'F5/4 E5/2? D5/2 C5/4 A4/4?',
        'Bb4/4! C5/2? D5/2 E5/4 D5/4?',
        'A4/6 ./2 C5/4? E5/4?',

        // Cheryl's F#-E-D-A leitmotif surfacing through the copper-dusk mist.
        'F#5/4! E5/2 D5/4 A4/6?',
        'A4/4? D5/2 E5/2 F#5/4 E5/4?',
        'G5/4! F5/2 E5/4 D5/6?',
        'C5/4? D5/2 E5/2 G5/4 F5/4?',
        'F#5/4! E5/2 D5/4 A4/6?',
        'B4/4? D5/2 F#5/2 A5/4 G5/4?',
        'F5/4! E5/2 D5/2 C5/4 Bb4/4?',
        'A4/6? G4/2? A4/8?',

        './4 D5/4? F5/4? E5/4?',
        'D5/6? C5/2? A4/4? ./4',
      ],
    },
    {
      // High glassy harmonic drops echoing across the uncovered seabed.
      instrument: 'celesta', volume: 0.24, echo: 0.78, pan: -0.46,
      notes: [
        './12 A5/4?', REST,
        REST, './10 A5/2? D6/4?', REST, './10 E6/2? C6/4?',
        REST, './10 F6/2? D6/4?', REST, './10 A5/2? E6/4?',
        './12 F#6/4?', REST, './12 G6/4?', REST,
        './12 A6/4?', REST, './10 F6/2? D6/4?', './10 E6/2? A5/4?',
        REST, './10 D6/2? A5/4?',
      ],
    },
    {
      // Deep hollow sub-bass pad rising from the submarine sluice below the bay.
      instrument: 'contrabass_pad', volume: 0.62, echo: 0.28,
      notes: [
        ...hold2('D2'),
        ...hold2('D2'), ...hold2('C2'), ...hold2('Bb1'), 'G1/16', 'A1/16',
        ...hold2('D2'), ...hold2('G1'), ...hold2('B1'), 'Bb1/16', 'A1/16',
        ...hold2('D2'),
      ],
    },
    {
      // Wet dripping woodblock percussion off the pilings and kelp-draped boulders.
      instrument: 'woodblock', volume: 0.44, echo: 0.58, pan: 0.42,
      notes: [
        DRIP_A, REST,
        DRIP_A, DRIP_B, REST, DRIP_C, DRIP_A, DRIP_D, DRIP_B, REST,
        DRIP_C, REST, DRIP_D, DRIP_B, DRIP_A, REST, DRIP_C, DRIP_D,
        DRIP_A, REST,
      ],
    },
    {
      // Soft wet spray and tidal silt suction noise.
      instrument: 'pneumatic_hiss', volume: 0.24, echo: 0.42, pan: -0.35,
      notes: [
        REST, './10 E5/6?',
        REST, './12 C5/4?', REST, './10 G4/6?', REST, './12 E5/4?', REST, './8 D5/8?',
        REST, './12 F#5/4?', REST, './10 E5/6?', REST, './12 D5/4?', REST, './8 C5/8?',
        REST, './10 D5/6?',
      ],
    },
    {
      // Distant hollow breeze sweeping over the empty bay.
      instrument: 'surf_pad', volume: 0.26, echo: 0.3,
      notes: ['D4', 'A4', 'F4', 'E4', 'G4', 'D4', 'A4', 'E4', 'F4', 'D4'].flatMap(wind2),
    },
  ],
};
