// R01 Upper Terraces. Layout and text: docs/ACT-1.md sections 3.2, 4.1, 7 and 9.
import { passerby } from '../passersby.js';
import { BY_DAY, SEEKS_VIEW, afterChange, afterSaved, at, hearsChord, promptName, tile, walker, offerItem } from '../shared.js';

export const entities = [
  {
    id: 'calavero.city.widow_branch', name: 'Fig branch', sprite: 'widow_branch',
    ...at(42, 10), reach: [tile(42, 11)], solid: true, hitRect: [666, 144, 30, 40],
    interact: 'calavero.widow_branch.look',
    use: { 'terrace.pruning_shears': 'calavero.widow_branch.cut' },
  },
  {
    id: 'calavero.city.basket_pulley', name: 'Basket pulley', sprite: 'basket_pulley',
    ...at(54, 10), reach: [tile(54, 11)], solid: true, hitRect: [865, 134, 24, 44],
    interact: 'calavero.basket_pulley.look',
  },
  {
    id: 'calavero.city.rain_culvert', name: 'Rain culvert', sprite: 'rain_culvert',
    ...at(49, 10), reach: [tile(49, 11)], solid: false, hitRect: [780, 148, 24, 28],
    interact: 'calavero.rain_culvert.look', spriteStates: hearsChord('calavero.rain_culvert.look'),
  },
  {
    id: 'calavero.city.promenade_bench', name: 'Overlook bench', sprite: 'promenade_bench',
    ...at(43, 8), reach: [tile(43, 9), tile(42, 8), tile(44, 8), tile(43, 7)], solid: true, hitRect: [680, 124, 32, 20],
    interact: 'calavero.promenade_bench.look',
  },
  {
    id: 'calavero.city.laundry_post', name: 'Laundry post', sprite: 'laundry_post',
    ...at(46, 12), reach: [tile(46, 13), tile(46, 11), tile(45, 12), tile(47, 12)], solid: true,
    hitRect: [736, 180, 16, 28],
    interact: 'calavero.laundry_post.look',
  },

  // Overhead lines: `x` is the middle of the wire and `w` its length.
  { id: 'calavero.city.laundry_line_west', sprite: 'laundry_line', x: 664, y: 176, w: 164, solid: false, high: true },
  { id: 'calavero.city.laundry_line_east', sprite: 'laundry_line', x: 976, y: 228, w: 184, solid: false, high: true },
  { id: 'calavero.city.laundry_line_stair', sprite: 'laundry_line', x: 456, y: 362, w: 64, solid: false, high: true },

  {
    id: 'calavero.city.stroller_hoop', when: BY_DAY, sprite: 'walker_child', ...at(35, 13),
    ...passerby('stroller_hoop'),
    routine: [
      { wait: 95 }, { to: tile(45, 14), speed: 1 },
      { wait: 120 }, { to: tile(59, 13), speed: 1 },
      { wait: 90 }, { to: tile(57, 9), speed: 1 },
      { to: tile(49, 9), speed: 1 }, { to: tile(41, 9), speed: 1 },
      { wait: 150 }, { to: tile(38, 7), speed: 1 },
      { wait: 110 }, { to: tile(35, 13), speed: 1 },
    ],
  },
  {
    // Her round goes from the market by both stairs, across the terraces and the garden edge.
    id: 'calavero.city.stroller_errand', when: BY_DAY, sprite: 'walker_maid', ...at(55, 37),
    ...passerby('stroller_errand'),
    routine: [
      { wait: 137 }, { to: tile(54, 21), speed: 0.75 },
      { wait: 90 }, { to: tile(48, 14), speed: 0.75 },
      { wait: 180 }, { to: tile(30, 13), speed: 0.75 },
      { wait: 120 }, { to: tile(26, 20), speed: 0.75 },
      { wait: 210 }, { to: tile(33, 29), speed: 0.75 },
      { wait: 100 }, { to: tile(34, 37), speed: 0.75 },
      { wait: 160 }, { to: tile(55, 37), speed: 0.75 },
    ],
  },
  walker('terrace_basket', 'walker_basket', [[39, 6], [44, 7], [51, 7], [47, 11]], { pause: 145 }),
  {
    // At the head of the stairs down to the market, west of them: on the east side the washing would hide it.
    id: 'calavero.city.sign_terraces', name: 'District Signpost', verb: 'Read', sprite: 'signpost',
    ...at(51, 14), reach: [tile(51, 13), tile(50, 14), tile(52, 14)], solid: true,
    interact: 'calavero.sign_terraces.read', useAny: 'calavero.sign_terraces.read',
  },
  { id: 'calavero.city.terrace_olive', sprite: 'olive_urn', ...at(38, 14), solid: true },
  { id: 'calavero.city.laundry_flowers', sprite: 'flower_planter', ...at(50, 15), solid: true },
];

