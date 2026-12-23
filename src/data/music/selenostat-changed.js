// BGM_SELENOSTAT_CHANGED: the Selenostat in Dry-Dock Calibration Lockdown. 7/8, quarter = 104,
// B minor, steps are sixteenths. Notation is described in src/audio/music.js.
//
// Counted 2 + 2 + 3 eighths, accelerated from 96 to 104 BPM with insistent celesta fifths,
// driving contrabass pulse, relentless double-wheel clockwork, and rhythmic pressure-valve hiss.
// Form: intro (2) | A (8) | B (8) | C (4) | A2 (8), looping from the first A (~56.5 s loop).

const REST = './14';
const rests = (count) => Array(count).fill(REST);

// Insistent celesta fifths echoing BGM_SELENOSTAT with urgent sixteenth subdivisions.
const celestaA = [
  'B4+F#5/2! B4+F#5/2? D5/2! F#5/2 E5/2 D5/2? F#5/2?',
  'A4+E5/2! A4+E5/2? B4/2 D5/2! F#5/2 E5/2? D5/2?',
  'C5+G5/2! C5+G5/2? E5/2! G5/2 F#5/2 E5/2? G5/2?',
  'B4+F#5/2! B4+F#5/2? C5/2 E5/2! G5/2 F#5/2? E5/2?',
  'D5+A5/2! D5+A5/2? F#5/2! A5/2 F#5/2 E5/2? D5/2?',
  'F#5/4! E5/2 D5/2! A4/2? B4/2 D5/2?',
  'G4+D5/2! G4+D5/2? B4/2! D5/2 F#5/2 D5/2? B4/2?',
];

// Pulsing contrabass ostinato locked to the 2 + 2 + 3 meter.
const pulse = (root, fifth) => `${root}/4! ${fifth}/2? ${root}/2 ${fifth}/2! ${root}/4?`;
const pulse2 = (root, fifth) => [pulse(root, fifth), `${root}/4! ${fifth}/2? ${root}/2 ${root}/2! ${fifth}/4?`];

// Primary escapement keeps 2 + 2 + 3 accents (steps 0 and 8), with taut double teeth at the bar end.
const TICK = 'B5/2! B5/2? F#5/2 B5/2? F#5/2! B5/1? B5/1? F#5/2';
const TOCK = 'B5/2! F#5/2? B5/2 B5/2? F#5/2! B5/1! B5/1? D5/2';
// Faster high pinion running through the entire lockdown.
const PINION = './1 D6/1? F#6/1? ./1 ./1 D6/1? F#6/1? ./1 D6/1! ./1 D6/1? ./1 F#6/1? ./1';
const PINION_H = 'D6/1! ./1 F#6/1? ./1 D6/1 ./1 F#6/1? ./1 D6/1! F#6/1? D6/1? ./1 F#6/1? ./1';

// Urgent rhythmic pressure-valve venting.
const VALVE_A = './4 E5/4? ./2 A5/4!';
const VALVE_B = 'E5/4? ./4 A5/2! ./2 B5/2?';
const VALVE_C = './2 G5/2? ./4 A5/6!';

