import { trackOr } from '../../../track-or.js';
import { CITY_GROUND, CITY_GROUND_CHANGED, CITY_LEGEND, CITY_OVERHEAD } from '../map.js';
import { BEFORE_CHANGE, BY_DAY } from '../shared.js';
import * as terraces from '../quarters/terraces.js';
import * as market from '../quarters/market.js';
import * as plaza from '../quarters/plaza.js';
import * as belltower from '../quarters/belltower.js';
import * as clockmakers from '../quarters/clockmakers.js';
import * as conservatory from '../quarters/conservatory.js';
import * as harbor from '../quarters/harbor.js';

export const quarters = [terraces, market, plaza, belltower, clockmakers, conservatory, harbor];

const spawns = {
  from_r00: { x: 760, y: 104, facing: 'down' },
  from_p1: { x: 680, y: 440, facing: 'down' },
  from_p3: { x: 120, y: 664, facing: 'right' },
  // By the south-west corner of the plinth, not in front of its hatch: a step east leads to the plinth itself.
  from_p4: { x: 1236, y: 664, facing: 'right' },
  from_lens_lift: { x: 1236, y: 664, facing: 'right' },
  from_belfry: { x: 1384, y: 168, facing: 'down' },
  from_epilogue: { x: 744, y: 584, facing: 'down' },
};

// The service passages are shut on the saved night. They stay in `doors`, bolted, because their
// other ends still lead here.
const NOT_SAVED = { not: { phase: 'saved' } };

const doors = [
  { id: 'calavero.city.terrace_door', rect: [752, 64, 32, 16], to: 'terrace.r00', spawn: 'from_r01' },
  {
    id: 'calavero.city.p1_cellar', rect: [672, 400, 32, 16], to: 'selenostat.u01', spawn: 'from_p1',
    reach: [[680, 424], [696, 424]], when: { all: [{ flag: 'calavero.p1_bakery_open' }, NOT_SAVED] },
    blocked: 'calavero.cellar_door.look',
  },
  {
    // Under the arch drawn by calavero.city.drain_arch. The deadbolt is on the U04 side.
    id: 'calavero.city.p3_door', name: 'Drainage arch', verb: 'Try', rect: [80, 656, 16, 16], hitRect: [80, 648, 16, 24],
    to: 'selenostat.u04', spawn: 'from_p3', reach: [[104, 664]],
    when: { all: [{ flag: 'selenostat.p3_pipefitter_open' }, NOT_SAVED] }, blocked: 'calavero.drain_arch.look',
  },
];

const entities = quarters.flatMap((quarter) => quarter.entities);
const triggers = quarters.flatMap((quarter) => quarter.triggers);

export default {
  id: 'calavero.city',
  name: 'Calavero',
  saveLayout: 'fix89-upper-terrace-north',
  tileset: 'city',
  legend: CITY_LEGEND,
  ground: CITY_GROUND,
  overhead: CITY_OVERHEAD,
  music: 'music.calavero',
  musicZones: [
    { id: 'upper', rect: [0, 0, 1536, 720], music: 'music.calavero' },
    { id: 'waterfront', rect: [0, 800, 1536, 352], music: 'music.harbor' },
  ],
  districts: [
    { id: 'r01', name: 'Upper Terraces', rect: [480, 64, 576, 208] },
    { id: 'r02', name: 'Market Square', rect: [512, 400, 496, 240] },
    { id: 'r03', name: 'Mosaic Sun-Dial Plaza', rect: [1088, 512, 400, 256] },
    { id: 'r04', name: 'Bell-Tower Alley', rect: [1056, 144, 416, 368] },
    { id: 'r05', name: "Clockmaker's Lane", rect: [80, 432, 352, 272] },
    { id: 'r06', name: 'The Glass Conservatory', rect: [64, 128, 400, 240] },
    { id: 'r07', name: 'Harbor Quay', rect: [112, 832, 1360, 112] },
    // The tide-pier, and the wider end of it. Each is a tile more all round, for the renderer to take off.
    { id: 'r07', name: 'Harbor Quay', rect: [976, 912, 96, 128] },
    { id: 'r07', name: 'Harbor Quay', rect: [944, 1008, 160, 96] },
    { id: 'r08', name: 'The Exposed Sea-Bed', rect: [576, 944, 848, 192], when: { phase: 'changed' } },
  ],
  spawns,
  doors,
  entities,
  triggers: [
    {
      id: 'calavero.city.arrival', rect: [560, 80, 400, 64], run: 'calavero.arrival',
      when: { not: { flag: 'calavero.arrival_seen' } },
    },
    ...triggers,
  ],
  variants: {
    changed: {
      ground: CITY_GROUND_CHANGED,
      music: trackOr('music.calavero_changed', 'music.calavero'),
      musicZones: [
        // 80 px hysteresis buffers match upper<->waterfront (720..800) and waterfront<->seabed (904..984).
        { id: 'seabed', rect: [0, 984, 1536, 168], music: trackOr('music.seabed', trackOr('music.harbor_changed', 'music.harbor')) },
        { id: 'upper', rect: [0, 0, 1536, 720], music: trackOr('music.calavero_changed', 'music.calavero') },
        { id: 'waterfront', rect: [0, 800, 1536, 104], music: trackOr('music.harbor_changed', 'music.harbor') },
      ],
      // Where P6 lets Cheryl out into the exposed sea-bed.
      spawns: { ...spawns, from_p6: { x: 1224, y: 984, facing: 'down' } },
      doors: [
        ...doors,
        {
          id: 'calavero.city.p4_door', name: 'Plinth hatch', verb: 'Climb into', rect: [1232, 624, 16, 16],
          hitRect: [1232, 616, 16, 24], to: 'selenostat.u03', spawn: 'from_p4', reach: [[1224, 632]],
        },
        {
          id: 'calavero.city.p6_door', name: 'Sluice arch', rect: [1216, 944, 32, 16],
          hitRect: [1216, 932, 32, 28], to: 'selenostat.u05', spawn: 'from_p6', reach: [[1224, 968], [1240, 968]],
        },
      ],
      entities: [
        ...entities.filter(({ when }) => when !== BEFORE_CHANGE && when !== BY_DAY),
        ...quarters.flatMap((quarter) => quarter.changedEntities ?? []),
      ],
      triggers: [
        {
          // The whole map, so that it runs from whichever passage she comes up.
          id: 'calavero.city.changed_reveal', rect: [0, 0, 1536, 1152], run: 'calavero.changed_reveal',
          when: { not: { flag: 'calavero.changed_reveal_seen' } },
        },
        ...triggers,
      ],
    },
    // The bay is back and the plaza is level, so all of it is the base map by night. One tune
    // plays from the square to No. 4.
    saved: {
      music: trackOr('music.epilogue', 'music.terrace'),
      musicZones: [],
    },
  },
};
