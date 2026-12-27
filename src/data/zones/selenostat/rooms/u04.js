// U04 Hydraulic Counterweight Shaft & Control Gallery (36x26 tiles): docs/ACT-2-UNDERGROUND.md section 3.
import { trackOr } from '../../../track-or.js';
import { SELENOSTAT_LEGEND } from '../tileset.js';

const GROUND_NORMAL = [
  '####################################',
  '####################################',
  '######################DD############',
  '#..................................#',
  '#..................................#',
  '#......=============...............#',
  '#......=vvvvvvvvvvv=..====sss=====.#',
  '#......=vvvvvvvvvvv=..=zzzzzzzzzzz.#',
  '#......=vvvvvvvvvvv=..=zzzzzzzzzzz.#',
  '#......=vvvvvvvvvvv=..=zzzzzzzzzzz.#',
  '#......=vvvvvvvvvvv=..szzzzzzzzzzz.#',
  '#......=vvvvvvvvvvv=..szzzzzzzzzzz.#',
  'D......=============..szzzzzzzzzzz.#',
  'D......ggggggggggggg..=zzzzzzzzzzz.#',
  '#.....................=zzzzzzzzzzz.#',
  '#.....................=zzzzzzzzzzz.#',
  '#.....................====sss=====.#',
  '#..................................#',
  '#..................................#',
  'D..................................#',
  'D..................................#',
  '#...........========ll========.....#',
  '#...........=wwwwwwwwwwwwwwww=.....#',
  '#...........=wwwwwwwwwwwwwwww=.....#',
  '#...........==================.....#',
  '####################################',
];

// Post-Change: the flooded brine sump drains completely down into U05.
const GROUND_CHANGED = GROUND_NORMAL.map((row, index) => (
  index === 22 || index === 23 ? row.replaceAll('w', 'v') : row
));

