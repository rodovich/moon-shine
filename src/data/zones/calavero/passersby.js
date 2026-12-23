// The people and animals who only pass through. They have no part in any puzzle, so they have no
// name, no prompt and nothing to say: `ambient` picks the little bubble that the engine floats over
// one who is clicked, bumped or addressed, and nothing stops for it.

// slug: ambient kind
const PASSERSBY = {
  stroller_basket: 'busy',
  terrace_basket: 'busy',
  quay_basket: 'busy',
  stroller_couple: 'busy',
  promenade_couple: 'busy',
  stroller_priest: 'busy',
  cafe_priest: 'busy',
  stroller_hoop: 'busy',
  market_child: 'busy',
  stroller_errand: 'busy',
  quay_maid: 'busy',
  stroller_porter: 'busy',
  bell_porter: 'busy',
  clock_porter: 'busy',
  cat_ginger: 'cat',
  cat_white: 'cat',
  cat_grey: 'cat',
  archive_cat: 'cat',
  glasshouse_pigeons: 'pigeons',
};

/** What makes a walker part of the scenery, though never one to walk through: spread this into the entity. */
export function passerby(slug) {
  if (!Object.hasOwn(PASSERSBY, slug)) throw new Error(`Unknown passer-by: ${slug}`);
  return { solid: true, ambient: PASSERSBY[slug] };
}

export const npcs = {};
export const scripts = {};
export const items = {};
export const notes = {};