export const triggers = [];

export const npcs = {
  'calavero.widow': {
    room: 'calavero.city', name: 'Pigeon-Hatted Widow', spriteStates: [promptName('Widow')],
    sprite: 'npc_widow', portrait: 'widow', voice: 'widow',
    ...at(44, 12), facing: 'down', reach: [tile(44, 13), tile(44, 11), tile(43, 12), tile(45, 12)],
    routine: [{ wait: 210 }, { face: 'up' }, { wait: 100 }, { face: 'down' }],
    interact: 'calavero.widow.talk', useAny: 'calavero.widow.talk',
  },
  'calavero.laundry_auntie': {
    room: 'calavero.city', name: 'Gossiping Laundry-Auntie', spriteStates: [promptName('Laundry-Auntie')],
    sprite: 'npc_laundry_auntie', portrait: 'laundry_auntie', voice: 'laundry_auntie',
    ...at(53, 10), facing: 'down', reach: [tile(53, 11)],
    routine: [
      { wait: 160 }, { face: 'left' }, { wait: 70 }, { face: 'down' }, { wait: 130 }, { face: 'right' }, { wait: 70 },
      { face: 'down' },
    ],
    interact: 'calavero.laundry_auntie.talk',
    use: { 'calavero.auntie_postcard': 'calavero.laundry_auntie.deliver' },
  },
};

export const items = {};
export const notes = {};

