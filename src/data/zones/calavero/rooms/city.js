import { CITY_GROUND, CITY_LEGACY_LANDINGS, CITY_LEGEND, CITY_OVERHEAD } from '../map.js';
import * as terraces from '../quarters/terraces.js';
import * as market from '../quarters/market.js';
import * as plaza from '../quarters/plaza.js';
import * as belltower from '../quarters/belltower.js';
import * as clockmakers from '../quarters/clockmakers.js';
import * as conservatory from '../quarters/conservatory.js';
import * as harbor from '../quarters/harbor.js';

export const quarters = [terraces, market, plaza, belltower, clockmakers, conservatory, harbor];

export default {
  id: 'calavero.city',
  name: 'Calavero',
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
    { id: 'r07', name: 'Harbor Quay', rect: [960, 944, 128, 144] },
    { id: 'r08', name: 'The Exposed Sea-Bed', rect: [576, 944, 848, 192] },
  ],
  spawns: {
    from_r00: { x: 760, y: 104, facing: 'down' },
    from_p1: { x: 680, y: 440, facing: 'down' },
  },
  doors: [
    { id: 'calavero.city.terrace_door', rect: [752, 64, 32, 16], to: 'terrace.r00', spawn: 'from_r01' },
    {
      id: 'calavero.city.p1_cellar', rect: [672, 400, 32, 16], to: 'selenostat.u01', spawn: 'from_p1',
      reach: [[680, 424], [696, 424]], when: { flag: 'calavero.p1_bakery_open' },
      blocked: 'calavero.cellar_door.look',
    },
  ],
  entities: quarters.flatMap(({ entities }) => entities),
  triggers: [
    {
      id: 'calavero.city.arrival', rect: [560, 80, 400, 64], run: 'calavero.arrival',
      when: { not: { flag: 'calavero.arrival_seen' } },
    },
    ...quarters.flatMap(({ triggers }) => triggers),
    // Only an older save can start with Cheryl's feet inside these fixed obstacles.
    ...Object.entries(CITY_LEGACY_LANDINGS).flatMap(([district, { blocked }]) =>
      blocked.map(([x, y, w, h]) => ({
        id: `calavero.city.legacy_${x}_${y}`, rect: [x * 8, y * 8, w * 8, h * 8],
        run: 'calavero.recover.' + district,
      }))),
  ],
};
