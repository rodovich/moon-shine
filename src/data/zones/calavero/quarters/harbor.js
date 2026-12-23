// R07 Harbor Quay and the tide-pier. docs/ACT-1.md sections 3.2, 4.7, 7, 9.1, 9.4 and 9.5.
import { at, promptName, tile, walker } from '../shared.js';

export const entities = [
  {
    // The keeper stands behind it and is reached across it, so the bar itself is scenery.
    id: 'calavero.city.tavern_bar', name: 'Tavern bar', sprite: 'tavern_bar',
    x: 448, y: 840, footprint: [416, 832, 64, 16], hitRect: [416, 824, 64, 24], solid: true,
  },
  {
    id: 'calavero.city.bar_stools', name: 'Bar stools', sprite: 'bar_stools',
    ...at(31, 53), reach: [tile(31, 54), tile(31, 52), tile(30, 53), tile(32, 53)], solid: true,
    hitRect: [496, 840, 16, 24],
    interact: 'calavero.bar_stools.look', useAny: 'calavero.bar_stools.look',
  },
  {
    id: 'calavero.city.pier_bell', name: 'Pier bell', sprite: 'pier_bell',
    ...at(66, 64), reach: [tile(66, 65), tile(65, 64)], solid: true, hitRect: [1056, 1012, 16, 28],
    interact: 'calavero.pier_bell.look', useAny: 'calavero.pier_bell.look',
  },
  {
    id: 'calavero.city.harbor_capstan', name: 'Tide-pier capstan', sprite: 'harbor_capstan',
    ...at(64, 65), reach: [tile(64, 66), tile(64, 64)], solid: true, hitRect: [1024, 1032, 16, 24],
    interact: 'calavero.harbor_capstan.look', useAny: 'calavero.harbor_capstan.look',
  },
  {
    id: 'calavero.city.seawall_steps', name: 'Seawall steps', sprite: 'seawall_steps',
    ...at(47, 59), reach: [tile(47, 58)], solid: false, hitRect: [736, 944, 64, 16],
    when: { phase: 'normal' },
    interact: 'calavero.seawall_steps.look', useAny: 'calavero.seawall_steps.look',
  },
  {
    id: 'calavero.city.fish_crates', name: 'Fish crates', sprite: 'fish_crates',
    x: 816, y: 856, footprint: [800, 848, 32, 16], hitRect: [800, 838, 32, 26], solid: true,
    reach: [tile(50, 54), tile(51, 54), tile(50, 52), tile(51, 52), tile(49, 53), tile(52, 53)],
    interact: 'calavero.fish_crates.look', useAny: 'calavero.fish_crates.look',
  },

  { id: 'calavero.city.skiff_west', sprite: 'skiff', ...at(2, 17), solid: false },
  { id: 'calavero.city.skiff_mid', sprite: 'skiff', ...at(54, 64), solid: false },
  { id: 'calavero.city.skiff_east', sprite: 'skiff', ...at(74, 62), solid: false },
  { id: 'calavero.city.skiff_pier', sprite: 'skiff', ...at(71, 66), solid: false },
  { id: 'calavero.city.pier_gulls', sprite: 'gulls', ...at(66, 67), solid: false },

  {
    id: 'calavero.city.stroller_porter', sprite: 'walker_porter', ...at(11, 55), solid: false,
    routine: [
      { wait: 113 }, { to: tile(45, 56), speed: 0.75 },
      { wait: 150 }, { to: tile(56, 55), speed: 0.75 },
      { wait: 90 }, { to: tile(83, 55), speed: 0.75 },
      { wait: 220 }, { to: tile(56, 56), speed: 0.75 },
      { wait: 130 }, { to: tile(34, 56), speed: 0.75 },
      { wait: 100 }, { to: tile(11, 55), speed: 0.75 },
    ],
  },
  {
    id: 'calavero.city.cat_grey', sprite: 'cat_grey', ...at(36, 54), solid: false,
    routine: [
      { wait: 255 }, { to: tile(45, 55), speed: 1 },
      { wait: 290 }, { to: tile(61, 56), speed: 1 },
      { wait: 240 }, { to: tile(63, 60), speed: 1 },
      { wait: 300 }, { to: tile(36, 54), speed: 1 },
    ],
  },
  walker('quay_maid', 'walker_maid', [[33, 55], [47, 55], [52, 56], [44, 57]], { pause: 103 }),
  walker('quay_basket', 'walker_basket', [[81, 54], [76, 56], [69, 55], [87, 55]], { pause: 116 }),
  { id: 'calavero.city.quay_barrels', sprite: 'harbor_barrel_stack', ...at(20, 54), solid: true },
  { id: 'calavero.city.quay_rope_crates', sprite: 'mooring_rope_crates', ...at(69, 54), solid: true },
  { id: 'calavero.city.tavern_bench', sprite: 'stone_bench', ...at(24, 56), solid: true },
  { id: 'calavero.city.quay_wall_barrels', sprite: 'harbor_barrel_stack', ...at(44, 54), solid: true },
  { id: 'calavero.city.bridge_planter', sprite: 'flower_planter', ...at(55, 53), solid: true },
  { id: 'calavero.city.bridge_lantern', sprite: 'wall_lantern', ...at(61, 53), solid: true },
  { id: 'calavero.city.mooring_gear', sprite: 'mooring_rope_crates', ...at(58, 57), solid: true },
  { id: 'calavero.city.steps_lantern', sprite: 'wall_lantern', ...at(81, 52), solid: true },
  { id: 'calavero.city.east_quay_bench', sprite: 'stone_bench', ...at(75, 57), solid: true },
  { id: 'calavero.city.east_quay_barrels', sprite: 'harbor_barrel_stack', ...at(86, 53), solid: true },
  { id: 'calavero.city.quay_bench', sprite: 'stone_bench', ...at(41, 57), solid: true },
  { id: 'calavero.city.quay_olive', sprite: 'olive_urn', ...at(88, 56), solid: true },
];

