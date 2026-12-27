// R07 Harbor Quay and the tide-pier, and R08, the sea-bed the Change uncovers. docs/ACT-1.md sections 3.2, 4.7, 7, 9.1, 9.4 and 9.5.
import { passerby } from '../passersby.js';
import { BEFORE_CHANGE, BY_DAY, afterChange, afterSaved, at, promptName, tile, walker, offerItem } from '../shared.js';

export const entities = [
  {
    // The keeper stands behind it and is reached across it, so the bar itself is scenery.
    id: 'calavero.city.tavern_bar', name: 'Tavern bar', sprite: 'tavern_bar',
    x: 448, y: 840, footprint: [416, 832, 64, 16], hitRect: [416, 824, 64, 24], solid: true,
  },
  {
    id: 'calavero.city.bar_stools', name: 'Bar stools', sprite: 'bar_stools',
    x: 432, y: 856, footprint: [416, 848, 32, 16],
    reach: [tile(26, 54), tile(27, 54), tile(28, 53), tile(25, 53)], solid: true,
    hitRect: [414, 836, 36, 30],
    interact: 'calavero.bar_stools.look', use: { 'calavero.cork_pads': 'calavero.tavern_keeper.pads' },
  },
  {
    id: 'calavero.city.pier_bell', name: 'Pier bell', sprite: 'pier_bell',
    ...at(66, 64), reach: [tile(66, 65), tile(65, 64)], solid: true, hitRect: [1056, 1012, 16, 28],
    spriteStates: [{
      when: { all: [{ phase: 'normal' }, { flag: 'calavero.bell_clapper_fitted' }, { not: { flag: 'calavero.ferryman_awake' } }] },
      verb: 'Ring',
    }],
    interact: 'calavero.pier_bell.look',
    use: { 'calavero.bell_clapper': 'calavero.pier_bell.fit' },
    useAny: 'calavero.pier_bell.look',
  },
  {
    id: 'calavero.city.harbor_capstan', name: 'Tide-pier capstan', sprite: 'harbor_capstan',
    ...at(64, 65), reach: [tile(64, 66), tile(64, 64)], solid: true, hitRect: [1024, 1032, 16, 24],
    interact: 'calavero.harbor_capstan.look', useAny: 'calavero.harbor_capstan.look',
  },
  {
    id: 'calavero.city.seawall_steps', name: 'Seawall steps', sprite: 'seawall_steps',
    ...at(47, 59), reach: [tile(47, 58)], solid: false, hitRect: [736, 944, 64, 16],
    when: BEFORE_CHANGE,
    interact: 'calavero.seawall_steps.look',
  },
  {
    id: 'calavero.city.fish_crates', name: 'Fish crates', sprite: 'fish_crates',
    x: 816, y: 856, footprint: [800, 848, 32, 16], hitRect: [800, 838, 32, 26], solid: true,
    reach: [tile(50, 54), tile(51, 54), tile(50, 52), tile(51, 52), tile(49, 53), tile(52, 53)],
    interact: 'calavero.fish_crates.look',
  },

  { id: 'calavero.city.skiff_west', sprite: 'skiff', ...at(2, 17), solid: false },
  { id: 'calavero.city.skiff_mid', when: BEFORE_CHANGE, sprite: 'skiff', ...at(54, 64), solid: false },
  { id: 'calavero.city.skiff_east', when: BEFORE_CHANGE, sprite: 'skiff', ...at(74, 62), solid: false },
  { id: 'calavero.city.skiff_pier', when: BEFORE_CHANGE, sprite: 'skiff', ...at(71, 66), solid: false },
  { id: 'calavero.city.pier_gulls', sprite: 'gulls', ...at(66, 67), solid: false },

  {
    id: 'calavero.city.stroller_porter', when: BY_DAY, sprite: 'walker_porter', ...at(11, 55),
    ...passerby('stroller_porter'),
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
    id: 'calavero.city.cat_grey', sprite: 'cat_grey', ...at(36, 54),
    ...passerby('cat_grey'),
    routine: [
      { wait: 255 }, { to: tile(45, 55), speed: 1 },
      { wait: 290 }, { to: tile(61, 56), speed: 1 },
      { wait: 240 }, { to: tile(63, 60), speed: 1 },
      { wait: 300 }, { to: tile(36, 54), speed: 1 },
    ],
  },
  walker('quay_maid', 'walker_maid', [[33, 55], [47, 55], [52, 56], [44, 57]], { pause: 103 }),
  walker('quay_basket', 'walker_basket', [[81, 54], [76, 56], [69, 55], [87, 55]], { pause: 116 }),
  {
    // Against the seawall at the foot of Clockmaker's Stairs.
    id: 'calavero.city.sign_quay', name: 'District Signpost', verb: 'Read', sprite: 'signpost',
    ...at(21, 52), reach: [tile(20, 52), tile(22, 52), tile(21, 53)], solid: true,
    interact: 'calavero.sign_quay.read', useAny: 'calavero.sign_quay.read',
  },
  { id: 'calavero.city.quay_barrels', sprite: 'harbor_barrel_stack', ...at(20, 54), solid: true },
  { id: 'calavero.city.quay_rope_crates', sprite: 'mooring_rope_crates', ...at(69, 54), solid: true },
  { id: 'calavero.city.tavern_bench', sprite: 'stone_bench', ...at(24, 56), solid: true },
  { id: 'calavero.city.quay_wall_barrels', sprite: 'harbor_barrel_stack', ...at(44, 54), solid: true },
  { id: 'calavero.city.bridge_planter', sprite: 'flower_planter', ...at(55, 53), solid: true },
  { id: 'calavero.city.bridge_lantern', sprite: 'wall_lantern', ...at(61, 53), solid: true },
  { id: 'calavero.city.mooring_gear', sprite: 'mooring_rope_crates', ...at(58, 57), solid: true },
  { id: 'calavero.city.steps_lantern', sprite: 'wall_lantern', ...at(77, 52), solid: true },
  { id: 'calavero.city.east_quay_bench', sprite: 'stone_bench', ...at(75, 57), solid: true },
  { id: 'calavero.city.east_quay_barrels', sprite: 'harbor_barrel_stack', ...at(86, 53), solid: true },
  { id: 'calavero.city.quay_bench', sprite: 'stone_bench', ...at(41, 57), solid: true },
  { id: 'calavero.city.quay_olive', sprite: 'olive_urn', ...at(88, 56), solid: true },
];

