// R02 Market Square: docs/ACT-1.md sections 4.2, 7, 9.1 and 9.5.
// Items, notes and calavero.cellar_door.look (shared with the P1 door) live in ../shared.js.
import { passerby } from '../passersby.js';
import { BY_DAY, afterChange, afterSaved, at, hearsChord, tile, walker, offerItem } from '../shared.js';

export const entities = [
  {
    id: 'calavero.city.cellar_door', name: 'Cellar door',
    x: 688, y: 408, footprint: [672, 400, 32, 16], solid: true,
    reach: [[680, 424], [696, 424]],
    sprite: 'cellar_door', when: { not: { flag: 'calavero.p1_bakery_open' } },
    interact: 'calavero.cellar_door.look',
    use: { 'calavero.bakery_cellar_key': 'calavero.cellar_door.unlock' },
  },
  {
    id: 'calavero.city.flour_shelf', name: 'Sourdough shelf',
    x: 600, y: 408, solid: true, reach: [[600, 424]], sprite: 'flour_shelf',
    interact: 'calavero.flour_shelf.look',
  },
  {
    id: 'calavero.city.bakery_oven', name: 'Bakery oven',
    x: 552, y: 408, solid: true, reach: [[552, 424]], sprite: 'bakery_oven',
    interact: 'calavero.bakery_oven.look',
  },
  {
    id: 'calavero.city.bakery_display', name: 'Bread table',
    x: 584, y: 440, solid: true, hitRect: [572, 422, 24, 24], sprite: 'bakery_display',
    spriteStates: [{ when: { phase: 'changed' }, hitRect: [564, 416, 40, 30] }],
    interact: 'calavero.bakery_display.look',
  },
  {
    // y is the front of the basin, so that it sorts from its base.
    id: 'calavero.city.whispering_cistern', name: 'Cistern',
    x: 752, y: 560, footprint: [720, 512, 64, 48], solid: true,
    reach: [[744, 568], [760, 504], [712, 536], [792, 536]],
    sprite: 'whispering_cistern',
    interact: 'calavero.whispering_cistern.look', spriteStates: hearsChord('calavero.whispering_cistern.look'),
  },
  {
    id: 'calavero.city.market_puddle', name: 'Puddle',
    x: 664, y: 504, solid: false, reach: [[664, 520], [648, 504]], sprite: 'market_puddle',
    interact: 'calavero.market_puddle.look',
  },
  {
    id: 'calavero.city.olive_stall', name: 'Olive stall',
    x: 888, y: 504, footprint: [864, 496, 48, 16], solid: true,
    reach: [[872, 520], [904, 520]],
    sprite: 'olive_stall',
    spriteStates: [{ when: { flag: 'calavero.weight_traded' }, sprite: 'olive_stall_plain' }],
    interact: 'calavero.olive_stall.look',
  },
  {
    id: 'calavero.city.bulletin_board', name: 'Notice board', verb: 'Read',
    x: 808, y: 408, solid: true, reach: [[808, 424]], sprite: 'bulletin_board',
    interact: 'calavero.bulletin_board.look',
  },
  {
    id: 'calavero.city.postbox', name: 'Postbox',
    x: 568, y: 584, solid: true, reach: [[568, 600], [568, 568]], sprite: 'postbox',
    interact: 'calavero.postbox.look',
  },

  // Scenery. `high` keeps these in front of the things they sit on or hang over.
  { id: 'calavero.city.bakery_steam', x: 552, y: 392, solid: false, high: true, sprite: 'bakery_steam' },
  { id: 'calavero.city.cistern_pigeons', x: 728, y: 530, solid: false, high: true, sprite: 'cistern_pigeons' },
  { id: 'calavero.city.market_bunting', x: 752, y: 428, solid: false, high: true, sprite: 'market_bunting' },

  {
    id: 'calavero.city.stroller_basket', when: BY_DAY, x: 584, y: 472, facing: 'right', sprite: 'walker_basket',
    ...passerby('stroller_basket'),
    routine: [
      { wait: 90 },
      { to: [696, 488], speed: 0.5 }, { wait: 150 },
      { to: [840, 456], speed: 0.5 }, { face: 'down' }, { wait: 210 },
      { to: [856, 600], speed: 0.5 }, { wait: 120 },
      { to: [696, 616], speed: 0.5 }, { wait: 180 },
      { to: [632, 552], speed: 0.5 }, { wait: 90 },
      { to: [584, 472], speed: 0.5 }, { face: 'up' }, { wait: 240 },
    ],
  },
  {
    id: 'calavero.city.cat_ginger', x: 728, y: 440, facing: 'down', sprite: 'cat_ginger',
    ...passerby('cat_ginger'),
    routine: [
      { wait: 260 },
      { to: [792, 456], speed: 1 }, { face: 'down' }, { wait: 300 },
      { to: [792, 584], speed: 1 }, { wait: 280 },
      { to: [728, 440], speed: 1 }, { face: 'down' }, { wait: 300 },
    ],
  },
  // One tile clear of the spawn from_epilogue.
  walker('market_child', 'walker_child', [[45, 36], [49, 37], [53, 36], [55, 33]], { pause: 62 }),
  {
    // Between the stairs up to the conservatory and the stairs down to the lane.
    id: 'calavero.city.sign_market_west', name: 'District Signpost', verb: 'Read', sprite: 'signpost',
    ...at(33, 31), reach: [tile(33, 30), tile(32, 31), tile(34, 31)], solid: true,
    interact: 'calavero.sign_market_west.read', useAny: 'calavero.sign_market_west.read',
  },
  {
    // Beside the stairs down to the footbridge, on the way through to the plaza.
    id: 'calavero.city.sign_market_bridge', name: 'District Signpost', verb: 'Read', sprite: 'signpost',
    ...at(61, 37), reach: [tile(61, 36), tile(60, 37), tile(61, 38)], solid: true,
    interact: 'calavero.sign_market_bridge.read', useAny: 'calavero.sign_market_bridge.read',
  },
  // Canvas over the two flower beds, either side of the cistern. The beds are what is solid. Each
  // stands on its bed's front edge, low enough to show the head of anyone behind it.
  { id: 'calavero.city.market_pitch_west', sprite: 'market_pitch_red', x: 600, y: 543, solid: false },
  { id: 'calavero.city.market_pitch_east', sprite: 'market_pitch_gold', x: 824, y: 543, solid: false },
  { id: 'calavero.city.bakery_lemon', sprite: 'lemon_urn', ...at(37, 29), solid: true },
  { id: 'calavero.city.market_bench', sprite: 'stone_bench', ...at(39, 36), solid: true },
  { id: 'calavero.city.cistern_inlay', sprite: 'mosaic_floor_medallion', ...at(42, 35), solid: false },
  { id: 'calavero.city.market_lantern', sprite: 'wall_lantern', ...at(57, 29), solid: true },
  // Directly north of Inspector Bellini's post-Change post so his lamppost assessment has a real lamppost.
  { id: 'calavero.city.market_bridge_lantern', sprite: 'wall_lantern', ...at(57, 36), solid: true },
];

