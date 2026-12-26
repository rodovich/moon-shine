// R05 Clockmaker's Lane. docs/ACT-1.md sections 4.5, 7, 9.2, 9.3 and 9.5.
import { afterChange, afterSaved, at, promptName, tile, walker, offerItem } from '../shared.js';

export const entities = [
  {
    id: 'calavero.city.clock_wall', name: 'Wall of clocks', sprite: 'clock_wall',
    ...at(11, 28), reach: [tile(11, 29)], solid: false, hitRect: [144, 404, 48, 60],
    interact: 'calavero.clock_wall.look',
  },
  {
    id: 'calavero.city.clock_bench', name: 'Workbench', sprite: 'clock_bench',
    x: 272, y: 488, footprint: [256, 480, 32, 16], hitRect: [256, 472, 32, 24],
    reach: [tile(16, 31), tile(17, 31)], solid: true,
    interact: 'calavero.clock_bench.look',
    spriteStates: [{ when: { not: { flag: 'calavero.cork_pads_taken' } }, useAny: 'calavero.clock_bench.look' }],
  },
  {
    id: 'calavero.city.lens_lift', name: 'Lens Lift', verb: 'Ride', sprite: 'lens_lift',
    // Against the wall at the back of the workshop, beside the stairs, with the open lane in front of it.
    ...at(15, 28), footprint: [232, 448, 32, 16], hitRect: [234, 414, 28, 42], reach: [tile(15, 29)], solid: true,
    when: { all: [{ phase: 'changed' }, { flag: 'calavero.prism_repaired' }] },
    interact: 'calavero.lens_lift.ride', useAny: 'calavero.lens_lift.ride',
  },
  {
    id: 'calavero.city.barber_mirror', name: "Barber's shelf", sprite: 'barber_mirror',
    ...at(21, 38), footprint: [328, 608, 32, 16], reach: [tile(21, 39)], solid: true, hitRect: [324, 586, 40, 38],
    interact: 'calavero.barber_mirror.look',
    // While the coil is in it, it is the radio that matters, and nothing in hand gets in the way of the coil.
    spriteStates: [{
      when: { all: [{ phase: 'normal' }, { not: { flag: 'calavero.coil_taken' } }] },
      name: "Barber's radio", useAny: 'calavero.barber_mirror.look',
    }],
  },
  {
    id: 'calavero.city.archive_door', name: 'Archive gate', sprite: 'archive_door',
    // Solid as far back as the bars are drawn, so that nobody stands on them from the lane above.
    x: 160, y: 616, footprint: [144, 592, 32, 32], hitRect: [144, 596, 32, 28],
    reach: [tile(9, 39), tile(10, 39)], solid: true,
    when: { not: { flag: 'calavero.archive_open' } },
    interact: 'calavero.archive_door.look',
    use: {
      'calavero.archive_key': 'calavero.archive_door.unlock',
      'calavero.meridian_envelope': 'calavero.archive_door.envelope',
    },
  },
  {
    // The annex is one deep cupboard: with the gate open, the cabinet stands in the doorway.
    id: 'calavero.city.archive_cabinet', name: 'Blueprint cabinet', sprite: 'bulletin_board',
    x: 160, y: 616, footprint: [144, 592, 32, 32], hitRect: [144, 596, 32, 28],
    reach: [tile(9, 39), tile(10, 39)], solid: true,
    when: { flag: 'calavero.archive_open' },
    interact: 'calavero.archive_cabinet.look',
    use: { 'calavero.meridian_envelope': 'calavero.archive_cabinet.look' },
    useAny: 'calavero.archive_cabinet.look',
  },
  // Art only: the P3 door in rooms/city.js is under it.
  { id: 'calavero.city.drain_arch', sprite: 'drain_arch', ...at(5, 41), solid: false },
  walker('clock_porter', 'walker_porter', [[12, 29], [13, 33], [18, 35], [21, 36]], { pause: 83 }),
  walker('archive_cat', 'cat_grey', [[8, 41], [12, 40], [15, 41], [14, 43]], { speed: 1, pause: 215 }),
  { id: 'calavero.city.archive_olive', sprite: 'olive_urn', ...at(11, 37), solid: true },
  { id: 'calavero.city.archive_bench', sprite: 'stone_bench', ...at(17, 42), solid: true },
  { id: 'calavero.city.archive_lantern', sprite: 'wall_lantern', ...at(8, 38), solid: true },
];

