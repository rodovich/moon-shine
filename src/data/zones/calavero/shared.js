// Everything in Calavero that more than one quarter refers to: all calavero.* items and
// notebook entries, the arrival, the end of Act 1, and speakers who have given their names.
import { CITY_LEGACY_LANDINGS } from './map.js';

/** The foot position in the middle of a tile on the city map. */
export const tile = (column, row) => [column * 16 + 8, row * 16 + 8];

/** The same position as the `x` and `y` of an entity or NPC. */
export const at = (column, row) => ({ x: column * 16 + 8, y: row * 16 + 8 });

/** Local circuits start and finish at their first landmark. */
export function walker(slug, sprite, stops, { speed = 0.75, pause = 90 } = {}) {
  return {
    id: 'calavero.city.' + slug, sprite, ...at(...stops[0]), solid: false,
    routine: [...stops.slice(1), stops[0]].flatMap((stop) => [
      { wait: pause }, { to: tile(...stop), speed },
    ]),
  };
}

/**
 * An NPC's registry `name` labels the dialogue box. The prompt needs a shorter one to fit
 * "Use ITEM on NAME", and a sprite state is what can replace the name on the map alone.
 */
export const promptName = (name) => ({ when: { all: [] }, name });

// Speakers only, with no room. Scripts switch to these from the line that gives the name.
export const npcs = {
  'calavero.bellini_named': { name: 'Inspector Corrado Bellini', portrait: 'bellini', voice: 'bellini' },
  'calavero.vera_named': { name: 'Signora Vera', portrait: 'vera', voice: 'vera' },
  'calavero.nina_named': { name: 'Nina', portrait: 'nina', voice: 'nina' },
};

export const items = {
  'calavero.anise_breadcrumbs': {
    name: 'Anise breadcrumbs',
    icon: 'anise_breadcrumbs',
    look: 'A jar of crumbs that smells better than most restaurants.',
  },
  'calavero.lead_sinker': {
    name: 'Lead sinker',
    icon: 'lead_sinker',
    look: 'A kilo of plain dead lead. It has no opinions about north.',
  },
  'calavero.meridian_brass_weight': {
    name: 'Brass weight',
    icon: 'meridian_brass_weight',
    look: 'MERIDIAN 1866 - 1 KG. It leans toward the plaza when nobody is looking.',
  },
  'calavero.bakery_cellar_key': {
    name: 'Cellar key',
    icon: 'bakery_cellar_key',
    look: 'Flour in every notch. It has been used as a dough scraper.',
  },
  'calavero.oil_can': {
    name: 'Oil can',
    icon: 'oil_can',
    look: "Clockmaker's oil. One drop would quiet a cathedral.",
  },
  'calavero.auntie_postcard': {
    name: 'Terrace postcard',
    icon: 'auntie_postcard',
    look: "Addressed to 'Her With The Pulley, Upper Terraces.' Apparently that is enough.",
  },
  'calavero.felt_mat': {
    name: 'Felt mat',
    icon: 'felt_mat',
    look: 'Rubber below, felt above. It could take the edge off a marching band.',
  },
  'calavero.copper_coil': {
    name: 'Copper coil',
    icon: 'copper_coil',
    look: 'Three layers of winding, done by hand. Too good for a barbershop radio.',
  },
  'calavero.meridian_envelope': {
    name: 'Brass envelope',
    icon: 'meridian_envelope',
    look: 'To the Meridian Office, 1866. Inside the flap, three stamped digits: 1 - 8 - 6.',
  },
};

export const notes = {
  'calavero.note.bakery': {
    text: "Tommaso can't open his humming cellar until he finds a 1 kg weight. The olive-seller has one.",
  },
  'calavero.note.plain_lead': {
    text: 'The olive-seller will swap his haunted weight for plain lead, the kind fishermen use.',
  },
  'calavero.note.anise': {
    text: 'The fisherman wants anise crumbs. The Widow on the Upper Terraces makes them.',
  },
  'calavero.note.skylight': {
    text: 'The conservatory crank is half jungle, half rust. Shears for one, good oil for the other.',
  },
  'calavero.note.oil': {
    text: 'The old clockmaker keeps the best machine oil in town.',
  },
  'calavero.note.terriers': {
    text: "Three terriers won't cross a humming stone by the bell tower. Something thick might muffle it.",
  },
  'calavero.note.postcard': {
    text: 'Deliver the postcard to the lady with the pulley on the Upper Terraces.',
  },
  'calavero.note.coil': {
    text: "The girl at the bell tower wants a copper coil. The barber's radio has one.",
  },
  'calavero.note.envelope': {
    text: 'A brass envelope for an office shut since 1898. Stamped inside: 1 - 8 - 6.',
  },
};

export const scripts = {
  ...Object.fromEntries(Object.entries(CITY_LEGACY_LANDINGS).map(([district, { tile }]) => [
    'calavero.recover.' + district,
    [{ npc: 'cheryl', patch: { ...at(...tile), moving: false } }],
  ])),

  // Follow the terraces into the cistern court, then continue over the bridge to the pier.
  'calavero.arrival': [
    { set: 'calavero.arrival_seen' },
    { wait: 20 },
    { camera: [864, 304], ticks: 54 },
    { camera: [752, 536], ticks: 58 },
    { camera: [944, 1000], ticks: 88 },
    { wait: 60 },
    { camera: null, ticks: 90 },
  ],

  // Run last by whatever sets one of the four flags. It never uses `end`, which would also
  // stop the script that called it.
  'calavero.act1.check': [
    { if: { all: [
      { flag: 'calavero.scale_settled' },
      { flag: 'calavero.p5_conservatory_open' },
      { flag: 'calavero.p2_tower_chute_open' },
      { flag: 'calavero.first_descent_seen' },
      { not: { flag: 'calavero.act1_complete' } },
    ] }, then: [
      { set: 'calavero.act1_complete' },
      { note: 'selenostat.note.deeper' },
      { sfx: 'puzzle_solve' },
      { wait: 20 },
      { say: 'Three ways under one small town, and nobody up here has noticed any of them.' },
      { say: 'That stopped being a plumbing problem some time ago.' },
    ] },
  ],

  // Shared by the door in rooms/city.js and the entity in quarters/market.js.
  'calavero.cellar_door.look': [
    { say: 'Locked, floury, and humming in a key no oven uses. There is a draft under it that smells of ozone.' },
  ],
};
