import room, { quarters } from './rooms/city.js';
import { CITY_TILES } from './map.js';
import * as passersby from './passersby.js';
import * as shared from './shared.js';

function merge(kind) {
  const registry = {};
  for (const part of [shared, passersby, ...quarters]) {
    for (const [id, definition] of Object.entries(part[kind])) {
      if (Object.hasOwn(registry, id)) throw new Error(`Duplicate content ID: ${id}`);
      registry[id] = definition;
    }
  }
  return registry;
}

export const calavero = {
  rooms: { [room.id]: room },
  tilesets: { city: CITY_TILES },
  npcs: merge('npcs'),
  items: merge('items'),
  scripts: merge('scripts'),
  notes: merge('notes'),
};
