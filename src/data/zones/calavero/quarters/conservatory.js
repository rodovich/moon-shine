// R06 The Glass Conservatory, PZL-102 and P5. docs/ACT-1.md sections 4.6, 7 and 9.2.
import { passerby } from '../passersby.js';
import { afterChange, afterSaved, at, promptName, tile, walker } from '../shared.js';

export const entities = [
  // The glass roof, over the solid iron frame of rows 8 to 10. `y` is its base.
  { id: 'calavero.city.conservatory_dome', sprite: 'conservatory_dome', x: 240, y: 175, solid: false },
  {
    id: 'calavero.city.skylight_crank', name: 'Skylight crank', verb: 'Turn', sprite: 'skylight_crank',
    x: 184, y: 204, footprint: [176, 192, 16, 16], reach: [tile(11, 13)], solid: true, hitRect: [172, 178, 24, 30],
    spriteStates: [{ when: { flag: 'calavero.p5_conservatory_open' }, verb: 'Examine' }],
    interact: 'calavero.skylight_crank.turn',
    use: {
      'terrace.pruning_shears': 'calavero.conservatory_vines.cut',
      'calavero.oil_can': 'calavero.skylight_crank.oil',
    },
    useAny: 'calavero.skylight_crank.turn',
  },
  {
    // Over the gear-box of the crank, so either part takes either item.
    id: 'calavero.city.conservatory_vines', name: 'Rosemary vines', sprite: 'conservatory_vines',
    x: 184, y: 204, footprint: [176, 192, 16, 16], reach: [tile(12, 12)], solid: false, hitRect: [172, 184, 24, 24],
    when: { not: { flag: 'calavero.conservatory_vines_cut' } },
    interact: 'calavero.skylight_crank.turn',
    use: {
      'terrace.pruning_shears': 'calavero.conservatory_vines.cut',
      'calavero.oil_can': 'calavero.skylight_crank.oil',
    },
    useAny: 'calavero.skylight_crank.turn',
  },
  {
    id: 'calavero.city.p5_grate', name: 'Floor grate', sprite: 'p5_grate',
    x: 304, y: 240, footprint: [288, 224, 32, 32], hitRect: [288, 224, 32, 32],
    reach: [tile(17, 15), tile(20, 15), tile(17, 14)], solid: true,
    interact: 'calavero.p5_grate.use', useAny: 'calavero.p5_grate.use',
  },
  {
    id: 'calavero.city.lemon_tree', name: 'Lemon tree', sprite: 'lemon_tree',
    ...at(13, 11), reach: [tile(13, 12)], solid: true, hitRect: [206, 160, 20, 32],
    interact: 'calavero.lemon_tree.look',
  },
  {
    id: 'calavero.city.sea_walk_rail', name: 'Sea rail', sprite: 'sea_walk_rail',
    x: 78, y: 232, reach: [tile(5, 14)], solid: false, hitRect: [72, 214, 12, 36],
    interact: 'calavero.sea_walk_rail.look',
  },
  {
    id: 'calavero.city.cat_white', sprite: 'cat_white', ...at(6, 10),
    ...passerby('cat_white'),
    routine: [
      { wait: 280 }, { to: tile(6, 19), speed: 1 },
      { wait: 240 }, { to: tile(15, 20), speed: 1 },
      { wait: 300 }, { to: tile(25, 12), speed: 1 },
      { wait: 260 }, { to: tile(6, 10), speed: 1 },
    ],
  },
  walker('promenade_couple', 'walker_couple', [[24, 21], [16, 21], [8, 19], [5, 16]], { speed: 0.6, pause: 145 }),
  walker('glasshouse_pigeons', 'cistern_pigeons', [[16, 18], [17, 19], [15, 20]], { speed: 0.5, pause: 166 }),
  { id: 'calavero.city.west_gulls', sprite: 'gulls', ...at(3, 9), solid: false },
  { id: 'calavero.city.promenade_lemon', sprite: 'lemon_urn', ...at(25, 17), solid: true },
  { id: 'calavero.city.glass_portal_planter', sprite: 'flower_planter', ...at(13, 18), solid: true },
  { id: 'calavero.city.promenade_inlay', sprite: 'mosaic_floor_medallion', ...at(15, 20), solid: false },
];

