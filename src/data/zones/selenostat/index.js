import u01 from './rooms/u01.js';
import u02 from './rooms/u02.js';
import { SELENOSTAT_TILES } from './tileset.js';
import { items } from './items.js';
import { notes } from './notes.js';
import { npcs } from './npcs.js';
import { scripts } from './scripts.js';

export const selenostat = {
  rooms: { [u01.id]: u01, [u02.id]: u02 },
  tilesets: { selenostat: SELENOSTAT_TILES },
  items,
  notes,
  npcs,
  scripts,
};
