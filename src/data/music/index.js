import calavero from './calavero.js';
import calaveroChanged from './calavero-changed.js';
import harbor from './harbor.js';
import harborChanged from './harbor-changed.js';
import selenostat from './selenostat.js';
import selenostatChanged from './selenostat-changed.js';
import terrace from './terrace.js';
import title from './title.js';

/** Every track, keyed by id. Keep the list alphabetical. */
export const MUSIC_TRACKS = {
  [calavero.id]: calavero,
  [calaveroChanged.id]: calaveroChanged,
  [harbor.id]: harbor,
  [harborChanged.id]: harborChanged,
  [selenostat.id]: selenostat,
  [selenostatChanged.id]: selenostatChanged,
  [terrace.id]: terrace,
  [title.id]: title,
};
