// U07 The Selenostat Core (36x28 tiles): docs/ACT-3.md section 2.4.
import { trackOr } from '../../../track-or.js';
import { SELENOSTAT_LEGEND } from '../tileset.js';

export default {
  id: 'selenostat.u07',
  name: 'The Selenostat Core',
  saveLayout: 'u07-aligned-core',
  tileset: 'selenostat',
  legend: SELENOSTAT_LEGEND,
  music: trackOr('music.core', 'music.selenostat_changed'),
  ground: [
    '####################################',
    '####################################',
    '################DDDD################',
    '#########..................#########',
    '######....gggg........gggg....######',
    '####..====gggg........gggg====..####',
    '###..==vv=....oooooooo....=vv==..###',
    '##..==vvv=...oppppppppo...=vvv==..##',
    '##..=vvvv=..oppppppppppo..=vvvv=..##',
    '##..=vvvv=..oppppppppppo..=vvvv=..##',
    '##..=vvvv=..oppppppppppo..=vvvv=..##',
    '##..=vvv==..opp======ppo..==vvv=..##',
    '##..=====...opp=vvvv=ppo...=====..##',
    '##..........opp=vvvv=ppo..........##',
    '##..........opp=vvvv=ppo..........##',
    '##..=====...opp=vvvv=ppo...=====..##',
    '##..=vvv==..oppppppppppo..==vvv=..##',
    '##..=vvvv=..oppppppppppo..=vvvv=..##',
    '##..=vvvv=..oppppppppppo..=vvvv=..##',
    '##..==vvv=...oppppppppo...=vvv==..##',
    '###..==vv=....oooooooo....=vv==..###',
    '####..====................====..####',
    '######.......gggggggggg.......######',
    '#########....gggggggggg....#########',
    '############............############',
    '####################################',
    '####################################',
    '####################################',
  ],
  spawns: {
    from_u03: { x: 280, y: 72, facing: 'down' },
  },
  doors: [
    {
      id: 'selenostat.u07.north_door', name: 'Prism Vault',
      rect: [256, 32, 64, 16], to: 'selenostat.u03', spawn: 'from_u07',
      reach: [[264, 56], [280, 56], [296, 56]],
    },
  ],
  entities: [
    { id: 'selenostat.u07.foucault_pendulum', x: 288, y: 208, solid: false, high: true, sprite: 'foucault_pendulum' },
    {
      id: 'selenostat.u07.lunar_ephemeris', name: 'Lunar Readout', verb: 'Read',
      // Wall-mounted 1866 brass instrument cabinet, west of the entrance and clear of all three beams.
      x: 216, y: 56, footprint: [192, 48, 48, 16], hitRect: [178, 2, 76, 62], solid: true,
      reach: [[216, 72], [200, 72], [232, 72], [184, 56], [248, 56]],
      sprite: 'lunar_ephemeris',
      interact: 'selenostat.u07.lunar_ephemeris.read',
    },
    {
      id: 'selenostat.u07.vernier_console', name: 'Vernier Console', verb: 'Tune',
      // Solid across its whole drawn base and back to the pit, so that nobody is ever half hidden behind it.
      x: 288, y: 280, footprint: [256, 256, 64, 32], solid: true,
      reach: [[280, 296], [296, 296], [248, 280], [328, 280]],
      sprite: 'vernier_console',
      interact: 'selenostat.u07.vernier_console.use', useAny: 'selenostat.u07.vernier_console.use',
    },
    {
      id: 'selenostat.u07.phaselock_lever', name: 'Phase-Lock Lever', verb: 'Pull',
      x: 288, y: 344, hitRect: [270, 296, 36, 56], solid: true,
      reach: [[288, 360], [280, 360], [296, 360], [288, 328], [272, 344], [304, 344]],
      sprite: 'phaselock_lever',
      interact: 'selenostat.u07.phaselock_lever.pull', useAny: 'selenostat.u07.phaselock_lever.pull',
    },
    {
      id: 'selenostat.u07.epilogue_lift', name: 'Maintenance Lift',
      x: 400, y: 360, footprint: [384, 352, 32, 16], hitRect: [374, 304, 52, 64], solid: true,
      reach: [[392, 344], [408, 344], [376, 360], [424, 360], [392, 376], [408, 376]],
      sprite: 'epilogue_lift',
      interact: 'selenostat.u07.epilogue_lift.look',
    },
    {
      id: 'selenostat.u07.west_pier_plaque', name: 'Optical Bus', verb: 'Read',
      x: 152, y: 216, solid: true, reach: [[152, 232], [152, 200], [136, 216], [168, 216]],
      sprite: 'optical_bus_plaque',
      interact: 'selenostat.u07.west_pier_plaque.look',
    },
    {
      id: 'selenostat.u07.east_pier_plaque', name: 'King Tide Gauge', verb: 'Read',
      x: 424, y: 216, solid: true, reach: [[424, 232], [424, 200], [408, 216], [440, 216]],
      sprite: 'clutch_gauge',
      interact: 'selenostat.u07.east_pier_plaque.look',
    },
  ],
  triggers: [
    {
      id: 'selenostat.u07.enter_core', rect: [224, 48, 128, 64], run: 'selenostat.u07.arrival',
      when: { not: { flag: 'selenostat.u07_entered' } },
    },
  ],
};
