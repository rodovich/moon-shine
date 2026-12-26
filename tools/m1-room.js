// A stand-in for No. 4 Terrace, laid out from docs/ACT-0.md, so that the art can
// be rendered and tested without the content and engine modules.
const COLS = 28;
const ROWS = 20;

const inside = (c, r, [c0, r0, c1, r1]) => c >= c0 && c <= c1 && r >= r0 && r <= r1;

function groundChar(c, r) {
  if (r === 19 && (c === 20 || c === 21)) return 'G';
  if (c === 0) return 'P';
  if (c === 27 || r === 0 || r === 19) return '#';
  if (inside(c, r, [2, 1, 12, 3])) return 'C';
  if (inside(c, r, [2, 4, 12, 7])) return 'p';
  if (inside(c, r, [17, 3, 24, 6])) return 'g';
  if (inside(c, r, [15, 9, 21, 10]) || inside(c, r, [21, 11, 21, 12])) return '=';
  if (inside(c, r, [20, 14, 21, 18])) return 's';
  return '.';
}

const grid = (fn) => Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => fn(c, r)).join(''));

const ENTITIES = [
  ['porch_table_note', 6, 4], ['pruning_shears', 18, 5],
  ['trellis_vine', 18, 4], ['laundry_pulley', 24, 5], ['terrace_tap', 26, 8], ['catch_basin', 14, 9],
  ['garden_coldbox', 21.5, 13], ['terrace_gate', 20.5, 19], ['fig_planter', 18, 5],
];

const PICKUPS = { pruning_shears: 'terrace.got_shears' };

export const ROOM = {
  id: 'terrace.r00',
  name: 'No. 4 Terrace',
  tileset: 'city',
  legend: {
    '.': 'paving', '#': 'wall', P: 'parapet', C: 'cottage_wall', p: 'porch', g: 'garden',
    '=': 'pipe', s: 'steps', G: 'gate', t: 'trellis_leaves',
  },
  ground: grid(groundChar),
  overhead: grid((c, r) => (inside(c, r, [17, 3, 23, 4]) ? 't' : ' ')),
  entities: [...['west', 'east'].map((side, i) => ({
    id: `terrace.r00.trellis_post_${side}`, sprite: 'trellis_post', x: [276, 378][i], y: 92,
  })), ...ENTITIES.map(([slug, c, r]) => ({
    id: `terrace.r00.${slug}`,
    sprite: slug,
    x: c * 16 + 8,
    y: r * 16 + 8,
    ...(PICKUPS[slug] && { when: { not: { flag: PICKUPS[slug] } } }),
  }))],
};

export const ITEMS = {
  'terrace.pruning_shears': { name: 'Pruning Shears', icon: 'pruning_shears', look: 'Still sharp enough to intimidate a fig tree or an overly ambitious municipal clerk.' },
  'terrace.margo_glass': { name: "Margo's Cut-Glass Tumbler", icon: 'margo_glass', look: 'Cut glass, and heavy as an argument. She poured hers in this one.' },
  'terrace.cheryl_glass': { name: "Cheryl's Small Glass", icon: 'cheryl_glass', look: "Child-sized, thin as a promise, a 'C' scratched in the foot. Empty." },
};

export const NOTES = {
  'terrace.note.quiet_drink': { text: "Get late Great-Aunt Margo's 1974 bottle out of the garden cold-box." },
  'terrace.note.my_glass': { text: "Margo's letter: my old glass is up the high wire, out of the gulls' reach." },
};

export const WORLD = { rooms: { [ROOM.id]: ROOM }, items: ITEMS, notes: NOTES };

/** A plain play state. `patch` replaces top-level fields. */
export function makeState(patch = {}) {
  return {
    version: 1, tick: 0, rng: 1, mode: 'play', currentRoom: ROOM.id,
    cheryl: { x: 104, y: 104, facing: 'up', moving: false },
    path: null, inventory: [], equippedItem: null, flags: {}, controls: {}, notebook: [], npcStates: {},
    cityPhase: 'normal', script: null, camera: null, stats: { steps: 0, talks: 0, puzzles: 0 },
    ...patch,
    screen: { fade: 0, shake: 0, wrongness: 0, overlay: null, overlayTick: 0, ...patch.screen },
    ui: { titleCursor: 0, invCursor: 0, noteScroll: 0, hoverTarget: null, hasSave: false, ...patch.ui },
  };
}