export const changedEntities = [
  {
    // Across the top of the bridge deck, from rail to rail.
    id: 'calavero.city.footbridge_barricade', name: 'Barricade',
    x: 944, y: 716, footprint: [912, 704, 64, 16], solid: true,
    reach: [tile(58, 43), tile(59, 43), tile(60, 43), tile(58, 45), tile(59, 45)], sprite: 'gate_chained',
    interact: 'calavero.footbridge_barricade.look',
  },
  {
    // On the public cobbles behind Inspector Bellini, who has not noticed (PZL-302).
    id: 'calavero.city.dropped_spanner', name: 'Dropped spanner', verb: 'Pick up',
    ...at(56, 39), solid: false, reach: [tile(56, 39), tile(55, 39), tile(56, 38)], sprite: 'dropped_spanner',
    when: { all: [
      { phase: 'changed' }, { flag: 'calavero.bellini_outsmarted' }, { not: { flag: 'calavero.spanner_taken' } },
    ] },
    interact: 'calavero.dropped_spanner.take', useAny: 'calavero.dropped_spanner.take',
  },
];

export const triggers = [];

// An NPC's registry name labels the dialog box. The prompt needs a shorter one, which only
// a sprite state can give it, so this one always applies.
const ALWAYS = { all: [] };

/** Tommaso's key, with the lead that says where it goes. */
const giveCellarKey = [
  { give: 'calavero.bakery_cellar_key' },
  { set: 'calavero.cellar_key_given' },
  { note: 'calavero.note.cellar' },
];
const BAKER = 'calavero.tommaso';
const SELLER = 'calavero.olive_seller';