export const triggers = [];

export const npcs = {
  // He gives his name when he recognizes the Meridian stamp (PZL-201).
  'calavero.aldo': {
    room: 'calavero.city', name: 'The Old Clockmaker',
    spriteStates: [{ when: { flag: 'calavero.aldo_named' }, name: 'Aldo' }, promptName('Clockmaker')],
    sprite: 'npc_aldo', portrait: 'aldo', voice: 'aldo',
    ...at(15, 31), facing: 'right', reach: [tile(15, 32), tile(15, 30), tile(14, 31), tile(16, 31)],
    routine: [{ wait: 260 }, { face: 'down' }, { wait: 80 }, { face: 'right' }],
    interact: 'calavero.aldo.talk',
    use: {
      'calavero.meridian_brass_weight': 'calavero.aldo.meridian',
      'calavero.meridian_envelope': 'calavero.aldo.meridian',
      'selenostat.gear_tooth': 'calavero.aldo.gear_tooth',
      'calavero.cracked_prism': 'calavero.aldo.repair_prism',
      'calavero.repaired_prism': 'calavero.aldo.talk',
    },
    useAny: 'calavero.aldo.talk',
  },
  'calavero.barber': {
    room: 'calavero.city', name: 'Magnetic Barber', spriteStates: [promptName('Barber')],
    sprite: 'npc_barber', portrait: 'barber', voice: 'barber',
    ...at(20, 40), facing: 'right', reach: [tile(20, 41), tile(20, 39), tile(19, 40), tile(21, 40)],
    routine: [{ wait: 140 }, { face: 'left' }, { wait: 50 }, { face: 'right' }],
    interact: 'calavero.barber.talk', useAny: 'calavero.barber.talk',
  },
};

export const items = {};
export const notes = {};

const TOOTH = 'selenostat.gear_tooth';
const PROOFS = [
  ['calavero.meridian_envelope', '(Show Meridian envelope)'],
  ['calavero.meridian_brass_weight', '(Show brass weight)'],
  [TOOTH, '(Show gear tooth)'],
];
// Before the first descent the stamp means nothing to anybody.
const MAY_RECOGNIZE = { all: [
  { any: PROOFS.map(([item]) => ({ item })) },
  { flag: 'calavero.first_descent_seen' }, { not: { flag: 'calavero.aldo_named' } },
] };
// Cheryl leaves the cork alone until she has seen what it could be for.
const KNOWS_STOOLS = { any: [{ flag: 'calavero.met_tavern_keeper' }, { flag: 'calavero.stools_noticed' }] };
const WANTS_PADS = { all: [KNOWS_STOOLS, { not: { flag: 'calavero.cork_pads_taken' } }] };

const MISDIALED = 'calavero.cabinet_misdialed';
/** One number dial of the cabinet. Every digit goes on to the next, so a wrong code is only told at the end. */
const dial = (right) => ({
  choice: [
    ...Array.from({ length: 10 }, (_, digit) => ({
      text: String(digit), then: digit === right ? [] : [{ set: MISDIALED }],
    })),
    { text: '(Step back)', cancel: true, then: [{ unset: MISDIALED }, { end: true }] },
  ],
});

// Once he knows the stamp, the tooth is as welcome after the Change, or at night, as before. He is offered it
// only until he has had it in front of him. Saves from before that was noted go by the open annex.
const TOOTH_DONE = { any: ['aldo_tooth_shown', 'gear_tooth_returned', 'archive_open'].map((slug) => ({ flag: `calavero.${slug}` })) };
const offerTooth = { if: { all: [{ flag: 'calavero.aldo_named' }, { not: TOOTH_DONE }] }, then: [
  offerItem(TOOTH, '(Show gear tooth)', 'calavero.aldo.gear_tooth'),
] };