export const scripts = {
  'calavero.widow_branch.look': [
    { if: { flag: 'calavero.widow_branch_cut' }, then: [
      { say: 'One less argument on the terrace.' },
    ], else: [
      { say: "A fig branch has the Widow's washing by the collar. My shears have views on this." },
      { if: { item: 'terrace.pruning_shears' }, then: [{ choice: [
        { text: '(Snip the branch)', then: [{ run: 'calavero.widow_branch.cut' }] },
        { text: '(Not yet)', cancel: true, then: [] },
      ] }] },
    ] },
  ],
  'calavero.widow_branch.cut': [
    { if: { flag: 'calavero.widow_branch_cut' }, then: [
      { run: 'calavero.widow_branch.look' },
      { end: true, success: false },
    ] },
    { set: 'calavero.widow_branch_cut' },
    { sfx: 'snip' },
    { say: 'Snip. A pillowcase sails free with real dignity.' },
    { run: 'calavero.shears.return' },
  ],
  'calavero.widow.talk': [
    afterSaved(
      { by: 'calavero.widow', say: 'What a lovely moon, dear! Every sheet on the hill is dry by midnight, and Umberto has quite forgiven the weather.' },
    ),
    afterChange(
      { by: 'calavero.widow', say: "Dreadful mist! It has taken the crispness out of Tuesday's linens, and Umberto has gone quite flat on one side." },
      { by: 'calavero.widow', say: 'They are sharing my raincoat. They have never cared for sharing, dear, but this is an emergency.' },
    ),
    { if: { all: [SEEKS_VIEW, { flag: 'calavero.met_widow' }] }, then: [
      { by: 'calavero.widow', say: 'A better view, dear? Umberto swears by chimneys. For a person, I should ask the tile-polisher, down on the sun-dial in the plaza. He has opinions about where everybody ought to stand.' },
    ] },
    { if: { flag: 'calavero.crumbs_given' }, then: [
      { by: 'calavero.widow', say: 'Margo always hung heavy things on that wire. Eccentric woman. Lovely cordial.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.widow_branch_cut' }, then: [
      { set: 'calavero.crumbs_given' },
      { give: 'calavero.anise_breadcrumbs' },
      { sfx: 'pickup' },
      { by: 'calavero.widow', say: "My linens! You've Margo's wrists, dear, and better manners." },
      { by: 'calavero.widow', say: 'Take a jar of my anise crumbs. The pigeons are watching their figures.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.met_widow' }, then: [
      { by: 'calavero.widow', say: "That fig still has Tuesday's linens by the collar, dear. Umberto and I are being very brave about it." },
      { end: true },
    ] },
    { set: 'calavero.met_widow' },
    { by: 'calavero.widow', say: 'Number Four has a tenant! I had you down for Thursday.' },
    { by: 'calavero.widow', say: "Mind the branch, dear. That fig has had my line since Tuesday, and I can't lift my arms without upsetting Umberto." },
    { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
    { by: 'calavero.widow', say: 'Umberto is the one on the left.' },
  ],

  'calavero.laundry_auntie.talk': [
    afterSaved(
      { by: 'calavero.laundry_auntie', say: "Peace and quiet at last! My sister says the bay came back without even making a splash. Though I'll miss the gossip." },
    ),
    afterChange(
      { by: 'calavero.laundry_auntie', say: "Did you hear? The baker's bread exploded into throw pillows! I've two on the sofa already." },
      { by: 'calavero.laundry_auntie', say: "And the sea's gone out without saying when it's back. You didn't hear it from me. You'll hear it from my sister." },
    ),
    { if: { flag: 'calavero.postman_delivered' }, then: [
      { run: 'calavero.laundry_auntie.oil_tip' },
      { by: 'calavero.laundry_auntie', say: 'Did you try the clockmaker? Finest machine oil in town, and he lends it to anyone who listens.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.met_laundry_auntie' }, then: [
      { by: 'calavero.laundry_auntie', say: 'Any news from my sister? The postman has not been up since Friday.' },
      offerItem('calavero.auntie_postcard', '(Hold up postcard)', 'calavero.laundry_auntie.deliver', { others: [
        { item: 'terrace.pruning_shears', text: '(Hold up shears)', by: 'calavero.laundry_auntie', say: 'Not near my sheets, dear! My sister once said "just a trim." We had a tablecloth. Now we have napkins.' },
        { item: 'calavero.anise_breadcrumbs', text: '(Hold up anise crumbs)', by: 'calavero.laundry_auntie', say: "Crumbs, by a clean line? I'd have every pigeon in Calavero up here, and her under them." },
        { item: 'calavero.lead_sinker', text: '(Hold up lead sinker)', by: 'calavero.laundry_auntie', say: 'To weigh the washing down? Dear, the washing is the only one here with any ambition.' },
        { item: 'calavero.oil_can', text: '(Hold up oil can)', by: 'calavero.laundry_auntie', say: "Is that the clockmaker's? You've been listening to him, then. How long did it take?" },
      ] }),
    ], else: [
      { run: 'calavero.laundry_auntie.introduce' },
    ] },
  ],
  'calavero.laundry_auntie.introduce': [
    { if: { not: { flag: 'calavero.met_laundry_auntie' } }, then: [
      { set: 'calavero.met_laundry_auntie' },
      { by: 'calavero.laundry_auntie', say: "You're Margo's! You've her walk. Suspicious." },
      { by: 'calavero.laundry_auntie', say: "The dogs won't pass the tower, the barber's scissors have gone religious, and the postman hasn't been up since Friday. You didn't hear it from me." },
    ] },
  ],
  'calavero.laundry_auntie.deliver': [
    { run: 'calavero.laundry_auntie.introduce' },
    { take: 'calavero.auntie_postcard' },
    { give: 'calavero.felt_mat' },
    { set: 'calavero.postman_delivered' },
    { noteDone: 'calavero.note.postcard' },
    { note: 'calavero.note.postman_favor' },
    { run: 'calavero.laundry_auntie.oil_tip' },
    { by: 'calavero.laundry_auntie', say: "Postman's knees gone again? Send it up the line, dear!" },
    { sfx: 'basket_pulley' },
    { anim: 'calavero.city.basket_pulley', play: 'basket_down', ticks: 40 },
    { anim: 'calavero.city.basket_pulley', play: 'basket_up', ticks: 40 },
    { by: 'calavero.laundry_auntie', say: "It's my sister. She's still right about everything. Here, have this old mat. It hushed my mangle for eleven years." },
    { sfx: 'pickup' },
    { by: 'calavero.laundry_auntie', say: 'And if you need anything oiled, ask the clockmaker.' },
  ],
  'calavero.laundry_auntie.oil_tip': [
    { if: { not: { flag: 'calavero.oil_can_lent' } }, then: [{ note: 'calavero.note.oil' }] },
  ],

  'calavero.rain_culvert.look': [
    afterSaved({ say: 'Bone dry, and silent. I put my ear to it to make sure. One cricket, off-key, and entirely natural.' }),
    afterChange(
      { say: 'The culvert has given up humming and taken up singing. One low note and one high, turn about, with cold steam for breath.' },
      { run: 'calavero.chord.culvert' },
    ),
    { say: 'A bronze rain culvert, bone dry and humming. Little rings of dust run along the lip. It sounds like a cello thinking.' },
  ],
  'calavero.basket_pulley.look': [
    afterSaved({ say: 'The basket is hanging still, with one clean sheet in it. No news, for once.' }),
    afterChange(
      { say: 'The basket is swinging on its own, back and forth, like something with news and nobody to tell.' },
    ),
    { say: "A basket on a wire. Half the town's news has come down in it." },
  ],
  'calavero.laundry_post.look': [
    afterSaved({ say: 'The line is dead level, and everything on it hangs straight down. I check it against my thumb. Perfect.' }),
    afterChange(
      { say: 'The line is dead level. Everything on it used to lean east. Now it leans down.' },
    ),
    { say: 'The line is dead level. Everything on it leans east.' },
  ],
  'calavero.sign_terraces.read': [
    afterSaved(
      { say: 'WEST: GLASS CONSERVATORY. EAST: BELL-TOWER ALLEY. SOUTH, DOWN THE STAIRS: MARKET SQUARE.' },
      { say: 'Nothing for north, but I know that one. North is home.' },
    ),
    afterChange(
      { say: 'WEST: GLASS CONSERVATORY. EAST: BELL-TOWER ALLEY. SOUTH, DOWN THE STAIRS: MARKET SQUARE.' },
      { say: 'The town has moved and the arrows have not. I find that steadying.' },
    ),
    { say: 'WEST: GLASS CONSERVATORY. EAST: BELL-TOWER ALLEY. SOUTH, DOWN THE STAIRS: MARKET SQUARE.' },
    { say: 'Three arrows, three directions, no opinions. The most sensible thing in town.' },
  ],
  'calavero.promenade_bench.look': [
    afterSaved(
      { camera: [880, 1000], ticks: 60 },
      { wait: 90 },
      { say: 'The same dresser with every drawer shut, and a lamp in each window. The sea is at the bottom, where I left it.' },
      { camera: null, ticks: 60 },
    ),
    afterChange(
      { camera: [880, 1000], ticks: 60 },
      { wait: 90 },
      { say: 'The same dresser, with the bottom drawer pulled right out. Where there was a bay there is a great deal of wet floor.' },
      { camera: null, ticks: 60 },
    ),
    { camera: [880, 1000], ticks: 60 },
    { wait: 90 },
    { say: 'The whole town, stacked like a dresser with every drawer open. The sea at the bottom.' },
    { camera: null, ticks: 60 },
  ],
};