export const changedEntities = [
  {
    // P6 art under calavero.city.p6_door.
    id: 'calavero.city.sluice_arch', sprite: 'drain_arch', x: 1232, y: 952, solid: false,
  },
  {
    id: 'calavero.city.skiff_bella_fortuna', name: 'Bella Fortuna', sprite: 'skiff',
    x: 832, y: 1032, footprint: [816, 1024, 32, 16], hitRect: [800, 996, 64, 44], solid: true,
    interact: 'calavero.bella_fortuna.look',
  },
  {
    id: 'calavero.city.skiff_pier_aground', name: 'Grounded skiff', sprite: 'skiff',
    x: 1136, y: 1000, footprint: [1120, 992, 32, 16], hitRect: [1104, 964, 64, 44], solid: true,
    interact: 'calavero.grounded_skiff.look',
  },
  {
    id: 'calavero.city.skiff_east_aground', name: 'Grounded skiff', sprite: 'skiff',
    x: 1360, y: 1032, footprint: [1344, 1024, 32, 16], hitRect: [1328, 996, 64, 44], solid: true,
    interact: 'calavero.grounded_skiff.look',
  },
  {
    id: 'calavero.city.tackle_box', name: 'Tackle-box', sprite: 'fish_crates',
    ...at(74, 65), solid: true,
    interact: 'calavero.tackle_box.look',
  },
  {
    // PZL-303. Uncovered by the fisherman, on his way to something more important.
    id: 'calavero.city.sluice_pin', name: 'Bronze Sluice Pin', verb: 'Pick up', sprite: 'sluice_pin_pickup',
    ...at(73, 66), reach: [tile(73, 66), tile(73, 65), tile(72, 66), tile(74, 66)], solid: false,
    when: { all: [{ phase: 'changed' }, { not: { flag: 'calavero.sluice_pin_taken' } }] },
    interact: 'calavero.sluice_pin.take', useAny: 'calavero.sluice_pin.take',
  },
];

export const triggers = [];