export const scripts = {
  'calavero.aldo.talk': [
    afterSaved(
      { by: 'calavero.aldo_named', say: "Look at the wall, signora. All forty-two clocks just chimed on the exact second. I knew my gears weren't wrong." },
      { by: 'calavero.aldo_named', say: "Great-grandfather's stone finally settled." },
      offerTooth,
    ),
    { if: { all: [{ phase: 'changed' }, { any: [
      { flag: 'selenostat.tide_leaning' },
      { all: [{ flag: 'selenostat.act3_optical_locked' }, { flag: 'selenostat.act3_acoustic_locked' }] },
      { all: [{ flag: 'selenostat.act3_optical_locked' }, { flag: 'selenostat.act3_hydraulic_locked' }] },
      { all: [{ flag: 'selenostat.act3_acoustic_locked' }, { flag: 'selenostat.act3_hydraulic_locked' }] },
    ] }] }, then: [
      { by: 'calavero.aldo_named', say: 'Forty-two clocks, signora, and tonight a forty-third. Very low, out by the sea wall. It is not one of mine.' },
    ] },
    { if: { all: [{ phase: 'changed' }, { item: 'calavero.cracked_prism' }] }, then: [
      { by: 'calavero.aldo_named', say: 'Anything broken up in the square, signora? I still have his lathe.' },
      offerItem('calavero.cracked_prism', '(Offer cracked prism)', 'calavero.aldo.repair_prism', { place: 0, others: [
        { item: TOOTH, text: '(Show gear tooth)', run: 'calavero.aldo.gear_tooth', unless: TOOTH_DONE },
      ] }),
      { end: true },
    ] },
    { if: { all: [{ phase: 'changed' }, { flag: 'calavero.beam_a_locked' }] }, then: [
      { by: 'calavero.aldo_named', say: 'It is in? Catching the light? Then that is a Ferretti repair in a Ferretti mount. He would have found fault with it, signora. He would have been pleased.' },
      offerTooth,
      { end: true },
    ] },
    { if: { all: [{ phase: 'changed' }, { flag: 'calavero.prism_repaired' }] }, then: [
      { by: 'calavero.aldo_named', say: 'Put it back in the square, signora, in the brass cradle. It goes in only one way. He was particular about that.' },
      offerTooth,
      { end: true },
    ] },
    afterChange(
      { note: 'calavero.note.plinth' },
      { by: 'calavero.aldo_named', say: 'Listen, signora. Forty-two pendulums, all swinging together. Not one of them asked me first.' },
      { by: 'calavero.aldo_named', say: 'My great-grandfather used to say there was a clock under the town. We thought he meant it as a compliment.' },
      { by: 'calavero.aldo_named', say: 'If something small and brass has broken up there, bring it here. I still have his lathe.' },
      offerTooth,
    ),
    { if: { not: { flag: 'calavero.oil_can_lent' } }, then: [
      // He has said enough for one visit: whatever she has to show him keeps until the next.
      { run: 'calavero.aldo.lend_oil' },
      { if: WANTS_PADS, then: [{ run: 'calavero.aldo.offer_pads' }] },
      { end: true },
    ], else: [
      { if: { flag: 'calavero.aldo_named' }, then: [
        { by: 'calavero.aldo_named', say: 'Four minutes and twelve seconds. My great-grandfather would have known why. He would not have told us, but he would have known.' },
      ], else: [
        { by: 'calavero.aldo', say: 'Four minutes and twelve seconds, all of them. My gears are not wrong, signora. The tide is running behind.' },
      ] },
    ] },
    { if: MAY_RECOGNIZE, then: [
      { choice: [
        { text: '(Show felt mat)', when: { item: 'calavero.felt_mat' }, then: [
          { by: 'calavero.aldo', say: 'For under the clocks? No, no. If I could not hear them, signora, I would only worry.' },
          { end: true },
        ] },
        ...PROOFS.map(([item, text]) => ({ text, when: { item }, then: [
          ...(item === TOOTH ? [{ set: 'calavero.aldo_tooth_shown' }] : []),
          { run: 'calavero.aldo.recognize' },
          { if: WANTS_PADS, then: [{ run: 'calavero.aldo.offer_pads' }] },
          { end: true },
        ] })),
        { text: '(Show copper coil)', when: { item: 'calavero.copper_coil' }, then: [
          { by: 'calavero.aldo', say: "Ah, the barber's radio. Three layers, very fine work. It tells no time at all, so I have nothing to say to it." },
          { end: true },
        ] },
        { text: '(Not now)', cancel: true, then: [{ end: true }] },
      ] },
    ] },
    { if: WANTS_PADS, then: [{ run: 'calavero.aldo.offer_pads' }] },
    offerTooth,
  ],
  // The end of the tooth, once he knows the stamp. Until then it is as good a proof as the others.
  'calavero.aldo.gear_tooth': [
    { if: { not: { flag: 'calavero.aldo_named' } }, then: [
      { if: { flag: 'calavero.first_descent_seen' }, then: [{ set: 'calavero.aldo_tooth_shown' }] },
      { run: 'calavero.aldo.meridian' },
      { end: true },
    ] },
    { set: 'calavero.aldo_tooth_shown' },
    { set: 'calavero.gear_tooth_returned' },
    { take: 'selenostat.gear_tooth' },
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { by: 'calavero.aldo_named', mood: 'stamp', say: "One tooth! My great-grandfather's pocket watch has had a gap exactly this shape since before I was born. We thought he had bitten it." },
    { sfx: 'lever_latch' },
    { wait: 20 },
    { sfx: 'puzzle_solve' },
    { if: { phase: 'normal' }, then: [
      { by: 'calavero.aldo_named', say: 'There. Listen to it go! Four minutes and twelve seconds slow, like everybody else. Thank you, signora.' },
    ], else: [
      { by: 'calavero.aldo_named', say: 'There. Listen to it go! In step with all the others, and nobody had to ask it. Thank you, signora.' },
    ] },
  ],
  // PZL-301, beam A.
  'calavero.aldo.repair_prism': [
    { if: { not: { flag: 'calavero.oil_can_lent' } }, then: [{ run: 'calavero.aldo.lend_oil' }] },
    { take: 'calavero.cracked_prism' },
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { by: 'calavero.aldo_named', say: "Ground quartz in a Meridian collar! Let me true the collar on my great-grandfather's lathe..." },
    { sfx: 'capstan_turn' },
    { wait: 50 },
    { sfx: 'lever_latch' },
    { give: 'calavero.repaired_prism' },
    { set: 'calavero.prism_repaired' },
    { sfx: 'pickup' },
    { by: 'calavero.aldo_named', say: 'There. Never thought these old calipers would earn their keep again. Put it back in the square, signora.' },
    { by: 'calavero.aldo_named', say: 'My great-grandfather built that brass Meridian Lens Lift into the wall in 1866. It sent new prisms up to Sun-Dial Plaza, safe from the stairs.' },
    { by: 'calavero.aldo_named', say: 'The ground shifted and now the counterweight is humming again. Try the lift beside my workshop, signora.' },
  ],
  'calavero.lens_lift.ride': [
    { sfx: 'deadbolt_slide' },
    { wait: 10 },
    { sfx: 'weight_clunk' },
    { fade: 1, ticks: 18 },
    { goto: 'calavero.city', spawn: 'from_lens_lift' },
    { sfx: 'dispatch_ding' },
    { fade: 0, ticks: 18 },
    { if: { not: { flag: 'calavero.lens_lift_ridden' } }, then: [
      { set: 'calavero.lens_lift_ridden' },
      { say: 'A hundred-and-sixty-year-old express lift built for one glass lens. The 1866 Commission had priorities.' },
    ] },
  ],
  'calavero.aldo.recognize': [
    { set: 'calavero.aldo_named' },
    { give: 'calavero.archive_key' },
    { if: { flag: 'calavero.records_lead' }, then: [{ noteDone: 'calavero.note.records' }] },
    { note: 'calavero.note.archive' },
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { by: 'calavero.aldo', mood: 'stamp', say: 'Meridian. Eighteen sixty-six. I know that stamp. It was on the lid of the box my great-grandfather kept his spectacles in.' },
    { by: 'calavero.aldo', mood: 'stamp', say: 'He built a harbor bridge that nobody has ever found, and he would not have a magnet at the dinner table. We were told he was eccentric.' },
    { by: 'calavero.aldo_named', mood: 'stamp', say: 'Ferretti. Aldo Ferretti. Forgive me, signora. It has been a long time since anyone brought me something of his.' },
    { sfx: 'pickup' },
    { by: 'calavero.aldo_named', mood: 'stamp', say: 'He left me the key to the Records Annex, at the foot of the lane. I never had a reason to use it. I think you have one.' },
  ],
  'calavero.aldo.offer_pads': [
    { if: { flag: 'calavero.aldo_named' }, then: [
      { by: 'calavero.aldo_named', say: 'Stools that walk? I would walk too, on that floor. Take some cork for them, from the tray.' },
    ], else: [
      { by: 'calavero.aldo', say: 'Stools that walk? I would walk too, on that floor. Take some cork for them, from the tray.' },
    ] },
    { run: 'calavero.cork_pads.take' },
  ],
  'calavero.cork_pads.take': [
    { set: 'calavero.cork_pads_taken' },
    { give: 'calavero.cork_pads' },
    { sfx: 'pickup' },
  ],
  'calavero.aldo.lend_oil': [
    { set: 'calavero.oil_can_lent' },
    { give: 'calavero.oil_can' },
    { noteDone: 'calavero.note.oil' },
    { by: 'calavero.aldo', say: 'Come in, come in. Do not trust the time. Forty-two clocks, and every one is four minutes twelve seconds slow.' },
    { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
    { by: 'calavero.aldo', say: 'I have checked each gear. It is not the gears. Someone has stolen four minutes out of the bay.' },
    { sfx: 'pickup' },
    { by: 'calavero.aldo', say: 'You have a squeak to see to? Take my oil can. Only keep it away from the barber. His magnets are terrible gossips.' },
  ],
  // Cheryl keeps the item, and the ordinary talk follows, so showing him something never hides
  // the oil can. Before the first descent it gets a first glimmer and no more.
  'calavero.aldo.meridian': [
    afterSaved({ run: 'calavero.aldo.talk' }),
    afterChange(
      { by: 'calavero.aldo_named', mood: 'stamp', say: 'His stamp again. It turns up everywhere, once you know it. I used to think that was sad.' },
    ),
    { if: { flag: 'calavero.aldo_named' }, then: [
      { by: 'calavero.aldo_named', say: 'Keep it with you, signora. I like to think of it being used.' },
      { end: true, success: false },
    ] },
    { if: { not: { flag: 'calavero.oil_can_lent' } }, then: [{ run: 'calavero.aldo.lend_oil' }] },
    { if: { flag: 'calavero.first_descent_seen' }, then: [
      { run: 'calavero.aldo.recognize' },
      { if: WANTS_PADS, then: [{ run: 'calavero.aldo.offer_pads' }] },
      { end: true },
    ] },
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { by: 'calavero.aldo', mood: 'stamp', say: 'Meridian. Eighteen sixty-six. Now where have I seen that stamp? Give me a moment, signora. I am four minutes behind.' },
    { run: 'calavero.aldo.talk' },
  ],

  'calavero.barber.talk': [
    afterSaved(
      { by: 'calavero.barber', mood: 'calm', say: 'Scissors resting flat as butter knives! Switched back to lemon pomade. Problem solved!' },
    ),
    afterChange(
      { by: 'calavero.barber', mood: 'calm', say: 'Look at that mirror go! Must be an awfully vigorous hair-dryer next door.' },
      { by: 'calavero.barber', mood: 'calm', say: 'And the scissors have stopped pointing at the wall. Now they point at the floor. I have given four very daring sideburns.' },
    ),
    { if: { flag: 'calavero.coil_taken' }, then: [
      { by: 'calavero.barber', mood: 'calm', say: 'Look! They go where I point them! Though I still blame the tonic.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.coil_offered' }, then: [
      { by: 'calavero.barber', say: 'The radio, behind the shears! Pull hard, and mind the eyebrows!' },
      { end: true },
    ] },
    { by: 'calavero.barber', say: "Sit, sit! No, don't sit, the scissors are in a mood." },
    { by: 'calavero.barber', say: "It's this Milanese tonic. Excessive dietary iron. Or it's that cursed coil in my radio." },
    { run: 'calavero.barber.offer_coil' },
  ],
  // He waves her at the window from his chair, whether she asked him or went straight to it.
  'calavero.barber.offer_coil': [
    { set: 'calavero.coil_offered' },
    { note: 'calavero.note.coil' },
    { by: 'calavero.barber', say: "If you can pry that singing coil out without losing an eyebrow, it's yours -- my scissors won't stop saluting it!" },
  ],

  'calavero.clock_wall.look': [
    afterSaved({ say: 'Forty-two clocks and one wristwatch, in complete agreement. I check twice, for the pleasure of it.' }),
    afterChange(
      { say: 'Forty-two pendulums, swinging in perfect step, like a small and very serious choir. They have all agreed that it is still 3:14.' },
    ),
    { say: 'Forty-two meticulously maintained timepieces, all agreeing it is 3:14 when my wristwatch reads 3:18:12. Either every mainspring went on strike together, or gravity is having a mood.' },
  ],
  'calavero.clock_bench.look': [
    { if: { not: { any: [{ flag: 'calavero.cork_pads_taken' }, KNOWS_STOOLS] } }, then: [
      { set: 'calavero.cork_pads_seen' },
      { say: "Every tool square to the edge of the bench. I could retire here. And a tray in the corner: somebody's cork vibration pads. No use to me yet." },
      { end: true },
    ] },
    { if: { not: { flag: 'calavero.cork_pads_taken' } }, then: [
      { run: 'calavero.cork_pads.take' },
      { say: 'A tray of clockmaker\'s cork, marked FREE VIBRATION PADS. Just the thing for a stool with travel plans. I take one stack, squarely.' },
      { end: true },
    ] },
    { say: 'Every tool square to the edge of the bench. I could retire here. The cork tray is one stack down, and that was me.' },
  ],
  'calavero.barber_mirror.look': [
    afterSaved({ say: 'Every pair of scissors is lying down. In the mirror, somebody who could use a bath and a drink.' }),
    afterChange(
      { say: 'The mirror is rattling in its frame. I look like somebody seen through a train window.' },
    ),
    { if: { flag: 'calavero.coil_taken' }, then: [
      { say: 'The scissors are resting. One pair still twitches in its sleep.' },
      { end: true },
    ] },
    { if: { not: { flag: 'calavero.coil_offered' } }, then: [
      { say: "Every pair of shears in the window is pointing at the radio with religious conviction. Good thing I wasn't planning on a trim." },
      { run: 'calavero.barber.offer_coil' },
    ] },
    { run: 'calavero.barber_mirror.pull_coil' },
  ],
  // Two tugs that rattle the whole window, and a third that brings the coil out. The renderer times the
  // shears by coil_tug and coil_snap.
  'calavero.barber_mirror.pull_coil': [
    { anim: 'calavero.city.barber_mirror', play: 'coil_tug' },
    { sfx: 'magnetic_clack' },
    { wait: 16 },
    { sfx: 'magnetic_clack' },
    { wait: 16 },
    { sfx: 'chain_snap' },
    { set: 'calavero.coil_taken' },
    { give: 'calavero.copper_coil' },
    { anim: 'calavero.city.barber_mirror', play: 'coil_snap', ticks: 10 },
    { sfx: 'magnetic_clack' }, // every pair home on its hook at once
    { wait: 14 },
    { sfx: 'pickup' },
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { by: 'calavero.barber', mood: 'calm', say: "Well! First time they've faced south since April!" },
  ],
  'calavero.archive_door.envelope': [
    { set: 'calavero.archive_tried' },
    { set: 'calavero.envelope_read' },
    { run: 'calavero.records.check' },
    { say: 'Three stamped digits inside the flap, and no dial on this gate to try them on. The gate wants a key.' },
    { end: true, success: false },
  ],
  'calavero.archive_door.look': [
    { if: { item: 'calavero.archive_key' }, then: [{ run: 'calavero.archive_door.unlock' }, { end: true }] },
    { set: 'calavero.archive_tried' },
    { run: 'calavero.records.check' },
    { say: 'MUNICIPAL RECORDS ANNEX, 1866. Locked, naturally. Nothing guards a secret like a filing system.' },
  ],
  'calavero.archive_door.unlock': [
    { set: 'calavero.archive_open' },
    { take: 'calavero.archive_key' },
    { sfx: 'archive_unlock' },
    { wait: 22 },
    { sfx: 'puzzle_solve' },
    { say: 'The key turns as if it had been waiting for the question. Inside, one deep shelf of dust and one steel blueprint cabinet.' },
  ],
  // Three dials, one digit each. The envelope is what gives Cheryl the numbers, so without it
  // she does not guess, and with it she says nothing of the kind until a wrong code.
  'calavero.archive_cabinet.look': [
    { if: { flag: 'calavero.blueprint_aligned' }, then: [
      { say: 'Open, and in better order than I found it. The rest is drain permits. I read a few anyway.' },
      { stage: 'two_sheets', on: {} },
      { end: true },
    ] },
    { if: { flag: 'calavero.archive_cabinet_open' }, then: [
      { say: 'Two sheets of linen, where I left them. They were made to agree about something.' },
      { run: 'calavero.archive_cabinet.sheets' },
      { end: true },
    ] },
    { set: 'calavero.cabinet_seen' },
    { if: { not: { item: 'calavero.meridian_envelope' } }, then: [
      { note: 'calavero.note.archive' },
      { say: 'A steel cabinet with three number dials and a Meridian stamp. A thousand combinations, and I am on vacation. Somebody must have had it in writing.' },
      { end: true },
    ] },
    { unset: MISDIALED },
    { say: 'Three number dials, stiff with a century of nobody asking. First dial:' },
    dial(1),
    { say: 'Second dial:' },
    dial(8),
    { say: 'Third dial:' },
    dial(6),
    { if: { flag: MISDIALED }, then: [
      { unset: MISDIALED },
      { sfx: 'ui_cancel' },
      { say: 'Nothing. The dials drop back to zero, one after another, with a patience I recognize.' },
      { if: { flag: 'calavero.envelope_read' }, then: [
        { say: 'Three dials. And there were three digits stamped inside that brass envelope.' },
      ], else: [
        { say: 'I am still carrying a brass envelope from 1866, and I have yet to look inside the flap.' },
      ] },
      { end: true, success: false },
    ] },
    { set: 'calavero.archive_cabinet_open' },
    { take: 'calavero.meridian_envelope' },
    { sfx: 'archive_unlock' },
    { wait: 22 },
    { sfx: 'puzzle_solve' },
    { noteDone: 'calavero.note.envelope' },
    { note: 'calavero.note.archive' }, // stays open until the sheets agree
    { say: 'Two drawings signed by Dr. Helena Vane, 1866: a plan of the town, and a linen tracing that does not agree with it.' },
    { run: 'calavero.archive_cabinet.sheets' },
  ],
  // The puzzle is never used up: leaving it only shuts the drawer on it, and nothing else in the cabinet
  // is handed over until it is solved. Solved, it opens from the cabinet for another look.
  'calavero.archive_cabinet.sheets': [
    { stage: 'two_sheets', on: {
      done: [
        { set: 'calavero.blueprint_aligned' },
        { noteDone: 'calavero.note.archive' },
        { note: 'calavero.note.blueprint' },
        { overlay: 'two_sheets' },
        { say: "Calavero sits on a hollow sea-arch, with Dr. Vane's machine hung in the gap to hush the tide. Lately it does the opposite." },
        { say: 'So that is why stools creep, clocks run slow and paving stones hum. Not three nuisances. One machine, out of step.' },
        { overlay: null },
        { if: { not: { item: 'calavero.sunlight_covenant' } }, then: [
          { wait: 20 },
          { give: 'calavero.sunlight_covenant' },
          { give: 'calavero.safety_exemption' },
          { sfx: 'pickup' },
          { anim: 'cheryl', play: 'hold_up', ticks: 30 },
          { say: 'A Civic Sunlight Covenant and a Safety Exemption stamp, both in force. She drew the machine, then did the paperwork. I think I love her.' },
        ] },
      ],
      back: [
        { say: 'The sheets can wait. The cabinet is open now, and I am not the kind to leave a drawing crooked.' },
      ],
    } },
  ],
  'calavero.drain_arch.look': [
    afterSaved({ say: 'Bolted quiet for the night. Whatever hums down there has earned its sleep.' }),
    { say: 'A storm drain with a machined bronze frame and a deadbolt on the inside. That is a lot of door for some rain.' },
  ],
};
