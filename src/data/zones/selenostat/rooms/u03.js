// U03 The Optical Prism Vault (34x26 tiles): docs/ACT-2-UNDERGROUND.md section 2.
import { trackOr } from '../../../track-or.js';
import { SELENOSTAT_LEGEND } from '../tileset.js';

/** Mirrors B and C turn from the Change until the optical lock latches them. Each sweeps three ticks on the
 * floor south of it, West, Center and East; the renderer draws them, with B's brass receiver East and C's West. */
const TURNABLE = [{
  when: { all: [{ phase: 'changed' }, { not: { flag: 'selenostat.act3_optical_locked' } }] }, verb: 'Rotate',
}];

const room = {
  id: 'selenostat.u03',
  name: 'Optical Prism Vault',
  saveLayout: 'u03-kerb-clear',
  tileset: 'selenostat',
  legend: SELENOSTAT_LEGEND,
  music: 'music.selenostat',
  ground: [
    '##################################',
    '##################################',
    '################DD####DD##########',
    '#................................#',
    '#................................#',
    '#..======...oooooooooo...======..#',
    '#..=vvvv=...oooooooooo...=vvvv=..#',
    '#..=vvvv=...oooooooooo...=vvvv=..#',
    '#..=vvvv=...oooooooooo...=vvvv=..#',
    '#..======...oooooooooo...======..#',
    '#...........oooooooooo...........#',
    '#..ggoooooooooooooooooooooooogg..#',
    '#..ggoooooooooooooooooooooooogg..D',
    '#..ggoooooooooooooooooooooooogg..D',
    '#..ggoooooooooooooooooooooooogg..#',
    '#..ggoooooooooooooooooooooooogg..#',
    '#...........oooooooooo...........#',
    '#..======...oooooooooo...======..#',
    '#..=vvvv=...oooooooooo...=vvvv=..#',
    '#..=vvvv=...oooooooooo...=vvvv=..#',
    '#..=vvvv=...oooooooooo...=vvvv=..#',
    '#..======...oooooooooo...======..#',
    '#................................#',
    '#................................#',
    '###############DDDD###############',
    '##################################',
  ],
  spawns: {
    from_u01: { x: 264, y: 72, facing: 'down' },
    from_u04: { x: 504, y: 200, facing: 'left' },
    from_p4: { x: 360, y: 72, facing: 'down' },
    from_u07: { x: 280, y: 360, facing: 'up' },
  },
  doors: [
    {
      id: 'selenostat.u03.north_door', name: 'Relay Hall',
      rect: [256, 32, 32, 16], to: 'selenostat.u01', spawn: 'from_u03',
      reach: [[264, 56], [280, 56]], when: { flag: 'selenostat.u03_door_open' },
      blocked: 'selenostat.u01.u03_wheel.turn',
    },
    {
      id: 'selenostat.u03.east_door', name: 'Control Shaft',
      rect: [528, 192, 16, 32], to: 'selenostat.u04', spawn: 'from_u03',
      reach: [[520, 200], [520, 216]], when: { flag: 'selenostat.u04_u03_hatch_open' },
      blocked: 'selenostat.u03.east_door.look',
    },
    {
      id: 'selenostat.u03.south_door', name: 'Selenostat Core',
      rect: [240, 384, 64, 16], to: 'selenostat.u07', spawn: 'from_u03',
      reach: [[264, 376], [280, 376]], when: { flag: 'selenostat.core_iris_open' },
      blocked: 'selenostat.u03.iris_door.look',
    },
  ],
  entities: [
    {
      id: 'selenostat.u03.mirror_a', name: 'Gimbal Mirror A', verb: 'Rotate',
      x: 272, y: 120, footprint: [256, 112, 32, 16], solid: true,
      reach: [[264, 136], [280, 136], [264, 104], [280, 104]],
      sprite: 'gimbal_mirror_a',
      spriteStates: [
        // Latched on the relay once it is lit, and on the lunar track from the Change on.
        { when: { any: [{ flag: 'selenostat.act2_aux_power_on' }, { phase: 'changed' }] }, verb: 'Examine' },
      ],
      interact: 'selenostat.u03.mirror_a.use', useAny: 'selenostat.u03.mirror_a.use',
    },
    {
      id: 'selenostat.u03.aux_power_relay', name: 'Aux Power Relay',
      x: 168, y: 120, solid: true,
      reach: [[168, 136], [184, 120], [152, 120], [168, 104]],
      sprite: 'aux_power_relay',
      interact: 'selenostat.u03.aux_power_relay.look',
    },
    {
      id: 'selenostat.u03.shaft_a_plaque', name: 'Shaft A Plaque', verb: 'Read',
      x: 216, y: 72, solid: true,
      reach: [[216, 88], [216, 56], [200, 72], [232, 72]],
      sprite: 'shaft_plaque',
      interact: 'selenostat.u03.shaft_a_plaque.look',
    },
    {
      id: 'selenostat.u03.phase_comparator', name: 'Phase Comparator',
      x: 272, y: 208, footprint: [256, 192, 32, 32], solid: true,
      reach: [[264, 232], [280, 232], [264, 184], [280, 184], [248, 200], [296, 200]],
      sprite: 'phase_comparator',
      interact: 'selenostat.u03.phase_comparator.look',
    },
    {
      id: 'selenostat.u03.mirror_b', name: 'Gimbal Mirror B',
      x: 408, y: 216, solid: true,
      reach: [[408, 232], [408, 200], [392, 216], [424, 216]],
      sprite: 'gimbal_mirror_b', spriteStates: TURNABLE,
      interact: 'selenostat.u03.mirror_b.use', useAny: 'selenostat.u03.mirror_b.use',
    },
    {
      id: 'selenostat.u03.mirror_c', name: 'Gimbal Mirror C',
      x: 136, y: 216, solid: true,
      reach: [[136, 232], [136, 200], [120, 216], [152, 216]],
      sprite: 'gimbal_mirror_c', spriteStates: TURNABLE,
      interact: 'selenostat.u03.mirror_c.use', useAny: 'selenostat.u03.mirror_c.use',
    },
    {
      id: 'selenostat.u03.vane_log_3', name: 'Engraved plate', verb: 'Read',
      x: 168, y: 40, solid: true, reach: [[168, 56]],
      sprite: 'vane_log_3',
      interact: 'selenostat.u03.vane_log_3.read',
    },
    {
      id: 'selenostat.u03.p4_ceiling_hatch', name: 'Ceiling hatch',
      x: 368, y: 40, footprint: [352, 32, 32, 16], solid: true,
      reach: [[360, 56], [376, 56]], sprite: 'p4_ceiling_hatch',
      interact: 'selenostat.u03.p4_hatch.look',
    },
    {
      id: 'selenostat.u03.iris_door', name: 'Bronze Iris Door',
      x: 272, y: 392, footprint: [240, 384, 64, 16], solid: true,
      reach: [[264, 376], [280, 376]], sprite: 'iris_door',
      when: { not: { flag: 'selenostat.core_iris_open' } },
      interact: 'selenostat.u03.iris_door.look', useAny: 'selenostat.u03.iris_door.look',
    },
    {
      // Art only. The door selenostat.u03.south_door does the work.
      id: 'selenostat.u03.iris_door_open', x: 272, y: 392, solid: false, sprite: 'iris_door_open',
      when: { flag: 'selenostat.core_iris_open' },
    },
  ],
  triggers: [],
};

export default {
  ...room,
  variants: {
    changed: {
      music: trackOr('music.selenostat_changed', 'music.selenostat'),
      // The Change unseals P4. The hatch keeps its art and gives its place to the door.
      doors: [...room.doors, {
        id: 'selenostat.u03.p4_door', name: 'Mosaic Plaza',
        rect: [352, 32, 32, 16], to: 'calavero.city', spawn: 'from_p4', reach: [[360, 56], [376, 56]],
      }],
      entities: room.entities.map((entity) => (entity.id === 'selenostat.u03.p4_ceiling_hatch'
        ? { id: entity.id, x: entity.x, y: entity.y, solid: false, sprite: entity.sprite } : entity)),
    },
  },
};
