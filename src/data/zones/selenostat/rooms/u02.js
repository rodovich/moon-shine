import { trackOr } from '../../../track-or.js';
import { SELENOSTAT_LEGEND } from '../tileset.js';

/** After the Change the spanner tunes a fork, in hand or simply carried. */
const baffle = (slug, name, place) => {
  const id = `selenostat.u02.baffle_${slug}`;
  return {
    id, name, ...place, y: 152, solid: true, sprite: `baffle_${slug}`,
    spriteStates: [{
      when: { all: [
        { phase: 'changed' }, { item: 'calavero.tuning_spanner' }, { not: { flag: 'selenostat.act3_acoustic_locked' } },
      ] },
      verb: 'Tune',
    }],
    interact: `${id}.use`,
    use: { 'calavero.tuning_spanner': `${id}.tune` },
    useAny: `${id}.use`,
  };
};

export default {
  id: 'selenostat.u02',
  name: 'Acoustic Dampener Gallery',
  tileset: 'selenostat',
  legend: SELENOSTAT_LEGEND,
  music: 'music.selenostat',
  variants: { changed: { music: trackOr('music.selenostat_changed', 'music.selenostat') } },
  ground: [
    '##################################',
    '##################################',
    '##################################',
    '#.........................########',
    '#.........................########',
    '#.........................########',
    '#.........................########',
    '#.........................#......#',
    '#.........................#......#',
    '#.ttttttt.ttttttt.ttttttt.#......#',
    '#.........................D......#',
    '#....================.....D......#',
    '#....=vvvvvvvvvvvvvv=.....#......#',
    'D....=vvvvvvvvvvvvvv=.....#......#',
    'D....=vvvvvvvvvvvvvv=.....#......#',
    '#....=vvvvvvvvvvvvvv=.....########',
    '#....================.....########',
    '#.........................########',
    '#.........................########',
    '#.........................########',
    '######################DD##########',
    '##################################',
  ],
  spawns: {
    from_p2: { x: 488, y: 152, facing: 'down' },
    from_p2_alcove: { x: 488, y: 152, facing: 'down' }, // the same landing, by its longer name
    from_u01: { x: 40, y: 216, facing: 'right' },
    from_u04: { x: 360, y: 296, facing: 'up' },
  },
  doors: [
    {
      id: 'selenostat.u02.west_door', name: 'West bulkhead',
      rect: [0, 208, 16, 32], to: 'selenostat.u01', spawn: 'from_u02',
      reach: [[24, 216], [24, 232]], when: { flag: 'calavero.u02_bulkhead_open' },
      blocked: 'selenostat.west_door.look',
    },
    {
      id: 'selenostat.u02.south_door', name: 'Counterweight Shaft',
      rect: [352, 320, 32, 16], to: 'selenostat.u04', spawn: 'from_u02',
      reach: [[360, 312], [376, 312]], when: { flag: 'calavero.u02_bulkhead_open' },
      blocked: 'selenostat.west_door.look',
    },
  ],
  // `useAny` repeats `interact` throughout, so a selected item never gets in the way of the release.
  entities: [
    {
      id: 'selenostat.u02.bulkhead_lever', name: 'Bulkhead lever', verb: 'Pull',
      x: 456, y: 104, reach: [[456, 120]], solid: true, sprite: 'bulkhead_lever',
      spriteStates: [{ when: { flag: 'calavero.u02_bulkhead_open' }, verb: 'Examine' }],
      interact: 'selenostat.bulkhead.release', useAny: 'selenostat.bulkhead.release',
    },
    {
      id: 'selenostat.u02.alcove_bulkhead', name: 'Bulkhead',
      x: 424, y: 176, reach: [[440, 168], [408, 168]], solid: true,
      footprint: [416, 160, 16, 32], sprite: 'alcove_bulkhead',
      when: { not: { flag: 'calavero.u02_bulkhead_open' } },
      interact: 'selenostat.alcove_bulkhead.look', useAny: 'selenostat.alcove_bulkhead.look',
    },
    {
      id: 'selenostat.u02.chute_mouth', name: 'Chute mouth',
      x: 488, y: 104, reach: [[488, 120]], solid: true, sprite: 'chute_mouth',
      interact: 'selenostat.chute_mouth.look', useAny: 'selenostat.chute_mouth.look',
    },
    // The forks stand at notches I, II and III of their tracks until PZL-302 tunes them.
    baffle('low', 'Bass baffle', { x: 72, reach: [[72, 168], [88, 168]] }),
    baffle('mid', 'Tenor baffle', { x: 200, reach: [[200, 168], [216, 168]] }),
    baffle('high', 'Treble baffle', { x: 360, reach: [[360, 168], [344, 168]] }),
    {
      id: 'selenostat.u02.horn_cluster', name: 'Acoustic horns',
      x: 216, y: 40, reach: [[216, 56]], solid: true, sprite: 'horn_cluster',
      interact: 'selenostat.horn_cluster.look', useAny: 'selenostat.horn_cluster.look',
    },
    {
      id: 'selenostat.u02.vane_log_2', name: 'Engraved plate', verb: 'Read',
      x: 120, y: 40, reach: [[120, 56]], solid: true, sprite: 'vane_log_2',
      interact: 'selenostat.vane_log_2.read', useAny: 'selenostat.vane_log_2.read',
    },
  ],
  triggers: [
    {
      id: 'selenostat.u02.arrive_alcove', rect: [432, 112, 96, 128], run: 'selenostat.first_descent',
      when: { not: { flag: 'calavero.first_descent_seen' } },
    },
  ],
};
