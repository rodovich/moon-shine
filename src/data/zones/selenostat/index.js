import u01 from './rooms/u01.js';
import u02 from './rooms/u02.js';
import u03 from './rooms/u03.js';
import u04 from './rooms/u04.js';
import { SELENOSTAT_TILES } from './tileset.js';
import { controls } from './controls.js';
import { items } from './items.js';
import { notes } from './notes.js';
import { npcs } from './npcs.js';
import { scripts } from './scripts.js';

export const selenostat = {
  rooms: {
    [u01.id]: u01,
    [u02.id]: u02,
    [u03.id]: u03,
    [u04.id]: u04,
  },
  tilesets: { selenostat: SELENOSTAT_TILES },
  controls,
  items,
  notes,
  npcs,
  scripts,
};
