// R03 Mosaic Sun-Dial Plaza: docs/ACT-1.md sections 4.3, 7, 9.4 and 9.5.
// The named speaker calavero.bellini_named lives in ../shared.js.
import { passerby } from '../passersby.js';
import { BEFORE_CHANGE, BY_DAY, SEEKS_VIEW, afterChange, afterSaved, at, tile, walker, offerItem } from '../shared.js';

export const entities = [
  {
    // No sprite: the medallion is the middle of the plaza_mosaic tile art.
    id: 'calavero.city.quartz_medallion', when: BEFORE_CHANGE, name: 'Quartz medallion',
    x: 1256, y: 632, solid: false, reach: [[1256, 664]],
    interact: 'calavero.quartz_medallion.look',
  },
  {
    // Overhead, so only its west edge can be examined. The ground beneath stays clickable.
    id: 'calavero.city.plaza_awning', name: 'Awning', when: { not: { flag: 'calavero.awning_retracted' } },
    x: 1256, y: 558, footprint: [1184, 544, 16, 16], hitRect: [1184, 536, 16, 24],
    solid: false, high: true, reach: [[1176, 552]], sprite: 'plaza_awning',
    interact: 'calavero.plaza_awning.look',
  },
  {
    id: 'calavero.city.awning_crank', name: 'Awning crank',
    x: 1352, y: 552, hitRect: [1342, 526, 22, 26], solid: true,
    reach: [[1368, 552], [1352, 536], [1336, 552]], sprite: 'awning_crank',
    interact: 'calavero.awning_crank.look',
    use: { 'calavero.meridian_envelope': 'calavero.awning_crank.envelope' },
    useAny: 'calavero.awning_crank.look', // Bellini answers for it, and may be shown the covenant
  },
  {
    id: 'calavero.city.cafe_table_a', name: 'Cafe table',
    x: 1384, y: 616, solid: true, sprite: 'cafe_table_a',
    interact: 'calavero.cafe_table.look',
  },
  {
    id: 'calavero.city.cafe_table_b', name: 'Cafe table',
    x: 1416, y: 664, solid: true, sprite: 'cafe_table_b',
    interact: 'calavero.cafe_table.look',
  },
  {
    // Bolted immediately south of the awning crank so the seated tourist sits directly in its sweep.
    id: 'calavero.city.tourist_bench', name: 'Bench',
    x: 1360, y: 568, footprint: [1360, 560, 16, 16], hitRect: [1360, 554, 16, 20],
    reach: [[1368, 584], [1384, 568], [1368, 552]],
    solid: true, sprite: 'tourist_bench',
    spriteStates: [{
      when: { any: [{ flag: 'calavero.tourist_moved' }, { phase: 'changed' }, { phase: 'saved' }] },
      footprint: [1344, 560, 32, 16], hitRect: [1344, 554, 32, 20],
      reach: [[1352, 584], [1368, 584], [1384, 568], [1336, 568], [1368, 552]],
    }],
    interact: 'calavero.tourist_bench.look',
  },
  {
    id: 'calavero.city.wax_kiosk', name: 'Polish kiosk',
    x: 1112, y: 584, solid: true, reach: [[1112, 600], [1128, 584]], sprite: 'wax_kiosk',
    interact: 'calavero.wax_kiosk.look',
  },
  {
    // No sprite: the rail is the east parapet tile.
    id: 'calavero.city.plaza_rail', name: 'Sea rail', verb: 'Look over',
    x: 1480, y: 632, solid: true, reach: [[1464, 632]],
    interact: 'calavero.plaza_rail.look',
  },
  {
    id: 'calavero.city.stroller_couple', when: BY_DAY, x: 1128, y: 552, facing: 'right', sprite: 'walker_couple',
    ...passerby('stroller_couple'),
    routine: [
      { wait: 150 },
      { to: [1400, 552], speed: 0.5 }, { wait: 180 },
      { to: [1432, 696], speed: 0.5 }, { face: 'right' }, { wait: 300 },
      { to: [1352, 728], speed: 0.5 }, { wait: 120 },
      { to: [1176, 712], speed: 0.5 }, { wait: 210 },
      { to: [1128, 552], speed: 0.5 }, { wait: 90 },
    ],
  },
  walker('cafe_priest', 'walker_priest', [[83, 44], [86, 42], [88, 38], [85, 36]], { pause: 136 }),
  { id: 'calavero.city.cafe_chair_north', sprite: 'cafe_chair', ...at(85, 38), solid: true },
  { id: 'calavero.city.cafe_chair_south', sprite: 'cafe_chair', ...at(87, 41), solid: true },
  // Its pole rises just behind table B, so the canopy shades the table without hiding it.
  { id: 'calavero.city.cafe_parasol', sprite: 'striped_parasol', x: 1416, y: 650, footprint: [1408, 640, 16, 16], solid: true },
  { id: 'calavero.city.plaza_flowers', sprite: 'flower_planter', ...at(72, 44), solid: true },
];