export const triggers = [];

export const npcs = {
  'calavero.fisherman': {
    room: 'calavero.city', name: 'Damp Fisherman', spriteStates: [promptName('Fisherman')],
    sprite: 'npc_fisherman', portrait: 'fisherman', voice: 'fisherman',
    ...at(54, 57), facing: 'down', reach: [tile(54, 56), tile(53, 57), tile(55, 57)],
    routine: [{ wait: 270 }, { face: 'left' }, { wait: 60 }, { face: 'down' }],
    interact: 'calavero.fisherman.talk',
    use: { 'calavero.anise_breadcrumbs': 'calavero.fisherman.trade' },
  },
  'calavero.tavern_keeper': {
    room: 'calavero.city', name: 'Nervous Tavern-Keeper', spriteStates: [promptName('Tavern-Keeper')],
    sprite: 'npc_tavern_keeper', portrait: 'tavern_keeper', voice: 'tavern_keeper',
    ...at(28, 51), facing: 'down', reach: [tile(28, 53)],
    routine: [{ wait: 100 }, { face: 'right' }, { wait: 110 }, { face: 'down' }],
    interact: 'calavero.tavern_keeper.talk', useAny: 'calavero.tavern_keeper.talk',
  },
  // Asleep on his feet: no routine.
  'calavero.ferryman': {
    room: 'calavero.city', name: 'Sleeping Ferryman', spriteStates: [promptName('Ferryman')],
    sprite: 'npc_ferryman', portrait: 'ferryman', voice: 'ferryman',
    ...at(63, 65), facing: 'down', reach: [tile(63, 66), tile(62, 65)],
    interact: 'calavero.ferryman.talk', useAny: 'calavero.ferryman.talk',
  },
};

export const items = {};
export const notes = {};

export const scripts = {
  'calavero.fisherman.talk': [
    { if: { flag: 'calavero.sinker_traded' }, then: [
      { by: 'calavero.fisherman', say: 'One nibble so far. It might be my own boot. I had two when I started.' },
      { end: true },
    ] },
    { if: { item: 'calavero.anise_breadcrumbs' }, then: [
      { run: 'calavero.fisherman.trade' },
      { end: true },
    ] },
    { note: 'calavero.note.anise' },
    { by: 'calavero.fisherman', say: "Tide's forty minutes late. Pure disrespect." },
    { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
    { by: 'calavero.fisherman', say: "Three years I've been after my tackle-box down there. Now the bream won't bite either. They only take anise crumbs, the ones that Widow up on the terraces makes." },
    { by: 'calavero.fisherman', say: "I'd trade my best lead sinker for a jar. A kilo, dead weight, never moved on its own in its life." },
  ],
  'calavero.fisherman.trade': [
    { take: 'calavero.anise_breadcrumbs' },
    { give: 'calavero.lead_sinker' },
    { set: 'calavero.sinker_traded' },
    { noteDone: 'calavero.note.anise' },
    { sfx: 'pickup' },
    { by: 'calavero.fisherman', say: "Smell that! That's a Sunday lunch, that is. Here, the sinker's yours. Mind your toes." },
  ],

  'calavero.tavern_keeper.talk': [
    { if: { flag: 'calavero.met_tavern_keeper' }, then: [
      { by: 'calavero.tavern_keeper', say: "What rod? There's no rod behind the bar. It's a... decorative rod." },
      { end: true },
    ] },
    { set: 'calavero.met_tavern_keeper' },
    { by: 'calavero.tavern_keeper', say: "Did you see that? The stools moved. Three inches seaward, every afternoon. It's those mainland disco ferries." },
  ],
  'calavero.ferryman.talk': [
    { by: 'calavero.ferryman', say: 'Zzz... six-fifteen to the mainland... zzz...' },
    { say: 'He is asleep standing up, with one arm round the capstan. I have worked with worse.' },
  ],

  'calavero.bar_stools.look': [
    { say: 'There are scrape marks across the flagstones, all heading out to sea.' },
  ],
  'calavero.pier_bell.look': [
    { say: 'A fine bronze bell with no clapper. Somebody wanted a quiet life.' },
  ],
  'calavero.harbor_capstan.look': [
    { say: "Painted charming harbor-blue over three inches of marine-grade cast bronze. Nobody builds a mooring cleat with a vernier clutch unless they're parking a submarine. Or a peninsula." },
  ],
  'calavero.seawall_steps.look': [
    { say: 'The steps carry on down under the water, neat as you like. Somebody expected to use them.' },
  ],
  'calavero.fish_crates.look': [
    { say: 'Empty. The bream are holding out for anise.' },
  ],
};