export const changedEntities = [
  {
    // PZL-301, beam C. It comes up out of the floor with the Change, and goes back down after it.
    id: 'calavero.city.zenith_mirror', name: 'Zenith mirror', verb: 'Adjust', sprite: 'zenith_mirror',
    ...at(15, 13), hitRect: [228, 176, 40, 48], reach: [tile(15, 14), tile(15, 12), tile(14, 13), tile(16, 13)], solid: true,
    spriteStates: [{ when: { flag: 'calavero.beam_c_locked' }, verb: 'Examine' }],
    interact: 'calavero.zenith_mirror.adjust',
    use: { 'calavero.botanical_sextant': 'calavero.zenith_mirror.adjust' },
    useAny: 'calavero.zenith_mirror.adjust',
  },
];

export const triggers = [];

export const npcs = {
  'calavero.vera': {
    room: 'calavero.city', name: 'The Botanist',
    spriteStates: [
      { when: { flag: 'calavero.p5_conservatory_open' }, name: 'Signora Vera' },
      promptName('Botanist'),
    ],
    sprite: 'npc_vera', portrait: 'vera', voice: 'vera',
    ...at(13, 14), facing: 'left', reach: [tile(13, 15), tile(13, 13), tile(12, 14), tile(14, 14)],
    routine: [{ wait: 230 }, { face: 'down' }, { wait: 90 }, { face: 'left' }],
    interact: 'calavero.vera.talk', useAny: 'calavero.vera.talk',
  },
};

export const items = {};
export const notes = {};

// Vera gives the declination as a small sum. After a miss, she and the notebook both spell it out.
const MISSED = 'calavero.declination_missed';

/** A setting of the zenith mirror that is not tonight's. */
const misses = (value, say) => ({ text: value, then: [
  { writeControls: [{ id: 'calavero.conservatory_mirror', value }] },
  { set: MISSED },
  { sfx: 'mirror_turn' },
  { say: `${value}. ${say}` },
  { run: 'calavero.zenith_mirror.choose', tail: true },
] });

const SHEARS = 'terrace.pruning_shears';
const OIL = 'calavero.oil_can';
/** The crank itself only states its problem. What she carries for it is offered as a gesture, one job at a time. */
const offerTools = (...items) => ({ if: { any: items.map((item) => ({ item })) }, then: [{ choice: [
  ...[[SHEARS, '(Cut the vines)', 'calavero.conservatory_vines.cut'], [OIL, '(Oil the crank)', 'calavero.skylight_crank.oil']]
    .filter(([item]) => items.includes(item))
    .map(([item, text, run]) => ({ text, when: { item }, then: [{ run }] })),
  { text: '(Not yet)', cancel: true, then: [] },
] }] });