export const npcs = {
  'calavero.tommaso': {
    name: 'Tommaso', portrait: 'tommaso', voice: 'tommaso',
    room: 'calavero.city', x: 632, y: 440, facing: 'down', solid: true, sprite: 'npc_tommaso',
    interact: 'calavero.tommaso.talk',
    use: { 'calavero.meridian_brass_weight': 'calavero.tommaso.weigh' },
    routine: [{ wait: 200 }, { face: 'right' }, { wait: 70 }, { face: 'down' }],
  },
  'calavero.olive_seller': {
    name: 'Argumentative Olive-Seller', portrait: 'olive_seller', voice: 'olive_seller',
    room: 'calavero.city', x: 888, y: 494, footprint: [880, 480, 16, 16], facing: 'down', solid: true, sprite: 'npc_olive_seller',
    reach: [[888, 520], [888, 472], [872, 488], [904, 488]],
    spriteStates: [{ when: ALWAYS, name: 'Olive-Seller' }],
    interact: 'calavero.olive_seller.talk',
    use: { 'calavero.lead_sinker': 'calavero.olive_seller.trade' },
    routine: [{ face: 'left' }, { wait: 80 }, { face: 'right' }, { wait: 80 }, { face: 'down' }, { wait: 140 }],
  },
  // No routine: he cannot turn his head.
  'calavero.postman': {
    name: 'Stiff-Necked Postman', portrait: 'postman', voice: 'postman',
    room: 'calavero.city', x: 600, y: 568, facing: 'left', solid: true, sprite: 'npc_postman',
    spriteStates: [{ when: ALWAYS, name: 'Postman' }],
    interact: 'calavero.postman.talk', useAny: 'calavero.postman.talk',
  },
};

export const items = {};