export default {
  id: 'selenostat.u04',
  name: 'Hydraulic Counterweight Shaft',
  saveLayout: 'u04-shaft-apron',
  tileset: 'selenostat',
  legend: SELENOSTAT_LEGEND,
  music: 'music.selenostat',
  ground: GROUND_NORMAL,
  spawns: {
    from_u02: { x: 360, y: 72, facing: 'down' },
    from_u03: { x: 40, y: 200, facing: 'right' },
    from_p3: { x: 40, y: 312, facing: 'right' },
    from_u05: { x: 328, y: 328, facing: 'up' },
  },
  variants: {
    changed: {
      ground: GROUND_CHANGED,
      music: trackOr('music.selenostat_changed', 'music.selenostat'),
    },
  },
  doors: [
    {
      id: 'selenostat.u04.north_door', name: 'Dampener Gallery',
      rect: [352, 32, 32, 16], to: 'selenostat.u02', spawn: 'from_u04',
      reach: [[360, 56], [376, 56]],
    },
    {
      id: 'selenostat.u04.west_door', name: 'Prism Vault',
      rect: [0, 192, 16, 32], to: 'selenostat.u03', spawn: 'from_u04',
      reach: [[24, 200], [24, 216]], when: { flag: 'selenostat.u04_u03_hatch_open' },
      blocked: 'selenostat.u04.u03_hatch.open',
    },
    {
      id: 'selenostat.u04.p3_door', name: "Clockmaker's Lane",
      rect: [0, 304, 16, 32], to: 'calavero.city', spawn: 'from_p3',
      reach: [[24, 312], [24, 328]], when: { flag: 'selenostat.p3_pipefitter_open' },
      blocked: 'selenostat.u04.p3_deadbolt.unbolt',
    },
    {
      id: 'selenostat.u04.u05_door', name: 'Tidal Intake', verb: 'Climb down to',
      rect: [320, 336, 32, 16], to: 'selenostat.u05', spawn: 'from_u04',
      reach: [[328, 328], [344, 328]], when: { phase: 'changed' },
      blocked: 'selenostat.u04.u05_ladder.look',
    },
  ],
  entities: [
    {
      id: 'selenostat.u04.u03_hatch', name: 'Vault hatch', verb: 'Unlatch',
      x: 24, y: 184, solid: true,
      reach: [[40, 184], [24, 200], [24, 168]],
      sprite: 'u03_hatch',
      when: { not: { flag: 'selenostat.u04_u03_hatch_open' } },
      interact: 'selenostat.u04.u03_hatch.open', useAny: 'selenostat.u04.u03_hatch.open',
    },
    {
      id: 'selenostat.u04.p3_deadbolt', name: 'Passage deadbolt', verb: 'Unbolt',
      x: 24, y: 296, solid: true,
      reach: [[40, 296], [24, 312], [24, 280]],
      sprite: 'p3_deadbolt',
      spriteStates: [
        { when: { flag: 'selenostat.p3_pipefitter_open' }, verb: 'Examine' },
      ],
      interact: 'selenostat.u04.p3_deadbolt.unbolt', useAny: 'selenostat.u04.p3_deadbolt.unbolt',
    },
    {
      // Art only. The door selenostat.u04.p3_door does the work.
      id: 'selenostat.u04.p3_stair_door', x: 8, y: 320, solid: false, sprite: 'p3_stair_door',
    },
    {
      id: 'selenostat.u04.counterweight_west',
      x: 184, y: 136, solid: false, sprite: 'counterweight',
    },
    {
      id: 'selenostat.u04.counterweight_east',
      x: 248, y: 136, solid: false, sprite: 'counterweight',
    },
    {
      id: 'selenostat.u04.shaft_plaque', name: 'Counterweights',
      x: 216, y: 248, solid: false, hitRect: [203, 230, 26, 26], reach: [[216, 264], [216, 232]],
      sprite: 'shaft_plaque',
      interact: 'selenostat.u04.counterweights.look',
    },
    {
      id: 'selenostat.u04.trim_pan', name: 'Trim Balance Pan',
      x: 184, y: 248, solid: true,
      reach: [[184, 264], [184, 232], [168, 248], [200, 248]],
      sprite: 'trim_pan',
      interact: 'selenostat.u04.trim_pan.look',
      use: { 'calavero.meridian_brass_weight': 'selenostat.u04.trim_pan.place' },
    },
    {
      id: 'selenostat.u04.clutch_gauge', name: 'Clutch Gauge', verb: 'Read',
      x: 248, y: 248, solid: true,
      reach: [[248, 264], [248, 232], [232, 248], [264, 248]],
      sprite: 'clutch_gauge',
      interact: 'selenostat.u04.clutch_gauge.look',
    },
    {
      id: 'selenostat.u04.interlock_console', name: 'Interlock Console',
      x: 440, y: 136, footprint: [416, 128, 48, 16], solid: true,
      reach: [[424, 152], [440, 152], [456, 152]],
      sprite: 'interlock_console',
      interact: 'selenostat.u04.interlock_console.look',
      use: { 'selenostat.telemetry_card': 'selenostat.u04.interlock_console.slot' },
    },
    {
      id: 'selenostat.u04.diagnostic_printer', name: 'Diagnostic Printer', verb: 'Read',
      x: 504, y: 136, solid: true,
      reach: [[504, 152], [488, 136], [520, 136]],
      sprite: 'diagnostic_printer',
      interact: 'selenostat.u04.diagnostic_printer.read',
    },
    {
      id: 'selenostat.u04.emergency_lever', name: 'Emergency Lever', verb: 'Pull',
      x: 440, y: 200, solid: true,
      reach: [[440, 216], [440, 184], [424, 200], [456, 200]],
      sprite: 'emergency_lever',
      spriteStates: [
        { when: { phase: 'changed' }, verb: 'Examine' },
      ],
      interact: 'selenostat.u04.emergency_lever.pull', useAny: 'selenostat.u04.emergency_lever.pull',
    },
    {
      // Art only. The door selenostat.u04.u05_door does the work.
      id: 'selenostat.u04.u05_ladder', x: 336, y: 344, solid: false, sprite: 'u05_ladder',
    },
  ],
  triggers: [
    {
      // The whole room: she may come in by any of its doors. The Change closes the same leads itself.
      id: 'selenostat.u04.arrive', rect: [0, 0, 576, 416], run: 'selenostat.u04.arrival',
      when: { all: [{ phase: 'normal' }, { not: { flag: 'selenostat.u04_entered' } }] },
    },
  ],
};