export const scripts = {
  // Lending is what counts, not carrying: the sextant is hers to keep for the night.
  'calavero.zenith_mirror.adjust': [
    { if: { flag: 'calavero.beam_c_locked' }, then: [
      { say: 'Locked at 34 DEG SW. The beam goes down the floor well like a plumb line, and the lemons are lit up from below.' },
      { end: true },
    ] },
    { if: { not: { flag: 'calavero.sextant_lent' } }, then: [
      { note: 'calavero.note.belfry' },
      { say: 'A brass mirror under the top of the dome, with a degree ring too fine to set by eye. I need the exact lunar declination, and something to sight it with.' },
      { if: { flag: 'calavero.p5_conservatory_open' }, then: [
        { say: 'Signora Vera plants by the Moon. If anybody here owns a sextant, it is the lady with the seedlings.' },
      ], else: [
        { say: 'The botanist plants by the Moon. If anybody here owns a sextant, it is the lady with the seedlings.' },
      ] },
      { end: true },
    ] },
    { say: 'I hold the sextant up to the ring. The fine marks swim together and stop. Declination:' },
    { run: 'calavero.zenith_mirror.choose' },
  ],
  'calavero.zenith_mirror.choose': [
    { layout: 'bottom', choice: [ // along the bottom, to keep the mirror in view
      misses('28 DEG SW', 'A faint cyan shaft slides down the glass and lands on the near rim of the floor well. Too shallow. A begonia is enjoying it.'),
      { text: '34 DEG SW', then: [
        { writeControls: [{ id: 'calavero.conservatory_mirror', value: '34 DEG SW' }] },
        { set: 'calavero.beam_c_locked' },
        { take: 'calavero.botanical_sextant' },
        { noteDone: 'calavero.note.sextant' },
        { sfx: 'beam_lock' },
        { wait: 22 },
        { sfx: 'puzzle_solve' },
        { say: 'Thirty-four, on the hair. The whole dome catches at once, and one clean cyan shaft drops down the floor well without touching the sides.' },
        { say: 'I set the sextant on the mirror bracket.' },
        { run: 'calavero.act3.check_optical' },
      ] },
      misses('40 DEG SW', 'A faint cyan shaft swings over the floor well and out the other side. Too steep. It has lit up a watering can very nicely.'),
      { text: '(Step back)', cancel: true, then: [] },
    ] },
  ],
  'calavero.skylight_crank.turn': [
    afterSaved({ say: 'It turns with one finger. I leave the roof open. The lemons are looking at the Moon.' }),
    { if: { flag: 'calavero.p5_conservatory_open' }, then: [
      { say: 'It turns with one finger now. Good machinery only ever wanted a little attention.' },
      { end: true },
    ] },
    { if: { all: [{ flag: 'calavero.conservatory_vines_cut' }, { flag: 'calavero.crank_oiled' }] }, then: [
      { run: 'calavero.skylight_crank.open' },
      { end: true },
    ] },
    { note: 'calavero.note.skylight' },
    { if: { flag: 'calavero.conservatory_vines_cut' }, then: [
      { say: 'The leaves are off. Now it is only rust, all the way through. This wants proper oil.' },
      offerTools(OIL),
      { end: true },
    ] },
    { if: { flag: 'calavero.crank_oiled' }, then: [
      { say: 'Beautifully oiled. Also still tied up in rosemary.' },
      offerTools(SHEARS),
      { end: true },
    ] },
    { say: 'Half jungle, half rust.' },
    offerTools(SHEARS, OIL),
  ],
  'calavero.conservatory_vines.cut': [
    { if: { flag: 'calavero.conservatory_vines_cut' }, then: [
      { say: 'No more rosemary to cut. The rust is a different conversation.' },
      { end: true, success: false },
    ] },
    { set: 'calavero.conservatory_vines_cut' },
    { sfx: 'snip' },
    { say: 'Down it comes. I smell like a roast.' },
    { run: 'calavero.shears.return' },
  ],
  'calavero.shears.return': [
    { if: { all: [
      { flag: 'calavero.conservatory_vines_cut' },
      { flag: 'calavero.widow_branch_cut' },
      { item: 'terrace.pruning_shears' },
    ] }, then: [
      { take: 'terrace.pruning_shears' },
      { if: { flag: 'calavero.p5_conservatory_open' }, then: [
        { say: "That was the last of the pruning. I'll leave the shears in Signora Vera's garden basket." },
      ], else: [
        { say: "That was the last of the pruning. I'll leave the shears in the botanist's garden basket." },
      ] },
    ] },
  ],
  'calavero.skylight_crank.oil': [
    { if: { flag: 'calavero.crank_oiled' }, then: [
      { say: 'It has had its two drops. Any more and the lemons will taste of clock.' },
      { end: true, success: false },
    ] },
    { set: 'calavero.crank_oiled' },
    { sfx: 'oil_squirt' },
    { say: 'One drop, then a second for the century it missed.' },
    { if: { flag: 'calavero.conservatory_vines_cut' }, then: [{ say: 'Now it only needs turning.' }] },
  ],
  'calavero.skylight_crank.open': [
    { set: 'calavero.p5_conservatory_open' },
    { noteDone: 'calavero.note.skylight' },
    { sfx: 'dome_crank' },
    { anim: 'calavero.city.conservatory_dome', play: 'dome_open', ticks: 60 },
    { sfx: 'puzzle_solve' },
    { by: 'calavero.vera', say: "Oh! Oh, that's the sky! I'd quite forgotten it was up there." },
    { by: 'calavero.vera_named', say: "Vera. Signora Vera, if there's post. You've saved forty lemons and one old woman's temper." },
    { by: 'calavero.vera_named', say: 'That grate behind you is unlocked now. Do bring a sweater, dear. The root cellar goes down rather further than the blueprint claims.' },
    { note: 'calavero.note.grate' },
    { run: 'calavero.act1.check' },
  ],

  'calavero.vera.talk': [
    afterSaved(
      { by: 'calavero.vera_named', say: 'Extraordinarily crisp moonlight tonight, dear! My nocturnal lemons are positively beaming.' },
      { by: 'calavero.vera_named', say: 'I am naming my new hardy rosemary cultivar Rosmarinus Cherylia. It thrives on neglect and never complains.' },
    ),
    { if: { all: [{ phase: 'changed' }, { flag: 'calavero.beam_c_locked' }] }, then: [
      { by: 'calavero.vera_named', mood: 'fog', say: 'Oh, look at it, dear! Every blossom has opened at once! Leave the sextant right on the bracket, dear. I should only lose it under the begonias again.' },
      { end: true },
    ] },
    { if: { all: [{ phase: 'changed' }, { flag: 'calavero.sextant_lent' }] }, then: [
      { if: { flag: MISSED }, then: [
        { by: 'calavero.vera_named', say: "Thirty-four degrees south-west, dear. The zenith mirror, right in the middle of the glasshouse. Mind the begonias, they've only just forgiven me." },
      ], else: [
        { by: 'calavero.vera_named', say: "Six degrees shy of forty, dear, south-west. The zenith mirror, right in the middle of the glasshouse. Mind the begonias, they've only just forgiven me." },
      ] },
      { end: true },
    ] },
    afterChange(
      { note: 'calavero.note.belfry' },
      { set: 'calavero.sextant_lent' },
      { by: 'calavero.vera_named', mood: 'fog', say: "Fabulous humidity! My ferns haven't looked this theatrical since 1981!" },
      { by: 'calavero.vera_named', mood: 'fog', say: "And I checked the ephemeris for my nocturnal blooms: tonight's lunar declination is six degrees shy of forty, south-west." },
      { give: 'calavero.botanical_sextant' },
      { note: 'calavero.note.sextant' },
      { sfx: 'pickup' },
      { by: 'calavero.vera_named', say: 'Take my brass sextant, dear, and set the dome zenith mirror right in the middle of the glasshouse.' },
    ),
    { if: { flag: 'calavero.p5_conservatory_open' }, then: [
      { by: 'calavero.vera_named', say: 'They bloom by the moon, you know. Those marvelous columns of light under the tiles. Whoever built this was simply mad about citrus.' },
      { end: true },
    ] },
    { note: 'calavero.note.skylight' },
    { by: 'calavero.vera', say: "Don't step on the seedlings! Or the labels. I can regrow the seedlings." },
    { by: 'calavero.vera', say: "The skylight's stuck. Rosemary in the gears, rust in the spindle, and my lemons sulking in the dark." },
    { anim: 'cheryl', play: 'hands_on_hips', ticks: 30 },
    { by: 'calavero.vera', say: 'You look like a person who owns shears.' },
  ],

  // P5 drops one way onto the mezzanine of U01, so it asks first.
  'calavero.p5_grate.use': [
    afterSaved({ say: 'The grate is back in its frame with the catch on. Below it, a very long way down, something is turning over slowly in its sleep.' }),
    afterChange(
      { say: 'Something below has sucked the grate down flat and is holding on. I could stand on it, and I do. Not a whisper. Nobody is going down that way tonight.' },
    ),
    { if: { not: { flag: 'calavero.p5_conservatory_open' } }, then: [
      { say: 'Glass, and a great deal of nothing under it. Then brass catwalks, glittering. That is not a root cellar.' },
      { end: true },
    ] },
    { say: 'An iron ladder that stops halfway, then a short drop to a brass deck. I would not be coming back this way.' },
    { choice: [
      { text: '(Climb down)', then: [
        { noteDone: 'calavero.note.grate' },
        { sfx: 'step_stair' },
        { fade: 1, ticks: 16 },
        { goto: 'selenostat.u01', spawn: 'from_p5' },
        { sfx: 'step_stone' },
        { fade: 0, ticks: 16 },
      ] },
      { text: '(Not yet)', cancel: true, then: [] },
    ] },
  ],

  'calavero.lemon_tree.look': [
    afterSaved({ say: 'The lemons are glowing like small lamps. In bloom on every side, and not one of them facing the bell tower.' }),
    afterChange(
      { say: 'Every blossom has turned to face the bell tower. Citrus does not usually take instruction.' },
    ),
    { say: 'In full bloom on the shady side only. Nobody told it about seasons.' },
  ],
  'calavero.sea_walk_rail.look': [
    afterSaved(
      { camera: [192, 1000], ticks: 60 },
      { wait: 90 },
      { say: "Margo's terrace looks out on this same bay, and there is a sea under it again. I had got quite used to worrying." },
      { camera: null, ticks: 60 },
    ),
    afterChange(
      { camera: [192, 1000], ticks: 60 },
      { wait: 90 },
      { say: "Margo's terrace looks out on this same bay. Her sea view is now mostly view." },
      { camera: null, ticks: 60 },
    ),
    { camera: [192, 1000], ticks: 60 },
    { wait: 90 },
    { say: "Margo's terrace looks out on this same bay. Same sea, better lemons." },
    { camera: null, ticks: 60 },
  ],
};