export const npcs = {
  'calavero.fisherman': {
    room: 'calavero.city', name: 'Damp Fisherman',
    spriteStates: [
      {
        // Down on the sea-bed, beside what he has been after for three years.
        when: { phase: 'changed' }, name: 'Fisherman', ...at(72, 65), facing: 'right',
        reach: [tile(72, 64), tile(72, 66), tile(71, 65), tile(73, 65)],
      },
      promptName('Fisherman'),
    ],
    sprite: 'npc_fisherman', portrait: 'fisherman', voice: 'fisherman',
    ...at(54, 57), facing: 'down', reach: [tile(54, 56), tile(53, 57), tile(55, 57)],
    routine: [{ wait: 270 }, { face: 'left' }, { wait: 60 }, { face: 'down' }],
    interact: 'calavero.fisherman.talk',
    use: {
      'calavero.anise_breadcrumbs': 'calavero.fisherman.trade',
      'calavero.left_boot': 'calavero.fisherman.boot',
    },
  },
  'calavero.tavern_keeper': {
    room: 'calavero.city', name: 'Nervous Tavern-Keeper', spriteStates: [promptName('Tavern-Keeper')],
    sprite: 'npc_tavern_keeper', portrait: 'tavern_keeper', voice: 'tavern_keeper',
    // Boots tucked cleanly behind the bar counter (y=840) on the tavern cobbles.
    x: 456, y: 829, facing: 'down', reach: [tile(28, 53)],
    routine: [{ wait: 100 }, { face: 'right' }, { wait: 110 }, { face: 'down' }],
    interact: 'calavero.tavern_keeper.talk', use: { 'calavero.cork_pads': 'calavero.tavern_keeper.pads' },
  },
  // Asleep on his feet, in either place: no routine.
  'calavero.ferryman': {
    room: 'calavero.city', name: 'Sleeping Ferryman',
    spriteStates: [
      {
        // Not on the saved night, when he has gone back to holding up the capstan.
        when: { all: [
          { not: { phase: 'saved' } }, { any: [{ flag: 'calavero.ferryman_awake' }, { phase: 'changed' }] },
        ] },
        name: 'Ferryman', ...at(25, 55), facing: 'down',
        reach: [tile(26, 55), tile(25, 54)],
      },
      promptName('Ferryman'),
    ],
    sprite: 'npc_ferryman', portrait: 'ferryman', voice: 'ferryman',
    ...at(63, 65), facing: 'down', reach: [tile(63, 66), tile(62, 65)],
    interact: 'calavero.ferryman.talk', useAny: 'calavero.ferryman.talk',
  },
};

export const items = {};
export const notes = {};

const FISHERMAN = 'calavero.fisherman';
const KEEPER = 'calavero.tavern_keeper';
const offerBoot = offerItem('calavero.left_boot', '(Hold up left boot)', 'calavero.fisherman.boot', { others: [
  { item: 'calavero.sluice_pin', text: '(Hold up sluice pin)', by: FISHERMAN, say: 'That is the fellow! Keep it, keep it. I tried it on a bream once. Not interested.' },
  { item: 'calavero.oil_can', text: '(Hold up oil can)', by: FISHERMAN, say: 'Oil? On me? The damp is the only thing holding this coat together.' },
] });

