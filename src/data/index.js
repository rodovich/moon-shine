import { combinations, items } from './items.js';
import { calavero } from './zones/calavero/index.js';
import { selenostat } from './zones/selenostat/index.js';
import { terrace } from './zones/terrace/index.js';

const zones = [terrace, calavero, selenostat];
const registries = {
  rooms: {},
  npcs: {},
  scripts: {},
  notes: {},
  controls: {},
  items: { ...items },
  tilesets: {},
};

const ids = new Set(Object.keys(items));
for (const zone of zones) {
  for (const [kind, registry] of Object.entries(registries)) {
    for (const [id, definition] of Object.entries(zone[kind] ?? {})) {
      if (ids.has(id)) throw new Error(`Duplicate content ID: ${id}`);
      ids.add(id);
      registry[id] = definition;
    }
  }
}

export const CONTENT = {
  ...registries,
  combinations,
  start: {
    room: 'terrace.r00',
    spawn: 'start',
    script: 'terrace.arrival',
    notebook: ['terrace.note.quiet_drink'],
  },
  verticalSliceEnd: null,
};