export const scripts = {
  'calavero.dropped_spanner.take': [
    { set: 'calavero.spanner_taken' },
    { give: 'calavero.tuning_spanner' },
    { sfx: 'pickup' },
    { if: { flag: 'calavero.spanner_wanted' }, then: [{ noteDone: 'calavero.note.spanner' }] },
    { say: 'One stray municipal spanner, off the public cobbles. Behind me, somebody is admiring a lamppost as loudly as he can.' },
  ],
  'calavero.tommaso.talk': [
    afterSaved(
      { by: 'calavero.tommaso', say: 'Signora! Try a warm crust! The sourdough settled right down the moment you walked past.' },
      { by: 'calavero.tommaso', say: 'It is your wonderfully calm, quiet aura. Nobody can argue with aura!' },
      { anim: 'cheryl', play: 'nod', ticks: 30 },
    ),
    // Cheryl may have left the weight on the pan in U04 before he ever saw it.
    { if: { all: [{ flag: 'selenostat.trim_weight_placed' }, { not: { flag: 'calavero.scale_settled' } }] }, then: [
      { run: 'calavero.tommaso.found_his_own' },
    ] },
    afterChange(
      { by: 'calavero.tommaso', mood: 'loaves', say: 'Look at them! I left forty rolls to prove and came back to forty throw pillows! One of them has a windowsill in it!' },
      { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
      { by: 'calavero.tommaso', mood: 'loaves', say: 'It is the barometric romance of the sea, signora. The sea has left, you see, and the dough is pining.' },
    ),
    { if: { flag: 'calavero.scale_settled' }, then: [
      { by: 'calavero.tommaso', say: 'Rising like a cathedral! And the badgers downstairs are very punctual today.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.met_tommaso' }, then: [
      { by: 'calavero.tommaso', say: 'Still one kilo short. That loudmouth across the square has a brass one. Bring earplugs.' },
      offerItem('calavero.meridian_brass_weight', '(Hold up brass weight)', 'calavero.tommaso.weigh', { place: 2, others: [
        { item: 'calavero.felt_mat', text: '(Hold up felt mat)', by: BAKER, say: 'That is not a weight, signora, that is a flatbread! And, forgive me, not a young one.' },
        { item: 'calavero.oil_can', text: '(Hold up oil can)', by: BAKER, say: 'For the focaccia? It smells of clocks! My customers would rise at four, and then where would I be?' },
        { item: 'calavero.auntie_postcard', text: '(Hold up postcard)', by: BAKER, say: 'A postcard! Very pretty. But by the kilo, signora, I would need about three hundred.' },
        { item: 'calavero.copper_coil', text: '(Hold up copper coil)', by: BAKER, say: 'Pasta! No? Then I cannot help it, and it cannot help me.' },
      ] }),
    ], else: [
      { run: 'calavero.tommaso.introduce' },
    ] },
  ],
  'calavero.tommaso.introduce': [
    { if: { not: { flag: 'calavero.met_tommaso' } }, then: [
      { set: 'calavero.met_tommaso' },
      { note: 'calavero.note.bakery' },
      { by: 'calavero.tommaso', say: 'Ah! The new lady from Number Four! Welcome to Calavero. Mind the puddle, it does the little geometric ripples. Probably a very polite eel.' },
      { anim: 'cheryl', play: 'eyebrow', ticks: 30 },
      { by: 'calavero.tommaso', say: "Oh, don't look at me like that! Grandfather's sourdough rises twice as fast on the shelf over the cellar. You can't argue with ancestral yeast!" },
      { by: 'calavero.tommaso', say: 'But my one-kilo weight has walked off, and the cellar stays shut till this batch is portioned. The olive-seller across the square has a heavy antique one, if you fancy hearing a man argue with a caper.' },
    ] },
  ],
  // Never uses `end`: the talk goes on afterwards.
  'calavero.tommaso.found_his_own': [
    { set: 'calavero.scale_settled' },
    { noteDone: 'calavero.note.bakery' },
    { if: { not: { flag: 'calavero.p1_bakery_open' } }, then: [
      ...giveCellarKey,
      { sfx: 'pickup' },
    ] },
    { by: 'calavero.tommaso', say: 'You need not have troubled about the brass one! I found my own weight. Under the flour bin the whole time!' },
    { run: 'calavero.act1.check' },
  ],
  // The trade completes even if P1 was opened from below; only the key is skipped.
  'calavero.tommaso.weigh': [
    { run: 'calavero.tommaso.introduce' },
    { if: { flag: 'calavero.scale_settled' }, then: [
      { by: 'calavero.tommaso', say: 'Rising like a cathedral! And the badgers downstairs are very punctual today.' },
      { end: true, success: false },
    ] },
    { set: 'calavero.scale_settled' },
    { noteDone: 'calavero.note.bakery' },
    { if: { not: { flag: 'calavero.p1_bakery_open' } }, then: giveCellarKey },
    { sfx: 'pickup' },
    { anim: 'cheryl', play: 'hold_up', ticks: 30 },
    { by: 'calavero.tommaso', say: 'One kilo of brass! Let me clear the counter, and... ha! My own weight. Under the flour bin the whole time!' },
    { by: 'calavero.tommaso', say: 'Keep yours, please. It keeps pointing at my spoons.' },
    { if: { flag: 'calavero.p1_bakery_open' }, then: [
      { by: 'calavero.tommaso', say: 'And somebody has had my cellar door open. If you meet the badger, tell it to wipe its feet.' },
    ], else: [
      { by: 'calavero.tommaso', say: "Here, the cellar key. If you find what's making that racket, tell it some of us get up at four." },
    ] },
    { run: 'calavero.act1.check' },
  ],
  'calavero.cellar_door.unlock': [
    { set: 'calavero.p1_bakery_open' },
    { take: 'calavero.bakery_cellar_key' },
    { noteDone: 'calavero.note.cellar' },
    { sfx: 'padlock_open' },
    { wait: 18 },
    { sfx: 'puzzle_solve' },
    { say: 'The key turns. Behind the flour sacks there is an iron service grate, and below that a ladder nobody has mentioned.' },
  ],

  'calavero.olive_seller.talk': [
    afterSaved(
      { by: 'calavero.olive_seller', say: "Of course the harbor came back! Who said it wouldn't?! Not me!" },
      { by: 'calavero.olive_seller', say: "And don't tell me it's a lovely night -- I already know it's a lovely night!" },
    ),
    afterChange(
      { by: 'calavero.olive_seller', say: "Don't tell me the fog is eerie! It's BRISK! It's good for the brine!" },
      { by: 'calavero.olive_seller', say: "And that harbor's not empty, it's AIRING! Everything wants airing! Don't you dare agree with me!" },
    ),
    { if: { flag: 'calavero.weight_traded' }, then: [
      { by: 'calavero.olive_seller', say: "Plain lead! Sits still! That's all I ever asked of a weight, and people call me difficult!" },
      { end: true },
    ] },
    { if: { flag: 'calavero.met_olive_seller' }, then: [
      { by: 'calavero.olive_seller', say: 'Still haunted! Give me plain dead lead any day!' },
      offerItem('calavero.lead_sinker', '(Offer lead sinker)', 'calavero.olive_seller.trade', { others: [
        { item: 'calavero.oil_can', text: '(Offer oil can)', by: SELLER, say: 'OIL? To an OLIVE-seller? I have never been so insulted, and I have had a very full morning!' },
        { item: 'calavero.felt_mat', text: '(Offer felt mat)', by: SELLER, say: "Put it on a mat? Then I'd have a haunted weight AND a haunted mat! Think it through!" },
        { item: 'terrace.pruning_shears', text: '(Offer shears)', by: SELLER, say: "Don't you point those at my stall! My olives are pitted, not PRUNED!" },
        { item: 'calavero.copper_coil', text: '(Offer copper coil)', by: SELLER, say: "Too light! Too shiny! And don't tell me it's well made, I can SEE it's well made!" },
      ] }),
    ], else: [
      { run: 'calavero.olive_seller.introduce' },
    ] },
  ],
  'calavero.olive_seller.introduce': [
    { if: { not: { flag: 'calavero.met_olive_seller' } }, then: [
      { set: 'calavero.met_olive_seller' },
      { note: 'calavero.note.plain_lead' },
      { by: 'calavero.olive_seller', say: "Don't tell me these olives are salty! They're SUPPOSED to be salty!" },
      { anim: 'cheryl', play: 'nod', ticks: 30 },
      { by: 'calavero.olive_seller', say: "And don't agree with me either! Look at this weight. Haunted Genoese antique. Slides toward the plaza the moment I turn my back!" },
      { by: 'calavero.olive_seller', say: 'Give me plain dead lead, like a fisherman uses, and you can have it. Ghost included.' },
    ] },
  ],
  'calavero.olive_seller.trade': [
    { run: 'calavero.olive_seller.introduce' },
    { if: { flag: 'calavero.weight_traded' }, then: [
      { run: 'calavero.olive_seller.talk' },
      { end: true },
    ] },
    { take: 'calavero.lead_sinker' },
    { give: 'calavero.meridian_brass_weight' },
    { set: 'calavero.weight_traded' },
    { noteDone: 'calavero.note.plain_lead' },
    { sfx: 'pickup' },
    { by: 'calavero.olive_seller', say: "Dull! Grey! Motionless! Now THAT is a weight. Take the haunted one, and don't you dare thank me!" },
  ],

  'calavero.postman.talk': [
    afterSaved(
      { by: 'calavero.postman', mood: 'relaxed', say: "Standing straight at last! Strange -- my satchel feels ten pounds lighter tonight, and the postbox hasn't whistled once. I might cancel Umbria." },
    ),
    afterChange(
      { by: 'calavero.postman', say: "If that mail slot whistles C-sharp at me once more, signora, I'm retiring to Umbria." },
      { by: 'calavero.postman', say: "They tell me the sea's gone. I can't look round to check. Is it a good job? It sounds like a good job." },
    ),
    { if: { not: { flag: 'calavero.postcard_taken' } }, then: [
      { set: 'calavero.postcard_taken' },
      { give: 'calavero.auntie_postcard' },
      { note: 'calavero.note.postcard' },
      { sfx: 'pickup' },
      { by: 'calavero.postman', say: "Don't make me turn my head, signora. It goes back on Thursday." },
      { by: 'calavero.postman', say: 'Brass letters! Who posts brass? And all for an office that shut in 1898. My lumbar has filed a complaint.' },
      { anim: 'cheryl', play: 'nod', ticks: 30 },
      { by: 'calavero.postman', say: "You're going up? This is for the lady with the pulley. Spare me those stairs and I'll owe you." },
      { end: true },
    ] },
    { if: { flag: 'calavero.envelope_given' }, then: [
      { by: 'calavero.postman', say: 'Two pounds lighter. I can almost see the sky.' },
      { end: true },
    ] },
    { if: { flag: 'calavero.postman_delivered' }, then: [
      { set: 'calavero.envelope_given' },
      { give: 'calavero.meridian_envelope' },
      { noteDone: 'calavero.note.postman_favor' },
      { note: 'calavero.note.envelope' },
      { sfx: 'pickup' },
      { by: 'calavero.postman', say: 'You did the stairs? All of them?' },
      { by: 'calavero.postman', say: "Then take one of the brass ones. Nobody's collecting it, and that's two pounds off my spine." },
    ], else: [
      { by: 'calavero.postman', say: 'Upper Terraces, east end. Look for the basket pulley with an opinion.' },
    ] },
  ],

  'calavero.flour_shelf.look': [
    afterSaved({ say: 'A cool shelf and loaves of an ordinary size. Tommaso will have to go back to being good at it.' }),
    afterChange(
      { say: 'The shelf has gone cold, and the loaves have grown all the same. Dough does not take a hint.' },
    ),
    { say: 'The loaves on this shelf are twice the size of their brothers. The shelf is warm.' },
  ],
  'calavero.bakery_oven.look': [
    afterSaved({ say: 'Somebody has lit it. With wood, and a match. It is almost a novelty.' }),
    afterChange(
      { say: 'The bricks have lost their heat. What comes up through the floor now is mist, and it smells of low tide.' },
    ),
    { say: 'The fire has been out for hours and the bricks are still warm. The heat is coming up through the floor.' },
  ],
  'calavero.bakery_display.look': [
    afterSaved({ say: 'Tomorrow is laid out already. One loaf has a paper flag in it that says FOR THE CALM LADY.' }),
    afterChange(
      { say: 'Loaves the size of basketballs. BY THE KILO, says the card, and I believe they weigh nothing at all.' },
    ),
    { say: 'Round loaves, long loaves, and one the size of an ottoman. The card says BY THE KILO, which is trusting of everybody.' },
  ],
  'calavero.whispering_cistern.look': [
    afterSaved({ say: 'Plain cold water, falling in a plain stone basin. The Moon is in there with the coins. I add one.' }),
    afterChange(
      { say: 'The dolphin has stopped spitting and is holding one round note with its mouth open. The coins at the bottom are buzzing along.' },
      { run: 'calavero.chord.cistern' },
    ),
    { sfx: 'cistern_burp' },
    { say: "A bronze dolphin spitting lukewarm water and faint ozone. The locals toss coins in for luck; by the pressure, it's returning pennies to orbit." },
  ],
  'calavero.market_puddle.look': [
    afterSaved({ say: 'Not a ring on it. I give it a full fourteen seconds, twice, to be fair. It is a puddle.' }),
    afterChange(
      { say: 'No rings at all. It has gone flat and copper, like a coin somebody dropped and thought better of.' },
    ),
    { say: "Concentric rings every fourteen seconds, dead calm wind. Either there's a metronomic goldfish in the storm drain or the town is on a subwoofer." },
  ],
  'calavero.olive_stall.look': [
    { say: 'Nine kinds of olive and one kind of customer service.' },
  ],
  'calavero.postbox.look': [
    afterSaved({ say: 'Not a whistle. It is just a box with letters in it, which must be a weight off its mind.' }),
    afterChange(
      { say: 'The whistle has settled on C-sharp. Something brass inside is humming along.' },
    ),
    { say: 'The slot is whistling. Quietly, but on pitch.' },
  ],
  'calavero.bulletin_board.look': [
    afterSaved(
      { say: 'ROUTINE TIDE-FLUSHING CONCLUDED. NO QUESTIONS WILL BE TAKEN. BY ORDER, C. BELLINI.' },
      { say: 'FOG FINES WAIVED, THERE BEING NO FOG. BY ORDER, C. BELLINI.' },
      { say: 'FOUND: ONE HARBOR. THANK YOU TO WHOEVER RETURNED IT.' },
    ),
    afterChange(
      { say: 'EAST FOOTBRIDGE CLOSED. BY ORDER, C. BELLINI.' },
      { say: 'FOG WITHOUT A PERMIT: FIFTY LIRE. BY ORDER, C. BELLINI.' },
      { say: 'FOUND: ONE HARBOR FLOOR. OWNER PLEASE COLLECT.' },
    ),
    { say: 'LOST: 1 KG WEIGHT, SENTIMENTAL. T., BAKERY.' },
    { if: { not: { flag: 'calavero.oil_can_lent' } }, then: [{ note: 'calavero.note.oil' }] },
    { say: "MACHINE OIL LENT, CONVERSATION EXPECTED. CLOCKMAKER'S LANE." },
    { say: 'THE HUM IS NOT A HUM. BY ORDER, C. BELLINI.' },
  ],
  'calavero.sign_market_west.read': [
    afterSaved(
      { say: "NORTH: GLASS CONSERVATORY. EAST: MARKET SQUARE. WEST: CLOCKMAKER'S LANE, AND HARBOR QUAY BY CLOCKMAKER'S STAIRS." },
      { say: 'Every arrow still points at something. After today I do not take that for granted.' },
    ),
    afterChange(
      { say: "NORTH: GLASS CONSERVATORY. EAST: MARKET SQUARE. WEST: CLOCKMAKER'S LANE, AND HARBOR QUAY BY CLOCKMAKER'S STAIRS." },
      { say: 'Somebody has underlined CLOCKMAKER\'S STAIRS twice, in chalk. That is the way down to the water, or to the lack of it.' },
    ),
    { say: "NORTH: GLASS CONSERVATORY. EAST: MARKET SQUARE. WEST: CLOCKMAKER'S LANE, AND HARBOR QUAY BY CLOCKMAKER'S STAIRS." },
    { say: 'The long way to the harbor, then. My knees have made a note of it.' },
  ],
  'calavero.sign_market_bridge.read': [
    afterSaved(
      { say: 'WEST: MARKET SQUARE. EAST: MOSAIC SUN-DIAL PLAZA. SOUTH: HARBOR QUAY, VIA FOOTBRIDGE.' },
      { say: 'The tape is gone from the harbor arrow, apart from one corner. Nobody will ever mention it.' },
    ),
    afterChange(
      { say: 'WEST: MARKET SQUARE. EAST: MOSAIC SUN-DIAL PLAZA. SOUTH: CLOSED.' },
      { say: "Somebody has taped CLOSED over the harbor arrow, dead level, with a ruler. It will have to be Clockmaker's Stairs, west of the market." },
    ),
    { say: 'WEST: MARKET SQUARE. EAST: MOSAIC SUN-DIAL PLAZA. SOUTH: HARBOR QUAY, VIA FOOTBRIDGE.' },
    { say: 'The harbor arrow leans a little toward the plaza. So does everything else here.' },
  ],
  'calavero.footbridge_barricade.look': [
    { note: 'calavero.note.seabed' },
    { say: 'EAST FOOTBRIDGE CLOSED: UNAUTHORIZED FOG. BY ORDER, C. BELLINI. The paint is still wet, and every word is spelled correctly.' },
    { say: "The bridge behind it looks perfectly sound. I'll be going round by Clockmaker's Stairs." },
  ],
};

export const notes = {};