export const changedEntities = [
  {
    // The raised block is three tiles square. The middle of its west side is the P4 door in
    // rooms/city.js, so this covers the other two columns and the corners below the rest.
    id: 'calavero.city.mosaic_plinth', name: 'Raised plinth',
    x: 1264, y: 632, footprint: [1248, 608, 32, 48], solid: true,
    // The last two are at the corners either side of the hatch. She comes up P4 beside the southern one.
    reach: [tile(78, 41), tile(80, 39), tile(78, 37), tile(77, 41), tile(77, 37)], sprite: 'quartz_medallion',
    interact: 'calavero.mosaic_plinth.look',
    use: { 'calavero.repaired_prism': 'calavero.mosaic_plinth.install' },
    useAny: 'calavero.mosaic_plinth.look',
  },
  { id: 'calavero.city.mosaic_plinth_corner_north', ...at(77, 38), solid: true },
  { id: 'calavero.city.mosaic_plinth_corner_south', ...at(77, 40), solid: true },
  {
    // No sprite: the rubble is in the tiles.
    id: 'calavero.city.cracked_steps', name: 'Broken steps',
    x: 1312, y: 776, footprint: [1248, 768, 128, 16], solid: true,
    reach: [tile(79, 47), tile(81, 47), tile(84, 47), tile(79, 49), tile(84, 49)],
    interact: 'calavero.cracked_steps.look',
  },
];

export const triggers = [];

// An NPC's registry name labels the dialog box. The prompt needs a shorter one, which only
// a sprite state can give it, so this one always applies.
const ALWAYS = { all: [] };

export const npcs = {
  'calavero.bellini': {
    name: 'The Municipal Inspector', portrait: 'bellini', voice: 'bellini',
    room: 'calavero.city', x: 1304, y: 584, facing: 'down', solid: true, sprite: 'npc_bellini',
    spriteStates: [
      // On the saved night he explains it all to the tourist, in the middle of the square.
      {
        when: { phase: 'saved' }, name: 'Bellini', ...at(50, 35), facing: 'right',
        routine: [{ face: 'right' }, { wait: 210 }, { face: 'down' }, { wait: 40 }],
      },
      // After the Change he guards the stairs down to the East Footbridge, until he is shown
      // the exemption and takes up lampposts.
      {
        when: { all: [{ phase: 'changed' }, { flag: 'calavero.bellini_outsmarted' }] },
        name: 'Bellini', ...at(57, 38), facing: 'up', routine: [{ face: 'up' }, { wait: 600 }],
      },
      { when: { phase: 'changed' }, name: 'Bellini', ...at(57, 38), facing: 'right' },
      { when: { flag: 'calavero.bellini_named' }, name: 'Bellini' },
      { when: ALWAYS, name: 'Inspector' },
    ],
    interact: 'calavero.bellini.talk',
    use: {
      'calavero.sunlight_covenant': 'calavero.bellini.covenant',
      'calavero.safety_exemption': 'calavero.bellini.exemption',
      'calavero.meridian_envelope': 'calavero.bellini.envelope',
    },
    useAny: 'calavero.bellini.talk',
    routine: [{ face: 'down' }, { wait: 170 }, { face: 'left' }, { wait: 60 }, { face: 'down' }, { wait: 90 }],
  },
  'calavero.waiter': {
    name: 'Overheated Cafe Waiter', portrait: 'waiter', voice: 'waiter',
    room: 'calavero.city', x: 1400, y: 584, facing: 'left', solid: true, sprite: 'npc_waiter',
    spriteStates: [{ when: ALWAYS, name: 'Waiter' }],
    interact: 'calavero.waiter.talk', useAny: 'calavero.waiter.talk',
    routine: [{ wait: 190 }, { face: 'up' }, { wait: 50 }, { face: 'left' }],
  },
  'calavero.tile_polisher': {
    name: 'Sweaty Tile-Polisher', portrait: 'tile_polisher', voice: 'tile_polisher',
    room: 'calavero.city', x: 1208, y: 680, facing: 'up', solid: true, sprite: 'npc_tile_polisher',
    spriteStates: [{ when: ALWAYS, name: 'Tile-Polisher' }],
    interact: 'calavero.tile_polisher.talk', useAny: 'calavero.tile_polisher.talk',
    routine: [{ wait: 230 }, { face: 'left' }, { wait: 30 }, { face: 'up' }],
  },
  'calavero.tourist': {
    name: 'Sunburnt Tourist', portrait: 'tourist', voice: 'tourist',
    room: 'calavero.city', x: 1355, y: 569, footprint: [1344, 560, 16, 16], hitRect: [1347, 549, 13, 24], facing: 'down', solid: true, sprite: 'npc_tourist',
    spriteStates: [
      {
        when: { phase: 'saved' }, name: 'Tourist', ...at(52, 35), footprint: null, hitRect: null, facing: 'left',
        routine: [{ face: 'left' }, { wait: 240 }, { face: 'up' }, { wait: 50 }],
      },
      {
        when: { any: [{ flag: 'calavero.tourist_moved' }, { phase: 'changed' }] },
        name: 'Tourist', ...at(45, 8), footprint: null, hitRect: null, facing: 'down',
      },
      { when: ALWAYS, name: 'Tourist' },
    ],
    interact: 'calavero.tourist.talk', use: { 'calavero.photo_map': 'calavero.tourist.give_map' },
    routine: [{ wait: 160 }, { face: 'left' }, { wait: 90 }, { face: 'down' }],
  },
};

