// BGM_SELENOSTAT: the 1866 machine under the town. 7/8, quarter = 96, B minor, steps are sixteenths.
// Notation is described in src/audio/music.js.
//
// Every bar is counted 2 + 2 + 3 eighths, so the clockwork always seems about to miss a tooth.
// Form: intro (2) | A (8) | B (8) | C (4) | A2 (8), looping from the first A.
// The celesta moves in bare fifths. Cheryl's F#-E-D-A closes the fourth bar of A, alone and unhurried.

const REST = './14';
const rests = (count) => Array(count).fill(REST);
const hold = (chord) => [`${chord}/14`, '_/14']; // two bars

const celestaA = [
  'B4+F#5/4! ./2 D5/2? F#5/2 E5/2? D5/2?',
  'A4+E5/4 ./4 B4/2? D5/2 F#5/2',
  'C5+G5/4! ./2 E5/2? G5/2 F#5/2? E5/2?',
  'B4+F#5/4 ./4 C5/2? E5/2 G5/2',
  'D5+A5/4! ./2 F#5/2? A5/2 F#5/2? E5/2?',
  'F#5/4! E5/2 D5/2? A4/6',
  'G4+D5/4! ./2 B4/2? D5/2 F#5/2 D5/2?',
];

const TICK = 'B5/2! B5/2? F#5/2 B5/2? F#5/2! B5/2? B5/2?';
const TOCK = 'B5/2! B5/2? F#5/2 B5/2? F#5/2! B5/1? B5/1? D5/2';
// A smaller wheel, in sixteenths, on the other side of the hall.
const PINION = './1 D6/1? ./2 ./1 D6/1? ./2 D6/1 ./1 D6/1? ./1 D6/1? ./1';

export default {
  id: 'music.selenostat',
  bpm: 96,
  beatsPerBar: 3.5,
  stepsPerBeat: 4,
  loopFrom: 28,
  channels: [
    {
      instrument: 'celesta', volume: 0.52, echo: 0.5, pan: 0.1,
      notes: [
        REST, REST,

        ...celestaA,
        'F#4+C#5/4 ./4 E5/6?',

        'E5+B5/4! ./2 G5/2? B5/2 A5/2? G5/2?',
        'D5+A5/4 ./4 E5/2? B5/2 G5/2',
        'Bb4+F5/4! ./2 D5/2? F5/2 E5/2? D5/2?', // the floor drops a tritone
        'F5+C6/4 ./4 D5/2? F5/2 A5/2',
        'G5+D6/4! ./2 B5/2? D6/2 B5/2? A5/2?',
        'F#5/4! E5/2 D5/2? B4/6',
        'F#4+C#5/4! ./4 B4/2? C#5/2 F#5/2',
        'E5/4 A#4/4? C#5/6?',

        // Nothing but the machine, and a light a long way up.
        'B5+F#6/4? ./10',
        './8 A5+E6/6?',
        'C6+G6/4? ./10',
        './8 F#5+C#6/6?',

        ...celestaA,
        'F#4+C#5/4 ./4 A4/2? B4/2 C#5/2',
      ],
    },
    {
      instrument: 'celesta', volume: 0.26, echo: 0.8, pan: -0.5,
      notes: [
        './8 F#6/6?', REST,
        ...rests(3), './10 E6/2? B5/2?', ...rests(3), './10 A5/2? C#6/2?',
        ...rests(1), './10 B5/2? E6/2?', REST, './10 A5/2? D6/2?', ...rests(3), './10 A#5/2? E6/2?',
        ...rests(4),
        './6 F#6/2? D6/6?', REST, './6 G6/2? E6/6?', REST, './6 A6/2? F#6/6?', REST, './6 F#6/2? D6/6?', './10 C#6/2? E6/2?',
      ],
    },
    {
      instrument: 'contrabass_pad', volume: 0.55, echo: 0.22,
      notes: [
        ...hold('B1+F#2'),
        ...['B1+F#2', 'C2+G2', 'B1+F#2'].flatMap(hold), 'G1+D2/14', 'F#1+C#2/14',
        ...['E2+B2', 'Bb1+F2', 'G1+D2', 'F#1+C#2'].flatMap(hold),
        ...['B1+F#2', 'C2+G2'].flatMap(hold),
        ...['B1+F#2', 'C2+G2', 'B1+F#2'].flatMap(hold), 'G1+D2/14', 'F#1+C#2/14',
      ],
    },
    {
      // The voice of something very large, turning over. It has its line only in B and A2.
      instrument: 'brass_drone', volume: 0.62, echo: 0.4, pan: 0.2,
      notes: [
        ...rests(10),
        ...['G2', 'D3', 'B2'].flatMap(hold), 'C#3/14', 'A#2/14',
        ...rests(4),
        'D3/14', 'E3/14', 'E3/14', 'G3/14', 'F#3/14', 'D3/14', 'B2/14', 'C#3/14',
      ],
    },
    {
      instrument: 'clockwork_tick', volume: 1, echo: 0.42, pan: -0.3,
      notes: [TICK, TICK, ...Array.from({ length: 7 }, () => [TICK, TICK, TICK, TOCK]).flat()],
    },
    {
      instrument: 'clockwork_tick', volume: 0.62, echo: 0.55, pan: 0.55,
      notes: [...rests(10), ...Array(20).fill(PINION)],
    },
    {
      instrument: 'pneumatic_hiss', volume: 0.6, echo: 0.35, pan: 0.35,
      notes: [
        'A5/14?', REST,
        ...Array.from({ length: 7 }, () => [REST, './8 A5/6?', REST, './4 E5/10?']).flat(),
      ],
    },
  ],
};