export const scripts = {
  // The kelp of U05. Once she has the boot the art shows none, and the only other one is out of sight.
  'calavero.kelp_drift.look': [
    { if: { flag: 'calavero.left_boot_taken' }, then: [
      { say: 'There is another boot further in. It is a right, two sizes smaller, and none of my business.' },
      { end: true },
    ] },
    { say: "A drift of damp kelp, with a fisherman's left boot in the middle of it. I believe I know a man with only the right one." },
    { set: 'calavero.left_boot_taken' },
    { give: 'calavero.left_boot' },
    { sfx: 'pickup' },
    { say: 'I tip out about a pint of harbor and one offended crab, and take it along.' },
  ],
  'calavero.fisherman.boot': [
    { set: 'calavero.boot_returned' },
    { take: 'calavero.left_boot' },
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { sfx: 'pickup' },
    { by: FISHERMAN, say: "That's my LEFT! Three years I've been hopping about in the one! I thought it was the harbor that went round in circles!" },
    { anim: 'cheryl', play: 'nod', ticks: 30 },
    { by: FISHERMAN, say: "Don't tell me where it was. I'll only go back for the sock." },
  ],
  'calavero.sluice_pin.take': [
    { set: 'calavero.sluice_pin_taken' },
    { give: 'calavero.sluice_pin' },
    { sfx: 'pickup' },
    { run: 'calavero.act3.note_sluice' },
    { say: 'A bronze crank pin, stamped TIDAL INTAKE U05. Somebody down there has been missing this for a very long time.' },
  ],
  'calavero.fisherman.talk': [
    { if: { all: [{ phase: 'saved' }, { flag: 'calavero.boot_returned' }] }, then: [
      { by: 'calavero.fisherman', say: "Tackle-box under one arm, and look at these! A matched pair, and DRY! I've had them by the tavern stove. I may never go near water again." },
      { by: 'calavero.fisherman', say: 'Well. Not before Thursday.' },
      { end: true },
    ] },
    afterSaved(
      { by: 'calavero.fisherman', say: "Got my tackle-box, didn't I? Though the sea could have waited five more minutes so I could grab my left boot." },
      offerBoot,
    ),
    { if: { all: [{ phase: 'changed' }, { any: [
      { flag: 'selenostat.tide_leaning' },
      { all: [{ flag: 'selenostat.act3_optical_locked' }, { flag: 'selenostat.act3_acoustic_locked' }] },
      { all: [{ flag: 'selenostat.act3_optical_locked' }, { flag: 'selenostat.act3_hydraulic_locked' }] },
      { all: [{ flag: 'selenostat.act3_acoustic_locked' }, { flag: 'selenostat.act3_hydraulic_locked' }] },
    ] }] }, then: [
      { by: 'calavero.fisherman', say: "See that trickle by the outer wall? Salt! And the whole wall's humming. Bream love a tune. Things are looking up!" },
    ] },
    { if: { all: [{ phase: 'changed' }, { flag: 'calavero.boot_returned' }] }, then: [
      { note: 'calavero.note.seabed' },
      { by: 'calavero.fisherman', say: 'Two boots and a tackle-box! Best Tuesday of my LIFE, and I am walking in a straight line for it!' },
      { run: 'calavero.fisherman.pin' },
      { end: true },
    ] },
    afterChange(
      { note: 'calavero.note.seabed' },
      { by: 'calavero.fisherman', say: 'Best Tuesday of my LIFE! Three years with a hook on a string, and I just walked down here and picked it up! Dry-shod! Well. Damp-shod.' },
      { anim: 'cheryl', play: 'nod', ticks: 30 },
      { by: 'calavero.fisherman', say: "There's a great bronze arch in the wall there too. Never seen it before, and I've been staring straight at it since I was nine." },
      { run: 'calavero.fisherman.pin' },
      offerBoot,
    ),
    { if: { flag: 'calavero.sinker_traded' }, then: [
      { by: 'calavero.fisherman', say: 'One nibble so far. It might be my own boot. I had two when I started.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.met_fisherman' }, then: [
      { by: 'calavero.fisherman', say: 'The bream are still holding out for anise crumbs.' },
      offerItem('calavero.anise_breadcrumbs', '(Hold up anise crumbs)', 'calavero.fisherman.trade', { cancel: '(Keep walking)', others: [
        { item: 'calavero.oil_can', text: '(Hold up oil can)', by: FISHERMAN, say: "Oil's for after you've caught them. With lemon. You're three steps ahead of the bream there." },
        { item: 'terrace.pruning_shears', text: '(Hold up shears)', by: FISHERMAN, say: 'For cutting bait? I like your confidence. First I need a fish that wants some.' },
        { item: 'calavero.felt_mat', text: '(Hold up felt mat)', by: FISHERMAN, say: "Lovely and dry, that. Take it away before I sit on it. I'd ruin it in a minute." },
        { item: 'calavero.auntie_postcard', text: '(Hold up postcard)', by: FISHERMAN, say: "Post? For me? No, no. Nobody's written since I dripped on the last one." },
      ] }),
    ], else: [
      { run: 'calavero.fisherman.introduce' },
    ] },
  ],
  'calavero.fisherman.pin': [
    { if: { not: { flag: 'calavero.sluice_pin_taken' } }, then: [
      { set: 'calavero.pin_mentioned' },
      { by: 'calavero.fisherman', say: 'Had to shove a rotten old timber off my box, and there was a dirty great bronze pin underneath! Take it, if you like. It is no good for bream.' },
    ] },
  ],
  'calavero.fisherman.introduce': [
    { if: { not: { flag: 'calavero.met_fisherman' } }, then: [
      { set: 'calavero.met_fisherman' },
      { note: 'calavero.note.anise' },
      { by: 'calavero.fisherman', say: "Tide's forty minutes late. Pure disrespect." },
      { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
      { by: 'calavero.fisherman', say: "Three years after my tackle-box. Now the bream won't bite. They only take the anise crumbs the Widow makes up on the terraces." },
      { by: 'calavero.fisherman', say: "I'd trade my best lead sinker for a jar. A kilo, dead weight, never moved on its own in its life." },
    ] },
  ],
  'calavero.fisherman.trade': [
    { run: 'calavero.fisherman.introduce' },
    { take: 'calavero.anise_breadcrumbs' },
    { give: 'calavero.lead_sinker' },
    { set: 'calavero.sinker_traded' },
    { noteDone: 'calavero.note.anise' },
    { sfx: 'pickup' },
    { by: 'calavero.fisherman', say: "Smell that! That's a Sunday lunch, that is. Here, the sinker's yours. Mind your toes." },
  ],

  'calavero.tavern_keeper.talk': [
    afterSaved(
      { by: 'calavero.tavern_keeper', mood: 'relaxed', say: "Quiet stools, full harbor, happy regulars. Pour yourself something nice tonight, miss. You look like you've met all our stairs." },
    ),
    afterChange(
      { by: 'calavero.tavern_keeper', say: "The whole floor's tilted, see? Spill a house red and it runs straight out to the gutter. I haven't mopped since the bang. Genius!" },
      { by: 'calavero.tavern_keeper', say: "And the stools haven't budged. Everything else in town has moved, but not my stools." },
    ),
    { if: { flag: 'calavero.clapper_given' }, then: [
      { by: 'calavero.tavern_keeper', say: 'Not a scrape all afternoon! I polished a glass and it stayed where I put it. I nearly wept.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.met_tavern_keeper' }, then: [
      { by: 'calavero.tavern_keeper', say: "The stools are still walking. The clockmaker's clocks never do. He stands them on cork, the lucky things. What rod? It's a... decorative rod." },
      offerItem('calavero.cork_pads', '(Offer cork pads)', 'calavero.tavern_keeper.pads', { others: [
        { item: 'calavero.oil_can', text: '(Offer oil can)', by: KEEPER, say: 'Oil them? So they can leave FASTER? Whose side are you on?' },
        { item: 'calavero.felt_mat', text: '(Offer felt mat)', by: KEEPER, say: "One mat, between four stools? They'd fight over it. I've seen how they look at each other." },
        { item: 'calavero.copper_coil', text: '(Offer copper coil)', by: KEEPER, say: "Is that off a disco ferry? Put it away! They'll hear it and come back for it!" },
        { item: 'calavero.meridian_brass_weight', text: '(Offer brass weight)', by: KEEPER, say: "To hold one down? It's already leaning for the door. That makes five things walking out on me!" },
      ] }),
    ], else: [
      { run: 'calavero.tavern_keeper.introduce' },
    ] },
  ],
  'calavero.tavern_keeper.introduce': [
    { if: { not: { flag: 'calavero.met_tavern_keeper' } }, then: [
      { set: 'calavero.met_tavern_keeper' },
      { note: 'calavero.note.stools' },
      { by: 'calavero.tavern_keeper', say: "Did you see that? The stools moved. Three inches seaward, every afternoon. It's those mainland disco ferries." },
      { by: 'calavero.tavern_keeper', say: "The old clockmaker's clocks never creep an inch. Cork pads, he says! And does anybody bring ME any cork?" },
      { by: 'calavero.tavern_keeper', say: "Peace and quiet, that's all I want. I'd do anything. I HAVE done things. Forget I said that." },
    ] },
  ],
  'calavero.tavern_keeper.pads': [
    { run: 'calavero.tavern_keeper.introduce' },
    { take: 'calavero.cork_pads' },
    { set: 'calavero.clapper_given' },
    { give: 'calavero.bell_clapper' },
    { noteDone: 'calavero.note.stools' },
    { note: 'calavero.note.bell' },
    { by: 'calavero.tavern_keeper', say: 'Cork? Under each leg? Let me just... oh. Oh, listen to that. Nothing!' },
    { anim: 'cheryl', play: 'nod', ticks: 30 },
    { sfx: 'pickup' },
    { by: 'calavero.tavern_keeper', say: "All right. The rod. It's out of the pier bell. I took the clapper so there'd be one less thing clanging at me. Put it back, would you? Quietly?" },
  ],
  'calavero.ferryman.talk': [
    afterSaved(
      { by: 'calavero.ferryman', say: 'Zzz... smooth crossing, folks... right on time for the six-fifteen... zzz...' },
    ),
    afterChange(
      { by: 'calavero.ferryman_awake', say: "Hm? Oh, I've seen it. Low tide's a bit theatrical today." },
      { by: 'calavero.ferryman_awake', say: "Still, a boat can't sink if there's nothing to sink in. Safest fleet I've ever had. Wake me for the 6:15." },
    ),
    { if: { flag: 'calavero.ferryman_awake' }, then: [
      { by: 'calavero.ferryman_awake', say: "I'm not asleep. I'm early. Capstan's all yours, if you want it. I was only holding it up." },
      { end: true },
    ] },
    { note: 'calavero.note.bell' },
    { by: 'calavero.ferryman', say: 'Zzz... six-fifteen to the mainland... zzz...' },
    { say: 'He is asleep standing up, with one arm round the capstan. I have worked with worse.' },
  ],

  'calavero.bar_stools.look': [
    afterSaved({ say: 'Four stools, all exactly where they were this morning. He has written the date on the wall.' }),
    afterChange(
      { say: 'The floor has tilted and the stools have not. That is good cork.' },
    ),
    { if: { flag: 'calavero.clapper_given' }, then: [
      { say: 'Four stools on four sets of cork, not going anywhere. A nice clean fix.' },
      { end: true },
    ] },
    { note: 'calavero.note.stools' },
    { say: 'There are scrape marks across the flagstones, all heading out to sea. A clock would have cork under it to stop that sort of thing.' },
    // Not on first sight: only once she has seen the marks before, or been told about them.
    { if: { any: [{ flag: 'calavero.stools_noticed' }, { flag: 'calavero.met_tavern_keeper' }] }, then: [
      offerItem('calavero.cork_pads', '(Fit cork pads)', 'calavero.tavern_keeper.pads', { others: [
        { item: 'calavero.felt_mat', text: '(Try felt mat)', say: 'One mat, four stools. Three of them would still be going to sea.' },
      ] }),
    ], else: [{ set: 'calavero.stools_noticed' }] },
  ],
  'calavero.pier_bell.look': [
    afterSaved({ say: 'It has its clapper and it has its bay. I will not ring it. There is a man asleep two feet away, and the whole town behind him.' }),
    afterChange(
      { say: 'I leave it be. There is nobody out there to call in, and nothing for them to come in on.' },
    ),
    { if: { flag: 'calavero.bell_clapper_fitted' }, then: [
      { run: 'calavero.pier_bell.ring' },
    ], else: [
      { if: { item: 'calavero.bell_clapper' }, then: [{ run: 'calavero.pier_bell.fit' }, { end: true }] },
      { note: 'calavero.note.bell' },
      { say: 'A fine bronze bell with no clapper. Somebody wanted a quiet life.' },
    ] },
  ],
  'calavero.pier_bell.fit': [
    { take: 'calavero.bell_clapper' },
    { set: 'calavero.bell_clapper_fitted' },
    { sfx: 'lever_latch' },
    { say: 'It hooks on as if it had only stepped out for a minute. Now it wants ringing.' },
  ],
  'calavero.pier_bell.ring': [
    { anim: 'calavero.city.pier_bell', play: 'bell_swing', async: true },
    { sfx: 'pier_bell' },
    { wait: 40 },
    { if: { flag: 'calavero.ferryman_awake' }, then: [
      { say: 'A good round note. Somewhere up the quay, a tavern-keeper has sat down.' },
      { end: true },
    ] },
    { set: 'calavero.ferryman_awake' },
    // The flag would put him on the patio at once, so he is held here until he has walked off.
    { npc: 'calavero.ferryman', patch: { ...at(63, 65), facing: 'right' } },
    { by: 'calavero.ferryman_awake', say: 'All aboard for the... hm? What time is it?' },
    { by: 'calavero.ferryman_awake', say: 'Too early for the 6:15. Nobody ever rings for the 5:40.' },
    { walk: 'calavero.ferryman', to: tile(63, 56), speed: 1.5 },
    { npc: 'calavero.ferryman', patch: { ...at(25, 55), facing: 'down' } },
    { noteDone: 'calavero.note.bell' },
    { sfx: 'puzzle_solve' },
    { say: 'He has gone off toward the tavern with his eyes half shut. That leaves one capstan, unattended.' },
  ],
  'calavero.harbor_capstan.look': [
    afterSaved({ say: 'The pointer says MOORED. I believe that means the town.' }),
    afterChange(
      { say: 'The pointer has gone past DISENGAGED to DRY DOCK. I did not know it had a DRY DOCK. I am learning a lot today.' },
    ),
    { if: { flag: 'calavero.harbor_capstan_pulled' }, then: [
      { say: 'Pulled round to DISENGAGED and locked there. Under the pier, something enormous has stopped leaning on the brakes.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.ferryman_awake' }, then: [
      { run: 'calavero.harbor_capstan.pull' },
      { end: true },
    ] },
    { note: 'calavero.note.bell' },
    { say: "Painted charming harbor-blue over three inches of marine-grade cast bronze. Nobody builds a mooring cleat with a vernier clutch unless they're parking a submarine. Or a peninsula." },
  ],
  'calavero.harbor_capstan.pull': [
    { set: 'calavero.harbor_capstan_pulled' },
    { anim: 'cheryl', play: 'hands_on_hips', ticks: 20 },
    { anim: 'calavero.city.harbor_capstan', play: 'capstan_turn', async: true },
    { sfx: 'capstan_turn' },
    { shake: 0.2, ticks: 24 },
    { wait: 30 },
    { run: 'selenostat.act2.check_ballast' },
    { if: { flag: 'selenostat.act2_ballast_ready' }, then: [
      { say: 'Half a turn, and the clutch lets go with a thud I feel in both knees. With the weight already on its pan, that is BALLAST.' },
    ], else: [
      { note: 'selenostat.note.ballast' },
      { say: 'Half a turn, and the clutch lets go with a thud I feel in both knees. The pointer says DISENGAGED. Whatever it was holding back still wants balancing.' },
    ] },
  ],
  'calavero.sign_quay.read': [
    afterSaved(
      { say: "NORTH, UP THE STAIRS: CLOCKMAKER'S LANE. EAST: TAVERN, TIDE-PIER AND SOUTH STEPS." },
      { say: 'All present and correct, including the harbor.' },
    ),
    afterChange(
      { say: "NORTH, UP THE STAIRS: CLOCKMAKER'S LANE. EAST: TAVERN, TIDE-PIER AND SOUTH STEPS." },
      { say: 'The South Steps have come down in the world. The seawall steps, east of the tavern, now go all the way to the sea-bed. Nobody has made an arrow for that.' },
    ),
    { say: "NORTH, UP THE STAIRS: CLOCKMAKER'S LANE. EAST: TAVERN, TIDE-PIER AND SOUTH STEPS." },
    { say: 'Somebody has scratched a small fish under EAST. It looks doubtful.' },
  ],
  'calavero.bella_fortuna.look': [
    { say: "The 'Bella Fortuna,' resting gracefully at forty-five degrees in wet kelp. On the bright side, nobody has to pay mooring fees in the mud." },
  ],
  'calavero.grounded_skiff.look': [
    { say: 'Lying on its side with its oars folded. I have had vacations like that. Not this one.' },
  ],
  'calavero.tackle_box.look': [
    { say: 'One brass tackle-box, green all over. Inside: eleven hooks, a sandwich from another decade, and a spare spool of twine.' },
  ],
  'calavero.seawall_steps.look': [
    afterSaved({ say: 'The steps go down under the water, as if they had never been anywhere else. I know what is at the bottom, and it can stay there.' }),
    { say: 'The steps carry on down under the water, neat as you like. Somebody expected to use them.' },
  ],
  'calavero.fish_crates.look': [
    afterSaved({ say: 'Three bream, on ice, looking put out. It has been a long day for everybody.' }),
    afterChange(
      { say: 'Still empty. The bream left with the water, and I cannot say I blame them.' },
    ),
    { say: 'Empty. The bream are holding out for anise.' },
  ],
};
