import calavero from './calavero.js';
import harbor from './harbor.js';
import selenostat from './selenostat.js';
import terrace from './terrace.js';
import title from './title.js';

/** Every track, keyed by id. Keep the list alphabetical. */
export const MUSIC_TRACKS = {
  [calavero.id]: calavero,
  [harbor.id]: harbor,
  [selenostat.id]: selenostat,
  [terrace.id]: terrace,
  [title.id]: title,
};
