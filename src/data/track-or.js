import { MUSIC_TRACKS } from './music/index.js';

/**
 * A track by id, or `fallback` while this build has no such track. The post-Change music is
 * written separately, and the rooms pick it up as soon as it is registered.
 */
export const trackOr = (id, fallback) => (Object.hasOwn(MUSIC_TRACKS, id) ? id : fallback);