export const items = {};

/** His first words to her after the Change, whether she talks to him or leads with the stamp. */
const outrage = [
  { set: 'calavero.bellini_blamed_her' },
  { by: 'calavero.bellini_named', say: 'YOU! Twelve feet of harbor, gone! My plaza, on a pedestal! I turn my back for one coffee!' },
  { anim: 'cheryl', play: 'hands_on_hips', ticks: 30 },
];

export const scripts = {
  'calavero.bellini.talk': [
    afterSaved(
      { by: 'calavero.bellini_named', say: 'As you can see, citizens, my municipal tide-flushing protocol concluded right on time! Purely routine! Calavero retains its Historic Coastal Pearl rating!' },
      { face: 'calavero.bellini', dir: 'down' },
      { wait: 24 },
      { by: 'calavero.bellini_named', say: 'Every drop back in place, precisely as I scheduled it. I have issued myself a commendation.' },
      { by: 'calavero.bellini_named', say: 'Good evening, madam! Do enjoy it. And mind the curb.' },
    ),
    { if: { phase: 'changed' }, then: [
      { run: 'calavero.bellini.after_change' },
      { end: true },
    ] },
    { if: { flag: 'calavero.awning_retracted' }, then: [
      { by: 'calavero.bellini_named', say: 'I am still watching you, madam. Nobody brings a century of zoning law on vacation by accident.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.bellini_named' }, then: [
      { run: 'calavero.awning.lead' },
      { by: 'calavero.bellini_named', say: 'I see you looking at that crank, madam. The crank sees you too. An older bylaw, or nothing!' },
      offerItem('calavero.sunlight_covenant', '(Show sunlight covenant)', 'calavero.bellini.covenant', { others: [
        { item: 'calavero.safety_exemption', text: '(Show exemption stamp)', run: 'calavero.bellini.exemption' },
        { item: 'calavero.photo_map', text: '(Show photo map)', by: 'calavero.bellini_named', say: 'That is a map, madam. With floor wax on it. A bylaw does not award itself three stars!' },
        { item: 'calavero.cork_pads', text: '(Show cork pads)', by: 'calavero.bellini_named', say: 'Cork is not a statute, madam! Though I will say it is very evenly cut. Put it away!' },
      ] }),
    ], else: [
      { run: 'calavero.bellini.introduce' },
    ] },
  ],
  'calavero.bellini.introduce': [
    { set: 'calavero.bellini_named' },
    { run: 'calavero.awning.lead' },
    { by: 'calavero.bellini', say: 'Halt! Step back from the municipal awning crank, madam!' },
    { by: 'calavero.bellini_named', say: 'Inspector Corrado Bellini, Senior Office of Heritage and Civic Order! That canopy is protected under the Summer Comfort Ordinance.' },
    { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
    { by: 'calavero.bellini_named', say: 'We cannot have sunstroke. We have a rating. Nothing short of an older bylaw moves that canopy!' },
  ],
  // PZL-201. The Covenant is only shown, never handed over.
  'calavero.bellini.covenant': [
    afterSaved({ run: 'calavero.bellini.talk' }),
    { if: { any: [{ phase: 'changed' }, { flag: 'calavero.awning_retracted' }] }, then: [
      { by: 'calavero.bellini_named', say: 'Yes, madam, Section 4-B. I have read it. I have read it several times, in the dark.' },
      { end: true, success: false },
    ] },
    { if: { not: { flag: 'calavero.bellini_named' } }, then: [{ run: 'calavero.bellini.introduce' }] },
    { if: { not: { flag: 'calavero.tourist_moved' } }, then: [
      { note: 'calavero.note.tourist' },
      { by: 'calavero.bellini_named', say: 'Wave whatever you please, madam. That crank swings straight through a seated visitor, and I will not have one bruised before the season ends.' },
      { set: 'calavero.view_wanted' },
      { if: SEEKS_VIEW, then: [
        { by: 'calavero.bellini_named', say: 'My own tile-polisher, right there on the edge of the mosaic, tells people daily to go and admire some other view. Does anybody listen? No!' },
      ] },
      { end: true, success: false },
    ] },
    { anim: 'cheryl', play: 'hold_up', ticks: 40 },
    { by: 'calavero.bellini_named', say: '...What is that? Wait. Municipal Charter of 1866, Section 4-B?!' },
    { by: 'calavero.bellini_named', say: "'No civic canopy shall obstruct the central quartz compass between noon and moonset, penalty fifty lire and public censure.' Public CENSURE?!" },
    { by: 'calavero.bellini_named', say: 'Nobody reads Section 4-B! I am the Senior Office of Heritage, and I stopped at Section 3!' },
    { anim: 'cheryl', play: 'nod', ticks: 30 },
    { by: 'calavero.bellini_named', say: '...Fine! Waiter! Crank it back! And somebody find me fifty lire!' },
    { face: 'calavero.waiter', dir: 'left' },
    { anim: 'calavero.city.awning_crank', play: 'crank_turn', async: true },
    { sfx: 'awning_retract' },
    { wait: 50 },
    { set: 'calavero.awning_retracted' },
    { noteDone: 'calavero.note.awning' },
    { sfx: 'puzzle_solve' },
    // She aimed the mirror herself, so she sees the sun find it. The renderer times the light from this animation.
    { if: { control: 'selenostat.mirror_a', equals: 'aux' }, then: [
      { wait: 20 },
      { anim: 'selenostat.u03.mirror_a', play: 'beam_drop', async: true },
      { cutaway: { room: 'selenostat.u03', x: 228, y: 88 } },
      { wait: 32 },
      { sfx: 'weight_clunk' },
      { run: 'selenostat.act2.check_aux_power' },
      { wait: 50 },
      { cutaway: null },
    ] },
    { by: 'calavero.waiter', say: 'Nineteen summers I have waited to turn that handle, signora. Nineteen! Your coffee is free until I die.' },
    { if: { flag: 'selenostat.act2_aux_power_on' }, then: [
      { say: 'Sunlight in at the quartz, AUX POWER at the bottom. And not one person at these tables has looked down.' },
    ], else: [
      { note: 'selenostat.note.aux_power' },
      { say: 'Sunlight hits the quartz and goes straight down it like water. There ought to be a mirror at the bottom to catch that.' },
    ] },
    { by: 'calavero.bellini_named', say: 'I am watching you, madam! Anyone who carries century-old zoning statutes on vacation is up to something!' },
  ],
  'calavero.bellini.envelope': [
    { if: { any: [{ not: { phase: 'normal' } }, { flag: 'calavero.awning_retracted' }] }, then: [
      { run: 'calavero.bellini.talk' },
      { end: true, success: false },
    ] },
    { if: { not: { flag: 'calavero.bellini_named' } }, then: [{ run: 'calavero.bellini.introduce' }] },
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { by: 'calavero.bellini_named', say: '1866, I grant you. But that is an envelope, madam. A bylaw is filed, stamped and indexed. It does not come with a flap.' },
    { end: true, success: false },
  ],
  // PZL-302. The seal is only shown, never handed over. To him it is a bylaw about drains, and he
  // never wonders what she wants with the spanner.
  'calavero.bellini.exemption': [
    afterSaved({ run: 'calavero.bellini.talk' }),
    { if: { not: { phase: 'changed' } }, then: [
      { if: { not: { flag: 'calavero.bellini_named' } }, then: [{ run: 'calavero.bellini.introduce' }] },
      { by: 'calavero.bellini_named', say: 'A safety exemption? There is no emergency in Calavero, madam. I would have issued the form.' },
      { end: true, success: false },
    ] },
    { if: { flag: 'calavero.bellini_outsmarted' }, then: [
      { run: 'calavero.bellini.lamppost' },
      { end: true, success: false },
    ] },
    { if: { flag: 'calavero.bellini_blamed_her' }, then: [
      { by: 'calavero.bellini_named', say: 'Aha! The zoning menace returns! I confiscated this heavy bronze spanner right off the cistern grate, and I am NOT releasing municipal evidence!' },
    ], else: [
      ...outrage,
      { by: 'calavero.bellini_named', say: 'This is tampering with civic masonry, madam! I have a bronze spanner off the cistern grate, and I am NOT releasing municipal evidence!' },
    ] },
    { run: 'calavero.bellini.stand_aside' },
  ],
  // From the stamp onward. His talk offers it when he has just finished complaining about the spanner.
  'calavero.bellini.stand_aside': [
    { anim: 'cheryl', play: 'hold_up', ticks: 36 },
    { by: 'calavero.bellini_named', say: "...Clause Twelve-G. 'Emergency structural maintenance by qualified persons.' ...Ah. That is only how they wrote 'routine drain clearance' in 1866." },
    { by: 'calavero.bellini_named', say: 'The bylaw is perfectly clear, madam. For drains, the inspector stands aside, and sets down any drain tools on the cobbles. Neatly.' },
    { anim: 'cheryl', play: 'nod', ticks: 30 },
    { face: 'calavero.bellini', dir: 'up' },
    { sfx: 'weight_clunk' },
    { set: 'calavero.bellini_outsmarted' },
    { wait: 20 },
    { by: 'calavero.bellini_named', mood: 'lamppost', say: 'And while I am standing aside... my goodness! What a remarkably interesting lamppost! I shall examine it closely until I have thoroughly assessed it!' },
    { by: 'calavero.bellini_named', mood: 'lamppost', say: 'Do carry on with your drain, madam. Lampposts are a matter for the Senior Office.' },
  ],
  'calavero.bellini.lamppost': [
    { if: { flag: 'calavero.spanner_taken' }, then: [
      { by: 'calavero.bellini_named', mood: 'lamppost', say: 'Ahem! Still assessing, madam. Cast iron. Upright. One lamp. I have three pages already. Drains, I leave to the drain people.' },
    ], else: [
      { by: 'calavero.bellini_named', mood: 'lamppost', say: 'Ahem! I am VERY busy with this lamppost, madam. Drain tools are on the cobbles, by your left foot, exactly where Clause Twelve-G puts them.' },
    ] },
  ],
  'calavero.bellini.after_change': [
    { if: { any: [{ flag: 'calavero.bellini_outsmarted' }, { flag: 'calavero.spanner_taken' }] }, then: [
      { run: 'calavero.bellini.lamppost' },
    ], else: [
      { run: 'calavero.bellini.on_guard' },
    ] },
  ],
  'calavero.bellini.on_guard': [
    { if: { flag: 'calavero.bellini_blamed_her' }, then: [
      { by: 'calavero.bellini_named', say: "The footbridge stays shut. Take Clockmaker's Stairs, like everybody else, and hold the rail." },
      { by: 'calavero.bellini_named', say: 'And the spanner stays confiscated! Only a person with a stamped exemption can claim evidence, madam. The last one was in 1866.' },
    ], else: [
      ...outrage,
      { by: 'calavero.bellini_named', say: 'This is tampering with civic masonry, madam! And that is an Unauthorized Fog! I have written six tickets and I cannot find anybody to hand them to!' },
      { by: 'calavero.bellini_named', say: 'I have closed the footbridge. I have confiscated a bronze spanner off the cistern grate. I am in complete control of the situation.' },
    ] },
    offerItem('calavero.safety_exemption', '(Show exemption stamp)', 'calavero.bellini.stand_aside', { others: [
      {
        item: 'calavero.sunlight_covenant', text: '(Show sunlight covenant)', run: 'calavero.bellini.covenant',
        unless: { flag: 'calavero.awning_retracted' }, // he has read it by then
      },
    ] }),
  ],
  // He gets there first, whoever reaches for it, until Section 4-B.
  'calavero.awning_crank.look': [
    afterSaved({ say: 'Wound back to the stop, with a ribbon tied round the handle. The waiter does not mean it to be wound out again.' }),
    afterChange({ say: 'Wound all the way back, with frost on the handle. Nobody has asked for shade.' }),
    { if: { flag: 'calavero.awning_retracted' }, then: [
      { say: 'Wound all the way back, and the handle still warm. The waiter has kissed it.' },
      { end: true },
    ] },
    { run: 'calavero.bellini.talk' },
  ],
  'calavero.awning_crank.envelope': [
    { if: { any: [{ not: { phase: 'normal' } }, { flag: 'calavero.awning_retracted' }] }, then: [
      { run: 'calavero.awning_crank.look' },
      { end: true, success: false },
    ] },
    { if: { not: { flag: 'calavero.bellini_named' } }, then: [{ run: 'calavero.bellini.introduce' }] },
    { say: 'There is nowhere on a cafe crank to post an envelope, not even one from 1866. It is the inspector who needs moving, and he wants a bylaw.' },
    { end: true, success: false },
  ],
  'calavero.waiter.talk': [
    afterSaved(
      { by: 'calavero.waiter', say: 'Best patio weather of the decade! Starlight, espresso, and not a single municipal citation in sight.' },
    ),
    afterChange(
      { by: 'calavero.waiter', say: 'Oh, bless the breeze! Who needs shade in this marvelous frost?' },
      { by: 'calavero.waiter', say: 'I have served nine hot chocolates and not one citation. He has gone to guard a bridge!' },
    ),
    { if: { flag: 'calavero.awning_retracted' }, then: [
      { by: 'calavero.waiter', say: 'Sun on the cups, and the inspector gone pale! I may put your picture over the coffee machine.' },
      { end: true },
    ] },
    { run: 'calavero.awning.lead' },
    { by: 'calavero.waiter', say: 'Touch that crank and he fines me half my tips! Only an older bylaw could budge that man, and who reads those?' },
  ],
  'calavero.tile_polisher.talk': [
    afterSaved(
      { say: 'He is patting the compass tiles, one at a time, as if they had been away.' },
      { by: 'calavero.tile_polisher', say: 'Back where they belong. Dead level. My wax finally took.' },
    ),
    afterChange(
      { note: 'calavero.note.plinth' },
      { by: 'calavero.tile_polisher', say: 'Three feet! They have put my compass on a shelf! Now I need a stepladder to buff North-Northeast!' },
      { by: 'calavero.tile_polisher', say: 'And the middle glass has cracked in its brass. I never leaned on it. Write that down, somebody.' },
    ),
    { if: { flag: 'calavero.awning_retracted' }, then: [
      { by: 'calavero.tile_polisher', say: 'Sun! On my glaze! Stand back, signora, it is about to be very beautiful.' },
      { end: true },
    ] },
    { by: 'calavero.tile_polisher', say: "That awning ruins my glaze cure! No sun, no shine. And my wax tin keeps wandering off. Aggressive dew, that's what it is." },
    { if: { flag: 'calavero.photo_map_given' }, then: [
      { if: { not: { flag: 'calavero.tourist_moved' } }, then: [
        { by: 'calavero.tile_polisher', say: 'Did you give that map to the pink one on the bench? Three stars, I drew. Four if they go today.' },
      ] },
      { end: true },
    ] },
    { set: 'calavero.photo_map_given' },
    { give: 'calavero.photo_map' },
    { note: 'calavero.note.tourist' },
    { sfx: 'pickup' },
    { by: 'calavero.tile_polisher', say: 'And that tourist has had sandals on my north-east border since Monday. Here: the best sea view in town, marked on a map. It is up many stairs. Pass it on.' },
  ],
  'calavero.tourist.talk': [
    afterSaved(
      { by: 'calavero.tourist', say: 'Did you SEE that?! The fog vanished, the tiles sank flush, AND they refilled the entire ocean on cue!' },
      { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
      { by: 'calavero.tourist', say: 'Best municipal dinner-theater in Europe! Five stars! I never even got the dinner!' },
    ),
    afterChange(
      { by: 'calavero.tourist', say: "FIVE STARS! Look at it! The traditional Emptying of the Bay! My guidebook didn't even mention it!" },
      { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
      { by: 'calavero.tourist', say: 'And somebody told me nothing ever happens here. How long do they usually leave it out for?' },
    ),
    { if: { flag: 'calavero.tourist_moved' }, then: [
      { by: 'calavero.tourist', say: 'You were right! Best view in town! I have taken ninety pictures and my thumb is only in some of them!' },
      { end: true },
    ] },
    { if: { flag: 'calavero.met_tourist' }, then: [
      { by: 'calavero.tourist', say: 'Still waiting for the Sidewalk Hum. Is there a better view from somewhere?' },
      { set: 'calavero.view_wanted' },
      { if: SEEKS_VIEW, then: [
        { by: 'calavero.tourist', say: "That man polishing the edge of the mosaic keeps pointing uphill and sighing at my sandals. I think it's a folk dance!" },
      ] },
      offerItem('calavero.photo_map', '(Show photo map)', 'calavero.tourist.give_map', { others: [
        { item: 'calavero.cork_pads', text: '(Show cork pads)', by: 'calavero.tourist', say: "Souvenir coasters! Are they handmade? Oh, they're yours. You people have such lovely things." },
        { item: 'calavero.sunlight_covenant', text: '(Show sunlight covenant)', by: 'calavero.tourist', say: "Is that the menu? 1866! I don't see any prices. That's how you know it's good!" },
        { item: 'calavero.oil_can', text: '(Show oil can)', by: 'calavero.tourist', say: 'Is that local? I already have some on. It says factor two, but the ferryman swears by it!' },
        { item: 'calavero.felt_mat', text: '(Show felt mat)', by: 'calavero.tourist', say: 'A picnic! No? I thought it was going to be a picnic.' },
      ] }),
    ], else: [
      { run: 'calavero.tourist.introduce' },
    ] },
  ],
  'calavero.tourist.introduce': [
    { if: { not: { flag: 'calavero.met_tourist' } }, then: [
      { set: 'calavero.met_tourist' },
      { by: 'calavero.tourist', say: "Excuse me, when does the famous Sidewalk Hum start? My guidebook doesn't list hours!" },
      { anim: 'cheryl', play: 'nod', ticks: 30 },
      { by: 'calavero.tourist', say: 'Wonderful. So authentic!' },
    ] },
  ],
  // Out of sight along the north side of the plaza, then straight to the overlook. The last
  // patch matches the tourist's sprite state, so a save made at any time agrees with it.
  'calavero.tourist.give_map': [
    { run: 'calavero.tourist.introduce' },
    { take: 'calavero.photo_map' },
    { sfx: 'pickup' },
    { by: 'calavero.tourist', say: "Three stars! And it's upside down, so it must be a local secret!" },
    { by: 'calavero.tourist', say: 'Up all those steps? To the very top? Oh, I have been sitting on the wrong bench all week!' },
    { walk: 'calavero.tourist', to: tile(67, 33), speed: 2.5 },
    { set: 'calavero.tourist_moved' },
    { npc: 'calavero.tourist', patch: { ...at(45, 8), facing: 'down' } },
    { noteDone: 'calavero.note.tourist' },
    { sfx: 'puzzle_solve' },
    { say: 'The bench is free, and so is everything the crank might have swung through.' },
  ],
  // PZL-301, beam A: out with the cracked prism, over to Aldo, back in with the mended one.
  'calavero.mosaic_plinth.look': [
    { if: { flag: 'calavero.beam_a_locked' }, then: [
      { say: 'The mended prism sits true in its cradle, and a cyan beam goes straight down through the plinth. Very handsome, for a zoning violation.' },
      { end: true },
    ] },
    { if: { item: 'calavero.repaired_prism' }, then: [
      { run: 'calavero.mosaic_plinth.install' },
      { end: true },
    ] },
    { if: { flag: 'calavero.cracked_prism_taken' }, then: [
      { say: "The brass cradle is empty. It wants its prism back in one piece, and Aldo's lathe is the place for that." },
      { end: true },
    ] },
    { note: 'calavero.note.plinth' },
    { say: 'The town square has grown a three-foot pedestal and split the harbor stairs in half. Somewhere, a zoning board is fainting in unison.' },
    { say: 'The quartz in the middle has cracked in its brass mount. And there is a hatch in the west face, standing open, with cold air coming out.' },
    { set: 'calavero.cracked_prism_taken' },
    { give: 'calavero.cracked_prism' },
    { sfx: 'pickup' },
    { say: "The quartz prism carrier sheared clean in two when the plinth went up. I lift it out of its brass cradle. Aldo still has his great-grandfather's lathe." },
  ],
  'calavero.mosaic_plinth.install': [
    { take: 'calavero.repaired_prism' },
    { set: 'calavero.beam_a_locked' },
    { noteDone: 'calavero.note.plinth' },
    { sfx: 'beam_lock' },
    { wait: 22 },
    { sfx: 'puzzle_solve' },
    { say: 'It drops into the cradle with a click I would like to hear again. Moonlight goes in at the top and comes out as one hard cyan line, straight down.' },
    { run: 'calavero.act3.check_optical' },
  ],
  'calavero.cracked_steps.look': [
    { note: 'calavero.note.seabed' },
    { say: "The plaza went up and the harbor stairs stayed where they were. That leaves a heap of marble, a long drop, and Clockmaker's Stairs." },
  ],

  'calavero.quartz_medallion.look': [
    afterSaved({ say: 'Dead level, and not a hair between the tiles. You would never know. Nobody does.' }),
    { set: 'calavero.lens_seen' },
    { if: { flag: 'calavero.awning_retracted' }, then: [
      { say: 'The sun goes in at the top and does not come out again. Whatever is under there is getting its first daylight in years.' },
      { end: true },
    ] },
    { say: "Cobalt glaze, gold leaf, and... wait. Those center wedges aren't marble, they're optical-grade ground quartz. Somebody put a telescope lens in the sidewalk and charged the town for a patio." },
  ],
  'calavero.plaza_awning.look': [
    { say: 'Striped canvas, nine paces wide, parked squarely over a sun-dial. I seem to be the only one who finds that odd.' },
  ],
  'calavero.cafe_table.look': [
    afterSaved({ say: 'An espresso with no rings in it whatever. I look for some time. It is a beautiful thing.' }),
    afterChange(
      { say: 'The rings in the espresso have stopped. The saucer has a skin of frost.' },
    ),
    { say: 'The espresso has rings in it. So has the saucer.' },
  ],
  'calavero.tourist_bench.look': [
    afterSaved({ say: 'Empty, dry and quite still. There is a guidebook on it, with FIVE STARS written across the whole of page nine.' }),
    afterChange({ say: 'Cold dew on every slat. Nobody is going to fight me for it.' }),
    { if: { flag: 'calavero.tourist_moved' }, then: [
      { say: 'Empty, apart from a ring of sunscreen. The crank can swing as it likes.' },
      { end: true },
    ] },
    { say: 'Bolted down, right where the awning crank would swing. Somebody did not check clearances.' },
  ],
  'calavero.wax_kiosk.look': [
    afterSaved({ say: 'The tin is sitting exactly where he put it. He has drawn a chalk ring round it, to be sure.' }),
    afterChange(
      { say: 'The polish tin has made it across the counter and fallen off. I suppose it knew something.' },
    ),
    { say: 'A tin of brass polish is crossing the counter on its own. It has nearly made it.' },
  ],
  // Aimed low, so that the dialog box does not cover the pier head.
  'calavero.plaza_rail.look': [
    afterSaved(
      { camera: [1024, 1040], ticks: 60 },
      { say: 'One timber pier, with its feet in the water. The boats are all the right way up, and there is a Moon to every one of them.', ticks: 90 },
      { camera: null, ticks: 60 },
    ),
    afterChange(
      { camera: [1130, 1040], ticks: 60 },
      { say: "The timber pier is standing in nothing at all, and the boats have lain down round it. There's a bronze arch in the seawall that was not there at lunch.", ticks: 90 },
      { camera: null, ticks: 60 },
    ),
    { camera: [1024, 1040], ticks: 60 },
    { if: { flag: 'calavero.ferryman_awake' }, then: [
      { say: 'One timber pier, three boats, and some machinery with nobody left to hold it up.', ticks: 90 },
    ], else: [
      { say: 'One timber pier, three boats, and a man asleep against the machinery.', ticks: 90 },
    ] },
    { camera: null, ticks: 60 },
  ],
};

export const notes = {};