export default {
  id: 'music.selenostat_changed',
  bpm: 104,
  beatsPerBar: 3.5,
  stepsPerBeat: 4,
  loopFrom: 28,
  channels: [
    {
      instrument: 'celesta', volume: 0.54, echo: 0.44, pan: 0.1,
      notes: [
        'B4+F#5/4? ./4 B4+F#5/6?',
        'C5+G5/4? ./4 F#4+C#5/6?',

        ...celestaA,
        'F#4+C#5/2! F#4+C#5/2? A4/2 C#5/2! E5/4? C#5/2?',

        'E5+B5/2! E5+B5/2? G5/2! B5/2 A5/2 G5/2? B5/2?',
        'D5+A5/2! D5+A5/2? E5/2 B5/2! G5/2 F#5/2? E5/2?',
        'Bb4+F5/2! Bb4+F5/2? D5/2! F5/2 E5/2 D5/2? F5/2?',
        'F5+C6/2! F5+C6/2? D5/2 F5/2! A5/2 G5/2? F5/2?',
        'G5+D6/2! G5+D6/2? B5/2! D6/2 B5/2 A5/2? G5/2?',
        'F#5/4! E5/2 D5/2! B4/2? D5/2 F#5/2?',
        'F#4+C#5/2! F#4+C#5/2? B4/2! C#5/2 F#5/2 E5/2? C#5/2?',
        'E5/4! A#4/2? C#5/2! E5/4 F#5/2?',

        // Tense lockdown alarms in high bare fifths before the machine surges back.
        'B5+F#6/4! ./4 B5+F#6/2? ./4',
        './4 A5+E6/4! ./2 A5+E6/4?',
        'C6+G6/4! ./4 C6+G6/2? ./4',
        './4 F#5+C#6/4! ./2 E5+B5/4?',

        ...celestaA,
        'F#4+C#5/2! F#4+C#5/2? A4/2! B4/2 C#5/2 E5/2? F#5/2?',
      ],
    },
    {
      // Urgent high single-note counter-echoes.
      instrument: 'celesta', volume: 0.28, echo: 0.72, pan: -0.5,
      notes: [
        './8 F#6/2? D6/4?', './8 E6/2? C#6/4?',
        ...rests(1), './8 F#6/2? D6/2? B5/2?', REST, './8 G6/2? E6/2? B5/2?',
        REST, './8 A6/2? F#6/2? D6/2?', REST, './8 E6/2? C#6/2? A#5/2?',
        './8 B5/2? E6/4?', './8 A5/2? D6/4?', './8 F6/2? D6/4?', './8 C6/2? A5/4?',
        './8 B5/2? G6/4?', './8 F#6/2? D6/4?', './8 C#6/2? F#6/4?', './8 E6/2? A#5/4?',
        ...rests(4),
        './4 F#6/2? ./4 D6/4?', './4 E6/2? ./4 B5/4?', './4 G6/2? ./4 E6/4?', './4 F#6/2? ./4 C#6/4?',
        './4 A6/2? ./4 F#6/4?', './4 F#6/2? ./4 D6/4?', './4 D6/2? ./4 B5/4?', './4 C#6/2? ./4 E6/4?',
      ],
    },
    {
      instrument: 'contrabass_pad', volume: 0.62, echo: 0.2,
      notes: [
        ...pulse2('B1', 'F#2'),
        ...pulse2('B1', 'F#2'), ...pulse2('C2', 'G2'), ...pulse2('B1', 'F#2'),
        pulse('G1', 'D2'), pulse('F#1', 'C#2'),
        ...pulse2('E2', 'B2'), ...pulse2('Bb1', 'F2'), ...pulse2('G1', 'D2'), ...pulse2('F#1', 'C#2'),
        ...pulse2('B1', 'F#2'), ...pulse2('C2', 'G2'),
        ...pulse2('B1', 'F#2'), ...pulse2('C2', 'G2'), ...pulse2('B1', 'F#2'),
        pulse('G1', 'D2'), pulse('F#1', 'C#2'),
      ],
    },
    {
      // Straining lockdown brass pedal swelling under sections B, C, and A2.
      instrument: 'brass_drone', volume: 0.56, echo: 0.36, pan: 0.22,
      notes: [
        ...rests(2),
        'B2/14?', REST, 'C3/14?', REST, 'B2/14?', REST, 'G2/14?', 'F#2/14?',
        'G2/14', 'E2/14', 'D3/14', 'Bb2/14', 'B2/14', 'G2/14', 'C#3/14', 'A#2/14',
        'F#2/14!', 'F#2/14?', 'G2/14!', 'F#2/14?',
        'D3/14', 'E3/14', 'E3/14', 'G3/14', 'F#3/14', 'D3/14', 'B2/14', 'C#3/14',
      ],
    },
    {
      instrument: 'clockwork_tick', volume: 1, echo: 0.38, pan: -0.3,
      notes: [TICK, TOCK, ...Array.from({ length: 7 }, () => [TICK, TICK, TOCK, TOCK]).flat()],
    },
    {
      instrument: 'clockwork_tick', volume: 0.66, echo: 0.5, pan: 0.55,
      notes: [PINION, PINION, ...Array(8).fill(PINION), ...Array(8).fill(PINION_H), ...Array(4).fill(PINION), ...Array(8).fill(PINION_H)],
    },
    {
      instrument: 'pneumatic_hiss', volume: 0.68, echo: 0.32, pan: 0.35,
      notes: [
        VALVE_A, VALVE_B,
        ...Array.from({ length: 2 }, () => [VALVE_A, VALVE_B, VALVE_A, VALVE_C]).flat(),
        ...Array.from({ length: 2 }, () => [VALVE_B, VALVE_C, VALVE_B, VALVE_C]).flat(),
        VALVE_A, VALVE_C, VALVE_A, VALVE_C,
        ...Array.from({ length: 2 }, () => [VALVE_B, VALVE_C, VALVE_B, VALVE_C]).flat(),
      ],
    },
  ],
};
