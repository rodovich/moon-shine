// BGM_DEEP_ARCH: U05 Tidal Intake Siphon and U06 Limestone Arch Vault. 5/4, quarter = 76,
// B minor / D major, steps are sixteenths. Notation is described in src/audio/music.js.
//
// Counted 3 + 2 (12 + 8 steps per bar) like the slow breathing of the hollow sea-arch beneath
// Calavero. Form: intro (2) | A (8) | B (8), looping from the first A (~63.2 s loop).
// Sub-oceanic contrabass pad, slow resonant bronze bell tolls, muted limestone creaks, and
// crystalline celesta weaving Cheryl's F#-E-D-A leitmotif under Dr. Helena Vane's vault.

const REST = './20';
const hold2 = (chord) => [`${chord}/20`, '_/20'];

export default {
  id: 'music.deep_arch',
  bpm: 76,
  beatsPerBar: 5,
  stepsPerBeat: 4,
  loopFrom: 40,
  channels: [
    {
      instrument: 'celesta', volume: 0.48, echo: 0.65, pan: 0.16,
      notes: [
        './12 F#5/4? D5/4?',
        'E5/4? D5/4? B4/4? ./8',

        'B4/6! D5/2? F#5/4 E5/4 D5/4?',
        'C#5/6 D5/2? B4/4 A4/8?',
        'G4/6! B4/2? D5/4 F#5/4 E5/4?',
        'D5/6 C#5/2? B4/4 A4/4? B4/4?',
        // Cheryl's F#-E-D-A leitmotif echoing beneath the living fig roots.
        'F#5/6! E5/2 D5/4 A4/8?',
        'A4/4? D5/4 E5/4 F#5/4 D5/4?',
        'E5/6! D5/2? B4/4 G4/4 B4/4?',
        'C#5/8? B4/4? A#4/4? ./4',

        'D5/6! F#5/2? A5/4 G5/4 F#5/4?',
        'E5/6 D5/2? C#5/4 A4/8?',
        'B4/6! D5/2? G5/4 F#5/4 E5/4?',
        'F#5/6! E5/2 D5/4 A4/8?',
        'G5/6! F#5/2 E5/4 D5/4 B4/4?',
        'C#5/6 D5/2? E5/4 F#5/4 D5/4?',
        'E5/6! D5/2? C#5/4 B4/4 A4/4?',
        'B4/8? F#4/4? A4/4? B4/4?',
      ],
    },
    {
      // Slow resonant bronze bell tolls marking the solemn 3 + 2 cavern pulse.
      instrument: 'bronze_bell', volume: 0.62, echo: 0.62, pan: -0.26,
      notes: [
        'B2/20!', './12 F#2/8?',
        'B2/12! ./8', 'F#2/12 ./8', 'G2/12! ./8', 'D3/12 ./8',
        'D2/12! ./4 A2/4?', 'F#2/12 ./8', 'E2/12! ./8', 'F#2/12 ./4 C#3/4?',
        'D3/12! ./8', 'A2/12 ./8', 'G2/12! ./8', 'D2/12! ./4 A2/4?',
        'E2/12! ./8', 'B2/12 ./8', 'G2/12! ./4 E2/4?', 'F#2/12! ./4 B2/4?',
      ],
    },
    {
      // Deep sub-oceanic contrabass foundation under the sea-arch.
      instrument: 'contrabass_pad', volume: 0.64, echo: 0.3,
      notes: [
        ...hold2('B1+F#2'),
        ...hold2('B1+F#2'), ...hold2('G1+D2'), ...hold2('D2+A2'), 'E1+B1/20', 'F#1+C#2/20',
        ...hold2('D2+A2'), 'G1+D2/20', 'D2+A2/20', 'E1+B1/20', 'B1+F#2/20', 'G1+D2/20', 'F#1+C#2/20',
      ],
    },
    {
      // Solemn warm brass choir swelling in the vault's emotional heart.
      instrument: 'brass_drone', volume: 0.44, echo: 0.48, pan: 0.24,
      notes: [
        REST, REST,
        REST, 'F#2/20?', REST, 'G2/20?', 'A2/20?', 'F#2/20?', 'G2/20?', 'F#2/20?',
        'D3/20', 'C#3/20', 'B2/20', 'A2/20', 'G2/20', 'B2/20', 'E2/20', 'F#2/20',
      ],
    },
    {
      // Muted limestone arch creaks under the weight of the Perigee King Tide.
      instrument: 'metallic_creak', volume: 0.38, echo: 0.55, pan: -0.45,
      notes: [
        REST, './4 B2/16?',
        REST, './6 F#2/14?', REST, './4 G2/16?', REST, './8 A2/12?', REST, './4 E2/16?',
        REST, './6 A2/14?', REST, './4 D3/16?', REST, './6 B2/14?', REST, './4 F#2/16?',
      ],
    },
    {
      // Distant pneumatic pressure-pillar hush inside the cavern.
      instrument: 'pneumatic_hiss', volume: 0.26, echo: 0.45, pan: 0.4,
      notes: [
        './12 E5/8?', REST,
        './12 A4/8?', REST, './12 D5/8?', REST, './12 E5/8?', REST, './12 A4/8?', REST,
        './12 D5/8?', REST, './12 E5/8?', REST, './12 A4/8?', REST, './12 D5/8?', REST,
      ],
    },
  ],
};
