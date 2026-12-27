// U05 The Tidal Intake Siphon (34x22 tiles): docs/ACT-3.md section 2.2.
import { trackOr } from '../../../track-or.js';
import { SELENOSTAT_LEGEND } from '../tileset.js';

const room = {
  id: 'selenostat.u05',
  name: 'Tidal Intake Siphon',
  saveLayout: 'u05-bay-and-plaques',
  tileset: 'selenostat',
  legend: SELENOSTAT_LEGEND,
  music: trackOr('music.deep_arch', 'music.selenostat_changed'),
  ground: [
    '##################################',
    '##################################',
    '################DD##############cc',
    '######..gggggg......gggggg..####cc',
    '####....gggggg......gggggg....##cc',
    '###..kkkk................kkkk..#cc',
    '##...kkkk................kkkk...cc',
    '##..kk...==============...kk....cc',
    '##..kk...=vvvvvvvvvvvv=...kk....cc',
    '##..kk...=vvvvvvvvvvvv=...kk....cc',
    '##..kk...=vvvvvvvvvvvv=...kkkk...D',
    '##..kk...=vvvvvvvvvvvv=...kkkk...D',
    '##..kk...=vvvvvvvvvvvv=...kk....cc',
    '##..kk...=======vv=====...kk....cc',
    '##...kkkk................kkkk...cc',
    '###..kkkk................kkkk..#cc',
    '####....gggggg......gggggg....##cc',
    '######..gggggg......gggggg..####cc',
    '#########kkkk........kkkk#######cc',
    '#########kkkk........kkkk#######cc',
    '################DD##############cc',
    '##################################',
  ],
  spawns: {
    from_p6: { x: 264, y: 312, facing: 'up' },
    from_u04: { x: 264, y: 72, facing: 'down' },
    from_u06: { x: 504, y: 168, facing: 'left' },
  },
  doors: [
    {
      id: 'selenostat.u05.north_door', name: 'Control Shaft',
      rect: [256, 32, 32, 16], to: 'selenostat.u04', spawn: 'from_u05',
      reach: [[264, 56], [280, 56]],
    },
    {
      id: 'selenostat.u05.east_door', name: 'Arch Vault',
      rect: [528, 160, 16, 32], to: 'selenostat.u06', spawn: 'from_u05',
      reach: [[520, 168], [520, 184]], when: { flag: 'selenostat.sluice_gear_freed' },
      blocked: 'selenostat.u05.east_bulkhead.look',
    },
  ],
  entities: [
    {
      id: 'selenostat.u05.turbine_paddles', x: 256, y: 176, solid: false, sprite: 'intake_turbine',
    },
    {
      id: 'selenostat.u05.intake_gear', name: 'Intake Gear', verb: 'Turn',
      x: 272, y: 232, footprint: [256, 224, 32, 16], hitRect: [253, 192, 38, 48], solid: true,
      reach: [[264, 248], [280, 248], [248, 232], [296, 232]],
      sprite: 'intake_gear', spriteStates: [{ when: { flag: 'selenostat.sluice_gear_freed' }, verb: 'Examine' }],
      interact: 'calavero.intake_gear.turn',
      use: {
        'selenostat.gear_tooth': 'calavero.intake_gear.gear_tooth',
        'calavero.oil_can': 'selenostat.u05.intake_gear.oil',
        'calavero.sluice_pin': 'selenostat.u05.intake_gear.pin',
      },
      useAny: 'calavero.intake_gear.turn',
    },
    {
      id: 'selenostat.u05.east_bulkhead', name: 'Arch Bulkhead',
      x: 536, y: 176, footprint: [528, 160, 16, 32], solid: true,
      reach: [[520, 168], [520, 184]],
      sprite: 'alcove_bulkhead', when: { not: { flag: 'selenostat.sluice_gear_freed' } },
      interact: 'selenostat.u05.east_bulkhead.look',
    },
    {
      id: 'selenostat.u05.siphon_plaque', name: 'Siphon Plaque', verb: 'Read',
      x: 168, y: 104, solid: true, reach: [[168, 88], [152, 104], [184, 104]],
      sprite: 'siphon_plaque',
      interact: 'selenostat.u05.siphon_plaque.look',
    },
    {
      id: 'selenostat.u05.siphon_log', name: 'Tidal Logbook', verb: 'Read',
      x: 376, y: 104, solid: true, reach: [[376, 120], [376, 88], [360, 104], [392, 104]],
      sprite: 'siphon_log',
      interact: 'calavero.siphon_log.read',
    },
    {
      id: 'selenostat.u05.kelp_drift', name: 'Tangled Kelp',
      x: 88, y: 168, solid: true, reach: [[88, 184], [88, 152], [72, 168], [104, 168]],
      sprite: 'kelp_drift',
      interact: 'calavero.kelp_drift.look',
    },
    // Art only, under the doors that do the work.
    { id: 'selenostat.u05.u04_ladder_art', x: 272, y: 40, solid: false, sprite: 'u05_ladder_dry' },
    { id: 'selenostat.u05.p6_arch_art', x: 272, y: 328, solid: false, sprite: 'sluice_arch' },
  ],
  triggers: [],
};

/**
 * P6, up to the exposed sea-bed. Doors must come in pairs, so this one waits for its other half,
 * calavero.city.p6_door: once that exists, add P6_DOOR to the changed doors below.
 */
export const P6_DOOR = {
  id: 'selenostat.u05.p6_door', name: 'Exposed Sea-Bed',
  rect: [256, 320, 32, 16], to: 'calavero.city', spawn: 'from_p6', reach: [[264, 312], [280, 312]],
};

export default {
  ...room,
  variants: { changed: { doors: [...room.doors, P6_DOOR] } },
};
